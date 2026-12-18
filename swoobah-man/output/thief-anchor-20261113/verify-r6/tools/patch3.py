p = "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/thief-anchor-20261113/verify-r6/tools/vmut.py"
s = open(p).read()
add = ('elif kind in ("strip", "strip2"):\n'
       '    rows = (24, 54) if kind == "strip" else (22, 54)\n'
       '    code = "    if (%s) { var __u = 2 * r / 63; ctx.beginPath(); ctx.rect(x - r + 26 * __u, y - lift - r + %d * __u, 14 * __u, %d * __u); ctx.clip(); }" % (H, rows[0], rows[1] - rows[0])\n'
       '    after(code)\n')
tail = 'else:\n    sys.exit("unknown kind " + kind)'
assert s.count(tail) == 1
s = s.replace(tail, add + tail)
open(p, "w").write(s)
print("patched")
