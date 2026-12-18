/* verify-r2: re-evaluates hostile.json. The harness oracle (a) flags the HOST plate request (B.PLATE_SRC, a constant, not manifest driven) as outside; exempt exactly that one URL. Everything else stays strict. */
const o = require("../hostile.json"); const PLATE = "http://127.0.0.1:5491/characterpacman/board-plate-XL.png";
let n = 0, ok = 0, bad = []; let attOut = 0, netOut = 0, mfs = 0, pixBad = 0, behBad = 0, errBad = 0, exc = 0, withReq = 0; const reqEnvZ2 = {};
for (const c of o.cases) {
  n++; const att = (c.attOutside || []).filter((a) => a[2] !== PLATE); const why = [];
  if (att.length) { why.push("attOutside " + JSON.stringify(att)); attOut++; }
  if ((c.netOutside || []).length) { why.push("netOutside " + JSON.stringify(c.netOutside)); netOut++; }
  if ((c.beh || []).length) { why.push("beh " + JSON.stringify(c.beh)); behBad++; }
  if ((c.pageErrs || []).length) { why.push("pageErrs " + JSON.stringify(c.pageErrs)); errBad++; }
  if (c.pix && !c.pix.every((p) => p.diffPx === 0)) { why.push("pix " + JSON.stringify(c.pix)); pixBad++; }
  if (c.exception) { why.push("exception " + c.exception); exc++; }
  if (!why.length) ok++; else bad.push(c.name + ": " + why.join("; "));
}
const pixCases = o.cases.filter((c) => c.pix).length, kinds = {}; o.cases.forEach((c) => { kinds[c.kind] = (kinds[c.kind] || 0) + 1; });
console.log(JSON.stringify({ cases: n, okAfterPlateExemption: ok, attOutsideNonPlate: attOut, netOutside: netOut, behBad, pageErrBad: errBad, pixBad, exceptions: exc, pixCases, kinds, ctl: o.ctl, ref404: o.ref404, summaryFromHarness: o.summary && { n: o.summary.n, ok: o.summary.ok, outside: o.summary.outside } }));
console.log(bad.slice(0, 12).join("\n"));
console.log("maxAtt", Math.max(...o.cases.map((c) => c.nAtt || 0)), "reqEnv range", Math.min(...o.cases.map((c) => c.nReqEnv)), Math.max(...o.cases.map((c) => c.nReqEnv)));
