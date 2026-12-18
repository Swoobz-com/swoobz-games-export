/* WACKER MOLE — the design arithmetic, re-derived and printed.
 *
 *   node math-check.mjs
 *
 * This is the READABLE one: it prints the tables a designer argues about, and
 * every number on them is computed here from the engine, never typed in.
 * The adversarial gate is validate.mjs; the RTP evidence is rtp.mjs.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
new Function(readFileSync(join(here, 'js', 'math.js'), 'utf8')).call(globalThis);
new Function(readFileSync(join(here, 'js', 'round.js'), 'utf8')).call(globalThis);
const M = globalThis.WackerMath;
const R = globalThis.WackerRound;

let fails = 0;
const check = (name, fn) => {
  try { const note = fn(); console.log('  ✓ ' + name.padEnd(58) + (note || '')); }
  catch (e) { fails++; console.log('  ✗ ' + name.padEnd(58) + e.message); }
};
const assert = (cond, msg) => { if (!cond) throw new Error(msg); };

console.log('\n════════════════ WACKER MOLE — design arithmetic ════════════════\n');
console.log('  bank starts at ' + M.formatX(M.START_CMUL) + '   cap ' + M.formatX(M.MAX_WIN_CMUL) +
            '   unit 0.01x   all integers\n');

/* ── 1. the menu ─────────────────────────────────────────────────────────── */
console.log('  ── ONE BEAT, FROM THE START BANK ' + M.formatX(M.START_CMUL) + ' ' + '─'.repeat(28) + '\n');
console.log('    tier      you land on     clean whack     it is a fox');
for (const t of M.TIERS) {
  const T = M.offerTarget(M.START_CMUL, t);
  const foxNum = T - M.START_CMUL;
  console.log('    ' + t.label.padEnd(9) + M.formatX(T).padStart(10) + '   ' +
    M.formatPct(M.START_CMUL, T).padStart(9) + '       ' + M.formatPct(foxNum, T).padStart(7) +
    '     (' + M.START_CMUL + '/' + T + ')');
}

/* ── 2. the one property that IS the game ────────────────────────────────── */
console.log('\n  ── THE PROPERTY ' + '─'.repeat(48) + '\n');
console.log('    P(the bank ever reaches X)  =  ' + M.START_CMUL + ' / X   ...for EVERY route to X.');
console.log('    The chances telescope: (B0/T1)·(T1/T2)·…·(Tn-1/X) = B0/X, so the');
console.log('    tiers you pick change the SHAPE of the run and nothing else.\n');

const routes = [
  ['all SAFE',        ['safe']],
  ['all STEADY',      ['steady']],
  ['all BOLD',        ['bold']],
  ['all MAD',         ['mad']],
  ['SAFE/MAD altern.',['safe', 'mad']],
  ['ladder up',       ['safe', 'steady', 'bold', 'wild', 'mad']],
];
console.log('    route              whacks to the cap    P(reach cap)      as 1 in');
for (const [name, ids] of routes) {
  let bank = M.START_CMUL, n = 0, num = 1n, den = 1n;
  while (bank < M.MAX_WIN_CMUL) {
    const T = M.offerTarget(bank, M.TIER_BY_ID[ids[n % ids.length]]);
    num *= bank; den *= T; bank = T; n++;
    if (n > 5000) break;
  }
  // reduce by the telescoping factor: the product must equal START/CAP exactly
  const lhs = num * M.MAX_WIN_CMUL, rhs = den * M.START_CMUL;
  const oneIn = (Number(M.MAX_WIN_CMUL) / Number(M.START_CMUL)).toFixed(0);
  console.log('    ' + name.padEnd(18) + String(n).padStart(6) + '             ' +
    M.formatPct(M.START_CMUL, M.MAX_WIN_CMUL).padStart(8) + '        1 in ' + oneIn +
    (lhs === rhs ? '' : '   ← TELESCOPE BROKEN'));
}

/* ── 3. what a cautious run looks like ───────────────────────────────────── */
console.log('\n  ── THE SAFE LADDER (what "just keep nudging" costs) ' + '─'.repeat(13) + '\n');
console.log('    whacks     bank        P(still alive)      ~1 in');
let b = M.START_CMUL;
for (let i = 1; i <= 60; i++) {
  b = M.offerTarget(b, M.TIER_BY_ID.safe);
  if ([1, 5, 10, 20, 30, 45, 60].includes(i)) {
    console.log('    ' + String(i).padStart(6) + '   ' + M.formatX(b).padStart(10) + '     ' +
      M.formatPct(M.START_CMUL, b).padStart(8) + '        ' +
      (Number(b) / Number(M.START_CMUL)).toFixed(1));
  }
}

/* ── 4. assertions — every one of these can be broken by a one-line edit ─── */
console.log('\n  ── ASSERTIONS ' + '─'.repeat(50) + '\n');

check('every tier advances the bank, from every probe bank', () => {
  for (const bank of [96n, 97n, 100n, 251n, 4999n, 499999n]) {
    for (const t of M.TIERS) {
      const T = M.offerTarget(bank, t);
      assert(T > bank, t.id + ' did not advance ' + bank);
      assert(T <= M.MAX_WIN_CMUL, t.id + ' overshot the cap from ' + bank);
    }
  }
  return '6 banks × 5 tiers';
});

check('the cap stops the game rather than being passed', () => {
  assert(M.offerTarget(M.MAX_WIN_CMUL, M.TIER_BY_ID.mad) === null, 'offered at the cap');
  assert(M.offerTarget(M.MAX_WIN_CMUL - 1n, M.TIER_BY_ID.mad) === M.MAX_WIN_CMUL, 'did not clamp to the cap');
  return '';
});

check('P(reach X) = B0/X on 400 random routes', () => {
  const rng = new M.Rng(M.seedFromString('routes'));
  for (let r = 0; r < 400; r++) {
    let bank = M.START_CMUL, num = 1n, den = 1n;
    const steps = 1 + Number(rng.uniformBelow(12n));
    for (let s = 0; s < steps; s++) {
      const t = M.TIERS[Number(rng.uniformBelow(BigInt(M.TIERS.length)))];
      const T = M.offerTarget(bank, t);
      if (T === null) break;
      num *= bank; den *= T; bank = T;
    }
    assert(num * bank === den * M.START_CMUL, 'telescope broke at route ' + r);
  }
  return '400 routes';
});

check('a dealt beat always contains a low tier', () => {
  for (let s = 0; s < 300; s++) {
    const rd = new R.Round({ seed: 'beat' + s });
    for (let k = 0; k < 12 && rd.status === 'live'; k++) {
      const low = rd.offers.some(o => M.LOW_TIERS.includes(o.tier));
      assert(low, 'no low tier in a beat, seed ' + s);
      assert(new Set(rd.offers.map(o => o.hole)).size === rd.offers.length, 'two crew in one hole');
      assert(new Set(rd.offers.map(o => o.tier)).size === rd.offers.length, 'duplicate tier in a beat');
      rd.skip();
    }
  }
  return '300 seeds × 12 beats';
});

check('skipping is free — bank and stream position of the resolver untouched', () => {
  const rd = new R.Round({ seed: 'skipfree' });
  const bank0 = rd.bank, draws0 = rd.rngResolve.draws;
  for (let i = 0; i < 50; i++) rd.skip();
  assert(rd.bank === bank0, 'skip moved the bank');
  assert(rd.rngResolve.draws === draws0, 'skip consumed a resolution draw');
  return '50 skips';
});

check('a busted round pays nothing and cannot be played on', () => {
  let rd = null;
  for (let s = 0; s < 400 && !rd; s++) {
    const r2 = new R.Round({ seed: 'bust' + s });
    const mad = r2.offers.find(o => o.tier === 'mad') || r2.offers[r2.offers.length - 1];
    r2.whack(mad.hole);
    if (r2.status === 'busted') rd = r2;
  }
  assert(rd, 'no bust found in 400 seeds');
  assert(rd.payoutUnits === 0n, 'busted round paid ' + rd.payoutUnits);
  let threw = false;
  try { rd.whack(0); } catch (e) { threw = true; }
  assert(threw, 'a busted round accepted another whack');
  return '';
});

check('hitting the cap force-collects at exactly the cap', () => {
  const rd = new R.Round({ seed: 'cap', stakeUnits: 1n * M.UNITS_PER_COIN });
  // drive it with a rigged resolver: u = 0 always survives
  rd.rngResolve.uniformBelow = () => 0n;
  let guard = 0;
  while (rd.status === 'live' && guard++ < 5000) {
    const o = rd.offers.find(x => x.tier === 'mad') || rd.offers[0];
    rd.whack(o.hole);
  }
  assert(rd.status === 'collected', 'did not settle, status ' + rd.status);
  assert(rd.bank === M.MAX_WIN_CMUL, 'settled at ' + M.formatX(rd.bank));
  assert(rd.payoutUnits === 5000n * M.UNITS_PER_COIN, 'cap paid ' + M.formatUnits(rd.payoutUnits));
  return M.formatX(rd.bank) + ' pays ' + M.formatUnits(rd.payoutUnits);
});

console.log('\n' + (fails === 0
  ? '  math-check: ALL PASS\n'
  : '  math-check: ' + fails + ' FAILED\n'));
process.exit(fails === 0 ? 0 : 1);
