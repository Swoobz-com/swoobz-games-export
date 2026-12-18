import fs from "node:fs";
const OUT = "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoob-keno/output/repo-port/verify-p7d";
const o = JSON.parse(fs.readFileSync(`${OUT}/t5-old.json`)), n = JSON.parse(fs.readFileSync(`${OUT}/t5-new.json`));
let total = 0, diffs = 0;
for (const sz of Object.keys(n)) for (const st of ["closed", "open"]) {
	const A = o[sz][st].boxes, B = n[sz][st].boxes;
	const keys = new Set([...Object.keys(A), ...Object.keys(B)]);
	for (const k of keys) { total++; if (JSON.stringify(A[k]) !== JSON.stringify(B[k])) { diffs++; console.log("DIFF", sz, st, k, JSON.stringify(A[k]), "->", JSON.stringify(B[k])); } }
	for (const k of ["valBox"]) if (JSON.stringify(o[sz][st][k]) !== JSON.stringify(n[sz][st][k])) console.log("DIFF", sz, st, k);
	console.log(sz, st, "afterInc", JSON.stringify(n[sz].afterInc), "old", JSON.stringify(o[sz].afterInc), "afterDec", n[sz].afterDec, o[sz].afterDec);
}
console.log("boxes compared", total, "differences", diffs);
