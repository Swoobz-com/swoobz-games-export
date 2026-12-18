# r4c: fakereal.mjs lantern matching by sprite identity after the base frame (the phone camera moves the view)
s = open('fakereal.mjs', encoding='utf-8').read()
old = "      for (let i = 0; i < B.LANTERNS.length; i++) { const L = B.LANTERNS[i]; if (Math.abs(v.x + L.x * v.scale - cx) < 1.01 && Math.abs(v.y + L.y * v.scale - cy) < 1.01) { lan.push(Math.round(g.globalAlpha * 1e6) / 1e6); break; } }"
new = ("      if (imgs && imgs.has(img)) lan.push(Math.round(g.globalAlpha * 1e6) / 1e6);\n"
       "      else if (!imgs) for (let i = 0; i < B.LANTERNS.length; i++) { const L = B.LANTERNS[i]; if (Math.abs(v.x + L.x * v.scale - cx) < 1.01 && Math.abs(v.y + L.y * v.scale - cy) < 1.01) { lan.push(Math.round(g.globalAlpha * 1e6) / 1e6); seen.add(img); break; } }")
assert old in s
s = s.replace(old, new)
a = "const cv = document.getElementById('screen'), g = cv.getContext('2d'), di = g.drawImage; let lan = [];"
assert a in s
s = s.replace(a, "const cv = document.getElementById('screen'), g = cv.getContext('2d'), di = g.drawImage; let lan = [], imgs = null; const seen = new Set();   // base frame by position, then by sprite identity")
s = s.replace("const base = lan.slice();", "const base = lan.slice(); imgs = seen;")
open('fakereal.mjs', 'w', encoding='utf-8').write(s)
print('ok')
