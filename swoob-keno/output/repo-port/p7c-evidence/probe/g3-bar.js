const { p, f, w, h, sleep, pick, target } = c;
await pick(f);
await sleep(300);
const g = await f.evaluate(() => {
  const R = (s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map((v) => +v.toFixed(1)); };
  const S = ["#v2Bet", "#v2Bet .v2-bet-val", "#v2BetV", "#v2Dec", "#v2Inc", "#v2Fire", "#v2Fire .fv", "#v2Line", ".v2-bar-txt", "#v2Auto", "#v2Turbo", "#v2Random", "#v2Clear", "#v2 .v2-plate"];
  const o = {};
  for (const s of S) o[s] = R(s);
  const v = document.querySelector("#v2Bet .v2-bet-val");
  const cs = getComputedStyle(v);
  o.valStyle = [cs.borderTopWidth, cs.paddingLeft, cs.fontSize, getComputedStyle(document.getElementById("v2BetV")).font];
  o.vh = [innerWidth, innerHeight];
  return o;
});
await p.screenshot({ path: `../shots/bar-${target}-${w}x${h}.png` });
return g;
