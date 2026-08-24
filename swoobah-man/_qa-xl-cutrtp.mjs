/* DOES THE GHOST TIK KEEP THE 96%?
 *
 * The analytic evidence is the martingale, and selfCheck now asserts it in exact
 * integers at every rung of the shipping profile:
 *     climb*M[r+1] + cut*M[cutTarget(r)] == total*M[r]
 * Optional stopping then says EVERY stopping rule returns M[0] = 0.96. This is
 * the corroboration: walk the real ladder, dot by dot, through the real
 * outcomeFor(), under strategies that try to beat it.
 *
 * A strategy here may look at ANYTHING the player can see — the rung, how many
 * dots it has eaten, whether it was just tikked. None of it may help. That is
 * the whole claim.
 *
 *   node _qa-xl-cutrtp.mjs [rounds]
 */
import { readFileSync } from 'node:fs';

new Function(readFileSync('js/math.js', 'utf8')).call(globalThis);
const M_ = globalThis.SwoobahMath;
const P = M_.DEFAULT_PROFILE;
const CAP = M_.capRung(P);
const ROUNDS = Number(process.argv[2] || 1_000_000);

/* same xorshift the RTP harness uses, so the two are comparable */
let seed = 0x9e3779b9;
function rnd32() {
  seed ^= seed << 13; seed >>>= 0;
  seed ^= seed >>> 17;
  seed ^= seed << 5;  seed >>>= 0;
  return BigInt(seed);
}
const val = (r) => Number(M_.multiplierBps(r, P)) / 10000;

/* A strategy is stop(rung, dots, lastWasCut) -> true to cash out now. */
const STRATEGIES = [
  ['cash on the very first dot',        (r, d) => d >= 1],
  ['cash at 50 dots',                   (r, d) => d >= 50],
  ['cash at 200 dots',                  (r, d) => d >= 200],
  ['cash at rung 100',                  (r) => r >= 100],
  ['cash at rung 400',                  (r) => r >= 400],
  ['cash the moment a ghost tiks you',  (r, d, cut) => cut],
  ['NEVER cash after a tik (revenge)',  (r, d, cut) => !cut && r >= 150],
  ['only cash on a fresh climb',        (r, d, cut) => !cut && d >= 80],
  ['ride to the cap',                   () => false],
  ['coin flip every dot',               () => (Number(rnd32() & 1n) === 1)],
  ['cash at the first 2x',              (r) => val(r) >= 2],
  ['cash at the first 10x',             (r) => val(r) >= 10],
  /* twee die de bodem proberen uit te buiten: daar is de tik dodelijk, dus
   * 'laag blijven hangen' zou juist gestraft moeten worden -- niet beloond. */
  ['grind low, never leave the bottom',  (r, d) => d >= 400],
  ['bail out the moment you hit rung 0', (r) => r === 0 && true],
];

let fails = 0;
const ok = (n, p, e) => { if (!p) fails++; console.log((p ? '  PASS  ' : '  FAIL  ') + n + (e ? '   ' + e : '')); };

function run(label, stop, mutate) {
  let sum = 0, sumsq = 0, tiks = 0, busts = 0, dotsTotal = 0, lethalTiks = 0;
  for (let i = 0; i < ROUNDS; i++) {
    let r = 0, dots = 0, cut = false, ret = 0;
    for (;;) {
      if (r >= CAP) { ret = val(r); break; }          // auto-cash at the cap
      if (stop(r, dots, cut)) { ret = val(r); break; }
      const o = M_.outcomeFor(rnd32(), r, P);
      dots++;
      if (o === M_.BUST) { busts++; ret = 0; break; }
      if (o === M_.CUT) {
        tiks++;
        /* THE BOTTOM IS 0.00. A tik on rung 0 is death, not a soft landing. */
        if (M_.cutIsLethal(r) && !mutate) { lethalTiks++; ret = 0; break; }
        cut = true; r = mutate ? mutate(r) : M_.cutTarget(r);
      }
      else { cut = false; r = r + 1; }
    }
    dotsTotal += dots;
    sum += ret; sumsq += ret * ret;
  }
  const rtp = sum / ROUNDS;
  const v = Math.max(0, sumsq / ROUNDS - rtp * rtp);
  const se = Math.sqrt(v / ROUNDS);
  /* family-wise over the strategy list, same correction rtp.mjs now uses */
  const ci = 2.94 * se;
  return { label, rtp, ci, tiks: tiks / ROUNDS, busts: (busts + lethalTiks) / ROUNDS, dots: dotsTotal / ROUNDS };
}

console.log(`\n  profile "${P}"  ·  tik -${M_.CUT_RUNGS} rungs on ${M_.GHOST_NUM}/${M_.GHOST_DEN} of dots`);
console.log(`  ${ROUNDS.toLocaleString('en-US')} rounds per strategy\n`);
console.log('   strategy                              RTP        99.6% CI     dots   tiks   bust%   ok');
console.log('   ' + '-'.repeat(88));
let inside = 0;
for (const [label, stop] of STRATEGIES) {
  const r = run(label, stop);
  const good = Math.abs(r.rtp - 0.96) <= r.ci || Math.abs(r.rtp - 0.96) <= 0.0005;
  if (good) inside++;
  console.log('   ' + label.padEnd(36) + r.rtp.toFixed(5).padStart(8) +
    ('  ±' + (r.ci * 100).toFixed(3) + 'pp').padStart(14) +
    r.dots.toFixed(0).padStart(8) + r.tiks.toFixed(2).padStart(7) +
    (r.busts * 100).toFixed(1).padStart(8) + '   ' + (good ? 'yes' : 'NO'));
}
console.log('');
ok('no strategy beats 96% — not even one that reacts to being tikked',
   inside === STRATEGIES.length, `${inside}/${STRATEGIES.length}`);

/* MUST-FAIL CONTROL. Land the tik ONE rung kinder than the martingale was
 * solved for. If the harness cannot see that, it cannot see anything. */
const soft = run('control', (r, d) => d >= 200, (r) => Math.min(CAP, M_.cutTarget(r) + 1));
ok('CONTROL: a tik one rung too kind is caught',
   Math.abs(soft.rtp - 0.96) > soft.ci,
   `a kinder tik pays ${soft.rtp.toFixed(5)} ±${(soft.ci * 100).toFixed(3)}pp`);

console.log(fails ? `\n${fails} FAILED\n` : '\nall green\n');
process.exit(fails ? 1 : 0);
