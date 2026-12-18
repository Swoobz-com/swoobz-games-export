/* WACKER MOLE — THE GATE.
 *
 *   node validate.mjs            checks + mutation self-test
 *   node validate.mjs --quick    checks only
 *
 * Two halves, and the second one is the point.
 *
 *   PART 1  the property checks.
 *   PART 2  the same checks run against DELIBERATELY BROKEN copies of the
 *           engine. Each mutation is a one-line edit a tired person could
 *           plausibly make. Every one of them must turn this gate red.
 *
 * Part 2 exists because a green gate is worthless until you have shown what
 * turns it red. A gate that stays green through a large change to the very
 * thing it guards is not evidence of correctness — it is evidence that the
 * gate is blind to its own subject, and it is worse than no gate because it
 * is trusted. So: any check added here should arrive with the mutation that
 * kills it, or it is decoration.
 *
 * HONEST LIMIT, stated rather than hidden: the rejection loop in uniformBelow
 * defends against modulo bias that, at a 64-bit stream and n < 2^32, is on the
 * order of 1e-14 per draw and is NOT detectable by any sample this gate could
 * afford. It is caught here by an INJECTED stream instead (M8) — a targeted
 * unit test, not a statistical one. Do not read M8 going red as evidence that
 * sampling would have found it.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const MATH_SRC = readFileSync(join(here, 'js', 'math.js'), 'utf8');
const ROUND_SRC = readFileSync(join(here, 'js', 'round.js'), 'utf8');
const QUICK = process.argv.includes('--quick');

function loadEngine(mathSrc, roundSrc) {
  const sandbox = {};
  new Function('globalThis', 'window', mathSrc).call(sandbox, sandbox, undefined);
  new Function('globalThis', 'window', roundSrc).call(sandbox, sandbox, undefined);
  return { M: sandbox.WackerMath, R: sandbox.WackerRound };
}

const assert = (cond, msg) => { if (!cond) throw new Error(msg); };

/* ════════════════════════════════════════════════════════════════════════
   THE CHECKS. Each returns a note on success and throws on failure.
   ════════════════════════════════════════════════════════════════════════ */
const CHECKS = [

['every draw of every offer resolves as published', ({ M }) => {
  let pairs = 0;
  for (const bank of [96n, 97n, 100n, 137n, 999n, 12345n, 499999n]) {
    for (const t of M.TIERS) {
      const T = M.offerTarget(bank, t);
      let lived = 0n;
      for (let u = 0n; u < T; u++) if (M.whackSurvives(bank, T, u)) lived++;
      assert(lived === bank, `${t.id} from ${bank}: ${lived} survivors, published ${bank}/${T}`);
      pairs++;
    }
  }
  return `${pairs} pairs enumerated exhaustively`;
}],

['the published chance is the resolution rule', ({ M }) => {
  for (const bank of [96n, 251n, 40000n]) {
    for (const t of M.TIERS) {
      const T = M.offerTarget(bank, t);
      const c = M.chance(bank, T);
      assert(c.num === bank && c.den === T, `chance() disagrees with the target at ${t.id}/${bank}`);
      // the boundary draws are where an off-by-one lives
      assert(M.whackSurvives(bank, T, bank - 1n) === true, 'the last surviving draw did not survive');
      assert(M.whackSurvives(bank, T, bank) === false, 'the first fox draw survived');
    }
  }
  return 'boundary draws u=B-1 and u=B checked at 15 pairs';
}],

['every offer advances the bank and never passes the cap', ({ M }) => {
  for (const bank of [96n, 97n, 100n, 251n, 4999n, 250000n, 499998n, 499999n]) {
    for (const t of M.TIERS) {
      const T = M.offerTarget(bank, t);
      assert(T !== null, `no offer below the cap at ${bank}`);
      assert(T > bank, `${t.id} offered ${T} from ${bank} — not a rung`);
      assert(T <= M.MAX_WIN_CMUL, `${t.id} offered ${T}, past the cap`);
    }
  }
  assert(M.offerTarget(M.MAX_WIN_CMUL, M.TIERS[0]) === null, 'still offering at the cap');
  return '8 banks × 5 tiers';
}],

['P(reach X) = B0/X on every route to depth 6', ({ M }) => {
  let frontier = [{ bank: M.START_CMUL, num: 1n, den: 1n }], checked = 0;
  for (let d = 0; d < 6; d++) {
    const next = [];
    for (const node of frontier) {
      for (const t of M.TIERS) {
        const T = M.offerTarget(node.bank, t);
        if (T === null) continue;
        const num = node.num * node.bank, den = node.den * T;
        assert(num * T === den * M.START_CMUL, `telescope broke reaching ${T}`);
        checked++;
        if (next.length < 3000) next.push({ bank: T, num, den });
      }
    }
    frontier = next;
  }
  return `${checked} routes`;
}],

['settlement floors toward the house, never away', ({ M }) => {
  assert(M.settleUnits(10n * M.UNITS_PER_COIN, 195n) === 19500000n, 'clean case drifted');
  assert(M.settleUnits(1000001n, 133n) === 1330001n, 'truncation drifted');
  assert(M.settleUnits(1n, 96n) === 0n, 'sub-unit did not floor to zero');
  assert(M.settleUnits(99n, 101n) === 99n, 'floor drifted at 1.01x');
  assert(M.settleUnits(0n, 500000n) === 0n, 'zero stake paid something');
  // exhaustive over a small grid: never pay more than the exact rational value
  for (let s = 1n; s <= 400n; s++) {
    for (const b of [96n, 101n, 137n, 199n, 2503n]) {
      const paid = M.settleUnits(s, b);
      assert(paid * 100n <= s * b, `overpaid at stake ${s} bank ${b}`);
      assert((paid + 1n) * 100n > s * b, `underpaid by more than a unit at ${s}/${b}`);
    }
  }
  return '2000 stake×bank settlements bounded exactly';
}],

['a dealt beat is well formed, always', ({ M, R }) => {
  let beats = 0;
  for (let s = 0; s < 250; s++) {
    const rd = new R.Round({ seed: 'wf' + s });
    for (let k = 0; k < 10 && rd.status === 'live'; k++) {
      const o = rd.offers;
      assert(o.length === rd.offersPerBeat, `dealt ${o.length} offers`);
      assert(new Set(o.map(x => x.hole)).size === o.length, 'two crew in one hole');
      assert(new Set(o.map(x => x.tier)).size === o.length, 'the same tier twice in one beat');
      assert(o.some(x => M.LOW_TIERS.includes(x.tier)), 'a beat with no cautious move');
      for (const x of o) {
        assert(x.hole >= 0 && x.hole < rd.holes, 'offer outside the board');
        assert(x.target > rd.bank, 'offer does not advance the bank');
        assert(x.chanceNum === rd.bank && x.chanceDen === x.target, 'offer chance is not B/T');
      }
      beats++;
      rd.skip();
    }
  }
  return `${beats} beats`;
}],

['skipping costs nothing and reveals nothing', ({ M, R }) => {
  const a = new R.Round({ seed: 'sk' });
  const bank0 = a.bank, resolveDraws0 = a.rngResolve.draws;
  for (let i = 0; i < 200; i++) a.skip();
  assert(a.bank === bank0, 'a skip moved the bank');
  assert(a.rngResolve.draws === resolveDraws0, 'a skip consumed a resolution draw');
  assert(a.status === 'live', 'a skip ended the round');
  // and a skipped beat cannot change what the resolver will do next
  const b = new R.Round({ seed: 'sk' });
  for (let i = 0; i < 7; i++) b.skip();
  assert(a.rngResolve.state === b.rngResolve.state, 'skips desynchronised the resolver');
  return '200 skips';
}],

['the offer stream and the resolve stream are separate', ({ M, R }) => {
  // NOTE ON THE INSTRUMENT: this cannot be tested on the live rng objects. The
  // constructor deals a beat, so rngOffers has already advanced and its state
  // differs from rngResolve even when the two are the SAME stream. The first
  // version of this check did exactly that and passed a shared-stream engine.
  // Test the published seeds and the sequences they generate instead.
  let same = 0, seqSame = 0;
  for (let s = 0; s < 400; s++) {
    const r = new R.Round({ seed: 'x' + s });
    if (r.seedOffers === r.seedResolve) same++;
    const a = new M.Rng(r.seedOffers), b = new M.Rng(r.seedResolve);
    let identical = true;
    for (let i = 0; i < 8; i++) if (a.next64() !== b.next64()) { identical = false; break; }
    if (identical) seqSame++;
  }
  assert(same === 0, `${same} seeds where both streams start from the same state`);
  assert(seqSame === 0, `${seqSame} seeds where the two streams generate the same sequence`);
  return '400 seeds, seeds and first 8 outputs both distinct';
}],

['the house edge is 96%, asserted in money and not in multipliers', ({ M }) => {
  // Everything else here is relative to START_CMUL, so nothing else would
  // notice if the start bank moved. This is the check that names the number.
  assert(M.START_CMUL === 96n, `start bank is ${M.START_CMUL}, not 96`);
  const stake = 1n * M.UNITS_PER_COIN;
  for (const t of M.TIERS) {
    const T = M.offerTarget(M.START_CMUL, t);
    let paid = 0n;
    for (let u = 0n; u < T; u++) if (M.whackSurvives(M.START_CMUL, T, u)) paid += M.settleUnits(stake, T);
    // mean payout over all draws must be exactly 0.96 of the stake
    assert(paid === 960000n * T, `${t.id}: mean payout ${Number(paid) / Number(T) / 1e6} of stake`);
  }
  // and again two whacks deep, enumerated over both draws
  const T1 = M.offerTarget(M.START_CMUL, M.TIER_BY_ID.bold);
  const T2 = M.offerTarget(T1, M.TIER_BY_ID.wild);
  let total = 0n, leaves = 0n;
  for (let u1 = 0n; u1 < T1; u1++) {
    if (!M.whackSurvives(M.START_CMUL, T1, u1)) { total += 0n; leaves += T2; continue; }
    for (let u2 = 0n; u2 < T2; u2++) {
      if (M.whackSurvives(T1, T2, u2)) total += M.settleUnits(stake, T2);
      leaves++;
    }
  }
  assert(total === 960000n * leaves, `two-whack EV is ${Number(total) / Number(leaves) / 1e6}, not 0.96`);
  return 'exactly 0.96 of stake at depth 1 (5 tiers) and depth 2 (BOLD→WILD, ' + leaves + ' leaves)';
}],

['a step too small to move the bank still produces a real rung', ({ M }) => {
  // Defends a future edit: a gentler tier, or a lower start bank, would make
  // floor(B·num/den) land back on B — an offer that cannot pay and whose
  // chance would be B/B = 1. Exercised with a synthetic tier so the guard is
  // covered even though today's five tiers never reach it.
  const tiny = { id: '_tiny', label: 'TINY', num: 101n, den: 100n, weight: 1 };
  for (const bank of [1n, 5n, 50n, 99n]) {
    const T = M.offerTarget(bank, tiny);
    assert(T > bank, `a +1% step from ${bank} returned ${T} — not a rung`);
    assert(T === bank + (bank / 100n > 0n ? bank / 100n : 1n), `unexpected rung ${T} from ${bank}`);
  }
  assert(M.offerTarget(50n, tiny) === 51n, 'the minimum rung is not +0.01x');
  return 'synthetic +1% tier from 4 low banks';
}],

['the cap force-collects at exactly the cap', ({ M, R }) => {
  for (const tier of ['safe', 'mad']) {
    const rd = new R.Round({ seed: 'cap' + tier, stakeUnits: 7n * M.UNITS_PER_COIN });
    rd.rngResolve.uniformBelow = () => 0n;          // u=0 always survives
    let guard = 0;
    while (rd.status === 'live' && guard++ < 20000) {
      const o = rd.offers.find(x => x.tier === tier) || rd.offers[0];
      rd.whack(o.hole);
    }
    assert(rd.status === 'collected', `${tier}: ended ${rd.status}`);
    assert(rd.bank === M.MAX_WIN_CMUL, `${tier}: settled at ${M.formatX(rd.bank)}`);
    assert(rd.payoutUnits === 35000n * M.UNITS_PER_COIN, `${tier}: cap paid ${M.formatUnits(rd.payoutUnits)}`);
  }
  return 'both routes settle at 5000.00x';
}],

['a live round always has something to do', ({ M, R }) => {
  for (let s = 0; s < 120; s++) {
    const rd = new R.Round({ seed: 'live' + s });
    let guard = 0;
    while (rd.status === 'live' && guard++ < 200) {
      assert(rd.offers.length > 0, 'a live round with an empty board');
      rd.whack(rd.offers[0].hole);
    }
    assert(rd.status !== 'live' || guard >= 200, 'round neither ended nor progressed');
  }
  return '120 seeds played to the end';
}],

['a busted round pays nothing and is closed', ({ M, R }) => {
  let found = 0;
  for (let s = 0; s < 600 && found < 30; s++) {
    const rd = new R.Round({ seed: 'b' + s });
    const hi = rd.offers.reduce((a, b) => (b.target > a.target ? b : a));
    rd.whack(hi.hole);
    if (rd.status !== 'busted') continue;
    found++;
    assert(rd.bank === 0n, 'busted with a bank left');
    assert(rd.payoutUnits === 0n, 'busted round paid ' + rd.payoutUnits);
    assert(rd.offers.length === 0, 'busted round still has crew up');
    for (const fn of ['whack', 'skip', 'collect']) {
      let threw = false;
      try { fn === 'whack' ? rd.whack(0) : rd[fn](); } catch (e) { threw = true; }
      assert(threw, `a busted round accepted ${fn}()`);
    }
  }
  assert(found >= 30, 'could not produce 30 busts');
  return `${found} busts`;
}],

['the same seed replays exactly', ({ M, R }) => {
  // Play the cautious line so runs are long — a one-whack bust would "replay"
  // identically no matter how broken determinism was.
  const play = (seed, lean) => {
    const rd = new R.Round({ seed, stakeUnits: 3n * M.UNITS_PER_COIN, lean });
    const trace = [];
    let guard = 0;
    while (rd.status === 'live' && guard++ < 400) {
      if (rd.beat % 5 === 4) { rd.skip(); trace.push('s'); continue; }
      const o = rd.offers.reduce((x, y) => (y.target < x.target ? y : x));
      const res = rd.whack(o.hole);
      trace.push(o.tier + ':' + res.u + ':' + (res.survived ? 1 : 0));
    }
    return { trace: trace.join('|'), bank: rd.bank, pay: rd.payoutUnits, status: rd.status };
  };
  let actions = 0;
  for (let s = 0; s < 12; s++) {
    const a = play('rep' + s, false), b = play('rep' + s, false), c = play('rep' + s, true);
    assert(a.trace === b.trace, `seed ${s}: two identical plays diverged`);
    assert(a.pay === b.pay, `seed ${s}: payout differed between identical plays`);
    assert(a.trace === c.trace, `seed ${s}: lean mode changed the outcome`);
    assert(a.bank === c.bank && a.pay === c.pay, `seed ${s}: lean mode changed the money`);
    actions += a.trace.split('|').length;
  }
  assert(actions >= 40, `only ${actions} actions replayed — too short to prove anything`);
  return `${actions} actions over 12 seeds, lean == full`;
}],

['different seeds actually differ (the instrument is not blind)', ({ M, R }) => {
  const sig = s => {
    const rd = new R.Round({ seed: s });
    let out = '';
    for (let i = 0; i < 6; i++) { out += rd.offers.map(o => o.hole + o.tier).join(','); rd.skip(); }
    return out;
  };
  const seen = new Set();
  for (let s = 0; s < 200; s++) seen.add(sig('d' + s));
  assert(seen.size > 190, `only ${seen.size} distinct deals from 200 seeds`);
  assert(sig('d1') === sig('d1'), 'the signature is not stable for one seed');
  return `${seen.size}/200 distinct`;
}],

['uniformBelow is in range and rejects the biased tail', ({ M }) => {
  const r = new M.Rng(12345n);
  for (const n of [2n, 3n, 103n, 2400n, 500000n]) {
    for (let i = 0; i < 300; i++) {
      const v = r.uniformBelow(n);
      assert(v >= 0n && v < n, `uniformBelow(${n}) returned ${v}`);
    }
  }
  // injected stream: the top-of-range value must be REJECTED, not folded by %.
  const fake = new M.Rng(1n);
  const seq = [0xFFFFFFFFFFFFFFFFn, 5n];
  let i = 0;
  fake.next64 = () => seq[i++];
  const got = fake.uniformBelow(3n);
  assert(i === 2, 'the biased top-of-range draw was used instead of rejected');
  assert(got === 2n, `expected 5 % 3 = 2 after rejection, got ${got}`);
  return 'range + injected rejection';
}],

['the RNG is uniform enough to price a game', ({ M }) => {
  const r = new M.Rng(M.seedFromString('chi'));
  const K = 100, N = 200000;
  const bins = new Array(K).fill(0);
  for (let i = 0; i < N; i++) bins[Number(r.uniformBelow(BigInt(K)))]++;
  const exp = N / K;
  let chi = 0;
  for (const b of bins) chi += (b - exp) * (b - exp) / exp;
  // 99 df: the 0.999 quantile is ~148.2. Comfortably above it means broken.
  assert(chi < 148.2, `chi-square ${chi.toFixed(1)} over 99 df — not uniform`);
  return `chi2 = ${chi.toFixed(1)} (99 df, crit 148.2)`;
}],

['RTP does not depend on the dealer — weights, holes, offers per beat', ({ M, R }) => {
  // The dealer only decides which menus appear. Flatten every weight, resize
  // the board, change how many pop up — the realised survival rate must still
  // match the published chance. If it does not, the dealer is pricing the game.
  const flat = M.TIERS.map(t => t.weight);
  M.TIERS.forEach(t => { t.weight = 1; });
  try {
    let n = 0, expected = 0, lived = 0, varSum = 0;
    const configs = [
      { holes: 4, offersPerBeat: 2 }, { holes: 9, offersPerBeat: 3 },
      { holes: 16, offersPerBeat: 5 }, { holes: 5, offersPerBeat: 1 },
    ];
    for (const cfg of configs) {
      for (let s = 0; s < 3000; s++) {
        const rd = new R.Round(Object.assign({ seed: 'dl' + cfg.holes + '_' + s, lean: true }, cfg));
        let guard = 0;
        while (rd.status === 'live' && guard++ < 25) {
          const o = rd.offers[Number(rd.rngOffers.uniformBelow(BigInt(rd.offers.length)))];
          const p = Number(rd.bank) / Number(o.target);
          const res = rd.whack(o.hole);
          n++; expected += p; varSum += p * (1 - p);
          if (res.survived) lived++;
        }
      }
    }
    const z = (lived - expected) / Math.sqrt(varSum);
    assert(Math.abs(z) < 4, `dealer changed the odds: z = ${z.toFixed(2)} over ${n} whacks`);
    return `${n} whacks over 4 board configs, flat weights, z = ${z.toFixed(2)}`;
  } finally {
    M.TIERS.forEach((t, i) => { t.weight = flat[i]; });
  }
}],

['the money path holds no floats', ({ M }) => {
  const src = MATH_SRC;
  const banned = [/Math\.random/, /parseFloat/, /\.toFixed\(/, /Number\(/];
  for (const re of banned) assert(!re.test(src), `math.js contains ${re}`);
  const money = ROUND_SRC.split('\n').filter(l =>
    /bank|target|payout|settle|uniformBelow/.test(l) && /Math\.random|parseFloat|\btoFixed\b/.test(l));
  assert(money.length === 0, 'round.js money path: ' + money.join(' / '));
  // and the values really are BigInt at runtime
  const rd = new (loadEngine(MATH_SRC, ROUND_SRC).R.Round)({ seed: 'types' });
  for (const k of ['bank', 'stakeUnits', 'payoutUnits', 'seed64']) {
    assert(typeof rd[k] === 'bigint', `${k} is ${typeof rd[k]}, not bigint`);
  }
  for (const o of rd.offers) {
    for (const k of ['target', 'chanceNum', 'chanceDen']) {
      assert(typeof o[k] === 'bigint', `offer.${k} is ${typeof o[k]}`);
    }
  }
  return 'no float constructors in the money path';
}],

['every displayed number is the number the engine resolved on', ({ M, R }) => {
  // The whole reason the unit is 1/100: the target printed on a character is
  // the integer the whack is priced against. A formatter that rounds would put
  // a number on screen that the math never used.
  for (let s = 0; s < 200; s++) {
    const rd = new R.Round({ seed: 'disp' + s });
    for (const o of rd.offers) {
      const shown = M.formatX(o.target);
      const parsed = BigInt(shown.replace('x', '').replace('.', ''));
      assert(parsed === o.target, `screen says ${shown} but the engine used ${o.target}`);
    }
  }
  assert(M.formatX(1n) === '0.01x', 'formatX lost a leading zero');
  assert(M.formatX(500000n) === '5000.00x', 'formatX drifted at the cap');
  return '200 seeds, round-trip exact';
}],

/* ── THE BLIND CLIMB ──────────────────────────────────────────────────────
 * The bonus is the only feature that can hand the player value the base game
 * did not price, so it gets the sharpest instrument available: exhaustive
 * enumeration. A realised-RTP mean is NOT usable here — the first attempt at
 * measuring this by sampling read 112.5% for a policy that never even entered
 * the bonus, because that policy's payout mass sits in ~23 expected cap hits
 * per 120k rounds. Do not re-add a mean-based bonus check. */

['a climb pop is priced exactly like any other whack', ({ M }) => {
  for (const b of [200n, 201n, 250n, 317n, 999n, 4321n, 199999n]) {
    const t = M.offerTarget(b, M.BONUS_STEP);
    let lived = 0n, ev = 0n;
    for (let u = 0n; u < t; u++) if (M.whackSurvives(b, t, u)) { lived++; ev += t; }
    assert(lived === b, `bank ${b}: ${lived} of ${t} draws survive, want exactly ${b}`);
    assert(ev === b * t, `bank ${b}: EV ${ev} != B*T ${b * t} — the climb is not fair`);
    const c = M.chance(b, t);
    assert(c.num === b && c.den === t, `bank ${b}: published chance is not B/T`);
  }
  return '7 banks, every draw enumerated, EV per pop == the bank';
}],

['entering the climb consumes no resolution draw', ({ M, R }) => {
  let tested = 0;
  for (let s = 0; s < 400 && tested < 12; s++) {
    const rd = new R.Round({ seed: 'climb' + s });
    let guard = 0;
    while (rd.status === 'live' && !rd.bonusAvailable() && guard++ < 300) {
      const o = rd.offers.find(x => x.tier === 'safe') || rd.offers[0];
      if (!o) break;
      rd.whack(o.hole);
    }
    if (!rd.bonusAvailable()) continue;
    const before = rd.rngResolve.state;
    rd.enterBonus();
    assert(rd.rngResolve.state === before, 'enterBonus touched the resolution stream');
    assert(rd.offers.length > 0 && rd.offers.every(o => o.bonus), 'the board did not fill with climb offers');
    // every offer shows the SAME chance, which is what lets the total be hidden
    const d0 = rd.offers[0].chanceDen;
    assert(rd.offers.every(o => o.chanceDen === d0), 'climb offers differ — the total would leak');
    tested++;
  }
  assert(tested > 0, 'no seed reached the unlock — cannot judge');
  return tested + ' entries, resolution stream untouched';
}],

['the climb cannot pay out value that was not wagered', ({ M, R }) => {
  // Every terminal payout must equal settleUnits(stake, some bank the round
  // actually held. A bonus that gifted a multiplier would break this.
  for (let s = 0; s < 300; s++) {
    const rd = new R.Round({ seed: 'cons' + s, stakeUnits: 1000000n });
    let guard = 0;
    while (rd.status === 'live' && guard++ < 400) {
      if (rd.bonusAvailable()) { rd.enterBonus(); continue; }
      const o = rd.offers[0];
      if (!o) { rd.collect(); break; }
      rd.whack(o.hole);
    }
    if (rd.status === 'live') rd.collect();
    if (rd.status === 'busted') { assert(rd.payoutUnits === 0n, 'a bust paid out'); continue; }
    assert(rd.payoutUnits === M.settleUnits(rd.stakeUnits, rd.bank),
      `payout ${rd.payoutUnits} is not the settled bank ${rd.bank}`);
  }
  return '300 rounds through the climb, every payout traces to a held bank';
}],

['every whack lands on the number it printed, climb included', ({ M, R }) => {
  /* THE GAP THIS CLOSES. The math-level climb check tests offerTarget() and
   * whackSurvives() directly, so it is blind to anything round.js does with
   * them afterwards. The mutation self-test proved that: a version that added
   * +1 to the bank on every climb pop (free value), and one that resolved climb
   * pops as if the bank were 5 higher than published (secretly kinder), BOTH
   * stayed green through every other property here.
   * So this one replays the receipt and re-derives each outcome from the
   * PUBLISHED numbers: survival must be exactly `u < bankBefore`, and a clean
   * whack must land on exactly the target that was on screen — no sweetener,
   * in the bonus or out of it. */
  /* Read the LIVE bank, never history.bankAfter. The history row is written
   * BEFORE the assignment and records the intended target, so a mutation that
   * assigns something else entirely is invisible through the log — the record
   * agrees with itself while the object has drifted. Same blindness class as
   * checking a constructed value through an object that has already been used. */
  let whacks = 0, climbs = 0;
  for (let s = 0; s < 400; s++) {
    const rd = new R.Round({ seed: 'land' + s, stakeUnits: 1000000n });
    let guard = 0;
    while (rd.status === 'live' && guard++ < 400) {
      if (rd.bonusAvailable()) { rd.enterBonus(); continue; }
      const o = rd.offers[0];
      if (!o) { rd.collect(); break; }
      const printedTarget = o.target, printedNum = o.chanceNum, printedDen = o.chanceDen;
      const bankBefore = rd.bank, wasClimb = o.tier === M.BONUS_STEP.id;
      const res = rd.whack(o.hole);
      whacks++; if (wasClimb) climbs++;
      assert(printedNum === bankBefore && printedDen === printedTarget,
        `printed chance ${printedNum}/${printedDen} is not B/T ${bankBefore}/${printedTarget}`);
      assert(res.survived === (res.u < bankBefore),
        `outcome disagrees with the printed odds: u=${res.u} bank=${bankBefore} survived=${res.survived}`);
      assert(rd.bank === (res.survived ? printedTarget : 0n),
        `bank is ${rd.bank}, screen said ${printedTarget} — a sweetener was added`);
    }
    if (rd.status === 'live') rd.collect();
  }
  assert(climbs > 0, 'no climb pops observed — cannot judge the bonus');
  return `${whacks} whacks (${climbs} in the climb), every one lands on its printed number`;
}],

['the unlock is a bank threshold, not a streak', ({ M, R }) => {
  // A streak counter is farmable (always-SAFE reaches 10 clean whacks 48.24%
  // of the time, always-BOLD 0.10%). A bank threshold is not, because
  // P(reach X) = START/X for every policy. This asserts the engine keys the
  // unlock to the bank and to nothing else.
  const rd = new R.Round({ seed: 'thr' });
  assert(typeof rd.bonusAvailable === 'function', 'no bonusAvailable()');
  assert(M.BONUS_AT_CMUL > M.START_CMUL, 'threshold must be above the start bank');
  // below the threshold it must never be available, whatever the history
  for (let s = 0; s < 200; s++) {
    const r2 = new R.Round({ seed: 'thr' + s });
    let guard = 0;
    while (r2.status === 'live' && guard++ < 200) {
      if (r2.bank < M.BONUS_AT_CMUL) {
        assert(!r2.bonusAvailable(), `unlocked at ${r2.bank}, below ${M.BONUS_AT_CMUL}`);
      }
      const o = r2.offers.find(x => x.tier === 'safe') || r2.offers[0];
      if (!o) break;
      r2.whack(o.hole);
    }
  }
  return `threshold ${M.BONUS_AT_CMUL} — P(unlock) = ${M.START_CMUL}/${M.BONUS_AT_CMUL} for every policy`;
}],

];

/* ════════════════════════════════════════════════════════════════════════ */
function runChecks(engine, verbose) {
  let failed = 0;
  for (const [name, fn] of CHECKS) {
    try {
      const note = fn(engine);
      if (verbose) console.log('  ✓ ' + name.padEnd(56) + (note || ''));
    } catch (e) {
      failed++;
      if (verbose) console.log('  ✗ ' + name.padEnd(56) + e.message);
    }
  }
  return failed;
}

console.log('\n════════════════ WACKER MOLE — GATE ════════════════\n');
console.log('  PART 1 — properties\n');
let engine;
try { engine = loadEngine(MATH_SRC, ROUND_SRC); }
catch (e) { console.log('  ✗ the engine will not even load: ' + e.message + '\n'); process.exit(1); }
let fails = runChecks(engine, true);
console.log('\n  ' + (fails === 0 ? `all ${CHECKS.length} properties hold` : `${fails} of ${CHECKS.length} FAILED`));

/* ── PART 2 — mutation self-test ─────────────────────────────────────────── */
const MUTATIONS = [
  ['M1  whack survives on u == bank (off-by-one, favours the player)',
    m => m.replace('return u < bankCmul;', 'return u <= bankCmul;'), 'math'],
  ['M2  an offer may equal the bank (a whack that cannot pay)',
    m => m.replace('if (t <= bankCmul) t = bankCmul + 1n;', ''), 'math'],
  ['M3  the cap is not clamped (offers overshoot 5000x)',
    m => m.replace('if (t > MAX_WIN_CMUL) t = MAX_WIN_CMUL;', ''), 'math'],
  ['M4  settlement rounds up instead of down (house pays the fraction)',
    m => m.replace('return (stakeUnits * bankCmul) / ONE_X;',
                   'return (stakeUnits * bankCmul + ONE_X - 1n) / ONE_X;'), 'math'],
  ['M5  the bank starts at 0.97x (RTP 97%)',
    m => m.replace('var START_CMUL = 96n;', 'var START_CMUL = 97n;'), 'math'],
  ['M6  the published chance is not the resolved chance',
    m => m.replace('return { num: bankCmul, den: targetCmul };',
                   'return { num: bankCmul + 1n, den: targetCmul };'), 'math'],
  ['M7  offer and resolve share one RNG stream (the menu leaks the fox)',
    r => r.replace('var STREAM_RESOLVE = 0x5A5A5A5A5A5A5A5An;',
                   'var STREAM_RESOLVE = 0xA5A5A5A5A5A5A5A5n;'), 'round'],
  ['M8  uniformBelow folds the biased tail with % instead of rejecting',
    m => m.replace(/var bound = TWO64 - \(TWO64 % n\);[\s\S]*?\n  \};/,
                   'return this.next64() % n;\n  };'), 'math'],
  ['M9  a beat need not contain a cautious move',
    r => r.replace(/for \(i = 0; i < chosen\.length; i\+\+\) \{[\s\S]*?\n      \}/,
                   'return chosen;'), 'round'],
  ['M10 a busted round still settles at the bank it had',
    r => r.replace('this.payoutUnits = 0n;\n      this.offers = [];',
                   'this.payoutUnits = M.settleUnits(this.stakeUnits, before);\n      this.offers = [];'), 'round'],
  ['M11 the cap no longer force-collects',
    r => r.replace("if (this.bank >= M.MAX_WIN_CMUL) return this.collect('cap');", ''), 'round'],
  ['M12 lean mode quietly skips the resolution draw',
    r => r.replace('var u = this.rngResolve.uniformBelow(offer.target);',
                   'var u = this.lean ? 0n : this.rngResolve.uniformBelow(offer.target);'), 'round'],

  /* ── the climb. Each of these is a plausible, well-meant "improvement" that
   * would quietly turn an EV-neutral bonus into free money or a rigged one. */
  ['M13 the climb pays a sweetener on top of the target (free value)',
    r => r.replace('this.bank = offer.target;',
                   'this.bank = offer.target + (this.inBonus ? 1n : 0n);'), 'round'],
  ['M14 climb pops are secretly kinder than the number shown',
    r => r.replace('var survived = M.whackSurvives(this.bank, offer.target, u);',
                   'var survived = M.whackSurvives(this.bank + (this.inBonus ? 5n : 0n), offer.target, u);'), 'round'],
  ['M15 entering the climb burns a resolution draw (desyncs the replay)',
    r => r.replace('this.bonusEntryBank = this.bank;',
                   'this.bonusEntryBank = this.bank; this.rngResolve.uniformBelow(97n);'), 'round'],
  ['M16 the unlock becomes a STREAK counter (farmable by always-SAFE)',
    r => r.replace('this.bank >= M.BONUS_AT_CMUL && this.bank < M.MAX_WIN_CMUL',
                   'this.beat >= 10 && this.bank < M.MAX_WIN_CMUL'), 'round'],
];

if (!QUICK) {
  console.log('\n  PART 2 — mutation self-test: each break must turn PART 1 red\n');
  let caught = 0, missed = [];
  for (const [name, mutate, which] of MUTATIONS) {
    const mSrc = which === 'math' ? mutate(MATH_SRC) : MATH_SRC;
    const rSrc = which === 'round' ? mutate(ROUND_SRC) : ROUND_SRC;
    if (mSrc === MATH_SRC && rSrc === ROUND_SRC) {
      missed.push(name + '  (the mutation did not apply — the source moved)');
      console.log('  ? ' + name.padEnd(64) + 'NOT APPLIED');
      continue;
    }
    let broke = 0;
    try { broke = runChecks(loadEngine(mSrc, rSrc), false); }
    catch (e) { broke = 1; }   // died at load — the engine's own self-check caught it
    if (broke > 0) { caught++; console.log('  ✓ ' + name.padEnd(64) + 'RED (' + broke + ')'); }
    else { missed.push(name); console.log('  ✗ ' + name.padEnd(64) + 'STAYED GREEN'); }
  }
  console.log('\n  ' + caught + '/' + MUTATIONS.length + ' mutations caught');
  if (caught !== MUTATIONS.length) {
    fails += (MUTATIONS.length - caught);
    console.log('  A mutation that stays green is a property nothing is protecting:');
    for (const m of missed) console.log('    · ' + m);
  }
}

console.log('\n' + (fails === 0 ? '  validate: ALL PASS\n' : '  validate: ' + fails + ' FAILED\n'));
process.exit(fails === 0 ? 0 : 1);
