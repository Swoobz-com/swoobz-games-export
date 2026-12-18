/* SWOOB KENO — the board's art and idle life, ported from the approved preview (output/REFERENCE-r15/preview.js, S10 M2).
 * Spec: docs/HIT-RULES-D14.md § S8 (S8.2-S8.47). Presentation only: nothing here reads a wager, balance, payout or outcome;
 * game.js tells it WHICH tiles are picked, and it animates the difference.
 * Art: ONE loader (art()) places every cropped layer where the 432 x 488 canvas put it (crop manifest, js/s8-art-data.js).
 * Motion: Web Animations on ONE shared clock (document.timeline), transform / opacity only. Idle loops run only on visible
 * layers. Reduced motion (OS or RUSTIG, js/rm.js) stops every idle loop and every pick beat (S8.42).
 * RG-C5: every beat reads only the module-const tables below (the S8 spec values of r15); no input (pick count, order, round,
 * outcome) changes a beat. Not ported from the preview: the demo flow, BORD 24, SCHAAL, slow-mo, ?full / ?still / ?rm and
 * every probe hook; the DEV inspector in game.js reads this module read-only (lidTable, showChest). */

import { CROP, LID_GEOM, WATER_MASK } from './s8-art-data.js';
import { WATER_MASK_LIGHT, WATER_MASK_LIGHT_PHONE } from './s13-water-masks.js';   // S13: the light masks (WATER_MASK above stays the LAYOUT mask)
import { isRM } from './rm.js';

const ART = new URL('../art/s8/crop/', import.meta.url).href;
const ART_PLANK = new URL('../art-s16/vlot/', import.meta.url).href;   // S16 O-vlot2: the floating plank cut from the raft art (output/s16-ui/O-vlot2/work/make_plank.py)
/* S16 O-states (Tim 2026-10-19: "de gekleurde boot leuk, varianten"): the PICKED boat carries a coloured sail instead of the black one. Three procedural recolours of the EXISTING
 * boat art (output/s16-ui/O-states/work/make_boat.py: only the sail / flag cloth moves, skull, hull, mast, patch, alpha stay) live in art-s16/states, picked by ?boat=a|b|c
 * (the same switch pattern as ?fire=a|b|c in ui-v2/v2.js); ?boat=0 shows the original black sail for comparison. The recolour applies to every layer that carries the
 * sail: boat_rig.png (idle boat) AND boat_wreck_strip.png (the HIT wreck frames), so a wrecking boat never flashes back to black. Presentation only. */
const BOAT_PARAM = new URLSearchParams(location.search).get('boat');
/* S16 O-sails (Tim 2026-10-20: "blauw is nice maar ook wit zeil en zwarte zeil" -> "mix op het bord"): the DEFAULT is now ?boat=mix: every picked boat carries one of three FIXED sails, blue (a) / white (d) /
 * black (0 = the original sprite), chosen ONLY by the tile NUMBER: SAIL_MIX[n % 3] (n%3==1 blue, 2 white, 0 black: 14 / 13 / 13 of the 40 tiles; along a row or a column the neighbours never share a sail).
 * No outcome, hit, win, bet, streak or round enters it (RG-C5); the same number has the same sail in every round and a hit boat wrecks in its own colour (the wreck strip is recoloured per sail too).
 * ?boat=a|b|c|d|0 still forces ONE sail for the whole board (d = all white, 0 = all black, a = all blue). White art: output/s16-ui/O-sails/work/make_boat_d.py. Presentation only. */
export const BOAT_V = /^(mix|[abcd0])$/.test(BOAT_PARAM || '') ? BOAT_PARAM : 'mix';          // default mix (see O-sails/BUILD-LOG.md); a = all cyan + white skull
const ART_STATES = new URL('../art-s16/states/', import.meta.url).href;             // S16 O-states: recoloured sails + the dark miss planks
const BOAT_SAIL_ART = new Set(['boat_rig.png', 'boat_wreck_strip.png']);
const SAIL_MIX = Object.freeze(['0', 'a', 'd']);                                     // index = tile number % 3
/** The sail variant of tile number n (1..40): a fixed constant lookup on the number, nothing else. */
export const sailOf = n => (BOAT_V === 'mix' ? SAIL_MIX[n % 3] : BOAT_V);
const sailUrl = (name, v) => (v === '0' ? ART + name : `${ART_STATES}${name.slice(0, -4)}_${v}.png`);
document.documentElement.dataset.boat = BOAT_V;                                      // styles.css keys the variant c wake ring on this
/* B1 (payload, 2026-11-08): every board / plate URL goes through b1(): the same file under art-b1/phone/ (portrait phone, drawn <= 0.46 x source px)
 * or art-b1/desk/ (drawn <= 0.26 x), WebP, same frame count + same aspect (tools/convert.py, evidence-b1/dispscale-n3.json). The CSS sizes every layer in %,
 * so geometry is unchanged; the source PNGs stay on disk. Picked per call by isPhone(), so a rotate re-lays the board with the other set. */
const B1_ROOT = new URL('../', import.meta.url).href;
export const b1 = u => (u.startsWith(B1_ROOT) && /\.(png|jpg)$/.test(u) ? `${B1_ROOT}art-b1/${isPhone() ? 'phone' : 'desk'}/${u.slice(B1_ROOT.length).replace(/\.(png|jpg)$/, '.webp')}` : u);
/* B1 deferral (portrait phone, look N): the hit / settle strips (the wreck frames, the chest lid, its foam and shadow) are on screen only after FIRE, so their
 * background is assigned and decoded on the FIRST gesture (pointer / key) or a round commit, never before: the board, the picks and the pick beat load as
 * before. Every other viewport class assigns them at once (unchanged). The warm-up layer (.s8-warm) and preload() follow the same switch. */
const B1_LATE = new Set(['boat_wreck_strip.png', 'chest_lid_open_strip.png', 'chest_surface_foam_strip.png', 'chest_water_shadow.png', 'chest_foam.png']);
const b1Late = { go: !(document.documentElement.dataset.look === 'n' && matchMedia('(max-width: 1023px) and (orientation: portrait)').matches), els: [], urls: new Set() };   // = isPhone(), declared below
function b1Bg(el, name, url) { if (!b1Late.go && B1_LATE.has(name)) { b1Late.els.push([el, url]); b1Late.urls.add(url); el.style.backgroundImage = ''; } else el.style.backgroundImage = `url("${url}")`; }
function b1LateGo() {
  if (b1Late.go) return; b1Late.go = true;
  for (const [el, url] of b1Late.els) el.style.backgroundImage = `url("${url}")`;
  b1Late.urls.forEach(u => { const i = new Image(); i.src = u; if (i.decode) i.decode().catch(() => {}); }); b1Late.els = []; b1Late.urls.clear();
}
if (!b1Late.go) { for (const t of ['pointerdown', 'touchstart', 'keydown']) addEventListener(t, b1LateGo, { capture: true, once: true, passive: true });
  addEventListener('swoob:presentation-trace', e => { if (e.detail && e.detail.type === 'commit') b1LateGo(); }); }
const PLANK_H = 190;                                       // the plank PNG height in canvas px (154 cut + 10 jag + 26 shadow rows); width, left and top = the raft idle art's
const W_C = 432, H_C = 488;                                // the shared canvas; the tile frame sits at (40, 168)

// ---- timing table (ms) + idle amplitudes (r15 preview.js T). The same numbers for pick 1 and pick 10, manual or QUICK. ----
export const T = Object.freeze({
  NUM_OUT: 60, BADGE_IN: 120, RAFT_BREAK: 240, RAFT_FOAM_OUT: 90, BOAT_FADE: 40,
  CONTACT: 140, DIP: 190, OVER: 250, REST: 300, SPLASH_AT: 140, SPLASH: 200, SHADOW_IN: 100, FOAM_IN: 50,
  RIG: [140, 190, 260, 330, 420],
  PICK_BEAT: 340, BOAT_RAMP: 400, STAGGER: 30,
  TAP_DIP_IN: 50, TAP_RIPPLE: 240,
  UNDER: 110, FOAM_OUT: 60, RAFT_RET_AT: 40, RAFT_RET: 180, BADGE_OUT_AT: 140, NUM_IN_AT: 148, RAFT_FOAM_IN_AT: 184,
  UNPICK_BEAT: 220, RAFT_RAMP: 700,
  RING_OUT: 120,
  BOAT_PERIOD: 3400, BOAT_PHASE: 370, RIG_LAG: 140,
  RAFT_PERIOD_MIN: 5000, RAFT_PERIOD_SPAN: 2000,
  RIPPLE_MIN: 2200, RIPPLE_SPAN: 800,
  BOAT_BOB_S: 2.5, BOAT_ROLL_DEG: 1.4, RIG_SWAY_DEG: 0.8,
  RAFT_BOB_S: 1.5, RAFT_BOB_MIN_PX: 1, RAFT_BOB_MAX_PX: 1.5, RAFT_ROLL_DEG: 0.5,
  TAP_DIP_S: 1.5, TAP_DIP_MIN_PX: 2, TAP_DIP_MAX_PX: 3,
  RAFT_FOAM_MID: 0.575, RAFT_FOAM_SWING: 0.225,
  FOAM_BREATH: 0.08, SHADOW_BREATH: 0.08,
});
const RIG_DEG = [0, -4, 2, -0.8, 0];
export const GEO = Object.freeze({ DROP: -28, DIP: 6, OVER: -1.5, UNDER: 45, CANVAS_H: 152.5 }); // % of S
const PIVOT = Object.freeze({ HULL: [51.6, 74.7], RIG: [225.1 / W_C * 100, 283.0 / H_C * 100] });
const RIG_D = `translate(${(PIVOT.RIG[0] - PIVOT.HULL[0]).toFixed(4)}%, ${(PIVOT.RIG[1] - PIVOT.HULL[1]).toFixed(4)}%)`;
const RIG_B = `translate(${(PIVOT.HULL[0] - PIVOT.RIG[0]).toFixed(4)}%, ${(PIVOT.HULL[1] - PIVOT.RIG[1]).toFixed(4)}%)`;
const BOAT_WL = [222.5, 364.0];
const RAFT_WL = [216, 446];
const RIPPLE_SHAPES = [[1, 1, 0], [1.08, 0.92, 3], [0.94, 1.06, -4]];
export const HALO_CSS = Object.freeze({ O: 3.4, B: 2.9, A: 0.6 });
const NUM = Object.freeze({ FS: 176, WIDEN: 1.12, ELEV_DEG: 40, K: 1 });
export const EASE = Object.freeze({ gravity: 'cubic-bezier(.55,0,1,.45)', dip: 'cubic-bezier(.2,.8,.4,1)', ease: 'cubic-bezier(0.16,1,0.3,1)', leave: 'ease-in' });
const SAMPLES = 16, RAMP_SAMPLES = 8, loopCache = {};
const MAX_PICKS = 10;
// the game's layout: the board fits between the HUD / painted shore and the controls + pay ladder (r15 FIT; the preview's
// .top / .bar are the game's marquee and plaque here). Row gap 0.40 S = labels never covered (S8.41 / V54).
const BACKDROP = Object.freeze({ W: 2752, H: 1536, WL_FALLBACK: 560, INSET: 8 });   // .ground is inset -8 px (cannon.js GUN_GEOMETRY)
/* the backdrop's heroes (treasure chest + coins, barrel, campfire), backdrop px. s13-w2 r3 (verotty F1), re-read on the S11 plates:
 *   desktop-s11.png: chest lid top y 190, chest left x 1201, coins to y ~351, fire ring / barrel right x ~1508 = the same band the S10 M2b
 *   numbers gave on d14 (the S11 desktop plate is ECC-registered to d14), so HERO keeps { 1200, 1510, 190, 355 } (w2/r3/desk-hero-fine.png).
 *   phone-s11.png is a RE-COMPOSED window: there the heroes sit at { 1225, 1475, 314, 445 } (HERO_S11_PHONE, w2/r3/phone-hero-fine.png),
 *   i.e. behind the phone title bar at 360-412 (Tim decision pending, NOT changed here). HERO stays the phone LAYOUT input on purpose:
 *   served with HERO_S11_PHONE as the layout input (request interception) the phone boards move 390 -21.8 px / 393 -22.6 px (tiles +2.2/+2.3),
 *   412 +85.7 px (tiles -8.7), 360 0 (w2/r3/hero-layout-ab.txt) = the title-bar decision itself. heroBox() reports both bands. */
const HERO = Object.freeze({ X0: 1200, X1: 1510, Y0: 190, Y1: 355, GAP: 8 });
const HERO_S11_PHONE = Object.freeze({ X0: 1225, X1: 1475, Y0: 314, Y1: 445 });
const FIT = Object.freeze({ GAP_S: 0.40, RIG_REST_S: 0.49, BAR_GAP: 8, MIN_TOUCH: 44, SCALE_115: 0.6357, MAX_115: 897 });
// S16 O-board8 TUNING (phone only, Tim 2026-10-18 "same board as Stake": 8 columns x 5 rows, numbers 1-8 on the top row). COLS 8; CGAP = the column gap in css px;
// SIDE = the clear margin left and right of the stage-wrap in css px (wrap width = W - 2 SIDE; the stage has a 1 px border, so the board is W - 2 SIDE - 2 = W - 16
// wide and the tile is (W - 16 - 7 CGAP) / 8 = 44.1 css px wide on a 390 phone, 46.6 on a 412).
// BOTTOM = the stage bottom edge sits this many css px above the fit line (see the pin in layoutBoard): the 5 x 8 board sat 1.98 px above it on both phones, the computed stage height is 0.08 px short of the laid-out grid, so 1.90 puts the bottom edge (and with it the chart and the V2 dock) back to the same sub-pixel.
// The old phone board was 5 columns with a 4 px gap and 0.9 W - 16 wide. Desktop (8 columns, gap 8) is untouched.
const PHONE_BOARD = Object.freeze({ COLS: 8, CGAP: 3, SIDE: 7, BOTTOM: 1.90, SIDE_NARROW: 4, NARROW_W: 380 });
// S16 O-board8b: SIDE_NARROW = the side margin on a phone narrower than NARROW_W css px (a 360 px Android): 4 px gives a column pitch of 44.1 px, so the 44 px wide hit box of a tile reaches no neighbour's.

let cells = [];                                            // cells[n], n = 1..count
let count = 0;
let fitState = { s: null, ox: 0, oy: 0, phone: false };
export const metrics = { S: 80, W: 88, bobPx: 1.2, dipPx: 2 };
let hooks = { syncGlow: null, glowLayers: null, wrapPending: null, prepareGlow: null, onLayout: null, nextLanding: null, onBeat: null };
let locked = () => false, onToggle = () => {};
const $ = s => document.querySelector(s);
export const isPhone = () => matchMedia('(max-width: 1023px) and (orientation: portrait)').matches;

// ---- the ONE art loader ----
function variant(n) { let h = Math.imul(n, 2654435761) >>> 0; h = (h ^ (h >>> 15)) >>> 0; return 'abc'[h % 3]; }
/** n = the tile number for a sail sprite; without n (the alpha-only masks, the warm layer) the mix shows variant a: the alpha channel of every sail variant is byte-identical. */
export function art(name, n) { const f = CROP.files[name]; return { url: b1(BOAT_SAIL_ART.has(name) ? sailUrl(name, n === undefined && BOAT_V === 'mix' ? 'a' : sailOf(n)) : ART + name), box: f.box, frames: f.frames }; }
export function place(el, name, bg, n) {
  const a = art(name, n), s = el.style;
  s.left = (a.box[0] / W_C * 100).toFixed(4) + '%'; s.top = (a.box[1] / H_C * 100).toFixed(4) + '%';
  s.width = (a.box[2] / W_C * 100).toFixed(4) + '%'; s.height = (a.box[3] / H_C * 100).toFixed(4) + '%';
  if (bg !== false) b1Bg(el, name, a.url);
  return a;
}
/** S16 O-vlot2: size + fill the plank layer of a tile (variant v): same left / top / width as raft_<v>_idle.png, height = the plank PNG's own. */
export function placePlank(el, v) {
  const a = art(`raft_${v}_idle.png`), s = el.style;
  s.left = (a.box[0] / W_C * 100).toFixed(4) + '%'; s.top = (a.box[1] / H_C * 100).toFixed(4) + '%';
  s.width = (a.box[2] / W_C * 100).toFixed(4) + '%'; s.height = (PLANK_H / H_C * 100).toFixed(4) + '%';
  s.backgroundImage = `url("${b1(`${ART_STATES}plank_${v}.png`)}")`;   // S16 O-states: the darker, more broken plank (was ART_PLANK/raft_<v>_plank.png)
}
export function placeStrip(boxEl, name, n) { const a = place(boxEl, name, false, n), st = boxEl.firstChild; st.style.width = a.frames * 100 + '%'; b1Bg(st, name, a.url); }
function originAt(el, name, pt) { const b = art(name).box; el.style.transformOrigin = `${((pt[0] - b[0]) / b[2] * 100).toFixed(3)}% ${((pt[1] - b[1]) / b[3] * 100).toFixed(3)}%`; }
function placeRipple(el, centre, k, shape) {
  const b = art('boat_ripple.png').box, w = b[2] * k, h = b[3] * k, s = el.style;
  s.left = ((centre[0] - w / 2) / W_C * 100).toFixed(4) + '%'; s.top = ((centre[1] - h / 2) / H_C * 100).toFixed(4) + '%';
  s.width = (w / W_C * 100).toFixed(4) + '%'; s.height = (h / H_C * 100).toFixed(4) + '%';
  s.backgroundImage = `url("${art('boat_ripple.png').url}")`;
  el._shape = shape;
}
function preload() {
  const list = ['boat_water_shadow.png', 'boat_ripple.png', 'boat_hull.png', 'boat_foam.png', 'boat_rig.png', 'pick_splash_strip.png',
    'boat_wreck_strip.png', 'chest_lid_open_strip.png', 'chest_foam.png', 'chest_water_shadow.png', 'chest_surface_foam_strip.png'];
  ['a', 'b', 'c'].forEach(v => list.push(`raft_${v}_idle.png`, `raft_${v}_break_strip.png`, `raft_${v}_foam.png`));
  const urls = list.filter(n => b1Late.go || !B1_LATE.has(n)).map(n => art(n).url).concat(['a', 'b', 'c'].map(v => b1(`${ART_STATES}plank_${v}.png`)));
  if (BOAT_V === 'mix') SAIL_MIX.forEach(v => BOAT_SAIL_ART.forEach(n => { if (b1Late.go || !B1_LATE.has(n)) urls.push(b1(sailUrl(n, v))); else b1Late.urls.add(b1(sailUrl(n, v))); }));   // S16 O-sails: all three sails decode with the rest   // S16 O-vlot2: the planks decode with the rest
  artDecoded = Promise.all(urls.map(u => { const i = new Image(); i.src = u; return i.decode ? i.decode().catch(() => {}) : Promise.resolve(); }));
}
let artDecoded = Promise.resolve();   // M3g: boot shows the tiles once their art is decoded (their first paint then decodes nothing)

export function ty(sPct) { return `translateY(${(sPct / GEO.CANVAS_H * 100).toFixed(4)}%)`; }
const wave = u => Math.sin(2 * Math.PI * u);
const frac = x => x - Math.floor(x);
const smooth = x => x * x * (3 - 2 * x);
const easeOut = x => 1 - (1 - x) * (1 - x);
const clock = () => document.timeline.currentTime;

// ---- idle poses: u = phase in periods, A = amplitude 0..1 ----
function raftPoseFor(px) { return (u, A) => ({ transform: `translateY(${(A * px * wave(u)).toFixed(4)}px) rotate(${(A * T.RAFT_ROLL_DEG * wave(u - 0.25)).toFixed(4)}deg)` }); }
function raftFoam(u, A) { const d = wave(u); return { opacity: +(T.RAFT_FOAM_MID + A * T.RAFT_FOAM_SWING * d).toFixed(4), transform: `scaleX(${(1 + A * 0.05 * d).toFixed(4)})` }; }
const BOAT_BOB = T.BOAT_BOB_S / GEO.CANVAS_H * 100;
export function hullPose(u, A) { return { transform: `translateY(${(A * BOAT_BOB * wave(u - 0.25)).toFixed(4)}%) rotate(${(A * T.BOAT_ROLL_DEG * wave(u)).toFixed(4)}deg)` }; }
function rigPose(u, A) {
  const L = u - T.RIG_LAG / T.BOAT_PERIOD;
  return { transform: `translateY(${(A * BOAT_BOB * wave(L - 0.25)).toFixed(4)}%) rotate(${(A * T.BOAT_ROLL_DEG * wave(L)).toFixed(4)}deg) ${RIG_D} rotate(${(A * T.RIG_SWAY_DEG * wave(L)).toFixed(4)}deg) ${RIG_B}` };
}
function foamBreath(u, A) { const d = wave(u - 0.25); return { opacity: +(1 - T.FOAM_BREATH + A * T.FOAM_BREATH * d).toFixed(4), transform: `scale(${(1 + A * 0.05 * d).toFixed(4)})` }; }
function shadowBreath(u, A) { const d = wave(u - 0.25); return { opacity: +(1 - T.SHADOW_BREATH + A * T.SHADOW_BREATH * d).toFixed(4), transform: `scale(${(1 - A * 0.04 * d).toFixed(4)})` }; }
function ripplePose(shape) {
  return u => {
    const e = u < 0.5 ? u / 0.5 : 1, s = 0.85 + 0.45 * (1 - Math.pow(1 - e, 2));
    return { transform: `rotate(${shape[2]}deg) scale(${(s * shape[0]).toFixed(4)}, ${(s * shape[1]).toFixed(4)})`, opacity: +(u < 0.5 ? 0.5 * (1 - e) : 0).toFixed(4) };
  };
}
// An endless loop on the shared clock: optional amplitude-ramp intro, then the loop; ONE startTime for all targets.
export function startLoop(targets, P, u0, delay, ramp, env) {
  const out = [], now = document.timeline.currentTime;
  targets.forEach(t => {
    const list = [], pp = t.P || P, uu = t.u0 != null ? t.u0 : u0;
    if (ramp > 0 && !t.noRamp) {
      const kf = [];
      for (let i = 0; i <= RAMP_SAMPLES; i++) { const x = i / RAMP_SAMPLES, f = t.pose(uu + x * ramp / pp, env(x)); f.offset = x; kf.push(f); }
      list.push(t.el.animate(kf, { duration: ramp, delay }));
    }
    let lk = loopCache[t.key];
    if (!lk) { lk = loopCache[t.key] = []; for (let j = 0; j <= SAMPLES; j++) { const g = t.pose(j / SAMPLES, 1); g.offset = j / SAMPLES; lk.push(g); } }
    const r = t.noRamp ? 0 : ramp;
    list.push(t.el.animate(lk, { duration: pp, delay: delay + r, iterations: Infinity, iterationStart: frac(uu + r / pp) }));
    list.forEach(a => { a.startTime = now; a._loop = true; out.push(a); });   // _loop: an idle loop incl. its amplitude ramp (never an INT-C1 effect)
  });
  return out;
}

// ---- board ----
function cellHTML(n) {
  return '<div class="can rrips"><div class="fill rip"></div><div class="fill rip"></div></div>' +
    '<div class="can rtapc"><div class="fill rtap"></div></div>' +
    '<div class="can rafts"><div class="rfl"><div class="fill rshd"></div><div class="fill raft"></div>' +   // S15 R1: .rshd = the raft's contact shadow, under the raft, bobs with it
      '<div class="strip-box brk"><div class="strip"></div></div><div class="strip-box ret"><div class="strip"></div></div><div class="fill plank"></div></div></div>' +   // S16 O-vlot2: .plank = the floating plank a drawn-unpicked raft leaves (opacity 0 at rest)
    '<div class="can rfoamc"><div class="fill rfoam"></div></div>' +
    '<div class="can bA"><div class="bdrop"><div class="hf"><div class="wrap bshb"><div class="fill bshadow"></div></div><i class="wake"></i>' +   // S16 O-states: .wake = variant c's cyan ring on the water (CSS only, hidden for a / b)
      '<div class="fill rip"></div><div class="fill rip"></div></div></div></div>' +
    '<div class="can bB"><div class="bdrop"><div class="hf"><div class="fill hull"></div><div class="strip-box wreck"><div class="strip"></div></div></div>' +
      '<div class="rf"><div class="rigfx"><div class="fill rig"></div></div></div></div></div>' +
    '<div class="can bF"><div class="hf"><div class="wrap foamb"><div class="fill foam"></div></div></div></div>' +
    '<div class="can strip-box spl"><div class="strip"></div></div>' +
    `<div class="can nums"><div class="rfl"><div class="tf"><div class="tfu"><span class="num">${n}</span><span class="mplate">${n}</span></div></div></div></div>` +
    `<div class="lbl"><span class="ring"></span><span class="badge">${n}</span></div>`;
}
/** Builds the 40 tiles into `board`; returns the cell buttons in index order (0-based data-index, 1-based data-n). */
export function buildBoard(board, n, opts) {
  count = n; locked = opts.locked; onToggle = opts.onToggle;
  preload();
  const out = [];
  for (let k = 1; k <= n; k++) {
    const c = document.createElement('button'), v = variant(k);
    c.type = 'button'; c.className = 'cell'; c.dataset.index = String(k - 1); c.dataset.n = String(k); c.dataset.raft = v;
    c.setAttribute('aria-pressed', 'false'); c.setAttribute('aria-label', `number ${k}`);
    c.innerHTML = cellHTML(k);
    c._q = function (s) { return this.querySelector(s); };
    const q = c._q.bind(c);
    place(q('.raft'), `raft_${v}_idle.png`);
    placeStrip(q('.brk'), `raft_${v}_break_strip.png`);
    placeStrip(q('.ret'), `raft_${v}_break_strip.png`);
    placePlank(q('.plank'), v);
    place(q('.rfoam'), `raft_${v}_foam.png`); originAt(q('.rfoam'), `raft_${v}_foam.png`, RAFT_WL);
    place(q('.bshadow'), 'boat_water_shadow.png');
    place(q('.hull'), 'boat_hull.png'); place(q('.rig'), 'boat_rig.png', undefined, k); c.dataset.sail = sailOf(k);   // S16 O-sails: this tile's fixed sail (a number lookup)
    placeStrip(q('.wreck'), 'boat_wreck_strip.png', k);
    place(q('.foam'), 'boat_foam.png');
    placeStrip(q('.spl'), 'pick_splash_strip.png');
    const i = k - 1;
    c.querySelectorAll('.rrips .rip').forEach((r, j) => placeRipple(r, RAFT_WL, 1.25, RIPPLE_SHAPES[(i + j) % 3]));
    c.querySelectorAll('.bA .rip').forEach((r, j) => placeRipple(r, BOAT_WL, 1, RIPPLE_SHAPES[(i + j + 1) % 3]));
    placeRipple(q('.rtap'), RAFT_WL, 1.1, [1, 1, 0]);
    c._beat = []; c._raft = []; c._boat = []; c._kits = {}; c._sel = false; c._i = i;
    c._rp = T.RAFT_PERIOD_MIN + ((Math.imul(k, 7919) >>> 0) % (T.RAFT_PERIOD_SPAN + 1));
    c._rph = frac(k * 0.6180339887);
    c._ripP = T.RIPPLE_MIN + ((i * 113) % (T.RIPPLE_SPAN + 1));
    c.style.visibility = 'hidden';   // M3g: shown by boot() in slices, top row first
    cells[k] = c; out.push(c);   // M3g: appended by boot() in slices (a board-sized layout in one task was 300-700 ms at phone 4x)
    wire(c);
  }
  boardEl = board;
  boot();
  return out;
}

// raft idle: raft + its numeral (twin container, same keyframes + startTime) + foam breath + 2 ripples
function startRaft(c, delay, ramp) {
  stopRaft(c);
  if (isRM()) return;
  const P = c._rp, u0 = frac(c._rph + (clock() + delay) / P), pose = raftPoseFor(metrics.bobPx), key = 'raft' + metrics.bobPx.toFixed(3);
  const t = [{ el: c._q('.rafts .rfl'), pose, key }, { el: c._q('.nums .rfl'), pose, key }, { el: c._q('.rfoam'), pose: raftFoam, key: 'rfoam' }];
  c.querySelectorAll('.rrips .rip').forEach((r, k) => {
    t.push({ el: r, pose: ripplePose(r._shape), key: 'rip' + RIPPLE_SHAPES.indexOf(r._shape), P: c._ripP, u0: frac(c._i * 0.137 + k * 0.5 + (clock() + delay) / c._ripP), noRamp: true });
  });
  c._raft = startLoop(t, P, u0, delay, ramp, smooth);
}
function freezeRaft(c) { c._raft.forEach(a => a.pause()); }
function stopRaft(c) { clearTimeout(c._raftTimer); c._raftTimer = 0; c._raft.forEach(a => a.cancel()); c._raft = []; }

// boat idle, CREATED at contact: hull stacks, rig (lag + sway about the mast cut), foam + water shadow breath, 2 ripples
export function startBoat(c, delay) {
  stopBoat(c);
  if (isRM()) return;
  const at = delay + T.CONTACT;
  const go = () => {
    c._boatTimer = 0;
    if (isRM()) return;   // S11 t11b: a delayed start never creates loops once reduced motion is on (whatever the round phase)
    const late = Math.max(0, -at), P = T.BOAT_PERIOD, loopDelay = T.PICK_BEAT - T.CONTACT - late;
    const u0 = frac((c._i * T.BOAT_PHASE + clock() + loopDelay) / P), t = [];
    c.querySelectorAll('.hf').forEach(hf => t.push({ el: hf, pose: hullPose, key: 'hull' }));
    t.push({ el: c._q('.rf'), pose: rigPose, key: 'rig' });
    t.push({ el: c._q('.foamb'), pose: foamBreath, key: 'foamb' }, { el: c._q('.bshb'), pose: shadowBreath, key: 'bshb' });
    c._boat = startLoop(t, P, u0, loopDelay, T.BOAT_RAMP, easeOut);
    const rt = [];
    c.querySelectorAll('.bA .rip').forEach((r, k) => {
      rt.push({ el: r, pose: ripplePose(r._shape), key: 'rip' + RIPPLE_SHAPES.indexOf(r._shape), P: c._ripP, u0: frac(c._i * 0.211 + k * 0.5 + clock() / c._ripP), noRamp: true });
    });
    c._boat = c._boat.concat(startLoop(rt, c._ripP, 0, -late, 0, smooth));
  };
  if (at <= 0) go(); else c._boatTimer = setTimeout(go, at);
}
export function stopBoat(c) { clearTimeout(c._boatTimer); c._boatTimer = 0; c._boat.forEach(a => a.cancel()); c._boat = []; }

export function run(c, el, kf, opt) { if (!el) return null; const a = el.animate(kf, opt); c._beat.push(a); return a; }   // a missing layer is skipped, never a throw
export function cancelBeat(c) { c._beat.forEach(a => a.cancel()); c._beat = []; }
export function isPicked(c) { return !!c._sel; }
function pickedList() { const o = []; for (let n = 1; n <= count; n++) if (isPicked(cells[n])) o.push(n); return o; }
function setPicked(c, on) { c._sel = on; c.classList.toggle('picked', on); c.setAttribute('aria-pressed', on ? 'true' : 'false'); hooks.syncGlow?.(c); }   // masks follow the pick in both modes (M2b)
export function stripKF() { return [{ transform: 'translateX(0)', opacity: 1 }, { transform: 'translateX(-100%)', opacity: 1 }]; }
export function returnKF() {
  return [6, 4, 2, 1, 0].map((f, k) => ({ transform: `translateX(${-f / 8 * 100}%)`, opacity: 1, offset: k / 5, easing: 'steps(1, end)' }))
    .concat([{ transform: 'translateX(0%)', opacity: 1, offset: 1 }]);
}

// ---- beat KITS: every tile's PICK and UNPICK beats prepared ONCE as idle Animation objects, only .play()ed at the beat ----
let kitVersion = 0;
const spec = (el, kf, t, tag) => ({ el, kf, t, tag });
function pickSpecs(c) {
  const o = (dur, extra) => ({ duration: dur, fill: 'backwards', ...extra });
  const dip = [{ transform: 'translateY(0px)' }, { transform: `translateY(${metrics.dipPx}px)`, offset: T.TAP_DIP_IN / T.RAFT_BREAK, easing: 'linear' }, { transform: `translateY(${metrics.dipPx}px)` }];
  const drop = [
    { transform: ty(GEO.DROP), offset: 0, easing: EASE.gravity }, { transform: ty(0), offset: T.CONTACT / T.REST, easing: EASE.dip },
    { transform: ty(GEO.DIP), offset: T.DIP / T.REST, easing: EASE.ease }, { transform: ty(GEO.OVER), offset: T.OVER / T.REST, easing: EASE.ease },
    { transform: ty(0), offset: 1 }];
  const end = T.RIG[T.RIG.length - 1], L = [
    spec(c._q('.rafts'), dip, o(T.RAFT_BREAK, { easing: 'linear' })),
    spec(c._q('.nums'), dip, o(T.RAFT_BREAK, { easing: 'linear' })),
    spec(c._q('.rtap'), [{ transform: 'scale(.9)', opacity: 0.45 }, { transform: 'scale(1.2)', opacity: 0 }], { duration: T.TAP_RIPPLE, easing: 'ease-out' }),
    spec(c._q('.num'), [{ opacity: 1 }, { opacity: 0 }], o(T.NUM_OUT, { easing: EASE.leave })),
    spec(c._q('.badge'), [{ opacity: 0, transform: 'scale(.6)' }, { opacity: 1, transform: 'scale(1)' }], o(T.BADGE_IN, { easing: EASE.ease })),
    spec(c._q('.rfoamc'), [{ opacity: 1 }, { opacity: 0 }], o(T.RAFT_FOAM_OUT, { easing: 'linear' })),
    spec(c._q('.rrips'), [{ opacity: 1 }, { opacity: 0 }], o(T.RAFT_FOAM_OUT, { easing: 'linear' })),
    spec(c._q('.rshd'), [{ opacity: 1 }, { opacity: 0 }], o(T.RAFT_FOAM_OUT, { easing: 'linear' })),   // S15 R1: the contact shadow leaves with the raft foam
    spec(c._q('.brk .strip'), stripKF(), o(T.RAFT_BREAK, { easing: 'steps(8, end)' }), 'brk'),
    spec(c._q('.bB'), [{ opacity: 0 }, { opacity: 1 }], o(T.BOAT_FADE, { easing: 'linear' })),
    spec(c._q('.bA'), [{ opacity: 0 }, { opacity: 1 }], { duration: T.SHADOW_IN, delay: T.CONTACT, fill: 'backwards', easing: 'linear' }),
    spec(c._q('.bF'), [{ opacity: 0 }, { opacity: 1 }], { duration: T.FOAM_IN, delay: T.CONTACT, fill: 'backwards', easing: 'linear' }),
    spec(c._q('.foam'), [{ transform: 'scale(.92)' }, { transform: 'scale(1)' }], { duration: T.FOAM_IN, delay: T.CONTACT, fill: 'backwards', easing: EASE.ease }),
    spec(c._q('.spl .strip'), stripKF(), { duration: T.SPLASH, delay: T.SPLASH_AT, easing: 'steps(6, end)' }),
    spec(c._q('.rigfx'), [{ transform: 'rotate(0deg)', offset: 0 }].concat(T.RIG.map((t, k) => ({ transform: `rotate(${RIG_DEG[k]}deg)`, offset: t / end, easing: 'ease-in-out' }))), o(end, {})),
  ];
  c.querySelectorAll('.bdrop').forEach(b => L.push(spec(b, drop, o(T.REST, { easing: 'linear' }))));
  return L;
}
function unpickSpecs(c) {
  const kb = T.BADGE_OUT_AT / T.UNPICK_BEAT, kn = T.NUM_IN_AT / T.UNPICK_BEAT, kf = T.RAFT_FOAM_IN_AT / T.UNPICK_BEAT;
  return [
    spec(c._q('.bB .bdrop'), [{ transform: ty(0) }, { transform: ty(GEO.UNDER) }], { duration: T.UNDER, easing: EASE.gravity }, 'sink'),
    spec(c._q('.bB'), [{ opacity: 1 }, { opacity: 1, offset: 0.55 }, { opacity: 0 }], { duration: T.UNDER, easing: 'linear' }),
    spec(c._q('.bF'), [{ opacity: 1 }, { opacity: 0 }], { duration: T.FOAM_OUT, easing: 'linear' }),
    spec(c._q('.bA'), [{ opacity: 1 }, { opacity: 0 }], { duration: T.UNDER, easing: 'linear' }),
    spec(c._q('.raft'), [{ opacity: 0 }, { opacity: 0 }], { duration: T.UNPICK_BEAT }),
    spec(c._q('.rfoamc'), [{ opacity: 0 }, { opacity: 0, offset: kf }, { opacity: 1 }], { duration: T.UNPICK_BEAT, easing: 'linear' }),
    spec(c._q('.rrips'), [{ opacity: 0 }, { opacity: 0, offset: kf }, { opacity: 1 }], { duration: T.UNPICK_BEAT, easing: 'linear' }),
    spec(c._q('.rshd'), [{ opacity: 0 }, { opacity: 0, offset: kf }, { opacity: 1 }], { duration: T.UNPICK_BEAT, easing: 'linear' }),   // S15 R1: and returns with it
    spec(c._q('.ret .strip'), returnKF(), { duration: T.RAFT_RET, delay: T.RAFT_RET_AT }),
    spec(c._q('.badge'), [{ opacity: 1, transform: 'scale(1)' }, { opacity: 1, transform: 'scale(1)', offset: kb, easing: EASE.leave }, { opacity: 0, transform: 'scale(.6)' }], { duration: T.UNPICK_BEAT }),
    spec(c._q('.num'), [{ opacity: 0 }, { opacity: 0, offset: kn, easing: EASE.ease }, { opacity: 1 }], { duration: T.UNPICK_BEAT }),
  ];
}
function kit(c, kind) {
  let k = c._kits[kind];
  if (k && k.v === kitVersion) return k;
  const list = (kind === 'pick' ? pickSpecs : unpickSpecs)(c);
  k = c._kits[kind] = { v: kitVersion, anims: list.map(s => { const a = new Animation(new KeyframeEffect(s.el, s.kf, s.t), document.timeline); a._tag = s.tag; return a; }) };
  return k;
}
function playKit(c, kind, late) {
  cancelBeat(c);
  const k = kit(c, kind);
  k.anims.forEach(a => { a.currentTime = late || 0; a.play(); });
  c._beat = k.anims.slice();
  return k;
}
const tagged = (k, tag) => k.anims.find(a => a._tag === tag) || null;
let prepQ = [];
function prepareKits() {
  if (isRM()) return;
  prepQ = cells.filter(Boolean);
  const idle = window.requestIdleCallback || (f => setTimeout(() => f({ timeRemaining: () => 8 }), 50));
  (function work(dl) {
    if (isRM()) { prepQ = []; return; }   // M2b: kits are useless under reduced motion (a late idle batch made a 67 ms frame after a switch)
    while (prepQ.length && dl.timeRemaining() > 3) { const c = prepQ.shift(); kit(c, isPicked(c) ? 'unpick' : 'pick'); kit(c, isPicked(c) ? 'pick' : 'unpick'); }
    if (prepQ.length) idle(work);
  })({ timeRemaining: () => 0 });
}

// ---- PICK: ~340 ms + mast follow-through to 420; tap dip + ripple inside it (S8.30). delay = QUICK rank offset. ----
let pend = [], pumpId = 0;
function pick(c, delay) {
  if (isRM()) { cancelBeat(c); setPicked(c, true); stopRaft(c); stopBoat(c); return; }
  if (delay > 0) {
    c._sel = true; c._pendAt = performance.now() + delay;
    pend.push(c); if (!pumpId) pumpId = requestAnimationFrame(pumpPicks);
    return;
  }
  startPick(c, 0);
}
function pumpPicks() {
  pumpId = 0;
  const now = performance.now();
  pend = pend.filter(c => {
    if (!c._sel || c._pendAt == null) return false;
    if (now < c._pendAt) return true;
    const late = now - c._pendAt; c._pendAt = null; startPick(c, late); return false;
  });
  if (pend.length) pumpId = requestAnimationFrame(pumpPicks);
}
function startPick(c, late) {
  c._pendAt = null;
  setPicked(c, true);
  freezeRaft(c);
  const k = playKit(c, 'pick', late), brk = tagged(k, 'brk');
  hooks.onBeat?.('pick', performance.now() - late);   // M3 (D): the pick beat's t0, the anchor of the raft-break + boat-land cues
  brk.finished.then(() => { if (isPicked(c)) stopRaft(c); }, () => {});
  startBoat(c, -late);
}
// ---- UNPICK: 220 ms. Hull + rig go under (clipped at the waterline), the raft comes back up. ----
function unpick(c) {
  if (c._pendAt != null) { c._pendAt = null; c._sel = false; c.setAttribute('aria-pressed', 'false'); return; }
  cancelBeat(c);
  setPicked(c, false);
  hooks.onBeat?.('unpick', performance.now());          // M3 (D): the sink's t0 (the unpick cue; silent under reduced motion by the module's rule)
  if (isRM()) { stopBoat(c); stopRaft(c); return; }
  stopRaft(c);
  c._raftTimer = setTimeout(() => { c._raftTimer = 0; if (!isPicked(c)) startRaft(c, 0, T.RAFT_RAMP); }, T.UNPICK_BEAT);
  const k = playKit(c, 'unpick', 0), sink = tagged(k, 'sink');
  sink.finished.then(() => { if (!isPicked(c)) stopBoat(c); }, () => {});
}
/** A picked tile at rest without a beat (a DEV probe and the round reset use it). */
export function placeBoat(c) { setPicked(c, true); stopRaft(c); if (!isRM()) startBoat(c, -T.PICK_BEAT - T.BOAT_RAMP); }
export function restartRaft(c) { startRaft(c, 0, 0); }

/** The game's pick set changed: animate the difference. Removals play their UNPICK at one t0 (CLEAR); ONE addition is a
 *  plain PICK; several additions at once (QUICK, SAME NUMBERS) fall in ascending order, rank x 30 ms (S8.4). */
export function syncPicks(indices) {
  const want = new Set(indices.map(i => i + 1));
  const now = pickedList();
  now.forEach(n => { if (!want.has(n)) unpick(cells[n]); });
  const add = [...want].filter(n => !isPicked(cells[n])).sort((a, b) => a - b);
  add.forEach((n, rank) => pick(cells[n], add.length > 1 ? rank * T.STAGGER : 0));
}

function wire(c) {
  c.addEventListener('pointerdown', e => { if (e.button > 0 || locked() || c.disabled) return; c.classList.add('pressed'); c._downAt = performance.now(); onToggle(c._i, 'pointer'); });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => c.addEventListener(ev, () => c.classList.remove('pressed')));
  c.addEventListener('click', e => { if (e.detail === 0 && !locked() && !c.disabled) onToggle(c._i, 'key'); });   // keyboard / programmatic
}

// ---- metrics: one layout read per resize (never per tap) ----
function warm() {
  let w = document.querySelector('.s8-warm');
  if (!w) {
    w = document.createElement('div'); w.className = 's8-warm'; w.setAttribute('aria-hidden', 'true');
    w.innerHTML = '<div class="can"><div class="strip-box a"><div class="strip"></div></div><div class="strip-box b"><div class="strip"></div></div>' +
      '<div class="strip-box c"><div class="strip"></div></div><div class="fill d"></div><div class="fill e"></div></div>';
    document.body.appendChild(w);
    placeStrip(w.querySelector('.a'), 'chest_lid_open_strip.png'); placeStrip(w.querySelector('.b'), 'boat_wreck_strip.png');
    placeStrip(w.querySelector('.c'), 'chest_surface_foam_strip.png'); place(w.querySelector('.d'), 'chest_water_shadow.png'); place(w.querySelector('.e'), 'chest_foam.png');
    w.querySelectorAll('.strip').forEach(s => { s.style.opacity = 1; });
  }
  w.style.width = metrics.W + 'px'; w.style.height = metrics.S + 'px';
}
function measure() {
  layoutBoard();
  const r = cells[1].getBoundingClientRect();
  metrics.W = r.width;
  if (Math.abs(r.height - metrics.S) > 0.5) kitVersion++;
  metrics.S = r.height;
  metrics.bobPx = Math.min(T.RAFT_BOB_MAX_PX, Math.max(T.RAFT_BOB_MIN_PX, r.height * T.RAFT_BOB_S / 100));
  metrics.dipPx = Math.min(T.TAP_DIP_MAX_PX, Math.max(T.TAP_DIP_MIN_PX, r.height * T.TAP_DIP_S / 100));
  const board = $('#board');
  board.style.setProperty('--tfs', (r.width / 352).toFixed(5));
  const tfs = r.width / 352, H = HALO_CSS, ring = [];
  for (let i = 0; i < 12; i++) { const t = 2 * Math.PI * i / 12; ring.push(`${(H.O * Math.cos(t) / tfs).toFixed(2)}px ${(H.O * Math.sin(t) / tfs).toFixed(2)}px ${(H.B / tfs).toFixed(2)}px rgba(46, 20, 8, ${H.A})`); }
  board.style.setProperty('--halo', ring.join(', '));
  warm();
  hooks.prepareGlow?.();                    // M2b: glow layers + masks built in idle time, never inside a switch
  if (isRM()) { cells.forEach(c => c && c.classList.add('rml')); hooks.glowLayers?.(true); }
  hooks.onLayout?.();
}

// ---- numerals: a matrix3d per tile maps the glyph onto its raft's 'inner' top-face quad ----
function solve(A, b) {
  const n = b.length, M = A.map((row, i) => row.concat([b[i]]));
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r2 = 0; r2 < n; r2++) if (r2 !== c) { const f = M[r2][c] / M[c][c]; for (let k = c; k <= n; k++) M[r2][k] -= f * M[c][k]; }
  }
  return M.map((row, i) => row[n] / row[i]);
}
function homography(src, dst) {
  const A = [], b = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = src[i], [u, v] = dst[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v);
  }
  const h = solve(A, b);
  return [[h[0], h[1], h[2]], [h[3], h[4], h[5]], [h[6], h[7], 1]];
}
function mul(A, B) { const R = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) R[i][j] += A[i][k] * B[k][j]; return R; }
function centreNumerals() {
  const cv = document.createElement('canvas').getContext('2d');
  cv.font = '100px "Lilita One"'; cv.textBaseline = 'alphabetic';
  const sk = NUM.FS / 100, faceCache = {};
  for (let n = 1; n <= count; n++) {
    const v = cells[n].dataset.raft, q = CROP.quadsInner[v];
    if (!faceCache[v]) {
      const Wf = ((q[1][0] - q[0][0]) + (q[2][0] - q[3][0])) / 2, Hq = ((q[3][1] - q[0][1]) + (q[2][1] - q[1][1])) / 2, Df = Hq / Math.sin(NUM.ELEV_DEG * Math.PI / 180);
      faceCache[v] = { Wf, Df, G: homography([[0, 0], [Wf, 0], [Wf, Df], [0, Df]], q) };
    }
    const F = faceCache[v], m = cv.measureText(String(n));
    const Af = m.fontBoundingBoxAscent / 100, Df2 = m.fontBoundingBoxDescent / 100;
    const base = ((1 - (Af + Df2)) / 2 + Af) * NUM.FS;
    const inkCx = (m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2 * sk;
    const inkCy = base - (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2 * sk;
    const w = NUM.WIDEN * NUM.K, k = NUM.K;
    const Aff = [[w, 0, F.Wf / 2 - w * inkCx], [0, k, F.Df / 2 - k * inkCy], [0, 0, 1]];
    const H = mul(F.G, Aff);
    cells[n]._q('.num').style.transform = 'matrix3d(' + [H[0][0], H[1][0], 0, H[2][0], H[0][1], H[1][1], 0, H[2][1], 0, 0, 1, 0, H[0][2], H[1][2], 0, H[2][2]].map(x => +x.toFixed(7)).join(',') + ')';
    cells[n]._numH = H;
  }
  lidCache = {}; lidCacheN = 0;
  scheduleLid();
}

// ---- LID CAP (HIT-RULES-D14 S8.41): a pure function of the layout and the alpha >= 0.1 hulls of the cropped art. Frozen at
// commit (lidCommit), so one cap serves every chest of the round, for a 1.00x win and a 50x win alike (RG-C5). ----
const LID = Object.freeze({
  MIN_PX: 6, SAMPLES: 120,
  LADDER: Object.freeze([
    Object.freeze({ step: 'A', frames: Object.freeze([0, 1, 2, 3, 4, 5]), rest: 5 }),
    Object.freeze({ step: 'B', frames: Object.freeze([0, 1, 2, 3, 5, 5]), rest: 5 }),
    Object.freeze({ step: 'C', frames: Object.freeze([0, 1, 2, 3, 3, 3]), rest: 3 }),
    Object.freeze({ step: 'D', frames: Object.freeze([0, 1, 2, 2, 2, 2]), rest: 2 })]),
  CHEST_O: [203, 392], HULL_O: [PIVOT.HULL[0] / 100 * W_C, PIVOT.HULL[1] / 100 * H_C], RAFT_O: [216, 0.736 * H_C],
  CLIP_Y: 0.9098 * H_C,
  RIG_D: [(PIVOT.RIG[0] - PIVOT.HULL[0]) / 100 * W_C, (PIVOT.RIG[1] - PIVOT.HULL[1]) / 100 * H_C],
});
let lidPending = null, lidFrozen = null;
function rot(p, o, deg) { const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), x = p[0] - o[0], y = p[1] - o[1]; return [o[0] + c * x - s * y, o[1] + s * x + c * y]; }
function boxOf(pts, box) { box = box || [Infinity, Infinity, -Infinity, -Infinity]; pts.forEach(p => { box[0] = Math.min(box[0], p[0]); box[1] = Math.min(box[1], p[1]); box[2] = Math.max(box[2], p[0]); box[3] = Math.max(box[3], p[1]); }); return box; }
function sweep(pts, pose) { let b = null; for (let i = 0; i < LID.SAMPLES; i++) { const f = pose(i / LID.SAMPLES); b = boxOf(pts.map(f), b); } return b; }
const poseTab = {};
function tab(key, rDeg, tyFn) {
  if (poseTab[key]) return poseTab[key];
  const c = [], sn = [], tyv = [];
  for (let i = 0; i < LID.SAMPLES; i++) { const u = i / LID.SAMPLES, a = rDeg(u) * Math.PI / 180; c.push(Math.cos(a)); sn.push(Math.sin(a)); tyv.push(tyFn(u)); }
  return (poseTab[key] = { c, s: sn, ty: tyv });
}
function sweepT(pts, o, P) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i < P.c.length; i++) { const c = P.c[i], sn = P.s[i], tyi = P.ty[i];
    for (let j = 0; j < pts.length; j++) { const dx = pts[j][0] - o[0], dy = pts[j][1] - o[1], X = o[0] + c * dx - sn * dy, Y = o[1] + sn * dx + c * dy + tyi;
      if (X < x0) x0 = X; if (X > x1) x1 = X; if (Y < y0) y0 = Y; if (Y > y1) y1 = Y; } }
  return [x0, y0, x1, y1];
}
const BOB_C = T.BOAT_BOB_S / GEO.CANVAS_H * H_C;
function chestTab() { return tab('chest', u => T.BOAT_ROLL_DEG * wave(u), u => BOB_C * wave(u - 0.25)); }
function raftTab(bobCanvas) { return tab('raft' + bobCanvas.toFixed(5), u => T.RAFT_ROLL_DEG * wave(u - 0.25), u => bobCanvas * wave(u)); }
function rigPoseG(u) {
  const L = u - T.RIG_LAG / T.BOAT_PERIOD, tyv = BOB_C * wave(L - 0.25), r = T.BOAT_ROLL_DEG * wave(L), sw = T.RIG_SWAY_DEG * wave(L), O = LID.HULL_O, D = LID.RIG_D;
  return p => { let q = rot(p, [O[0] + D[0], O[1] + D[1]], sw); q = rot(q, O, r); return [q[0], q[1] + tyv]; };
}
function numInk(c, tfs, kx) {
  const el = c._q('.num'), H = c._numH; if (!H) return null;
  const w = el.offsetWidth, h = el.offsetHeight, halo = (HALO_CSS.O + HALO_CSS.B) / tfs, e = 3 + 1.5 + halo, eb = Math.max(11.5 + 5, halo) + 1.5;
  return [[-e, -e], [w + e, -e], [w + e, h + eb], [-e, h + eb]].map(p => {
    const X = H[0][0] * p[0] + H[0][1] * p[1] + H[0][2], Y = H[1][0] * p[0] + H[1][1] * p[1] + H[1][2], Wp = H[2][0] * p[0] + H[2][1] * p[1] + H[2][2];
    return [40 + X / Wp * tfs / kx, 168 + Y / Wp * tfs / kx];
  });
}
function clearance(C, B) {
  const xo = C[0] < B[2] && B[0] < C[2], yo = C[1] < B[3] && B[1] < C[3];
  if (xo) return C[1] - B[3];
  const dx = Math.max(B[0] - C[2], C[0] - B[2]);
  if (yo) return dx;
  return Math.hypot(dx, Math.max(C[1] - B[3], B[1] - C[3]));
}
const hudRect = () => $('.marquee').getBoundingClientRect();
let lidCache = {}, lidCacheN = 0, lidTimer = 0;
function lidKey() {
  const r0 = cells[1].getBoundingClientRect(), h = hudRect(), n = cells[count]._q('.num');
  let font = 'na';
  if (document.fonts && document.fonts.forEach) { font = false; document.fonts.forEach(f => { if (/Lilita One/.test(f.family) && f.status === 'loaded') font = true; }); }
  return [innerWidth, innerHeight, devicePixelRatio, count, r0.left, r0.top, r0.width, r0.height, h.bottom, h.left, h.right,
    $('#board').style.getPropertyValue('--tfs'), metrics.bobPx, font, n.offsetWidth, n.offsetHeight].join('|');
}
function scheduleLid() { lidPending = null; clearTimeout(lidTimer); lidTimer = setTimeout(() => { lidTimer = 0; if (!lidPending) lidPending = computeLid(); }, 0); }
function computeLid(opt) {
  if (!LID_GEOM || !cells[1]) return null;
  if (!opt) { const key = lidKey(); if (lidCache[key]) return lidCache[key]; const res = computeLidNow({}); if (lidCacheN++ > 16) { lidCache = {}; lidCacheN = 0; } lidCache[key] = res; return res; }
  return computeLidNow(opt);
}
function computeLidNow(opt) {
  const G = LID_GEOM, board = $('#board');
  const cols = getComputedStyle(board).gridTemplateColumns.split(' ').length, r0 = cells[1].getBoundingClientRect();
  const kx = r0.width / 352, ky = r0.height / 320, raise = opt.raisePx || 0;
  const tfs = parseFloat(board.style.getPropertyValue('--tfs')) || kx;
  const hud = hudRect(), CT = chestTab(), RT = raftTab(metrics.bobPx / ky);
  const toCss = (b, dy) => [(b[0] - 40) * kx, (b[1] - 168) * ky + (dy || 0), (b[2] - 40) * kx, (b[3] - 168) * ky + (dy || 0)];
  const chestC = G.chest.map(f => sweepT(f.hull, LID.CHEST_O, CT));
  const chest = chestC.map(b => toCss(b, -raise));
  const chestN = chestC.map(b => { b = b.slice(); b[3] = Math.min(b[3], LID.CLIP_Y); return toCss(b); });
  const hb = sweepT(G.hull.hull, LID.HULL_O, CT), rb = sweep(G.rig.hull, rigPoseG);
  let boat = boxOf([[hb[0], hb[1]], [hb[2], Math.min(hb[3], LID.CLIP_Y)], [rb[0], rb[1]], [rb[2], Math.min(rb[3], LID.CLIP_Y)]]);
  const raft = {}; ['a', 'b', 'c'].forEach(v => { raft[v] = toCss(sweepT(G.raft[v].hull, LID.RAFT_O, RT)); });
  boat = toCss(boat);
  const rects = [];
  for (let n = 1; n <= count; n++) { const r = cells[n].getBoundingClientRect(); rects[n] = { x: r.left, y: r.top, row: Math.floor((n - 1) / cols), col: (n - 1) % cols }; }
  const off = (b, p) => [b[0] + p.x, b[1] + p.y, b[2] + p.x, b[3] + p.y];
  const badgeBox = n => { const e = cells[n]._q('.badge'); return [e.offsetLeft, e.offsetTop, e.offsetLeft + e.offsetWidth, e.offsetTop + e.offsetHeight + 1]; };
  const nbOf = [];
  const neighbours = m => {
    if (nbOf[m]) return nbOf[m];
    const q = rects[m], ink = numInk(cells[m], tfs, kx), inkBox = ink ? toCss(sweepT(ink, LID.RAFT_O, RT)) : null, L = [];
    L.push({ what: 'raft#' + m, box: off(raft[cells[m].dataset.raft], q) });
    if (inkBox) L.push({ what: 'numeral#' + m, box: off(inkBox, q) });
    L.push({ what: 'boat#' + m, box: off(boat, q) });
    L.push({ what: 'badge#' + m, box: off(badgeBox(m), q) });
    chestN.forEach((b, g) => L.push({ what: 'chest#' + m + ' f' + g, box: off(b, q) }));
    return (nbOf[m] = L);
  };
  const hudNb = [{ what: 'HUD', box: [hud.left, hud.top, hud.right, hud.bottom] }];
  const perFrame = G.chest.map((_, f) => {
    let min = Infinity, arg = null;
    for (let n = 1; n <= count; n++) {
      const p = rects[n], C = off(chest[f], p);
      let nb = [];
      if (p.row === 0) nb = hudNb;
      else for (let dc = -1; dc <= 1; dc++) {
        const col = p.col + dc; if (col < 0 || col >= cols) continue;
        const m = (p.row - 1) * cols + col + 1; if (!rects[m]) continue;
        nb = nb.concat(neighbours(m));
      }
      nb.forEach(b => { const d = clearance(C, b.box); if (d < min) { min = d; arg = { tile: n, nb: b.what, C: C.map(x => +x.toFixed(2)), B: b.box.map(x => +x.toFixed(2)) }; } });
    }
    return { f, min: +min.toFixed(2), at: arg };
  });
  const steps = LID.LADDER.map(L => {
    const used = L.frames.filter((f, i, a) => a.indexOf(f) === i), m = Math.min(...used.map(f => perFrame[f].min));
    const worst = used.reduce((a, f) => (perFrame[f].min < perFrame[a].min ? f : a), used[0]);
    return { step: L.step, frames: L.frames, rest: L.rest, min: +m.toFixed(2), worstFrame: worst, at: perFrame[worst].at, pass: m >= LID.MIN_PX };
  });
  const pickStep = opt.force ? steps.find(s => s.step === opt.force) : (steps.find(s => s.pass) || steps[steps.length - 1]);
  return Object.freeze({
    layout: `${innerWidth}x${innerHeight}@${+devicePixelRatio.toFixed(3)} board ${count}${isPhone() ? ' phone' : ''}`,
    S: +r0.height.toFixed(2), rowGapS: FIT.GAP_S, step: pickStep.step, frames: pickStep.frames, rest: pickStep.rest, min: pickStep.min, pass: pickStep.pass,
    failBelowC: !steps[steps.length - 1].pass, steps, perFrame, forced: opt.force || null, raisePx: raise,
  });
}
/** Freeze the cap in force for this round (called by the round at commit). */
export function lidCommit() { if (!lidPending) lidPending = computeLid(); lidFrozen = lidPending; return lidFrozen; }
export function lidCap() { return lidFrozen || lidPending; }
/** DEV read-only: the lid table for THIS layout; {force:'A'} / {raisePx:n} compute a hypothetical, nothing is applied. */
export function lidTable(opt) { return opt ? computeLid(opt) : (lidPending || computeLid()); }

// ---- backdrop per viewport (desktop: the game's `center / cover` on the -8 px ground; phones: the lagoon only) ----
export function backdrop() { return fitState.s ? fitState : coverXf(); }
function coverXf() {
  const I = BACKDROP.INSET, W = innerWidth + 2 * I, H = innerHeight + 2 * I, s = Math.max(W / BACKDROP.W, H / BACKDROP.H);
  return { s, ox: -I + (W - BACKDROP.W * s) / 2, oy: -I + (H - BACKDROP.H * s) / 2, phone: isPhone() };
}
/* S11 harbour phone plate (s13-w2 r2). The phone plate is a re-render of ONE backdrop window at native detail:
 *   window = backdrop x 1028-1724, y 289-1536 (preview-s11-harbour/PLATE-PLAN.md §8 "Window changed to backdrop x 1028-1724, y 289-1536"),
 *   so X0 1028, Y0 289, W 1724 - 1028 = 696, H 1536 - 289 = 1247 (the window ends on the backdrop's bottom edge);
 *   phone-s11.png is 1536 x 2752 px: 1536 / 696 = 2752 / 1247 = 2.2069 plate px per backdrop px on both axes (same aspect 0.5581),
 *   so the plate drawn at W·s x H·s from (ox + X0·s, oy + Y0·s) lands on the backdrop frame the board, the rig and the masks use.
 * UNDER = desktop-s11-half.png, a 1376x768 Lanczos copy of the desktop plate (s13-w2 r3, verotty F5: 16.9 -> 4.2 MB decoded, file 5.86 -> 1.48 MB),
 * drawn as a second background layer with the full-backdrop transform (background-size = the full backdrop size, so the half plate is
 * scaled 2x into the same frame): anywhere a
 * viewport sees backdrop outside the window (the coverXf path before the first fit, or an unusually wide / short screen) it shows the
 * S11 harbour, never the bare #168fa5 ground colour. With the fitted layout the window covers every tested phone (360x780 ... 412x915,
 * each also 56 and 110 px shorter for a URL bar), so UNDER is normally fully hidden behind the opaque phone plate. */
const PHONE_PLATE = Object.freeze({ URL: new URL('../art/s11/backdrop/phone-s11.png', import.meta.url).href, UNDER: new URL('../art/s11/backdrop/desktop-s11-half.png', import.meta.url).href, X0: 1028, Y0: 289, W: 696, H: 1247 });
function applyBackdrop() {
  const g = $('.ground'), b = backdrop(), I = BACKDROP.INSET;
  const wl = $('.waterlight'), size = `${(BACKDROP.W * b.s).toFixed(1)}px ${(BACKDROP.H * b.s).toFixed(1)}px`;
  if (b.phone) { g.style.backgroundImage = `url("${b1(PHONE_PLATE.URL)}"), url("${b1(PHONE_PLATE.UNDER)}")`; g.style.backgroundSize = `${(PHONE_PLATE.W * b.s).toFixed(1)}px ${(PHONE_PLATE.H * b.s).toFixed(1)}px, ${size}`; g.style.backgroundPosition = `${(b.ox + I + PHONE_PLATE.X0 * b.s).toFixed(1)}px ${(b.oy + I + PHONE_PLATE.Y0 * b.s).toFixed(1)}px, ${(b.ox + I).toFixed(1)}px ${(b.oy + I).toFixed(1)}px`; }
  else { g.style.backgroundImage = ''; g.style.backgroundSize = ''; g.style.backgroundPosition = ''; }   // desktop: the CSS `center / cover` the guns are placed on
  if (wl) { const pos = `${b.ox.toFixed(1)}px ${b.oy.toFixed(1)}px`; wl.style.webkitMaskSize = wl.style.maskSize = size; wl.style.webkitMaskPosition = wl.style.maskPosition = pos; wl.style.webkitMaskImage = wl.style.maskImage = `url("${b.phone ? WATER_MASK_LIGHT_PHONE : WATER_MASK_LIGHT}")`; }   // S13: water light on the new plates' water only
  placeVeil();   // s13-w2 r2/r3 + S15 R1: the water grade follows the same frame (desktop multiply grade; phone calm veil restricted to the board area)
}
/* s13-w2 r3 (second opinion 1): the veil was masked to ALL phone water, so it also lifted the dark wall-shadowed water next to the bastion
 * plate (cut from the un-veiled plate) by 17-22 luma levels and steepened the plate edge step by +10.6 / +17.0 / +16.7 levels (393 / 360 / 412,
 * w2/r3/seam). The calm was asked for the water BETWEEN THE RAFTS, so the veil is now the light mask INTERSECTED with a feathered board
 * rectangle: full strength inside the board rect + 0.55 S, fading to 0 at board rect + 1.1 S (one tile). The bastion plate (top >= board
 * bottom + ~1.6 tiles on every tested phone) then sits on un-veiled water as it was cut. One rAF after the layout reads #board (no forced
 * layout inside the layout pass). Static, no timing. */
/* S15 R1 (light) · the water GRADE (.watergrade, created by js/ambient.js between the calm veil and the caustic layer; static, no timing,
 * never reads an outcome). mix-blend-mode: multiply (styles.css), masked to the water light mask of the plate in use (desktop
 * WATER_MASK_LIGHT, phone WATER_MASK_LIGHT_PHONE: all water, no board-rect seam). Multiply only removes light, channel by channel, so the
 * water keeps its own hue, its saturation and its texture: no grey wash, no flattening (Tim 2026-10-07). CORE over the board, falling to
 * the deeper blue-green EDGE toward the harbour walls (the depth term): an ellipse on the board centre with radii DEPTH_RX x board
 * half-width and DEPTH_RY x board half-height, flat until DEPTH_FLAT. The phone calm veil (.waterveil) below it is the S13 one, unchanged. */
export const GRADE = Object.freeze({
  DESKTOP: { CORE: '220, 219, 215', EDGE: '150, 182, 196', DEPTH_FLAT: 0.55, DEPTH_RX: 1.55, DEPTH_RY: 1.75 },
  PHONE: { CORE: '220, 219, 215', EDGE: '168, 192, 202', DEPTH_FLAT: 0.62, DEPTH_RX: 1.30, DEPTH_RY: 1.18 },
});
function placeGrade(br, b) {
  const g = $('.watergrade'); if (!g) return;
  const G = b.phone ? GRADE.PHONE : GRADE.DESKTOP, cx = (br.left + br.right) / 2, cy = (br.top + br.bottom) / 2, st = g.style;
  st.backgroundColor = `rgb(${G.EDGE})`;
  st.backgroundImage = `radial-gradient(${(G.DEPTH_RX * br.width / 2).toFixed(1)}px ${(G.DEPTH_RY * br.height / 2).toFixed(1)}px at ${cx.toFixed(1)}px ${cy.toFixed(1)}px, ` +
    `rgb(${G.CORE}) 0%, rgb(${G.CORE}) ${G.DEPTH_FLAT * 100}%, rgb(${G.EDGE}) 100%)`;
  st.webkitMaskImage = st.maskImage = `url("${b.phone ? WATER_MASK_LIGHT_PHONE : WATER_MASK_LIGHT}")`;
  st.webkitMaskSize = st.maskSize = `${(BACKDROP.W * b.s).toFixed(1)}px ${(BACKDROP.H * b.s).toFixed(1)}px`;
  st.webkitMaskPosition = st.maskPosition = `${b.ox.toFixed(1)}px ${b.oy.toFixed(1)}px`;
  g.hidden = false;
  const sun = $(".sunwash"); if (sun) sun.hidden = b.phone;   // the low-sun wash: desktop only (the phone plate window holds no sky / far wall)
}
let veilFrame = 0, veilRO = null;
export function placeVeil() {
  // the board's rows get their height after the layout pass (grid + container query), so a ResizeObserver re-places the veil when the
  // board's box settles or changes; layoutBoard -> applyBackdrop covers moves without a size change
  if (!veilRO && window.ResizeObserver && $('#board')) { veilRO = new ResizeObserver(() => placeVeil()); veilRO.observe($('#board')); }
  cancelAnimationFrame(veilFrame);
  veilFrame = requestAnimationFrame(() => {
    const wv = $('.waterveil'), b = backdrop();
    const br = $('#board').getBoundingClientRect();
    placeGrade(br, b);   // S15 R1
    if (!wv) return;
    wv.hidden = !b.phone;
    if (!b.phone) return;
    const r = br, F = 0.55 * metrics.S, f = v => v.toFixed(1) + 'px';
    const lx = `linear-gradient(to right, transparent ${f(r.left - 2 * F)}, #000 ${f(r.left - F)}, #000 ${f(r.right + F)}, transparent ${f(r.right + 2 * F)})`;
    const ly = `linear-gradient(to bottom, transparent ${f(r.top - 2 * F)}, #000 ${f(r.top - F)}, #000 ${f(r.bottom + F)}, transparent ${f(r.bottom + 2 * F)})`;
    wv.style.webkitMaskImage = wv.style.maskImage = `url("${WATER_MASK_LIGHT_PHONE}"), ${lx}, ${ly}`;
    wv.style.webkitMaskSize = wv.style.maskSize = `${(BACKDROP.W * b.s).toFixed(1)}px ${(BACKDROP.H * b.s).toFixed(1)}px, 100% 100%, 100% 100%`;
    wv.style.webkitMaskPosition = wv.style.maskPosition = `${b.ox.toFixed(1)}px ${b.oy.toFixed(1)}px, 0px 0px, 0px 0px`;
    wv.style.webkitMaskComposite = 'source-in'; wv.style.maskComposite = 'intersect';
  });
}
/* s13-w2 r2: the LAYOUT reads WATER_MASK (js/s8-art-data.js) on purpose, not the S13 light masks (js/s13-water-masks.js, light only).
 * The S11 plates were painted LAYOUT-LOCKED to this mask (preview-s11-harbour/PLATE-PLAN.md: same 2752x1536 frame, "the WATER MASK
 * STAYS", big ships raised so their hulls end at y ~448-454 instead of ~526, every cell and UI rect 0 px vs M3g). It is a layout
 * contract, not a picture of the S11 water. shoreY over the board span, backdrop px (w2/r2/shoreY-compare.txt):
 *   desktop 1440 / 1920 (span x ~880-1875): WATER_MASK 530 · S13 light mask 506 · painted S11 shore: clear water from y ~450
 *   phones 360 / 390 / 393 / 412 (span x ~1190-1563): WATER_MASK 474 · S13 phone light mask 522 · painted phone-s11 shore: wet
 *   sand ends y ~496-504, clear water from ~504-512
 * Served with the light masks as the layout source (request interception, nothing shipped) the board moves: 1440 top -13.3 px
 * (tiles +2.2), 1920 -15.9 (+2.7), 393 -22.6 (+2.3), 412 +35.9 (tiles -3.7), 360 0. That breaks Tim S11b-3 (keep the proportions,
 * no smaller tiles) and eats the S11 coin-spray clearance to the raised hulls (+11.9 px at 1440).
 * Measured with this mask (s13-w2 r3): desktop top row y 581 vs plate water from y ~450 (131 backdrop px of water above row 1); phones
 * top row y 506 vs the painted wet sand ending at y 496-504 -> a margin of only ~2 CSS px (2-10 bp x s 0.70-0.78), and 0 sand px
 * under any of the 40 tiles on 20 viewports (verotty w2-verify tiles-on-water overlay). ANY plate edit near the shore (phone-s11 in
 * particular) must re-run that tiles-on-water overlay before it ships. */
let maskData = null, maskReady = null;
function loadMask() {
  if (maskReady) return maskReady;
  let done; maskReady = new Promise(r => { done = r; });
  const im = new Image();
  im.onerror = () => done();
  im.onload = () => { const cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height; const x = cv.getContext('2d', { willReadFrequently: true });   /* M3g: a CPU canvas: the one pixel read-back is cheap */ x.drawImage(im, 0, 0); maskData = { w: im.width, h: im.height, d: x.getImageData(0, 0, im.width, im.height).data }; if (booted) relayout(); done(); };
  im.src = WATER_MASK;
  return maskReady;
}
function shoreY(bx0, bx1) {
  if (!maskData) return BACKDROP.WL_FALLBACK;
  const k = maskData.w / BACKDROP.W, x0 = Math.max(0, Math.floor(bx0 * k)), x1 = Math.min(maskData.w - 1, Math.ceil(bx1 * k)), yMax = Math.floor(1000 * k);
  let low = 0;
  for (let x = x0; x <= x1; x++) for (let y = yMax; y >= 0; y--) if (maskData.d[(y * maskData.w + x) * 4 + 3] < 128) { low = Math.max(low, y); break; }
  return (low + 1) / k + 6;
}
// what the board must stay clear of: the marquee (+ the phone's corner circles) above, the plaque + PLAY and the pay ladder below
function ladderReserve(wrap, stage) {
  let h = 0, gaps = 0;
  const gap = parseFloat(getComputedStyle(wrap).rowGap) || 0;
  [...wrap.children].forEach(e => { if (e === stage || getComputedStyle(e).display === 'none') return; h += e.offsetHeight; gaps++; });
  const rung = $('.ladder .rung');
  const rungH = rung ? rung.offsetHeight : 0, hint = $('#ladderHint');
  // the ladder shows either the hint or the rungs: reserve the taller one so a pick never re-lays the board out
  const alt = hint && !hint.hidden ? Math.max(0, (rungH || hint.offsetHeight) - hint.offsetHeight) : 0;
  return h + alt + gaps * gap;
}
let layoutInfo = null;
function layoutBoard() {
  const phone = isPhone(), W = innerWidth, H = innerHeight, cols = phone ? PHONE_BOARD.COLS : 8, cg = phone ? PHONE_BOARD.CGAP : 8, rows = Math.ceil(count / cols);
  const wrap = $('.stage-wrap'), stage = $('.stage'), hdr = hudRect();
  const plaque = $('.bottom-zone').getBoundingClientRect(), play = $('#play').getBoundingClientRect(), controls = $('.controls').getBoundingClientRect();
  const hdrBottom = Math.max(hdr.bottom, ...[...document.querySelectorAll('.run-controls .btn.util')].filter(b => getComputedStyle(b).position === 'fixed').map(b => b.getBoundingClientRect().bottom));
  const lowest = Math.min(plaque.top, play.top, controls.top) - ladderReserve(wrap, stage) - FIT.BAR_GAP;
  const k = rows + (rows - 1) * FIT.GAP_S + FIT.RIG_REST_S;
  const bw = S => cols * S * 1.1 + (cols - 1) * cg;
  const side = W < PHONE_BOARD.NARROW_W ? PHONE_BOARD.SIDE_NARROW : PHONE_BOARD.SIDE;
  const pref = phone ? (W - 2 * side - (cols - 1) * cg) / cols / 1.1 : (Math.min(FIT.SCALE_115 * W, FIT.MAX_115) - 7 * cg) / 8 / 1.1;
  let xf = coverXf(), S = pref, note = '';
  for (let it = 0; it < 3; it++) {
    const bx0 = ((W - bw(S)) / 2 - xf.ox) / xf.s, bx1 = ((W + bw(S)) / 2 - xf.ox) / xf.s, wl = shoreY(bx0, bx1);
    const shore = xf.oy + wl * xf.s, fitS = (lowest - Math.max(shore, hdrBottom)) / k;
    if (phone && fitS < FIT.MIN_TOUCH / 1.1) {
      S = Math.min(pref, FIT.MIN_TOUCH / 1.1);
      const need = lowest - k * S, s = (H - need) / (BACKDROP.H - wl);
      if (s > xf.s) xf = { s, ox: (W - BACKDROP.W * s) / 2, oy: H - BACKDROP.H * s, phone: true };
      note = 'zoomed';
    } else S = Math.min(pref, fitS);
  }
  // artotty M2 fix 1 (phones): no hero may be half cut by the marquee pill. Either the whole band is 8 px below the pill (preferred:
  // the island shows) or it is entirely off-screen above; the board re-fits to the backdrop that is chosen, never below 44 px touch.
  /* S16 O-board8: with the 8 x 5 board the fit no longer needs the 'zoomed' backdrop, so the cover scale (0.56 on a 390 phone) is reached and the painted S11 PHONE plate (PHONE_PLATE:
   * y from 289 of 1536) stops short of the screen top: the desktop plate under it shows as a second island above a hard seam (measured, shot after/iphone14pro-f0000 before this gate).
   * So on a phone the backdrop scale never drops below the one at which the phone plate still covers the screen (plateMin); under it the hero is hidden above the top, as the 5 x 8
   * board always had it (zoom 0.721 / 0.782). Applies to the phone branch only; desktop never runs it. */
  const plateMin = phone ? Math.max(H / (BACKDROP.H - PHONE_PLATE.Y0), W / PHONE_PLATE.W) : 0;
  if (phone && (!heroClear(xf, hdr) || xf.s < plateMin)) {
    const fitFor = x => { const b0 = ((W - bw(S)) / 2 - x.ox) / x.s, b1 = ((W + bw(S)) / 2 - x.ox) / x.s, sh = x.oy + shoreY(b0, b1) * x.s; return Math.min(pref, (lowest - Math.max(sh, hdrBottom)) / k); };
    const at = s => ({ s, ox: (W - BACKDROP.W * s) / 2, oy: H - BACKDROP.H * s, phone: true });
    const sMin = Math.max(H / BACKDROP.H, W / BACKDROP.W), sShow = (H - hdr.bottom - HERO.GAP) / (BACKDROP.H - HERO.Y0), sHide = (H + HERO.GAP) / (BACKDROP.H - HERO.Y1);
    const show = sShow >= Math.max(sMin, plateMin) ? at(sShow) : null, hide = at(Math.max(sHide, sMin, plateMin));
    if (show && fitFor(show) >= FIT.MIN_TOUCH / 1.1) { xf = show; S = fitFor(show); note = 'hero shown'; }
    else { xf = hide; S = Math.max(fitFor(hide), Math.min(S, FIT.MIN_TOUCH / 1.1)); note = 'hero above the top'; }
  }
  fitState = { ...xf, phone };
  const shoreNow = xf.oy + shoreY(((W - bw(S)) / 2 - xf.ox) / xf.s, ((W + bw(S)) / 2 - xf.ox) / xf.s) * xf.s;
  const top = Math.max(shoreNow, hdrBottom) + FIT.RIG_REST_S * S, room = lowest - top - (k - FIT.RIG_REST_S) * S;
  wrap.style.width = bw(S).toFixed(2) + 'px';
  wrap.style.top = (top + Math.max(0, room) / 2).toFixed(1) + 'px';
  $('#board').style.setProperty('--row-gap-s', FIT.GAP_S);
  $('#board').style.setProperty('--cols', cols);
  $('#board').style.setProperty('--cgap', cg + 'px');
  /* S16 O-board8 (phone): the 8 x 5 board is 215-280 px shorter than the old 5 x 8 one, but the pay chart under it and the whole V2 dock are laid out from the BOARD'S BOTTOM EDGE
   * (ui-v2/v2.js layout(): --fd, --chart-h from H - bottom bar - board.bottom; the .ladder follows the stage in flow). So the controls stay exactly where they were only if the
   * stage's bottom edge stays where the 5 x 8 board put it: PHONE_BOARD.BOTTOM px above 'lowest' (measured 1.98 px on Pixel 7 and iPhone 14 Pro). The freed height goes ABOVE the
   * board (the scene). Skipped (old centring kept) if the board would then reach the shore / the marquee. Desktop: never runs. */
  pinTop = null; minTop = 0;
  if (phone) {   // the stage height is computed (the grid is not laid out yet on the first calls): 2 borders + rows x cell height + gaps of GAP_S x cell height
    const bd = (stage.offsetWidth - stage.clientWidth) / 2, cellH = (bw(S) - 2 * bd - (cols - 1) * cg) / cols / 1.1, stageH = 2 * bd + cellH * (rows + (rows - 1) * FIT.GAP_S);
    const want = lowest - PHONE_BOARD.BOTTOM - stageH;
    minTop = Math.max(shoreNow, hdrBottom) + FIT.RIG_REST_S * S - 0.5;
    if (want >= minTop) {
      /* S16 O-board8b: the PIN is where the board's bottom edge sat in O-board8 (the dock reference), published as --board-pin / --board-h on #board. ui-v2/v2.js lays the whole dock
       * out from that reference (not from the live board rect), then asks for a LIFT (event swoob:board-lift): the board and the chart above the dock move up together by that many px so
       * the empty water is split evenly (gap above the board = gap between the chart and the dock). The dock itself never moves. */
      pinTop = +want.toFixed(2);
      const bs = $('#board').style;
      bs.setProperty('--board-pin', (pinTop + stageH - bd).toFixed(3)); bs.setProperty('--board-h', (stageH - 2 * bd).toFixed(3));
    } else { const bs = $('#board').style; bs.removeProperty('--board-pin'); bs.removeProperty('--board-h'); bs.removeProperty('--board-lift'); }
    applyLift();
  } else { const bs = $('#board').style; bs.removeProperty('--board-pin'); bs.removeProperty('--board-h'); bs.removeProperty('--board-lift'); }
  applyBackdrop();
  layoutInfo = { S, tileW: S * 1.1, pref, scale: S / pref, shore: shoreNow, lowest, overlapPx: Math.max(0, -room), band: shoreNow - hdrBottom, zoom: xf.s, note };
  if (phone) dispatchEvent(new Event('swoob:board-layout'));   // the V2 dock re-fits (sync, same task: no frame with a stale lift)
}
/* S16 O-board8b (phone): the lift the V2 layer asked for, clamped so the board never reaches the shore / the marquee; wrap.top = pin - lift. --board-lift = the lift really applied. */
let pinTop = null, minTop = 0, boardLift = 0;
function applyLift() {
  if (pinTop == null) return;
  const wrap = $('.stage-wrap'), want = Math.max(0, Math.min(boardLift, pinTop - minTop)), top = +(pinTop - want).toFixed(2);
  wrap.style.top = top + 'px'; $('#board').style.setProperty('--board-lift', (+(pinTop - top).toFixed(2)).toString());
}
addEventListener('swoob:board-lift', e => { if (!isPhone() || pinTop == null) return; boardLift = Math.max(0, +(e.detail && e.detail.lift) || 0); applyLift(); applyBackdrop(); });
export const layout = () => layoutInfo;
function heroClear(x, m) {
  const t = x.oy + HERO.Y0 * x.s, b = x.oy + HERO.Y1 * x.s, l = x.ox + HERO.X0 * x.s, r = x.ox + HERO.X1 * x.s;
  return b <= 0 || t >= m.bottom + HERO.GAP || (t >= m.top && b <= m.bottom && l >= m.left && r <= m.right);
}
/** DEV read-only: the hero band on screen and the marquee (the phone-backdrop gate). */
export function heroBox() { const x = backdrop(), m = hudRect(); return { top: x.oy + HERO.Y0 * x.s, bottom: x.oy + HERO.Y1 * x.s, left: x.ox + HERO.X0 * x.s, right: x.ox + HERO.X1 * x.s, marquee: [m.left, m.top, m.right, m.bottom], clear: heroClear(x, m),
  s11Phone: x.phone ? { top: x.oy + HERO_S11_PHONE.Y0 * x.s, bottom: x.oy + HERO_S11_PHONE.Y1 * x.s, left: x.ox + HERO_S11_PHONE.X0 * x.s, right: x.ox + HERO_S11_PHONE.X1 * x.s } : null }; }   // DEV read-only: the painted S11 phone heroes

// ---- reduced motion: into RM every idle loop stops; back to normal the idle loops restart (beats in flight and a held
// result are kept). The RUSTIG setting and the OS flip take the same path (js/rm.js). ----
// S10 M2b (verotty M-1): the per-tile part of a switch (stop / restart the idle loops, the tile's .rml class that carries its
// reduced-motion styling + layer promotion, its glow layers, its chest wrap) runs in chunks of RM_CHUNK tiles, one chunk per frame,
// so no single frame restyles and re-layers the whole board (a switch frame was 205-548 ms at phone 4x). Four frames for 40 tiles.
// The first chunk waits one frame more: the media-query change is delivered inside the rendering update, before that frame's rAF
// callbacks, so a single rAF would put chunk 1 in the flip frame together with the document-wide media-query restyle.
// A chunk never runs while a fired shell is due to land within the next RM_GUARD_FRAMES frame intervals (measured, not a fixed ms)
// or is overdue: its frame would push that landing back (INT-C2: landing times stay unchanged). game.js hands the in-flight landing
// times in (hooks.nextLanding). With a landing every shot step there is always a gap; RM_DEFER_FRAMES only bounds the wait.
const RM_CHUNK = 10, RM_GUARD_FRAMES = 3, RM_DEFER_FRAMES = 240;
let rmGen = 0;
function tileRM(c, rm) {
  if (c._pendAt != null) { c._pendAt = null; setPicked(c, true); }
  c.classList.toggle('rml', rm);
  hooks.tileRM?.(c, rm);
  if (rm) { stopRaft(c); stopBoat(c); (c._chest || []).forEach(a => a.cancel()); c._chest = []; return; }
  if (c.classList.contains('hit')) return;
  if (isPicked(c)) { if (!c._boat.length) startBoat(c, -T.PICK_BEAT - T.BOAT_RAMP); }
  else if (!c._raft.length) startRaft(c, 0, T.RAFT_RAMP);
}
export function applyIdleRM(rm) {
  pend = [];
  const gen = ++rmGen, list = cells.filter(Boolean);
  let prevTs = null, deferred = 0;
  const chunk = ts => {
    if (gen !== rmGen) return;                   // a newer switch took over
    const frame = prevTs == null ? 0 : ts - prevTs; prevTs = ts;
    const due = hooks.nextLanding ? hooks.nextLanding() : Infinity;
    if (deferred < RM_DEFER_FRAMES && due !== Infinity && (frame === 0 || due - performance.now() < RM_GUARD_FRAMES * frame)) { deferred++; requestAnimationFrame(chunk); return; }   // nothing in flight: no wait
    list.splice(0, RM_CHUNK).forEach(c => tileRM(c, rm));
    if (list.length) requestAnimationFrame(chunk);
    else if (!rm) prepareKits();
  };
  requestAnimationFrame(() => requestAnimationFrame(chunk));   // the switch frame keeps only the kill-switch; the tiles follow, one chunk per frame
}
export function setDrawHooks(h) { hooks = { ...hooks, ...h }; }
export const boardCells = () => cells;
export const tiles = () => count;
export function relayout() { if (!cells[1]) { return; } measure(); centreNumerals(); prepareKits(); for (let n = 1; n <= count; n++) if (!isPicked(cells[n]) && !cells[n].classList.contains('hit')) startRaft(cells[n], 0, 0); }

/* M3g (page-load long tasks at phone 4x): the board is built in slices so no start-up task lays out the whole board at once.
 * 1. the water mask first (the board's fit depends on the shoreline; before, its late arrival re-laid the whole board out);
 * 2. the board's frame (layoutBoard) BEFORE any tile is in, so no tile is ever laid out at a provisional size;
 * 3. the first tile alone, then measure() (it sets the board-wide tile metrics), then BOOT_APPEND tiles per frame, each still
 *    hidden (laid out, not painted);
 * 4. the idle loops start BOOT_LOOPS tiles per frame; then the tiles are shown BOOT_SHOW per frame, top row first (a calm build-in
 *    of a few frames, no fade, no flash: the first paint of the whole board in one frame was 120-170 ms of paint at 4x). The end
 *    state is the one the synchronous boot reached.
 * A frame is waited for by requestAnimationFrame with a BOOT_FALLBACK_MS timer (a hidden tab has no frames). */
const BOOT_APPEND = 1, BOOT_LOOPS = 8, BOOT_SHOW = 5, BOOT_FALLBACK_MS = 100, BOOT_DECODE_MAX_MS = 1500;
let booted = false, boardEl = null;
const nextFrame = () => new Promise(r => { const t = setTimeout(r, BOOT_FALLBACK_MS); requestAnimationFrame(() => { clearTimeout(t); r(); }); });
export let ready = Promise.resolve();
function boot() {
  document.documentElement.classList.add('s8');
  ready = (async () => {
    await loadMask();
    await nextFrame();
    layoutBoard();
    // the first tile goes in alone and is measured (the board-wide custom properties --tfs / --halo are set while one tile exists),
    // then the rest follow at their final style, BOOT_APPEND per frame
    await nextFrame();
    boardEl.appendChild(cells[1]);
    await nextFrame();
    measure();
    for (let n = 2; n <= count; n += BOOT_APPEND) {
      await nextFrame();
      for (let k = n; k < n + BOOT_APPEND && k <= count; k++) boardEl.appendChild(cells[k]);
    }
    for (let n = 1; n <= count; n += BOOT_LOOPS) {
      await nextFrame();
      for (let k = n; k < n + BOOT_LOOPS && k <= count; k++) if (!isPicked(cells[k]) && !cells[k].classList.contains('hit')) startRaft(cells[k], 0, 0);
    }
    await Promise.race([artDecoded, new Promise(r => setTimeout(r, BOOT_DECODE_MAX_MS))]);
    for (let n = 1; n <= count; n += BOOT_SHOW) {
      await nextFrame();
      for (let k = n; k < n + BOOT_SHOW && k <= count; k++) cells[k].style.visibility = '';
    }
    booted = true;
    const fontsOk = document.fonts && document.fonts.load ? document.fonts.load('100px "Lilita One"') : Promise.resolve();
    fontsOk.then(centreNumerals, centreNumerals);
    if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', () => { if (cells[1]) centreNumerals(); });
    setTimeout(prepareKits, 400);
  })();
  let rz = 0;
  addEventListener('resize', () => { if (!booted) return; cancelAnimationFrame(rz); rz = requestAnimationFrame(() => { measure(); centreNumerals(); prepareKits(); }); });
}
export { MAX_PICKS };
