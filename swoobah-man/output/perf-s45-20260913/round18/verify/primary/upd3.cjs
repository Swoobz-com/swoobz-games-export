const fs = require("fs");
const f = "VERDICT.txt";
let s = fs.readFileSync(f, "utf8");
const R = [
 ["01:13:59ZZ", "01:13:59Z"],
 ["r1-attrib 80715dc8 (raster attribution, section 6).", "r1-attrib 80715dc8 (raster attribution, section 7 point 6). Also byte-identical: a1c-vero 4bba31a9, a5c-vero cae26010, a6c-vero bffb4162."],
 ["with 416 / 351 / off-paint fills", "with 416 / 351 off-paint fills"],
 ["In-page probed Hz per launch 24-238.", "In-page probed Hz per launch 24-238 on measurement arms, 4-14 on the cA5 / cA6 control arms (the control cost itself)."]
];
for (const [a, b] of R) { if (!s.includes(a)) throw new Error("anchor " + a); s = s.replace(a, b); }
fs.writeFileSync(f, s);
