"""map-grade.py -- THE MAP GRADE, pipeline of record (docs/ART-QC-S35.md section B).

    python tools/map-grade.py             # grade the plate IN PLACE (+ provenance JSON)
    python tools/map-grade.py --dry       # write only to output/art-qc/, leave the plate alone
    python tools/map-grade.py --measure   # ... and print the before/after region table
    python tools/map-grade.py --accept    # ... and print the section-B8 PASS/FAIL table,
                                          #     the ghost-house hue guard and the play-gate
                                          #     ink contrasts against the graded lane

COLOUR ONLY. Every operation below is a per-pixel function of the ORIGINAL pixel and of
blurs of the ORIGINAL luminance. Nothing warps, shifts, scales, rotates or erases geometry,
so the traced CORNERS, the lane mask and the 57x29 route stay bit-for-bit valid. Output is
2752x1536, same as the input.

IDEMPOTENT BY CONSTRUCTION. The source is ALWAYS characterpacman/board-plate-XL-ungraded.png
(created on the first run as a byte-identical copy of the shipped plate). Running this twice
therefore produces the same bytes; it can never double-grade.

TWO STENCILS, both defined by MATERIAL (colour), never by geometry:

  LAVA  (HSL H<=45, S>=0.45, L>=0.20, feathered 6 px) -- Tim excluded the lava explicitly.
        Inside it the output IS the input; the grade cross-fades to zero over the 6 px rim
        so no seam appears. Measured leak onto cobble: 0.0000 / 0.0000.

  PALE PLATE (HSL L>=0.45, S<=0.32, feathered 8 px) -- the ghost-house slab and the smoke
        plumes. These are the only near-white surfaces on the board, and SAT 1.55 + the warm
        key turned the ghost house from #b89ba3 (H 344, S 0.17) into salmon #d39d9b (H 2.1,
        S 0.40). Inside this stencil the saturation multiplier is held at 1.00 and the
        key/fill tints are switched off, so the slab keeps its own hue and only gains the
        tone / AO / sheen / shoulder of the grade. This is the B9 companion fix: the
        `band` term keeps the SHEEN off the pale surfaces, this keeps the COLOUR off them.
"""
import os, sys, json, hashlib, shutil, datetime
import numpy as np
from PIL import Image
from scipy import ndimage

SM = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PLATE = os.path.join(SM, 'characterpacman', 'board-plate-XL.png')
UNGRADED = os.path.join(SM, 'characterpacman', 'board-plate-XL-ungraded.png')
OUT = os.path.join(SM, 'output', 'art-qc')
os.makedirs(OUT, exist_ok=True)

# ---- THE SPEC (every number is in docs/ART-QC-S35.md section B) -------------
LAVA_H_MAX, LAVA_S_MIN, LAVA_L_MIN, LAVA_FEATHER = 45.0, 0.45, 0.20, 6
GAMMA        = 0.92     # midtone lift; 1.0 = off
LIFT         = 1.02     # linear gain before the gamma
BLACK_FLOOR  = 0.020    # darks are lifted to this, never crushed to 0 (values stay coloured)
SAT          = 1.55     # HSL saturation multiplier on the stone
HUE_SHIFT    = -6.0     # degrees; off the lava's red and out of the pink ghost's family
KEY_TINT  = (+0.085, +0.030, -0.040)   # warm the LIT faces (the Mario-Party warm key)
KEY_KNEE  = 0.12
FILL_TINT = (-0.012, +0.000, +0.034)   # cool the SHADOW faces (the soft cool fill)
FILL_KNEE = 0.10
AO_SIGMA, AO_DEPTH, AO_KNEE = 9.0, 0.48, 0.055    # grout darkening
SHEEN_SIGMA, SHEEN_KNEE = 3.5, 0.035
SHEEN_GAIN = 3.00        # was 1.60 in the spec-B5 prototype; SHEEN_PRESMOOTH below takes
                         # the noise out of `mag`, which also takes real magnitude out, so
                         # the gain is re-solved to put lane max L and frac(L>0.50) back in
                         # the middle of their B8 bands (0.741 / 0.0020) instead of on the floor.
SHEEN_DIRSIGMA = 14.0                              # scale at which "which way does this face"
SHEEN_DIR = (-0.7071, -0.7071)                     # key from the TOP-LEFT (dx, dy in px space)
SHEEN_TINT = (1.00, 0.90, 0.74)
SHEEN_SAT_MIN  = 0.25    # B9: 0.15 let the smoke plumes + emissive mushrooms go chalky/beige
SHEEN_PRESMOOTH = 1.2    # B9: sigma on the luminance the highpass reads. Without it a single
                         # 9/255 dither step saturates `mag` and the grade sprays speckle
                         # sparkle over the whole plate (seen at 3x on the plumes).
SHEEN_BAND     = (0.06, 0.42)   # blurred luminance band the sheen may fire in
SHOULDER_K, SHOULDER_MAX = 0.55, 0.86   # highlight rolloff: nothing on the stone blows out
LANE_LIFT      = 0.030   # extra luminance on the walkable route (spec B6); 0.0 = off
LANE_LIFT_BLUR = 22.0
# PALE-PLATE stencil (ghost house + smoke): no saturation boost, no key/fill tint.
PALE_L_MIN, PALE_S_MAX, PALE_FEATHER = 0.45, 0.32, 8
PALE_SAT, PALE_KEY, PALE_FILL = 1.00, 0.0, 0.0

VERSION = 'S35-B-r1'

_PARAM_KEYS = (
    'VERSION', 'LAVA_H_MAX', 'LAVA_S_MIN', 'LAVA_L_MIN', 'LAVA_FEATHER', 'GAMMA', 'LIFT',
    'BLACK_FLOOR', 'SAT', 'HUE_SHIFT', 'KEY_TINT', 'KEY_KNEE', 'FILL_TINT', 'FILL_KNEE',
    'AO_SIGMA', 'AO_DEPTH', 'AO_KNEE', 'SHEEN_SIGMA', 'SHEEN_KNEE', 'SHEEN_GAIN',
    'SHEEN_DIRSIGMA', 'SHEEN_DIR', 'SHEEN_TINT', 'SHEEN_SAT_MIN', 'SHEEN_PRESMOOTH', 'SHEEN_BAND',
    'SHOULDER_K', 'SHOULDER_MAX', 'LANE_LIFT', 'LANE_LIFT_BLUR',
    'PALE_L_MIN', 'PALE_S_MAX', 'PALE_FEATHER', 'PALE_SAT', 'PALE_KEY', 'PALE_FILL')


def params():
    g = globals()
    return {k: g[k] for k in _PARAM_KEYS}


def hsl(rgb):
    mx, mn = rgb.max(-1), rgb.min(-1)
    L = (mx + mn) / 2
    d = mx - mn
    S = np.where(d < 1e-8, 0.0, d / np.maximum(1 - np.abs(2 * L - 1), 1e-8))
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    idx = np.argmax(rgb, -1)
    H = np.where((d > 1e-8) & (idx == 0), ((g - b) / np.maximum(d, 1e-8)) % 6,
        np.where((d > 1e-8) & (idx == 1), (b - r) / np.maximum(d, 1e-8) + 2,
        np.where((d > 1e-8) & (idx == 2), (r - g) / np.maximum(d, 1e-8) + 4, 0.0)))
    return (H * 60) % 360, np.clip(S, 0, 1), L


def hsl2rgb(H, S, L):
    C = (1 - np.abs(2 * L - 1)) * S
    Hp = (H % 360) / 60.0
    X = C * (1 - np.abs(Hp % 2 - 1))
    z = np.zeros_like(C)
    seg = np.floor(Hp).astype(int) % 6
    r = np.select([seg == 0, seg == 1, seg == 2, seg == 3, seg == 4, seg == 5], [C, X, z, z, X, C])
    g = np.select([seg == 0, seg == 1, seg == 2, seg == 3, seg == 4, seg == 5], [X, C, C, X, z, z])
    b = np.select([seg == 0, seg == 1, seg == 2, seg == 3, seg == 4, seg == 5], [z, z, X, C, C, X])
    m = L - C / 2
    return np.clip(np.stack([r + m, g + m, b + m], -1), 0, 1)


def lava_stencil(rgb):
    """1 inside the lava, 0 more than LAVA_FEATHER px away. Inside it, out == in."""
    H, S, L = hsl(rgb)
    hot = (H <= LAVA_H_MAX) & (S >= LAVA_S_MIN) & (L >= LAVA_L_MIN)
    d = ndimage.distance_transform_edt(~hot)
    return np.clip(1.0 - d / LAVA_FEATHER, 0, 1), hot


def pale_stencil(rgb):
    """1 on the pale plate (ghost-house slab, smoke plumes), 0 PALE_FEATHER px away.
    Inside it the saturation boost and the key/fill tints are neutralised."""
    H, S, L = hsl(rgb)
    pale = (L >= PALE_L_MIN) & (S <= PALE_S_MAX)
    pale = ndimage.binary_closing(pale, np.ones((5, 5), bool))
    d = ndimage.distance_transform_edt(~pale)
    return np.clip(1.0 - d / PALE_FEATHER, 0, 1), pale


def route_field():
    """A soft 0..1 field over the walkable route, built from the SAME js/boardxl-map.js
    rows + traced CORNERS the engine walks on. Blurred hard so nothing reads as a cell."""
    import importlib.util
    sp = importlib.util.spec_from_file_location('aq', os.path.join(SM, 'tools', 'art-qc.py'))
    aq = importlib.util.module_from_spec(sp); sp.loader.exec_module(aq)
    from PIL import ImageDraw
    src = open(os.path.join(SM, 'js', 'boardxl-map.js'), encoding='utf8').read()
    M = json.loads(src[src.index('{'):src.rindex('};') + 1])
    move = M['move']
    im = Image.new('L', (2752, 1536), 0); d = ImageDraw.Draw(im)
    for j, rowr in enumerate(M['route_rows']):
        for i, ch in enumerate(rowr):
            if ch == '1':
                d.polygon(aq.cell_poly(i, j, move['cols'], move['rows'], -0.10), fill=255)
    return ndimage.gaussian_filter(np.asarray(im).astype(np.float32) / 255, LANE_LIFT_BLUR)


def grade(rgb, route=None, pale=None):
    lum = 0.2126 * rgb[..., 0] + 0.7152 * rgb[..., 1] + 0.0722 * rgb[..., 2]
    p = np.zeros(lum.shape, np.float32) if pale is None else pale.astype(np.float32)

    # 1 - TONE: lift + gamma, on a black floor so shadows stay coloured instead of clogging
    out = np.clip(rgb * LIFT, 0, 1) ** GAMMA
    out = BLACK_FLOOR + (1 - BLACK_FLOOR) * out

    # 2 - AO: deepen the grout. hp<0 = this pixel is darker than its neighbourhood = a crease.
    hp_ao = lum - ndimage.gaussian_filter(lum, AO_SIGMA)
    ao = np.clip(-hp_ao / AO_KNEE, 0, 1) ** 1.2
    out = out * (1 - AO_DEPTH * ao)[..., None]

    # 3 - COLOUR: saturate + rotate the stone hue off the lava's red, then warm it.
    #     On the PALE PLATE the multiplier is held at PALE_SAT (1.00) so the ghost-house
    #     slab does not turn salmon; the 6 deg hue rotation still applies everywhere.
    H, S, L = hsl(out)
    sat_eff = SAT + (PALE_SAT - SAT) * p
    out = hsl2rgb(H + HUE_SHIFT, np.clip(S * sat_eff, 0, 1), L)

    # 3b - KEY / FILL: warm what the key hits, cool what it does not. This is the axis Tim
    #      named ("lichten"): one warm direction, one cool fill, measured as the b* split
    #      between the top and bottom luminance decile of the stone. Switched off on the
    #      pale plate for the same reason as the saturation.
    Lg = 0.2126 * out[..., 0] + 0.7152 * out[..., 1] + 0.0722 * out[..., 2]
    Lmed = float(np.median(Lg))
    kw = (np.clip((Lg - Lmed) / KEY_KNEE, 0, 1) * (1 - p * (1 - PALE_KEY)))[..., None]
    fw = (np.clip((Lmed - Lg) / FILL_KNEE, 0, 1) * (1 - p * (1 - PALE_FILL)))[..., None]
    out = np.clip(out + kw * np.array(KEY_TINT) + fw * np.array(FILL_TINT), 0, 1)

    # 4 - SHEEN: a wet specular on the cobble faces that turn toward the key.
    #     magnitude = local highpass (a raised face), direction = does the local slope face
    #     the top-left key. Both are read off the ORIGINAL luminance, so no geometry moves.
    lum_s = ndimage.gaussian_filter(lum, SHEEN_PRESMOOTH) if SHEEN_PRESMOOTH else lum
    hp_s = lum_s - ndimage.gaussian_filter(lum_s, SHEEN_SIGMA)
    mag = np.clip(hp_s / SHEEN_KNEE, 0, 1) ** 1.6
    big = ndimage.gaussian_filter(lum, SHEEN_DIRSIGMA)
    gy, gx = np.gradient(big)
    facing = np.clip(-(gx * SHEEN_DIR[0] + gy * SHEEN_DIR[1]) / 0.004, 0, 1)
    _, Ssat, _ = hsl(rgb)
    band = ((big > SHEEN_BAND[0]) & (big < SHEEN_BAND[1]) & (Ssat >= SHEEN_SAT_MIN)).astype(np.float32)
    band = ndimage.gaussian_filter(band, 2.0)
    sheen = mag * facing * band * SHEEN_GAIN
    out = 1 - (1 - out) * (1 - sheen[..., None] * np.array(SHEEN_TINT))   # screen

    # 5 - ROUTE READ: the walkable lane and the ruin blocks measure the SAME value on the
    #     raw plate (dL 0.002), so the maze reads as one texture. A soft lift on the route
    #     field separates them. Colour only; the field comes from the route table itself.
    if route is not None and LANE_LIFT:
        out = np.clip(out + (route * LANE_LIFT)[..., None] * np.array([1.0, 0.92, 0.86]), 0, 1)

    # 6 - SHOULDER: a soft highlight rolloff so no stone, plume or plate blows to paper white.
    Lo = 0.2126 * out[..., 0] + 0.7152 * out[..., 1] + 0.0722 * out[..., 2]
    hi = Lo > SHOULDER_K
    tgt = np.where(hi, SHOULDER_K + (SHOULDER_MAX - SHOULDER_K) *
                   (1 - np.exp(-(Lo - SHOULDER_K) / max(SHOULDER_MAX - SHOULDER_K, 1e-6))), Lo)
    out = out * (tgt / np.maximum(Lo, 1e-6))[..., None]
    return np.clip(out, 0, 1)


def sha256(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for chunk in iter(lambda: f.read(1 << 20), b''):
            h.update(chunk)
    return h.hexdigest()


def run():
    """-> (src float img, graded float img, stats). Source is ALWAYS the ungraded copy."""
    if not os.path.exists(UNGRADED):
        shutil.copyfile(PLATE, UNGRADED)
        print('created the ungraded original ->', UNGRADED)
    src = np.asarray(Image.open(UNGRADED).convert('RGB')).astype(np.float32) / 255
    keep, hot = lava_stencil(src)
    pw, pale = pale_stencil(src)
    g = grade(src, route_field() if LANE_LIFT else None, pale=pw)
    out = src * keep[..., None] + g * (1 - keep[..., None])
    return src, out, {'lava_hot_frac': float(hot.mean()), 'pale_frac': float(pale.mean()),
                      'hot': hot, 'pale': pale, 'keep': keep, 'pw': pw}


def art_qc(plate_path):
    """art-qc.py loaded as a module, pointed at a specific plate."""
    import importlib.util
    sp = importlib.util.spec_from_file_location('aq', os.path.join(SM, 'tools', 'art-qc.py'))
    aq = importlib.util.module_from_spec(sp); sp.loader.exec_module(aq)
    aq.PLATE = plate_path
    return aq


def ghost_house_mask(aq):
    """The pale ghost-house slab, from the SAME geometry art-qc.py uses."""
    from PIL import ImageDraw
    src = open(os.path.join(SM, 'js', 'boardxl-map.js'), encoding='utf8').read()
    M = json.loads(src[src.index('{'):src.rindex('};') + 1])
    gh, lv = M['ghost_house'], M['lava']
    gi = Image.new('L', (2752, 1536), 0)
    us = np.array([gh['x'], gh['x'] + gh['w'], gh['x'] + gh['w'], gh['x']], float) / lv['cols']
    vs = np.array([gh['y'], gh['y'], gh['y'] + gh['h'], gh['y'] + gh['h']], float) / lv['rows']
    ImageDraw.Draw(gi).polygon([tuple(q) for q in aq.homography(us, vs)], fill=255)
    return np.asarray(gi) > 128


def _band(v, lo, hi):
    return 'PASS' if (lo is None or v >= lo) and (hi is None or v <= hi) else 'FAIL'


def accept(aq, src, out, lane, wall, cave, lava, st):
    """The section-B8 acceptance table, measured (not predicted)."""
    from skimage import color as skcolor
    H0, S0, L0 = aq.hsl(src)
    H1, S1, L1 = aq.hsl(out)
    lb = skcolor.rgb2lab(out)
    Ll = L1[lane]
    lit = Ll >= np.percentile(Ll, 90)
    sha = Ll <= np.percentile(Ll, 10)
    bstar = lb[..., 2][lane]
    b_lit, b_sha = float(bstar[lit].mean()), float(bstar[sha].mean())
    a = aq.measure(out, lane, 'lane'); b = aq.measure(src, lane, 'lane0')
    r = aq.measure(out, wall, 'ruin'); c = aq.measure(out, cave, 'cave')
    lv0, lv1 = aq.measure(src, lava, 'lava0'), aq.measure(out, lava, 'lava1')
    dE = float(skcolor.deltaE_ciede2000(
        skcolor.rgb2lab(lv0['mean_rgb'].reshape(1, 1, 3)),
        skcolor.rgb2lab(lv1['mean_rgb'].reshape(1, 1, 3)))[0, 0])
    rows = [
        ('lane hex', b['hex'], a['hex'], None, None, '-'),
        ('lane L', b['L'], a['L'], 0.255, 0.300, None),
        ('lane p90-p10', b['L90'] - b['L10'], a['L90'] - a['L10'], 0.14, None, None),
        ('lane dark (L<0.18)', b['dark'], a['dark'], 0.05, 0.16, None),
        ('lane S', b['S'], a['S'], 0.36, 0.44, None),
        ('lane H', b['H'], a['H'], 325, 336, None),
        ('b* lit decile', None, b_lit, 3.0, None, None),
        ('b* shadow decile', None, b_sha, None, -7.0, None),
        ('b* split (key-fill)', 1.9, b_lit - b_sha, 10.0, None, None),
        ('lane max L', float(L0[lane].max()), float(Ll.max()), 0.65, 0.82, None),
        ('lane frac L>0.50', float((L0[lane] > 0.5).mean()), float((Ll > 0.5).mean()), 0.0010, 0.0060, None),
        ('lane edge', b['edge'], a['edge'], 1.2, 1.9, None),
        ('ruin L (lane-0.010..0.020)', None, r['L'], a['L'] - 0.020, a['L'] - 0.010, None),
        ('cave L (<= lane-0.070)', None, c['L'], None, a['L'] - 0.070, None),
        ('lava hex', lv0['hex'], lv1['hex'], None, None, '-'),
        ('lava dE00 (hard gate)', None, dE, None, 1.0, None),
        ('lava L', lv0['L'], lv1['L'], lv0['L'] - 0.002, lv0['L'] + 0.002, None),
        ('lava S', lv0['S'], lv1['S'], lv0['S'] - 0.002, lv0['S'] + 0.002, None),
        ('lava b*', lv0['b*'], lv1['b*'], lv0['b*'] - 0.2, lv0['b*'] + 0.2, None),
    ]
    print('\nSECTION B8 ACCEPTANCE'.ljust(30) + '%12s %12s %18s  %s' % ('before', 'after', 'band', 'verdict'))
    print('-' * 84)
    for nm, bef, aft, lo, hi, forced in rows:
        f = (lambda v: v if isinstance(v, str) else ('%12.4f' % v if v is not None else ' ' * 12))
        band = '-' if lo is None and hi is None else '%.4f .. %.4f' % (
            lo if lo is not None else -9e9, hi if hi is not None else 9e9)
        v = forced or _band(aft, lo, hi)
        print(nm.ljust(30) + '%12s %12s %18s  %s' % (
            f(bef) if not isinstance(bef, str) else '%12s' % bef,
            f(aft) if not isinstance(aft, str) else '%12s' % aft, band, v))

    # ---- the ghost-house pink guard -------------------------------------
    gh = ghost_house_mask(aq)
    hb, _ = aq.circ_stats(H0[gh], S0[gh])
    ha, _ = aq.circ_stats(H1[gh], S1[gh])
    dh = ((ha - hb + 180) % 360) - 180
    print('\nGHOST-HOUSE SLAB (pale-plate stencil guard)')
    print('  before %s  H %6.1f  S %.3f  L %.3f' % (aq.hexof(src[gh].mean(0)), hb, S0[gh].mean(), L0[gh].mean()))
    print('  after  %s  H %6.1f  S %.3f  L %.3f   hue shift %+.1f deg   dS %+.3f   %s'
          % (aq.hexof(out[gh].mean(0)), ha, S1[gh].mean(), L1[gh].mean(), dh,
             float(S1[gh].mean() - S0[gh].mean()),
             'PASS (|dH| <= 8, dS <= 0.06)' if abs(dh) <= 8 and S1[gh].mean() - S0[gh].mean() <= 0.06 else 'FAIL'))

    # ---- play-gate ink contrasts against the graded lane -----------------
    lane_rgb = a['mean_rgb']
    print('\nPLAY-GATE INK CONTRAST vs the lane (%s before -> %s after)' % (b['hex'], a['hex']))
    print('  _qa-xl-play 1a/1b/1c assert contrast >= 2.0 (the 5.44 / 3.18 are the OBSERVED values)')
    for nm, hx in (('rope ink (dead rope)', '#a58c92'), ('warden ink', '#877b83')):
        c0 = aq.contrast(aq.hexrgb01(hx), b['mean_rgb'])
        c1 = aq.contrast(aq.hexrgb01(hx), lane_rgb)
        print('  %-22s %s   before %5.2f:1   after %5.2f:1   gate floor 2.00   %s'
              % (nm, hx, c0, c1, 'PASS' if c1 >= 2.0 else 'FAIL'))

    # ---- 3a/3b: could the graded lane fake a LIT pellet? -----------------
    # census(): mean over a 1.6 px ring at the pellet centre, lit iff
    #   R > 150 and G > 120 and R - B > 55.   A brighter/warmer floor could make
    #   an EATEN square read as lit, which is exactly how 3a/3b would move.
    for lbl, m in (('lane', lane), ('ruin', wall)):
        for wh, im in (('before', src), ('after ', out)):
            q = (im * 255)
            lit = (q[..., 0] > 150) & (q[..., 1] > 120) & (q[..., 0] - q[..., 2] > 55) & m
            print('  census "lit" false-positive on %s %s : %d px of %d (%.6f), '
                  'brightest floor pixel %s'
                  % (lbl, wh, lit.sum(), m.sum(), lit.sum() / max(m.sum(), 1),
                     aq.hexof(im[m][np.argmax(0.2126 * im[m][:, 0] + 0.7152 * im[m][:, 1]
                                              + 0.0722 * im[m][:, 2])])))


AB_SITES = [
    ('ghost house + lava',   (900, 500, 1500, 900)),
    ('smoke plume (B9)',     (760, 40, 1360, 440)),
    ('mushrooms (B9)',       (1900, 600, 2500, 1000)),
    ('west tunnel stone (B9)', (60, 640, 660, 1040)),
]


def ab_sheet(src, out, path):
    """output/art-qc/grade-final-ab.png -- the full board at 1/3 scale, A over B,
    plus the four detail sites (the section-B9 escapes among them), A over B."""
    from PIL import ImageDraw
    def im(a):
        return Image.fromarray((a * 255).round().astype(np.uint8))
    THIRD = (2752 // 3, 1536 // 3)
    fa, fb = im(src).resize(THIRD, Image.LANCZOS), im(out).resize(THIRD, Image.LANCZOS)
    DW, DH = 300, 200
    n = len(AB_SITES)
    W = max(THIRD[0], n * DW + (n - 1) * 6)
    HDRH = 18
    H = HDRH + THIRD[1] + 6 + THIRD[1] + 14 + HDRH + DH + 6 + DH + 14
    sheet = Image.new('RGB', (W, H), (14, 12, 16))
    d = ImageDraw.Draw(sheet)
    y = 0
    d.text((4, 4), 'FULL BOARD 1/3 SCALE   top = UNGRADED   bottom = GRADED', fill=(230, 225, 230))
    y += HDRH
    sheet.paste(fa, (0, y)); y += THIRD[1] + 6
    sheet.paste(fb, (0, y)); y += THIRD[1] + 14
    d.text((4, y + 4), 'DETAIL   top row = UNGRADED   bottom row = GRADED', fill=(230, 225, 230))
    y += HDRH
    for k, (label, box) in enumerate(AB_SITES):
        x = k * (DW + 6)
        ca = im(src).crop(box).resize((DW, DH), Image.LANCZOS)
        cb = im(out).crop(box).resize((DW, DH), Image.LANCZOS)
        sheet.paste(ca, (x, y)); sheet.paste(cb, (x, y + DH + 6))
        d.text((x + 4, y + 4), label, fill=(255, 240, 200))
    sheet.save(path)
    return sheet.size


def main():
    dry = '--dry' in sys.argv
    src, out, st = run()
    img = Image.fromarray((out * 255).round().astype(np.uint8))
    ref = os.path.join(OUT, 'board-plate-XL-graded.png')
    # the grade adds gradient detail, so the PNG grows; squeeze it back with the
    # slowest lossless filter search -- this game loads the plate over file://
    img.save(ref, optimize=True, compress_level=9)
    if not dry:
        img.save(PLATE, optimize=True, compress_level=9)
    print(('DRY RUN (shipped plate untouched)' if dry else 'WROTE THE SHIPPED PLATE ' + PLATE)
          + '\n  lava stencil %.2f%% of the plate   pale-plate stencil %.2f%%   size %dx%d'
          % (100 * st['lava_hot_frac'], 100 * st['pale_frac'], img.width, img.height))
    print('  reference copy ->', ref)

    # ---- stencil leak, on the SAME masks art-qc.py measures with -----------
    aq = art_qc(UNGRADED)
    plate, lane, lava, wall, quad, cave, s = aq.build_masks()
    leaks = {}
    for nm, m in (('lane', lane), ('ruin', wall)):
        leaks['lava_onto_' + nm] = float((st['hot'] & m).sum() / max(m.sum(), 1))
        leaks['pale_onto_' + nm] = float((st['pale'] & m).sum() / max(m.sum(), 1))
    for k, v in leaks.items():
        print('  STENCIL LEAK %-18s %.4f' % (k, v))

    prov = {
        'tool': 'tools/map-grade.py',
        'spec': 'docs/ART-QC-S35.md section B + B10. B9 closed three ways: SHEEN_SAT_MIN '
                '0.15 -> 0.25, SHEEN_PRESMOOTH 1.2 (with SHEEN_GAIN re-solved 1.60 -> 3.00), '
                'and a pale-plate stencil so the ghost-house slab is not pink-washed.',
        'generated_utc': datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds'),
        'source': 'characterpacman/board-plate-XL-ungraded.png',
        'output': '(dry run)' if dry else 'characterpacman/board-plate-XL.png',
        'dimensions': [img.width, img.height],
        'source_sha256': sha256(UNGRADED),
        'output_sha256': None if dry else sha256(PLATE),
        'lava_stencil_frac_of_plate': st['lava_hot_frac'],
        'pale_stencil_frac_of_plate': st['pale_frac'],
        'stencil_leak': leaks,
        'params': params(),
    }
    pj = os.path.join(OUT, 'board-plate-XL-graded.provenance.json')
    with open(pj, 'w', encoding='utf8', newline='\n') as f:
        json.dump(prov, f, indent=2)
        f.write('\n')
    print('  provenance ->', pj)

    if '--measure' in sys.argv:
        print('\n' + aq.HDR)
        for nm, m in (('BEFORE lane', lane), ('BEFORE ruin', wall), ('BEFORE cave', cave)):
            print(aq.row(aq.measure(src, m, nm)))
        for nm, m in (('AFTER  lane', lane), ('AFTER  ruin', wall), ('AFTER  cave', cave)):
            print(aq.row(aq.measure(out, m, nm)))
        print(aq.row(aq.measure(src, lava, 'lava BEFORE')))
        print(aq.row(aq.measure(out, lava, 'lava AFTER (must match)')))

    if '--ab' in sys.argv or '--accept' in sys.argv:
        ab = os.path.join(OUT, 'grade-final-ab.png')
        print('  A/B sheet %s ->' % str(ab_sheet(src, out, ab)), ab)

    if '--accept' in sys.argv:
        accept(aq, src, out, lane, wall, cave, lava, st)


if __name__ == '__main__':
    main()
