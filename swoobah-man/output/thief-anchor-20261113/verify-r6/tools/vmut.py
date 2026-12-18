# vmut.py <kind> <out>  -- verotty r6: my OWN one-edit mutants of the frozen worktree js/xlplay.js (scratch copies only).
# Every mutant acts only AFTER a blow (play.hitAtMs > -1e8), so the gate's undisturbed yardstick (hitAtMs = -1e9) draws the clean thief.
import sys, hashlib
SRC = r"C:\Users\Erstr\swoobz-work\swoobah-env-world\swoobah-man\js\xlplay.js"
kind, out = sys.argv[1], sys.argv[2]
s = open(SRC, "rb").read().decode("utf8")
NL = "\r\n" if "\r\n" in s else "\n"
def rep(a, b, want=1):
    global s
    a = a.replace("\n", NL); b = b.replace("\n", NL)
    k = s.count(a)
    if k != want: sys.exit("%s: anchor found %d times (want %d): %r" % (kind, k, want, a[:70]))
    s = s.replace(a, b)
ANCH = "    var sheet = art.player[playerFacing()], cl = playerClip();\n"
H = "(play.hitAtMs > -1e8 && play.clockMs >= play.hitAtMs)"
def after(code): rep(ANCH, ANCH + code + "\n")
if kind == "noblow":
    a = "if (chasing && g.col === play.col && g.row === play.row) {"
    rep(a, "if (false && chasing && g.col === play.col && g.row === play.row) {", want=2)
elif kind == "nothief":
    after("    ctx.restore(); return;")
elif kind == "vanish":
    after("    if (%s) { ctx.restore(); return; }" % H)
elif kind == "strike":
    after("    if (play.hitAtMs > -1e8 && play.clockMs - play.hitAtMs >= 0 && play.clockMs - play.hitAtMs < 200) { ctx.restore(); return; }")
elif kind.startswith("a") and kind[1:].isdigit():
    after("    if (%s) ctx.globalAlpha = ctx.globalAlpha * %s;" % (H, int(kind[1:]) / 100.0))
elif kind in ("keeptop", "keepbottom", "keepleft", "keepright"):
    R = {"keeptop":    "x - 1.5 * r, y - lift - 1.5 * r, 3 * r, 1.5 * r",
         "keepbottom": "x - 1.5 * r, y - lift, 3 * r, 1.5 * r",
         "keepleft":   "x - 1.5 * r, y - lift - 1.5 * r, 1.5 * r, 3 * r",
         "keepright":  "x, y - lift - 1.5 * r, 1.5 * r, 3 * r"}[kind]
    after("    if (%s) { ctx.beginPath(); ctx.rect(%s); ctx.clip(); }" % (H, R))
elif kind == "gray":
    after("    if (%s) ctx.filter = 'grayscale(1)';" % H)
elif kind == "flicker2":
    after("    if (%s && ((window.__pc = (window.__pc | 0) + 1) & 1)) { ctx.restore(); return; }" % H)
elif kind == "flicker3":
    after("    if (%s && ((window.__pc = (window.__pc | 0) + 1) %% 3 === 0)) { ctx.restore(); return; }" % H)
elif kind.startswith("tint"):
    k = int(kind[4:]) / 100.0
    code = open(r"C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man\output\thief-anchor-20261113\verify-r6\tools\tint.js.txt").read()
    code = code.replace("@H@", H).replace("@K@", str(k))
    after(code)
elif kind.startswith("camo"):
    code = open("C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/thief-anchor-20261113/verify-r6/tools/camo.js.txt").read()
    code = code.replace("@H@", H).replace("@N@", kind[4:])
    after(code)
elif kind == "sticky":
    a = "k.strikeAtMs = play.clockMs; play.hitAtMs = play.clockMs;"
    rep(a, "window.__stk = 1; " + a, want=2)
    after("    if (window.__stk) { ctx.restore(); return; }")
elif kind == "mid":
    after("    if (play.hitAtMs > -1e8 && play.clockMs - play.hitAtMs >= 225 && play.clockMs - play.hitAtMs < 300) { ctx.restore(); return; }")
elif kind == "late":
    after("    if (play.hitAtMs > -1e8 && play.clockMs - play.hitAtMs >= 256 && play.clockMs - play.hitAtMs < 2000) { ctx.restore(); return; }")
elif kind in ("strip", "strip2"):
    rows = (24, 54) if kind == "strip" else (22, 54)
    code = "    if (%s) { var __u = 2 * r / 63; ctx.beginPath(); ctx.rect(x - r + 26 * __u, y - lift - r + %d * __u, 14 * __u, %d * __u); ctx.clip(); }" % (H, rows[0], rows[1] - rows[0])
    after(code)
else:
    sys.exit("unknown kind " + kind)
open(out, "wb").write(s.encode("utf8"))
print(kind, "->", hashlib.md5(open(out, "rb").read()).hexdigest()[:12])
