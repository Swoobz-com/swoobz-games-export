/* SWOOB KENO — presentation-only landing beats, chests and the win ceremony, ported from the approved preview
 * (output/REFERENCE-r15/draw.js, S10 M2): HIT (S8.5), drawn raft (S8.6), the reduced-motion landing (S8.42: calm cream
 * highlight + group crossfade, no flash / wreck / rise / bob / coins), the lid ladder frozen at commit (S8.41), the
 * reduced-motion linear lid crossfade, the TEMPORARY coin spray, and the RESET (S8.19).
 * RG-C5: every duration is a module const below (the r15 D / RMT tables = the S8 spec values); the module receives only cell
 * nodes and the boolean `won` gate from game.js, never a payout, multiplier, hit count or streak. The ceremony is the same
 * for a 1.00x win and a 50x win.
 * S10 M3 · turbo: every DRAW-PHASE duration is a CSS token (HIT-RULES-D14 S8.5 / S8.42 / §2.2; the normal value on :root, the
 * turbo value in html.turbo, styles.css), read once per root class list and FROZEN at commit (freezeTimings), so a round never
 * changes speed mid-way (A9). The FIXED list of §2.2 stays module const here: flash 42, hit-stop 60 (= the wreck start), the
 * ceremony stop 80; the pick-phase RESET beats are not in the turbo set (S8.8); the drawn ring (120) has no turbo value. */

import * as B from './board-fx.js';
import { isRM } from './rm.js';
import { readTimings } from '../framework/timing.js';

const TEMP_COINS = new URL('../art/r3/deck/chest_coins.png', import.meta.url).href;   // TEMPORARY coin spray (Tim S9 §C)
export const D = Object.freeze({
  FLASH: 42, HIT_STOP: 60, WRECK_AT: 60,                                                              // S8.5, FIXED in turbo (§2.2)
  RING_IN: 120,                                                                                       // S8.6 / §2 row 6 (no turbo value)
  CEREMONY_STOP: 80,                                                                                  // §2 row 8, FIXED in turbo
  RESET_CHEST: 120, RESET_BOAT_AT: 40, RESET_BOAT: 120, RESET_FOAM_AT: 120, RESET_FOAM: 40,          // S8.19
  RM_REARM_TAIL: 30,   // r13 ruling (median normal drain, 57 Hz headless; re-set from the real-device A/B, overview §5 c)
  CHEST_DEPTH_S: 84, BOAT_FADE_IN: 60, SWAP_FADE: 33,
});
export const RMT = Object.freeze({ HL_PEAK: 0.22, HL2_PEAK: 0.14, RING: 0.7, SHADOW: 0.6, HL_FLOOR: 0.002 });   // not durations
/* S16 O-vlot2 (Tim 2026-10-19: "wanneer een vlot geraakt word blijft dit nog steeds staan dit moet eigenlijk breken zodat het een open plek is";
 * his pick: "Drijvende plank met nummer"): a cannonball that lands on a raft nobody picked (a MISS) BREAKS the raft. The raft art plays its existing
 * 8-frame break strip (the pick beat's raft_<v>_break_strip.png on .brk, steps(8)) and sinks; the wood chips fly and the tile dips (K-vlot, kept);
 * ONE small plank (raft_<v>_plank.png = the raft's own top face, cut from raft_<v>_idle.png, art-s16/vlot) fades in over the sinking pieces and stays,
 * carrying the numeral on the same wood it sat on, so the player still sees which number fell. The rest is open water. The broken state is CSS
 * (styles.css .cell.drawn: raft / foam / contact shadow 0, .plank 1), so it holds without a running animation until the next round's reset
 * (resetBoard removes .drawn and plays the raft coming back). Presentation only; the same module consts for every miss, never a bet, win, hit
 * count or streak (RG-C5); transform + opacity only; no flash. The break length is the existing --miss-beat-ms token (frozen at commit, 300 normal /
 * 180 turbo), so it never outlasts the miss beat. Hits keep their chest ceremony untouched. Reduced motion / CALM: a short linear crossfade
 * raft -> plank over the swap tokens (no dip, no chips, no strip).
 * DIP_S / OVER_S = % of the tile height S (B.ty), CHIPS = [dx, peak dy, end dy, rotation] in cqw of the chip layer (the can).
 * PLANK_IN = [start, end] of the plank fade-in as fractions of the break; FOAM_OUT = the raft foam + contact shadow fade as a fraction of it;
 * PLANK_OUT = where the plank starts to fade on the reset (fraction of B.T.UNPICK_BEAT). */
export const VLOT = Object.freeze({ DIP_S: 9, OVER_S: -2.5, AT: Object.freeze([52.8, 73.8]),
  PLANK_IN: Object.freeze([0.08, 0.3]), FOAM_OUT: 0.3, PLANK_OUT: 0.75,
  /* S16 O-vlot2 r2 (Tim: "iets duidelijker dat het vlot geraakt is"): the HIT reads as five beats inside the SAME beat length M. (1) HOLD: for the first HOLD of M the raft is
   * the intact raft, only the dip moves it (a hit-stop on contact); (2) the raft SPLITS into its five logs (static clip-path cuts at the log gaps, CUT = fractions of the art
   * width per raft variant) which fly apart and sink: PIECE = [dx % of the layer width, dy % of its height, rotation deg] at the end; (3) they fade from FADE_AT;
   * (4) the pick splash ring (the existing pick_splash_strip) plays at the contact over SPLASH_FRAC of M; (5) the wood chips fly as before.
   * Every constant is a module const: nothing reads a bet, win, hit count, streak or session. */
  HOLD: 0.12, FADE_AT: 0.62, SPLASH_FRAC: 0.8,
  CUT: Object.freeze({ a: Object.freeze([0.213, 0.386, 0.54, 0.705]), b: Object.freeze([0.209, 0.39, 0.557, 0.738]), c: Object.freeze([0.212, 0.395, 0.579, 0.763]) }),
  PIECE: Object.freeze([[-11, 20, -22], [-6, 30, -11], [0, 38, 4], [6, 28, 13], [12, 18, 24]]),
  CHIPS: Object.freeze([[-36, -22, 8, -200], [-20, -30, 12, 150], [-5, -34, 16, -110], [12, -31, 12, 210], [28, -24, 8, -160], [40, -12, 14, 230]]) });
/* S15 R1 (light) · the chest LIGHT POOL: the warm key spilling out of an OPENED chest onto the water. One pool per opened chest, the SAME
 * constants for every chest (never scaled by payout, hit count, streak or time): PEAK opacity on the lid clock (0 -> PEAK over the lid's
 * own --win-chest-open-ms, ease-out, pinned to the lid start), REST = PEAK (no settle dim), reduced motion / CALM: a calm linear 0 -> RM
 * over --rm-swap-ms at the same start, no peak. Geometry in CELL units about the chest base (canvas (216, 472) = cell (0.5 W, 0.95 S)):
 * half axes RX x W by RY x S. The pool lives in .chpools (a fixed layer between the water grade and the caustic layer, js/ambient.js),
 * NOT in the board: the board sits in .stage's containment (an isolated group), where a blend mode can only blend with transparency and
 * the pool would read as a flat cream patch. There, mix-blend-mode: hard-light (styles.css .chpool) lifts the real water toward gold
 * with its texture kept, the caustic light still drifts across it, and the neighbouring rafts occlude it. The chest's dark water
 * shadow (.chA, 0.6) fades out on the same clock so it never greys the pool. Holds until the re-arm reset (fade with the chest sink). */
export const POOL = Object.freeze({ PEAK: 1.0, REST: 1.0, RM: 0.8, CX: 0.5, CY: 0.92, RX: 0.70, RY: 0.36, EASE: 'cubic-bezier(.16,1,.3,1)',
  // S15 R1fix: PHONE geometry (tile 55 x 50 css, row gap 20): the desktop pool (1.4 W x 0.72 S about 0.92 S) reached 14 css px past the cell and met the
  // sail of the boat in the next row (chest 27 over boat 32, Tim). The phone pool is seated on the chest's own base (the chest art ends at ~0.80 S,
  // the cell at 1.0 S): centre (0.5 W, 0.88 S), half axes 0.68 W x 0.14 S = y 0.74 .. 1.02 S, so the visible part is a warm rim under + beside the
  // chest and nothing below its own cell. Same constants for every chest, same lid clock; desktop unchanged.
  PHONE: Object.freeze({ CX: 0.5, CY: 0.88, RX: 0.68, RY: 0.14 }) });
// the chest BODY catches its own gold: one warm filter, same for every chest, on the same clock as the pool (RM: the calm linear swap)
export const BODY = Object.freeze({ OFF: 'brightness(1) sepia(0) saturate(1)', ON: 'brightness(1.09) sepia(0.14) saturate(1.12)' });
function placePool(c) {
  const p = c._pool; if (!p) return;
  const G = B.isPhone() ? POOL.PHONE : POOL, r = c.getBoundingClientRect(), w = 2 * G.RX * r.width, h = 2 * G.RY * r.height;
  Object.assign(p.style, { left: (r.left + G.CX * r.width - w / 2).toFixed(1) + 'px', top: (r.top + G.CY * r.height - h / 2).toFixed(1) + 'px', width: w.toFixed(1) + 'px', height: h.toFixed(1) + 'px' });
}
function buildPool(c) {
  if (c._pool) return c._pool;
  const host = document.querySelector('.chpools'); if (!host) return null;
  const p = document.createElement('div'); p.className = 'chpool'; host.appendChild(p); c._pool = p; placePool(c);
  return p;
}
function dropPool(c, fade) {
  const p = c._pool; if (!p) return;
  c._pool = null;
  if (!fade) { p.remove(); return; }
  const a = p.animate([{ opacity: fade }, { opacity: 0 }], { duration: D.RESET_CHEST, easing: 'linear', fill: 'forwards' }), d = () => p.remove();
  a.finished.then(d, d);
}
addEventListener('resize', () => requestAnimationFrame(() => hitCells.forEach(placePool)));
// the draw-phase durations (normal / turbo): S8.5 wreck 150/90 from the hit-stop, chest in 110/90, breach 240/160, set = the settle
// point 330/220; §2 row 8 lid 180/120, stagger 70/40, coins 180/120 after their lid, coin flight 440/280; S8.42 RM highlight
// in 100/60, swap at 60/40 over 120/80, out 120/60, beat = --miss-beat-ms 300/180
const TIMING_SCHEMA = Object.freeze({
  WRECK: '--hit-wreck-ms', CHEST_AT: '--hit-boat-remove-ms', CHEST_UP: '--chest-breach-ms', CHEST_SET: '--hit-settle-ms',
  LID: '--win-chest-open-ms', LID_STAGGER: '--chest-stagger-ms', COINS_AT: '--coin-delay-ms', COIN_FLIGHT: '--coin-flight-ms',
  HL_IN: '--rm-hl-in-ms', SWAP_AT: '--rm-swap-at-ms', SWAP: '--rm-swap-ms', HL_OUT: '--rm-hl-out-ms', MISS_BEAT: '--miss-beat-ms',
});
let tMemo = null, tKey = null, roundT = null;
function live() {
  const key = document.documentElement.className;
  if (key !== tKey || !tMemo) { tMemo = readTimings(TIMING_SCHEMA); tKey = key; }
  return tMemo;
}
const V = () => roundT || live();
const rmt = V;
/** js/game.js at commit: the round's draw-phase set is frozen until the round ends (turbo is chosen before the run, A9). */
export function freezeTimings(on) { roundT = on ? live() : null; return roundT; }
/** The draw-phase set in force (the round's frozen set during a round): js/game.js anchors the sound cues on the same beats. */
export const timings = () => V();
/** The lid start of every chest the ceremony will open, in its order (the same formula as ceremony()): the sound cues are scheduled
 *  from it as soon as the lid start is known, ahead of the lids themselves. */
export const lidTimes = lidStart => hitCells.map((c, i) => (c._chestEls ? lidStart + i * V().LID_STAGGER : null)).filter(at => at != null);
const MASK_SUB = window.CSS && CSS.supports && CSS.supports('mask-composite', 'subtract');
let hitCells = [];                                           // this round's hits, in landing order (the ceremony order)
const liveFlashes = new Set();

// ---- HIT (S8.5 normal column): flash, hit-stop 60, wreck strip 60-210, chest rises 110-330, then floats ----
export function landHit(c) {
  if (isRM()) { landRM(c, true); return; }
  unwrapSwap(c);                                             // an RM prebuild met a normal-mode landing (flip mid-round)
  c.classList.add('hit');
  const fl = document.createElement('div'); fl.className = 'hitflash'; c.appendChild(fl); liveFlashes.add(fl);
  const fa = fl.animate([{ opacity: 1 }, { opacity: 1 }], { duration: D.FLASH });
  const drop = () => { fl.remove(); liveFlashes.delete(fl); };
  fa.finished.then(drop, drop);
  // hit-stop: the boat freezes in its CURRENT float pose, read once here and carried into the wreck (r15 draw.js:85-99)
  const hf = c._q('.bB .hf'), rf = c._q('.bB .rf');
  let Mh = getComputedStyle(hf).transform, Mr = getComputedStyle(rf).transform;
  c._boat.forEach(a => { if (a.effect && (a.effect.target === hf || a.effect.target === rf)) a.cancel(); else a.pause(); });
  setTimeout(() => B.stopBoat(c), D.WRECK_AT + V().WRECK);
  const W = D.WRECK_AT + V().WRECK, k60 = D.WRECK_AT / W, k93 = (D.WRECK_AT + D.SWAP_FADE) / W;
  if (Mh === 'none') Mh = 'matrix(1, 0, 0, 1, 0, 0)'; if (Mr === 'none') Mr = 'matrix(1, 0, 0, 1, 0, 0)';
  B.run(c, hf, [{ transform: Mh }, { transform: Mh, offset: k60, easing: B.EASE.ease }, { transform: 'matrix(1, 0, 0, 1, 0, 0)' }], { duration: W });
  B.run(c, rf, [{ transform: Mr }, { transform: Mr }], { duration: W });
  B.run(c, c._q('.bB'), [{ opacity: 1 }, { opacity: 1 }], { duration: W });
  [c._q('.hull'), rf].forEach(el => B.run(c, el, [{ opacity: 1 }, { opacity: 1, offset: k60 }, { opacity: 0, offset: k93 }, { opacity: 0 }], { duration: W, easing: 'linear' }));
  B.run(c, c._q('.wreck'), [{ opacity: 0 }, { opacity: 0, offset: k60 }, { opacity: 1, offset: k93 }, { opacity: 1 }], { duration: W, easing: 'linear' });
  B.run(c, c._q('.wreck .strip'), [{ transform: 'translateX(0)', opacity: 1 }, { transform: 'translateX(-100%)', opacity: 1 }], { duration: V().WRECK, delay: D.WRECK_AT, easing: 'steps(5, end)' });
  B.run(c, c._q('.bA'), [{ opacity: 1 }, { opacity: 0 }], { duration: V().WRECK, delay: D.WRECK_AT, easing: 'linear', fill: 'backwards' });
  B.run(c, c._q('.bF'), [{ opacity: 1 }, { opacity: 0 }], { duration: V().WRECK, delay: D.WRECK_AT, easing: 'linear', fill: 'backwards' });
  const ch = showChest(c), up = V().CHEST_SET - V().CHEST_AT;
  B.run(c, ch.B, [{ opacity: 0 }, { opacity: 0 }], { duration: V().CHEST_AT });
  const rise = [{ transform: B.ty(D.CHEST_DEPTH_S), offset: 0, easing: B.EASE.dip }, { transform: B.ty(-4), offset: (V().CHEST_UP - V().CHEST_AT) / up, easing: B.EASE.ease }, { transform: B.ty(0), offset: 1 }];
  B.run(c, ch.B.querySelector('.chd'), rise, { duration: up, delay: V().CHEST_AT, fill: 'backwards' });
  B.run(c, ch.A, [{ opacity: 0 }, { opacity: 0.6 }], { duration: up, delay: V().CHEST_AT, easing: 'linear', fill: 'backwards' });
  B.run(c, ch.G, [{ opacity: 0 }, { opacity: 1 }], { duration: up, delay: V().CHEST_AT, easing: 'linear', fill: 'backwards' });   // S16 O-states: the green glow comes up with the chest, then holds (CSS opacity 1)
  B.run(c, ch.F.querySelector('.chfoam'), [{ opacity: 0 }, { opacity: 1 }], { duration: V().CHEST_SET - V().CHEST_UP, delay: V().CHEST_UP, easing: 'linear', fill: 'backwards' });
  B.run(c, ch.F.querySelector('.sfoam .strip'), [{ transform: 'translateX(0)', opacity: 1 }, { transform: 'translateX(-100%)', opacity: 1 }], { duration: up, delay: V().CHEST_AT, easing: 'steps(6, end)' });
  c._chest = B.startLoop([ch.A, ch.B, ch.F].map(el => ({ el: el.querySelector('.chf'), pose: B.hullPose, key: 'hull' })),
    B.T.BOAT_PERIOD, (c._i * B.T.BOAT_PHASE) / B.T.BOAT_PERIOD, V().CHEST_SET, B.T.BOAT_RAMP, x => 1 - (1 - x) * (1 - x));
  hitCells.push(c);
}
// chest stacks are built hidden for every PICKED tile one frame after commit (outcome-independent: all picks, not the hits)
function showChest(c) {
  const els = c._chestSet || buildChest(c);
  els.forEach(e => e.classList.remove('off'));
  els[1].querySelector('.lid .strip').style.transform = '';
  c._chestEls = els;
  return { A: els[0], B: els[1], F: els[2], G: els[3] };
}
function buildChest(c) {
  const mk = (cls, html) => { const e = document.createElement('div'); e.className = 'can ' + cls; e.innerHTML = `<div class="chd"><div class="chf">${html}</div></div>`; return e; };
  const A = mk('chA', '<div class="fill chshadow"></div>');
  const Bk = mk('chB', '<div class="goldback temp"></div><div class="strip-box lid"><div class="strip"></div></div>' + (isRM() ? '' : '<div class="coins temp"></div>'));
  const F = mk('chF', '<div class="fill chfoam"></div><div class="strip-box sfoam"><div class="strip"></div></div><div class="fill hjewel"></div>');   // S16 O-states: .hjewel = the jewel art hook (styles.css --hit-jewel), empty now
  B.place(A.querySelector('.chshadow'), 'chest_water_shadow.png');
  B.placeStrip(Bk.querySelector('.lid'), 'chest_lid_open_strip.png');
  B.place(F.querySelector('.chfoam'), 'chest_foam.png');
  B.placeStrip(F.querySelector('.sfoam'), 'chest_surface_foam_strip.png');
  if (Bk.querySelector('.coins')) Bk.querySelector('.coins').style.backgroundImage = `url("${TEMP_COINS}")`;
  /* S16 O-states (Tim 2026-10-19, concept #9): a STEADY green glow behind every hit chest (.chG: .hglow = the glow, .hjewel = the empty jewel hook). Element 3 of the chest
   * set, so reset / reduced-motion wrap / unwrap treat it like the other chest layers; it does not bob (no luminance movement). The same layer, colour and size for every hit. */
  const G = document.createElement('div'); G.className = 'can chG'; G.setAttribute('aria-hidden', 'true'); G.innerHTML = '<div class="fill hglow"></div>';
  const spl = c.querySelector('.spl');
  [G, A, Bk, F].forEach(e => { e.classList.add('off'); c.insertBefore(e, spl); });
  c._chestSet = [A, Bk, F, G];
  if (isRM()) { wrapSwap(c); rmLidGroup(c); }
  return c._chestSet;
}
/** Commit: prebuild a hidden chest stack under every picked tile (one frame after the ack; all picks, never the hits). */
export function prebuildChests(pickedCells) { pickedCells.forEach(c => { if (!c._chestSet) buildChest(c); }); }
// under RM the hit swap is a linear group crossfade: boat group (1 - a) + chest group a, plus-lighter (r14)
function wrapSwap(c) {
  if (c._swp) return;
  const mk = cls => { const e = document.createElement('div'); e.className = cls; return e; };
  const w = mk('swp'), gb = mk('grp grpB'), gc = mk('grp grpC'), bA = c._q('.bA');
  c.insertBefore(w, bA); w.appendChild(gb); w.appendChild(gc);
  [bA, c._q('.bB'), c._q('.bF')].forEach(e => gb.appendChild(e));
  c._chestSet.forEach(e => gc.appendChild(e));
  c._swp = { w, gb, gc };
}
function wrapPending() { B.boardCells().forEach(c => { if (c && c._chestSet && !c.classList.contains('hit')) { wrapSwap(c); rmLidGroup(c); } }); }
function unwrapSwap(c) {
  if (!c._swp) return;
  const w = c._swp.w;
  [c._q('.bA'), c._q('.bB'), c._q('.bF')].forEach(e => { if (e) c.insertBefore(e, w); });
  const spl = c.querySelector('.spl'); [...c._swp.gc.children].forEach(e => c.insertBefore(e, spl));
  w.remove(); c._swp = null;
}
function coinsLayer(Bk) { const e = document.createElement('div'); e.className = 'coins temp'; e.style.backgroundImage = `url("${TEMP_COINS}")`; Bk.querySelector('.chf').appendChild(e); return e; }
function rmLidGroup(c) {
  const Bk = c._chestSet && c._chestSet[1]; if (!Bk || Bk.querySelector('.lidg')) return;
  const g = document.createElement('div'); g.className = 'lidg'; const lid = Bk.querySelector('.lid'), lid2 = Bk.querySelector('.lid2') || lidLayer(Bk);
  lid.parentNode.insertBefore(g, lid); g.appendChild(lid); g.appendChild(lid2);
}
function lidLayer(Bk) {
  const box = document.createElement('div'); box.className = 'strip-box lid2'; box.innerHTML = '<div class="strip"></div>';
  Bk.querySelector('.chf').appendChild(box); B.placeStrip(box, 'chest_lid_open_strip.png');
  return box;
}
// ---- drawn raft, not picked (S8.6 + S16 O-vlot2): the raft breaks and sinks, one plank with the numeral stays, grey ring in 0-120
//      (the splash impact is the rig's, called by game.js) ----
export function landDrawn(c) {
  if (isRM()) { landRM(c, false); return; }
  c.classList.add('drawn');                                  // the broken state (raft 0, foam 0, plank 1) is CSS from this frame on
  B.run(c, c._q('.ring'), [{ opacity: 0 }, { opacity: 0.7 }], { duration: D.RING_IN, easing: 'linear' });
  const M = V().MISS_BEAT;                                   // --miss-beat-ms, frozen at commit: 300 normal / 180 turbo
  breakRaft(c, M);
  raftImpact(c, M);
}
// the raft's own break strip (steps(8), as the pick beat) covers the raft art from frame 0 (= the intact raft) while .raft goes to 0 by CSS; the plank
// fades in over the sinking pieces; the raft foam + contact shadow leave in the first FOAM_OUT of the beat
function breakRaft(c, M) {
  const T = VLOT, [p0, p1] = T.PLANK_IN, H = T.HOLD, E = 'cubic-bezier(.2,.7,.3,1)';
  ensurePieces(c).forEach((el, k) => {                       // r2: the five logs part (the old raft dissolve strip is gone: the pieces are the raft's own art)
    const [dx, dy, rot] = T.PIECE[k];
    B.run(c, el, [{ transform: 'none', opacity: 1 },
      { transform: 'none', opacity: 1, offset: H, easing: E },
      { transform: `translate(${dx * 0.8}%, ${dy * 0.5}%) rotate(${rot * 0.7}deg)`, opacity: 1, offset: T.FADE_AT, easing: 'cubic-bezier(.4,0,.9,.6)' },
      { transform: `translate(${dx}%, ${dy}%) rotate(${rot}deg)`, opacity: 0 }], { duration: M });
  });
  B.run(c, c._q('.spl .strip'), B.stripKF(), { duration: M * T.SPLASH_FRAC, easing: 'steps(6, end)' });   // the existing pick splash ring at the contact point
  B.run(c, c._q('.plank'), [{ opacity: 0 }, { opacity: 0, offset: p0 }, { opacity: 1, offset: p1 }, { opacity: 1 }], { duration: M, easing: 'linear' });
  swapPlate(c, M, p0, p1);
  [c._q('.rfoamc'), c._q('.rshd')].forEach(el => B.run(c, el, [{ opacity: 1 }, { opacity: 0 }], { duration: M * T.FOAM_OUT, easing: 'linear' }));
}
// S16 O-states: the raft's cream numeral gives way to the red miss plate (.mplate, in the numeral layer so it dips and bobs with the plank); crossfade on the plank's own
// fade window. The end state is CSS (.cell.drawn: .num visibility hidden, .mplate 1), so nothing holds a fill. Same module consts for every miss.
function swapPlate(c, M, p0, p1) {
  B.run(c, c._q('.mplate'), [{ opacity: 0 }, { opacity: 0, offset: p0 }, { opacity: 1, offset: p1 }, { opacity: 1 }], { duration: M, easing: 'linear' });
  const V = 'visible';                                      // the CSS end state hides .num with visibility (so a later pick beat on a drawn tile cannot flash it); the keyframes keep it up for the crossfade
  B.run(c, c._q('.num'), [{ opacity: 1, visibility: V }, { opacity: 1, visibility: V, offset: p0 }, { opacity: 0, visibility: V, offset: p1 }, { opacity: 0, visibility: V }], { duration: M, easing: 'linear' });
}
// r2: the five log pieces of a tile's raft (built on its first miss, like the chips; hidden at rest by CSS .rpc, animated by breakRaft only). Each is the raft's idle art in
// the raft's own box, cut by a static clip-path along the log gaps with a small jag (adjacent pieces share the same edge, 0.3 % overlap), pivoting about its own foot.
function ensurePieces(c) {
  if (c._vpc) return c._vpc;
  const v = c.dataset.raft, cuts = [-0.05, ...VLOT.CUT[v], 1.05], rfl = c._q('.rafts .rfl'), plank = c._q('.plank'), out = [];
  const edge = (x, k, side) => { const j = (k % 2 ? 1 : -1) * 1.4, X = x * 100; return side === 'L' ? [[X, 0], [X + j, 35], [X - j, 70], [X, 100]] : [[X + 0.3, 100], [X - j + 0.3, 70], [X + j + 0.3, 35], [X + 0.3, 0]]; };
  for (let k = 0; k < 5; k++) {
    const el = document.createElement('div'); el.className = 'fill rpc'; el.setAttribute('aria-hidden', 'true');
    B.place(el, `raft_${v}_idle.png`);
    const pts = edge(cuts[k], k, 'L').concat(edge(cuts[k + 1], k + 1, 'R'));
    el.style.clipPath = `polygon(${pts.map(p => `${p[0].toFixed(2)}% ${p[1]}%`).join(', ')})`;
    el.style.transformOrigin = `${(((cuts[k] + cuts[k + 1]) / 2) * 100).toFixed(2)}% 70%`;
    rfl.insertBefore(el, plank.nextSibling); out.push(el);
  }
  return (c._vpc = out);
}
// the chip layer: its own child of the tile (never the raft's), under the numeral layer; chips are hidden (opacity 0) at rest
function ensureChips(c) {
  if (c._vch) return c._vch;
  const L = document.createElement('div'); L.className = 'can splint'; L.setAttribute('aria-hidden', 'true');
  VLOT.CHIPS.forEach((_, k) => { const i = document.createElement('i'); i.style.left = VLOT.AT[0] + '%'; i.style.top = VLOT.AT[1] + '%'; i.className = 'chip' + (k % 2 ? ' chip2' : ''); L.appendChild(i); });
  c.insertBefore(L, c._q('.nums'));
  return (c._vch = L);
}
function raftImpact(c, M) {
  const T = VLOT, dip = [{ transform: B.ty(0), easing: B.EASE.dip }, { transform: B.ty(T.DIP_S), offset: 0.3, easing: B.EASE.ease }, { transform: B.ty(T.OVER_S), offset: 0.65, easing: B.EASE.ease }, { transform: B.ty(0) }];
  B.run(c, c._q('.rafts'), dip, { duration: M });            // the raft, the sinking pieces and the plank dip together
  B.run(c, c._q('.nums'), dip, { duration: M });             // the numeral rides its raft / plank (twin layer), so the number never separates from it
  const L = ensureChips(c), at = 'translate(-50%, -50%)';
  [...L.children].forEach((el, k) => {
    const [dx, up, dn, rot] = T.CHIPS[k];
    B.run(c, el, [{ transform: `${at} translate(0cqw, 0cqw) rotate(0deg)`, opacity: 1, easing: 'cubic-bezier(.2,.7,.3,1)' },
      { transform: `${at} translate(${dx * 0.7}cqw, ${up}cqw) rotate(${rot * 0.55}deg)`, opacity: 1, offset: 0.45, easing: 'cubic-bezier(.5,0,.9,.6)' },
      { transform: `${at} translate(${dx}cqw, ${dn}cqw) rotate(${rot}deg)`, opacity: 0 }], { duration: M });
  });
}
// the RESET (S8.19): the broken raft comes back. The ring clears (RING_OUT), the raft rises through its return strip (the unpick beat's own, 220 ms),
// the plank stays under it and fades last; .drawn is already off, so every end state is the CSS rest state (no fill, no stuck layer)
function raftBack(c) {
  B.cancelBeat(c);                                           // the landing beats are done (no fill): drop their handles before the return beats are added
  const T = B.T, kf = T.RAFT_FOAM_IN_AT / T.UNPICK_BEAT, n = T.UNPICK_BEAT;
  B.run(c, c._q('.ring'), [{ opacity: 0.7 }, { opacity: 0 }], { duration: T.RING_OUT, easing: 'linear' });
  B.run(c, c._q('.raft'), [{ opacity: 0 }, { opacity: 0 }], { duration: n });
  B.run(c, c._q('.ret .strip'), B.returnKF(), { duration: T.RAFT_RET, delay: T.RAFT_RET_AT });
  B.run(c, c._q('.plank'), [{ opacity: 1 }, { opacity: 1, offset: VLOT.PLANK_OUT }, { opacity: 0 }], { duration: n, easing: 'linear' });
  B.run(c, c._q('.mplate'), [{ opacity: 1 }, { opacity: 1, offset: VLOT.PLANK_OUT }, { opacity: 0 }], { duration: n, easing: 'linear' });   // S16 O-states: the red plate leaves with the plank, the numeral is back with the raft
  B.run(c, c._q('.num'), [{ opacity: 0 }, { opacity: 0, offset: T.NUM_IN_AT / n, easing: 'cubic-bezier(0.16,1,0.3,1)' }, { opacity: 1 }], { duration: n });
  [c._q('.rfoamc'), c._q('.rshd')].forEach(el => B.run(c, el, [{ opacity: 0 }, { opacity: 0, offset: kf }, { opacity: 1 }], { duration: n, easing: 'linear' }));
}
// ---- REDUCED-MOTION landing (S8.42): a calm local highlight + an opacity-only swap to the result ----
function highlight(c) {
  if (!c._hl) { c._hl = document.createElement('div'); c._hl.className = 'rmhl'; c._hl.setAttribute('aria-hidden', 'true'); c.insertBefore(c._hl, c.firstChild); c._hlState = null; }
  return c._hl;
}
function highlight2(c) {
  if (!c._hl2) { c._hl2 = document.createElement('div'); c._hl2.className = 'rmhl rmhl2'; c._hl2.setAttribute('aria-hidden', 'true'); c.insertBefore(c._hl2, c.querySelector('.lbl')); c._hlState = null; }
  return c._hl2;
}
// both glow layers exist on EVERY tile, permanently composited, while RM is on, so a landing never creates or drops a layer (r13).
// S10 M2b (verotty M-1): they are BUILT ahead of any switch (at layout, in idle slices, prepareGlow) and kept in normal motion too
// (opacity 0 and no will-change there: no paint, no layer). Building 80 masked layers inside the switch task, with a layout read per
// tile, blocked the main thread 56-65 ms (1x) / 235 + 342 ms (phone 4x) and moved a due landing. A switch now only flips `live`.
function ensureGlow(c) { highlight(c); highlight2(c); syncGlow(c); }
function glowLayers(on) {
  B.boardCells().forEach(c => {
    if (!c) return;
    if (on) { if (!c._hl || !c._hl2) ensureGlow(c); c._hl.classList.add('live'); c._hl2.classList.add('live'); }
    else [c._hl, c._hl2].forEach(e => { if (e) { e.getAnimations().forEach(a => a.cancel()); e.classList.remove('live'); } });
  });
}
// in small chunks of GLOW_CHUNK tiles, one short task each: an animating board never leaves requestIdleCallback a > 3 ms slot
// (measured idle deadlines <= 2.7 ms at 1x), so waiting for idle time never built them and the switch did it instead
const GLOW_CHUNK = 4;
let glowQ = [], glowTimer = 0;
function prepareGlow() {
  glowQ = B.boardCells().filter(Boolean);
  clearTimeout(glowTimer);
  (function work() { glowQ.splice(0, GLOW_CHUNK).forEach(ensureGlow); glowTimer = glowQ.length ? setTimeout(work, 16) : 0; })();
}
// the masks follow the tile's state and size; the size is the board metric (one per layout), never a per-tile layout read
function syncGlow(c) {
  if (!c._hl || !c._hl2) return;
  const st = B.isPicked(c) ? 'hit' : 'raft', key = st + c.dataset.raft + B.metrics.S.toFixed(2);
  if (c._hlState === key) return;
  c._hlState = key;
  maskGlow(c._hl, c, st === 'hit', true); maskGlow(c._hl2, c, st === 'hit');
}
function maskGlow(el, c, isHit, invert) {
  const h = B.metrics.S, k = h / 320, oy = invert ? 0.4 * h : 0;
  let L = isHit ? [['chest_lid_open_strip.png']] : [['raft_' + c.dataset.raft + '_idle.png']];
  if (isHit && invert) L = [['boat_hull.png'], ['boat_rig.png'], ['chest_lid_open_strip.png']];
  const img = invert ? ['linear-gradient(#000, #000)'] : [], size = invert ? ['100% 100%'] : [], pos = invert ? ['0px 0px'] : [];
  L.forEach(l => { const a = B.art(l[0]), b = a.box;
    img.push(`url("${a.url}")`); size.push(`${(b[2] * k * a.frames).toFixed(2)}px ${(b[3] * k).toFixed(2)}px`); pos.push(`${((b[0] - 40) * k).toFixed(2)}px ${((b[1] - 168) * k - oy).toFixed(2)}px`); });
  const st = el.style;
  st.webkitMaskImage = st.maskImage = img.join(', '); st.webkitMaskSize = st.maskSize = size.join(', ');
  st.webkitMaskPosition = st.maskPosition = pos.join(', '); st.webkitMaskRepeat = st.maskRepeat = 'no-repeat';
  if (!invert) st.clipPath = `inset(0 0 ${((1 - ((isHit ? 444 : 446) - 168) / 320) * 100).toFixed(3)}% 0)`;
  const ops = img.map((_, i) => (invert && i === 0 ? 'x' : 'add'));
  if (MASK_SUB) st.maskComposite = ops.map(o => (o === 'x' ? 'subtract' : 'add')).join(', ');
  else st.webkitMaskComposite = ops.map(o => (o === 'x' ? 'source-out' : 'source-over')).join(', ');
}
function glowKF(R, peak) {
  const z = RMT.HL_FLOOR;
  return [{ opacity: z, easing: 'ease-out' }, { opacity: peak, offset: R.HL_IN / R.MISS_BEAT }, { opacity: peak, offset: (R.MISS_BEAT - R.HL_OUT) / R.MISS_BEAT, easing: 'ease-in-out' }, { opacity: z }];
}
function landRM(c, isHit) {
  const R = rmt(), end = R.SWAP_AT + R.SWAP, k = R.SWAP_AT / end;
  const g1 = highlight(c); syncGlow(c);
  g1.classList.add('live'); highlight2(c).classList.add('live');
  B.run(c, g1, glowKF(R, RMT.HL_PEAK), { duration: R.MISS_BEAT });
  B.run(c, highlight2(c), glowKF(R, RMT.HL2_PEAK), { duration: R.MISS_BEAT });
  if (isHit) {
    c.classList.add('hit');
    showChest(c);
    if (!c._swp) wrapSwap(c);                                // a normal-mode prebuild met an RM landing: wrap it now
    B.run(c, c._swp.gb, [{ opacity: 1 }, { opacity: 1, offset: k }, { opacity: 0 }], { duration: end, easing: 'linear', fill: 'forwards' });
    B.run(c, c._swp.gc, [{ opacity: 0 }, { opacity: 0, offset: k }, { opacity: 1 }], { duration: end, easing: 'linear', fill: 'forwards' });
    hitCells.push(c);
  } else {
    c.classList.add('drawn');                                // S16 O-vlot2: reduced motion = a short linear crossfade raft -> plank (the broken state is CSS), no dip, no chips, no strip
    const fade = (el, kf) => B.run(c, el, kf, { duration: end, easing: 'linear' });
    fade(c._q('.raft'), [{ opacity: 1 }, { opacity: 1, offset: k }, { opacity: 0 }]);
    [c._q('.rfoamc'), c._q('.rshd')].forEach(el => fade(el, [{ opacity: 1 }, { opacity: 1, offset: k }, { opacity: 0 }]));
    fade(c._q('.plank'), [{ opacity: 0 }, { opacity: 0, offset: k }, { opacity: 1 }]);
    fade(c._q('.mplate'), [{ opacity: 0 }, { opacity: 0, offset: k }, { opacity: 1 }]);   // S16 O-states: numeral -> red plate in the same linear crossfade
    fade(c._q('.num'), [{ opacity: 1, visibility: 'visible' }, { opacity: 1, visibility: 'visible', offset: k }, { opacity: 0, visibility: 'visible' }]);
    B.run(c, c._q('.ring'), [{ opacity: 0 }, { opacity: 0, offset: k }, { opacity: RMT.RING }], { duration: end, easing: 'linear' });
  }
}
// ---- the win ceremony: lid i starts at lidStart + i x 70 in landing order (INT-C1 gives lidStart); the lid ladder plays the
// cap frozen at commit; reduced motion crossfades f0 -> the cap's rest frame; coins (TEMPORARY) 180 ms after each lid.
// Resolves at the ceremony end (the same length with or without reduced motion). onLid(cell, planned, order, rm). ----
const frameX = f => `translateX(${(-f / 6 * 100).toFixed(4)}%)`;
export function ceremony(lidStart, cap, onLid) {
  let last = lidStart;
  const fr = (cap && cap.frames) || [0, 1, 2, 3, 4, 5], rest = cap ? cap.rest : 5, rm = isRM();
  hitCells.forEach((c, i) => {
    const els = c._chestEls; if (!els) return;
    const at = lidStart + i * V().LID_STAGGER;
    c._lidPlan = { at, rest, strip: null, pool: null };       // M2b: a switch into RM before `at` re-plans this lid (replanLidsForRM)
    if (rm) rmLid(c, els, rest, at);
    else {
      const kf = fr.map((f, j) => ({ transform: frameX(f), opacity: 1, offset: j / 6, easing: 'steps(1, end)' })).concat([{ transform: frameX(fr[5]), opacity: 1, offset: 1 }]);
      c._lidPlan.strip = pin(B.run(c, els[1].querySelector('.lid .strip'), kf, { duration: V().LID, fill: 'forwards' }), at);   // the lid's clock = the ceremony clock
      c._lidPlan.pool = poolBeat(c, els, at, false);
    }
    let coins = els[1].querySelector('.coins');
    if (!rm && !coins) coins = coinsLayer(els[1]);            // chest prebuilt under reduced motion, ceremony normal
    if (!rm) pin(B.run(c, coins, [{ opacity: 0, transform: 'translateY(0) scale(.9)' }, { opacity: 1, transform: 'translateY(-30%) scale(1)', offset: 0.4545 }, { opacity: 0, transform: 'translateY(-34%) scale(1)' }],
      { duration: V().COIN_FLIGHT, easing: 'linear' }), at + V().COINS_AT);
    last = Math.max(last, at + V().COINS_AT + V().COIN_FLIGHT);
    onLid?.(c, at, i, rm);
  });
  return last;
}
function pin(a, at) { if (a) a.startTime = at; return a; }   // startTime on the document timeline = the performance.now() clock
// S15 R1: the pool + the chest-shadow fade, pinned to the lid start; normal = the lid's duration (ease-out), RM = the calm linear swap
function poolBeat(c, els, at, rm) {
  const p = buildPool(c); c._chestLit = true;
  const dur = rm ? rmt().SWAP : V().LID;
  const shade = pin(B.run(c, els[0], [{ opacity: RMT.SHADOW }, { opacity: 0 }], { duration: dur, easing: 'linear', fill: 'forwards' }), at);
  const pool = pin(B.run(c, p, rm ? [{ opacity: 0 }, { opacity: POOL.RM }] : [{ opacity: 0, easing: POOL.EASE }, { opacity: POOL.PEAK }], { duration: dur, easing: 'linear', fill: 'forwards' }), at);
  const body = pin(B.run(c, els[1], [{ filter: BODY.OFF }, { filter: BODY.ON }], { duration: dur, easing: rm ? 'linear' : POOL.EASE, fill: 'forwards' }), at);
  return { shade, pool, body };
}
function rmLid(c, els, rest, at) {
  if (c._lidPlan) c._lidPlan.pool = poolBeat(c, els, at, true);
  const lid2 = els[1].querySelector('.lid2') || lidLayer(els[1]), lin = !!els[1].querySelector('.lidg');
  lid2.querySelector('.strip').style.transform = frameX(rest);
  pin(B.run(c, lid2, [{ opacity: 0 }, { opacity: 1 }], { duration: rmt().SWAP, easing: 'linear', fill: 'forwards' }), at);
  pin(B.run(c, els[1].querySelector('.lid'), lin ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 1 }, { opacity: 1, offset: 0.6 }, { opacity: 0 }], { duration: rmt().SWAP, easing: 'linear', fill: 'forwards' }), at);
}
/** The round's hits in landing order (read by game.js for the INT-C1 wait). */
export const roundHits = () => hitCells.slice();

/* INT-C1 (HIT-RULES-D14 S8.48 rev 4.3): the relevant effects the first lid waits for (membership = overlaps a chest or lid area):
 *  · R-E1 the hit beat of every chest tile: every FINITE animation still running inside a chest tile (flash, wreck, rise, foam);
 *  · R-E2 the HIT impact rig lent to a chest tile (its canvas sits inside the tile): its done promise;
 *  · R-E3 the reduced-motion landing beat (highlight glows + group crossfade) on a chest tile: covered by the same scan;
 *  · R-E4 a drawn-not-picked splash, ONLY while its surface overlaps a chest tile (checked once, at the wait point).
 * Infinite loops (chest float, idle bob) never count; nor does anything outside the chest tiles. Resolves { end, waited }. */
export async function relevantEffectsDone(chestCells, beats, splashes) {
  const waited = [];
  const overlaps = node => {
    const a = node.getBoundingClientRect();
    return a.width > 0 && chestCells.some(cell => { const b = cell.getBoundingClientRect(); return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom; });
  };
  for (let pass = 0; pass < 8; pass++) {
    await Promise.all(beats);
    const live = splashes.filter(entry => !entry.ended && entry.node.isConnected && overlaps(entry.node));
    const running = chestCells.flatMap(cell => cell.getAnimations({ subtree: true }))
      .filter(a => a.playState === 'running' && !a._loop && Number.isFinite(a.effect?.getComputedTiming().endTime));   // the chest float (and its ramp) runs under the lid
    if (!live.length && !running.length) break;
    live.forEach(() => waited.push('R-E4 splash'));
    running.forEach(a => waited.push('R-E1/R-E3 ' + (a.animationName || a.effect?.target?.className || 'animation')));
    await Promise.all([...live.map(entry => entry.done), ...running.map(a => a.finished.catch(() => {}))]);
  }
  return { end: performance.now(), waited };
}
/** Re-arm (normal, pre-S9 rule): every finite board / fx animation done, and the cannon rig idle (rigBusy from cannon.js). */
export function effectsDone(rigBusy) {
  const fin = document.getAnimations().filter(a => {
    const t = a.effect && a.effect.getComputedTiming(), el = a.effect && a.effect.target;
    return a.playState === 'running' && t && Number.isFinite(t.endTime) && el && el.closest && el.closest('#board, #fxLayer');
  });
  return Promise.all(fin.map(a => a.finished.catch(() => {}))).then(() => new Promise(r => { (function poll() { if (!rigBusy()) r(); else requestAnimationFrame(poll); })(); }));
}
/** INT-C2 (+ INT-C2-T finding): on a switch INTO reduced motion every beat already running on the board jumps to its end pose
 *  (a one-way change to the result state, as with reduced motion from load: a wreck strip or a rising chest stepping on
 *  after the switch counted as flashes), and a coin spray that has not started never starts. A lid not started yet is left to
 *  the ceremony, which reads the mode when it starts. */
/** INT-C2 + M2b (second opinion SO-1, confirmed by verotty): a lid that was scheduled in NORMAL motion and has not started when the
 *  switch into reduced motion comes is re-planned to the reduced-motion linear lid crossfade at the SAME start time (never the
 *  6-step strip after the switch); its coin spray, not started either, never starts. Returns [{ cell, at }] for the trace. */
export function replanLidsForRM() {
  const now = document.timeline.currentTime, out = [];
  hitCells.forEach(c => {
    const p = c._lidPlan, els = c._chestEls;
    if (!p || !p.strip || !els || !(p.at > now)) return;
    p.strip.cancel(); p.strip = null;
    if (p.pool) { p.pool.shade?.cancel(); p.pool.pool?.cancel(); p.pool.body?.cancel(); p.pool = null; }   // S15 R1: rmLid re-plans the pool as the calm linear one
    els[1].querySelector('.lid .strip').style.transform = '';
    rmLidGroup(c);
    rmLid(c, els, p.rest, p.at);
    out.push({ cell: c, at: p.at });
  });
  return out;
}
export function settleBeatsForRM() {
  B.boardCells().forEach(c => {
    if (!c) return;
    c._beat.forEach(a => {
      const el = a.effect && a.effect.target;
      if (el && el.classList && el.classList.contains('coins')) { a.cancel(); return; }
      if (a.playState === 'running' && a.currentTime != null && a.currentTime >= 0 && Number.isFinite(a.effect.getComputedTiming().endTime)) a.finish();
    });
  });
}
/** INT-C2: on a switch INTO reduced motion every hit flash still on screen goes at once. */
export function dropFlashes() { liveFlashes.forEach(f => { f.getAnimations().forEach(a => a.cancel()); f.remove(); }); liveFlashes.clear(); }

// ---- RESET (S8.19): chests sink, boats resurface, rings clear; picks persist ----
export function resetBoard() {
  const rm = isRM();
  hitCells.forEach(c => {
    c._lidPlan = null;
    const lit = !!c._chestLit, poolOp = c._pool ? +getComputedStyle(c._pool).opacity || 0 : 0;   // S15 R1: read BEFORE the cancel (re-arm path only)
    c._chestLit = false;
    B.cancelBeat(c);
    dropPool(c, rm ? 0 : poolOp);
    (c._chest || []).forEach(a => a.cancel()); c._chest = [];
    const els = c._chestEls || []; c._chestEls = null;
    c.classList.remove('hit');
    if (els.length && !rm) {
      const sink = els[1].querySelector('.chd').animate([{ transform: B.ty(0) }, { transform: B.ty(D.CHEST_DEPTH_S) }], { duration: D.RESET_CHEST, easing: B.EASE.gravity, fill: 'forwards' });
      els[0].animate([{ opacity: lit ? 0 : 0.6 }, { opacity: 0 }], { duration: D.RESET_CHEST, fill: 'forwards' });   // S15 R1: a lit chest's shadow is already gone (never pops back over the fading pool)
      els[2].animate([{ opacity: 1 }, { opacity: 0 }], { duration: D.RESET_CHEST, fill: 'forwards' });
      if (els[3]) els[3].animate([{ opacity: 1 }, { opacity: 0 }], { duration: D.RESET_CHEST, fill: 'forwards' });   // S16 O-states: the glow sinks with its chest
      const drop = () => els.forEach(e => e.remove());
      sink.finished.then(drop, drop);
    } else els.forEach(e => e.remove());
    c._chestSet = null;
    if (!B.isPicked(c)) { B.restartRaft(c); return; }
    if (!rm) {
      B.run(c, c._q('.bB .bdrop'), [{ transform: B.ty(45) }, { transform: B.ty(0) }], { duration: D.RESET_BOAT, delay: D.RESET_BOAT_AT, easing: B.EASE.dip, fill: 'backwards' });
      B.run(c, c._q('.bB'), [{ opacity: 0 }, { opacity: 1 }], { duration: D.BOAT_FADE_IN, delay: D.RESET_BOAT_AT, easing: 'linear', fill: 'backwards' });
      B.run(c, c._q('.bA'), [{ opacity: 0 }, { opacity: 1 }], { duration: D.RESET_BOAT, delay: D.RESET_BOAT_AT, easing: 'linear', fill: 'backwards' });
      B.run(c, c._q('.bF'), [{ opacity: 0 }, { opacity: 1 }], { duration: D.RESET_FOAM, delay: D.RESET_FOAM_AT, easing: 'linear', fill: 'backwards' });
      B.startBoat(c, D.RESET_BOAT_AT + D.RESET_BOAT - B.T.PICK_BEAT);
    } else B.startBoat(c, 0);
  });
  B.boardCells().forEach(c => {
    if (!c || !c.classList.contains('drawn')) return;
    c.classList.remove('drawn');
    if (rm) B.cancelBeat(c); else raftBack(c);                                    // reduced motion: the CSS rest state at once (the ring has always cleared that way)
  });
  B.boardCells().forEach(c => { if (c && c._chestSet && !hitCells.includes(c)) { c._chestSet.forEach(e => e.remove()); c._chestSet = null; } });
  B.boardCells().forEach(c => { if (c && c._pool) { c._chestLit = false; dropPool(c, 0); } });   // S15 R1: no pool outlives its round
  B.boardCells().forEach(c => { if (c) unwrapSwap(c); });
  hitCells = [];
}
/** DEV probe (lid / legibility gates): a tile's chest at rest, lid closed (frame 0), fully open (the cap's rest) or a frame. */
export function showChestAtRest(c, open, frame) {
  const ch = showChest(c), cap = B.lidCap();
  const f = frame != null ? frame : (open ? (cap ? cap.rest : 5) : 0);
  ch.B.querySelector('.lid .strip').style.transform = f ? frameX(f) : '';
  c.classList.add('hit'); if (!hitCells.includes(c)) hitCells.push(c);
  if (open) { const p = buildPool(c); c._chestLit = true; if (p) p.style.opacity = String(POOL.REST); ch.A.style.opacity = '0'; ch.B.style.filter = BODY.ON; }   // S15 R1: an open chest at rest is lit
}

// M2b: one tile of a switch (board-fx applyIdleRM chunks): its glow layers go live / quiet, and under RM a prebuilt chest not landed
// yet gets the group crossfade wrap
function tileRM(c, rm) {
  if (rm) { if (!c._hl || !c._hl2) ensureGlow(c); c._hl.classList.add('live'); c._hl2.classList.add('live'); if (c._chestSet && !c.classList.contains('hit')) { wrapSwap(c); rmLidGroup(c); } }
  else [c._hl, c._hl2].forEach(e => { if (e) { e.getAnimations().forEach(a => a.cancel()); e.classList.remove('live'); } });
}
B.setDrawHooks({ syncGlow, glowLayers, wrapPending, prepareGlow, tileRM });
