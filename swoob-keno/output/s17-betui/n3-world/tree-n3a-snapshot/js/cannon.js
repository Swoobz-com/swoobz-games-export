/* SWOOB KENO presentation-only cannon flight.
 * The flight has no outcome input. game.js reveals hit or miss only after this promise resolves.
 *
 * RIG SEAM (HIT-RULES-D14 §2.1). Two calls, one implementation object, procedural by default:
 *   rig.fire(gunName, gunNode, ctx)  — called once per shot. A rig with leadMs > 0 is called
 *                                      leadMs BEFORE the fire frame (anticipation, f -2); ctx.fireAt is
 *                                      the absolute performance.now() of the FIRE frame (f 0). The shell
 *                                      always leaves at ctx.fireAt, whatever the rig does. gunNode is null
 *                                      since S7r3: the guns are drawn by the rig, there is no DOM gun.
 *   rig.impact(cell, variant)        — called on the landing frame (fire + --shell-flight-ms),
 *                                      variant 'HIT' | 'SPLASH'. Never awaited by the shot clock. It may return
 *                                      { node, done }: its surface and a promise that resolves when the effect has
 *                                      ended (INT-C1: the first lid waits for it when it overlaps a chest tile).
 *   rig.mouth(gunName)   (optional)  — viewport point of the gun's mouth in its current pose; the shell spawns there.
 * The Spine implementation (js/cannon-rig.js on art/s13/rig) plugs in with installRig({ leadMs, fire, impact, mouth }).
 * Which rig and which guns fire is decided once per round (beginGunRound / endGunRound, called by game.js), never mid-round.
 * Neither call may receive, or vary with, wager, payout, hit count or pick count: the gun is chosen by
 * geometry only, and the variant is the one bit the landing already shows. */

import { EASE, tween } from '../framework/motion.js';
import { readTimings } from '../framework/timing.js';
import { isRM, onRMChange } from './rm.js';

const TIMING_SCHEMA = Object.freeze({
  shellStart: '--shell-start-ms',
  shellFlight: '--shell-flight-ms',
  burstLifetime: '--cannon-burst-lifetime-ms',
  splashLifetime: '--splash-lifetime-ms',
});
const PUFF_TRAVEL = 0.18;
const SHELL_APEX_RATIO = 0.22;
const SHELL_ROTATION_DEG = 180;

const TIE_PX = 0.5; // an exact geometric tie resolves by name, i.e. to the left gun

/* Gun geometry of record (s13-w2: the rest `mouth` bones of the ARM S re-cut in art/s13/rig; was art/r3/rig/v2/geometry_v2.json). Rest mouths are y-down:
 * desktop in backdrop px of art/s11/backdrop/desktop-s11.png (2752x1536, drawn `center / cover` on .ground, inset -8px); phone in
 * bastion px of the re-cut bastion_bl plate (540x506, the rig's root = its top-left). _s7r3-probe.mjs checks these against the
 * runtime's own `mouth` bone at rest. */
export const GUN_GEOMETRY = Object.freeze({
  backdrop: Object.freeze({ width: 2752, height: 1536, groundInset: 8 }),
  desktop: Object.freeze({ bl: Object.freeze({ mouth: Object.freeze([348.041, 1125.474]) }), br: Object.freeze({ mouth: Object.freeze([2410.664, 1125.429]) }) }),
  bastion: Object.freeze({
    width: 540, height: 506, mouth: Object.freeze([307.753, 86.496]),
    scale: 0.30, smallScale: 0.24,      // RULING-GUNS §4: 162x152 CSS px; its 0.24 / off-screen fallbacks for a narrow gap
    left: -0.04, bottomVh: 1.03,       // root left = -4 % vw, bottom edge = 103 % vh
    // (the off-screen fallback origin moved to PHONE_ORIGIN / leftOrigin below: S8.43 P2, x = 5, M3)
  }),
});
const DESKTOP_QUERY = '(min-width: 1024px) and (orientation: landscape)';
/* S10 M3 · HIT-RULES-D14 S8.43 (V63): P1 the phone gun shows only when its box clears the board and every control by >= MARGIN px;
 * P2 otherwise every shot starts from ONE fixed point X px in from the left viewport edge (orchestrator ruling r10: 5, not 0), its y
 * fixed per layout: Y_VH of the viewport height if that lies below the centre of the bottom board row and at least half a shell
 * above the bar (the bottom zone), else the middle of that band. Geometry only, never an outcome (T4). The shell sprite is 40 px
 * (arcade.css .cannon-shell, centred), so x = 5 puts (20 + 5) / 40 = 62.5 % of it on screen on the first frame (P3: >= 60 %). */
const PHONE_ORIGIN = Object.freeze({ X: 5, Y_VH: 0.88, SHELL_HALF: 20, MARGIN: 6 });
function leftOrigin(width, height) {
  const cells = document.querySelectorAll('#board .cell'), last = cells.length ? cells[cells.length - 1].getBoundingClientRect() : null;
  const bar = document.querySelector('.bottom-zone'), barTop = bar ? bar.getBoundingClientRect().top : height;
  const rowCentre = last ? last.top + last.height / 2 : height * 0.8, yMax = barTop - PHONE_ORIGIN.SHELL_HALF, y0 = PHONE_ORIGIN.Y_VH * height;
  const y = y0 > rowCentre && y0 <= yMax ? y0 : rowCentre < yMax ? (rowCentre + yMax) / 2 : yMax;
  return Object.freeze({ x: PHONE_ORIGIN.X, y: Math.round(y * 10) / 10 });
}

// S7r6 (M2): parsed once per root class list (html.turbo), so a shot never calls getComputedStyle for its timings
let timingMemo = null, timingKey = null;
const timing = () => {
  const key = document.documentElement.className;
  if (key !== timingKey || !timingMemo) { timingMemo = readTimings(TIMING_SCHEMA); timingKey = key; }
  return timingMemo;
};
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const waitUntil = at => wait(Math.max(0, at - performance.now()));
const layer = () => document.getElementById('fxLayer');

function centre(node) {
  const rect = node.getBoundingClientRect();
  return Object.freeze({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });
}

/* Cell centre with the ambient board swell (±3 px, ±0.25°) taken out, so the gun choice is a fixed
 * function of the cell's LAYOUT position — never of the swell phase, and never of the outcome. */
function layoutCentre(cell) {
  const board = cell.closest('.board');
  const seen = centre(cell);
  if (!board) return seen;
  const style = getComputedStyle(board);
  const m = style.transform && style.transform !== 'none' ? new DOMMatrixReadOnly(style.transform) : new DOMMatrixReadOnly();
  const staticShift = Number.parseFloat(style.getPropertyValue('--board-shift-y')) || 0;
  const b = centre(board);
  const inverse = new DOMMatrixReadOnly([m.a, m.b, m.c, m.d, 0, 0]).inverse();
  const local = new DOMPointReadOnly(seen.x - b.x, seen.y - b.y).matrixTransform(inverse);
  return Object.freeze({ x: b.x - m.e + local.x, y: b.y - m.f + staticShift + local.y });
}

/* ---------- gun layout: which rig fires, decided ONCE PER ROUND (WIRING v2fix "Narrow desktops") ----------
 * A desktop gun is VISIBLE when its rest mouth is inside the viewport AND at least half of its rest pixels (carriage +
 * barrel, alpha > 0.5, handed over by the rig via setGunPixels) are. `center / cover` crops the backdrop symmetrically,
 * so bl and br leave the screen together below W/H ~1.51 (1024x768, 1280x1024, landscape tablets). With no visible
 * desktop gun the bastion rig takes over, pinned bottom-left exactly like on phone, so no flame ever pops at a screen
 * edge with no gun behind it. The selection (rig, visible guns, bastion scale) is frozen by beginGunRound() for the
 * whole round: a resize mid-round re-maps the geometry but never swaps the gun or the rig; endGunRound() re-decides. */
let layoutCache = null;
let roundSelection = null;      // the frozen selection of the running round, null between rounds
let gunPixels = null;           // { bl, br, phone: Float32Array [x, y, ...] plate px, y-down } from the rig; null = mouth-only
const layoutListeners = new Set();
const VISIBLE_SHARE = 0.5;
const CONTROL_SELECTORS = Object.freeze(['.board', '.action-plaque', '.controls', '.money', '.run-controls']);
function invalidateLayout() { layoutCache = null; }
addEventListener('resize', invalidateLayout);
matchMedia(DESKTOP_QUERY).addEventListener?.('change', invalidateLayout);

/* Fraction of a gun's rest pixels inside the viewport; map(x, y) takes plate px to viewport CSS px. */
function visibleShare(points, map, width, height) {
  if (!points?.length) return null;
  let inside = 0;
  for (let i = 0; i < points.length; i += 2) {
    const p = map(points[i], points[i + 1]);
    if (p.x >= 0 && p.x < width && p.y >= 0 && p.y < height) inside++;
  }
  return inside / (points.length / 2);
}

/* The rects the bastion must never cover: the board and every rendered in-page control, clipped to the viewport. Drawer
 * contents are skipped: a closed drawer is visibility:hidden, and an open one is an overlay above the bastion. */
export function blockedRects(width, height) {
  const rects = [];
  const add = (node, name) => {
    if (!node || node.hidden || node.closest('.drawer')) return;
    if (node.checkVisibility && !node.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return;
    const r = node.getBoundingClientRect();
    const left = Math.max(0, r.left), top = Math.max(0, r.top), right = Math.min(width, r.right), bottom = Math.min(height, r.bottom);
    if (right > left && bottom > top) rects.push(Object.freeze({ name, left, top, right, bottom }));
  };
  for (const selector of CONTROL_SELECTORS) add(document.querySelector(selector), selector);
  for (const button of document.querySelectorAll('button')) add(button, `button#${button.id || '?'}`);
  return rects;
}

function desktopGuns(width, height) {
  const { width: bw, height: bh, groundInset } = GUN_GEOMETRY.backdrop;
  const gw = width + 2 * groundInset, gh = height + 2 * groundInset;
  const s = Math.max(gw / bw, gh / bh);
  const bx = (gw - bw * s) / 2, by = (gh - bh * s) / 2; // backdrop top-left in .ground-local CSS px
  const map = (x, y) => ({ x: -groundInset + bx + s * x, y: -groundInset + by + s * y }); // viewport, swell excluded
  const guns = {};
  for (const [name, gun] of Object.entries(GUN_GEOMETRY.desktop)) {
    const mouth = map(gun.mouth[0], gun.mouth[1]);
    const mouthOn = mouth.x >= 0 && mouth.x <= width && mouth.y >= 0 && mouth.y <= height;
    const share = visibleShare(gunPixels?.[name], map, width, height);
    guns[name] = Object.freeze({ mouth: Object.freeze(mouth), mouthOn, share, visible: mouthOn && (share === null || share >= VISIBLE_SHARE) });
  }
  return { s, bx, by, guns };
}

function bastionPlacement(width, height, frozen) {
  const g = GUN_GEOMETRY.bastion;
  const plaque = document.querySelector('.action-plaque');
  const plaqueLeft = plaque ? plaque.getBoundingClientRect().left / width : 1;
  const left = g.left * width;
  /* S16 J-kanon: optional lift (px) of the bastion's bottom edge, read from the CSS custom property --bastion-lift. Only the V2 layer sets it (to the
   * bottom safe-area inset, so on a phone with a home-indicator band the gun stands above the tall money strip instead of behind it). Absent = 0 =
   * the shipped geometry. The gun stands LIFT_SLACK px lower than the inset itself, so the 6 px clearance test below still passes while the V2 dock
   * is at its smallest compass (--fd 100). Read once per layout decision (layoutCache), never per frame. Presentation only: the shell origin
   * follows the gun mouth. */
  const LIFT_SLACK = 6;
  const lift = Math.max(0, (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--bastion-lift')) || 0) - LIFT_SLACK);
  const bottom = g.bottomVh * height - lift;
  const box = k => ({ left, top: bottom - g.height * k, right: left + g.width * k, bottom });
  /* RULING-GUNS §4 fallbacks, read as "the bastion must clear the control panel": 0.30 if its right edge stays left of
   * the plaque AND it covers neither the board nor any control, else 0.24 if that clears, else off-screen. The ruling's
   * literal "< 40 % vw -> 0.24" would shrink the gun on the Pixel 7 it was ruled on (plaque at 38.3 % vw, bastion right
   * edge 35.3 %), so the clearance decides. The same rule serves phone and the narrow-desktop fallback. */
  let k = frozen?.k, hidden = frozen?.hidden;
  if (k === undefined) {
    const blocked = blockedRects(width, height);
    const M = PHONE_ORIGIN.MARGIN;   // S8.43 P1: the gun box clears the board and the controls by >= 6 px
    const clears = scale => {
      const b = box(scale);
      if (b.right + M > plaqueLeft * width) return false;
      const l = Math.max(0, b.left), t = Math.max(0, b.top), r = Math.min(width, b.right), bt = Math.min(height, b.bottom);
      return blocked.every(o => Math.min(r, o.right + M) <= Math.max(l, o.left - M) || Math.min(bt, o.bottom + M) <= Math.max(t, o.top - M));
    };
    hidden = !clears(g.smallScale);
    k = clears(g.scale) ? g.scale : g.smallScale;
  }
  const { top } = box(k);
  const map = (x, y) => ({ x: left + k * x, y: top + k * y });
  const mouth = hidden ? leftOrigin(width, height) : map(g.mouth[0], g.mouth[1]);   // S8.43 P2 (M3): x = 5, y between the bottom row and the bar
  const share = hidden ? 0 : visibleShare(gunPixels?.phone, map, width, height);
  return { k, left, top, hidden, plaqueLeft, mouth, share };
}

function computeGunLayout(frozen = null) {
  const root = document.documentElement;
  const width = root.clientWidth, height = root.clientHeight;
  const viewport = matchMedia(DESKTOP_QUERY).matches ? 'desktop' : 'phone';
  const desk = viewport === 'desktop' ? desktopGuns(width, height) : null;
  const rigKind = frozen ? frozen.mode : desk && Object.values(desk.guns).some(gun => gun.visible) ? 'desktop' : 'phone';
  if (rigKind === 'desktop') {
    const d = desk ?? desktopGuns(width, height); // a desktop round keeps its guns even if the viewport class flips mid-round
    const guns = {};
    for (const [name, gun] of Object.entries(d.guns)) {
      guns[name] = Object.freeze({ mouth: gun.mouth, mouthOn: gun.mouthOn, share: gun.share, available: frozen ? frozen.available[name] : gun.visible });
    }
    const available = Object.freeze(Object.fromEntries(Object.entries(guns).map(([n, gun]) => [n, gun.available])));
    return Object.freeze({ mode: 'desktop', viewport, fallback: false, width, height, s: d.s, groundX: d.bx, groundY: d.by, guns: Object.freeze(guns),
      selection: Object.freeze({ mode: 'desktop', available }), frozen: !!frozen });
  }
  /* `mode: 'phone'` = the bastion rig (phone portrait, and the narrow-desktop fallback: `fallback` says which). */
  const b = bastionPlacement(width, height, frozen);
  const desktopCheck = desk ? Object.freeze(Object.fromEntries(Object.entries(desk.guns).map(([n, gun]) => [n, Object.freeze({ mouthOn: gun.mouthOn, share: gun.share })]))) : null;
  return Object.freeze({ mode: 'phone', viewport, fallback: viewport === 'desktop', desktopCheck, width, height, k: b.k, left: b.left, top: b.top, hidden: b.hidden,
    plaqueLeft: b.plaqueLeft, guns: Object.freeze({ phone: Object.freeze({ mouth: Object.freeze(b.mouth), share: b.share, available: true }) }),
    selection: Object.freeze({ mode: 'phone', k: b.k, hidden: b.hidden }), frozen: !!frozen });
}
let lastSelection = null;       // the last selection that was decided without a throw: beginGunRound's fallback (S7r5)
let roundProcedural = false;    // this round plays the procedural cannon (a throw in beginGunRound with no selection to keep)
let roundOpen = false;          // between beginGunRound() and endGunRound()
let roundEpoch = 0;             // bumped by every beginGunRound(); a deferred end-of-round re-decide checks it (S7r6)
export function gunLayout() {
  if (!layoutCache) {
    const computed = computeGunLayout(roundSelection);
    if (!roundSelection) {
      /* S7r6 (verotty s7r5 MINOR 1): a round that started without a selection (the procedural fallback after a throw in
       * beginGunRound) freezes the first selection it manages to decide, so no later shot re-chooses and a mid-round
       * resize never moves the burst to another gun or rig. Between rounds it stays the clean fallback. */
      if (roundOpen) roundSelection = computed.selection;
      else lastSelection = computed.selection;
    }
    layoutCache = computed;
  }
  return layoutCache;
}
const sameSelection = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function notifyLayout() { for (const listener of layoutListeners) listener(); }
/** The rig re-places its canvases when the selection may have changed (round start / round end). */
export function onGunLayoutChange(listener) { layoutListeners.add(listener); }
/** The rig hands over each gun's rest pixels (carriage + barrel, alpha > 0.5) once, at load. */
export function setGunPixels(pixels) { gunPixels = pixels; layoutCache = null; }
/** Called by the round once, before its first shot: decide which rig and which guns fire this round, and freeze it.
 * Never throws (S7r5): the PLAY press must reach round.commit(). If the layout read throws, the round keeps the last
 * selection that was decided cleanly; with none to keep, this round plays the procedural cannon. */
export function beginGunRound() {
  const before = layoutCache?.selection ?? null;
  roundEpoch++;
  roundOpen = false; // the decide below must not freeze through gunLayout(): it is the round's selection by assignment
  roundProcedural = false;
  let selection = null;
  try {
    roundSelection = null;
    layoutCache = null;
    selection = gunLayout().selection;
  } catch (error) {
    console.error('gun layout decide failed; keeping the last selection', error);
    selection = lastSelection;
    if (!selection) roundProcedural = true;
  }
  roundSelection = selection;
  roundOpen = true;
  layoutCache = null; // the next read re-maps the geometry under the frozen selection
  try {
    if (!roundProcedural && !sameSelection(before, selection)) notifyLayout();
  } catch (error) { console.error('gun layout notify failed', error); }
  return selection;
}
/** Called when the round has settled (or recovered): the next read re-decides the selection. Never throws.
 * S7r6 (M2): the re-decide reads the viewport (clientWidth, getBoundingClientRect). Run inline it forced the style
 * recalc of the re-arm reset (40 cells) inside the round's last task, a 51-56 ms task at 4x CPU on a quiet host. It
 * now runs in its own task after the frame has rendered, and is skipped if the next round has begun (that round
 * decides and notifies itself). */
const RE_DECIDE_DELAY_MS = 0; // bookkeeping only: a macrotask after the current frame, no animation reads it (RG-C5)
export function endGunRound() {
  const before = roundSelection;
  roundSelection = null;
  roundOpen = false;
  roundProcedural = false;
  layoutCache = null;
  if (!before) return;
  const epoch = roundEpoch;
  setTimeout(() => {
    if (epoch !== roundEpoch || roundOpen) return;
    try {
      if (!sameSelection(before, gunLayout().selection)) notifyLayout();
    } catch (error) { console.error('gun layout re-decide failed', error); }
  }, RE_DECIDE_DELAY_MS);
}

/* The ground swell (±6 px, 25 s) moves the painted desktop carriages; the bastion is pinned to the viewport. */
function groundShiftY(layout) {
  if (layout.mode !== 'desktop') return 0;
  const ground = document.querySelector('.ground');
  return ground ? ground.getBoundingClientRect().top + GUN_GEOMETRY.backdrop.groundInset : 0;
}
function restMouth(gunName, layout = gunLayout()) {
  const gun = layout.guns[gunName];
  if (!gun) throw new Error(`no gun ${gunName} in ${layout.mode} layout`);
  return gun.mouth;
}

/* Nearest VISIBLE gun to the target cell, measured mouth-at-rest to cell layout centre, under this round's frozen
 * selection. Desktop rig: bl or br (a gun that is not visible is not available). Bastion rig (phone, and the narrow-desktop
 * fallback): the one bastion. */
export function gunForCell(cellIndex, targetCell = document.querySelector(`.cell[data-index="${cellIndex}"]`)) {
  if (!targetCell) throw new Error(`target cell missing for ${cellIndex}`);
  const layout = gunLayout();
  const target = layoutCentre(targetCell);
  const ranked = Object.entries(layout.guns).map(([name, gun]) => ({
    name, distance: gun.available ? Math.hypot(target.x - gun.mouth.x, target.y - gun.mouth.y) : Number.POSITIVE_INFINITY,
  })).sort((a, b) => (Math.abs(a.distance - b.distance) <= TIE_PX ? a.name.localeCompare(b.name) : a.distance - b.distance));
  if (!ranked.length || !Number.isFinite(ranked[0].distance)) throw new Error(`no visible cannon for cell ${cellIndex}`);
  return ranked[0].name;
}

function makeNode(className) {
  const node = document.createElement('span');
  node.className = className;
  node.setAttribute('aria-hidden', 'true');
  return node;
}

/* Procedural fallback muzzle (fx plates in CSS); only used when the Spine runtime is not installed. */
function fireBurst(gunName, start, target, burstLifetime) {
  if (isRM()) return; // S8.42: the cannon is static under reduced motion (no burst, no muzzle)
  const node = makeNode('cannon-burst');
  node.style.left = `${start.x}px`;
  node.style.top = `${start.y}px`;
  node.style.setProperty('--puff-dx', `${(target.x - start.x) * PUFF_TRAVEL}px`);
  node.style.setProperty('--puff-dy', `${(target.y - start.y) * PUFF_TRAVEL}px`);
  node.dataset.gun = gunName;
  layer().appendChild(node);
  setTimeout(() => node.remove(), burstLifetime);
}

async function flyShell(start, target, shellFlight) {
  // S8.42: no shell under reduced motion, and the landing keeps the NORMAL landing time (fire + flight): the tween would jump to
  // its end in one frame under RM (framework/motion.js) and land ~320 ms early (S10 M1 finding m7)
  if (isRM()) { await wait(shellFlight); return null; }
  const shell = makeNode('cannon-shell');
  shell.style.left = `${start.x}px`;
  shell.style.top = `${start.y}px`;
  layer().appendChild(shell);
  const dx = target.x - start.x;
  const dy = target.y - start.y;
  const apex = Math.hypot(dx, dy) * SHELL_APEX_RATIO;
  await tween(shellFlight, linearT => {
    const parabola = -4 * apex * linearT * (1 - linearT);
    shell.style.transform = `translate(${dx * linearT}px, ${dy * linearT + parabola}px) rotate(${SHELL_ROTATION_DEG * linearT}deg)`;
  }, EASE.linear);
  shell.remove();
  /* S11 T3: the tween resolves inside the animation-frame callbacks of the frame that draws the landing, so this continuation still runs
   * in that frame and the document timeline holds that frame's time (= its requestAnimationFrame timestamp). Returned so the landing
   * sound can be handed over on the CONFIRMED landing frame. Reduced motion (no shell, a timer) returns null. Timing only, no outcome. */
  return document.timeline && typeof document.timeline.currentTime === 'number' ? document.timeline.currentTime : null;
}

/* Procedural fallback splash (fx plates in CSS). */
function splash(targetCell, lifetime) {
  const target = centre(targetCell);
  const node = makeNode('cannon-splash');
  node.style.left = `${target.x}px`;
  node.style.top = `${target.y}px`;
  layer().appendChild(node);
  return { node, done: new Promise(resolve => setTimeout(() => { node.remove(); resolve(); }, lifetime)) };
}

/* Default implementation = the procedural cannon (fallback since S7r3): no gun sprite, a muzzle burst at the rest mouth
 * and the splash plates. HIT impact is procedural in the cell's own hit beat (js/chest-ceremony.js). */
const PROCEDURAL_RIG = Object.freeze({
  leadMs: 0,
  fire(gunName, _gunNode, ctx) {
    fireBurst(gunName, ctx.start, ctx.target, ctx.burstLifetime);
  },
  impact(cell, variant) {
    return variant === 'SPLASH' ? splash(cell, timing().splashLifetime) : null;
  },
  mouth: null,
});
let rig = PROCEDURAL_RIG;

export function installRig(implementation) {
  if (!implementation || typeof implementation.fire !== 'function' || typeof implementation.impact !== 'function') throw new Error('rig needs fire() and impact()');
  const leadMs = Number(implementation.leadMs ?? 0);
  if (!Number.isFinite(leadMs) || leadMs < 0) throw new Error('rig leadMs must be a non-negative number');
  const mouth = typeof implementation.mouth === 'function' ? implementation.mouth : null;
  // M3: busy() is carried over too; it was dropped here, so rigBusy() always read false for the Spine rig and the normal re-arm
  // never waited for the rig's last impact (in turbo the last splash still ran at re-arm; the re-arm gate caught it)
  const busy = typeof implementation.busy === 'function' ? implementation.busy : null;
  rig = Object.freeze({ leadMs, fire: implementation.fire, impact: implementation.impact, mouth, busy });
}
export function resetRig() { rig = PROCEDURAL_RIG; }
const activeRig = () => (roundProcedural ? PROCEDURAL_RIG : rig);
export function fireLeadMs() { return activeRig().leadMs; }
/** Re-arm (normal): true while the rig still plays or has a clip queued (the procedural cannon has no clips). */
export function rigBusy() { const r = activeRig(); return typeof r.busy === 'function' ? r.busy() : false; }
// INT-C2: on a switch INTO reduced motion a shell still in flight leaves the screen at once (its landing time is unchanged:
// the flight promise keeps running on the detached node); the procedural muzzle bursts and splashes go too
onRMChange((rm, into) => { if (!into) return; document.querySelectorAll('.cannon-shell, .cannon-burst, .cannon-splash').forEach(n => n.remove()); });

/** Rig seam, call 1 — the gun beat. Identical for every shot. */
export function playGunFire(gunName, gun, ctx) {
  try { activeRig().fire(gunName, gun, ctx); } catch (error) { console.error('fire rig failed', error); } // the shell still flies
}

/** Rig seam, call 2 — the cell-mounted impact, on the landing frame. Returns { node, done } or null (no effect to wait for). */
export function playImpact(cell, variant) {
  if (variant !== 'HIT' && variant !== 'SPLASH') throw new Error(`unknown impact variant ${variant}`);
  if (isRM()) return null; // S8.42: no impact rig (HIT / SPLASH) under reduced motion
  try {
    const effect = activeRig().impact(cell, variant);
    // S11 M1: `shown` (optional) resolves with the frame time of the impact's first VISIBLE draw (null: it never showed); the procedural
    // splash has none: it is visible on the frame that attaches it
    return effect && effect.node && effect.done && typeof effect.done.then === 'function' ? effect : null;
  } catch (error) { console.error('impact rig failed', error); return null; }
}

/* Where the shell spawns: the rig's mouth bone in its current pose, else the rest mouth plus the ground swell. */
function launchPoint(gunName, layout) {
  try {
    const point = activeRig().mouth?.(gunName);
    if (point && Number.isFinite(point.x) && Number.isFinite(point.y)) return point;
  } catch (error) { console.error('rig mouth failed', error); }
  const rest = restMouth(gunName, layout);
  return Object.freeze({ x: rest.x, y: rest.y + groundShiftY(layout) });
}

/** Called leadMs before the fire frame; resolves on the landing frame, with that frame's timestamp (null under reduced motion). */
export async function fireCannon(cellIndex, targetCell, fireAt = performance.now()) {
  const values = timing();
  const gunName = gunForCell(cellIndex, targetCell);
  const layout = gunLayout();
  if (!layer()) throw new Error(`cannon layer missing for ${gunName}`);
  const target = centre(targetCell);
  const rest = restMouth(gunName, layout);
  const start = Object.freeze({ x: rest.x, y: rest.y + groundShiftY(layout) });
  playGunFire(gunName, null, { fireAt, start, target, burstLifetime: values.burstLifetime });
  await waitUntil(fireAt + values.shellStart);
  return flyShell(launchPoint(gunName, layout), target, values.shellFlight);
}
