s = open("seam.mjs", encoding="utf-8").read()
a = "  rid = r; mode = MODES[r % MODES.length]; method = r % 2 === 0 ? 'click' : 'space';\n  const seed = mode === 'eat' ? 2 : [8, 23, 34][((r >> 1) + seedOff) % 3];\n"
assert a in s
b = ("  rid = r; method = 'click';\n"
     "  if (lastRes) { const c1 = lastRes + ':click', c2 = lastRes + ':space'; method = !covered.has(c1) ? 'click' : (!covered.has(c2) ? 'space' : (r % 2 ? 'click' : 'space')); }\n"
     "  const cur = lastRes ? lastRes + ':' + method : null;\n"
     "  const uncAfter = ['catch:click', 'catch:space', 'cash:click', 'cash:space'].filter((c) => !covered.has(c) && c !== cur);\n"
     "  const nCatch = uncAfter.filter((c) => c.startsWith('catch')).length, nCash = uncAfter.filter((c) => c.startsWith('cash')).length;\n"
     "  mode = nCatch > 0 && nCatch >= nCash ? 'eat' : 'cash';\n"
     "  const seed = mode === 'eat' ? 2 : [8, 23, 34][r % 3];\n")
s = s.replace(a, b)
s = s.replace("const MODES = ['eat', 'cash', 'eat', 'cash', 'eat', 'eat', 'cash', 'eat'];", "const MODES = []; const covered = new Set(); let lastRes = null;")
c = "  log.rounds.push(info);\n"
assert c in s
d = ("  log.rounds.push(info);\n"
     "  { const okStart = before.t === 'NEW ROUND' && !before.d && info.afterPress.run === true; if (okStart && lastRes) covered.add(lastRes + ':' + method); info.okStart = okStart; info.combo = lastRes ? lastRes + ':' + method : null;\n"
     "    lastRes = /BUSTER/.test(st.ban) ? 'catch' : (/CASHED/.test(st.ban) ? 'cash' : null); info.resType = lastRes; }\n"
     "  if (covered.size === 4) break;\n")
s = s.replace(c, d)
open("seam4.mjs", "w", encoding="utf-8").write(s)
