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
 * ── WHAT THIS FILE CAN AND CANNOT SEE. READ THIS BEFORE TRUSTING IT. ────────
 * The bust weight is DERIVED as total-climb-cut, so the martingale is an
 * ALGEBRAIC identity. End-to-end RTP is therefore INVARIANT to the ladder, the
 * step, the tik depth, the floor clamp and the cap. However many strategies and
 * however many rounds run below, THIS FILE CAN ONLY MEASURE TWO NUMBERS:
 * LADDER[0] and the 4/100 coin. A mutation sweep proved it — CUT_RUNGS 30->20,
 * the floor clamp, ROPE_DROP_DOT, MAX_WIN_BPS and RUNUP_CUT_RUNGS every one of
 * them walked past a green run of this harness. "14 adversarial strategies all
 * return 96%" is true and nearly vacuous.
 *
 * Everything else is pinned as a LITERAL in js/xlmath.js selfCheck §0, which is
 * exact and needs no sampling. What is left for the Monte Carlo is exactly the
 * two things it can genuinely see, plus the shape of a session. Do not add an
 * RTP strategy here and believe you have tested a design constant.
 *
 *   node _qa-xl-money.mjs [rounds]        (minimum 150,000 — see below)
 */
import { readFileSync } from 'node:fs';

const SRC = readFileSync('js/xlmath.js', 'utf8');
new Function(SRC).call(globalThis);
const X = globalThis.SwoobahXL;

/* Every interval claim below is checked for WIDTH as well as coverage, and a
 * width cap is only honest if the harness actually runs enough rounds to meet
 * it. Below 150k it cannot: the widest per-strategy interval ("ride the whole
 * board") measures ±0.799pp at 150,000 rounds and crosses the 0.8pp cap just
 * under it, at about 149,600, and the "4% die in the run-up" claim needs
 * n >= 0.04*0.96*(2.94/0.0015)^2 = 147,517 for its own interval to fit inside
 * its 0.15pp cap. So a smaller run is REJECTED rather than reported as red —
 * "the gate failed" and "you did not give the gate enough rounds to say
 * anything" are different sentences and this file will not conflate them.
 * (Before this, `node _qa-xl-money.mjs 120000` printed a FAIL on an untouched
 * tree, which trains everyone to ignore the red.) */
const MIN_ROUNDS = 150_000;
const ROUNDS = Number(process.argv[2] || 400_000);
if (!Number.isInteger(ROUNDS) || ROUNDS < MIN_ROUNDS) {
  console.error(`\n  _qa-xl-money: refusing to run ${process.argv[2] || ''} rounds.` +
    `\n  This gate needs at least ${MIN_ROUNDS.toLocaleString('en-US')} rounds for its own` +
    `\n  interval-width assertions to be satisfiable. Try:  node _qa-xl-money.mjs 300000\n`);
  process.exit(2);
}
/* Every sample size below is derived from that one argument, so `node
 * _qa-xl-money.mjs 300000` really does buy twice the power everywhere. Nothing
 * here is hardcoded any more; a hardcoded count is a knob nobody can turn. */
const DEEP_ROUNDS = ROUNDS * 2;      // the past-the-board probe: deepest, noisiest
const ROPE_ROUNDS = ROUNDS;
const CONTROL_ROUNDS = ROUNDS;
const SESSION_ROUNDS = ROUNDS;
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
    /* the resolver is a HOOK, never a reassignment: SwoobahXL is frozen, and a
     * control that patched the live module would be patching the thing every
     * other claim in this file is measuring. */
    const o = (mut.outcomeFor || X.outcomeFor)(rnd32(), g);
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
  /* Coverage only. There used to be a second clause here — `|| Math.abs(m.rtp -
   * 0.96) <= 0.0005` — an unconditional 5-basis-point pass. It capped this
   * gate's sensitivity FOREVER: no number of rounds could ever make the harness
   * able to see a 4bp defect, which is precisely the class MAX_CI was added to
   * fix. An escape hatch next to a width cap cancels the width cap. */
  const good = Math.abs(m.rtp - 0.96) <= ci;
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
   * reasonable time. It is the noisiest claim in the file, so it gets 2x the
   * rounds — at the 150k floor that is 300k here, which lands the interval near
   * ±0.63pp, inside MAX_CI. A wider one would be a pass that excluded nothing. */
  const target = 250;
  const m = measure((p, r) => p === 'game' && r >= target, DEEP_ROUNDS, {}, 1e9);
  const ci = Z * m.se;
  ok('96% still holds past the end of the board (rung ' + target + ', ~660 dots)',
     Math.abs(m.rtp - 0.96) <= ci && ci <= MAX_CI,
     `${m.rtp.toFixed(5)} ±${(ci * 100).toFixed(3)}pp over ${DEEP_ROUNDS.toLocaleString('en-US')}` +
     (ci > MAX_CI ? '  <- CI TOO WIDE TO MEAN ANYTHING' : ''));
}

/* ── the rope trap is real and is NOT a break ─────────────────────────────── */
console.log('');
console.log('   the run-up rope (Tim: it falls on dot ' + X.ROPE_DROP_DOT + ' and stays) — a bad deal, by design');
/* NOTE the exit dot is READ FROM THE MODULE, X.ROPE_DROP_DOT — it used to be a
 * hardcoded 10 here, so moving the rope in xlmath.js did not move this
 * measurement by one round and the mutation walked past. */
let early = null;
for (const d of [X.ROPE_DROP_DOT, X.ROPE_DROP_DOT + 10, X.ROPE_DROP_DOT + 20]) {
  const m = measure((p, r, dd) => p === 'runup' && dd >= d, ROPE_ROUNDS, {}, BOARD_DOTS);
  if (early === null) early = m;
  console.log('   leave at dot ' + String(d).padEnd(28) + m.rtp.toFixed(5).padStart(8) +
    '   (walking on is always better)');
}
/* THE OLD ASSERTION WAS `early.rtp < 0.96 - 0.01`. It passes for ANYTHING from
 * 0.00 to 0.95 — it cannot tell 0.2299x from 0.94x, so it could not see the
 * rope move from dot 10 to dot 25 (which pays about 0.55x). A one-sided test
 * with a 71-percentage-point gap between the claim and the truth is not a
 * measurement.
 *
 * The design number is exact and derivable: at dot 10 the sealed coin has had
 * 55/820 of its weight, so 0.26829% of rounds are already dead, and ten dots of
 * 2%-tik walking leave the meter at 0.025 * 9.220468 rungs. That is
 * 0.99731707 * 0.23051170 = 0.22989325, which is the 0.2299 in HANDOFF §21.7.
 * Pinned as a literal with a real two-sided interval AND a width cap, so this
 * line now fails if the rope moves, if the run-up step moves, if the run-up tik
 * moves, or if the death weighting stops being linear. */
const ROPE_EXIT_X = 0.2299;                       // HANDOFF §21.7, exact 0.22989325
const ropeCi = Z * early.se;
ok(`the rope is a trap: leaving on dot ${X.ROPE_DROP_DOT} returns ${ROPE_EXIT_X}, not your stake`,
   Math.abs(early.rtp - ROPE_EXIT_X) <= ropeCi && ropeCi <= 0.001 && early.rtp < 0.96,
   `dot-${X.ROPE_DROP_DOT} exit returns ${early.rtp.toFixed(5)} ±${(ropeCi * 100).toFixed(3)}pp` +
   (ropeCi > 0.001 ? '  <- CI TOO WIDE' : ''));

/* ── MUST-FAIL CONTROLS ────────────────────────────────────────────────────── */
console.log('');
console.log('   must-fail controls (each injects a real defect through a scoped hook; all MUST go red)');

/* control 1: the run-up coin is one point too kind */
const c1 = measure((p) => p === 'game', CONTROL_ROUNDS,
  { runupSurvives: (u) => u * 100n >= 3n * U }, BOARD_DOTS);
ok('CONTROL 1: a 3% run-up (instead of 4%) is caught',
   Math.abs(c1.rtp - 0.96) > Z * c1.se, `pays ${c1.rtp.toFixed(5)} ±${(Z * c1.se * 100).toFixed(3)}pp`);

/* control 2: the ghost tik lands one rung kinder than the martingale solved for */
const c2 = measure((p, r, d) => p === 'game' && d >= 300, CONTROL_ROUNDS,
  { cutTarget: (g) => Math.min(X.capRung() - 1, X.cutTarget(g) + 1) }, BOARD_DOTS);
ok('CONTROL 2: a tik one rung too kind is caught',
   Math.abs(c2.rtp - 0.96) > Z * c2.se, `pays ${c2.rtp.toFixed(5)} ±${(Z * c2.se * 100).toFixed(3)}pp`);

/* control 3: a real per-dot edge. NOT "sometimes add a dot" — that adds epsilon
 * per ROUND and passes while injecting almost nothing (session 20's dud). This
 * shifts the climb band itself, on every single dot.
 *
 * It used to do that by reassigning X.outcomeFor. SwoobahXL is frozen now, so
 * that would throw — and it should: a control that edits the live money module
 * leaves the defect installed for every later claim if anything between the
 * patch and the restore throws. It is a `mut` hook like the other two, scoped
 * to one measure() call and unable to escape it. */
{
  const patched = (u, r) => {
    const w = X.outcomeWeights(r);
    const x = u * w.total;
    const edge = (w.total * 4n) / 10000n;                 // +0.04pp of climb, per dot
    if (x < (w.climb + edge) * U) return X.CLIMB;
    if (x < (w.climb + w.cut) * U) return X.CUT;
    return X.BUST;
  };
  const c3 = measure((p, r, d) => p === 'game' && d >= 300, CONTROL_ROUNDS,
    { outcomeFor: patched }, BOARD_DOTS);
  ok('CONTROL 3: a 0.04pp per-dot climb edge is caught',
     Math.abs(c3.rtp - 0.96) > Z * c3.se, `pays ${c3.rtp.toFixed(5)} ±${(Z * c3.se * 100).toFixed(3)}pp`);
  /* and the freeze itself is a claim, so it gets a control too */
  let frozen = false;
  try { X.outcomeFor = patched; } catch (e) { frozen = true; }
  ok('CONTROL 3b: the money surface is frozen — the live module cannot be patched',
     frozen && X.outcomeFor !== patched, 'SwoobahXL.outcomeFor is read-only');
}

/* ── selfCheck must be breakable too ─────────────────────────────────────────
 *
 * NEW MECHANISM. This used to write to X.LADDER[500] and call X.selfCheck().
 * That is no longer possible (LADDER is frozen) and it was never the right
 * shape anyway: a bad constant SHIPS IN THE SOURCE, it does not appear at
 * runtime, and an in-place patch that throws halfway leaves the live module
 * corrupted for every claim after it. Each control below compiles a MUTATED
 * COPY OF THE SOURCE into its own sandbox object and requires the module to
 * refuse to load. Nothing touches the real X, and nothing touches the file.
 *
 * These eight are not decoration. SIX of them — the tik depth, the floor clamp,
 * the rope, the cap, the run-up tik depth and the step — walked straight past
 * every RTP measurement in this file, because the derived bust weight makes RTP
 * blind to all of them (see the header). They are the reason selfCheck §0
 * exists, and this is the proof that §0 actually fires. */
console.log('');
console.log('   selfCheck controls (each compiles a defective MODULE; all eight MUST refuse to load)');
{
  const loadMutated = (find, replace) => {
    if (SRC.indexOf(find) < 0) throw new Error('control: anchor not found -> ' + find.slice(0, 40));
    if (SRC.split(find).length > 2) throw new Error('control: anchor is ambiguous -> ' + find.slice(0, 40));
    const sandbox = {};
    new Function(SRC.replace(find, replace)).call(sandbox);
    return sandbox.SwoobahXL;
  };
  /* the module must refuse with ITS OWN error. A TypeError or a broken anchor
   * is not a catch — it is this control failing to inject anything, which is
   * exactly the dud that shipped in session 20. */
  const mustRefuse = (name, find, replace) => {
    let msg = '';
    try { loadMutated(find, replace); } catch (e) { msg = String(e.message); }
    ok(name, msg.indexOf('swoobah-xl:') === 0,
       msg ? msg.slice(0, 78) : 'LOADED CLEAN — the defect walked past selfCheck');
  };

  mustRefuse('CONTROL 4: one ladder rung nudged by 7 bps',
    '    return Object.freeze(L);', '    L[500] = L[500] + 7n;\n    return Object.freeze(L);');
  mustRefuse('CONTROL 5: a ghost tik costs 20 rungs instead of 30',
    'var CUT_RUNGS = 30;', 'var CUT_RUNGS = 20;');
  mustRefuse('CONTROL 6: the floor clamp returns rung 1 instead of rung 0',
    '    return rung <= CUT_RUNGS ? 0 : rung - CUT_RUNGS;',
    '    return rung <= CUT_RUNGS ? 1 : rung - CUT_RUNGS;');
  mustRefuse('CONTROL 7: the game step is +0.50% a dot instead of +0.35%',
    'var STEP_NUM = 10035n', 'var STEP_NUM = 10050n');
  mustRefuse('CONTROL 8: the rope falls on dot 25 instead of dot 10',
    'var ROPE_DROP_DOT = 10;', 'var ROPE_DROP_DOT = 25;');
  mustRefuse('CONTROL 9: the cap is 4000x instead of 5000x',
    'var MAX_WIN_BPS = 50000000n;', 'var MAX_WIN_BPS = 40000000n;');
  mustRefuse('CONTROL 10: a run-up monster costs 2 rungs instead of 4',
    'var RUNUP_CUT_RUNGS = 4;', 'var RUNUP_CUT_RUNGS = 2;');
  mustRefuse('CONTROL 11: the bottom-rung Buster is softened by 0.10pp',
    '    if (bust <= 0n) {',
    '    if (rung === 0) { var eg = total / 1000n; climb += eg; bust -= eg; }\n    if (bust <= 0n) {');

  let threw2 = false, why2 = '';
  try { X.selfCheck(); } catch (e) { threw2 = true; why2 = e.message; }
  ok('...and the real module is still green', !threw2, why2);
}

/* ── shape of a real session, for the record ───────────────────────────────── */
console.log('');
{
  let dieRunup = 0, dieGame = 0, cleared = 0, wholeAt = [], payouts = [], tiks = 0, n = 0;
  const R = SESSION_ROUNDS;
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
  /* the same discipline as every other interval in this file: coverage AND
   * width. `< 0.0015` alone was a bare tolerance with no stated power — at
   * 60k rounds it would have passed while the estimate's own 99.6% interval was
   * ±0.23pp wide, i.e. while it could not tell 4% from 4.2%. The width cap is
   * what MIN_ROUNDS is sized against. */
  const pDie = dieRunup / R, dieCi = Z * Math.sqrt(pDie * (1 - pDie) / R);
  ok('4% of rounds die in the run-up, and that is the whole edge',
     Math.abs(pDie - 0.04) <= dieCi && dieCi <= 0.0015,
     (pDie * 100).toFixed(3) + '% ±' + (dieCi * 100).toFixed(3) + 'pp' +
     (dieCi > 0.0015 ? '  <- CI TOO WIDE' : ''));
}

console.log(fails ? `\n${fails} FAILED\n` : '\nall green\n');
process.exit(fails ? 1 : 0);
