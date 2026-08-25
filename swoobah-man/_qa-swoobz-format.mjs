/* _qa-swoobz-format.mjs — C3: what formatMultiplier ACTUALLY PRINTS.
 * READ ONLY. Loads js/xlmath.js the way _qa-xl-money.mjs does.
 */
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';

const SRC = readFileSync('js/xlmath.js', 'utf8');
new Function(SRC).call(globalThis);
const X = globalThis.SwoobahXL;
const F = X.formatMultiplier;
const L = X.LADDER;

const line = (label, val) => {
  let printed;
  try { printed = JSON.stringify(F(val)); } catch (e) { printed = 'THREW: ' + e.message; }
  console.log(`  ${String(label).padEnd(34)} bps=${String(val).padStart(9)}  ->  ${printed}`);
};

console.log('=== C3a · THE REQUIRED SPECIMENS ===');
line('zero', 0n);
line('one bps (smallest unit)', 1n);
line('ONE_X_BPS (whole / the floor)', X.ONE_X_BPS);
line('LADDER[1]  (game rung 1)', L[1]);
line('LADDER[2]  (game rung 2)', L[2]);
line('99999n     (just under 10x)', 99999n);
line('100000n    (exactly 10x)', 100000n);
line('MAX_WIN_BPS (the 5000x cap)', X.MAX_WIN_BPS);

console.log('\n=== C3b · NEGATIVE / ZERO / NON-BIGINT INPUT ===');
line('negative -1n', -1n);
line('negative -10000n', -10000n);
line('Number 0 (a UI mistake)', 0);
line('Number 12345 (a UI mistake)', 12345);
line('undefined', undefined);
line('null', null);
line('string "10000"', '10000');

console.log('\n=== C3c · THE 10x SEAM, dot by dot ===');
for (const b of [99895n, 99899n, 99900n, 99989n, 99990n, 99998n, 99999n, 100000n, 100001n, 100099n, 100100n]) line('seam', b);
/* and the REAL consecutive ladder rungs that straddle 10x */
let seam = L.findIndex((v) => v >= 100000n);
console.log(`\n  the real ladder rungs across the seam (first rung >= 10x is ${seam}):`);
for (let r = seam - 2; r <= seam + 2; r++) {
  console.log(`    rung ${String(r).padStart(4)}  bps=${String(L[r]).padStart(8)}  -> ${JSON.stringify(F(L[r]))}`);
}

console.log('\n=== C3d · THE RUN-UP RANGE 0.00x .. 1.00x (all 41 rungs, every 5th) ===');
for (let r = 0; r <= X.RUNUP_RUNGS; r++) {
  if (r % 5 !== 0 && r !== 1 && r !== X.RUNUP_RUNGS) continue;
  console.log(`    run-up rung ${String(r).padStart(2)}  -> ${JSON.stringify(F(X.runupValueBps(r)))}`);
}
/* does the third decimal ever carry information in the run-up? */
const runupDigits = new Set();
for (let r = 0; r <= X.RUNUP_RUNGS; r++) runupDigits.add(F(X.runupValueBps(r)).slice(-2, -1));
console.log(`    distinct THIRD-DECIMAL digits across the whole run-up: ${[...runupDigits].sort().join(',')}`);

console.log('\n=== C3e · THE CAP + THE TOP OF THE LADDER ===');
console.log(`    capRung()=${X.capRung()}  LADDER.length=${L.length}`);
for (const r of [X.capRung() - 1, X.capRung()]) {
  console.log(`    rung ${r}  bps=${L[r]}  -> ${JSON.stringify(F(L[r]))}`);
}
console.log(`    thousands separator present at the cap? ${/[,. ]\d{3}[,. ]/.test(F(X.MAX_WIN_BPS)) ? 'yes' : 'NO'}`);
console.log(`    the cap string, character by character: ${[...F(X.MAX_WIN_BPS)].join(' ')}`);

console.log('\n=== C3f · DOES THE HEADER COMMENT\'S JUSTIFICATION HOLD ALL THE WAY TO 10x? ===');
/* the claim at js/xlmath.js:310-313: "at +0.35% two consecutive rungs are
 * closer than a hundredth, so two decimals would print the same multiplier
 * next to two different amounts of money" — for bps < 100000n (i.e. < 10x). */
const twoDec = (bps) => {
  const whole = bps / 10000n;
  const h = (bps % 10000n) / 100n;
  return whole.toString() + '.' + h.toString().padStart(2, '0') + 'x';
};
const threeDec = (bps) => {
  const whole = bps / 10000n;
  const t = (bps % 10000n) / 10n;
  return whole.toString() + '.' + t.toString().padStart(3, '0') + 'x';
};
let twoCollisions = 0, lastTwoCollision = -1, threeCollisions = 0;
let firstCleanRung = -1;
for (let r = 0; r + 1 < L.length && L[r + 1] < 100000n; r++) {
  if (twoDec(L[r]) === twoDec(L[r + 1])) { twoCollisions++; lastTwoCollision = r; firstCleanRung = -1; }
  else if (firstCleanRung === -1) firstCleanRung = r;
  if (threeDec(L[r]) === threeDec(L[r + 1])) threeCollisions++;
}
console.log(`    rungs strictly below 10x: ${L.filter((v) => v < 100000n).length}`);
console.log(`    TWO-decimal collisions among consecutive rungs below 10x : ${twoCollisions}`);
console.log(`    THREE-decimal collisions among consecutive rungs below 10x: ${threeCollisions}`);
console.log(`    LAST rung where two decimals collide: ${lastTwoCollision}  bps=${L[lastTwoCollision]}  -> ${F(L[lastTwoCollision])} / ${F(L[lastTwoCollision + 1])} (two-dec: ${twoDec(L[lastTwoCollision])} = ${twoDec(L[lastTwoCollision + 1])})`);
console.log(`    FIRST rung above which two decimals NEVER collide again: ${lastTwoCollision + 1}  -> ${F(L[lastTwoCollision + 1])}`);
console.log(`    so the justification holds on rungs 0..${lastTwoCollision} and is DECORATIVE on rungs ${lastTwoCollision + 1}..${seam - 1} (${F(L[lastTwoCollision + 1])} .. ${F(L[seam - 1])})`);
/* the arithmetic in closed form: a gap of 0.01x = 100 bps is first exceeded when
 * L[r]*0.0035 >= 100 bps, i.e. L[r] >= 28572 bps = 2.8572x */
console.log(`    closed form: the step first reaches 0.01x when L[r] >= ceil(100/0.0035) = 28572 bps = 2.8572x`);

console.log('\n=== C3g · TRUNCATION DIRECTION (does display err toward the house?) ===');
for (const b of [10039n, 19999n, 100099n, 499999n]) {
  console.log(`    bps=${b} -> ${JSON.stringify(F(b))}   (exact ${Number(b) / 10000}x)`);
}

console.log('\n=== C3h · MONEY FORMATTER PRESENT? ===');
console.log(`    SwoobahXL keys: ${Object.keys(X).join(', ')}`);
console.log(`    formatUsd on SwoobahXL? ${'formatUsd' in X ? 'yes' : 'NO'}`);

mkdirSync('output/swoobzqa', { recursive: true });
writeFileSync('output/swoobzqa/format-probe.json', JSON.stringify({
  zero: F(0n), oneBps: F(1n), oneX: F(X.ONE_X_BPS), rung1: F(L[1]), rung2: F(L[2]),
  b99999: F(99999n), b100000: F(100000n), cap: F(X.MAX_WIN_BPS), negative: F(-1n),
  twoCollisions, threeCollisions, lastTwoCollision, seamRung: seam,
}, null, 2));
console.log('\nwrote output/swoobzqa/format-probe.json');
