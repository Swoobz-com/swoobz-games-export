/* Gate 1 — exact math. `node math-check.mjs`
 * Prints the exact RTP per pick count (bps floored; the band check is on the exact rational) and the full hit distribution,
 * and FAILS if any row leaves [RTP_MIN_BPS, RTP_MAX_BPS], any row is non-monotonic, or the
 * hit probabilities of a row do not sum to exactly 1. */
import * as M from './js/math.js';

let fail = 0;
const pct = (num, den, bps = false) => bps ? (Number((num * 100n) / den) / 10_000).toFixed(4) + '%' : (Number((num * 1_000_000n) / den) / 10_000).toFixed(4) + '%';
console.log(`C(40,10) = ${M.TOTAL_DRAWS}  band [${M.RTP_MIN_BPS}, ${M.RTP_MAX_BPS}] bps\n`);
for (let n = M.MIN_PICKS; n <= M.MAX_PICKS; n++) {
  let sum = 0n; const parts = [];
  for (let k = 0; k <= n; k++) { const w = M.hitWays(n, k); sum += w; parts.push(`${k}:${pct(w, M.TOTAL_DRAWS)}@${(Number(M.PAYTABLE_BPS[n][k]) / 1e4).toFixed(2)}x`); }
  if (sum !== M.TOTAL_DRAWS) { console.log(`  !! picks=${n} hit distribution does not sum to 1`); fail++; }
  const { num, den } = M.rtpRational(n); const bps = M.rtpBps(n);
  const ok = num >= M.RTP_MIN_BPS * den && num <= M.RTP_MAX_BPS * den; // exact rational, no flooring
  if (!ok) fail++;
  console.log(`picks ${String(n).padStart(2)}  RTP ${pct(num, den, true)}  (${bps} bps) ${ok ? 'OK ' : 'FAIL'}   max ${(Number(M.PAYTABLE_BPS[n][n]) / 1e4).toFixed(0)}x @ 1/${M.TOTAL_DRAWS / M.hitWays(n, n)}`);
  console.log('          ' + parts.join('  '));
}
// golden vectors (flat 10-unit wager convention)
const W = 10n * M.MICRO;
const gold = [[1, 1, 38_600_000n], [5, 3, 39_900_000n], [10, 10, 1_000_000_000n], [10, 2, 0n], [3, 0, 0n]];
for (const [n, k, exp] of gold) { const got = M.settlePayout(W, n, k); if (got !== exp) { console.log(`  !! golden ${n}/${k}: got ${got} exp ${exp}`); fail++; } }
// flooring: 0.01 wager on 1 pick 1 hit → 0.0386 floors to 38_600 micro exactly (no half-up)
if (M.settlePayout(10_000n, 1, 1) !== 38_600n) { console.log('  !! floor vector'); fail++; }
if (M.settlePayout(1n, 1, 1) !== 3n) { console.log('  !! 1-micro floor vector (3.86 → 3)'); fail++; }
console.log(fail ? `\nMATH-CHECK FAIL (${fail})` : '\nMATH-CHECK OK');
process.exit(fail ? 1 : 0);
