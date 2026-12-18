import fs from "node:fs";
const rd = (t) => Object.fromEntries(fs.readFileSync(`../logs/ui-audit-${t}.log`, "utf8")
  .trim().split("\n").map((l) => [l.slice(0, l.indexOf(" ")), l.slice(l.indexOf(" ") + 1)]));
const B = rd("before"), A = rd("after");
const norm = (s) => s.replace(/ \d+x\d+$/, "");
for (const sz of Object.keys(A)) {
  let a, b;
  try { a = JSON.parse(A[sz]); b = JSON.parse(B[sz]); } catch { console.log(sz, "PARSE", A[sz].slice(0, 90), "|", (B[sz] || "").slice(0, 90)); continue; }
  for (const st of Object.keys(a)) for (const k of ["pairs", "off", "cut"]) {
    const old = new Set(b[st][k].map(norm));
    const neu = a[st][k].filter((x) => !old.has(norm(x)));
    if (neu.length) console.log(sz, st, "NEW", k, JSON.stringify(neu));
  }
  const hs = (o) => Object.values(o).map((s) => s.hscroll).join(",");
  console.log(sz, "hscroll after", hs(a), "before", hs(b), "items", a.idle.n, b.idle.n);
}
