import fs from "node:fs";
const D = "../data/";
let tot = 0, same = 0, bad = 0, ends = { catch: 0, cash: 0, other: 0 };
for (const [a, b] of process.argv.slice(2).map((x) => x.split(":"))) {
  const A = JSON.parse(fs.readFileSync(D + "a1_" + a + ".json")), B = JSON.parse(fs.readFileSync(D + "a1_" + b + ".json"));
  for (const s of Object.keys(A.runs)) {
    const x = A.runs[s], y = B.runs[s]; let eq = 0, eq2 = 0, n = Math.max(x.hs.length, y.hs.length);
    for (let i = 0; i < n; i++) { if (x.hs[i] === y.hs[i]) eq++; if (x.hs2[i] === y.hs2[i]) eq2++; }
    tot += n; same += Math.min(eq, eq2); if (eq !== n || eq2 !== n) bad++; ends[x.caught ? "catch" : x.cash ? "cash" : "other"]++;
    console.log(a, "vs", b, "seed", s, "frames", x.hs.length, y.hs.length, "equal", eq, eq2, x.caught ? "CATCH" : x.cash ? "CASH" : "open", x.settledAt);
  }
}
console.log("TOTAL frames", tot, "identical", same, "seedsWithDiff", bad, JSON.stringify(ends));
