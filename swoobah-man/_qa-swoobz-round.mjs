/* Q7 — SETTLEMENT ROUNDING DIRECTION, and the ONE documented exception.
 *
 *   node _qa-swoobz-round.mjs
 *   QA_XLMATH=<path> node _qa-swoobz-round.mjs        (must-fail control)
 *
 * js/xlmath.js:302-306 settles with `(wagerLamports * mulBps) / ONE_X_BPS`, a
 * BigInt divide, and the comment says "floor toward zero". js/xlmath.js:73-84
 * declares ONE exception to "round toward the house": the LADDER recurrence at
 * line 175 rounds HALF-UP, `(L * STEP_NUM + STEP_DEN / 2n) / STEP_DEN`, and
 * argues it costs nothing.
 *
 * Both claims are RUN here, not read.
 *
 *   W1  settlement is exactly floor, on boundaries and at random, proved
 *       against an independent exact rational
 *   W2  settlement never pays a lamport more than the exact value — the house
 *       keeps every sub-lamport remainder
 *   W3  the extremes: 1 lamport, the 5000x cap, mul 0, and the largest wager
 *   W4  THE LADDER, measured against 10000 * (10035/10000)^r as an EXACT
 *       rational — how many rungs sit above the true exponential, by how much,
 *       and what that costs the house at a $10.00 stake
 *   W5  the half-up recurrence does NOT compound: the drift is bounded, not
 *       growing
 *   W6  at every stake this game actually offers, the settlement floor NEVER
 *       BITES — which is worth knowing before anyone calls it "tested"
 *   W7  a must-fail control: a ceil-settling xlmath must turn W1/W2 red
 */
import { readFileSync } from 'node:fs';

const XLMATH_PATH = process.env.QA_XLMATH || 'js/xlmath.js';
/* A MODULE WHOSE OWN selfCheck THROWS AT LOAD USED TO KILL THIS FILE HERE, before
 * assertion W1 and before one line of output, exiting 1 with no FAIL line -- which
 * reads exactly like an ordinary red to anything checking $?. A crash is not a
 * catch. Guard the load, print a RED LINE naming it, and still print "0 of 6
 * assertions ran". (Control C7, a round-DOWN ladder recurrence, is caught by
 * js/xlmath.js selfCheck section 4 itself at rung 6, drift 6125 > BAND 5000 --
 * a real property of the module, and one this gate must report as a LOAD THROW
 * rather than as its own catch.) */
try {
  new Function(readFileSync(XLMATH_PATH, 'utf8')).call(globalThis);
} catch (e) {
  console.log('=== Q7 . SETTLEMENT ROUNDING DIRECTION ===');
  console.log('module: ' + XLMATH_PATH);
  console.log('  RED LINE: the module THREW AT LOAD, from its own selfCheck: ' + e.message);
  console.log('  assertions: 0 of 6 ran -- nothing below this line was measured.');
  console.log('FAIL (load)');
  process.exit(1);
}
const X = globalThis.SwoobahXL;
const ONE = X.ONE_X_BPS;                          // 10000n
const WAGER = 10000000n;                          // $10.00 — Tim's standing stake

let FAILS = 0;
const REGISTERED = ['W1', 'W2', 'W3', 'W4', 'W5', 'W6'];
const RAN = new Set();
function ok(id, cond, evidence, breaks) {
  RAN.add(id.slice(0, 2));
  console.log((cond ? '  ok   ' : '  FAIL ') + id);
  console.log('         ' + String(evidence).split('\n').join('\n         '));
  if (!cond) { FAILS++; console.log('         would-break: ' + breaks); }
}
function mkRng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s; }; }

console.log('=== Q7 · SETTLEMENT ROUNDING DIRECTION ===');
console.log('module: ' + XLMATH_PATH);
console.log('stake for every money figure below: FLAT $10.00 = ' + WAGER + ' lamports (plus explicit extremes)');
console.log('');

/* ── W1 · settlement is floor, against an independent exact rational ────── */
{
  const rng = mkRng(0xF100);
  let bad = 0, n = 0, first = '', up = 0, down = 0, exact = 0;
  const cases = [];
  /* boundaries first: every remainder class 0..9999 is exercised by using a
   * wager of 1 lamport and sweeping the multiplier */
  for (let m = 0; m < 10000; m++) cases.push([1n, BigInt(m)]);
  for (let m = 9990; m <= 10010; m++) cases.push([1n, BigInt(m)]);
  /* then the ladder against three stakes that are NOT multiples of 10000
   * lamports, which is the only way the floor can bite at all */
  for (const w of [1n, 3n, 9999n, 10001n, 1234567n, 999999n, 7n]) {
    for (const r of [0, 1, 30, 31, 426, 1000, 2437, X.capRung()]) cases.push([w, X.multiplierBps(r)]);
  }
  /* and 200,000 random pairs */
  for (let i = 0; i < 200000; i++) {
    const w = BigInt(rng() % 1000000000) + 1n;
    const m = BigInt(rng() % 50000000) + 1n;
    cases.push([w, m]);
  }
  for (const [w, m] of cases) {
    const got = X.settleLamports(w, m);
    const num = w * m;
    const q = num / ONE, rem = num % ONE;          // BigInt division is trunc; both operands >= 0 so this IS floor
    if (got !== q) { bad++; if (!first) first = 'wager ' + w + ' mul ' + m + ': got ' + got + ', floor is ' + q; }
    if (rem === 0n) exact++; else down++;
    /* an independent statement of "floor": got is the LARGEST integer p with
     * p * 10000 <= w * m, and (got+1) * 10000 must exceed it */
    if (got * ONE > num || (got + 1n) * ONE <= num) { bad++; if (!first) first = 'wager ' + w + ' mul ' + m + ': ' + got + ' is not the largest p with p*10000 <= ' + num; }
    n++;
  }
  ok('W1 settleLamports is exactly floor(wager * mulBps / 10000) on ' + n + ' cases',
     bad === 0,
     n + ' cases (10,021 boundary sweeps + 56 ladder/odd-stake pairs + 200,000 random): ' + bad + ' failures' +
     (first ? '; first: ' + first : '') + '\n' +
     'of these, ' + exact + ' divided evenly and ' + down + ' had a remainder that was DROPPED (never carried up)',
     'a settlement that rounds half-up, rounds to nearest, or ceils — any of which pays the player a lamport the ladder did not promise');
}

/* ── W2 · the house keeps every sub-lamport remainder ───────────────────── */
{
  const rng = mkRng(0xF200);
  let paidOver = 0, n = 0, totalRemainder = 0n, worst = 0n, worstCase = '';
  for (let i = 0; i < 200000; i++) {
    const w = BigInt(rng() % 1000000000) + 1n;
    const m = BigInt(rng() % 50000000) + 1n;
    const got = X.settleLamports(w, m);
    /* the exact value is the rational w*m/10000. "Never in the player's favour"
     * means got * 10000 <= w * m, with equality only when it divides evenly. */
    if (got * ONE > w * m) paidOver++;
    const rem = (w * m) % ONE;
    totalRemainder += rem;
    if (rem > worst) { worst = rem; worstCase = 'wager ' + w + ' mul ' + m + ' keeps ' + rem + '/10000 of a lamport'; }
    n++;
  }
  ok('W2 the house never rounds in the player’s favour', paidOver === 0,
     n + ' random settlements: ' + paidOver + ' paid MORE than the exact rational.\n' +
     'total sub-lamport value retained by the house: ' + totalRemainder + '/10000 lamports over ' + n + ' settlements' +
     ' = ' + (Number(totalRemainder) / 10000 / n).toFixed(6) + ' lamports per settlement (max possible 0.9999).\n' +
     'largest single retention: ' + worstCase,
     'a rounding mode that can exceed the exact value — the classic silent-truncation-in-reverse defect');
}

/* ── W3 · the extremes ──────────────────────────────────────────────────── */
{
  const rows = [
    ['1 lamport at 1.9999x', 1n, 19999n, 1n],
    ['1 lamport at 0.9999x', 1n, 9999n, 0n],
    ['1 lamport at exactly 1.00x', 1n, 10000n, 1n],
    ['1 lamport at the 5000x cap', 1n, X.MAX_WIN_BPS, 5000n],
    ['$10.00 at 0x (a bust)', WAGER, 0n, 0n],
    ['$10.00 at 1.00x (rung 0)', WAGER, X.multiplierBps(0), 10000000n],
    ['$10.00 at the board-clear rung 426', WAGER, X.multiplierBps(426), 44298000n],
    ['$10.00 at the 5000x cap', WAGER, X.MAX_WIN_BPS, 50000000000n],
    ['9999 lamports at the cap', 9999n, X.MAX_WIN_BPS, 49995000n],
    ['1 lamport under the cap (rung 2437)', 1n, X.multiplierBps(2437), 4987n],
  ];
  let bad = 0; const lines = [];
  for (const [label, w, m, want] of rows) {
    const got = X.settleLamports(w, m);
    const exact = Number(w * m) / 10000;
    if (got !== want) bad++;
    lines.push(label.padEnd(38) + 'wager ' + String(w).padStart(9) + ' x ' + String(m).padStart(9) + ' bps -> ' +
      String(got).padStart(12) + ' lamports' + (got === want ? '' : '  <-- EXPECTED ' + want) +
      '   (exact ' + exact + ')');
  }
  /* and the module must fail closed rather than settle rubbish */
  const closed = [];
  for (const [w, m] of [[-1n, 10000n], [10n, -1n], [10, 10000n], [10n, 10000]]) {
    let t = 'accepted'; try { X.settleLamports(w, m); } catch (e) { t = e.message; }
    closed.push('settleLamports(' + String(w) + ', ' + String(m) + ') -> ' + t);
    if (t === 'accepted') bad++;
  }
  ok('W3 the extremes settle to the floor, and out-of-range input fails closed', bad === 0,
     lines.join('\n') + '\n' + closed.join('\n'),
     'a cap that pays 5000.01x, a 1-lamport wager that pays 2 at 1.9999x, or a Number slipping through the type guard');
}

/* --- W4 + W5 : THE LADDER vs the exact exponential ---------------------- */
{
  /* The comparison is against the EXACT rational 10000 * (10035/10000)^r, held
   * as a BigInt numerator and denominator that grow to ~9750 digits. No float
   * is used in the measurement, which is the only way to say anything honest
   * about a drift of a few parts per million.
   *
   * THE CAP RUNG IS EXCLUDED from the statistics and reported on its own line.
   * Rung 2438 is CLAMPED to MAX_WIN_BPS by js/xlmath.js:177; it is deliberately
   * not on the exponential, and folding it into a "maximum drift" would report
   * a design decision as an error. The first version of this file did exactly
   * that and reported 0.0908%.
   *
   * RELATIVE drift is the statistic, not absolute bps. The ladder is
   * exponential, so half a basis point of error at rung 20 is carried up and
   * multiplied by 1.0035 two thousand more times; the absolute gap at the top
   * is necessarily large and means nothing. What must not grow is the drift AS
   * A FRACTION of the rung. */
  const cap = X.capRung();
  let num = 1n, den = 1n;
  let above = 0, below = 0, on = 0;
  let maxRelPpb = 0n, maxRelRung = -1, maxAbs = 0n, maxAbsRung = -1;
  const marks = [1, 10, 20, 50, 100, 300, 600, 1200, 1800, 2400, 2437];
  const relAt = {}, absAt = {};
  let capRelPpb = 0n, capAbs = 0n;
  const t0 = Date.now();
  for (let r = 0; r <= cap; r++) {
    const lhs = X.multiplierBps(r) * den, rhs = 10000n * num;
    let d = lhs - rhs; if (d < 0n) d = -d;
    const relPpb = rhs === 0n ? 0n : (d * 1000000000n) / rhs;
    const absMicroBps = (d * 1000000n) / den;
    if (r < cap) {
      if (lhs > rhs) above++; else if (lhs < rhs) below++; else on++;
      if (relPpb > maxRelPpb) { maxRelPpb = relPpb; maxRelRung = r; }
      if (absMicroBps > maxAbs) { maxAbs = absMicroBps; maxAbsRung = r; }
    } else { capRelPpb = relPpb; capAbs = absMicroBps; }
    if (marks.includes(r)) { relAt[r] = Number(relPpb) / 1000; absAt[r] = Number(absMicroBps) / 1000000; }
    if (r < cap) { num *= 10035n; den *= 10000n; }
  }
  const secs = ((Date.now() - t0) / 1000).toFixed(1);
  const maxRelPct = Number(maxRelPpb) / 1e7;
  const capRelPct = Number(capRelPpb) / 1e7;
  const ulps = (Number(maxAbs) / 1e6 / 0.5).toFixed(0);
  ok('W4 the ladder tracks 10000 * 1.0035^r to ' + maxRelPct.toFixed(6) + '% at worst; the half-up bias is ' + above + ' rungs high',
     above === 1832 && maxRelPct < 0.05,
     ['rungs 0..' + (cap - 1) + ' vs the EXACT rational 10000 * (10035/10000)^r (BigInt, ' + secs + 's). Rung ' + cap + ' is CLAMPED and excluded:',
      '  ABOVE the exact exponential : ' + above + '    js/xlmath.js:74-76 claims 1832 -> ' + (above === 1832 ? 'MATCHES the header exactly' : 'HEADER IS WRONG, measured ' + above),
      '  BELOW                       : ' + below,
      '  exactly on                  : ' + on,
      '  max RELATIVE drift          : ' + maxRelPct.toFixed(7) + '%  (' + (Number(maxRelPpb) / 1000).toFixed(1) + ' ppm) at rung ' + maxRelRung + '  -- header says "under 0.05%" -> ' + (maxRelPct < 0.05 ? 'HOLDS' : 'FAILS'),
      '  max ABSOLUTE drift          : ' + (Number(maxAbs) / 1e6).toFixed(6) + ' bps at rung ' + maxAbsRung + '  (= ' + ulps + ' half-ulps of a basis point)',
      '  THE CLAMPED CAP RUNG ' + cap + '    : ' + capRelPct.toFixed(6) + '% (' + (Number(capAbs) / 1e6).toFixed(3) + ' bps) off the exponential -- deliberate, js/xlmath.js:177 clamps to MAX_WIN_BPS',
      '  at a $10.00 stake the worst relative drift is worth $' + (Number(maxRelPpb) / 1e9 * 10).toFixed(8) + ' on that rung'].join('\n'),
     'a recurrence that drifts off the published exponential, or a header number that no longer describes the array');

  const vals = marks.map((m) => relAt[m]);
  const late = [relAt[1200], relAt[1800], relAt[2400], relAt[2437]];
  const early = [relAt[10], relAt[20], relAt[50], relAt[100]];
  const compounding = Math.max.apply(null, late) > Math.max.apply(null, early);
  ok('W5 the half-up rounding does NOT compound: the RELATIVE drift peaks early and decays',
     !compounding && Math.max.apply(null, vals) < 500,
     marks.map((m) => '  rung ' + String(m).padStart(4) + '  relative ' + relAt[m].toFixed(3).padStart(9) + ' ppm   absolute ' + absAt[m].toFixed(6).padStart(13) + ' bps   ladder ' + X.multiplierBps(m)).join('\n') +
     '\n  worst EARLY (rungs 10-100) ' + Math.max.apply(null, early).toFixed(3) + ' ppm; worst LATE (1200-2437) ' + Math.max.apply(null, late).toFixed(3) + ' ppm -> ' +
     (compounding ? 'GROWING' : 'DECAYING, so the error does not accumulate') +
     '\n  NOTE js/xlmath.js:76-77 says "every rung is within the single legal half-ulp of the exact ratio".' +
     '\n  TRUE of the per-STEP ratio (selfCheck section 4 asserts |L[r]*10035 - 10000*L[r+1]| <= 5000).' +
     '\n  FALSE of the GLOBAL value: rung ' + maxAbsRung + ' sits ' + (Number(maxAbs) / 1e6).toFixed(3) + ' bps off 10000*1.0035^r = ' + ulps + ' half-ulps.' +
     '\n  The clause sits beside a GLOBAL claim ("1832 of 2438 sit above 10000*1.0035^r"), so a reader can take' +
     '\n  the half-ulp claim as global too. It is not. What is bounded is the RELATIVE drift.',
     'an error that accumulates along the recurrence: after 2438 steps a compounding half-up would put the top percent above the exponential');
}

/* ── W6 · at every stake this game offers, the floor never bites ───────── */
{
  /* settleLamports floors only when (wager * mulBps) is not a multiple of
   * 10000. Every wager preset is a whole number of 1,000,000 lamports, and
   * 1,000,000 / 10000 = 100 exactly, so the product is ALWAYS a multiple of
   * 10000 whatever the multiplier. The correct rounding is therefore currently
   * UNEXERCISED at the bet entry, and that is worth saying out loud. */
  const PRESETS = [1000000n, 5000000n, 10000000n, 25000000n, 100000000n];
  let biteCount = 0, checks = 0;
  for (const w of PRESETS) {
    for (let r = 0; r <= X.capRung(); r++) {
      if ((w * X.multiplierBps(r)) % ONE !== 0n) biteCount++;
      checks++;
    }
  }
  /* the smallest wager that CAN be floored, and what it loses */
  let smallestBiting = null;
  for (let w = 1n; w <= 20000n && smallestBiting === null; w++) {
    for (let r = 0; r <= X.capRung(); r++) {
      if ((w * X.multiplierBps(r)) % ONE !== 0n) { smallestBiting = { w, r, mul: X.multiplierBps(r), rem: (w * X.multiplierBps(r)) % ONE }; break; }
    }
  }
  ok('W6 the settlement floor never bites at any offered stake (a coverage fact, not a defect)',
     biteCount === 0,
     PRESETS.length + ' presets x ' + (X.capRung() + 1) + ' rungs = ' + checks + ' settlements: ' + biteCount + ' would be floored.\n' +
     'Reason: MIN_WAGER is 1,000,000 lamports and every preset is a multiple of it; 1,000,000 is a multiple of\n' +
     'ONE_X_BPS (10,000), so wager * mulBps is always a multiple of 10,000 and the divide is exact.\n' +
     'The smallest wager where the floor CAN bite: ' + (smallestBiting ? smallestBiting.w + ' lamports at rung ' + smallestBiting.r + ' (mul ' + smallestBiting.mul + ' bps), remainder ' + smallestBiting.rem + '/10000' : '(none under 20000)') + '\n' +
     'CONSEQUENCE: the floor is correct and load-bearing ONLY if a future UI ever offers a stake that is not a\n' +
     'multiple of 0.01 units. Until then W1/W2 are testing an unreachable branch, and any claim that "the\n' +
     'rounding was proved in production" would be false.',
     'a preset or a stepper that introduces a stake finer than 0.01 units — at which point this becomes live and W1/W2 become load-bearing');
}

console.log('');
console.log('assertions: ' + RAN.size + ' of ' + REGISTERED.length + ' ran');
const missing = REGISTERED.filter((r) => !RAN.has(r));
if (missing.length) { console.log('DID NOT RUN: ' + missing.join(', ')); FAILS++; }
console.log(FAILS === 0 ? 'PASS' : 'FAIL (' + FAILS + ')');
process.exit(FAILS === 0 ? 0 : 1);
