# mutate.py <kind> <out>   one-edit mutants of the frozen worktree xlplay.js (scratch copies only)
import sys, hashlib
SRC = r"C:\Users\Erstr\swoobz-work\swoobah-env-world\swoobah-man\js\xlplay.js"
kind, out = sys.argv[1], sys.argv[2]
s = open(SRC, "rb").read().decode("utf8")
NL = "\r\n" if "\r\n" in s else "\n"
BS = chr(92)  # backslash
def rep(a, b):
    global s
    a = a.replace("\n", NL); b = b.replace("\n", NL)
    k = s.count(a)
    if k != 1: sys.exit(kind + ": anchor landed %d times: %r" % (k, a[:80]))
    s = s.replace(a, b)
HSH = "    ctx.fillStyle = PLAYER_SHADOW_FILL;\n    ctx.beginPath();\n    ctx.ellipse(x, y,\n                PLAYER_SHADOW_RX_CELLS * s * shrink * 1.2, PLAYER_SHADOW_RY_CELLS * s * shrink * 1.2, 0, 0, TAU);\n    ctx.fill();\n    ctx.imageSmoothingEnabled = true;"
def hshadow(alpha):
    rep(HSH, HSH.replace("ctx.fillStyle = PLAYER_SHADOW_FILL;", "ctx.fillStyle = 'rgba(0,0,0,%s)';" % alpha))
ORIG_KIND = kind
if kind.startswith("lf_"):     # engine lift FORMULA changed (+1.2 squares) on top of another mutant
    rep("    var lift = (HUNTER_ART_LIFT_CELLS + hdrop) * s + rise * HUNTER_ART_BOB_FRAC * ra;", "    var lift = (HUNTER_ART_LIFT_CELLS + hdrop) * s + rise * HUNTER_ART_BOB_FRAC * ra + 1.2 * s;")
    kind = kind[3:]
if kind.startswith("wsa"):
    hshadow(int(kind[3:]) / 100.0)
elif kind == "ws_nofill":
    rep(HSH, HSH.replace("    ctx.fill();\n    ctx.imageSmoothingEnabled", "    ctx.imageSmoothingEnabled"))
elif kind == "ws_nowarden":
    rep("    var ra = HUNTER_ART_RADIUS_CELLS * s;\n", "    if (1) { ctx.restore(); return; }\n    var ra = HUNTER_ART_RADIUS_CELLS * s;\n")
elif kind == "ws_nobody":
    rep("    var hv = hunterAlive(play.hunter);\n    var cl = hunterClip(play.hunter);\n", "    if (1) { ctx.restore(); return; }\n    var hv = hunterAlive(play.hunter);\n    var cl = hunterClip(play.hunter);\n")
elif kind == "ws_otherfill":
    hshadow(0)
    rep("    ctx.imageSmoothingEnabled = true;\n    ctx.imageSmoothingQuality = 'high';\n    /* R5 \u00b7 THE LOOM.",
        "    ctx.fillStyle = 'rgba(0,0,0,0.42)'; ctx.beginPath(); ctx.ellipse(x, y, PLAYER_SHADOW_RX_CELLS * s * shrink * 1.2, PLAYER_SHADOW_RY_CELLS * s * shrink * 1.2, 0, 0, TAU); ctx.fill();\n    ctx.imageSmoothingEnabled = true;\n    ctx.imageSmoothingQuality = 'high';\n    /* R5 \u00b7 THE LOOM.")
elif kind == "hv_noblow":      # r6: the chase never strikes (both contact tests disabled) -> no blow lands
    a = "        if (chasing && g.col === play.col && g.row === play.row) { k.strikeAtMs = play.clockMs;"
    if s.count(a.replace("\n", NL)) != 2: sys.exit("hv_noblow: expected 2 strike sites")
    s = s.replace(a, a.replace("if (chasing &&", "if (false && chasing &&"))
elif kind.startswith("hv_"):
    ANCH = "    var sheet = art.player[playerFacing()], cl = playerClip();\n"
    cond = {"hv_nothief": "1",
            "hv_vanish": "play.hitAtMs > -1e8 && play.clockMs >= play.hitAtMs",
            "hv_strikeonly": "play.hitAtMs > -1e8 && play.clockMs - play.hitAtMs < 200"}
    if kind in cond:
        rep(ANCH, ANCH + "    if (" + cond[kind] + ") { ctx.restore(); return; }\n")
    elif kind.startswith("hv_a"):
        a = int(kind[4:]) / 100.0
        rep(ANCH, ANCH + "    if (play.hitAtMs > -1e8 && play.clockMs >= play.hitAtMs) ctx.globalAlpha = ctx.globalAlpha * " + str(a) + ";\n")
    else: sys.exit("unknown hv kind")
elif kind.startswith("sm_"):
    name, al = kind[3:].rsplit("_", 1)
    R = {"chest": (-0.25, -0.30, 0.5, 0.30), "head": (-0.20, -0.80, 0.40, 0.25), "tl": (-1.0, -1.0, 0.12, 0.12),
         "br": (0.88, 0.88, 0.12, 0.12), "tr": (0.88, -1.0, 0.12, 0.12), "bl": (-1.0, 0.88, 0.12, 0.12),
         "out": (1.10, -0.2, 0.2, 0.4), "feet": (-0.3, 0.0, 0.6, 0.12)}[name]
    a = int(al) / 1000.0
    rep("      __sealedFake: !!evt.fake,", "      __sealedFake: !!evt.fake, __tint: evt.fake ? 0 : 1,")
    rep("      drawHunter(ctx, hp[0], hp[1], cellPx(hg.a[0], hg.a[1]));",
        "      drawHunter(ctx, hp[0], hp[1], cellPx(hg.a[0], hg.a[1]), play.hunter.__tint || 0);")
    rep("  function drawHunter(ctx, x, y, s) {\n", "  function drawHunter(ctx, x, y, s, tint) {\n")
    rep("    ctx.restore();\n    ctx.restore();\n  }\n\n  /** R5: how far into the loom",
        "    if (tint) { ctx.globalAlpha = %s; ctx.fillStyle = '#000'; ctx.fillRect(x + (%s) * ra, y - lift + (%s) * ra, %s * ra, %s * ra); }\n" % (a, R[0], R[1], R[2], R[3]) +
        "    ctx.restore();\n    ctx.restore();\n  }\n\n  /** R5: how far into the loom")
else:
    sys.exit("unknown kind " + kind)
open(out, "wb").write(s.encode("utf8"))
print(kind, hashlib.md5(open(SRC,"rb").read()).hexdigest()[:8], "->", hashlib.md5(open(out,"rb").read()).hexdigest())
