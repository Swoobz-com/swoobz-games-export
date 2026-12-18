import { readFileSync } from "node:fs";
const P = "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoob-keno/output/repo-port/";
const J = JSON.parse(readFileSync(P + "verify-p5d/probe/keno-p5dv.json", "utf8"));
const K = JSON.parse(readFileSync(P + "verify-p5/keno-head.json", "utf8"));
for (const r of J.runs) {
  const ph = (s) => { const x = r[s]; const real = x.overlaps.filter((o) => !o.byDesign); return `${s}: clr=${x.clear} num=${x.flagNumPx} sc=${x.flagScale} real=${real.length}${real.length ? JSON.stringify(real.map((o) => o.a + "x" + o.b + ":" + o.px2)) : ""} byDesign=${x.overlaps.length - real.length} out=${x.outside.length}`; };
  console.log(r.vp, "frame", r.hostFirstView.iframe?.slice(2).join("x"), "|", ph("idle"), "|", ph("midDraw"), "|", ph("settle"), "| nums:", r.settle.flagNums);
  console.log("   console:", r.console.length, "404keno:", r.kenoNotFound.length, "audioIdle:", JSON.stringify(r.payloadIdle.audio), "idleBytes", r.payloadIdle.bytes, "settledOk", r.settled, "drew", r.midDraw.drewSeen);
}
console.log("--- desktop vs verify-p5 (85f533489 real app) idle ---");
for (const vp of ["1440x900", "1280x720"]) {
  const a = J.runs.find((r) => r.vp === vp).idle, b = K.runs.find((r) => r.vp === vp).idle;
  const same = (x, y) => JSON.stringify(x) === JSON.stringify(y);
  console.log(vp, "overlaps same:", same(a.overlaps, b.overlaps), "outside same:", same(a.outside, b.outside), "clear", a.clear, b.clear, "flagPx", a.flagNumPx, b.flagNumPx, "boardTop", a.boardTop, b.boardTop, "rowGap", a.rowGap, b.rowGap, "tagH", a.tagH, b.tagH, "flagW", a.flagW, b.flagW);
}
