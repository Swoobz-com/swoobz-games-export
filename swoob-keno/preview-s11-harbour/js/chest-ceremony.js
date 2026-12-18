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
  return { A: els[0], B: els[1], F: els[2] };
}
function buildChest(c) {
  const mk = (cls, html) => { const e = document.createElement('div'); e.className = 'can ' + cls; e.innerHTML = `<div class="chd"><div class="chf">${html}</div></div>`; return e; };
  const A = mk('chA', '<div class="fill chshadow"></div>');
  const Bk = mk('chB', '<div class="goldback temp"></div><div class="strip-box lid"><div class="strip"></div></div>' + (isRM() ? '' : '<div class="coins temp"></div>'));
  const F = mk('chF', '<div class="fill chfoam"></div><div class="strip-box sfoam"><div class="strip"></div></div>');
  B.place(A.querySelector('.chshadow'), 'chest_water_shadow.png');
  B.placeStrip(Bk.querySelector('.lid'), 'chest_lid_open_strip.png');
  B.place(F.querySelector('.chfoam'), 'chest_foam.png');
  B.placeStrip(F.querySelector('.sfoam'), 'chest_surface_foam_strip.png');
  if (Bk.querySelector('.coins')) Bk.querySelector('.coins').style.backgroundImage = `url("${TEMP_COINS}")`;
  const spl = c.querySelector('.spl');
  [A, Bk, F].forEach(e => { e.classList.add('off'); c.insertBefore(e, spl); });
  c._chestSet = [A, Bk, F];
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
// ---- drawn raft, not picked (S8.6): grey ring in 0-120, numeral stays (the splash impact is the rig's, called by game.js) ----
export function landDrawn(c) {
  if (isRM()) { landRM(c, false); return; }
  c.classList.add('drawn');
  B.run(c, c._q('.ring'), [{ opacity: 0 }, { opacity: 0.7 }], { duration: D.RING_IN, easing: 'linear' });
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
    c.classList.add('drawn');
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
    c._lidPlan = { at, rest, strip: null };                   // M2b: a switch into RM before `at` re-plans this lid (replanLidsForRM)
    if (rm) rmLid(c, els, rest, at);
    else {
      const kf = fr.map((f, j) => ({ transform: frameX(f), opacity: 1, offset: j / 6, easing: 'steps(1, end)' })).concat([{ transform: frameX(fr[5]), opacity: 1, offset: 1 }]);
      c._lidPlan.strip = pin(B.run(c, els[1].querySelector('.lid .strip'), kf, { duration: V().LID, fill: 'forwards' }), at);   // the lid's clock = the ceremony clock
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
function rmLid(c, els, rest, at) {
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
    B.cancelBeat(c);
    (c._chest || []).forEach(a => a.cancel()); c._chest = [];
    const els = c._chestEls || []; c._chestEls = null;
    c.classList.remove('hit');
    if (els.length && !rm) {
      const sink = els[1].querySelector('.chd').animate([{ transform: B.ty(0) }, { transform: B.ty(D.CHEST_DEPTH_S) }], { duration: D.RESET_CHEST, easing: B.EASE.gravity, fill: 'forwards' });
      els[0].animate([{ opacity: 0.6 }, { opacity: 0 }], { duration: D.RESET_CHEST, fill: 'forwards' });
      els[2].animate([{ opacity: 1 }, { opacity: 0 }], { duration: D.RESET_CHEST, fill: 'forwards' });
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
    if (!rm) B.run(c, c._q('.ring'), [{ opacity: 0.7 }, { opacity: 0 }], { duration: B.T.RING_OUT, easing: 'linear' });
  });
  B.boardCells().forEach(c => { if (c && c._chestSet && !hitCells.includes(c)) { c._chestSet.forEach(e => e.remove()); c._chestSet = null; } });
  B.boardCells().forEach(c => { if (c) unwrapSwap(c); });
  hitCells = [];
}
/** DEV probe (lid / legibility gates): a tile's chest at rest, lid closed (frame 0), fully open (the cap's rest) or a frame. */
export function showChestAtRest(c, open, frame) {
  const ch = showChest(c), cap = B.lidCap();
  const f = frame != null ? frame : (open ? (cap ? cap.rest : 5) : 0);
  ch.B.querySelector('.lid .strip').style.transform = f ? frameX(f) : '';
  c.classList.add('hit'); if (!hitCells.includes(c)) hitCells.push(c);
}

// M2b: one tile of a switch (board-fx applyIdleRM chunks): its glow layers go live / quiet, and under RM a prebuilt chest not landed
// yet gets the group crossfade wrap
function tileRM(c, rm) {
  if (rm) { if (!c._hl || !c._hl2) ensureGlow(c); c._hl.classList.add('live'); c._hl2.classList.add('live'); if (c._chestSet && !c.classList.contains('hit')) { wrapSwap(c); rmLidGroup(c); } }
  else [c._hl, c._hl2].forEach(e => { if (e) { e.getAnimations().forEach(a => a.cancel()); e.classList.remove('live'); } });
}
B.setDrawHooks({ syncGlow, glowLayers, wrapPending, prepareGlow, tileRM });
