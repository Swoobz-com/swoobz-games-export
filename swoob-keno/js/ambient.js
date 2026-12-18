/* SWOOB KENO — water light (S8.33) + at most two ambient accents outside the board (S8.32), ported from the approved preview
 * (output/REFERENCE-r15/ambient.js, S10 M2).
 * - Water light: ONE layer, ONE animation, water pixels only (the water mask), below every tile layer, drift 40 s, own const
 *   clock; never reacts to a hit, a win or turbo. Reduced motion: a static frame.
 * - Accents: a waving flag and a crab that now and then walks the beach (v4 strips). Schedules come from a seeded PRNG, never
 *   from outcomes. Every frame stays outside the board, the marquee, the plaque and the gun canvas, else it is not shown.
 *   S8.43 P4: flag and crab are hidden below 480 CSS px (every phone in portrait). Reduced motion: flag static, crab absent.
 *   Tab hidden: both pause. */

import { CROP, WATER_MASK } from './s8-art-data.js';
import { backdrop, metrics } from './board-fx.js';
import { isRM, onRMChange } from './rm.js';

const META = CROP.ambient || {};
const ART = new URL('../art/s8/v4/out/', import.meta.url).href;
export const AMB = Object.freeze({
  WATER: { TILE: 128, SITES: 9, SHOW_PX: 420, DRIFT_MS: 40000, OPACITY: 0.55, WARP: 7, BLUR: 2.2, EDGE: 9 },
  FLAG: { SRC: ART + 'ambient_flag_strip.png', FOOTS: [[372, 240], [1545, 325]], H: 120, POLE_X: 3 },
  CRAB: { SRC: ART + 'ambient_crab_strip.png', PATHS: [[[205, 505], [420, 505]], [[1160, 352], [1560, 352]]], H: 27, SPEED_CSS: 40, GAP_MIN: 6000, GAP_SPAN: 8000, SEED: 0x5eed1 },
});
export const P4 = Object.freeze({ MIN_W: 480, MARGIN: 6 });
let crabAnims = [];
let anims = [], crabTimer = 0, drift = null, texReady = false, flag = null, crab = null, flagCycle = null;
const rnd = mulberry(AMB.CRAB.SEED);

function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function cover() { const b = backdrop(); return { s: b.s, map: p => ({ x: b.ox + p[0] * b.s, y: b.oy + p[1] * b.s }) }; }
function blocked() {
  const out = [];
  ['.marquee', '.bottom-zone', '#play', '.layout-drawer-tab', '.rig-gun', '.run-controls .btn.util'].forEach(s => document.querySelectorAll(s).forEach(e => { if (!e.hidden) { const r = e.getBoundingClientRect(); if (r.width) out.push(r); } }));
  const b = document.querySelector('#board');
  if (b) { const r = b.getBoundingClientRect(); out.push({ left: r.left, right: r.right, top: r.top - 0.8 * metrics.S, bottom: r.bottom }); }
  const l = document.querySelector('.stage-wrap'); if (l) out.push(l.getBoundingClientRect());
  return out;
}
// M2b: the blocked rects are read ONCE per layout pass (all reads before any write), not once per candidate anchor: re-reading them
// after the accent's own style writes forced a layout per candidate (217 ms at phone 4x inside the reduced-motion switch)
let blockedNow = null;
function clear(rect) {
  if (rect.left < 0 || rect.top < 0 || rect.right > innerWidth || rect.bottom > innerHeight) return false;
  const m = P4.MARGIN;
  return (blockedNow || blocked()).every(o => rect.right + m <= o.left || rect.left >= o.right + m || rect.bottom + m <= o.top || rect.top >= o.bottom + m);
}
// a tileable Voronoi-edge caustic, built once in small chunks (no long task), drifted by transform
function buildCaustic(done) {
  const N = AMB.WATER.TILE, cv = document.createElement('canvas'); cv.width = cv.height = N;
  const ctx = cv.getContext('2d'), img = ctx.createImageData(N, N), r = mulberry(0xc0ffee), pts = [];
  for (let i = 0; i < AMB.WATER.SITES; i++) pts.push([r() * N, r() * N]);
  let y = 0;
  (function chunk() {
    const yEnd = Math.min(N, y + 4);
    for (; y < yEnd; y++) for (let x = 0; x < N; x++) {
      let d1 = 1e9, d2 = 1e9; const A = AMB.WATER.WARP;
      const wx = x + A * Math.sin(2 * Math.PI * 2 * y / N), wy = y + A * Math.sin(2 * Math.PI * 3 * x / N);
      for (let k = 0; k < pts.length; k++) for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) {
        const dx = wx - pts[k][0] - ox * N, dy = wy - pts[k][1] - oy * N, d = dx * dx + dy * dy;
        if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
      }
      const e = Math.sqrt(d2) - Math.sqrt(d1), v = Math.max(0, 1 - e / AMB.WATER.EDGE), a = Math.round(200 * v * v * v);
      const o = (y * N + x) * 4; img.data[o] = img.data[o + 1] = img.data[o + 2] = 255; img.data[o + 3] = a;
    }
    if (y < N) setTimeout(chunk, 0);
    else {
      ctx.putImageData(img, 0, 0);
      const big = document.createElement('canvas'); big.width = big.height = 3 * N;
      const g = big.getContext('2d'); g.filter = `blur(${AMB.WATER.BLUR}px)`;
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) g.drawImage(cv, i * N, j * N);
      const out = document.createElement('canvas'); out.width = out.height = N;
      out.getContext('2d').drawImage(big, N, N, N, N, 0, 0, N, N);
      done(out.toDataURL());
    }
  })();
}
function water() {
  const layer = document.createElement('div'), tex = document.createElement('div');
  layer.className = 'waterlight'; tex.className = 'wl-tex'; layer.setAttribute('aria-hidden', 'true');
  layer.appendChild(tex);
  layer.style.webkitMaskImage = layer.style.maskImage = `url("${WATER_MASK}")`;
  document.querySelector('.ambient').before(layer);
  const b = backdrop(), size = `${(2752 * b.s).toFixed(1)}px ${(1536 * b.s).toFixed(1)}px`, pos = `${b.ox.toFixed(1)}px ${b.oy.toFixed(1)}px`;
  layer.style.webkitMaskSize = layer.style.maskSize = size; layer.style.webkitMaskPosition = layer.style.maskPosition = pos;
  buildCaustic(url => {
    tex.style.backgroundImage = `url("${url}")`;
    tex.style.backgroundSize = `${AMB.WATER.SHOW_PX}px ${AMB.WATER.SHOW_PX}px`;
    layer.style.opacity = AMB.WATER.OPACITY;
    texReady = true; waterMotion();
  });
}
function waterMotion() {
  const tex = document.querySelector('.wl-tex'); if (!tex || !texReady) return;
  if (isRM()) { if (drift) { drift.cancel(); anims = anims.filter(x => x !== drift); drift = null; } return; }
  if (drift) return;
  const p = AMB.WATER.SHOW_PX;
  drift = tex.animate([{ transform: 'translate(0px, 0px)' }, { transform: `translate(${-p}px, ${-p}px)` }], { duration: AMB.WATER.DRIFT_MS, iterations: Infinity, easing: 'linear' });
  anims.push(drift);
}
function strip(meta, src) {
  const box = document.createElement('div'), st = document.createElement('div');
  box.className = 'amb-box'; st.className = 'amb-strip';
  st.style.width = meta.frames * 100 + '%'; st.style.backgroundImage = `url("${src}")`;
  box.appendChild(st);
  return box;
}
const cycle = (el, meta) => el.firstChild.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-100%)' }], { duration: meta.frames / meta.fps * 1000, iterations: Infinity, easing: `steps(${meta.frames}, end)` });
function accents() {
  const layer = document.querySelector('.ambient');
  flag = strip(META.flag, AMB.FLAG.SRC); flag.classList.add('amb-flag');
  crab = strip(META.crab, AMB.CRAB.SRC); crab.classList.add('amb-crab');
  layer.appendChild(flag); layer.appendChild(crab);
  layoutAccents();
  accentMotion();
}
function accentMotion() {
  if (!flag) return;
  if (isRM()) {
    if (flagCycle) { flagCycle.cancel(); anims = anims.filter(x => x !== flagCycle); flagCycle = null; }
    clearTimeout(crabTimer); crabTimer = 0; crabAnims.forEach(a => a.cancel()); crabAnims = []; crab.hidden = true;   // M2b: kept refs, no getAnimations() style flush in the switch
    anims = anims.filter(x => x.playState !== 'idle');
    return;
  }
  // M3b (idle perf): the flag's strip loop runs only while the flag is SHOWN; a hidden flag (phones, S8.43 P4) kept a running
  // animation that cost a style / animation update every frame and showed nothing
  if (flag.hidden) { if (flagCycle) { flagCycle.cancel(); anims = anims.filter(x => x !== flagCycle); flagCycle = null; } }
  else if (!flagCycle) { flagCycle = cycle(flag, META.flag); anims.push(flagCycle); }
  if (!crabTimer) scheduleCrab();
}
function layoutAccents() {
  blockedNow = blocked();
  try { placeAccents(); } finally { blockedNow = null; }
}
function placeAccents() {
  const c = cover(), fh = AMB.FLAG.H * c.s, fw = fh * META.flag.frameW / META.flag.frameH, px = AMB.FLAG.POLE_X * fh / META.flag.frameH;
  flag.hidden = true;
  const narrow = innerWidth < P4.MIN_W;
  for (let i = 0; i < AMB.FLAG.FOOTS.length && !narrow; i++) {
    const f = c.map(AMB.FLAG.FOOTS[i]);
    if (!clear({ left: f.x - px, top: f.y - fh, right: f.x - px + fw, bottom: f.y })) continue;
    Object.assign(flag.style, { left: f.x - px + 'px', top: f.y - fh + 'px', width: fw + 'px', height: fh + 'px' });
    flag.hidden = false; break;
  }
  const ch = AMB.CRAB.H * c.s, cw = ch * META.crab.frameW / META.crab.frameH;
  crab.style.width = cw + 'px'; crab.style.height = ch + 'px'; crab._ok = false; crab.hidden = true;
  for (let j = 0; j < AMB.CRAB.PATHS.length && !isRM() && !narrow; j++) {
    const a = c.map(AMB.CRAB.PATHS[j][0]), b = c.map(AMB.CRAB.PATHS[j][1]);
    if (!clear({ left: Math.min(a.x, b.x) - cw / 2, top: a.y - ch / 2, right: Math.max(a.x, b.x) + cw / 2, bottom: a.y + ch / 2 })) continue;
    crab._path = { a, b, w: cw, h: ch, ms: Math.abs(b.x - a.x) / (AMB.CRAB.SPEED_CSS * c.s / 0.5858) * 1000 };
    crab._ok = true; break;
  }
}
function scheduleCrab() { clearTimeout(crabTimer); crabTimer = setTimeout(walk, AMB.CRAB.GAP_MIN + rnd() * AMB.CRAB.GAP_SPAN); }
function walk() {
  crabTimer = 0;
  if (isRM()) return;
  if (!crab._ok || document.hidden) { scheduleCrab(); return; }
  const p = crab._path, dir = rnd() < 0.5 ? 1 : -1, from = dir > 0 ? p.a : p.b, to = dir > 0 ? p.b : p.a;
  crab.hidden = false; crab.style.left = '0px'; crab.style.top = '0px';
  const a = crab.animate([{ transform: `translate(${from.x - p.w / 2}px,${from.y - p.h / 2}px)` }, { transform: `translate(${to.x - p.w / 2}px,${to.y - p.h / 2}px)` }], { duration: p.ms, easing: 'linear' });
  const legs = cycle(crab, META.crab);
  anims.push(a, legs); crabAnims = [a, legs];
  a.finished.then(() => { crab.hidden = true; legs.cancel(); crabAnims = []; anims = anims.filter(x => x !== a && x !== legs); scheduleCrab(); }, () => {});
}
export function relayoutAmbient() {
  const wl = document.querySelector('.waterlight');
  if (wl) { const b = backdrop(), size = `${(2752 * b.s).toFixed(1)}px ${(1536 * b.s).toFixed(1)}px`; wl.style.webkitMaskSize = wl.style.maskSize = size; wl.style.webkitMaskPosition = wl.style.maskPosition = `${b.ox.toFixed(1)}px ${b.oy.toFixed(1)}px`; }
  if (flag) { layoutAccents(); accentMotion(); }   // M3b: a flag that becomes visible on a resize starts its loop (and a hidden one stops)
}
export const ambientState = () => ({ flag: !!flag && !flag.hidden, crabOk: !!crab && !!crab._ok, crabShown: !!crab && !crab.hidden, water: !!drift, width: innerWidth });
export function startAmbient() {
  document.addEventListener('visibilitychange', () => anims.forEach(a => (document.hidden ? a.pause() : a.play())));
  let rz = 0;
  addEventListener('resize', () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(relayoutAmbient); });
  // M2b: the switch itself only stops / starts the motion; the accent re-layout (crab path allowed or not) waits for idle time
  const idle = window.requestIdleCallback || (f => setTimeout(f, 50));
  onRMChange(() => { waterMotion(); accentMotion(); idle(() => { if (flag) { layoutAccents(); accentMotion(); } }); });
  water();
  setTimeout(accents, 300);   // after the rig canvas and the board have laid out
}
