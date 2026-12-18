import { pathToFileURL as U } from "node:url";
const [, , B, A] = process.argv;
const b = await import(U(B + "/js/keno-console.js"));
const a = await import(U(A + "/js/keno-console.js"));
const L = (await import(U(A + "/js/round-host.js"))).WAGER_LADDER;
const J = (k, v) => (typeof v === "bigint" ? v + "n" : v);
const S = (x) => (x === undefined ? "undef" : JSON.stringify(x, J));
let seed = 7n;
const rnd = (m) => {
  seed = (seed * 6364136223846793005n + 1442695040888963407n) & ((1n << 64n) - 1n);
  return Number((seed >> 33n) % BigInt(m));
};
const T = {};
const tr = (f, m) => {
  try { return S(f(m)); } catch (e) { return "throw " + e.message; }
};
const eq = (name, f) => {
  T[name] ??= { n: 0, diff: 0 };
  const p = tr(f, b), q = tr(f, a);
  T[name].n++;
  if (p !== q && ++T[name].diff < 4) console.log("DIFF", name, p, q);
};
const H = ["7", "0.01", "1000", "2,5", "abc", "", "0", "-1", "1e3", "0x10", "+5",
  "  5  ", "1,000", "1.000,50", "0.1000001", "0.100000", "9007199254740993",
  "9999999", ".5", "5.", ".", ",", "1_0", "1 0", "0.000001", "0.0000001",
  "99999999", null, undefined, 5, 5n];
const strs = [...H];
for (let i = 0; i < 6000; i++) {
  const d = rnd(8), w = String(rnd(20000000));
  const f = String(rnd(10 ** d)).padStart(d, "0");
  strs.push(d ? w + (rnd(2) ? "." : ",") + f : w);
}
const open = [() => true, () => false, (m) => m <= 5000000n,
  (m) => m !== 1000000n, (m) => m >= 10000000n];
const mics = [0n, -1n, 10n ** 20n, 7, null];
for (const s of strs) {
  eq("parseStakeMicro", (m) => m.parseStakeMicro(s));
  const mic = a.parseStakeMicro(s);
  if (typeof mic === "bigint") mics.push(mic);
}
for (const mic of mics) {
  if (typeof mic === "bigint") eq("fmtMicro", (m) => m.fmtMicro(mic));
  open.forEach((o, i) => eq("stakeRungFor/mask" + i, (m) => m.stakeRungFor(mic, L, o)));
}
const SET = ["off", "", "0", "1", "5", "10", "9999", "10000", "01", "1.5", "-1",
  "abc", null, undefined, 5, "Off"];
for (let i = 1; i < 10000; i += 7) SET.push(String(i));
const WG = [...L, 0n, -1n, 1, "1000000", null, 7n];
for (const s of SET) for (const w of WG)
  eq("lossLimitMicro", (m) => m.lossLimitMicro(s, w));
const LIM = [null, undefined, 0n, 1n, 1000000n, 5000000n, 999900000000n, 5, "5"];
const AM = [0n, 1n, 999999n, 1000000n, 1000001n, 5000000n, 10n ** 12n];
for (const l of LIM) for (const x of AM) for (const y of AM)
  eq("lossLimitReached", (m) => m.lossLimitReached(l, x, y));
const R = ["", "0", "00", "1", "7", "500", "501", "1000", "5000", "123456", "999999",
  "1000000", "12abc", " 7 ", "-1", "1.5", "007", null, undefined, 7];
for (let i = 0; i < 2000; i++) R.push(String(rnd(1200000)));
for (const r of R) eq("parseRounds", (m) => m.parseRounds(r));
for (const k of ["AUTO_ROUNDS_MAX", "AUTO_ROUNDS_MIN", "LOSS_OFF", "MICRO_PER_UNIT",
  "PACES", "WHEEL_SPIN_MS", "INSTANT_ONE_CUE", "PACE_LABEL"]) eq("const " + k, (m) => m[k]);
console.log("ladder", S(L), "cap", a.AUTO_ROUNDS_MAX, "digits", a.AUTO_ROUNDS_DIGITS);
console.table(T);
