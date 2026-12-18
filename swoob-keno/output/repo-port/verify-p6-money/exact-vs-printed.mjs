// Independent re-derivation of every keno RTP figure, exact rationals, my own hypergeometric.
// Uses the FROZEN math.js only for payRow (the paytable literals). rtpRational is recomputed here.
// Then runs the SHIPPED pay-disclosure.js with the SHIPPED math.js and compares printed vs exact.
import { pathToFileURL } from "node:url";
import { join } from "node:path";

const SRC = process.argv[2]; // frozen source tree
const SHIP = process.argv[3]; // app/platform/public/originals/keno

const frozen = await import(pathToFileURL(join(SRC, "js/math.js")).href);
const shippedMath = await import(pathToFileURL(join(SHIP, "js/math.js")).href);
const disc = await import(pathToFileURL(join(SHIP, "js/pay-disclosure.js")).href);

// my own binomial
function C(n, k) {
  if (k < 0 || k > n) return 0n;
  let r = 1n;
  for (let i = 0n; i < BigInt(k); i++) r = (r * (BigInt(n) - i)) / (i + 1n);
  return r;
}
const POOL = 40,
  BALLS = 10;
const DEN_ALL = C(POOL, BALLS);

// exact RTP in bps as a rational num/den, computed from scratch:
// sum_k C(picks,k)*C(40-picks,10-k)*row[k] / C(40,10)   -- row is already in bps
function myRtpRational(picks, risk) {
  const row = frozen.payRow(picks, risk);
  let num = 0n;
  for (let k = 0; k <= picks; k++) {
    const ways = C(picks, k) * C(POOL - picks, BALLS - k);
    num += ways * BigInt(row[k]);
  }
  return { num, den: DEN_ALL };
}

const gcd = (a, b) => (b ? gcd(b, a % b) : a);
const norm = (r) => {
  const g = gcd(r.num < 0n ? -r.num : r.num, r.den);
  return { num: r.num / g, den: r.den / g };
};
const eq = (a, b) => a.num * b.den === b.num * a.den;
const lt = (a, b) => a.num * b.den < b.num * a.den;

// exact decimal string of num/den percent, 8 decimals, truncated (never rounds up)
function exactStr(r, dp = 8) {
  const scale = 10n ** BigInt(dp);
  const whole = (r.num * scale) / (r.den * 100n); // bps -> percent
  return `${whole / scale}.${String(whole % scale).padStart(dp, "0")}`;
}

const risks = [...frozen.RISKS];
const lines = [];
let findings = 0;

lines.push("== 1. my hypergeometric vs frozen math.js rtpRational, 4 risks x 10 picks ==");
let agree = 0,
  dis = 0;
for (const risk of risks)
  for (let n = 1; n <= 10; n++) {
    const mine = myRtpRational(n, risk);
    const theirs = frozen.rtpRational(n, risk);
    if (eq(mine, theirs)) agree++;
    else {
      dis++;
      lines.push(`  MISMATCH ${risk}/${n}: mine ${mine.num}/${mine.den} theirs ${theirs.num}/${theirs.den}`);
    }
  }
lines.push(`  agree ${agree} / disagree ${dis}`);
if (dis) findings++;

lines.push("");
lines.push("== 2. shipped math.js vs frozen math.js (payRow + rtpRational) ==");
let sdis = 0;
for (const risk of risks)
  for (let n = 1; n <= 10; n++) {
    const a = [...frozen.payRow(n, risk)].join(",");
    const b = [...shippedMath.payRow(n, risk)].join(",");
    if (a !== b) {
      sdis++;
      lines.push(`  PAYROW MISMATCH ${risk}/${n}`);
    }
    if (!eq(frozen.rtpRational(n, risk), shippedMath.rtpRational(n, risk))) {
      sdis++;
      lines.push(`  RTP MISMATCH ${risk}/${n}`);
    }
  }
lines.push(`  differences: ${sdis}`);
if (sdis) findings++;

lines.push("");
lines.push("== 3. per-risk per-pick exact RTP (my derivation), and the floor/ceil in bps ==");
const perRisk = {};
for (const risk of risks) {
  lines.push(`  -- ${risk} --`);
  const rows = [];
  for (let n = 1; n <= 10; n++) {
    const r = norm(myRtpRational(n, risk));
    const fl = r.num / r.den;
    const ce = (r.num + r.den - 1n) / r.den;
    rows.push({ n, r, fl, ce });
    lines.push(
      `   picks ${String(n).padStart(2)}  exact ${exactStr(r)}%  floorBps ${fl}  ceilBps ${ce}`,
    );
  }
  const min = rows.reduce((a, b) => (lt(b.r, a.r) ? b : a));
  const max = rows.reduce((a, b) => (lt(a.r, b.r) ? b : a));
  perRisk[risk] = { rows, min, max };
  lines.push(
    `   exact MIN ${exactStr(min.r)}% (picks ${min.n})   exact MAX ${exactStr(max.r)}% (picks ${max.n})`,
  );
  lines.push(
    `   max-of-floors ${rows.reduce((a, b) => (b.fl > a ? b.fl : a), 0n)}  min-of-floors ${rows.reduce((a, b) => (b.fl < a ? b.fl : a), 99999n)}`,
  );
}

lines.push("");
lines.push("== 4. SHIPPED pay-disclosure.js output, printed vs exact ==");
const fmt2 = (bps) => `${bps / 100n}.${String(bps % 100n).padStart(2, "0")}`;
lines.push("| risk | printed low | printed high | exact MIN | exact MAX | low<=min? | high<=max? | low tight? | high tight? |");
lines.push("|---|---|---|---|---|---|---|---|---|");
for (const risk of risks) {
  const text = disc.payDisclosureText(shippedMath, risk, "X");
  const m = /return to player (\d+\.\d+)% to (\d+\.\d+)%/.exec(text);
  if (!m) {
    lines.push(`  ${risk}: NO RANGE PARSED from: ${text}`);
    findings++;
    continue;
  }
  const toBps = (s) => {
    const p = /^(\d+)\.(\d{2})$/.exec(s);
    if (!p) throw new Error(`not 2dp: ${s}`);
    return BigInt(p[1]) * 100n + BigInt(p[2]);
  };
  const lo = toBps(m[1]),
    hi = toBps(m[2]);
  const { min, max } = perRisk[risk];
  const loOk = lo * min.r.den <= min.r.num;
  const hiOk = hi * max.r.den <= max.r.num;
  const loTight = (lo + 1n) * min.r.den > min.r.num;
  const hiTight = (hi + 1n) * max.r.den > max.r.num;
  if (!loOk || !hiOk) findings++;
  lines.push(
    `| ${risk} | ${m[1]} | ${m[2]} | ${exactStr(min.r)} | ${exactStr(max.r)} | ${loOk ? "YES" : "NO -- OVER-CLAIM"} | ${hiOk ? "YES" : "NO -- OVER-CLAIM"} | ${loTight ? "yes" : "no"} | ${hiTight ? "yes" : "no"} |`,
  );
  // every pick row must be >= printed low, and its own floor inside [lo,hi]
  for (const row of perRisk[risk].rows) {
    if (!(lo * row.r.den <= row.r.num)) {
      lines.push(`   ROW BELOW LOW: ${risk}/${row.n} exact ${exactStr(row.r)} < printed ${m[1]}`);
      findings++;
    }
    if (row.fl < lo || row.fl > hi)
      lines.push(`   note: ${risk}/${row.n} own floor ${row.fl} outside printed [${lo},${hi}]`);
  }
  lines.push(`   full sentence: ${text}`);
}

lines.push("");
lines.push("== 5. the CHIP: floor(printedHighBps/10) vs floor(exactMaxBps/10) ==");
for (const risk of risks) {
  const text = disc.payDisclosureText(shippedMath, risk, "X");
  const m = /return to player (\d+\.\d+)% to (\d+\.\d+)%/.exec(text);
  const hiBps = BigInt(m[2].split(".")[0]) * 100n + BigInt(m[2].split(".")[1]);
  const { max } = perRisk[risk];
  const chipTenths = hiBps / 10n;
  const honestTenths = max.r.num / (max.r.den * 10n);
  const ok = chipTenths <= honestTenths;
  if (!ok) findings++;
  lines.push(
    `  ${risk}: chip ${chipTenths / 10n}.${chipTenths % 10n}%  honest floor ${honestTenths / 10n}.${honestTenths % 10n}%  ${ok ? "OK" : "OVER-CLAIM"}`,
  );
}

lines.push("");
lines.push("== 6. band sanity (must read like a percentage) and Tim rule 92<=RTP<100 ==");
for (const risk of risks) {
  const { min, max } = perRisk[risk];
  lines.push(`  ${risk}: exact band ${exactStr(min.r, 4)}% .. ${exactStr(max.r, 4)}%`);
  for (const row of perRisk[risk].rows) {
    if (row.r.num * 1n >= 10000n * row.r.den) {
      lines.push(`  OVER 100%: ${risk}/${row.n}`);
      findings++;
    }
    if (row.r.num < 9200n * row.r.den) {
      lines.push(`  UNDER 92%: ${risk}/${row.n} = ${exactStr(row.r)}`);
      findings++;
    }
  }
}

lines.push("");
lines.push(`RESULT: ${findings === 0 ? "no over-claim / no rule break found" : `${findings} problem(s)`}`);
console.log(lines.join("\n"));
