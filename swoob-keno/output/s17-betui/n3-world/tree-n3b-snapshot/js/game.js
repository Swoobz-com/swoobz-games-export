/* SWOOB KENO — the DOM layer. Reads the round machine, never computes money.
 * The shot clock is sovereign: the round record (data) and the presentation queue (a frozen copy) are separate; shot k
 * starts at max(start of shot k-1 + step, receipt of result k), step frozen at commit, and all hit/miss consequences run
 * beside it. The ceremony is anchored on the ACTUAL last landing (INT-C1, HIT-RULES-D14 S8.48). All presentation
 * timings come from CSS custom properties. */

import * as M from './math.js';
import { createRound, WAGER_LADDER } from './round.js';
/* S10 M3 (D): sound = js/keno-audio.js (audio-concept-s9/MODULE.md §4), a classic script loaded before this module
 * (window.KenoAudio). If it is missing the game stays silent and never throws: every call is a no-op. framework/audio.js
 * stays byte-identical (money list) and is no longer imported. */
const SILENT = new Proxy({}, { get: (_, key) => (key === 'CUE' ? {} : () => false) });
const A = window.KenoAudio || SILENT;
import * as R from '../framework/rank.js';
import { makeStore } from '../framework/store.js';
import * as C from '../framework/cabinet.js';
import { verifyReceipt } from '../framework/fair.js';
import { payDisclosureText } from './pay-disclosure.js';
import { countMoney, EASE, tween } from '../framework/motion.js';
import { readTimings } from '../framework/timing.js';
import { beginGunRound, endGunRound, fireCannon, fireLeadMs, playImpact, rigBusy } from './cannon.js';
import { startCannonRig } from './cannon-rig.js';
import * as BF from './board-fx.js';
import * as CH from './chest-ceremony.js';
import { startAmbient, ambientState } from './ambient.js';
import { isRM, isRustig, onRMChange, setRMAtRest, setRustig, syncRM } from './rm.js';

const CADENCE_SCHEMA = Object.freeze({
  firstShotDelay: '--first-shot-delay-ms',
  shotStep: '--shot-step-ms',
  shotFloor: '--shot-floor-ms',
  shellStart: '--shell-start-ms',
  shellFlight: '--shell-flight-ms',
  hitSettle: '--hit-settle-ms',
  missBeat: '--miss-beat-ms',
  settleGap: '--settle-gap-ms',
  statusOut: '--status-out-ms',
  ladderScroll: '--ladder-scroll-ms',
  countUp: '--count-up-ms',
  moneyCount: '--money-count-ms',
  ceremonyHitstop: '--ceremony-hitstop-ms',
  rearm: '--re-arm-ms',
  autoplayGap: '--autoplay-gap-ms',
  roundFloor: '--round-floor-ms',
  rockPeriod: '--rock-period',
});
/* S7r6 (M2): the tokens only change with the root class list (html.turbo), so the parsed set is kept until that class list
 * changes. A read no longer calls getComputedStyle mid-round, which forced a synchronous style recalc inside the hit,
 * status and ladder tasks. Values still come from the CSS custom properties, never from game state (RG-C5). */
let cadenceMemo = null, cadenceKey = null;
const cadence = () => {
  const key = document.documentElement.className;
  if (key !== cadenceKey || !cadenceMemo) { cadenceMemo = readTimings(CADENCE_SCHEMA); cadenceKey = key; }
  return cadenceMemo;
};

export const GAME_NAME = 'SWOOB KENO';
/* S11 T2 (Tim 2026-09-29): the payout-gated 10x+ stage shake is REMOVED (board and controls stay still on every win; the chest, its light
 * and its sound are the same local beat at 2x or 400x). The 10x line is kept only for the pay table's own rung colour (a static
 * property of the pay table row, not of the round). Tim 2026-10-19 (S16 O-risk F1): the status-line colour is REMOVED, rung colour kept:
 * the status line looks identical for every win (setStatus takes no flag, nothing reads the multiplier, the payout or the risk). */
export const WILD_TIER_BPS = 100_000n;

const store = makeStore('swoobkeno');
const $ = id => document.getElementById(id);
// no @property support (proxy: CSS.registerProperty, shipped together): the boat rock falls back to transform (arcade.css)
if (!(window.CSS && 'registerProperty' in CSS)) document.documentElement.classList.add('no-css-property');
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const yieldTask = () => new Promise(resolve => setTimeout(resolve, 0));
const waitUntil = async target => {
  const remaining = target - performance.now();
  if (remaining > 0) await sleep(remaining);
};

/* ---------- persisted (progression + convenience; never money) ---------- */
let points = 0n; try { points = BigInt(store.get('points', '0')); if (points < 0n) points = 0n; } catch { points = 0n; }
const FRESH_STATS = () => ({ rounds: 0, bestHits: null, bestMultBps: null, tally: {} });
let stats = FRESH_STATS();
try {
  const st = store.get('stats', null);
  if (st && Number.isInteger(st.rounds) && st.rounds >= 0 && st.tally && typeof st.tally === 'object' && !Array.isArray(st.tally)
      && Object.entries(st.tally).every(([k, v]) => /^\d+$/.test(k) && Number(k) < M.BOARD_SIZE && Number.isInteger(v) && v >= 0)
      && (st.bestMultBps === null || (typeof st.bestMultBps === 'string' && /^\d{1,9}$/.test(st.bestMultBps)))
      && (st.bestHits === null || (Number.isInteger(st.bestHits.hits) && Number.isInteger(st.bestHits.picks) && st.bestHits.picks >= M.MIN_PICKS && st.bestHits.picks <= M.MAX_PICKS && st.bestHits.hits >= 0 && st.bestHits.hits <= st.bestHits.picks))) stats = st;
} catch { stats = FRESH_STATS(); }
let lucky = store.get('lucky', null);
try { if (lucky) M.assertPickSet(lucky); } catch { lucky = null; }
let muted = store.get('muted', false);
let layoutDrawerOpen = store.get('layoutDrawerOpen', false) === true;
const ref = new URLSearchParams(location.search).get('ref'); if (ref) store.set('ref', ref);

/* ---------- round machine ---------- */
let storedWager = WAGER_LADDER[3];
try { const wager = BigInt(store.get('wager', WAGER_LADDER[3].toString())); if (WAGER_LADDER.includes(wager)) storedWager = wager; } catch { /* keep default */ }
/* S16 O-risk: the risk (pay table) is persisted like the bet; anything that is not one of M.RISKS falls back to the default (classic) */
const storedRiskRaw = store.get('risk', M.DEFAULT_RISK);
const storedRisk = M.RISKS.includes(storedRiskRaw) ? storedRiskRaw : M.DEFAULT_RISK;
const DEV = location.protocol === 'file:' || ['localhost', '127.0.0.1'].includes(location.hostname);
const forceParam = DEV ? new URLSearchParams(location.search).get('forceDraw') : null;
const forceDraw = forceParam ? forceParam.split(',').map(value => Number(value) - 1) : null;
/* DEV-only gate inputs, gated exactly like forceDraw (never read on a published host):
 *  · serverSeeds / clientSeed: round.js's own test injection, so a gate can replay a round whose record, settlement and
 *    receipt are byte-equal between runs (V52; the receipt verifies, unlike forceDraw);
 *  · probeLate=k:ms: the receipt stall of the preview (draw.js:394, V50): results k.. are received ms after the commit;
 *  · anchorProbe=scheduled: INT-C1-T's must-fail control only; the ceremony anchor falls back to the SCHEDULED landing. */
const devParams = DEV ? new URLSearchParams(location.search) : null;
const serverSeeds = devParams?.get('serverSeeds') ? devParams.get('serverSeeds').split(',') : undefined;
const clientSeedParam = devParams?.get('clientSeed') || undefined;
const probeLate = (() => {
  const match = /^(\d+):(\d+)$/.exec(devParams?.get('probeLate') || '');
  return match ? Object.freeze({ index: Number(match[1]), ms: Number(match[2]) }) : null;
})();
const anchorProbe = devParams?.get('anchorProbe') === 'scheduled' ? 'scheduled' : 'actual';
const round = createRound({ wager: storedWager, risk: storedRisk, forceDraw, serverSeeds, clientSeed: clientSeedParam });
/** The pay row the screen shows: the round's risk (locked from commit to next(), so during a round this IS the outcome's table). */
const payRow = picks => M.payRow(picks, round.get().risk);
const MONEY = { countHits: M.countHits, multiplierBps: M.multiplierBps, settlePayout: M.settlePayout };
let busy = false;
let holdResult = false;

const autoplay = {
  active: false,
  stopRequested: false,
  stopReason: '',
  planned: 0,
  played: 0,
  startBalance: 0n,
  wagered: 0n,
  returned: 0n,
  gapResolver: null,
};

/* ---------- DOM ---------- */
const board = $('board'), ladder = $('ladder'), ladderHint = $('ladderHint'), status = $('status'), roundNo = $('roundNo');
const balV = $('balance'), betV = $('bet'), winV = $('win'), plate = $('plate'), toastN = $('toast');
const btnPlay = $('play'), btnQuick = $('quick'), btnClear = $('clear'), btnDec = $('dec'), btnInc = $('inc'), btnLucky = $('lucky');
const btnTurbo = $('turbo'), btnAuto = $('auto'), autoConfig = $('autoConfig'), autoRounds = $('autoRounds'), autoLoss = $('autoLoss'), autoStopWin = $('autoStopWin'), autoStopBalance = $('autoStopBalance');
const autoState = $('autoState');
const btnRustig = $('rustig');
let statusToken = 0;
/* S7r6 (M2): render() runs on every round-machine change, including round.settle() on the first ceremony frame. Writing
 * an unchanged innerHTML / textContent / disabled still replaces nodes or re-sets attributes, which put #play, #auto
 * and the .run-controls :has() rule into that frame's style + layout. Only real changes are written now. */
const setText = (node, text) => { if (node.textContent !== text) node.textContent = text; };
const setDisabled = (node, value) => { if (node.disabled !== value) node.disabled = value; };
const setPlayLabel = html => { if (btnPlay.innerHTML !== html) btnPlay.innerHTML = html; };
function setStatus(text) {
  const token = ++statusToken;
  status.classList.remove('status-in');
  status.classList.add('status-out');
  setTimeout(() => {
    if (token !== statusToken) return;
    status.textContent = text;
    status.classList.remove('status-out');
    status.classList.add('status-in');
  }, cadence().statusOut);
}
function trace(type, detail = {}) {
  if (!DEV) return;
  dispatchEvent(new CustomEvent('swoob:presentation-trace', { detail: { type, at: performance.now(), ...detail } }));
}
/* S16 H-v2 (UI only): the ui-v2 layer listens to these presentation events, in every environment (trace() above is DEV-only). They carry
 * no outcome before it is on screen: 'landing' fires from the game's own landing handler, 'settle' after round.settle(). Never read by the game. */
function ui(type, detail = {}) { dispatchEvent(new CustomEvent('swoob:ui', { detail: { type, ...detail } })); }
/* Rung geometry is read once when the ladder is (re)built in the pick phase; during a draw the ladder
 * only toggles classes and scrolls from the cache, so a hit never forces a page layout (M2). */
let ladderGeometry = null;
function measureLadder() {
  ladderScroll = ladder.scrollLeft;
  ladderGeometry = { width: ladder.clientWidth, max: ladder.scrollWidth - ladder.clientWidth, rungs: [...ladder.children].map(node => ({ left: node.offsetLeft, width: node.offsetWidth })) };
}
/* A resize invalidates the cache and re-measures in its own frame, never inside a hit: during a draw a stale or missing
 * cache means the rung toggles without the scroll instead of forcing a layout read in the hit path. */
let ladderMeasureFrame = 0;
let ladderScroll = 0; // cached scrollLeft; reading it after a hit's class changes would force layout
addEventListener('resize', () => {
  ladderGeometry = null;
  cancelAnimationFrame(ladderMeasureFrame);
  ladderMeasureFrame = requestAnimationFrame(() => { ladderMeasureFrame = 0; if (ladder.children.length) measureLadder(); });
});
ladder.addEventListener('scroll', () => { ladderScroll = ladder.scrollLeft; }, { passive: true });
function scrollLadderTo(index) {
  const drawing = document.documentElement.dataset.roundState === 'drawing';
  if (!ladderGeometry || !ladderGeometry.rungs[index]) { if (drawing) return; measureLadder(); }
  const rung = ladderGeometry.rungs[index];
  if (!rung) return;
  const from = ladderScroll;
  const to = Math.max(0, Math.min(ladderGeometry.max, rung.left - ladderGeometry.width / 2 + rung.width / 2));
  if (Math.abs(to - from) < 1) return;
  tween(cadence().ladderScroll, eased => { ladder.scrollLeft = ladderScroll = from + (to - from) * eased; }, EASE.outCubic);
}
/* A4: n / N and running net are visible for the whole run; A10: turbo states it is presentation only.
 * The STOP button shows the SAME n / N as the pill: both are written here, in the same call (S7r3). */
const stopLabel = () => `STOP<small>${autoplay.played}/${autoplay.planned}</small>`;
function updateAutoState() {
  const turbo = document.documentElement.classList.contains('turbo');
  if (autoplay.active) {
    const net = autoplay.returned - autoplay.wagered;
    setText(autoState, `${autoplay.played}/${autoplay.planned} · net ${net > 0n ? '+' : ''}${C.fmtMoney(net)}`);
    setPlayLabel(stopLabel());
  } else setText(autoState, turbo ? 'turbo · presentation only' : '');
  const kind = autoplay.active ? 'run' : 'turbo';
  if (autoState.dataset.kind !== kind) autoState.dataset.kind = kind;
  if (autoState.hidden !== (autoState.textContent === '')) autoState.hidden = autoState.textContent === '';
}
/* A9: turbo and autoplay are off on every load and only the player's own tap changes them. */
function setTurbo(on) {
  document.documentElement.classList.toggle('turbo', on);
  btnTurbo.setAttribute('aria-pressed', String(on));
  updateAutoState();
}
function setAutoConfig(open) {
  autoConfig.hidden = !open;
  btnAuto.setAttribute('aria-expanded', String(open));
}
setTurbo(false);
setAutoConfig(false);

/* The board (S10 M2): the approved preview's art + idle life (js/board-fx.js) and landing / chest / ceremony beats
 * (js/chest-ceremony.js). The round machine owns the picks; the board animates the difference (syncPicks in render). A tap
 * acts on pointerdown (the ack frame), a keyboard press on click. A tap on a held result first resets the board (S8.19 / I5). */
let boardHeld = false;              // the last round's result (chests, rings) is still on the board
function onTileToggle(i) {
  A.unlock();
  beginGesture();
  const wasHeld = holdResult;
  holdResult = false;
  if (wasHeld) render(round.get());
  const wasPicked = round.get().picks.includes(i);
  if (round.togglePick(i)) A.playPress();   // the tap tick on every tile-changing tap (CUES §2 PRESS; the beats add break / land / sink)
}
const cells = BF.buildBoard(board, M.BOARD_SIZE, { locked: () => busy || autoplay.active, onToggle: onTileToggle });
/* ---- sound (M3, D; RG-C5: zero-parameter cues, amplitude = the module's frozen table, never an outcome) ----
 * One cue set per GESTURE, never per tile (S8.2 RG-C5; CUES §2: CLEAR = 1): a tile tap, QUICK or SAME NUMBERS plays PRESS at the
 * tap; the gesture's first pick beat anchors raft-break + boat-land on its t0; its first unpick beat anchors one boat-sink. */
let gesture = null;
const beginGesture = () => { gesture = { at: performance.now(), pick: false, unpick: false }; };
BF.setDrawHooks({ onBeat: (kind, t0) => {
  if (!gesture || performance.now() - gesture.at > 1000) return;
  if (kind === 'pick' && !gesture.pick) { gesture.pick = true; A.anchor(t0); A.playRaftBreak(); A.anchor(t0); A.playBoatLand(); }
  if (kind === 'unpick' && !gesture.unpick) { gesture.unpick = true; A.anchor(t0); A.playUnpick(); }
} });
/* M3e/M3f: SOUND ON THE DISPLAYED PICTURE (coordinator M3f, verotty M-1).
 * - Frame clock: this device's own animation-frame time (the last frame start + the median of the last FRAME_WINDOW intervals). It
 *   runs ONLY while a round, its ceremony or a queued cue is live (frameClockOn / frameClockOff); at rest there is no frame loop.
 * - A visual event at time t is drawn on the first frame that starts at or after t, and that frame reaches the display at least one
 *   vsync later. A cue therefore targets frameAt(t) + DISPLAY_FRAMES frame intervals. DISPLAY_FRAMES is a module const (device-only,
 *   never outcome-based, RG-C5): 1 is the vsync presentation floor; a real device may need 1-2, and the phone test decides.
 * - Just in time: every chest / sink / lid / win cue is QUEUED and handed to the module only when it is due within the
 *   lookahead (the module's output latency, from AudioContext.outputLatency || baseLatency, + JIT_FRAMES frames), checked on each
 *   frame. A main-thread stall delays that check together with the picture; a cue whose event is already past when the check runs
 *   targets this frame's display (the stalled picture shows now at the earliest), never the old time. The cannon stays on the shot.
 * - S11 (Tim 2026-09-29: a slightly LATE impact sound over one BEFORE the picture; coordinator F2: a TARGETED fix): the landing
 *   contact (HIT, DRAWN), chest-in (CHEST) and wreck (SINK) cues follow the HAND-OVER POLICY below; lid and win cues stay as above.
 * - The output delay itself is the module's clock map (getOutputTimestamp), counted once. */
/* S11 F2: DISPLAY_FRAMES 1 -> 2. Measured presentation delay (Element Timing renderTime / screencast): ~2.5 frames at ~180 Hz (14-15.5 ms)
 * and at 60 Hz (M3e: 43 ms); 1 made just-in-time sounds lead the presented picture by up to 13 ms. 2 is the late side of the evidence
 * (Tim: late over early); the phone test may still set it. ANIM_START_FRAMES: a Web Animation created in the landing frame starts on the
 * NEXT frame (measured start time +5..+11 ms at 5.5 ms frames), so the chest / wreck beats begin one frame after the landing picture. */
const FRAME_WINDOW = 31, FRAME_MAX_MS = 100, DISPLAY_FRAMES = 2, JIT_FRAMES = 2, ANIM_START_FRAMES = 1;
const frameClock = { last: 0, iv: [], on: false, rounds: 0 };
const cueQueue = [];
function frameTick(ts) {
  /* S11 t11b (verotty, inherited from M3g): a missed media-query 'change' event (js/rm.js: emulated flips are sometimes missed) after the
   * last shot start left the whole board's idle loops (206 endless Web Animations) running under reduced motion: nothing re-read the
   * setting until the next round. The self-heal now runs on EVERY frame of the round's frame clock (landings, ceremony, re-arm) and at
   * the re-arm itself; syncRM() only acts on a real change (the tear-down then runs through board-fx applyIdleRM, as for a delivered
   * event). Reading one media query per frame costs nothing measurable. */
  syncRM();
  if (frameClock.last) { const d = ts - frameClock.last; if (d > 0 && d < FRAME_MAX_MS) { frameClock.iv.push(d); if (frameClock.iv.length > FRAME_WINDOW) frameClock.iv.shift(); }
    if (d > Math.max(LONG_GAP_MIN_MS, LONG_GAP_FRAMES * (frameInterval() || 1000 / 60))) noteRisk('frame-gap', ts); }
  frameClock.last = ts;
  if (cueQueue.length) flushCues(ts);
  if (frameClock.rounds > 0 || cueQueue.length) requestAnimationFrame(frameTick); else { frameClock.on = false; frameClock.last = 0; }
}
function startFrameLoop() { if (!frameClock.on) { frameClock.on = true; frameClock.last = 0; requestAnimationFrame(frameTick); } }
/* S11 t12b: the reduced-motion idle poll (js/rm.js) is the frame clock's complement: off while a round holds the clock, on at rest. */
function frameClockOn() { frameClock.rounds++; setRMAtRest(false); readOutLat(); startFrameLoop(); }
function frameClockOff() { frameClock.rounds = Math.max(0, frameClock.rounds - 1); if (!frameClock.rounds) setRMAtRest(true); }
function frameInterval() { const s = frameClock.iv.slice().sort((a, b) => a - b); return s.length ? s[s.length >> 1] : 0; }
function frameAt(t) {
  const F = frameInterval(), last = frameClock.last;
  if (!F || !last || !(t > last)) return t;
  return last + Math.ceil((t - last) / F - 1e-3) * F;
}
const displayAt = t => frameAt(t) + DISPLAY_FRAMES * frameInterval();
let outLatMs = 0;   // read at each round start and whenever still unknown (a Bluetooth switch shows up at the next round)
function readOutLat() { try { const st = A.state ? A.state() : null; outLatMs = 1000 * (st ? (st.outputLatency || st.baseLatency || 0) : 0); } catch { outLatMs = 0; } }
function lookaheadMs() { if (!outLatMs) readOutLat(); return outLatMs + JIT_FRAMES * (frameInterval() || 1000 / 60); }
/* HAND-OVER POLICY (S11 F2; Tim 2026-09-29: late preferred over early; coordinator: a TARGETED fix) for the policy cues HIT, DRAWN
 * (the landing contact), CHEST and SINK:
 *  'committed' (DEFAULT, orchestrator S11 round 3): always the COMMITTED hand-over below.
 *  'adaptive': the M3g just-in-time hand-over below (the module gets the cue its output latency ahead, so it sounds ON the
 *    picture) while the main thread is HEALTHY, and the COMMITTED hand-over
 *    while there is EVIDENCE OF STALL RISK, i.e. within RISK_HOLD_MS after any of: a frame gap longer than max(LONG_GAP_MIN_MS,
 *    LONG_GAP_FRAMES frames); a long animation frame (or, without that API, a long task) longer than LONG_TASK_MS; the page turning
 *    visible again. Stalls cluster (garbage collection, decode, layout, a starved or throttled CPU), so recent evidence predicts the next
 *    one; RISK_HOLD_MS (2 s = six shots at the normal cadence) is how long a stall keeps counting. Decided per cue at its just-in-time
 *    moment; a committed cue never goes back.
 *    KNOWN LIMIT: a FIRST stall after a calm period cannot be predicted. It starts after the cue was given, and that sound leads its
 *    picture by up to the stall (measured in _s11-t3-stall-check.mjs as "first stall after calm").
 * COMMITTED (S11 round 3, verotty M1 + m2) = the cue is given in the first task after the rendering update of the first frame that
 * SHOWS its event (afterCommit: that frame's style, layout, paint and commit are done, so no later stall can hold that picture back):
 *  - the landing contact (HIT / DRAWN): the rig's first VISIBLE impact draw (js/cannon-rig.js `shown`: a region with alpha > 0.01 and
 *    >= 1 px of alpha-weighted area; the attach frame only holds a blank canvas); the procedural splash (no `shown`): the landing frame;
 *    reduced motion (no impact): the first frame the tile highlight `.rmhl` is visible (round 4);
 *  - the chest-in (CHEST): the first frame whose `.chA` computed opacity is > VISIBLE_OPACITY (as the verifier measures it); reduced
 *    motion: the crossfade group `.swp > .grpC`; the reduced-motion landing: the tile highlight `.rmhl` (round 4);
 *  - the wreck (SINK): the first frame whose wreck strip animation has reached frame 3 (a steps() animation shows that frame exactly
 *    when its time is reached).
 * TARGET: the commit time + PRESENT_MS, NOT the frame start + frames and NOT the output latency: measured presentation (Element Timing,
 * S11) 17.8-18.8 ms after the frame start at ~180 Hz (p95 26-33 ms), 43 ms at 60 Hz (S10 M3e); the commit is after the frame start, so
 * PRESENT_MS = 50 covers every measured case. "Never before the picture" therefore HOLDS ONLY while the device presents a committed frame
 * within PRESENT_MS: that is a phone-test item (HIT-RULES-D14 rev 4.5; for game-designer's phone procedure). A longer output latency
 * only adds lag.
 * Every number is a module const; nothing reads wager, payout, hit count, streak or session (RG-C5): the evidence is the browser's own
 * frame timing. DEV only (like forceDraw): ?handover=adaptive|committed picks the variant for a gate. */
const HANDOVER = 'committed';    // 'adaptive' | 'committed' (S11 orchestrator: committed = never early, Tim prefers late over early; adaptive leads 125-181 ms on an unpredicted first stall)
const RISK_HOLD_MS = 2000, LONG_GAP_MIN_MS = 25, LONG_GAP_FRAMES = 2.5, LONG_TASK_MS = 50, WAIT_DROP_MS = 3000;
const PRESENT_MS = 50, VISIBLE_OPACITY = 0.01, VISIBLE_WAIT_MS = 500, VISIBLE_WAIT_FRAMES = 30;   // S11 rounds 3-4: see COMMITTED above
/* S11 round 4 (verotty M1): the fallback for an event that never shows is timed from the cue's OWN first visibility check, never from its
 * pre-computed event time: a stall inside the landing task (before the chest / wreck animations exist) used to let the fallback fire on
 * the first frame after the stall, 66-111 ms before the picture. It fires only after BOTH VISIBLE_WAIT_FRAMES checks (a stall counts as
 * one frame) and VISIBLE_WAIT_MS since the first check. */
const handoverMode = DEV && /^(adaptive|committed)$/.test(devParams?.get('handover') || '') ? devParams.get('handover') : HANDOVER;
const stallRisk = { until: 0, why: '' };   // S16 O-risk F1: was `risk`, which the pay-table risk locals (renderLadder, set-risk) shadowed
function noteRisk(why, at = performance.now()) { if (at + RISK_HOLD_MS > stallRisk.until) { stallRisk.until = at + RISK_HOLD_MS; stallRisk.why = why; } }
const atRisk = () => performance.now() < stallRisk.until;
(() => {
  const watch = type => { try { new PerformanceObserver(list => list.getEntries().forEach(e => { if (e.duration > LONG_TASK_MS) noteRisk(type, e.startTime + e.duration); })).observe({ type, buffered: false }); return true; } catch { return false; } };
  const types = (typeof PerformanceObserver === 'function' && PerformanceObserver.supportedEntryTypes) || [];
  if (!(types.includes('long-animation-frame') && watch('long-animation-frame')) && types.includes('longtask')) watch('longtask');
  document.addEventListener('visibilitychange', () => { if (!document.hidden) noteRisk('visible'); });
})();
/* S11 round 5 (verotty L2): at 4x the after-commit task queued 37-158 ms behind other work. It is now a 'user-blocking' scheduler task
 * where the browser has scheduler.postTask (Chrome, Edge): still a TASK, so it still runs only after the frame's rendering update (never
 * an early path), but ahead of the ordinary queued work. Elsewhere (Safari, Firefox) the MessageChannel task as before. DEV only:
 * ?commitTask=message forces the old path for an A/B. */
const afterCommit = (() => {
  const force = DEV && devParams?.get('commitTask') === 'message';
  if (!force && typeof globalThis.scheduler === 'object' && globalThis.scheduler && typeof globalThis.scheduler.postTask === 'function')
    return f => { globalThis.scheduler.postTask(f, { priority: 'user-blocking' }).catch(() => {}); };
  if (typeof MessageChannel !== 'function') return f => setTimeout(f, 0);
  const ch = new MessageChannel(), q = []; ch.port1.onmessage = () => { const f = q.shift(); if (f) f(); };
  return f => { q.push(f); ch.port2.postMessage(0); };
})();
/* A cue's table offset (the module's frozen CUE, OFF or OFF_RM) is timed from the anchor. So that it lands on its visual event in
 * EVERY mode (normal, turbo, reduced motion), the anchor is that event minus the offset (contact: the landing cues keep their table offset
 * AFTER the picture, as before). The cue goes into the just-in-time queue; `policy` cues follow the hand-over policy above. */
const offOf = (name, contact) => { const c = !contact && A.CUE && A.CUE[name]; return c ? ((isRM() ? c.OFF_RM : c.OFF) ?? 0) : 0; };
let cueRound = 0;   // S11 round 5 (m3): the round a queued cue belongs to (an aborted round drops its not-yet-given policy cues)
function dropRoundCues(r) { for (let i = cueQueue.length - 1; i >= 0; i--) if (cueQueue[i].policy && cueQueue[i].round === r) { trace('cue-dropped-abort', { cue: cueQueue[i].name, k: cueQueue[i].k }); cueQueue.splice(i, 1); } }
function cueAt(name, play, eventAt, { contact = false, policy = false, k = null, drawn = null } = {}) {
  const q = { name, play, eventAt, contact, policy, k, drawn, wait: false, why: '', round: cueRound };
  cueQueue.push(q);
  startFrameLoop();
  return q;
}
/* The module places a cue at its anchor + the cue's table offset and refuses an anchor older than MIX.ANCHOR_PAST_MS (100 ms); a cue
 * with a long offset (JINGLE 180, SINK 150, CHEST 110) is therefore handed over at least (offset - ANCHOR_SLACK_MS) before it sounds,
 * so its anchor is never more than ANCHOR_SLACK_MS old (measured M3f: at 240 Hz the jingle was refused and sounded ~130 ms late). */
const ANCHOR_SLACK_MS = 50;
function flushCues(ts) {
  const la = lookaheadMs(), F = frameInterval();
  for (let i = 0; i < cueQueue.length;) {
    const q = cueQueue[i];
    if (q.wait) {                        // committed: a chest / sink cue goes after the frame that draws it; a contact cue waits for its landing
      if ((!q.contact || q.visWait) && q.eventAt <= ts) {
        if (q.checkFrom == null) { q.checkFrom = ts; q.checks = 0; }
        q.checks++;
        if (!q.drawn || q.drawn() || (q.checks >= VISIBLE_WAIT_FRAMES && ts - q.checkFrom >= VISIBLE_WAIT_MS)) { cueQueue.splice(i, 1); giveCommitted(q, ts); } else i++;
      }
      else if (q.contact && !q.visWait && ts > q.eventAt + WAIT_DROP_MS) cueQueue.splice(i, 1);   // its landing never came (an aborted round): no sound, no endless frame loop
      else i++;
      continue;
    }
    const off = offOf(q.name, q.contact);
    if (q.eventAt - Math.max(la, off - ANCHOR_SLACK_MS) > ts) { i++; continue; }
    if (q.policy && (handoverMode === 'committed' || atRisk())) { q.wait = true; q.why = handoverMode === 'committed' ? 'always' : stallRisk.why; i++; continue; }
    cueQueue.splice(i, 1);
    // a past event (a stall) shows on this frame at the earliest, and never before now (a long frame): the module then never drops it as stale
    const target = Math.max(displayAt(q.eventAt), ts + DISPLAY_FRAMES * F, performance.now());
    // S14 r2: the frame that DRAWS the event on this device's frame grid (frameAt), a past event = this frame (ts): the module's burst key
    A.anchor(target - off, Math.max(frameAt(q.eventAt), ts)); q.play();
    if (q.policy) trace('cue-handover', { cue: q.name, k: q.k, mode: 'jit', eventAt: q.eventAt, target, handedAt: performance.now() });
  }
}
/* S11 round 5 (verotty L1): the anchor clamp for a long table offset (SINK 150) kept a 1 ms margin to the module's ANCHOR_PAST_MS and
 * read the clock before the call; at 4x the module's own clock was 1.4 ms later, the anchor was REJECTED and the sound went at the
 * hand-over + its whole offset (SINK +229 ms). Now the clock is read right at the call and the margin is ANCHOR_MARGIN_MS (costs <= 10 ms).
 * (L3, REMOVED by the S11 orchestrator after verotty round 5: the yield compared the next cue's SCHEDULED time, but at 4x
 * landings arrive 80-380 ms late, so it silenced sounds that would never have collided; the module's own spacing rule decides.) */
const ANCHOR_MARGIN_MS = 10;
/* S14 r2 (verotty + second opinion, S14 r1 M1): `frame` = the requestAnimationFrame timestamp of the visible frame that shows the cue's
 * event, captured HERE (inside that frame) and handed to the module with the anchor, so the module's same-frame burst count no longer
 * guesses the frame from document.timeline inside the after-commit task (which may run after the NEXT frame's rendering update).
 * `key` = the frame passed to the module (default: `frame`). S14 r4 (verotty r3 F1, orchestrator decision): the visible frame of a landing
 * contact cue (HIT / DRAWN) is the frame the LANDING was first drawn in (landFrame, js/cannon.js), for every impact of that landing,
 * drawn or stolen (IMPACT_POOL 3 in js/cannon-rig.js: a 4th impact in one frame steals the oldest slot and its `shown` resolves null);
 * the rig's own draw timestamp is never the key (r3 used it for drawn impacts: 2 of 25 stolen ones shared the key, the rest were 4-25
 * ms and more apart, so one landing split into two groups). The commit stays on the impact's first visible draw. null = no landing
 * frame exists (no document timeline): the module falls back, counted. The trace keeps `frameTs` = `frame` exactly as before. */
function giveCommitted(q, frame, key = frame) {
  afterCommit(() => {
    const at = performance.now(), shown = at + PRESENT_MS;   // the commit + the presentation margin (never the output latency)
    // a long table offset (SINK 150) would put the anchor past the module's ANCHOR_PAST_MS: then the anchor is the oldest it accepts (later)
    const past = ((A.MIX && A.MIX.ANCHOR_PAST_MS) || 100) - ANCHOR_MARGIN_MS;
    A.anchor(Math.max(shown - offOf(q.name, q.contact), performance.now() - past), key); q.play();
    trace('cue-handover', { cue: q.name, k: q.k, mode: 'committed', why: q.why, frameTs: frame, shown, handedAt: at });
  });
}
/* The landing handler: the landing is drawn in the frame js/cannon.js returns (reduced motion: null; the highlight is drawn on the next
 * frame). A contact cue not yet given (waiting, or its just-in-time moment never came because the frames stalled) is given COMMITTED on
 * the impact's first visible frame (shownP).
 * Returns the landing picture time the chest and sink cues are timed from (the commit when the landing frame ran more than a frame late). */
/* COMMITTED wreck: the frame shows frame 3 once the strip's own Web Animation (js/chest-ceremony.js, steps(5)) has passed that local time
 * in THIS frame (currentTime, no layout read); a predicted time is not enough (a busy thread starts the animation frames later). No
 * animation (finished, or the reduced-motion path) = drawn. COMMITTED chest: the first frame whose A layer is VISIBLE (computed opacity
 * > VISIBLE_OPACITY; read only while that one cue waits). */
const animPast = (cell, sel, ms) => () => { const el = cell.querySelector(sel); if (!el) return true; const an = el.getAnimations(); return !an.length || an.some(a => a.currentTime != null && a.currentTime >= ms); };
const visibleEl = (cell, sel) => () => { const el = cell.querySelector(sel); if (!el) return true; const cs = getComputedStyle(el); return cs.visibility !== 'hidden' && +cs.opacity > VISIBLE_OPACITY; };
const chestVisible = cell => visibleEl(cell, '.chA');
/* S11 round 4 (verotty M2): reduced motion has no shell, splash or rising chest. Its landing is the tile highlight (.rmhl, a glow that
 * rises from a near-zero floor) and its chest is the crossfade group (.swp > .grpC, opacity 0 -> 1 from SWAP_AT): both are given
 * COMMITTED on their first frame with computed opacity > VISIBLE_OPACITY, never on the frame whose time reaches the event. */
const rmLandVisible = cell => visibleEl(cell, '.rmhl:not(.rmhl2)');
const rmChestVisible = cell => visibleEl(cell, '.swp > .grpC');
function landContact(q, frameTs, shownP, cell = null) {
  const now = performance.now(), F = frameInterval() || 1000 / 60;
  const frame = typeof frameTs === 'number' && frameTs <= now ? frameTs : frameAt(now);
  const i = cueQueue.indexOf(q);
  if (i >= 0) {
    cueQueue.splice(i, 1);
    if (!q.wait) q.why = 'late';
    // the rig's first VISIBLE impact draw (resolved inside that frame's callbacks; null = it never showed: give it now, late)
    // S14 r4: the burst key of EVERY contact cue of a landing is the landing frame (frameTs), drawn or stolen impact alike; the commit
    // (the hand-over after the impact's first visible draw) is unchanged
    if (shownP && typeof shownP.then === 'function') shownP.then(ts => giveCommitted(q, typeof ts === 'number' ? ts : performance.now(), typeof frameTs === 'number' ? frameTs : null));
    else if (typeof frameTs === 'number') giveCommitted(q, frameTs);
    else if (cell) { q.visWait = true; q.wait = true; q.eventAt = now; q.drawn = rmLandVisible(cell); cueQueue.push(q); startFrameLoop(); }   // reduced motion
    else requestAnimationFrame(ts => giveCommitted(q, ts));
  }
  return now - frame > F ? now : frame;
}
A.setReduced(isRM());
// M2b (verotty M-1): the scheduled landing time of every fired shell that has not landed yet; the board's reduced-motion switch runs
// its per-tile chunks only when none of them is due within a few frames (board-fx applyIdleRM)
const inFlight = new Set();
BF.setDrawHooks({ nextLanding: () => { let at = Infinity; inFlight.forEach(t => { if (t.at < at) at = t.at; }); return at; } });
if (DEV) window.__kenoDev = Object.freeze({   // DEV-only read-only inspector for the ported gates (V58 lid table, V54 boards)
  lidTable: BF.lidTable, lidCap: BF.lidCap, layout: BF.layout, heroBox: BF.heroBox, ambient: ambientState, isRM,
  showChest: (i, open, frame) => CH.showChestAtRest(cells[i], open, frame), placeBoat: i => BF.placeBoat(cells[i]),
});
startAmbient();
void BF.ready.then(startCannonRig); // lazy: vendored Spine runtime + rig data; the procedural cannon plays until (or unless) it is ready. M3g: after the board is built (their start-up frames no longer stack)
function bindPressAck(button) {
  const release = () => button.classList.remove('pressed');
  button.addEventListener('pointerdown', event => {
    if (button.disabled) return;
    A.unlock();
    button.classList.add('pressed');
    if (event.pointerId >= 0) button.setPointerCapture?.(event.pointerId);
  });
  button.addEventListener('pointerup', release);
  button.addEventListener('pointercancel', release);
  button.addEventListener('lostpointercapture', release);
}
document.querySelectorAll('button').forEach(bindPressAck);
const drawers = C.makeDrawers($('scrim'));
const layoutDrawer = $('sideDrawer'), layoutDrawerToggle = $('layoutDrawerToggle'), layoutDrawerBody = $('layoutDrawerBody');
function setLayoutDrawer(open, persist = true) {
  layoutDrawerOpen = open;
  layoutDrawer.classList.toggle('open', open);
  layoutDrawerToggle.setAttribute('aria-expanded', String(open));
  layoutDrawerBody.inert = !open;
  layoutDrawerBody.setAttribute('aria-hidden', String(!open));
  if (persist) store.set('layoutDrawerOpen', open);
}
setLayoutDrawer(layoutDrawerOpen, false);
layoutDrawerToggle.addEventListener('click', () => setLayoutDrawer(!layoutDrawerOpen));
A.setMuted(muted); $('mute').textContent = muted ? '🔇' : '🔊';

/* ---------- render ---------- */
function render(state) {
  const picking = state.phase === 'pick';
  if (picking && !holdResult) {
    if (boardHeld) { CH.resetBoard(); boardHeld = false; }   // S8.19: chests sink, boats resurface, rings clear; picks persist
    BF.syncPicks(state.picks);
  }
  cells.forEach(cell => setDisabled(cell, picking ? autoplay.active : true));
  if (!busy) setText(balV, C.fmtMoney(state.balance));
  setText(betV, C.fmtMoney(state.wager));
  setText(roundNo, state.phase === 'pick' ? `NEXT · ROUND #${state.nonce + 1}` : `ROUND #${(state.outcome ? state.outcome.nonce : state.nonce - 1) + 1}`);
  const picks = state.picks.length;
  setDisabled(btnPlay, autoplay.active ? false : !round.canCommit() || busy);
  const lockControls = !picking || busy || autoplay.active;
  setDisabled(btnQuick, lockControls); setDisabled(btnClear, lockControls || picks === 0);
  setDisabled(btnDec, lockControls); setDisabled(btnInc, lockControls); setDisabled(btnLucky, lockControls);
  setDisabled(btnTurbo, autoplay.active || busy); setDisabled(btnRustig, autoplay.active || busy); setDisabled(btnAuto, autoplay.active || busy);
  setDisabled(autoRounds, autoplay.active); setDisabled(autoLoss, autoplay.active); setDisabled(autoStopWin, autoplay.active); setDisabled(autoStopBalance, autoplay.active);
  const plannedRounds = Number(autoRounds.value);
  btnAuto.classList.toggle('armed', !autoplay.active && plannedRounds > 0);
  setText(btnAuto, plannedRounds > 0 && !autoplay.active ? `AUTO ${plannedRounds}` : 'AUTO');
  setPlayLabel(autoplay.active ? stopLabel()
    : picks && plannedRounds > 0 ? `AUTO<small>${plannedRounds} rounds</small>`
    : picks ? `PLAY<small>${picks} pick${picks > 1 ? 's' : ''}</small>` : 'PICK<small>1 to 10</small>');
  setText(btnLucky, 'SAME NUMBERS');
  if (picking && !holdResult && !autoplay.active) {
    setStatus(picks === 0 ? 'pick 1–10 numbers' : picks < M.MAX_PICKS ? `${picks} picked · ${M.MAX_PICKS - picks} left` : `${picks} picked · full`);   // M2b: fits the phone marquee (artotty)
    renderLadder(picks, -1, false);
  }
  renderPaytableRail(picks, state.risk);
  updateAutoState();
  ui('state', { picks: state.picks.slice(), wager: String(state.wager), risk: state.risk, canRisk: picking && !busy && !autoplay.active, low: state.balance < state.wager, phase: state.phase, busy, holdResult,
    canPlay: !btnPlay.disabled, auto: autoplay.active, autoPlayed: autoplay.played, autoPlanned: autoplay.planned, plannedRounds, lucky: lucky ? lucky.length : 0,
    canQuick: !btnQuick.disabled, canClear: !btnClear.disabled, canStep: !btnDec.disabled, canTurbo: !btnTurbo.disabled, canAuto: !btnAuto.disabled });
}
function markLadder(picks, hits, settled) {
  const row = payRow(picks);
  [...ladder.children].forEach((rung, hitCount) => {
    rung.classList.remove('now', 'here', 'won');
    if (hitCount === hits) rung.classList.add(settled ? (row[hitCount] >= 10_000n ? 'won' : 'here') : 'now');
  });
  if (hits >= 0) scrollLadderTo(hits);
}
function renderLadder(picks, hits, settled) {
  const risk = round.get().risk;
  if (picks > 0 && ladder.dataset.picks === String(picks) && ladder.dataset.risk === risk && ladder.children.length === picks + 1) { markLadder(picks, hits, settled); return; }
  const kept = [...ladder.children];
  ladder.replaceChildren();
  ladder.dataset.picks = String(picks); ladder.dataset.risk = risk;
  ladderGeometry = null;
  $('ladderCap').hidden = false;
  if (picks === 0) { ladder.dataset.picks = '0'; ladderHint.replaceChildren(C.el('span', 'chip', 'pick numbers to see the pay ladder')); ladderHint.hidden = false; $('ladderCap').textContent = 'hits → × your bet'; return; }
  ladderHint.hidden = true; $('ladderCap').textContent = picks >= 5 ? 'hits → × your bet · swipe for more' : 'hits → × your bet';
  const row = payRow(picks);
  // M3b (tap frame): the rungs are REUSED (the same classes and text a rebuild gives; only the count changes), so a pick does not
  // rebuild the whole ladder (new nodes, style and layout for all of them) inside the tap
  for (let hitCount = 0; hitCount <= picks; hitCount++) {
    let rung = kept[hitCount];
    if (!rung) { rung = C.el('div', 'rung'); rung.appendChild(C.el('div', 'k', '')); rung.appendChild(C.el('div', 'x', '')); }
    rung.className = 'rung' + (row[hitCount] === 0n ? ' zero' : '') + (row[hitCount] >= WILD_TIER_BPS ? ' tier-wild' : '');
    if (hitCount === hits) rung.classList.add(settled ? (row[hitCount] >= 10_000n ? 'won' : 'here') : 'now');
    setText(rung.children[0], `${hitCount} HIT${hitCount === 1 ? '' : 'S'}`);
    setText(rung.children[1], C.fmtX(row[hitCount]));
    ladder.appendChild(rung);
  }
  /* M3b (tap frame): measured in the next animation frame, where the layout is computed anyway, never synchronously in the tap task
   * (the read forced a layout, 10.6 ms at phone 4x, that the rest of render() then dirtied again). A draw-time scroll with no
   * geometry measures on the spot as before (scrollLadderTo), so no scroll is lost. */
  if (hits >= 0) { measureLadder(); scrollLadderTo(hits); }
  else { cancelAnimationFrame(ladderMeasureFrame); ladderMeasureFrame = requestAnimationFrame(() => { ladderMeasureFrame = 0; if (ladder.children.length) measureLadder(); }); }
}
let railFor = -1, railBuilt = '';   // railBuilt = the risk the rail rows were built for (S16 O-risk: rebuilt only when the risk changes)
/* M3b (tap frame): the rail is the same DOM as before, built ONCE; a pick-count change only moves the 'now' class (it rebuilt all
 * rows of every .paytable on each tap, a style + layout of the whole drawer inside the tap task) */
function renderPaytableRail(picks, risk) {
  if (picks === railFor && risk === railBuilt) return; railFor = picks;
  const nodes = document.querySelectorAll('.paytable');
  if (railBuilt !== risk) {
    railBuilt = risk;
    const payNote = document.getElementById('payNote');   // S16 O-risk F1: the help footnote's RTP range + biggest pay, derived from this risk's table
    if (payNote) payNote.textContent = payDisclosureText(M, risk, risk[0].toUpperCase() + risk.slice(1));
    for (const node of nodes) {
      node.innerHTML = '';
      for (let pickCount = M.MIN_PICKS; pickCount <= M.MAX_PICKS; pickCount++) {
        const row = C.el('div', 'row'); row.dataset.picks = String(pickCount); row.appendChild(C.el('span', 'n', `pick ${pickCount}`));
        const values = C.el('div', 'cells');
        M.payRow(pickCount, risk).forEach((bps, hits) => { if (hits > 0 || bps > 0n) values.appendChild(C.el('span', 'c' + (bps === 0n ? ' z' : ''), `${hits} hit${hits === 1 ? '' : 's'} → ${C.fmtX(bps)}`)); });
        row.appendChild(values); node.appendChild(row);
      }
    }
  }
  for (const node of nodes) for (const row of node.children) row.classList.toggle('now', row.dataset.picks === String(picks));
}
function renderMeta() {
  C.renderRankChip($('rankchip'), points);
  C.renderShowcase($('rungs'), points);
  const state = round.get();
  C.renderHistory($('history'), state.history, outcome => openReceipt(outcome));
  C.renderHistory($('historyRail'), state.history, outcome => openReceipt(outcome));
  C.renderShowcase($('rungsRail'), points);
  C.renderStats($('stats'), { ...stats, fav: favourite() });
  btnLucky.hidden = !lucky;
}
function favourite() {
  let best = null, bestN = 0;
  for (const [key, value] of Object.entries(stats.tally)) if (value > bestN) { bestN = value; best = Number(key); }
  return best;
}
function placePlate() { if (matchMedia('(max-width: 640px)').matches) plate.style.left = (document.querySelector('.marquee .title').offsetWidth + 12) + 'px'; else plate.style.left = ''; }
addEventListener('resize', placePlate); document.fonts?.ready.then(placePlate);
await BF.ready;   // M3g: the board is built in slices (board-fx boot); the round UI starts once it is complete
placePlate();
round.subscribe(render);
await round.ready();
renderMeta();
document.documentElement.dataset.roundState = 'idle';

/* ---------- controls ---------- */
btnQuick.addEventListener('click', () => { A.unlock(); holdResult = false; beginGesture(); const count = round.get().picks.length || 5; round.quickPick(count); A.playPress(); });
btnLucky.addEventListener('click', () => { holdResult = false; });
btnClear.addEventListener('click', () => { A.unlock(); holdResult = false; beginGesture(); round.clearPicks(); });   // one boat-sink cue from the first unpick beat (CLEAR = 1)
btnLucky.addEventListener('click', () => { A.unlock(); beginGesture(); if (lucky && round.setPicks(lucky)) A.playPress(); });
/* S16 O-risk: the risk selector (ui-v2) asks with 'swoob:set-risk' {risk}. Same lock as the bet: only while picking, never while a round or
 * autoplay runs; round.setRisk() refuses outside 'pick' on its own as well. Presentation only reads the TABLE (chips, ladder, status); no
 * animation, cue or timing reads the risk (RG-C5). Silent, like the bet step. */
addEventListener('swoob:set-risk', event => {
  const risk = event.detail?.risk;
  if (!M.RISKS.includes(risk) || busy || autoplay.active || round.get().phase !== 'pick') return;
  if (risk === round.get().risk) return;
  if (holdResult) holdResult = false;   // the last result belonged to the old table: back to the card, like Random / Clear
  if (round.setRisk(risk)) store.set('risk', risk);
});
function stepWager(direction) {
  const state = round.get(); let index = WAGER_LADDER.findIndex(wager => wager === state.wager); if (index < 0) index = 3;
  const nextIndex = Math.max(0, Math.min(WAGER_LADDER.length - 1, index + direction));
  if (nextIndex === index) { C.toast(toastN, direction < 0 ? 'MINIMUM BET' : 'MAXIMUM BET'); return; }
  if (round.setWager(WAGER_LADDER[nextIndex])) { store.set('wager', WAGER_LADDER[nextIndex].toString()); C.bump(betV); }   // wager ± is silent (orchestrator ruling S10: no S9 cue)
}
btnDec.addEventListener('click', () => { A.unlock(); stepWager(-1); });
btnInc.addEventListener('click', () => { A.unlock(); stepWager(1); });
btnTurbo.addEventListener('click', () => {
  if (autoplay.active || busy) return;
  const on = !document.documentElement.classList.contains('turbo');
  setTurbo(on);
  setStatus(on ? 'turbo on · presentation only · odds unchanged' : 'turbo off');
});
btnAuto.addEventListener('click', () => { if (!autoplay.active) setAutoConfig(autoConfig.hidden); });
autoRounds.addEventListener('change', () => render(round.get()));
autoLoss.addEventListener('change', () => render(round.get()));
/* CALM (RUSTIG, S8.42): the player's reduced-motion setting, persisted like mute (convenience, never money). Switching it first
 * clears a held result under the mode it was drawn in (as the preview's RUSTIG); it is disabled while a round runs, so a
 * mid-round switch can only come from the OS setting. Every switch, OS or CALM, reaches every module through js/rm.js; a
 * switch INTO reduced motion also stops every running flash (INT-C2: rig muzzles + impacts in cannon-rig.js, hit flashes here). */
onRMChange((rm, into) => {
  BF.applyIdleRM(rm);
  if (into) {                                    // one-way to the end state, as reduced motion from load
    CH.dropFlashes(); CH.settleBeatsForRM(); snapLiveCounts();
    CH.replanLidsForRM().forEach(({ cell, at }) => trace('lid', { cellIndex: Number(cell.dataset.index), at, planned: at, reduced: true, replanned: true }));
  }
  A.setReduced(rm);   // the RUSTIG sound rule follows the one RM source (tick on pick, boom, impact + chest, hinge + one jingle)
  trace('rm-change', { rm, into, rustig: isRustig() });
});
// the TEMPORARY music A/B test switch (Tim): default A, stored by the module, ?music=a|b wins for one load.
// REMOVE BEFORE ANY PUBLICATION (M4 strip list, docs/INBOUW-OVERZICHT-S10.md §3): this block + #musicAB in index.html.
const btnMusic = $('musicAB');
const musicB = () => String(A.getMusic()).toLowerCase() === 'b';   // the module reports 'A' / 'B'
const showMusic = () => { const m = musicB() ? 'B' : 'A'; btnMusic.textContent = 'MUSIC ' + m; btnMusic.setAttribute('aria-label', `test switch: background music ${m} (tap for ${m === 'A' ? 'B' : 'A'})`); };
btnMusic.addEventListener('click', () => { A.unlock(); A.setMusic(musicB() ? 'a' : 'b'); showMusic(); });
A.onChange?.(showMusic); showMusic();
setRustig(store.get('rustig', false) === true);
btnRustig.setAttribute('aria-pressed', String(isRustig()));
btnRustig.addEventListener('click', () => {
  if (busy || autoplay.active) return;
  if (holdResult) { holdResult = false; render(round.get()); }
  setRustig(!isRustig()); store.set('rustig', isRustig());
  btnRustig.setAttribute('aria-pressed', String(isRustig()));
});
$('mute').addEventListener('click', () => { muted = !muted; A.setMuted(muted); store.set('muted', muted); $('mute').textContent = muted ? '🔇' : '🔊'; if (!muted) A.unlock(); });   // sound-on is silent (ruling S10)
$('openFair').addEventListener('click', () => { openReceipt(round.get().history[0] ?? null); });
$('openInfo').addEventListener('click', () => drawers.open('dInfo'));
$('rankchip').addEventListener('click', () => drawers.open('dRank'));
$('openHistory').addEventListener('click', () => drawers.open('dHistory'));
$('share').addEventListener('click', () => { const outcome = round.get().history[0]; if (outcome) C.shareOutcome(outcome, GAME_NAME, toastN); });
$('clientSeed').addEventListener('change', event => { if (round.setClientSeed(event.target.value.trim())) C.toast(toastN, 'CLIENT SEED SET'); else event.target.value = round.get().clientSeed; });
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !autoConfig.hidden) { setAutoConfig(false); btnAuto.focus(); return; }
  if (event.key === 'Escape' && layoutDrawerOpen) { setLayoutDrawer(false); layoutDrawerToggle.focus(); return; }
  if (event.target !== document.body && event.target !== document.documentElement) return;
  if (event.key === ' ' || event.key === 'Enter') { event.preventDefault(); if (!btnPlay.disabled) btnPlay.click(); }
  if (event.key === 'q') btnQuick.click(); if (event.key === 'c') btnClear.click();
  if (event.key === '-') stepWager(-1); if (event.key === '+' || event.key === '=') stepWager(1);
});
document.addEventListener('visibilitychange', () => { if (document.hidden && autoplay.active) requestAutoStop('tab hidden'); });

async function openReceipt(outcome) {
  const state = round.get();
  $('clientSeed').value = state.clientSeed; $('clientSeed').disabled = state.phase !== 'pick';
  await C.renderReceipt($('receipt'), outcome, { nextHash: state.serverSeedHashHex, money: MONEY, justPlayed: !!outcome && outcome.nonce === state.nonce - 1 });
  $('share').disabled = !outcome;
  drawers.open('dFair');
}

/* Background progression write (points / stats / rank toast) runs when the page is idle. These two waits schedule
 * bookkeeping, not feedback: no animation, cue or glow reads them, and they never depend on wager, payout, streak or
 * round index (RG-C5). Named here so no duration is an inline literal. */
const PROGRESSION_IDLE_TIMEOUT_MS = 500; // requestIdleCallback deadline: the write lands within 0.5 s even on a busy page
const PROGRESSION_FALLBACK_MS = 32; // no requestIdleCallback (Safari): two frames after the settled paint
function scheduleProgression(settled, beforeRank) {
  const run = () => {
    points += R.pointsForRound(settled.wager, settled.payout);
    stats.rounds++;
    settled.picks.forEach(pick => { stats.tally[pick] = (stats.tally[pick] || 0) + 1; });
    if (!stats.bestHits || settled.hits > stats.bestHits.hits) stats.bestHits = { hits: settled.hits, picks: settled.picks.length };
    if (!stats.bestMultBps || settled.multBps > BigInt(stats.bestMultBps)) stats.bestMultBps = settled.multBps.toString();
    store.set('points', points.toString());
    store.set('stats', stats);
    renderMeta();
    const afterRank = R.computeRank(points);
    if (afterRank > beforeRank) C.toast(toastN, `RANK ${afterRank} · ${R.rankTitle(afterRank).toUpperCase()}`);
  };
  if ('requestIdleCallback' in window) requestIdleCallback(run, { timeout: PROGRESSION_IDLE_TIMEOUT_MS });
  else setTimeout(run, PROGRESSION_FALLBACK_MS);
}

/* A zero-length countMoney takes the node's count token, so any count-up still running on the balance stops writing
 * and the display shows the ledger value in the same frame. */
function snapBalance(balance) { void countMoney(balV, balance, balance, C.fmtMoney, 0); }
/* A count-up the player watches is motion: under reduced motion it jumps (framework/motion.js). One that is already running when
 * the player switches INTO reduced motion snaps to its end value at once (INT-C2-T measured the ticking digits as flashes). */
const liveCounts = new Map();
function trackedCount(node, from, to, fmt, ms) {
  liveCounts.set(node, { to, fmt });
  return countMoney(node, from, to, fmt, ms).finally(() => { if (liveCounts.get(node)?.to === to) liveCounts.delete(node); });
}
function snapLiveCounts() { for (const [node, { to, fmt }] of liveCounts) void countMoney(node, to, to, fmt, 0); liveCounts.clear(); }

async function runRound() {
  if (busy || !round.canCommit()) return null;
  const roundStarted = performance.now(); // pointerdown frame: t = 0 of HIT-RULES §2
  syncRM();   // M3 (m-b): a missed reduced-motion change event is caught here at the latest, before anything is scheduled
  A.unlock(); busy = true; holdResult = false; setAutoConfig(false); render(round.get()); // PLAY disabled on this frame
  frameClockOn();   // M3f: the frame clock runs from here to the end of this round (finally below), never at rest
  const thisRound = ++cueRound;   // S11 round 5 (m3)
  const values = cadence(); // one const set per round: turbo is frozen before commit (§2.2)
  CH.freezeTimings(true);    // M3: the board's draw-phase beats (wreck, chest, lid, coins, RM swap) freeze with it
  const stateBefore = round.get();
  lucky = stateBefore.picks.slice().sort((a, b) => a - b); store.set('lucky', lucky);
  setStatus('cannons ready…');
  ui('round-start');
  winV.textContent = '0.00'; winV.className = 'val zero';
  await yieldTask(); // the pointerdown task carries only the ack; commit + board lock run in the next task (M2)
  let committed = false;
  let settled = null;
  let completedNormally = false;
  let aborted = false;
  const beforeRank = R.computeRank(points);
  try {
    beginGunRound(); // which rig + guns fire is decided once, here, and frozen until the finally below (WIRING v2fix)
    const balanceBefore = stateBefore.balance;
    const outcome = await round.commit();
    committed = true;
    A.commit();   // the draw duck + the once-per-round jingle reset
    const receivedAt = performance.now();
    void trackedCount(balV, balanceBefore, round.get().balance, C.fmtMoney, values.moneyCount);
    const pickSet = new Set(outcome.picks);
    const visualStart = performance.now();
    document.documentElement.dataset.roundState = 'drawing';
    let hits = 0;
    cells.forEach(cell => cell.classList.add('lock'));
    /* RECEIVE (data side, as the preview's draw.js:339-346): the round record holds one frozen entry per result, in the
     * outcome's order; the hit flag comes from the outcome's own pick set, never from the DOM. PRESENT walks a frozen COPY
     * and never writes, reorders, drops or invents an entry. Here all ten results arrive with the commit (the V49 burst);
     * only the DEV-only receipt stall (probeLate, V50) re-times the receipt of results k.. . */
    const record = Object.freeze(outcome.drawn.map((n, k) => Object.freeze({ k, n, hit: pickSet.has(n), at: receivedAt + (probeLate && k >= probeLate.index ? probeLate.ms : 0) })));
    const queue = Object.freeze(record.map(entry => Object.freeze({ ...entry })));
    // step frozen at commit (turbo included), never below --shot-floor-ms: S8.29 / §2.2 floor rule 3 (the preview's
    // max(CADENCE, FLOOR), r15 draw.js:334): at least 150 ms between two visual shot starts
    const step = Math.max(values.shotStep, values.shotFloor);
    const earliestFirst = roundStarted + values.firstShotDelay; // the commit runs inside the first-shot delay
    const origin = Math.max(earliestFirst, queue[0].at); // = start of shot 0; with no stall shot k starts at origin + k × step (§1 T5)
    trace('commit', { nonce: outcome.nonce, picks: outcome.picks.slice(), record: record.map(entry => ({ ...entry })), step, origin, receivedAt, reduced: isRM(), anchor: anchorProbe });
    // S8.41 L3: the lid cap in force is frozen at commit (one cap for every chest of the round, whatever the win); the chest
    // stacks are prebuilt for EVERY pick one frame after the ack (outcome-independent: all picks, never only the hits)
    const lidCap = BF.lidCommit();
    boardHeld = true;
    requestAnimationFrame(() => { if (!aborted) CH.prebuildChests(outcome.picks.map(pick => cells[pick])); });
    const leadMs = fireLeadMs();
    const shots = [];
    const hitImpacts = [];          // INT-C1 R-E2: the HIT impact lent to a chest tile (R-E1 / R-E3 are scanned on the tiles)
    const splashes = [];            // INT-C1 R-E4 candidates: in the set only while their surface overlaps a chest tile
    let prevStart = null;
    // INT-C1: the latest ACTUAL landing over all ten shots (measured in the landing handler), not the last index's
    let lastLandingAt = -Infinity, lastLandingWasHit = false, lastLandingIndex = -1, lastScheduledLanding = -Infinity;
    for (const item of queue) {
      const scheduledAt = Math.max(prevStart === null ? earliestFirst : prevStart + step, item.at); // max(prev + step, receipt): no catch-up
      await waitUntil(scheduledAt - leadMs);
      if (aborted) break;
      prevStart = scheduledAt;
      const { k: drawIndex, n: number, hit: isHit } = item;
      const cell = cells[number];
      const scheduledLanding = scheduledAt + values.shellStart + values.shellFlight;
      syncRM();   // M3b: a missed reduced-motion change is caught at the next shot at the latest (cheap: publish() only acts on a change)
      const firedAt = performance.now();
      trace('shot-start', { drawIndex, cellIndex: number, origin, scheduledAt, driftMs: firedAt + leadMs - scheduledAt, received: item.at, hit: isHit });
      ui('shot', { k: drawIndex });
      A.anchor(displayAt(scheduledAt)); A.playCannon();   // the boom on the fire frame (muzzle flash / Spine shot event); M3f: its displayed frame, still scheduled at the shot
      window.KenoPerf?.shot(scheduledAt);        // TEST tool hook (?perf=1 only; REMOVE BEFORE ANY PUBLICATION, M4 list): the shot spacing
      /* S11: the landing contact cue is QUEUED at the shot (the M3f just-in-time queue, on the landing's first frame, no lateness estimate:
       * its +10 ms table offset is under a frame) and follows the hand-over policy: just in time while healthy, committed on stall risk. */
      const contactCue = cueAt(isHit ? 'HIT' : 'DRAWN', isHit ? A.playBoatHit : A.playDrawnSplash, frameAt(scheduledLanding), { contact: true, policy: true, k: drawIndex });
      const flight = { at: scheduledLanding };
      inFlight.add(flight);
      const shot = (async () => {
        let landFrame = null;
        try { landFrame = await fireCannon(number, cell, scheduledAt); } finally { inFlight.delete(flight); }   // resolves on the landing frame (reduced motion: the same time, no shell)
        if (aborted) return;
        const landingAt = performance.now();
        /* S11: the chest-in (RM: the swap) and the wreck's frame 3 (silent under RM) are timed from the ACTUAL landing picture (landContact),
         * never a prediction, and follow the hand-over policy. */
        const impact = playImpact(cell, isHit ? 'HIT' : 'SPLASH');   // null under reduced motion (S8.42); S11 round 3: before the hand-over (same frame)
        { const t = CH.timings(), L = landContact(contactCue, landFrame, impact && impact.shown, cell) + ANIM_START_FRAMES * (frameInterval() || 1000 / 60);
          if (isHit) { const rm = isRM(), sinkAt = CH.D.WRECK_AT + 3 * t.WRECK / 5;
            cueAt('CHEST', A.playChestSurface, L + (rm ? t.SWAP_AT : t.CHEST_AT), { policy: true, k: drawIndex, drawn: rm ? rmChestVisible(cell) : chestVisible(cell) });
            cueAt('SINK', A.playBoatSink, L + sinkAt, { policy: true, k: drawIndex, drawn: rm ? null : animPast(cell, '.wreck .strip', sinkAt) }); } }
        if (landingAt >= lastLandingAt) { lastLandingAt = landingAt; lastLandingWasHit = isHit; lastLandingIndex = drawIndex; }
        lastScheduledLanding = Math.max(lastScheduledLanding, scheduledLanding);
        trace('landing', { drawIndex, cellIndex: number, hit: isHit, landingAt, scheduledLanding, reduced: isRM() });
        if (isHit) {
          trace('play-hit', { drawIndex, cellIndex: number, deltaFromLanding: performance.now() - landingAt });
          hits++;
          CH.landHit(cell);
          if (impact) hitImpacts.push(impact.done);
          renderLadder(outcome.picks.length, hits, false);
          setStatus(`${hits} hit${hits > 1 ? 's' : ''} · ${C.fmtX(M.multiplierBps(outcome.picks.length, hits, outcome.risk))}`);
        } else {
          CH.landDrawn(cell);
          if (impact) { const entry = { node: impact.node, done: impact.done, ended: false }; impact.done.then(() => { entry.ended = true; }); splashes.push(entry); }
          trace('drawn', { drawIndex, cellIndex: number });
        }
        ui('landing', { k: drawIndex, hit: isHit, hits });
      })();
      shot.catch(() => { aborted = true; }); // stop scheduling further shots at once; runRound's catch recovers
      shots.push(shot);
    }
    await Promise.all(shots);
    const anchorAt = anchorProbe === 'scheduled' ? lastScheduledLanding : lastLandingAt;
    const settlePoint = anchorAt + (lastLandingWasHit ? values.hitSettle : values.missBeat) + values.settleGap;
    // INT-C1 designed landing -> first-lid gap: settle point + settle gap + ceremony stop (330 + 200 + 80 = 610 ms; turbo 420)
    const lidAnchor = anchorAt + values.hitSettle + values.settleGap + values.ceremonyHitstop;
    trace('settle-anchor', { lastLandingAt, lastLandingIndex, lastLandingWasHit, lastScheduledLanding, anchor: anchorProbe, settlePoint, lidAnchor });
    await waitUntil(settlePoint);
    settled = await round.settle();
    trace('settle', { nonce: settled.nonce, settlePoint });
    renderLadder(settled.picks.length, settled.hits, true);
    ui('settle', { picks: settled.picks.length, hits: settled.hits, payout: String(settled.payout), wager: String(settled.wager), key: settled.picks.slice().sort((a, b) => a - b).join(',') });
    const won = settled.payout >= settled.wager && settled.payout > 0n;
    const net = settled.payout - settled.wager;
    winV.className = 'val' + (won ? '' : net === -settled.wager ? ' zero' : ' neutral');
    const hitCells = CH.roundHits();   // landing order = the ceremony order (r15 draw.js)
    let ceremonyEnd = performance.now(), moneyDisplay, lidStart = null;
    if (won && hitCells.length) {
      /* INT-C1 (Tim 2026-09-26): first lid = max(actual last landing + designed gap, end of the relevant effects R-E1…R-E4
       * still running), never the sum. The r15 ceremony has no freeze: the 80 ms ceremony stop is part of the gap. */
      const effects = CH.relevantEffectsDone(hitCells, hitImpacts, splashes);
      const { end: effectsEnd, waited } = await effects;
      lidStart = Math.max(lidAnchor, effectsEnd);
      /* M3 (D): the lid cues are scheduled as soon as the lid start is known (the settle point comes 80 ms before it), so the sound
       * module can start them on time; behind the real win gate only (this branch): the hinge on each lid's first frame change
       * (RM: the crossfade start) and the round's ONE win sound on the first lid's coins (RM: its crossfade start). */
      { const t = CH.timings(), rm0 = isRM();
        CH.lidTimes(lidStart).forEach((at, order) => {
          if (order === 0 || document.documentElement.dataset.look !== 'd') cueAt('HINGE', A.playLidHinge, at + (rm0 ? 0 : t.LID / 6));   // S17 r2 look D: one hinge per round (the lids open on one beat; N summed hinges would be louder for more hits, RG-C5)
          if (order === 0) cueAt('JINGLE', A.playWin, at + (rm0 ? 0 : t.COINS_AT));
        }); }
      await waitUntil(lidStart);   // the same moment as before: max(designed lid start, the relevant effects' end)
      trace('lid-anchor', { lastLandingAt, lidAnchor, effectsEnd, waited, lidStart, gapMs: lidStart - lastLandingAt });
      trace('ceremony-start', { nonce: settled.nonce, won, hitCount: hitCells.length, lidStart, cap: lidCap && lidCap.step });
      ceremonyEnd = CH.ceremony(lidStart, lidCap, (cell, at, order, rm) => trace('lid', { cellIndex: Number(cell.dataset.index), order, at, planned: at, reduced: rm }));
    } else trace('ceremony-start', { nonce: settled.nonce, won, hitCount: hitCells.length, lidStart });
    if (won) {
      const countAt = lidStart ?? performance.now(); // the count and the cue start with the first lid
      moneyDisplay = waitUntil(countAt).then(() => aborted ? undefined : Promise.all([ // a recovered round never counts over the ledger snap
        trackedCount(winV, 0n, net, value => (value > 0n ? '+' : '') + C.fmtMoney(value), values.countUp),
        trackedCount(balV, stateBefore.balance - settled.wager, round.get().balance, C.fmtMoney, values.countUp),
      ]));
    } else {
      winV.textContent = (net > 0n ? '+' : '') + C.fmtMoney(net);
      balV.textContent = C.fmtMoney(round.get().balance);
      moneyDisplay = Promise.resolve();
    }
    void moneyDisplay.then(() => { if (!aborted) ui('count-end'); });
    await Promise.all([waitUntil(ceremonyEnd), moneyDisplay]);
    trace('ceremony-end', { nonce: settled.nonce, end: ceremonyEnd });
    // re-arm (V62, orchestrator ruling r13): normal = when every board / fx effect is done and the rig is idle (pre-S9, no fixed
    // floor); reduced motion = the ceremony end (the settle on a no-win round) + ONE module-const tail, never before an effect
    if (isRM()) await Promise.all([CH.effectsDone(rigBusy), waitUntil(ceremonyEnd + CH.D.RM_REARM_TAIL)]);
    else await CH.effectsDone(rigBusy);
    trace('terminal-beat', { nonce: settled.nonce, won });
    const floorRemaining = values.roundFloor - (performance.now() - roundStarted);
    if (floorRemaining > 0) await sleep(floorRemaining);
    setStatus(won ? `${settled.hits}/${settled.picks.length} · ${C.fmtX(settled.multBps)} · +${C.fmtMoney(net)}`
      : settled.payout > 0n ? `${settled.hits}/${settled.picks.length} · back ${C.fmtMoney(settled.payout)}`   // M2b: the net is in the "this round" well
      : `${settled.hits}/${settled.picks.length} · no pay`);
    holdResult = true;
    await sleep(values.rearm);
    await yieldTask();
    cells.forEach(cell => cell.classList.remove('lock'));
    busy = false;
    round.next();
    syncRM();   // S11 t11b: the last self-heal of the round (a switch missed during the ceremony tears the loops down here)
    trace('rearm', { nonce: settled.nonce });
    ui('rearm');
    A.rearm();
    completedNormally = true;
    document.documentElement.dataset.roundState = 'settled';
    document.documentElement.dataset.roundSettled = String(settled.nonce);
    trace('round-settled', { nonce: settled.nonce, visualMs: performance.now() - visualStart, record: DEV ? JSON.stringify(settled, (key, value) => (typeof value === 'bigint' ? value.toString() : value)) : undefined });
    dispatchEvent(new CustomEvent('swoob:round-settled', { detail: { nonce: settled.nonce } }));
    await new Promise(resolve => requestAnimationFrame(resolve));
    scheduleProgression(settled, beforeRank);
    void (async () => {
      if (won) await C.showPlate(plate, 'win', `+${C.fmtMoney(net)}`, `${settled.hits}/${settled.picks.length} · ${C.fmtX(settled.multBps)} · back ${C.fmtMoney(settled.payout)}`);
    })();
    return settled;
  } catch (error) {
    aborted = true;
    console.error('presentation round failed', error);
    setStatus('round recovered · autoplay stopped');
    if (autoplay.active) requestAutoStop('presentation error');
    // no return here: a `return settled` would fix the value BEFORE the finally below settles the recovered round,
    // and autoplay would drop a real, debited round from played / wagered / returned (RG-C5 A4/A8).
  } finally {
    if (aborted) dropRoundCues(thisRound);   // S11 round 5 (m3): as before the reduced-motion wait, an aborted round's sounds stay silent
    frameClockOff();
    endGunRound();
    CH.freezeTimings(false);
    if (!committed) {
      // commit refused or threw: nothing was debited, but the lock must still clear (M3).
      cells.forEach(cell => cell.classList.remove('lock'));
      busy = false;
      document.documentElement.dataset.roundState = 'idle';
      render(round.get());
      ui('rearm', { recovered: true });
    } else if (!completedNormally) {
      try {
        if (round.get().phase === 'draw') settled = await round.settle();
      } catch (error) { console.error('round recovery settle failed', error); }
      await yieldTask();
      if (round.get().phase === 'settled') round.next();
      cells.forEach(cell => cell.classList.remove('lock'));
      busy = false;
      render(round.get());
      ui('rearm', { recovered: true });
      snapBalance(round.get().balance); // cancels the commit-time count-up so it cannot overwrite the ledger value
      if (settled) {
        const net = settled.payout - settled.wager;
        void countMoney(winV, net, net, value => (value > 0n ? '+' : '') + C.fmtMoney(value), 0); // same snap for THIS ROUND
        winV.className = 'val' + (settled.payout >= settled.wager && settled.payout > 0n ? '' : net === -settled.wager ? ' zero' : ' neutral');
        document.documentElement.dataset.roundState = 'settled';
        document.documentElement.dataset.roundSettled = String(settled.nonce);
        dispatchEvent(new CustomEvent('swoob:round-settled', { detail: { nonce: settled.nonce, recovered: true } }));
      }
    }
  }
  return settled; // reached only by the recovery path; the normal path returned inside try
}

function requestAutoStop(reason) {
  if (!autoplay.active) return;
  autoplay.stopRequested = true;
  autoplay.stopReason = reason;
  autoplay.gapResolver?.();
  setStatus(`stopping · ${reason}`);
}
async function waitAutoGap(ms) {
  if (autoplay.stopRequested) return;
  await new Promise(resolve => {
    const timer = setTimeout(done, ms);
    function done() { clearTimeout(timer); autoplay.gapResolver = null; resolve(); }
    autoplay.gapResolver = done;
  });
}
async function runAutoplay(roundCount) {
  if (autoplay.active || roundCount <= 0 || !round.canCommit()) return;
  const lossMultiplier = Number(autoLoss.value);
  if (!Number.isFinite(lossMultiplier) || lossMultiplier <= 0) { setAutoConfig(true); setStatus('set a loss limit to start autoplay'); return; } // A2
  autoplay.active = true;
  autoplay.stopRequested = false;
  autoplay.stopReason = '';
  autoplay.planned = roundCount;
  autoplay.played = 0;
  autoplay.startBalance = round.get().balance;
  autoplay.wagered = 0n;
  autoplay.returned = 0n;
  render(round.get());
  const lossLimit = round.get().wager * BigInt(lossMultiplier);
  try {
    for (let index = 0; index < roundCount; index++) {
      if (autoplay.stopRequested) break;
      const state = round.get();
      if (document.hidden) { requestAutoStop('tab hidden'); break; }
      if (state.balance < state.wager) { requestAutoStop('balance below bet'); break; }
      if (autoplay.wagered - autoplay.returned >= lossLimit) { requestAutoStop('loss limit reached'); break; }
      const outcome = await runRound();
      if (!outcome) { requestAutoStop('round unavailable'); break; }
      autoplay.played++;
      autoplay.wagered += outcome.wager;
      autoplay.returned += outcome.payout;
      updateAutoState();
      const stopWinMultiple = Number(autoStopWin.value);
      if (stopWinMultiple > 0 && outcome.payout >= outcome.wager * BigInt(stopWinMultiple)) { requestAutoStop('stop on win'); break; }
      if (autoStopBalance.checked && round.get().balance > autoplay.startBalance) { requestAutoStop('balance target reached'); break; }
      if (autoplay.wagered - autoplay.returned >= lossLimit) { requestAutoStop('loss limit reached'); break; }
      if (index + 1 < roundCount) await waitAutoGap(cadence().autoplayGap);
    }
  } catch (error) {
    console.error('autoplay stopped on error', error);
    autoplay.stopReason = 'error';
  } finally {
    const net = autoplay.returned - autoplay.wagered;
    const reason = autoplay.stopReason || (autoplay.played >= autoplay.planned ? 'complete' : 'stopped');
    autoplay.active = false;
    autoplay.stopRequested = false;
    autoplay.gapResolver = null;
    autoRounds.value = '0';
    render(round.get());
    setStatus(`AUTO ${reason.toUpperCase()} · ${autoplay.played} rounds · wagered ${C.fmtMoney(autoplay.wagered)} · returned ${C.fmtMoney(autoplay.returned)} · net ${net > 0n ? '+' : ''}${C.fmtMoney(net)}`);
  }
}

async function primaryAction() {
  if (autoplay.active) { requestAutoStop('player stop'); return; }
  const rounds = Number(autoRounds.value);
  if (rounds > 0) await runAutoplay(rounds);
  else await runRound();
}
let suppressClick = false;
btnPlay.addEventListener('pointerdown', () => {
  if (btnPlay.disabled) return;
  suppressClick = true;
  void primaryAction();
});
btnPlay.addEventListener('click', event => {
  // Only the click that ends the SAME pointer gesture is swallowed (its pointerdown already acted). A keyboard or
  // programmatic click has detail 0 and always acts, even if a pointer round left the flag set because the button
  // went disabled before its click could fire.
  const fromPointer = event.detail > 0;
  const swallow = suppressClick && fromPointer;
  suppressClick = false;
  if (swallow) return;
  void primaryAction();
});

/* ---------- acquisition: a shared verify-link opens straight into the receipt ---------- */
const shared = C.linkToReceipt(location.search);
if (shared) {
  try {
    if (shared.boardSize !== M.BOARD_SIZE || shared.count !== M.DRAW_COUNT) throw new Error('shape');
    M.assertPickSet(shared.picks);
    const hits = M.countHits(shared.picks, shared.drawn);
    const outcome = { ...shared, hits, multBps: M.multiplierBps(shared.picks.length, hits, shared.risk) };   // an unknown risk throws -> 'not a valid receipt'
    await C.renderReceipt($('receipt'), outcome, { money: MONEY }); $('share').disabled = true;
    $('clientSeed').value = round.get().clientSeed;
    drawers.open('dFair');
    const verified = await verifyReceipt(outcome, MONEY);
    C.toast(toastN, verified.ok ? 'SHARED ROUND VERIFIED' : 'SHARED ROUND DOES NOT VERIFY');
  } catch { C.toast(toastN, 'SHARED LINK IS NOT A VALID RECEIPT'); }
}
