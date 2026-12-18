// Independently re-derive every expected payout the e2e test hard-codes, from the FROZEN math.js.
import { pathToFileURL } from "node:url";
import { join } from "node:path";
const SRC = process.argv[2];
const M = await import(pathToFileURL(join(SRC, "js/math.js")).href);
const USD = 1_000_000n;

// [label, risk, pickCount, hits, stakeMicro, what the test asserts]
const CASES = [
  ["B1/1 classic 1 pick 1 hit", "classic", 1, 1, USD, 3_860_000n],
  ["B1/2 classic 2 picks 0 hits", "classic", 2, 0, 250_000n, 0n],
  ["B1/3 low 1 pick 1 hit", "low", 1, 1, 250_000n, 450_000n],
  ["B1/4 low 2 picks 0 hits", "low", 2, 0, 500_000n, 0n],
  ["B1/5 medium 3 picks 2 hits", "medium", 3, 2, 2n * USD, 5_420_000n],
  ["B1/6 medium 2 picks 0 hits", "medium", 2, 0, 250_000n, 0n],
  ["B1/7 high 2 picks 2 hits", "high", 2, 2, 100_000n, 1_670_000n],
  ["B1/8 high 1 pick 0 hits", "high", 1, 0, USD, 0n],
  ["B2 classic 3 picks 2 hits", "classic", 3, 2, 500_000n, 1_510_000n],
];
let bad = 0;
console.log("| case | risk | picks | hits | stake micro | cell bps | my payout | test asserts | match |");
console.log("|---|---|---|---|---|---|---|---|---|");
for (const [label, risk, picks, hits, stake, want] of CASES) {
  const cell = M.payRow(picks, risk)[hits];
  const mine = (stake * cell) / 10_000n; // floor, as kenoSettlePayoutMicro does
  const ok = mine === want;
  if (!ok) bad++;
  console.log(
    `| ${label} | ${risk} | ${picks} | ${hits} | ${stake} | ${cell} | ${mine} | ${want} | ${ok ? "YES" : "NO"} |`,
  );
}
// B5b cap case
const topCell = M.payRow(10, "low")[10];
console.log(`\nB5b low/10 picks/10 hits cell = ${topCell} bps (test asserts 10000000n) -> ${topCell === 10_000_000n ? "MATCH" : "MISMATCH"}`);
console.log(`  10 USDC stake would owe ${(10n * USD * topCell) / 10_000n} micro = ${(10n * USD * topCell) / 10_000n / USD} USDC vs the 5,000 USDC cap`);
// exactness: is every (stake x cell)/10000 exact, i.e. no flooring loss?
let floorLoss = 0;
for (const [label, risk, picks, hits, stake] of CASES)
  if ((stake * M.payRow(picks, risk)[hits]) % 10_000n !== 0n) {
    console.log(`  FLOOR LOSS in ${label}`);
    floorLoss++;
  }
console.log(`\nflooring loss cases: ${floorLoss}`);
console.log(`\nRESULT: ${bad === 0 ? "every hard-coded expected payout re-derives from the frozen paytable" : `${bad} mismatch(es)`}`);
