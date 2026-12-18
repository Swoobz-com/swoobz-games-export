// cmpgeo.mjs dir mode : compare base49 vs cand geometry dumps for every viewport
import fs from "node:fs";
const [dir, mode] = process.argv.slice(2);
const files = fs.readdirSync(dir).filter((f) => f.startsWith("cand-" + mode + "-") && f.endsWith(".json"));
let anyDiff = 0;
for (const f of files) {
  const a = JSON.parse(fs.readFileSync(dir + "/" + f.replace("cand-", "base-"), "utf8")); const b = JSON.parse(fs.readFileSync(dir + "/" + f, "utf8"));
  const diffs = [];
  if (a.n !== b.n) diffs.push("element count " + a.n + " vs " + b.n);
  for (let i = 0; i < Math.min(a.n, b.n); i++) if (JSON.stringify(a.els[i]) !== JSON.stringify(b.els[i])) diffs.push(a.els[i][0] + " " + JSON.stringify(a.els[i].slice(1)) + " -> " + JSON.stringify(b.els[i].slice(1)));
  anyDiff += diffs.length ? 1 : 0;
  console.log(f.replace("cand-", "").replace(".json", ""), "iframe", b.iframeW + "x" + b.iframeH, diffs.length ? "DIFF " + diffs.length : "IDENTICAL", diffs.slice(0, 4).join(" || "));
}
console.log("viewports with geometry diff:", anyDiff, "of", files.length);
