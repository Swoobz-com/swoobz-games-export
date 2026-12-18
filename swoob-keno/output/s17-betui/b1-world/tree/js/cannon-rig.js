/* SWOOB KENO Spine cannon + impact rigs (art/s13/rig, s13-w2 re-cut on the S11 plate; WIRING.md). Presentation only.
 * Runtime: the vendored official spine-canvas 4.3.13 IIFE (vendor/spine-canvas-4.3.13/, global `spine`), loaded lazily
 * with the rig data (js/rig-data.js, a classic script) so the game still opens over file://; the atlas PNG is a plain
 * image. If anything fails to load, js/cannon.js keeps its procedural cannon; if the rig throws later, it uninstalls
 * itself and the round goes on procedurally.
 *
 * Surfaces: ONE gun canvas (desktop: inside .ground, both guns bl + br over d14 via the live `center / cover` transform,
 * riding the ground swell; phone: re-parented to <body>, pinned, the one bastion per RULING-GUNS §4). A desktop viewport
 * whose d14 guns are not visible (W/H below ~1.51: cover crops both off) gets the bastion too; cannon.js decides that once
 * per round and this module re-places the canvas when the selection moves (onGunLayoutChange). Impacts cannot
 * share it: every tile is its own stacking context (isolation: isolate) and the fire must sit between the occupant and the
 * numeral / badge, so a small pool of canvases is lent to the struck tile (z 5, inserted before .cell-number: above the
 * boat 3 and the white flash 4, below the numeral and the badge box, which follow it in the same plane).
 *
 * Clock (WIRING "Scheduler"): fire()/impact() only QUEUE { clip, track, S }. The rAF tick runs 1. update(dt) on every
 * live skeleton, 2. starts each due clip with trackTime = now - S (inside the frame, after the update), 3. apply +
 * updateWorldTransform, 4. draw. The loop stops when nothing plays (idle = no redraw). defaultMix = 0. No hit-stop on a
 * cannon skeleton. Nothing here reads wager, payout, pick count or hit count. */

import { gunLayout, installRig, onGunLayoutChange, resetRig, setGunPixels } from './cannon.js';
import { isRM, onRMChange } from './rm.js';

const RUNTIME_URL = new URL('../vendor/spine-canvas-4.3.13/spine-canvas.min.js', import.meta.url);
const DATA_URL = new URL('./rig-data.js', import.meta.url);
const LEAD_MS = 60;         // one const for every mode (WIRING): rig.fire is called 60 ms before FIRE
const TURBO_START_MS = 40;  // fire_turbo starts 40 ms before FIRE
const MUZZLE = Object.freeze(['muzzle_a', 'muzzle_b']);
const GUN_CLIPS = Object.freeze(['idle', 'fire', 'fire_turbo', 'fire_reduced', 'muzzle_a', 'muzzle_b']);
const IMPACT_CLIPS = Object.freeze(['hit', 'splash']);
const IMPACT_POOL = 3;      // turbo: 150 ms step, hit 250 / splash 300 ms -> at most 2 overlap; one spare
const IMPACT_UNITS = 100;   // impact.json: 100 units = one cell width
const BOUNDS_STEP_S = 1 / 240;
const BOUNDS_PAD_UNITS = 2;
const BLEND = Object.freeze(['source-over', 'lighter', 'multiply', 'screen']); // spine BlendMode normal/additive/multiply/screen
const LOAD_TIMEOUT_MS = 15000;
const MASK_SCALE = 0.25;   // gun rest-pixel mask: 1 sample per 4x4 plate px
const MASK_ALPHA = 127;    // alpha > 0.5 (WIRING: "carriage + barrel px at rest, alpha > 0.5")
const GUN_SLOTS = Object.freeze(new Set(['carriage', 'barrel']));
const DEV = location.protocol === 'file:' || ['localhost', '127.0.0.1'].includes(location.hostname);

let S = null;               // the spine namespace once loaded
let rigState = null;        // everything built by load()
const queue = [];           // { r, track, clip, S, kind, gun, fireAt }
let frame = 0;
let last = null;
let failed = false;
let b1Rig = null;           // B1: { atlas, full, loading, url } - which rig page is in use (see b1FullPage)
const B1_PHONE_PAGE = () => document.documentElement.dataset.look === 'n' && matchMedia('(max-width: 1023px) and (orientation: portrait)').matches;

/* ---------- DEV instrumentation (probes only; nothing in play reads it) ---------- */
const dev = DEV ? { starts: [], ticks: 0, maxDeviation: 0, cuts: 0, forceThrow: null, tracked: new Map(), prevTick: null } : null;
function devThrow(where) {
  if (dev?.forceThrow === where) { dev.forceThrow = null; throw new Error(`probe: forced rig throw in ${where}`); }
}

function setRigFlag(value) { document.documentElement.dataset.rig = value; }

function loadScript(url) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = url.href;
    script.async = true;
    const timer = setTimeout(() => reject(new Error(`timeout loading ${url.href}`)), LOAD_TIMEOUT_MS);
    script.onload = () => { clearTimeout(timer); resolve(); };
    script.onerror = () => { clearTimeout(timer); reject(new Error(`failed to load ${url.href}`)); };
    document.head.appendChild(script);
  });
}

/* ---------- drawing: spine-canvas' own drawImages math, plus the slot blend mode (the impact core is additive) ---------- */
/* S11 M1: returns true when this draw painted something VISIBLE: at least one region with alpha > VISIBLE_ALPHA whose on-canvas area
 * (the determinant of the drawn transform x its pixel size) times its alpha is >= one device pixel. Pure arithmetic, no read-back. */
const VISIBLE_ALPHA = 0.01;
function drawSkeleton(ctx, skeleton, only = null) {
  let visible = false;
  const skeletonAlpha = skeleton.color.a;
  const drawOrder = skeleton.drawOrder.appliedPose;
  for (let i = 0; i < drawOrder.length; i++) {
    const slot = drawOrder[i];
    if (!slot.bone.active || (only && !only.has(slot.data.name))) continue;
    const pose = slot.appliedPose;
    const attachment = pose.attachment;
    if (!(attachment instanceof S.RegionAttachment)) continue;
    const alpha = skeletonAlpha * pose.color.a * attachment.color.a;
    if (alpha <= 0) continue;
    const sequence = attachment.sequence;
    const region = sequence.regions[sequence.resolveIndex(pose)];
    const image = region.texture.getImage();
    const bone = slot.bone.appliedPose;
    const offsets = attachment.getOffsets(pose);
    ctx.save();
    ctx.globalCompositeOperation = BLEND[slot.data.blendMode] ?? 'source-over';
    ctx.transform(bone.a, bone.c, bone.b, bone.d, bone.worldX, bone.worldY);
    ctx.translate(offsets[0], offsets[1]);
    ctx.rotate(attachment.rotation * Math.PI / 180);
    const atlasScale = attachment.width / region.originalWidth;
    ctx.scale(atlasScale * attachment.scaleX, atlasScale * attachment.scaleY);
    let w = region.width, h = region.height;
    ctx.translate(w / 2, h / 2);
    if (region.degrees === 90) { const t = w; w = h; h = t; ctx.rotate(-Math.PI / 2); }
    ctx.scale(1, -1);
    ctx.translate(-w / 2, -h / 2);
    ctx.globalAlpha = alpha;
    ctx.drawImage(image, image.width * region.u, image.height * region.v, w, h, 0, 0, w, h);
    if (!visible && alpha > VISIBLE_ALPHA) { const m = ctx.getTransform(); if (Math.abs(m.a * m.d - m.b * m.c) * w * h * alpha >= 1) visible = true; }
    ctx.restore();
  }
  return visible;
}

/* AABB (spine units, y-up) of the VISIBLE slots only: the transparent bounds_anchor would otherwise drag in the root. */
const quad = new Float32Array(8);
function visibleBounds(skeleton, box, only = null) {
  for (const slot of skeleton.drawOrder.appliedPose) {
    if (only && !only.has(slot.data.name)) continue;
    const pose = slot.appliedPose, attachment = pose.attachment;
    if (!(attachment instanceof S.RegionAttachment) || skeleton.color.a * pose.color.a * attachment.color.a <= 0) continue;
    attachment.computeWorldVertices(slot, attachment.getOffsets(pose), quad, 0, 2);
    for (let i = 0; i < 8; i += 2) {
      box.minX = Math.min(box.minX, quad[i]); box.maxX = Math.max(box.maxX, quad[i]);
      box.minY = Math.min(box.minY, quad[i + 1]); box.maxY = Math.max(box.maxY, quad[i + 1]);
    }
  }
  return box;
}
/* Union of the visible bounds over the setup pose and every clip, sampled at 240 Hz on a scratch instance. */
function clipBounds(data, clips) {
  const r = makeInstance(data);
  const box = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
  visibleBounds(r.skeleton, box);
  for (const clip of clips) {
    const animation = data.findAnimation(clip);
    if (!animation) throw new Error(`rig clip missing: ${clip}`);
    for (let t = 0; t <= animation.duration + BOUNDS_STEP_S; t += BOUNDS_STEP_S) { // the same AnimationState path as play
      r.state.clearTracks();
      r.skeleton.setupPose();
      r.state.setAnimation(0, animation, false).trackTime = Math.min(t, animation.duration);
      r.state.apply(r.skeleton);
      r.skeleton.updateWorldTransform(S.Physics.update);
      visibleBounds(r.skeleton, box);
    }
  }
  return Object.freeze({ minX: box.minX - BOUNDS_PAD_UNITS, minY: box.minY - BOUNDS_PAD_UNITS, maxX: box.maxX + BOUNDS_PAD_UNITS, maxY: box.maxY + BOUNDS_PAD_UNITS });
}

/* A gun's rest pixels (carriage + barrel at the setup pose, alpha > 0.5) as plate-px points (y-down) on a 4 px grid, for
 * cannon.js' per-round visibility test (WIRING v2fix: a gun is visible when its mouth and >= 50 % of it are on screen).
 * Measured once at load on the shipped atlas. If the canvas cannot be read back (a tainted file:// canvas), the points
 * fall back to the grid samples inside the two region quads. */
function restPixels(data) {
  const r = makeInstance(data);
  const sk = r.skeleton;
  sk.x = 0; sk.y = 0; sk.scaleX = 1; sk.scaleY = -1; // world = plate px, y-down
  sk.updateWorldTransform(S.Physics.update);
  const box = visibleBounds(sk, { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity }, GUN_SLOTS);
  const w = Math.ceil((box.maxX - box.minX) * MASK_SCALE) + 1, h = Math.ceil((box.maxY - box.minY) * MASK_SCALE) + 1;
  const at = (x, y) => [box.minX + (x + 0.5) / MASK_SCALE, box.minY + (y + 0.5) / MASK_SCALE];
  const points = [];
  try {
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.imageSmoothingEnabled = true;
    ctx.setTransform(MASK_SCALE, 0, 0, MASK_SCALE, -box.minX * MASK_SCALE, -box.minY * MASK_SCALE);
    drawSkeleton(ctx, sk, GUN_SLOTS);
    const alpha = ctx.getImageData(0, 0, w, h).data;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (alpha[4 * (y * w + x) + 3] > MASK_ALPHA) points.push(...at(x, y));
    return { points: Float32Array.from(points), source: 'alpha' };
  } catch {
    const quads = [];
    for (const slot of sk.drawOrder.appliedPose) {
      const attachment = slot.appliedPose.attachment;
      if (!GUN_SLOTS.has(slot.data.name) || !(attachment instanceof S.RegionAttachment)) continue;
      const q = new Float32Array(8);
      attachment.computeWorldVertices(slot, attachment.getOffsets(slot.appliedPose), q, 0, 2);
      quads.push(q);
    }
    const inQuad = (q, px, py) => {
      let sign = 0;
      for (let i = 0; i < 8; i += 2) {
        const ax = q[i], ay = q[i + 1], bx = q[(i + 2) % 8], by = q[(i + 3) % 8];
        const cross = Math.sign((bx - ax) * (py - ay) - (by - ay) * (px - ax));
        if (cross && sign && cross !== sign) return false;
        if (cross) sign = cross;
      }
      return true;
    };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const [px, py] = at(x, y); if (quads.some(q => inQuad(q, px, py))) points.push(px, py); }
    return { points: Float32Array.from(points), source: 'quads' };
  }
}

function makeInstance(data) {
  const skeleton = new S.Skeleton(data);
  const stateData = new S.AnimationStateData(data);
  stateData.defaultMix = 0; // WIRING: required; 0.1 s moved the pose 4.5-5 units
  const state = new S.AnimationState(stateData);
  skeleton.setupPose();
  skeleton.updateWorldTransform(S.Physics.update);
  return { skeleton, state, n: 0, playing: false };
}

function makeCanvas(className) {
  const canvas = document.createElement('canvas');
  canvas.className = className;
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  return { canvas, ctx };
}

/* Size a canvas to a CSS rect whose backing store is an integer number of device px; returns the ctx base transform. */
function fitCanvas(surface, left, top, width, height) {
  const dpr = devicePixelRatio || 1;
  const bw = Math.max(1, Math.ceil(width * dpr)), bh = Math.max(1, Math.ceil(height * dpr));
  const { canvas } = surface;
  if (canvas.width !== bw) canvas.width = bw;
  if (canvas.height !== bh) canvas.height = bh;
  canvas.style.left = `${left}px`;
  canvas.style.top = `${top}px`;
  canvas.style.width = `${bw / dpr}px`;
  canvas.style.height = `${bh / dpr}px`;
  surface.ctx.imageSmoothingQuality = 'high';
  surface.base = [dpr, 0, 0, dpr, -left * dpr, -top * dpr];
}

/* ---------- layout: guns on the one gun canvas; re-run once per resize, never per frame ---------- */
function placeGuns() {
  const st = rigState;
  const layout = gunLayout();
  st.layout = layout;
  document.documentElement.dataset.gunRig = layout.mode === 'desktop' ? 'desktop' : layout.fallback ? 'bastion-fallback' : 'bastion';
  const surface = st.gunSurface;
  const { canvas } = surface;
  if (layout.mode === 'desktop') {
    const ground = document.querySelector('.ground');
    if (canvas.parentNode !== ground) ground.appendChild(canvas);
    canvas.classList.remove('rig-gun-phone');
    const gw = layout.width + 16, gh = layout.height + 16; // .ground is inset -8px
    const box = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
    st.live = [];
    for (const name of ['bl', 'br']) {
      const r = st.guns[name];
      r.skeleton.x = layout.groundX; r.skeleton.y = layout.groundY; r.skeleton.scaleX = layout.s; r.skeleton.scaleY = -layout.s;
      const b = st.bounds[name];
      box.minX = Math.min(box.minX, layout.groundX + layout.s * b.minX); box.maxX = Math.max(box.maxX, layout.groundX + layout.s * b.maxX);
      box.minY = Math.min(box.minY, layout.groundY - layout.s * b.maxY); box.maxY = Math.max(box.maxY, layout.groundY - layout.s * b.minY);
      st.live.push(r);
    }
    const left = Math.max(0, Math.floor(box.minX)), top = Math.max(0, Math.floor(box.minY));
    const right = Math.min(gw, Math.ceil(box.maxX)), bottom = Math.min(gh, Math.ceil(box.maxY));
    fitCanvas(surface, left, top, Math.max(1, right - left), Math.max(1, bottom - top));
    canvas.hidden = false;
  } else {
    if (canvas.parentNode !== document.body) document.body.insertBefore(canvas, document.getElementById('fxLayer'));
    canvas.classList.add('rig-gun-phone');
    const r = st.guns.phone;
    r.skeleton.x = layout.left; r.skeleton.y = layout.top; r.skeleton.scaleX = layout.k; r.skeleton.scaleY = -layout.k;
    const b = st.bounds.phone;
    const left = Math.max(0, Math.floor(layout.left + layout.k * b.minX)), top = Math.max(0, Math.floor(layout.top - layout.k * b.maxY));
    const right = Math.min(layout.width, Math.ceil(layout.left + layout.k * b.maxX)), bottom = Math.min(layout.height, Math.ceil(layout.top - layout.k * b.minY));
    fitCanvas(surface, left, top, Math.max(1, right - left), Math.max(1, bottom - top));
    st.live = layout.hidden ? [] : [r];
    canvas.hidden = layout.hidden;
  }
  if (st.live.length && b1Rig && !b1Rig.full) { st.live = []; canvas.hidden = true; b1FullPage(); }   // B1: a gun is about to be drawn on the phone page -> full page first (re-placed when decoded)
  for (const r of st.live) { r.state.apply(r.skeleton); r.skeleton.updateWorldTransform(S.Physics.update); }
  drawGuns();
}
/* B1 (payload): a portrait phone in look N draws only the impact flashes from the rig page (its gun canvas stays hidden: cannon.js gunLayout hidden), so it
 * loads art-b1/phone/...: the same page, the same alpha, RGB only in the impact regions. The moment a gun would be drawn (desktop / landscape layout, or a
 * phone bastion that clears the UI) the full page is loaded and swapped in first; the gun shows once it is decoded. */
function b1FullPage() {
  if (b1Rig.loading) return;
  const img = new Image(); img.src = b1Rig.url;
  b1Rig.loading = img.decode().then(() => { for (const page of b1Rig.atlas.pages) page.setTexture(new S.CanvasTexture(img)); b1Rig.full = true; if (!failed) placeGuns(); }).catch(error => fail(error));
}

function drawGuns() {
  const st = rigState, { ctx, canvas, base } = st.gunSurface;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(...base);
  for (const r of st.live) drawSkeleton(ctx, r.skeleton);
}

/* ---------- impacts: a pooled canvas lent to the struck tile ---------- */
let cellCache = null;
addEventListener('resize', () => { cellCache = null; });
function cellWidth(cell) {
  const key = `${innerWidth}x${innerHeight}`;
  if (!cellCache || cellCache.key !== key) cellCache = { key, width: cell.offsetWidth };
  return cellCache.width;
}
function takeImpact(cell) {
  const st = rigState;
  let slot = st.impacts.find(item => !item.busy);
  if (!slot) slot = st.impacts.reduce((a, b) => (a.since <= b.since ? a : b)); // steal the oldest (never in play: pool > overlap)
  release(slot);
  const scale = cellWidth(cell) / IMPACT_UNITS;
  const b = st.bounds.impact;
  const left = Math.floor(scale * b.minX), top = Math.floor(-scale * b.maxY);
  fitCanvas(slot.surface, left, top, Math.ceil(scale * b.maxX) - left, Math.ceil(-scale * b.minY) - top);
  slot.surface.canvas.style.left = `calc(50% + ${left}px)`;
  slot.surface.canvas.style.top = `calc(50% + ${top}px)`; // the skeleton origin is the tile centre
  const r = slot.r;
  r.skeleton.x = 0; r.skeleton.y = 0; r.skeleton.scaleX = scale; r.skeleton.scaleY = -scale;
  cell.insertBefore(slot.surface.canvas, cell.querySelector('.cell-number'));
  slot.busy = true; slot.since = performance.now(); slot.cell = cell;
  slot.done = new Promise(resolve => { slot.resolve = resolve; }); // INT-C1: settles when the slot is released (clip end, steal or rig failure)
  slot.shownAt = null; slot.shown = new Promise(resolve => { slot.resolveShown = resolve; }); // S11 M1: the first VISIBLE draw (its frame time)
  return slot;
}
function release(slot) {
  const { ctx, canvas } = slot.surface;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  canvas.remove();
  slot.r.state.clearTracks();
  slot.r.skeleton.setupPose();
  slot.r.playing = false;
  slot.busy = false; slot.cell = null;
  for (let i = queue.length - 1; i >= 0; i--) if (queue[i].r === slot.r) queue.splice(i, 1);
  slot.resolve?.(); slot.resolve = null;
  slot.resolveShown?.(null); slot.resolveShown = null;   // released before it ever showed: no visible frame
}

/* ---------- the tick (WIRING call order) ---------- */
function ensureLoop() {
  if (!frame && !failed) frame = requestAnimationFrame(tick);
}
function playingInstances() {
  const st = rigState;
  const list = st.live.slice();
  for (const slot of st.impacts) if (slot.busy) list.push(slot.r);
  return list;
}
function trackBusy(r) {
  for (const entry of r.state.tracks) if (entry && !entry.isComplete()) return true;
  return false;
}
function tick(now) {
  frame = 0;
  try {
    devThrow('tick');
    const dt = last === null ? 0 : Math.max(0, (now - last) / 1000);
    if (dev && last !== null) dev.maxTickGapMs = Math.max(dev.maxTickGapMs || 0, now - last);
    last = now;
    const live = playingInstances();
    for (const r of live) r.state.update(dt);                                        // 1. update(dt) FIRST
    for (let i = 0; i < queue.length;) {                                             // 2. start every due clip
      const q = queue[i];
      if (q.S <= now && isRM() && (q.kind === 'fire' || q.kind === 'muzzle' || q.kind === 'impact')) { queue.splice(i, 1); continue; } // INT-C2: a flash queued before a switch never starts after it
      if (q.S <= now) {
        const previous = q.r.state.tracks[q.track];
        if (dev && previous && !previous.isComplete()) dev.cuts++;
        const entry = q.r.state.setAnimation(q.track, q.clip, false);
        entry.trackTime = (now - q.S) / 1000;                                        //    inside this frame, after update
        q.r.playing = true;
        if (dev) {
          dev.tracked.set(entry, { r: q.r, S: q.S });
          dev.starts.push({ clip: q.clip, track: q.track, kind: q.kind, gun: q.gun, S: q.S, fireAt: q.fireAt, queuedAt: q.queuedAt, prevTick: dev.prevTick, now, lateMs: now - q.S, trackTime: entry.trackTime, tick: dev.ticks });
          if (dev.starts.length > 2000) dev.starts.shift();
        }
        queue.splice(i, 1);
      } else i++;
    }
    if (dev) {                                                                       //    V30: pose time == now - S, always
      for (const [entry, { r, S: start }] of dev.tracked) {
        if (r.state.tracks[entry.trackIndex] !== entry || entry.isComplete()) { dev.tracked.delete(entry); continue; } // pooled entries
        dev.maxDeviation = Math.max(dev.maxDeviation, Math.abs(entry.trackTime - (now - start) / 1000));
      }
      dev.ticks++;
      dev.prevTick = now;
    }
    const current = playingInstances();
    for (const r of current) { r.state.apply(r.skeleton); r.skeleton.updateWorldTransform(S.Physics.update); } // 3. apply
    let gunsDirty = false;                                                           // 4. draw
    for (const r of rigState.live) if (r.playing) gunsDirty = true;
    if (gunsDirty) drawGuns();
    for (const slot of rigState.impacts) {
      if (!slot.busy) continue;
      const { ctx, canvas, base } = slot.surface;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(...base);
      if (drawSkeleton(ctx, slot.r.skeleton) && slot.resolveShown) { slot.shownAt = now; slot.resolveShown(now); slot.resolveShown = null; }   // drawn in THIS frame
    }
    for (const r of current) if (r.playing && !trackBusy(r) && !queue.some(q => q.r === r)) r.playing = false; // terminal pose drawn
    for (const slot of rigState.impacts) if (slot.busy && !slot.r.playing && !queue.some(q => q.r === slot.r)) release(slot); // not while its clip waits for S
    if (queue.length || current.some(r => r.playing)) frame = requestAnimationFrame(tick);
    else { last = null; if (dev) dev.prevTick = null; } // idle: no redraw until the next queued clip
  } catch (error) { fail(error); }
}

function fail(error) {
  if (failed) return;
  failed = true;
  console.error('cannon rig failed; procedural cannon from here on', error);
  cancelAnimationFrame(frame); frame = 0;
  queue.length = 0;
  for (const slot of rigState?.impacts ?? []) { slot.resolve?.(); slot.resolve = null; slot.resolveShown?.(null); slot.resolveShown = null; } // no waiter is stranded by a failed rig
  resetRig();
  try {
    rigState?.gunSurface.canvas.remove();
    for (const slot of rigState?.impacts ?? []) slot.surface.canvas.remove();
  } catch { /* the fallback must not throw */ }
  setRigFlag('procedural-fallback');
}

function mode() {
  if (isRM()) return 'reduced';
  return document.documentElement.classList.contains('turbo') ? 'turbo' : 'normal';
}

/* ---------- the installRig implementation ---------- */
const implementation = Object.freeze({
  leadMs: LEAD_MS,
  fire(gunName, _gunNode, ctx) {
    devThrow('fire');
    const r = rigState.guns[gunName];
    if (!r || !rigState.live.includes(r)) return; // off-screen phone gun: the shell alone leaves the left edge
    const m = mode();
    if (m === 'reduced') return; // S8.42 (r15 rig.js:222): the cannon is fully static under reduced motion, no fire, no muzzle
    {
      queue.push({ r, track: 0, clip: m === 'turbo' ? 'fire_turbo' : 'fire', S: ctx.fireAt - (m === 'turbo' ? TURBO_START_MS : LEAD_MS), kind: 'fire', gun: gunName, fireAt: ctx.fireAt, queuedAt: performance.now() });
      const k = r.n++ % 2; // this gun's own shot counter: round-robin muzzle tracks
      queue.push({ r, track: 1 + k, clip: MUZZLE[k], S: ctx.fireAt, kind: 'muzzle', gun: gunName, fireAt: ctx.fireAt, queuedAt: performance.now() });
    }
    ensureLoop();
  },
  impact(cell, variant) {
    devThrow('impact');
    if (isRM()) return null; // S8.42: no impact rig under reduced motion
    if (dev) dev.impactCalls = (dev.impactCalls || 0) + 1;
    const slot = takeImpact(cell);
    queue.push({ r: slot.r, track: 0, clip: variant === 'HIT' ? 'hit' : 'splash', S: performance.now(), kind: 'impact', gun: null, fireAt: null, queuedAt: performance.now() });
    ensureLoop();
    return { node: slot.surface.canvas, done: slot.done, shown: slot.shown };
  },
  busy() { return !!rigState && (queue.length > 0 || rigState.live.some(r => r.playing) || rigState.impacts.some(s => s.busy)); },
  mouth(gunName) {
    const st = rigState;
    const r = st.guns[gunName];
    if (!r || !st.live.includes(r)) return null;
    const bone = r.skeleton.findBone('mouth').appliedPose;
    if (st.layout.mode === 'desktop') {
      const ground = st.gunSurface.canvas.parentNode.getBoundingClientRect(); // one read per shot: carries the swell
      return { x: ground.left + bone.worldX, y: ground.top + bone.worldY };
    }
    return { x: bone.worldX, y: bone.worldY };
  },
});

/* INT-C2 (HIT-RULES-D14 S8.48, Tim 2026-09-26): on ANY switch into reduced motion (OS or RUSTIG) a running muzzle flash stops
 * at once and a flash already queued never starts. Muzzles live on tracks 1 + 2: setEmptyAnimation (never clearTrack, which
 * leaves the other slot's smoke frozen on screen, gateotty art/s10-muzzle/VERIFY-gateotty.md) mixes them out in this frame; the
 * fire recoil on track 0 goes the same way (the cannon is static under RM); every lent impact canvas is released. The draw,
 * the shot order, the landing times and the result are untouched: this is the rig only. */
function stopFlashesNow() {
  if (!rigState || failed) return;
  for (let i = queue.length - 1; i >= 0; i--) if (queue[i].kind === 'fire' || queue[i].kind === 'muzzle' || queue[i].kind === 'impact') queue.splice(i, 1);
  for (const r of Object.values(rigState.guns)) { for (const t of [0, 1, 2]) if (r.state.tracks[t]) r.state.setEmptyAnimation(t, 0); }
  for (const slot of rigState.impacts) if (slot.busy) release(slot);
  if (dev) dev.rmKills = (dev.rmKills || 0) + 1;
  ensureLoop();
}
onRMChange((rm, into) => { if (into) { try { stopFlashesNow(); } catch (error) { fail(error); } } });

async function load() {
  setRigFlag('loading');
  await Promise.all([loadScript(RUNTIME_URL), loadScript(DATA_URL)]);
  S = globalThis.spine;
  const data = globalThis.SWOOB_KENO_RIG_DATA;
  if (!S?.Skeleton || !S.SkeletonJson || !S.CanvasTexture) throw new Error('spine-canvas runtime missing');
  if (!data?.skeletons || !data.atlas) throw new Error('rig data missing');
  const image = new Image(), b1Phone = B1_PHONE_PAGE();
  image.src = new URL(`../art-b1/${b1Phone ? 'phone' : 'kit'}/${data.texture.replace(/\.png$/, '.webp')}`, import.meta.url).href;   // B1: the same 2048 x 1152 page as WebP (lossless alpha: the gun mask reads it back); atlas bounds unchanged
  await image.decode();
  const atlas = new S.TextureAtlas(data.atlas);
  for (const page of atlas.pages) page.setTexture(new S.CanvasTexture(image));
  b1Rig = { atlas, full: !b1Phone, loading: null, url: new URL(`../art-b1/kit/${data.texture.replace(/\.png$/, '.webp')}`, import.meta.url).href };
  const json = new S.SkeletonJson(new S.AtlasAttachmentLoader(atlas));
  const skeletonData = {};
  for (const name of ['cannon_bl', 'cannon_br', 'cannon_phone', 'impact']) skeletonData[name] = json.readSkeletonData(data.skeletons[name]);
  const gunData = { bl: skeletonData.cannon_bl, br: skeletonData.cannon_br, phone: skeletonData.cannon_phone };
  const bounds = { impact: clipBounds(skeletonData.impact, IMPACT_CLIPS) };
  const guns = {};
  for (const [name, d] of Object.entries(gunData)) { bounds[name] = clipBounds(d, GUN_CLIPS); guns[name] = makeInstance(d); }
  const impacts = [];
  for (let i = 0; i < IMPACT_POOL; i++) impacts.push({ r: makeInstance(skeletonData.impact), surface: makeCanvas('rig-impact'), busy: false, since: 0, cell: null });
  rigState = { guns, impacts, bounds, gunSurface: makeCanvas('rig-gun'), live: [], layout: null };
  const masks = {};
  for (const [name, d] of Object.entries(gunData)) masks[name] = restPixels(d);
  rigState.gunMasks = masks;
  setGunPixels(Object.freeze(Object.fromEntries(Object.entries(masks).map(([name, m]) => [name, m.points]))));
  placeGuns();
  let resizeFrame = 0;
  const relayout = () => {
    cancelAnimationFrame(resizeFrame);
    resizeFrame = requestAnimationFrame(() => { resizeFrame = 0; if (!failed) { try { placeGuns(); } catch (error) { fail(error); } } });
  };
  addEventListener('resize', relayout);
  matchMedia('(min-width: 1024px) and (orientation: landscape)').addEventListener?.('change', relayout);
  onGunLayoutChange(() => { if (!failed) { try { placeGuns(); } catch (error) { fail(error); } } }); // round start / end: the selection moved
  installRig(implementation);
  setRigFlag('spine');
}

export async function startCannonRig() {
  try {
    await load();
  } catch (error) {
    console.warn('cannon rig unavailable; procedural cannon', error);
    failed = true;
    resetRig();
    setRigFlag('procedural');
  }
  if (DEV) {
    window.__swoobRig = {
      get flag() { return document.documentElement.dataset.rig; },
      get dev() { return dev; },
      get state() { return rigState; },
      get spine() { return S; },
      force(where) { dev.forceThrow = where; },
      drawSkeleton, visibleBounds, placeGuns, queue,
    };
  }
}
