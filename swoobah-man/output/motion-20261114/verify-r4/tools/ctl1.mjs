import fs from "node:fs";
const J = (t) => JSON.parse(fs.readFileSync("../data/a1_" + t + ".json")).runs;
const M = J("CA_mut_x"), C = J("CA_desktop0_16.667_c"), N = J("CA_desktop0_16.667_n"), D = J("CA_desktop0_8_ctl"), E = J("CA_desktop0_8_x");
const fd = (a, b) => { const n = Math.min(a.hs.length, b.hs.length); let k = 0, first = -1; for (let i = 0; i < n; i++) if (a.hs[i] !== b.hs[i]) { k++; if (first < 0) first = i; } return { n, differing: k, first }; };
console.log("MUTATION control (prog += 1e-6 at frame 500) seed7:", JSON.stringify(fd(M[7], C[7])), "seed37:", JSON.stringify(fd(M[37], N[37])));
console.log("DT control (8 ms vs 16.667 ms) seed7:", JSON.stringify(fd(D[7], C[7])));
