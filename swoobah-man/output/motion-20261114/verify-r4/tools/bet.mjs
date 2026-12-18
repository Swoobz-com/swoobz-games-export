import fs from "node:fs";
const L = JSON.parse(fs.readFileSync("../data/a4_CA_d0_lo.json")), H = JSON.parse(fs.readFileSync("../data/a4_CA_d0_hi.json"));
let eq = 0, tot = 0;
L.cases.forEach((c, i) => { for (const k of ["F", "R"]) c[k].rows.forEach((r, j) => { tot++; const q = H.cases[i][k].rows[j]; if (["st", "t", "imp", "cue"].every((f) => r[f] === q[f])) eq++; }); });
const pl = L.cases.every((c, i) => ["F", "R"].every((k) => JSON.stringify(c[k].plays) === JSON.stringify(H.cases[i][k].plays)));
console.log("amtLo", L.amt, "amtHi", H.amt, "frames", tot, "equalFrames", eq, "playLogsIdentical", pl, "playsExample", JSON.stringify(L.cases[0].R.plays));
