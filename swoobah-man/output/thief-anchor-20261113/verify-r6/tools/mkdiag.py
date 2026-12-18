# mkdiag.py: diagnostic COPY of _qa-hit-visible.mjs that snapshots engine state + canvas hash around undisturbedInk(). The gate itself is not touched.
BT = chr(96)
M = "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/"
src = open(M + "_qa-hit-visible.mjs", encoding="utf8").read()
a = "      var aaBefore = aa(), ref = undisturbedInk(), aaAfter = aa();\n"
assert src.count(a) == 1
b = """      var __snap = function () { var o = {}; var pl2 = P.__play(); Object.keys(pl2).forEach(function (kk) { var v = pl2[kk]; var t; try { t = (v !== null && typeof v === 'object') ? JSON.stringify(v, function (k2, v2) { return (typeof v2 === 'function') ? undefined : v2; }) : String(v); } catch (e) { t = 'UNSERIALISABLE'; } o[kk] = t; }); var st = P.roundState(); o.__phase = JSON.stringify(st.phase.kind); o.__balance = String(st.balanceLamports); return o; };
      var __hash = function () { var a2 = grabAll().data, h = 2166136261; for (var i = 0; i < a2.length; i++) { h ^= a2[i]; h = Math.imul(h, 16777619); } return (h >>> 0).toString(16); };
      var aaBefore = aa();
      var h0 = __hash(), s0 = __snap(), k0 = Object.keys(P.__play()).sort().join(',');
      var ref = undisturbedInk();
      var h1 = __hash(), s1 = __snap(), k1 = Object.keys(P.__play()).sort().join(',');
      var aaAfter = aa();
      var h2 = __hash();
      var chg = Object.keys(s1).filter(function (k3) { return s0[k3] !== s1[k3]; });
      window.__stateDiag = { hashBefore: h0, hashAfterYardstick: h1, hashAfterAA: h2, sameKeys: k0 === k1, nKeys: Object.keys(s0).length, changedKeys: chg, hitAtMs: s1.hitAtMs, ghostsHidden: s1.ghostsHidden, clockMs: s1.clockMs, aaBefore: aaBefore, aaAfter: aaAfter };
"""
src = src.replace(a, b)
c = "  const S = await page.evaluate(" + BT + "window.__hv.strike(${CONTROL})" + BT + ");\n"
assert src.count(c) == 1
src = src.replace(c, c + "  console.log('STATEDIAG ' + JSON.stringify(await page.evaluate('window.__stateDiag')));\n")
open(M + "output/thief-anchor-20261113/verify-r6/tools/diag-state.mjs", "w", encoding="utf8").write(src)
print("diag copy written")
