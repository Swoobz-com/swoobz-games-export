/* Gate 1 — exact math. `node math-check.mjs`
 * Prints the exact RTP per risk x pick count (S16 O-risk: classic / low / medium / high = 40 rows) (bps floored; the band check is on the exact rational) and the full hit distribution,
 * and FAILS if any row leaves [RTP_MIN_BPS, RTP_MAX_BPS], any row is non-monotonic, or the
 * hit probabilities of a row do not sum to exactly 1. */
import * as M from './js/math.js';

let fail = 0;
const pct = (num, den, bps = false) => bps ? (Number((num * 100n) / den) / 10_000).toFixed(4) + '%' : (Number((num * 1_000_000n) / den) / 10_000).toFixed(4) + '%';
console.log(`C(40,10) = ${M.TOTAL_DRAWS}  band [${M.RTP_MIN_BPS}, ${M.RTP_MAX_BPS}] bps  risks ${M.RISKS.join(' / ')} (default ${M.DEFAULT_RISK})\n`);
const summary = [];
for (const risk of M.RISKS) {   // S16 O-risk: every risk x picks row (40 rows), each checked on the exact rational
  console.log(`== risk ${risk} ==`);
  let maxX = 0n;
  for (let n = M.MIN_PICKS; n <= M.MAX_PICKS; n++) {
    const row = M.PAYTABLES_BPS[risk][n];
    let sum = 0n, payWays = 0n, oneXWays = 0n; const parts = [];
    for (let k = 0; k <= n; k++) {
      const w = M.hitWays(n, k); sum += w; if (row[k] > 0n) payWays += w; if (row[k] >= M.ONE_X_BPS) oneXWays += w;
      parts.push(`${k}:${pct(w, M.TOTAL_DRAWS)}@${(Number(row[k]) / 1e4).toFixed(2)}x`);
    }
    if (sum !== M.TOTAL_DRAWS) { console.log(`  !! ${risk} picks=${n} hit distribution does not sum to 1`); fail++; }
    for (let k = 1; k <= n; k++) if (row[k] < row[k - 1]) { console.log(`  !! ${risk} picks=${n} not monotonic`); fail++; }
    const { num, den } = M.rtpRational(n, risk); const bps = M.rtpBps(n, risk);
    const ok = num >= M.RTP_MIN_BPS * den && num <= M.RTP_MAX_BPS * den; // exact rational, no flooring
    if (!ok) fail++;
    if (row[n] > maxX) maxX = row[n];
    console.log(`${risk.padEnd(7)} picks ${String(n).padStart(2)}  RTP ${pct(num, den, true)}  (${bps} bps, exact ${num}/${den}) ${ok ? 'OK ' : 'FAIL'}   max ${(Number(row[n]) / 1e4).toFixed(2)}x @ 1/${M.TOTAL_DRAWS / M.hitWays(n, n)}   hit freq (pays >0) ${pct(payWays, M.TOTAL_DRAWS)}  (pays >=1x) ${pct(oneXWays, M.TOTAL_DRAWS)}`);
    console.log('          ' + parts.join('  '));
  }
  summary.push(`${risk.padEnd(7)} max win ${(Number(maxX) / 1e4).toFixed(2)}x`);
}
console.log('\n' + summary.join('\n'));
// golden vectors (flat 10-unit wager convention)
const W = 10n * M.MICRO;
const gold = [[1, 1, 38_600_000n], [5, 3, 39_900_000n], [10, 10, 1_000_000_000n], [10, 2, 0n], [3, 0, 0n]];
for (const [n, k, exp] of gold) { const got = M.settlePayout(W, n, k); if (got !== exp) { console.log(`  !! golden ${n}/${k}: got ${got} exp ${exp}`); fail++; } }
// flooring: 0.01 wager on 1 pick 1 hit → 0.0386 floors to 38_600 micro exactly (no half-up)
if (M.settlePayout(10_000n, 1, 1) !== 38_600n) { console.log('  !! floor vector'); fail++; }
if (M.settlePayout(1n, 1, 1) !== 3n) { console.log('  !! 1-micro floor vector (3.86 → 3)'); fail++; }
// risk golden vectors (S16 O-risk), 10-unit wager: omitted risk = classic; the 0-hit pay of low/medium 1 pick; the 1000x headline
const goldR = [['classic', 1, 1, 38_600_000n], ['low', 1, 0, 6_900_000n], ['medium', 1, 0, 3_900_000n], ['high', 1, 0, 0n], ['high', 10, 10, 10_000_000_000n], ['low', 10, 2, 10_700_000n], ['medium', 10, 10, 10_000_000_000n], ['high', 2, 2, 167_000_000n]];
for (const [r, n, k, exp] of goldR) { const got = M.settlePayout(W, n, k, r); if (got !== exp) { console.log(`  !! golden ${r} ${n}/${k}: got ${got} exp ${exp}`); fail++; } }
for (const bad of ['x', null, 'toString']) { let threw = false; try { M.settlePayout(W, 1, 1, bad); } catch { threw = true; } if (!threw) { console.log(`  !! unknown risk ${bad} did not throw`); fail++; } }
console.log(fail ? `\nMATH-CHECK FAIL (${fail})` : '\nMATH-CHECK OK');
process.exit(fail ? 1 : 0);
