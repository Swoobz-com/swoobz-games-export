M = "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/"
BT = chr(96)
src = open(M + "_qa-hit-visible.mjs", encoding="utf8").read()
a = "    var n = b.w * b.h, own = 0, energy = 0, ownCyan = 0, cyan = 0, cyanOff = 0;\n"
assert src.count(a) == 1
src = src.replace(a, a + "    var __dm = []; (window.__dms = window.__dms || []).push({ w: b.w, h: b.h, d: __dm });\n")
b = "      var d = Math.abs(r - off.data[p*4]) + Math.abs(gg - off.data[p*4+1]) + Math.abs(bb - off.data[p*4+2]);\n"
assert src.count(b) == 1
src = src.replace(b, b + "      __dm.push(d);\n")
c = "  const S = await page.evaluate(" + BT + "window.__hv.strike(${CONTROL})" + BT + ");\n"
assert src.count(c) == 1
src = src.replace(c, c + "  writeFileSync(process.env.DMAP_OUT, JSON.stringify(await page.evaluate('window.__dms')));\n")
open(M + "output/thief-anchor-20261113/verify-r6/tools/diag-dmap.mjs", "w", encoding="utf8").write(src)
print("ok")
