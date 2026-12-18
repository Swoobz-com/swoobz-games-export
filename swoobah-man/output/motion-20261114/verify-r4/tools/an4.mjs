import fs from "node:fs";
const first = (a, b, k) => { for (let i = 0; i < a.length; i++) if (a[i][k] !== b[i][k]) return i; return -1; };
const at = (L, f) => JSON.stringify(L.filter((e) => e[0] === f));
const fp = (a, b) => { const fr = a.concat(b).map((x) => x[0]).filter((f) => at(a, f) !== at(b, f)); return fr.length ? Math.min(...fr) : -1; };
for (const f of process.argv.slice(2)) {
  const d = JSON.parse(fs.readFileSync(f, "utf8")), name = f.split("/").pop();
  for (const c of d.cases) {
    const rv = first(c.F.rows, c.R.rows, "st"), ch = {}, ctl = {};
    for (const k of ["px", "imp", "cue", "lan"]) ch[k] = first(c.F.rows, c.R.rows, k);
    ch.plays = fp(c.F.plays, c.R.plays);
    for (const k of ["st", "t", "px", "imp", "cue", "lan"]) ctl[k] = first(c.F.rows, c.F2.rows, k);
    ctl.plays = fp(c.F.plays, c.F2.plays);
    const dim = c.F.rows.map((r) => Number(r.imp.split(",")[1]));
    console.log(name, c.sc, c.dot, JSON.stringify(c.cell), "reveal", rv, "firstDiff", JSON.stringify(ch), "ctl", JSON.stringify(ctl), "maxDim", Math.max(...dim).toFixed(3), "plays", c.F.plays.length);
  }
}
