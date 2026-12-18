import fs from "node:fs";
import { pathToFileURL as U } from "node:url";
const [, , B, A] = process.argv;
const RX = /addEventListener\("swoob:set-wager",(e=>\{.*?\})\);function Ge/;
const cut = (d) => {
  const m = fs.readFileSync(d + "/js/game.js", "utf8").match(RX);
  if (!m) throw new Error("anchor " + d);
  return m[1];
};
const lb = cut(B), la = cut(A);
console.log("BEFORE:", lb, "\nAFTER :", la);
const con = await import(U(A + "/js/keno-console.js"));
const mk = (code) =>
  new Function("v", "r", "c", "b", "l", "ot", "Cn", "return (" + code + ")");
const W = 1000000n;
const run = (code, busy, act, phase, ret, ev) => {
  const log = [];
  const c = {
    get: () => ({ phase, wager: W }),
    setWager: (m) => (log.push(["setWager", String(m)]), ret),
  };
  const b = { set: (k, x) => log.push(["store", k, x]) };
  const l = { bump: (x) => log.push(["bump", x]) };
  try {
    mk(code)(busy, { active: act }, c, b, l, "betV", con.wagerRequestOpen)(ev);
  } catch (e) {
    log.push(["throw", e.constructor.name]);
  }
  return JSON.stringify(log);
};
const TR = [false, true, 0, 1, "", "x", null, undefined];
const PH = ["pick", "drawing", "settled", "commit", "", undefined, "PICK"];
const MIC = [W, 2000000n, 7n, 0n, -1n, 10n ** 30n, 1000000, 1.5, NaN,
  "1000000", null, undefined, {}, [], true, Object(5n)];
const EV = MIC.map((micro) => ({ detail: { micro } }));
EV.push({}, { detail: null }, { detail: 5n });
const cmp = (x, y) => {
  let n = 0, diff = 0, rb = 0, ra = 0;
  const reach = new Set();
  for (const ev of EV) for (const busy of TR) for (const act of TR)
    for (const phase of PH) for (const ret of [true, false]) {
      const p = run(x, busy, act, phase, ret, ev);
      const q = run(y, busy, act, phase, ret, ev);
      n++;
      if (p !== q && ++diff < 6) console.log("DIFF", ev, busy, act, phase, p, q);
      if (p.includes("setWager")) rb++;
      if (q.includes("setWager")) {
        ra++;
        reach.add([String(busy), String(act), phase, typeof ev.detail?.micro, q].join(" | "));
      }
    }
  return { cases: n, diff, reachBefore: rb, reachAfter: ra, reach: [...reach] };
};
console.log("MAIN", cmp(lb, la));
const mut = la.replace("autoplayActive:r.active", "autoplayActive:!1");
if (mut === la) throw new Error("control mutant did not apply");
const ctl = cmp(lb, mut);
console.log("CONTROL (autoplay term off, must differ)", { cases: ctl.cases, diff: ctl.diff });
