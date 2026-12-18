import { readFileSync } from "node:fs";
const S = "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoob-keno/output/repo-port/verify-p5d/sweep/";
const A = JSON.parse(readFileSync(S + "desk-base85.json", "utf8")), B = JSON.parse(readFileSync(S + "desk-head.json", "utf8"));
for (const vp of Object.keys(A)) {
  const a = A[vp], b = B[vp]; const ks = new Set([...Object.keys(a.rects), ...Object.keys(b.rects)]);
  let diff = 0, max = 0; const who = [];
  for (const k of ks) { const x = a.rects[k], y = b.rects[k]; if (!x || !y) { diff++; who.push(k + ":missing"); continue; } const d = Math.max(...x.map((v, i) => Math.abs(v - y[i]))); if (d > 0.01) { diff++; max = Math.max(max, d); if (who.length < 5) who.push(k + ":" + d.toFixed(2)); } }
  console.log(vp, "elements", ks.size, "differing", diff, "maxDelta", max, who.join(","), "| rowGap", JSON.stringify(a.rowGap), JSON.stringify(b.rowGap), "translate", JSON.stringify(a.translate), JSON.stringify(b.translate), "| flagPx same", JSON.stringify(a.flagPx) === JSON.stringify(b.flagPx), Math.min(...b.flagPx));
}
