s = open("seam4.mjs", encoding="utf-8").read()
a = "  const seed = mode === 'eat' ? 2 : [8, 23, 34][r % 3];\n"
assert a in s
b = "  const EATSEEDS = [2, 20, 40, 39, 11, 4, 5]; const seed = mode === 'eat' ? EATSEEDS[eatTry % EATSEEDS.length] : [8, 23, 34][r % 3];\n  if (mode === 'eat') eatTry++;\n"
s = s.replace(a, b)
s = s.replace("let lastRes = null;", "let lastRes = null; let eatTry = +(process.env.EATTRY || 0);")
c = "  info.kEnd = rows.length;"
assert c in s
d = ("  if (st.ph !== 'settled') { info.capped = true; await p.evaluate(() => { window.__bot.mode = 'cash'; window.__bot.cashAfterDots = 0; });\n"
     "    for (let i = 0; i < 4000; i++) { st = await frame(); if (st.hs) sawH.add(st.hs); if (st.ph === 'settled') { if (settledAt < 0) settledAt = i; if (i - settledAt > 90) break; } } }\n"
     "  info.kEnd = rows.length;")
s = s.replace(c, d, 1)
s = s.replace("for (let i = 0; i < 9000; i++) {", "for (let i = 0; i < 6000; i++) {")
open("seam4.mjs", "w", encoding="utf-8").write(s)
print("patched")
