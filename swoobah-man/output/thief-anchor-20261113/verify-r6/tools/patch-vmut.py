p = "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/thief-anchor-20261113/verify-r6/tools/vmut.py"
s = open(p).read()
add = ('elif kind.startswith("camo"):\n'
       '    code = open("C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/thief-anchor-20261113/verify-r6/tools/camo.js.txt").read()\n'
       '    code = code.replace("@H@", H).replace("@N@", kind[4:])\n'
       '    after(code)\n')
tail = 'else:\n    sys.exit("unknown kind " + kind)'
assert s.count(tail) == 1
s = s.replace(tail, add + tail)
open(p, "w").write(s)
print("patched")
