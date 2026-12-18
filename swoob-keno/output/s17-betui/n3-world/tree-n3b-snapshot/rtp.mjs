/* Gate 3 — Monte-Carlo through the REAL round machine (fair.js draw + round.js ledger).
 *   node rtp.mjs [rounds=20000] [risks=classic,low,medium,high]   (S16 O-risk: every risk, same seeds per pick count, so the draws are shared)
 * Plays `rounds` rounds per pick count with a flat 10-unit wager through createRound()
 * (commit → settle), reconciles the LEDGER (balance delta) against the sum of outcomes, and
 * compares the measured RTP with the exact RTP from math.js: |z| ≤ 3.5 per pick count.
 * This is slower than a bare-math sim on purpose: it exercises the seed → draw path. */
import * as M from './js/math.js';
import { createRound } from './js/round.js';

const ROUNDS = Number(process.argv[2] || 20000);
const RISK_LIST = (process.argv[3] || M.RISKS.join(',')).split(',');
for (const r of RISK_LIST) M.assertRisk(r);
const W = 10n * M.MICRO;
let fail = 0;
console.log(`rounds per pick count: ${ROUNDS}, wager ${W} micro\n`);
for (const risk of RISK_LIST) for (let n = 1; n <= 10; n++) {
  const r = createRound({ clientSeed: 'rtp-' + n, balance: W * BigInt(ROUNDS) * 2n, wager: W, risk });
  await r.ready();
  const picks = Array.from({ length: n }, (_, i) => (i * 7 + n) % 40); r.setPicks(picks);
  const b0 = r.get().balance; let paid = 0n, sq = 0;
  const hist = new Array(n + 1).fill(0);
  for (let i = 0; i < ROUNDS; i++) {
    const o = await r.commit(); await r.settle(); r.next();
    if (o.risk !== risk) { console.log(`  !! outcome risk ${o.risk} != ${risk}`); fail++; }
    paid += o.payout; hist[o.hits]++;
    const x = Number(o.multBps) / 1e4; sq += x * x;
  }
  const ledger = r.get().balance - b0;
  if (ledger !== paid - W * BigInt(ROUNDS)) { console.log(`  !! LEDGER MISMATCH ${risk} n=${n}`); fail++; }
  const exact = Number(M.rtpBps(n, risk)) / 1e4;
  const meas = Number(paid * 10_000n / (W * BigInt(ROUNDS))) / 1e4;
  const var1 = sq / ROUNDS - meas * meas; const se = Math.sqrt(Math.max(var1, 1e-12) / ROUNDS);
  const z = (meas - exact) / se;
  const ok = Math.abs(z) <= 3.5; if (!ok) fail++;
  console.log(`${risk.padEnd(7)} picks ${String(n).padStart(2)}  measured ${(meas * 100).toFixed(3)}%  exact ${(exact * 100).toFixed(3)}%  z=${z.toFixed(2)} ${ok ? 'OK' : 'FAIL'}  hits ${hist.join('/')}`);
}
console.log(fail ? `\nRTP FAIL (${fail})` : '\nRTP OK');
process.exit(fail ? 1 : 0);
