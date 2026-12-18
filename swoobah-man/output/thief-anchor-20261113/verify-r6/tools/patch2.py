p = "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/thief-anchor-20261113/verify-r6/tools/vmut.py"
s = open(p).read()
add = ('elif kind == "sticky":\n'
       '    a = "k.strikeAtMs = play.clockMs; play.hitAtMs = play.clockMs;"\n'
       '    rep(a, "window.__stk = 1; " + a, want=2)\n'
       '    after("    if (window.__stk) { ctx.restore(); return; }")\n'
       'elif kind == "mid":\n'
       '    after("    if (play.hitAtMs > -1e8 && play.clockMs - play.hitAtMs >= 225 && play.clockMs - play.hitAtMs < 300) { ctx.restore(); return; }")\n'
       'elif kind == "late":\n'
       '    after("    if (play.hitAtMs > -1e8 && play.clockMs - play.hitAtMs >= 256 && play.clockMs - play.hitAtMs < 2000) { ctx.restore(); return; }")\n')
tail = 'else:\n    sys.exit("unknown kind " + kind)'
assert s.count(tail) == 1
s = s.replace(tail, add + tail)
open(p, "w").write(s)
print("patched")
