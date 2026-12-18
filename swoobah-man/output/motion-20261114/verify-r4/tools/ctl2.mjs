import fs from "node:fs";
const J = (t) => JSON.parse(fs.readFileSync("../data/a1_" + t + ".json")).runs[7];
const fd = (a, b) => { const n = Math.min(a.hs.length, b.hs.length); let k = 0, first = -1; for (let i = 0; i < n; i++) if (a.hs[i] !== b.hs[i]) { k++; if (first < 0) first = i; } return { n, differing: k, first }; };
console.log("clean mutation control (prog += 1e-6 at frame 500, same sequence):", JSON.stringify(fd(J("CA_ctl_mut"), J("CA_ctl_plain"))));
console.log("determinism (dt 8, same sequence, ctl vs x):", JSON.stringify(fd(J("CA_desktop0_8_ctl"), J("CA_desktop0_8_x"))));
