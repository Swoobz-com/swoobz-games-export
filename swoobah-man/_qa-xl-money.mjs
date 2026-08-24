/* DOES THE XL MONEY MODEL RETURN 96.000000% — AND CAN THIS HARNESS TELL?
 *
 * The analytic evidence lives in js/xlmath.js's selfCheck, which proves the
 * martingale in exact integers at EVERY rung and pins the run-up's 4% coin on
 * its exact boundary draw. Optional stopping then says every stopping rule
 * returns 0.96. This file is the corroboration: walk the real model, dot by
 * dot, through the real outcomeFor(), under strategies that try to beat it.
 *
 * A strategy may look at ANYTHING the player can see — the rung, how many dots
 * it has eaten, whether it was just tikked, whether it is still in the run-up.
 * None of it may help. That is the whole claim.
 *
 * EVERY green claim here has a MUST-FAIL CONTROL next to it. A gate that cannot
 * be made to go red is not a gate — that lesson was paid for twice in session
 * 20 (a "control" that injected nothing, and two selfCheck tautologies).
 *
 *   node _qa-xl-money.mjs [rounds]
 */
import { readFileSync } from 'node:fs';

new Function(readFileSync('js/xlmath.js', 'utf8')).call(globalThis);
const X = globalThis.SwoobahXL;
const ROUNDS = Number(process.argv[2] || 400_000);
const BOARD_DOTS = 466;              // Tim's authored board, 466 dots
const U = X.U_DEN;

let fails = 0;
const ok = (n, p, e) => { if (!p) fails++; console.log((p ? '  PASS  ' : '  FAIL  ') + n + (e ? '   ' + e : '')); };

/* same xorshift the other harnesses use, so the numbers are comparable */
let seed = 0x9e3779b9;
function rnd32() {
  seed ^= seed << 13; seed >>>= 0;
  seed ^= seed >>> 17;
  seed ^= seed << 5;  seed >>>= 0;
  return BigInt(seed);
}
const val = (r) => Number(X.multiplierBps(r)) / 10000;
const runupVal = (r) => Number(X.runupValueBps(r)) / 10000;

/**
 * One round.
 *   stop(phase, rung, dots, wasCut) -> true to cash out now.
 *   mut  -> optional mutation hooks for the must-fail controls.
 * Returns the multiplier paid (0 on death).
 */
function play(stop, mut = {}, boardDots = BOARD_DOTS) {
  /* ── the run-up is one sealed draw, exactly as the round module will do it ── */
  const alive = mut.runupSurvives ? mut.runupSurvives(rnd32()) : X.runupSurvives(rnd32());
  const deathDot = alive ? -1 : X.runupDeathDot(rnd32());

  let dots = 0, rung = 0, wasCut = false;
  while (rung < X.RUNUP_RUNGS) {
    if (dots >= boardDots) return runupVal(rung);        // board ran out mid-run-up
    if (stop('runup', rung, dots, wasCut)) return runupVal(rung);
    dots++;
    if (!alive && dots === deathDot) return 0;
    const u = rnd32();
    if (u * X.RUNUP_GHOST_DEN < X.RUNUP_GHOST_NUM * U) { rung = X.runupCutTarget(rung); wasCut = true; }
    else { rung++; wasCut = false; }
  }

  /* ── the game: martingale from 1.00x, floor at 1.00x ── */
  let g = 0;
  for (;;) {
    if (dots >= boardDots) return val(g);
    if (g >= X.capRung()) return val(g);                 // auto-cash at the cap
    if (stop('game', g, dots, wasCut)) return val(g);
    const o = X.outcomeFor(rnd32(), g);
    dots++;
    if (o === X.BUST) return 0;
    if (o === X.CUT) { wasCut = true; g = mut.cutTarget ? mut.cutTarget(g) : X.cutTarget(g); }
    else { wasCut = false; g = g + 1; }
  }
}

function measure(stop, rounds, mut, boardDots) {
  let sum = 0, sumsq = 0;
  for (let i = 0; i < rounds; i++) { const r = play(stop, mut, boardDots); sum += r; sumsq += r * r; }
  const rtp = sum / rounds;
  const v = Math.max(0, sumsq / rounds - rtp * rtp);
  return { rtp, se: Math.sqrt(v / rounds) };
}

/* ── the strategies ──────────────────────────────────────────────────────────
 * Every one of these is only reachable AFTER the run-up, because the run-up's
 * meter is worth less than the stake and a rational player never leaves there.
 * The two that DO leave early are listed separately below, as the trap they
 * are, and are deliberately excluded from the 96% claim. */
const STRATEGIES = [
  ['cash the instant you are whole',       (p) => p === 'game'],
  ['cash 25 dots after whole',             (p, r) => p === 'game' && r >= 25],
  ['cash 100 dots after whole',            (p, r) => p === 'game' && r >= 100],
  ['cash at 200 dots eaten',               (p, r, d) => p === 'game' && d >= 200],
  ['cash at 350 dots eaten',               (p, r, d) => p === 'game' && d >= 350],
  ['cash the moment a ghost tiks you',     (p, r, d, c) => p === 'game' && c],
  ['NEVER cash after a tik (revenge)',     (p, r, d, c) => p === 'game' && !c && r >= 120],
  ['only cash on a fresh climb',           (p, r, d, c) => p === 'game' && !c && d >= 250],
  ['ride the whole board',                 () => false],
  ['coin flip every dot',                  (p) => p === 'game' && (Number(rnd32() & 1n) === 1)],
  ['cash at the first 1.50x',              (p, r) => p === 'game' && val(r) >= 1.5],
  ['cash at the first 3.00x',              (p, r) => p === 'game' && val(r) >= 3],
  /* two that try to exploit the floor, where the tik is cheapest and the bust
   * is dearest -- sitting low should be punished, not rewarded */
  ['grind on the floor forever',           (p, r, d) => p === 'game' && d >= 460],
  ['bail out whenever you are on the floor',(p, r) => p === 'game' && r === 0 && true],
];

console.log(`\n  XL money model  ·  run-up ${X.RUNUP_RUNGS} rungs -> ${X.formatMultiplier(X.runupValueBps(X.RUNUP_RUNGS))}`);
console.log(`  ${X.DEATH_NUM}/${X.DEATH_DEN} never get whole  ·  game +0.35%/dot  ·  tik ${X.GHOST_NUM}/${X.GHOST_DEN} at -${X.CUT_RUNGS} rungs`);
console.log(`  ${ROUNDS.toLocaleString('en-US')} rounds per strategy, board = ${BOARD_DOTS} dots\n`);
console.log('   strategy                                 RTP      99.6% CI    ok');
console.log('   ' + '-'.repeat(70));

/* Bonferroni over the strategy list: k tests at 95% each would false-alarm on
 * the family more than half the time, and with a fixed seed it would be the
 * SAME false alarm forever. z for 1 - 0.05/k, two-sided. */
const Z = 2.94;
/* A CI-based PASS is only worth anything if the CI is tight enough to have
 * excluded something. An interval of ±16pp "contains 0.96" and proves nothing —
 * that is a gate passing while measuring nothing. Every interval claim in this
 * file is therefore checked for width as well as for coverage. */
const MAX_CI = 0.008;                                   // 0.8pp
let inside = 0, widestCi = 0;
for (const [label, stop] of STRATEGIES) {
  const m = measure(stop, ROUNDS, {}, BOARD_DOTS);
  const ci = Z * m.se;
  if (ci > widestCi) widestCi = ci;
  const good = Math.abs(m.rtp - 0.96) <= ci || Math.abs(m.rtp - 0.96) <= 0.0005;
  if (good) inside++;
  console.log('   ' + label.padEnd(40) + m.rtp.toFixed(5).padStart(8) +
    ('  ±' + (ci * 100).toFixed(3) + 'pp').padStart(14) + '   ' + (good ? 'yes' : 'NO'));
}
console.log('');
ok('no strategy beats 96% — not even one that reacts to being tikked',
   inside === STRATEGIES.length, `${inside}/${STRATEGIES.length}`);

ok('every interval above is tight enough to have excluded something',
   widestCi <= MAX_CI, `widest was ±${(widestCi * 100).toFixed(3)}pp, cap ±${(MAX_CI * 100).toFixed(1)}pp`);

/* ── the ladder must also hold with no board limit (i.e. with a relight) ───── */
{
  /* rung 250 takes about 660 dots to reach, comfortably past the 466-dot board,
   * and it is the deepest probe that still affords a meaningful interval in
   * reasonable time. Sized so the CI lands under MAX_CI — a wider one would be
   * a pass that excluded nothing. */
  const target = 250;
  const m = measure((p, r) => p === 'game' && r >= target, 260_000, {}, 1e9);
  const ci = Z * m.se;
  ok('96% still holds past the end of the board (rung ' + target + ', ~660 dots)',
     Math.abs(m.rtp - 0.96) <= ci && ci <= MAX_CI,
     `${m.rtp.toFixed(5)} ±${(ci * 100).toFixed(3)}pp` + (ci > MAX_CI ? '  <- CI TOO WIDE TO MEAN ANYTHING' : ''));
}

/* ── the rope trap is real and is NOT a break ─────────────────────────────── */
console.log('');
console.log('   the run-up rope (Tim: it falls on dot 10 and stays) — a bad deal, by design');
for (const d of [10, 20, 30]) {
  const m = measure((p, r, dd) => p === 'runup' && dd >= d, 120_000, {}, BOARD_DOTS);
  console.log('   leave at dot ' + String(d).padEnd(28) + m.rtp.toFixed(5).padStart(8) +
    '   (walking on is always better)');
}
const early = measure((p, r, d) => p === 'runup' && d >= 10, 200_000, {}, BOARD_DOTS);
ok('leaving early can only LOSE the player money, never gain it',
   early.rtp < 0.96 - 0.01, `dot-10 exit returns ${early.rtp.toFixed(5)}`);

/* ── MUST-FAIL CONTROLS ────────────────────────────────────────────────────── */
console.log('');
console.log('   must-fail controls (each injects a real defect; all three MUST go red)');

/* control 1: the run-up coin is one point too kind */
const c1 = measure((p) => p === 'game', 200_000,
  { runupSurvives: (u) => u * 100n >= 3n * U }, BOARD_DOTS);
ok('CONTROL 1: a 3% run-up (instead of 4%) is caught',
   Math.abs(c1.rtp - 0.96) > Z * c1.se, `pays ${c1.rtp.toFixed(5)} ±${(Z * c1.se * 100).toFixed(3)}pp`);

/* control 2: the ghost tik lands one rung kinder than the martingale solved for */
const c2 = measure((p, r, d) => p === 'game' && d >= 300, 200_000,
  { cutTarget: (g) => Math.min(X.capRung() - 1, X.cutTarget(g) + 1) }, BOARD_DOTS);
ok('CONTROL 2: a tik one rung too kind is caught',
   Math.abs(c2.rtp - 0.96) > Z * c2.se, `pays ${c2.rtp.toFixed(5)} ±${(Z * c2.se * 100).toFixed(3)}pp`);

/* control 3: a real per-dot edge. NOT "sometimes add a dot" — that adds epsilon
 * per ROUND and passes while injecting almost nothing (session 20's dud). This
 * shifts the climb band itself, on every single dot. */
{
  const realOutcomeFor = X.outcomeFor;
  X.outcomeFor = function (u, r) {
    const w = X.outcomeWeights(r);
    const x = u * w.total;
    const edge = (w.total * 4n) / 10000n;                 // +0.04pp of climb, per dot
    if (x < (w.climb + edge) * U) return X.CLIMB;
    if (x < (w.climb + w.cut) * U) return X.CUT;
    return X.BUST;
  };
  const c3 = measure((p, r, d) => p === 'game' && d >= 300, 200_000, {}, BOARD_DOTS);
  X.outcomeFor = realOutcomeFor;
  ok('CONTROL 3: a 0.04pp per-dot climb edge is caught',
     Math.abs(c3.rtp - 0.96) > Z * c3.se, `pays ${c3.rtp.toFixed(5)} ±${(Z * c3.se * 100).toFixed(3)}pp`);
}

/* ── selfCheck must be breakable too ───────────────────────────────────────── */
console.log('');
{
  let threw = false;
  const realLadder = X.LADDER.slice();
  X.LADDER[500] = X.LADDER[500] + 7n;                      // one rung off by 7 bps
  try { X.selfCheck(); } catch (e) { threw = true; }
  for (let i = 0; i < realLadder.length; i++) X.LADDER[i] = realLadder[i];
  ok('CONTROL 4: selfCheck goes red when one ladder rung is nudged by 7 bps', threw);
  let threw2 = false;
  try { X.selfCheck(); } catch (e) { threw2 = true; }
  ok('...and green again once it is put back', !threw2);
}

/* ── shape of a real session, for the record ───────────────────────────────── */
console.log('');
{
  let dieRunup = 0, dieGame = 0, cleared = 0, wholeAt = [], payouts = [], tiks = 0, n = 0;
  const R = 200_000;
  for (let i = 0; i < R; i++) {
    const alive = X.runupSurvives(rnd32());
    const dd = alive ? -1 : X.runupDeathDot(rnd32());
    let dots = 0, rung = 0, t = 0;
    let dead = false;
    while (rung < X.RUNUP_RUNGS) {
      dots++;
      if (!alive && dots === dd) { dead = true; break; }
      const u = rnd32();
      if (u * X.RUNUP_GHOST_DEN < X.RUNUP_GHOST_NUM * U) rung = X.runupCutTarget(rung); else rung++;
    }
    if (dead) { dieRunup++; continue; }
    wholeAt.push(dots);
    let g = 0;
    for (;;) {
      if (dots >= BOARD_DOTS) { cleared++; break; }
      const o = X.outcomeFor(rnd32(), g);
      dots++;
      if (o === X.BUST) { dead = true; break; }
      if (o === X.CUT) { t++; g = X.cutTarget(g); } else g++;
    }
    if (dead) dieGame++; else { payouts.push(val(g)); tiks += t; n++; }
  }
  wholeAt.sort((a, b) => a - b); payouts.sort((a, b) => a - b);
  const q = (a, p) => a[Math.floor(a.length * p)];
  console.log('   a real session (ride the whole board, never cash):');
  console.log('     dies in the run-up      ' + (dieRunup / R * 100).toFixed(2) + '%   <- the entire house edge');
  console.log('     becomes whole           ' + ((1 - dieRunup / R) * 100).toFixed(2) + '%   median on dot ' + q(wholeAt, 0.5) + ', p90 dot ' + q(wholeAt, 0.9));
  console.log('     dies in the game        ' + (dieGame / R * 100).toFixed(1) + '%');
  console.log('     clears the board        ' + (cleared / R * 100).toFixed(1) + '%   median ' + q(payouts, 0.5).toFixed(2) + 'x, p90 ' + q(payouts, 0.9).toFixed(2) + 'x, max ' + payouts[payouts.length - 1].toFixed(2) + 'x');
  console.log('     tiks per surviving run  ' + (tiks / n).toFixed(1));
  ok('4% of rounds die in the run-up, and that is the whole edge',
     Math.abs(dieRunup / R - 0.04) < 0.0015, (dieRunup / R * 100).toFixed(3) + '%');
}

console.log(fails ? `\n${fails} FAILED\n` : '\nall green\n');
process.exit(fails ? 1 : 0);
