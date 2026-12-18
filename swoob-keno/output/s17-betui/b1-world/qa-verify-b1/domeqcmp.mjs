import { readFileSync } from "node:fs";
const a = JSON.parse(readFileSync("domeq-n3/domeq-" + process.argv[2] + ".json", "utf8")), b = JSON.parse(readFileSync("domeq-b1/domeq-" + process.argv[2] + ".json", "utf8"));
for (const st of Object.keys(a)) {
  const A = a[st], B = b[st] || {}; const pa = Object.keys(A), pb = new Set(Object.keys(B));
  const onlyA = pa.filter(k => !pb.has(k)), onlyB = [...pb].filter(k => !(k in A));
  const diffs = {}; const samples = []; let rectD = 0, cmp = 0;
  for (const k of pa) { if (!(k in B)) continue; cmp++; const x = A[k], y = B[k];
    for (const p of Object.keys(x)) { if (p === "rect") { if (x.rect.some((v, i) => Math.abs(v - y.rect[i]) > 0.6)) { rectD++; if (samples.length < 8) samples.push(k.slice(-60) + " rect " + x.rect + " -> " + y.rect); } continue; }
      if (x[p] !== y[p]) { diffs[p] = (diffs[p] || 0) + 1; if (samples.length < 8 && p !== "cls") samples.push(k.slice(-60) + " " + p + ": " + String(x[p]).slice(0, 40) + " -> " + String(y[p]).slice(0, 40)); } } }
  console.log(st.padEnd(10), "elements n3", pa.length, "b1", pb.size, "compared", cmp, "only-n3", onlyA.length, "only-b1", onlyB.length, "rect diffs >0.6px", rectD, "prop diffs", JSON.stringify(diffs));
  samples.forEach(s => console.log("     ", s));
}
