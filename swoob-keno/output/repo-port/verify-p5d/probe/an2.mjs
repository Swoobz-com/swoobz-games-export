import { readFileSync } from "node:fs";
const P = "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoob-keno/output/repo-port/";
const J = JSON.parse(readFileSync(P + "verify-p5d/probe/keno-p5dv.json", "utf8"));
const K = JSON.parse(readFileSync(P + "verify-p5/keno-head.json", "utf8"));
const norm = (o) => JSON.stringify(o.map((x) => ({ a: x.a, b: x.b, px2: x.px2 })));
for (const vp of ["1440x900", "1280x720"]) for (const ph of ["idle", "midDraw", "settle"]) {
  const a = J.runs.find((r) => r.vp === vp)[ph], b = K.runs.find((r) => r.vp === vp)[ph];
  const keys = ["clear", "flagNumPx", "flagW", "tagH", "boardTop", "rowGap", "wrapTranslate", "W", "H"];
  const diff = keys.filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]));
  console.log(vp, ph, "overlaps(a,b,px2) same:", norm(a.overlaps) === norm(b.overlaps), "outside same:", JSON.stringify(a.outside) === JSON.stringify(b.outside), "scalar diffs:", JSON.stringify(diff), diff.map((k) => a[k] + "|" + b[k]).join(","));
}
