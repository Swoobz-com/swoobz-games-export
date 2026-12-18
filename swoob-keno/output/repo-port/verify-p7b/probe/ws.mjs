import fs from "node:fs";
const rows = JSON.parse(fs.readFileSync("../logs/wheel-rounds.json", "utf8"));
const med = (a) => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)];
const by = {};
for (const r of rows) (by[r.f] ??= []).push(r);
for (const [f, rs] of Object.entries(by)) console.log(f, "rounds", rs.length,
  "spins", rs[0].spins0 + ".." + rs.at(-1).spins0,
  "turn360", rs.filter((r) => r.t360 !== null).length, "mono", rs.filter((r) => r.mono).length,
  "restarts", rs.reduce((a, r) => a + r.restarts, 0), "t360med", med(rs.map((r) => r.t360)),
  "rearm med", med(rs.map((r) => r.rearm)), "min", Math.min(...rs.map((r) => r.rearm)),
  "max", Math.max(...rs.map((r) => r.rearm)), "shotSpan med", med(rs.map((r) => r.shotSpan)));
