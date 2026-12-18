/* verify-r3 - row-by-row delta of the gap tables of two builds (same dots, same ticks, same order). */
import { readFileSync } from "node:fs";
const [a, b] = [process.argv[2], process.argv[3]].map((n) => JSON.parse(readFileSync("gap/" + n + ".json", "utf8")));
const f = (x) => (x >= 0 ? "+" : "") + x.toFixed(3);
const cmp = (name, A, B, keyOf) => {
  if (A.length !== B.length) console.log("  !! " + name + " row count differs " + A.length + " vs " + B.length);
  const G = new Map();
  for (let i = 0; i < Math.min(A.length, B.length); i++) {
    const x = A[i], y = B[i];
    if (x.miss || y.miss || x.error || y.error) continue;
    const k = keyOf(x);
    if (keyOf(y) !== k || x.frame !== y.frame) { const kk = "!! state mismatch"; G.set(kk, (G.get(kk) || []).concat([[0, 0, 0, 0]])); continue; }
    if (!G.has(k)) G.set(k, []);
    G.get(k).push([y.footTop - x.footTop, y.inkTop - x.inkTop, y.eDy - x.eDy, y.boxDy - x.boxDy]);
  }
  for (const [k, d] of [...G.entries()].sort()) {
    const mx = (j) => d.reduce((m, r) => Math.abs(r[j]) > Math.abs(m) ? r[j] : m, 0);
    console.log("  " + k.padEnd(28) + " n " + String(d.length).padStart(4) + "  d footTop " + f(mx(0)) + "  d inkTop " + f(mx(1)) +
                "  shadow moved " + f(mx(2)) + "  box moved " + f(mx(3)));
  }
};
console.log("== " + process.argv[3] + " minus " + process.argv[2] + " (largest row delta per group, cells)");
cmp("hunter", a.hunter, b.hunter, (r) => "warden " + r.clip + "|" + r.face);
cmp("hunterReal", a.hunterReal, b.hunterReal, (r) => "warden " + r.stage + "/" + r.clip + "|" + r.face);
cmp("cast", a.cast, b.cast, (r) => (r.who === "thief" ? "thief " : "ghost ") + r.clip + (r.striking ? "*" : "") + "|" + r.face);
