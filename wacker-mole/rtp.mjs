/* WACKER MOLE — RTP VERIFICATION.
 *
 *   node rtp.mjs             default 200,000 rounds per policy
 *   node rtp.mjs 2000000     2M rounds per policy (slow, use before a ship)
 *
 * Three bodies of evidence, weakest last:
 *
 *  A. EXHAUSTIVE (the real evidence). For a wide grid of (bank, tier) pairs,
 *     every possible draw u in [0,T) is enumerated and the survivors counted.
 *     The count must equal the bank exactly. This is what ties the resolution
 *     code to the published chance — no sampling, no algebra, no tolerance.
 *
 *  B. ANALYTIC. The telescoping identity P(reach X) = B0/X, checked as an
 *     integer cross-multiplication on every route the tiers can build.
 *
 *  C. MONTE CARLO (corroboration only). Adversarial policies play the WHOLE
 *     machine — dealer, skips, cap, settlement — and each must land within
 *     three standard errors of 0.96. A policy that drifts means the design,
 *     not the sample, is wrong.
 *
 * A policy that beats 0.96 is not a bug to be tuned away. It would mean the
 * martingale is broken, and the game would have to be redesigned.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
new Function(readFileSync(join(here, 'js', 'math.js'), 'utf8')).call(globalThis);
new Function(readFileSync(join(here, 'js', 'round.js'), 'utf8')).call(globalThis);
const M = globalThis.WackerMath;
const R = globalThis.WackerRound;

const ROUNDS = Number(process.argv[2] || 200_000);
const STAKE = 1n * M.UNITS_PER_COIN;
const BEAT_CAP = 4000;          // safety stop; a forced collect is EV-neutral

let fails = 0;
const pass = (name, note) => console.log('  ✓ ' + name.padEnd(52) + (note || ''));
const fail = (name, note) => { fails++; console.log('  ✗ ' + name.padEnd(52) + (note || '')); };

/* ══ A. EXHAUSTIVE ═══════════════════════════════════════════════════════ */
console.log('\n════ A. EXHAUSTIVE — every draw enumerated, no sampling ════\n');

{
  const banks = [96n, 97n, 103n, 124n, 192n, 480n, 1000n, 2400n, 9999n, 49999n];
  let pairs = 0, draws = 0n, worst = null;
  for (const bank of banks) {
    for (const t of M.TIERS) {
      const T = M.offerTarget(bank, t);
      let lived = 0n, paid = 0n;
      for (let u = 0n; u < T; u++) {
        if (M.whackSurvives(bank, T, u)) { lived++; paid += T; }
      }
      pairs++; draws += T;
      if (lived !== bank) worst = `${t.id} from ${bank}: ${lived} survivors, expected ${bank}`;
      if (paid !== bank * T) worst = `${t.id} from ${bank}: EV sum ${paid} != ${bank * T}`;
    }
  }
  if (worst) fail('survivor count == bank, for every enumerated draw', worst);
  else pass('survivor count == bank, for every enumerated draw',
    `${pairs} (bank,tier) pairs · ${draws} draws enumerated`);
}

{
  // The whole point restated as money: over every draw, the average bank after
  // the whack equals the bank before it. Enumerated, per pair, exactly.
  let bad = null, n = 0;
  for (const bank of [96n, 251n, 4999n]) {
    for (const t of M.TIERS) {
      const T = M.offerTarget(bank, t);
      let sum = 0n;
      for (let u = 0n; u < T; u++) sum += M.whackSurvives(bank, T, u) ? T : 0n;
      n++;
      if (sum !== bank * T) bad = `${t.id} from ${bank}`;
    }
  }
  if (bad) fail('average bank after a whack == bank before it', bad);
  else pass('average bank after a whack == bank before it', `${n} pairs, exact`);
}

/* ══ B. ANALYTIC ═════════════════════════════════════════════════════════ */
console.log('\n════ B. ANALYTIC — the telescoping identity, in integers ════\n');

{
  // Every route the tier set can build, up to depth 6, breadth-first.
  let frontier = [{ bank: M.START_CMUL, num: 1n, den: 1n }];
  let checked = 0, bad = null;
  for (let depth = 0; depth < 6; depth++) {
    const next = [];
    for (const node of frontier) {
      for (const t of M.TIERS) {
        const T = M.offerTarget(node.bank, t);
        if (T === null) continue;
        const num = node.num * node.bank, den = node.den * T;
        // P(reach T along this route) = num/den must equal START/T
        if (num * T !== den * M.START_CMUL) bad = `route to ${T} at depth ${depth}`;
        checked++;
        if (next.length < 4000) next.push({ bank: T, num, den });
      }
    }
    frontier = next;
  }
  if (bad) fail('P(reach X) == B0/X on every route', bad);
  else pass('P(reach X) == B0/X on every route', `${checked} routes to depth 6`);
}

{
  const capP = { num: M.START_CMUL, den: M.MAX_WIN_CMUL };
  pass('P(a never-collect run reaches the cap)',
    `${capP.num}/${capP.den} = ${M.formatPct(capP.num, capP.den)} — 1 in ${(Number(capP.den) / Number(capP.num)).toFixed(0)}, every route`);
}

/* ══ C. MONTE CARLO ══════════════════════════════════════════════════════
 *
 * WHAT THIS SECTION CAN AND CANNOT SEE — read before trusting a row.
 *
 * The realised-RTP mean is a WEAK instrument for a policy whose payout mass
 * sits in a rare tail. "only whacks when MAD is up" pays 0.96 on average with
 * ~all of that carried by a 1-in-5208 cap hit: at 20k rounds the sample can
 * easily contain zero of them, and then the SAMPLE standard error is tiny for
 * exactly the reason the mean is wrong. A gate built on it reports DRIFT on a
 * correct game — which is worse than no gate, because it trains you to ignore
 * it. (Same trap as the instrument that returned one number for ten drawings.)
 *
 * So the sharp gate here is NOT the mean. It is:
 *
 *   C1 chance calibration — every whack anyone made, pooled: did the published
 *      chance B/T predict the realised survival rate? Millions of Bernoullis,
 *      so the interval is tight, and it fails on any off-by-one or RNG bias.
 *   C2 cap rate — for never-collect policies the whole distribution is known
 *      (all mass at the cap), so the cap COUNT is a sharp Poisson test.
 *   C4 settlement conservation — every unit paid is traceable to a bank.
 *
 * C3 prints the realised RTP because it is what a human wants to see, and
 * marks a row `tail-limited` when one single round carries more than a fifth
 * of the total payout. A tail-limited row is not evidence either way; it is
 * gated by C1 and C2 instead.
 */
console.log(`\n════ C. MONTE CARLO — ${ROUNDS.toLocaleString('en-US')} rounds per policy ════\n`);

const lowest = r => r.offers.reduce((a, b) => (b.target < a.target ? b : a));
const highest = r => r.offers.reduce((a, b) => (b.target > a.target ? b : a));

const POLICIES = [
  ['nudge · never collect', r => ({ a: 'whack', hole: lowest(r).hole })],
  ['nudge · collect at 2x', r => (r.bank >= 200n ? { a: 'collect' } : { a: 'whack', hole: lowest(r).hole })],
  ['nudge · collect at 10x', r => (r.bank >= 1000n ? { a: 'collect' } : { a: 'whack', hole: lowest(r).hole })],
  ['greedy · never collect', r => ({ a: 'whack', hole: highest(r).hole })],
  ['greedy · one whack then collect', r => (r.beat >= 1 ? { a: 'collect' } : { a: 'whack', hole: highest(r).hole })],
  ['alternating hi/lo · collect at 50x', r => (r.bank >= 5000n ? { a: 'collect' }
    : { a: 'whack', hole: (r.beat % 2 ? highest(r) : lowest(r)).hole })],
  ['skip 5, then nudge · collect at 3x', (r, rng) => (r.beat < 5 ? { a: 'skip' }
    : r.bank >= 300n ? { a: 'collect' } : { a: 'whack', hole: lowest(r).hole })],
  ['menu reader · only whacks when MAD is up', r => {
    const mad = r.offers.find(o => o.tier === 'mad');
    if (!mad) return r.beat > 40 ? { a: 'collect' } : { a: 'skip' };
    return { a: 'whack', hole: mad.hole };
  }],
  ['superstitious · always the lowest hole', r => (r.bank >= 400n ? { a: 'collect' }
    : { a: 'whack', hole: r.offers.reduce((a, b) => (b.hole < a.hole ? b : a)).hole })],
  ['coin-flip actions', (r, rng) => {
    const d = Number(rng.uniformBelow(8n));
    if (d === 0) return { a: 'collect' };
    if (d === 1) return { a: 'skip' };
    return { a: 'whack', hole: r.offers[Number(rng.uniformBelow(BigInt(r.offers.length)))].hole };
  }],
  ['never plays · 20 skips then collect', r => (r.beat < 20 ? { a: 'skip' } : { a: 'collect' })],
];

/* pooled calibration accumulators (C1) */
const calAll = { n: 0, expected: 0, lived: 0, varSum: 0 };
const calTier = {};
for (const t of M.TIERS) calTier[t.id] = { n: 0, expected: 0, lived: 0, varSum: 0 };

/* conservation accumulators (C4) */
let paidTotal = 0n, owedTotal = 0n, paidWhileBusted = 0n, overCap = 0;

const rows = [];
for (let pi = 0; pi < POLICIES.length; pi++) {
  const [name, fn] = POLICIES[pi];
  const meta = new M.Rng(M.seedFromString('policy' + pi));
  let sum = 0, sumUnits = 0, sumsq = 0, maxWin = 0, busts = 0, capHits = 0, neverCollect = true;
  for (let i = 0; i < ROUNDS; i++) {
    const rd = new R.Round({ seed: (BigInt(pi) << 40n) ^ BigInt(i), stakeUnits: STAKE, lean: true });
    let guard = 0;
    while (rd.status === 'live') {
      if (guard++ > BEAT_CAP) { rd.collect('guard'); break; }
      const act = fn(rd, meta);
      if (act.a === 'collect') { neverCollect = false; rd.collect(); }
      else if (act.a === 'skip') rd.skip();
      else {
        const offer = rd.offerAt(act.hole);
        const p = Number(rd.bank) / Number(offer.target);
        const res = rd.whack(act.hole);
        for (const acc of [calAll, calTier[offer.tier]]) {
          acc.n++; acc.expected += p; acc.varSum += p * (1 - p);
          if (res.survived) acc.lived++;
        }
      }
    }
    if (rd.bank >= M.MAX_WIN_CMUL) capHits++;
    /* Accumulate the money in INTEGER UNITS, not coins. Summing 150k copies of
     * 0.96 in binary floating point drifts by more than the zero-variance
     * tolerance below, which made the exact policy ("20 skips then collect",
     * every round paying identically) report DRIFT at 96.0000% ± 0.0000% — a
     * failure invented entirely by the accumulator. payoutUnits are integers and
     * stay exact in a double well past any N this harness runs (max realistic
     * total ~1e12 vs 2^53 ~9e15). Coins are used only for the variance term,
     * where a last-bit wobble cannot matter. */
    const x = Number(rd.payoutUnits) / Number(M.UNITS_PER_COIN);
    sumUnits += Number(rd.payoutUnits);
    sum += x; sumsq += x * x;
    if (x > maxWin) maxWin = x;
    if (rd.status === 'busted') { busts++; paidWhileBusted += rd.payoutUnits; }
    if (rd.bank > M.MAX_WIN_CMUL) overCap++;
    paidTotal += rd.payoutUnits;
    owedTotal += M.settleUnits(STAKE, rd.status === 'busted' ? 0n : rd.bank);
  }
  const mean = sumUnits / ROUNDS / Number(M.UNITS_PER_COIN);
  const varr = Math.max(0, sumsq / ROUNDS - mean * mean);
  const se3 = 3 * Math.sqrt(varr / ROUNDS);
  const tailLimited = sum > 0 && maxWin / sum > 0.2;
  rows.push({ name, mean, se3, maxWin, busts, capHits, neverCollect, tailLimited });
}

/* A ROW ONLY GETS A VOTE IF THE SAMPLE CAN SUPPORT ONE — and there are TWO
 * different ways it cannot, which is why one test is not enough.
 *
 *   TOO WIDE. The coin-flip policy read 76.5% ±24.7 at 20k (pass), 75.5% ±17.4
 *   at 30k (FAIL), 89.4% ±14.6 at 300k (pass). Nothing about the game changed;
 *   the interval simply cannot distinguish 96% from 76%, so the row was voting
 *   on noise. Caught by: 3·SE > RESOLVE_PP.
 *
 *   TOO NARROW, FOR THE WRONG REASON. "Only whacks when MAD is up" reads
 *   0.09% ±0.24 — a tiny interval around a badly wrong mean, because ~all of its
 *   EV rides on a 1-in-5208 cap hit that simply did not occur in the sample. The
 *   SE is small BECAUSE the tail is missing. A width test alone waves this
 *   through and fails the build on a correct game. Caught by: one round carrying
 *   more than a fifth of the whole policy's payout.
 *
 * Rows failing either test are printed, labelled, and NOT gated — they are
 * covered by C1/C2/C4, which stay sharp for every policy. This loses no
 * detection: a real mispricing shows in C1 calibration over millions of
 * Bernoullis long before a heavy-tailed mean would notice it. */
const RESOLVE_PP = 0.05;

console.log('   policy                                 RTP        3·SE      max win   busts');
for (const r of rows) {
  const line = '   ' + r.name.padEnd(38) +
    (r.mean * 100).toFixed(4).padStart(8) + '%  ±' + (r.se3 * 100).toFixed(4).padStart(7) + '%  ' +
    r.maxWin.toFixed(2).padStart(9) + '  ' + ((r.busts / ROUNDS) * 100).toFixed(2).padStart(6) + '%';
  if (r.se3 > RESOLVE_PP || r.tailLimited) {
    const why = r.tailLimited ? (r.se3 > RESOLVE_PP ? 'under-resolved + tail-limited' : 'tail-limited')
                              : 'under-resolved';
    console.log(line + '   ' + why + ' — not gated');
    continue;
  }
  const ok = Math.abs(r.mean - 0.96) <= Math.max(r.se3, 1e-12);
  if (ok) console.log(line);
  else { fails++; console.log(line + '   ← DRIFT'); }
}

/* ── C1. chance calibration — the sharp one ─────────────────────────────── */
console.log('\n   ── C1 chance calibration: did B/T predict what actually happened? ──\n');
console.log('   tier        whacks     predicted      observed        z');
let calBad = false;
for (const t of M.TIERS.concat([{ id: '_all', label: 'ALL' }])) {
  const a = t.id === '_all' ? calAll : calTier[t.id];
  if (!a.n) continue;
  const sd = Math.sqrt(a.varSum);
  const z = sd > 0 ? (a.lived - a.expected) / sd : 0;
  if (Math.abs(z) > 4) { calBad = true; fails++; }
  console.log('   ' + t.label.padEnd(9) + String(a.n).padStart(9) + '  ' +
    a.expected.toFixed(1).padStart(12) + '  ' + String(a.lived).padStart(12) + '  ' +
    z.toFixed(2).padStart(7) + (Math.abs(z) > 4 ? '   ← MISCALIBRATED' : ''));
}
if (!calBad) console.log('\n   all |z| <= 4 — the published chance is the chance the engine deals.');

/* ── C2. cap rate for the never-collect policies ────────────────────────── */
console.log('\n   ── C2 cap rate: known distribution, so a sharp Poisson test ──\n');
const lambda = ROUNDS * Number(M.START_CMUL) / Number(M.MAX_WIN_CMUL);
for (const r of rows.filter(x => x.neverCollect)) {
  const dev = Math.abs(r.capHits - lambda) / Math.sqrt(lambda);
  const bad = dev > 4;
  if (bad) fails++;
  console.log('   ' + r.name.padEnd(38) + String(r.capHits).padStart(6) + ' caps   expected ' +
    lambda.toFixed(2).padStart(8) + '   ' + dev.toFixed(2) + '·√λ' + (bad ? '   ← OFF' : ''));
}

/* ── C4. settlement conservation ────────────────────────────────────────── */
console.log('\n   ── C4 settlement conservation ──\n');
if (paidTotal !== owedTotal) { fails++; console.log('   ✗ paid ' + paidTotal + ' != owed ' + owedTotal); }
else console.log('   ✓ every unit paid traces to a terminal bank      ' + M.formatUnits(paidTotal) + ' paid');
if (paidWhileBusted !== 0n) { fails++; console.log('   ✗ a busted round paid ' + paidWhileBusted); }
else console.log('   ✓ no busted round paid anything');
if (overCap !== 0) { fails++; console.log('   ✗ ' + overCap + ' rounds finished above the cap'); }
else console.log('   ✓ no round finished above the cap');

console.log('\n  Every policy above is a different game to play and the same game to');
console.log('  price. The mean is the readable evidence; C1 is the sharp one.\n');

console.log(fails === 0 ? '  rtp: ALL PASS\n' : '  rtp: ' + fails + ' FAILED\n');
process.exit(fails === 0 ? 0 : 1);
