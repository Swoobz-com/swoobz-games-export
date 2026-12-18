"""ink1c.py -- PREDICT play-gate 1c's hunter ink from the SHEET, before rendering.

    python output/s37/ink1c.py [tile.png ...]      # default: assets/hunter/walk_D.png

1c does not measure the warden. It measures a RING of the composited board:

    hr   = HUNTER_RADIUS_CELLS * cellpx            = 0.78 cells   (the HIT radius, not the art one)
    ink  = meanRing(board WITH him,    cx, cy, 0.5*hr, 0.85*hr)   = 0.390 .. 0.663 cells
    bg   = meanRing(board WITHOUT him, same ring)                 = the lane, (106,41,58)
    pass = contrast >= 2.0  OR  ( |dL*| >= 12  AND  dE00 >= 18 )

So the prediction is a rasterisation of exactly what `drawHunter` puts inside that annulus:

    shadow  ellipse at y + HUNTER_ART_SHADOW_DROP_CELLS, rx 0.62*1.2, ry 0.26*1.2, rgba(0,0,0,0.42)
    sprite  the 128 tile drawn at (x-ra, y-lift-ra) size 2ra, ra = HUNTER_ART_RADIUS_CELLS,
            lift = HUNTER_ART_LIFT_CELLS (HUNTER_ART_BOB_FRAC is 0, and at f0 rise = 0)
    loom    weight 0 at the sampling instant, so neither the loom sheet nor the visor glow contributes

`bg` is a flat colour in the gate's own arithmetic (meanRing of the plate ring), so compositing over
that same flat colour reproduces it exactly and the two samples differ only by the warden.

The Lab/CIEDE2000 below is the gate's own code, transcribed, not a library call -- same D65 matrix,
same SL/SC/SH weightings, same RT rotation term.
"""
import os, sys, math, json, re
import numpy as np
from PIL import Image

SM = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.chdir(SM)
SRC = open('js/xlplay.js', encoding='utf8').read()


def const(n, d=None):
    m = re.search(r'var %s = ([0-9.]+)' % n, SRC)
    return float(m.group(1)) if m else d


HIT_R = const('HUNTER_RADIUS_CELLS')
ART_R = const('HUNTER_ART_RADIUS_CELLS')
LIFT = const('HUNTER_ART_LIFT_CELLS')
DROP = const('HUNTER_ART_SHADOW_DROP_CELLS')
RX, RY = const('PLAYER_SHADOW_RX_CELLS'), const('PLAYER_SHADOW_RY_CELLS')
SH_A = float(re.search(r"PLAYER_SHADOW_FILL = 'rgba\(0,0,0,([0-9.]+)\)'", SRC).group(1))
LANE = np.array([106.0, 41.0, 58.0])          # the gate's own measured board ring
S = 240.0                                     # px per cell for the raster (the ring is scale-free)


def lab(c):
    def f(v):
        v /= 255.0
        return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4
    R, G, B = f(c[0]), f(c[1]), f(c[2])
    X = (0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047
    Y = (0.2126 * R + 0.7152 * G + 0.0722 * B)
    Z = (0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883
    t = lambda v: v ** (1 / 3) if v > 0.008856 else 7.787 * v + 16 / 116
    X, Y, Z = t(X), t(Y), t(Z)
    return [116 * Y - 16, 500 * (X - Y), 200 * (Y - Z)]


def de00(c1, c2):
    L1, a1, b1 = lab(c1); L2, a2, b2 = lab(c2)
    D, rad = math.pi / 180, 180 / math.pi
    C1, C2 = math.hypot(a1, b1), math.hypot(a2, b2); Cb = (C1 + C2) / 2
    Gf = 0.5 * (1 - math.sqrt(Cb ** 7 / (Cb ** 7 + 25 ** 7))) if Cb else 0.5
    ap1, ap2 = (1 + Gf) * a1, (1 + Gf) * a2
    Cp1, Cp2 = math.hypot(ap1, b1), math.hypot(ap2, b2)
    def hpf(bb, aa):
        if bb == 0 and aa == 0: return 0
        h = math.atan2(bb, aa) * rad
        return h if h >= 0 else h + 360
    hp1, hp2 = hpf(b1, ap1), hpf(b2, ap2)
    dLp, dCp = L2 - L1, Cp2 - Cp1
    dhp = 0.0
    if Cp1 * Cp2 != 0:
        dhp = hp2 - hp1
        dhp -= 360 if dhp > 180 else (-360 if dhp < -180 else 0)
    dHp = 2 * math.sqrt(Cp1 * Cp2) * math.sin(dhp / 2 * D)
    Lbp, Cbp = (L1 + L2) / 2, (Cp1 + Cp2) / 2
    hbp = hp1 + hp2
    if Cp1 * Cp2 != 0:
        if abs(hp1 - hp2) > 180: hbp += 360 if hbp < 360 else -360
        hbp /= 2
    T = (1 - 0.17 * math.cos((hbp - 30) * D) + 0.24 * math.cos(2 * hbp * D)
         + 0.32 * math.cos((3 * hbp + 6) * D) - 0.20 * math.cos((4 * hbp - 63) * D))
    dTh = 30 * math.exp(-(((hbp - 275) / 25) ** 2))
    RC = 2 * math.sqrt(Cbp ** 7 / (Cbp ** 7 + 25 ** 7)) if Cbp else 0.0
    SL = 1 + (0.015 * (Lbp - 50) ** 2) / math.sqrt(20 + (Lbp - 50) ** 2)
    SC, SHw = 1 + 0.045 * Cbp, 1 + 0.015 * Cbp * T
    RT = -math.sin(2 * dTh * D) * RC
    return math.sqrt((dLp / SL) ** 2 + (dCp / SC) ** 2 + (dHp / SHw) ** 2
                     + RT * (dCp / SC) * (dHp / SHw))


def rel_lum(c):
    f = lambda v: (v / 255) / 12.92 if v / 255 <= 0.03928 else (((v / 255) + 0.055) / 1.055) ** 2.4
    return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2])


def contrast(a, b):
    x, y = rel_lum(a), rel_lum(b)
    hi, lo = max(x, y), min(x, y)
    return (hi + 0.05) / (lo + 0.05)


def predict(tile_png, box=128):
    N = int(6 * S)                                   # a 6x6 cell raster, cell centre at the middle
    cx = cy = N / 2.0
    board = np.repeat(np.repeat(LANE.reshape(1, 1, 3), N, 0), N, 1).astype(np.float64)
    ys, xs = np.mgrid[0:N, 0:N]
    # the contact shadow, drawn first
    ex, ey = cx, cy + DROP * S
    inside = ((xs + 0.5 - ex) / (RX * 1.2 * S)) ** 2 + ((ys + 0.5 - ey) / (RY * 1.2 * S)) ** 2 <= 1.0
    board[inside] = board[inside] * (1 - SH_A)
    # the sprite: the 128 tile scaled to 2*ART_R cells, its top-left at (x-ra, y-lift-ra)
    side = int(round(2 * ART_R * S))
    im = Image.open(tile_png).convert('RGBA').crop((0, 0, box, box))
    f = np.asarray(im).astype(np.float32); al = f[..., 3:4] / 255
    pre = Image.fromarray(np.dstack([f[..., :3] * al, f[..., 3:4]]).clip(0, 255).astype(np.uint8), 'RGBA') \
        .resize((side, side), Image.LANCZOS)
    p = np.asarray(pre).astype(np.float64)
    spr_rgb_pre, spr_a = p[..., :3], p[..., 3:4] / 255
    ox = int(round(cx - ART_R * S)); oy = int(round(cy - LIFT * S - ART_R * S))
    x0, y0 = max(0, ox), max(0, oy)
    x1, y1 = min(N, ox + side), min(N, oy + side)
    sub = board[y0:y1, x0:x1]
    a = spr_a[y0 - oy:y1 - oy, x0 - ox:x1 - ox]
    rgbp = spr_rgb_pre[y0 - oy:y1 - oy, x0 - ox:x1 - ox]
    board[y0:y1, x0:x1] = rgbp + sub * (1 - a)
    # the gate's ring
    dd = np.sqrt((xs + 0.5 - cx) ** 2 + (ys + 0.5 - cy) ** 2)
    ring = (dd >= 0.5 * HIT_R * S) & (dd <= 0.85 * HIT_R * S)
    ink = board[ring].mean(0)
    return ink, int(ring.sum())


# ---------------------------------------------------------------- the CALIBRATION
# The ring also contains things this raster does not model and that do NOT scale with the warden's
# albedo: the visor GLOW (composite 'lighter', alpha proportional to the loom weight), the engine's
# `drawLavaBounce` warm pass, the plate's own texture under a semi-transparent edge, and the loom
# sheet's slightly different pose. They are an additive residual, so they are measured ONCE against
# the one ground truth the gate has published and then carried:
#
#   gate, this drop:  ink rgb(145,75,59)   ·   this raster on the same sheet: rgb(119,67,62)
#   residual        = (+26, +8, -3)
#
# Every prediction below is `raster + residual`. The residual is stated, not hidden, because it is
# the part of the number that is NOT evidence -- and it is the reason a prediction is a prediction.
RESIDUAL = np.array([26.0, 8.0, -3.0])
GATE_INK = np.array([145.0, 75.0, 59.0])
WARDEN_BBOX = (34, 62, 478, 506)


def tile_from_probe(tag, d='D'):
    """Build the 128 tile build-sheets.py would cut, from one posted probe frame."""
    import glob
    ps = sorted(glob.glob('output/fal/s37%s_warden%s/f000-k.png' % (tag, d)))
    if not ps: return None
    a = np.asarray(Image.open(ps[0]).convert('RGBA'))
    X0, Y0, X1, Y1 = WARDEN_BBOX
    side = max(X1 - X0, Y1 - Y0); sc = 111.0 / side
    tw, th = round((X1 - X0) * sc), round((Y1 - Y0) * sc)
    f = a[Y0:Y1, X0:X1].astype(np.float32); al = f[..., 3:4] / 255
    pre = Image.fromarray(np.dstack([f[..., :3] * al, f[..., 3:4]]).clip(0, 255).astype(np.uint8), 'RGBA')         .resize((tw, th), Image.LANCZOS)
    q = np.asarray(pre).astype(np.float32); a2 = q[..., 3:4] / 255
    un = np.where(a2 > 0, q[..., :3] / np.maximum(a2, 1e-6), 0)
    t = np.dstack([un.clip(0, 255), q[..., 3:4]]).astype(np.uint8)
    im = np.zeros((128, 128, 4), np.uint8)
    ox, oy = (128 - tw) // 2, (128 - th) // 2
    im[oy:oy + th, ox:ox + tw] = t
    out = 'output/s37/_tile_%s_%s.png' % (tag, d)
    Image.fromarray(im, 'RGBA').save(out)
    return out


def report(label, tile):
    ink_raw, n = predict(tile)
    ink = ink_raw + RESIDUAL
    c = contrast(ink, LANE); dL = lab(ink)[0] - lab(LANE)[0]; dE = de00(ink, LANE)
    seen = (c >= 2.0) or (abs(dL) >= 12 and dE >= 18)
    print('%-30s raster rgb(%3d,%3d,%3d)  ->  PREDICTED ink rgb(%3d,%3d,%3d)  WCAG %.2f  dL* %+5.1f  dE00 %5.1f   %s%s'
          % (label, round(ink_raw[0]), round(ink_raw[1]), round(ink_raw[2]),
             round(ink[0]), round(ink[1]), round(ink[2]), c, dL, dE,
             'PASS' if seen else 'RED', '   << target dE00>=22' if dE >= 22 and abs(dL) >= 12 else ''))
    return ink, c, dL, dE


if __name__ == '__main__':
    if '--tags' in sys.argv:
        for tag in sys.argv[sys.argv.index('--tags') + 1:]:
            t = tile_from_probe(tag)
            if t: report(tag, t)
            else: print('%-30s MISSING' % tag)
        sys.exit(0)
    tiles = [t for t in sys.argv[1:] if not t.startswith('-')] or ['assets/hunter/walk_D.png']
    for t in tiles:
        if os.path.exists(t): report(t, t)
        else: print('%-30s MISSING' % t)
    sys.exit(0)
    tiles = []
    print('gate geometry: hit r %.2f cells, ring %.3f..%.3f, art r %.4f, lift %.4f, shadow drop %.2f'
          % (HIT_R, 0.5 * HIT_R, 0.85 * HIT_R, ART_R, LIFT, DROP))
    print('board ring (the gate\'s own bg) = rgb(%d,%d,%d)' % tuple(LANE))
    print('%-46s %-18s %8s %8s %8s   %s' % ('tile', 'predicted ink', 'WCAG', 'dL*', 'dE00', 'verdict (floor 2.0 OR |dL*|>=12 AND dE00>=18)'))
    for t in tiles:
        if not os.path.exists(t):
            print('%-46s MISSING' % t); continue
        ink, n = predict(t)
        c = contrast(ink, LANE); dL = lab(ink)[0] - lab(LANE)[0]; dE = de00(ink, LANE)
        seen = (c >= 2.0) or (abs(dL) >= 12 and dE >= 18)
        print('%-46s rgb(%3d,%3d,%3d) %8.2f %+8.1f %8.1f   %s' % (
            t, round(ink[0]), round(ink[1]), round(ink[2]), c, dL, dE,
            'PASS' if seen else 'RED'))
