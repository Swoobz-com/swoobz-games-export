import { readFileSync } from "node:fs";
const D = "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoob-keno/output/repo-port/verify-p5d/sweep/";
const B = JSON.parse(readFileSync(D + "base85/sweep-base85.json", "utf8")), H = JSON.parse(readFileSync(D + "head-fbf/sweep-head-fbf.json", "utf8"));
for (const w of Object.keys(H)) for (let i = 0; i < H[w].length; i++) {
  const h = H[w][i], b = B[w][i]; if (h.h < 664) continue;
  if (h.n > 0 || h.outside > 0 || h.clear < 8 || b.n > 0 || b.clear < 8) {
    const k = (x) => `n=${x.n} clr=${x.clear} num=${x.numPx} gap=${x.rowGap} ${JSON.stringify(x.pairs)}`;
    console.log(w, h.h, "| B:", k(b), "| H:", k(h));
  }
}
