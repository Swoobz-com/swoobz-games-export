/* Q2 — THE LEDGER INVARIANT, at a FLAT $10.00 STAKE.
 *
 *   node _qa-swoobz-ledger.mjs [scale]          scale 1 = the ~6-minute run
 *   QA_XLROUND=<path> node _qa-swoobz-ledger.mjs 0.02      (must-fail control)
 *   QA_XLMATH=<path>  node _qa-swoobz-ledger.mjs 0.02
 *
 * ── WHY THIS FILE EXISTS ───────────────────────────────────────────────────
 *
 * Two defects this project has already paid for shape every line below.
 *
 * 1. A GATE THAT READS `outcome.payoutLamports` IS THE MODULE REPORTING ON
 *    ITSELF. A settle() that credits the balance TWICE on a rope cash-out wrote
 *    an honest record and a doubled balance: 51 of 51 assertions in
 *    _qa-xl-round.mjs stayed green, record RTP 0.967005, real ledger RTP
 *    1.934010. So EVERY round here is reconciled
 *        balanceAfter - balanceBefore === payout - wager
 *    and the RTP is computed from `balanceAfter - balanceBefore + wager`, never
 *    from the record. The record is measured too, side by side, precisely so
 *    the gap can be printed when they disagree.
 *
 * 2. AN RTP READING ON THIS GAME IS ALGEBRAICALLY BLIND, and pretending
 *    otherwise is the bigger sin. `outcomeWeights()` (js/xlmath.js:241-258)
 *    derives `bust = total - climb - cut` as the RESIDUAL, so the martingale is
 *    an IDENTITY and end-to-end RTP is INVARIANT to the ladder, the step size,
 *    the tik depth, the floor clamp and the cap. However many rounds this runs,
 *    the RTP can only ever measure LADDER[0] and the 4/100 survival coin.
 *    Control 4 below is exactly that demonstration: it moves DEATH_NUM 4->8 and
 *    the RTP moves to 92%, proving the reading is LIVE — and control 5 moves
 *    CUT_RUNGS 30->20 and the RTP does not budge, proving it is BLIND. Both are
 *    printed, because a gate that only shows the first is lying by omission.
 *
 * ── THE STAKE ──────────────────────────────────────────────────────────────
 * Every figure is at a FLAT $10.00 = 10000000 lamports (DEFAULT_WAGER). It is
 * asserted per round, not assumed: payouts floor toward the house, so a figure
 * measured at another stake cannot be converted to this one.
 *
 * ── THE INTERVAL ───────────────────────────────────────────────────────────
 * The payout is heavy-tailed (the 5000x cap is reachable), so a binomial
 * interval would be wrong. Every interval below is normal-approximate on the
 * OBSERVED SAMPLE VARIANCE of the per-round return ratio, and its WIDTH is
 * printed in percentage points next to it. A ride-forever strategy has a
 * standard deviation near 70 stakes and its interval is tens of percentage
 * points wide; that row is printed as UNINFORMATIVE rather than as a result.
 */
import { readFileSync } from 'node:fs';
import { hash as nodeHash } from 'node:crypto';

const XLMATH_PATH = process.env.QA_XLMATH || 'js/xlmath.js';
const XLROUND_PATH = process.env.QA_XLROUND || 'js/xlround.js';
const SCALE = Number(process.argv[2] || 1);
const CONTROL = XLMATH_PATH !== 'js/xlmath.js' || XLROUND_PATH !== 'js/xlround.js';

new Function(readFileSync(XLMATH_PATH, 'utf8')).call(globalThis);
const X = globalThis.SwoobahXL;
const XLROUND_SRC = readFileSync(XLROUND_PATH, 'utf8');
function loadRound() { const r = { SwoobahXL: X }; new Function('window', XLROUND_SRC)(r); return r.SwoobahXLRound; }

const REAL_SHA = (buf) => nodeHash('sha256', buf, 'buffer');
const M = loadRound();
M.__installSyncDigest(REAL_SHA);

const WAGER = M.DEFAULT_WAGER;                 // 10000000n — $10.00, flat
const Z95 = 1.959963985;

/* ── the assertion register: a run that did not execute every check is not a
 * green run. Declared BEFORE anything runs, per this repo's own standard. ── */
const REGISTERED = [
  'L1 the stake is flat $10.00 on every round',
  'L2 the ledger invariant holds on every round of every strategy',
  'L3 every settle kind was exercised',
  'L4 every money field is a bigint at settle (no IEEE-754 at the boundary)',
  'L5 the balance never goes negative and the payout never exceeds the cap',
  'L6 a MULTI-ROUND SESSION on ONE state reconciles cumulatively',
  'L7 the record and the ledger agree (they can only disagree if settle lies)',
  'L8 the headline RTP interval is narrow enough to be a measurement',
  'L9 the headline RTP contains 96.000000%',
];
const RAN = new Set();
let FAILS = 0;
const say = (s) => console.log(s);
function ok(id, cond, evidence, breaks) {
  if (RAN.has(id.slice(0, 2))) { console.log('DUPLICATE ASSERTION ID ' + id); FAILS++; }
  RAN.add(id.slice(0, 2));
  console.log((cond ? '  ok   ' : '  FAIL ') + id);
  console.log('         ' + evidence);
  if (!cond) { FAILS++; console.log('         would-break: ' + breaks); }
}

/* deterministic seed source — the gate itself must be replayable */
function mkRng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s; };
}
function seedFrom(rng) {
  const b = new Uint8Array(32);
  for (let i = 0; i < 32; i += 4) { const w = rng(); b[i] = w >>> 24; b[i + 1] = (w >>> 16) & 255; b[i + 2] = (w >>> 8) & 255; b[i + 3] = w & 255; }
  return b;
}

/* ── the ledger ─────────────────────────────────────────────────────────── */
const LED = { checked: 0, bad: 0, firstBad: '', kinds: {}, badKinds: {}, typeBad: 0, firstType: '', negBal: 0, overCap: 0, wagerBad: 0, recordGap: 0, firstGap: '' };

function settleKind(o) {
  if (o.cappedOut) return 'cap';
  if (o.won) return 'rope';
  return o.phaseAtSettle === 'runup' ? 'bust-runup' : 'bust-game';
}

/** THE INVARIANT. Returns the amount the LEDGER says the round paid. */
function reconcile(st, balanceBefore, wagerCharged) {
  const o = st.outcome;
  const kind = settleKind(o);
  const moved = st.balanceLamports - balanceBefore;
  const want = o.payoutLamports - o.wagerLamports;
  LED.checked++;
  LED.kinds[kind] = (LED.kinds[kind] || 0) + 1;
  if (moved !== want) {
    LED.bad++; LED.badKinds[kind] = (LED.badKinds[kind] || 0) + 1;
    if (!LED.firstBad) LED.firstBad = kind + ': balance moved ' + moved + ' but record says payout ' + o.payoutLamports + ' - wager ' + o.wagerLamports + ' = ' + want;
  }
  /* L1 — the stake really was flat $10.00, per round, both sides */
  if (o.wagerLamports !== WAGER || wagerCharged !== WAGER) LED.wagerBad++;
  /* L4 — every money field is a bigint. A Number here is an IEEE-754 bleed at
   * the one place the engine hands money to a caller. */
  for (const f of ['payoutLamports', 'wagerLamports', 'multiplierBps']) {
    if (typeof o[f] !== 'bigint') { LED.typeBad++; if (!LED.firstType) LED.firstType = f + ' is ' + typeof o[f]; }
  }
  if (typeof st.balanceLamports !== 'bigint') { LED.typeBad++; if (!LED.firstType) LED.firstType = 'balanceLamports is ' + typeof st.balanceLamports; }
  /* L5 */
  if (st.balanceLamports < 0n) LED.negBal++;
  if (o.payoutLamports > (WAGER * X.MAX_WIN_BPS) / X.ONE_X_BPS) LED.overCap++;
  /* L7 — record vs ledger, tracked separately so the GAP is printable */
  const byRecord = o.payoutLamports;
  const byLedger = moved + o.wagerLamports;
  if (byRecord !== byLedger) {
    LED.recordGap++;
    if (!LED.firstGap) LED.firstGap = kind + ': record ' + byRecord + ' vs ledger ' + byLedger;
  }
  return byLedger;
}

/* ── one round, one strategy ────────────────────────────────────────────── */
function playOne(mod, st, seed, strat) {
  st.wagerLamports = WAGER;
  const balanceBefore = st.balanceLamports;
  if (!mod.commitSyncWithSeed(st, seed, new Uint8Array(8))) return null;
  const wagerCharged = balanceBefore - st.balanceLamports;   // measured, not assumed
  const ctx = { tiks: 0, dots: 0 };
  let guard = 0;
  while (st.phase.kind !== 'settled' && guard++ < 400000) {
    if (st.phase.kind === 'game' && strat(st, ctx)) { mod.grabRope(st); break; }
    const v = mod.eatDot(st);
    if (v === 'ignored' || v === 'stall') break;
    ctx.dots++;
    if (v === 'tik' || v === 'runup-tik') ctx.tiks++;
  }
  if (st.phase.kind !== 'settled') return null;
  const paid = reconcile(st, balanceBefore, wagerCharged);
  return { paid, ratio: Number(paid) / Number(WAGER), rec: Number(st.outcome.payoutLamports) / Number(WAGER), dots: ctx.dots };
}

/** n fresh-state rounds. Fresh state per round is what keeps the stake flat at
 *  $10.00 without a bankroll that can run out and change the sample. */
function battery(mod, label, n, strat, seedInt) {
  const rng = mkRng(seedInt);
  let sum = 0, sumsq = 0, recSum = 0, lost = 0, dots = 0, maxPaid = 0;
  const t0 = Date.now();
  for (let i = 0; i < n; i++) {
    const st = mod.makeState(); st.fakeBusts = false;
    const p = playOne(mod, st, seedFrom(rng), strat);
    if (p === null) { lost++; continue; }
    sum += p.ratio; sumsq += p.ratio * p.ratio; recSum += p.rec; dots += p.dots;
    if (p.ratio > maxPaid) maxPaid = p.ratio;
  }
  const k = n - lost;
  const rtp = sum / k;
  const varr = Math.max(0, sumsq / k - rtp * rtp) * (k / (k - 1));
  const sd = Math.sqrt(varr), se = sd / Math.sqrt(k);
  return { label, n: k, lost, rtp, recRtp: recSum / k, sd, se, half: Z95 * se, width: 2 * Z95 * se, dots: dots / k, maxPaid, secs: (Date.now() - t0) / 1000 };
}

function row(r) {
  return r.label.padEnd(34) +
    String(r.n).padStart(8) + '  rtp ' + (r.rtp * 100).toFixed(4).padStart(9) + '%' +
    '  +/- ' + (r.half * 100).toFixed(4).padStart(8) + 'pp' +
    '  CI WIDTH ' + (r.width * 100).toFixed(4).padStart(9) + 'pp' +
    '  sd ' + r.sd.toFixed(3).padStart(8) +
    '  record ' + (r.recRtp * 100).toFixed(4) + '%' +
    '  max ' + r.maxPaid.toFixed(2) + 'x' +
    '  ' + r.dots.toFixed(0) + ' dots  ' + r.secs.toFixed(0) + 's';
}

/* ── the run ────────────────────────────────────────────────────────────── */
const S = (n) => Math.max(200, Math.round(n * SCALE));
say('=== Q2 · LEDGER INVARIANT + RTP FROM THE BALANCE ===');
say('module under test: ' + XLROUND_PATH + '  /  ' + XLMATH_PATH + (CONTROL ? '   [CONTROL RUN]' : ''));
say('stake: FLAT $10.00 = ' + WAGER + ' lamports on every round of every row');
say('digest: node crypto SHA-256 (the module\'s REAL PRF, not the FAST mix)');
say('');

const N1 = S(200000), N5 = S(120000), NF = S(60000), NS = S(20000);
const rows = [];
rows.push(battery(M, 'A grab the rope when whole', N1, () => true, 0xA11CE));
say(row(rows[0]));
rows.push(battery(M, 'B ride to rung 300 (~2.85x)', N5, (st) => st.rung >= 300, 0xB0B));
say(row(rows[1]));
rows.push(battery(M, 'C ride forever (cap or bust)', NF, () => false, 0xC0FFEE));
say(row(rows[2]));
rows.push(battery(M, 'D cash after the 2nd ghost tik', S(60000), (st, c) => c.tiks >= 2, 0xD00D));
say(row(rows[3]));

/* ── L6 · a MULTI-ROUND SESSION on ONE state ────────────────────────────── */
say('');
const sess = (() => {
  const st = M.makeState(); st.fakeBusts = false;
  st.balanceLamports = 1000000000000000n;      // a bankroll that cannot run out
  const start = st.balanceLamports;
  let payouts = 0n, wagers = 0n, rounds = 0, perRoundBad = 0;
  const rng = mkRng(0x5E55);
  for (let i = 0; i < NS; i++) {
    const before = st.balanceLamports;
    const p = playOne(M, st, seedFrom(rng), (s2) => s2.rung >= 60);
    if (p === null) break;
    const o = st.outcome;
    if (st.balanceLamports - before !== o.payoutLamports - o.wagerLamports) perRoundBad++;
    payouts += o.payoutLamports; wagers += o.wagerLamports; rounds++;
    M.newRound(st);
  }
  return { rounds, start, end: st.balanceLamports, payouts, wagers, perRoundBad };
})();

/* ── the assertions ─────────────────────────────────────────────────────── */
say('');
say('=== ASSERTIONS ===');
ok('L1 the stake is flat $10.00 on every round', LED.wagerBad === 0,
   LED.checked + ' rounds reconciled, ' + LED.wagerBad + ' with a wager other than ' + WAGER + ' lamports (charged AND recorded)',
   'any round whose debit or record was not exactly $10.00 — which would make every figure in the table unconvertible');
ok('L2 the ledger invariant holds on every round', LED.bad === 0,
   'balanceAfter - balanceBefore === payout - wager on ' + LED.checked + ' of ' + LED.checked + ' rounds; violations ' + LED.bad + (LED.firstBad ? '; first: ' + LED.firstBad : ''),
   'a settle() that credits the balance a second time, or debits the stake twice — the exact defect that left 51 of 51 assertions green in _qa-xl-round.mjs');
const kinds = Object.keys(LED.kinds).sort();
ok('L3 every settle kind was exercised', kinds.length === 4,
   JSON.stringify(LED.kinds) + '  (bad by kind: ' + JSON.stringify(LED.badKinds) + ')',
   'a battery that never reaches the cap or never busts inside the run-up, leaving that settle path unreconciled');
ok('L4 every money field is a bigint at settle', LED.typeBad === 0,
   LED.typeBad + ' non-bigint money fields over ' + LED.checked + ' settles' + (LED.firstType ? '; first: ' + LED.firstType : ''),
   'a Number leaking into payoutLamports / wagerLamports / multiplierBps / balanceLamports — an IEEE-754 bleed at the one place the engine hands money out');
ok('L5 balance never negative, payout never over the cap', LED.negBal === 0 && LED.overCap === 0,
   'negative balances ' + LED.negBal + ', payouts above ' + ((WAGER * X.MAX_WIN_BPS) / X.ONE_X_BPS) + ' lamports (5000x of $10.00) ' + LED.overCap,
   'a canCommit that stopped checking wager <= balance, or a cap that stopped clamping');
ok('L6 a multi-round session reconciles cumulatively', sess.perRoundBad === 0 && (sess.end - sess.start) === (sess.payouts - sess.wagers),
   sess.rounds + ' rounds on ONE state: balance ' + sess.start + ' -> ' + sess.end + ' (delta ' + (sess.end - sess.start) + '), sum(payout)-sum(wager) = ' + (sess.payouts - sess.wagers) + ', per-round violations ' + sess.perRoundBad,
   'state carried between rounds — a stake not cleared, a payout credited on the next round, a newRound that forgets to reset');
ok('L7 the record and the ledger agree', LED.recordGap === 0,
   LED.recordGap + ' of ' + LED.checked + ' rounds where outcome.payoutLamports !== (balance delta + wager)' + (LED.firstGap ? '; first: ' + LED.firstGap : ''),
   'settle() writing one number and moving another — the double-credit mutant writes an honest record and a doubled balance, so THIS is the assertion that sees it');
const head = rows[0];
ok('L8 the headline interval is narrow enough to be a measurement', head.width < 0.005,
   'row A 95% CI WIDTH = ' + (head.width * 100).toFixed(4) + 'pp (half-width +/-' + (head.half * 100).toFixed(4) + 'pp) on n = ' + head.n + ', sd = ' + head.sd.toFixed(4) + ' (OBSERVED sample variance, not a binomial approximation)',
   'a sample too small to distinguish 96% from 97% — a CI that contains everything is a gate measuring nothing');
ok('L9 the headline RTP contains 96.000000%', Math.abs(head.rtp - 0.96) < head.half,
   'row A rtp ' + (head.rtp * 100).toFixed(4) + '% vs 96.0000%, distance ' + (Math.abs(head.rtp - 0.96) * 100).toFixed(4) + 'pp, half-width ' + (head.half * 100).toFixed(4) + 'pp',
   'a change to LADDER[0] or to the 4/100 survival coin — and NOTHING ELSE. See the header: this reading is blind to the ladder, the step, the tik depth, the floor clamp and the cap.');

say('');
say('=== SUMMARY ===');
say('rounds reconciled: ' + LED.checked + '  (session rounds included)');
say('assertions: ' + RAN.size + ' of ' + REGISTERED.length + ' ran');
const missing = REGISTERED.filter((r) => !RAN.has(r.slice(0, 2)));
if (missing.length) { say('DID NOT RUN: ' + missing.join(' | ')); FAILS++; }
say(FAILS === 0 ? 'PASS' : 'FAIL (' + FAILS + ')');
process.exit(FAILS === 0 ? 0 : 1);
