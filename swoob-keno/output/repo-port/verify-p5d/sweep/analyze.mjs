import { readFileSync, writeFileSync } from "node:fs";
const D = "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoob-keno/output/repo-port/verify-p5d/sweep/";
const B = JSON.parse(readFileSync(D + "base85/sweep-base85.json", "utf8"));
const H = JSON.parse(readFileSync(D + "head-fbf/sweep-head-fbf.json", "utf8"));
const rg = (r) => parseFloat(r.rowGap) || null;
const out = { worse: [], minNum: {}, lowClear: {}, rowGap: {} };
for (const w of Object.keys(B)) {
  out.minNum[w] = { base: 99, head: 99 }; out.lowClear[w] = { base: [], head: [] };
  out.rowGap[w] = { tighterCells: 0, minHeadPx: 99, minBasePx: 99 };
  for (let i = 0; i < B[w].length; i++) {
    const b = B[w][i], h = H[w][i]; if (b.h !== h.h) throw new Error("misaligned");
    const prob = [];
    if (h.clear < b.clear - 0.05) prob.push(`clear ${b.clear}->${h.clear}`);
    if (h.numPx < b.numPx - 0.05) prob.push(`numPx ${b.numPx}->${h.numPx}`);
    if (h.n > b.n) prob.push(`overlaps ${b.n}->${h.n} ${JSON.stringify(h.pairs)}`);
    if (h.outside > b.outside) prob.push(`outside ${b.outside}->${h.outside} ${h.outsideWho}`);
    for (const k of Object.keys(h.pairs)) if (!(k in b.pairs) || h.pairs[k] > b.pairs[k] + 0.5) prob.push(`pair ${k} ${b.pairs[k] ?? 0}->${h.pairs[k]}`);
    if (h.numPx < 11 && h.h >= 664) prob.push(`HEAD numPx<11: ${h.numPx}`);
    if (prob.length) out.worse.push({ w, h: h.h, ge664: h.h >= 664, prob });
    if (h.h >= 664) {
      out.minNum[w].base = Math.min(out.minNum[w].base, b.numPx); out.minNum[w].head = Math.min(out.minNum[w].head, h.numPx);
      if (b.clear < 8) out.lowClear[w].base.push(b.h); if (h.clear < 8) out.lowClear[w].head.push(h.h);
      const gb = rg(b), gh = rg(h), r = out.rowGap[w];
      if ((gh ?? 99) < (gb ?? 99) - 0.05) r.tighterCells++;
      r.minHeadPx = Math.min(r.minHeadPx, gh ?? 99); r.minBasePx = Math.min(r.minBasePx, gb ?? 99);
    }
  }
}
writeFileSync(D + "ANALYSIS.json", JSON.stringify(out, null, 1));
console.log("minNum h>=664:", JSON.stringify(out.minNum));
console.log("clear<8 h>=664:", JSON.stringify(out.lowClear));
console.log("rowGap:", JSON.stringify(out.rowGap));
console.log("WORSE total:", out.worse.length, "| h>=664:", out.worse.filter((x) => x.ge664).length);
for (const x of out.worse) console.log(x.w, x.h, x.ge664 ? ">=664" : "<664 ", x.prob.join(" ; "));
