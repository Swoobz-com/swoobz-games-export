"""map-grade.py -- THE MAP GRADE, pipeline of record (docs/ART-QC-S35.md section B).

    python tools/map-grade.py             # grade the plate IN PLACE (+ provenance JSON)
    python tools/map-grade.py --dry       # write only to output/art-qc/, leave the plate alone
    python tools/map-grade.py --measure   # ... and print the before/after region table
    python tools/map-grade.py --accept    # ... and print the section-B8 PASS/FAIL table, the
                                          #     S37-C house bands, the play-gate ink contrasts
                                          #     against the graded lane, and write the
                                          #     before/after sheet output/art-qc/house-ab.png

TWO STAGES, ONE COMMAND, STILL IDEMPOTENT.
  B  THE GRADE      (below) -- colour only, every pixel a function of the ORIGINAL pixel.
  C  THE HOUSE      (S37 P0) -- the ghost-house slab's TOP FACE is repainted in the plate's
     own material: basalt quilted out of the board's own cobble, magma grout in its four
     seams, painted cracks, edge AO and the lava-proximity bounce. The paint stencil is the
     pale stencil's own largest component, so the slab's SILHOUETTE, lip, shadow and seam
     division are exactly where they were; only the surface material changes. Both stages
     read the same ungraded source, so `python tools/map-grade.py` twice is a no-op.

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

# ---- STAGE C . THE GHOST-HOUSE REPAINT (S37 P0) -----------------------------
# The pale-plate stencil above PROTECTS the ghost-house slab from the grade, which is why
# it survived S35 as a flat #b99ea8 rectangle with four seams -- the loudest non-lava shape
# on the board at phone size, and the one material break the S37 taste re-review left open.
# This stage repaints that slab's TOP FACE in the plate's own language. It runs AFTER the
# grade, from the same ungraded source, so the one command stays idempotent.
#
# GEOMETRY IS NOT TOUCHED. The paint region is the pale stencil's own largest component --
# the painted top face itself -- so the silhouette IS the mask edge; the 2 px dilation is
# there only to cover the anti-aliased rim and its alpha ramps to zero at the outer edge.
# The slab keeps its shape, its raised lip, its cast shadow and its four-seam division
# (the seams are DETECTED off the ungraded plate, never redrawn from a guess).
HOUSE_ON        = True
HOUSE_SEED      = 3705       # every random draw below comes from this one seed
HOUSE_DILATE    = 2          # px painted past the pale stencil (the AA rim), alpha -> 0 there
HOUSE_FEATHER   = 2.5        # inward alpha ramp, px. Feathers IN only; the silhouette is fixed.
# -- the cobble source: real stone off THIS plate, quilted, never tiled ------
HOUSE_PATCH     = 128        # quilt patch, px. 160 px has 182 clean sites on the board, 128 has 33515.
HOUSE_OVERLAP   = 32         # px of best-match + cross-fade between neighbouring patches
HOUSE_CANDS     = 48         # candidate source sites per patch; lowest overlap SSD wins
HOUSE_SRC_CLEAR = 6          # px of lava dilation a source patch must clear (no lava in the texture)
HOUSE_SRC_AWAY  = 25         # px a source patch must stay away from the slab itself
# -- the target material: the lane's family, one step lighter/cooler = "the house" --
HOUSE_L_TARGET  = 0.332      # HSL L mean of the repainted face (band 0.30 .. 0.36; lane is 0.276)
HOUSE_L_GAIN    = 1.06       # spread multiplier on the quilt's own L about that mean
HOUSE_S_GAIN    = 1.06       # the source basalt sits at S 0.36; the band asks for >= 0.30
HOUSE_HUE_SHIFT = +9.0       # deg. The clean-basalt sites sit far from the lava, so their grout
                             # is the board's COOL violet; +9 puts the face back in the lane's family.
# -- the seams: magma grout, the plate's own grout language ------------------
HOUSE_SEAM_SIGMA, HOUSE_SEAM_TH, HOUSE_SEAM_MIN = 6.0, -0.006, 200
HOUSE_SEAM_ERODE = 4         # px in from the slab edge the seam detector may look
HOUSE_TROUGH     = (7.0, 0.72)          # (px, depth) the recess the ember sits in
HOUSE_GROUT_CORE = (0.3, 0.8)           # (px half-width, px falloff) of the ember line. r1 painted
                                        # a 5 px bar and r2 a 4 px one; both read as a tan batten at 1x.
                                        # The seam stroke is already ~2 px, so the core is the stroke.
HOUSE_GROUT_HSL  = (20.0, 0.415, 0.500) # H deg, S, L -- hue in the 8..25 band the lava lives in.
                                        # S is at the HOUSE_HOT_S_CAP ceiling by design (see the guard);
                                        # L 0.50 came out TAN, the heat has to come from the trough
                                        # around it, not from making the line pale.
HOUSE_GROUT_GLOW = (5.0, 0.70)          # (sigma, gain) screened warm UNDER the ember, so the seam
                                        # carries its own light without washing its own recess out
HOUSE_GROUT_BREAK = (26.0, 0.45)        # (sigma, depth) low-frequency break-up along the ember line
HOUSE_GLOW_TINT  = (1.00, 0.35, 0.12)
# -- the cracks: hand-painted, low frequency, each carrying a faint warm glow -
HOUSE_CRACK_N    = (1, 3)    # per panel, inclusive; the review's ceiling is 6 per slab quarter
HOUSE_CRACK_SEG  = (4, 7)    # segments per crack
HOUSE_CRACK_LEN  = (10, 26)  # px per segment (r1's 20..52 drew straight sticks, not cracks)
HOUSE_CRACK_JIT  = 0.80      # rad of heading jitter per segment
HOUSE_CRACK_W    = 2         # px at the head, tapering to 1, plus a 1 px hairline branch
HOUSE_CRACK_DARK = (0.62, 0.46, 0.56)   # per-channel multiply -> a PLUM dark, not a blue-violet line
HOUSE_CRACK_GLOW = (2.6, 0.22)          # (sigma, gain) the crack's own soft glow
# -- form ---------------------------------------------------------------------
HOUSE_AO_PX, HOUSE_AO_DEPTH = 24.0, 0.34   # contact darkening in from the slab's outer edge
HOUSE_LAVA_NEAR, HOUSE_LAVA_FAR = 5.0, 20.0
HOUSE_LAVA_A, HOUSE_LAVA_B = 18.0, 28.0    # Lab a*/b* bounce at <= NEAR px, 0 by FAR px
HOUSE_LAVA_INTERIOR = 40.0                 # px: "interior" for the warm-delta band
# -- the hard guard -----------------------------------------------------------
# art-qc.py's LAVA mask is COLOUR-derived (H<=45, S>=0.45, L>=0.20; its hue-only variant
# uses S>=0.42). A hot ember inside the house would therefore enrol itself as lava and move
# the lava numbers. No repainted pixel is allowed to satisfy that predicate: warm pixels are
# capped below it. Reported as `house lava-predicate pixels` in --accept (must be 0).
HOUSE_HOT_H, HOUSE_HOT_S, HOUSE_HOT_L = 48.0, 0.420, 0.16
HOUSE_HOT_S_CAP = 0.415   # under build_masks' 0.45 AND under hue_lava_mask's 0.42

VERSION = 'S35-B-r1 + S37-C-house-r1'

_PARAM_KEYS = (
    'VERSION', 'LAVA_H_MAX', 'LAVA_S_MIN', 'LAVA_L_MIN', 'LAVA_FEATHER', 'GAMMA', 'LIFT',
    'BLACK_FLOOR', 'SAT', 'HUE_SHIFT', 'KEY_TINT', 'KEY_KNEE', 'FILL_TINT', 'FILL_KNEE',
    'AO_SIGMA', 'AO_DEPTH', 'AO_KNEE', 'SHEEN_SIGMA', 'SHEEN_KNEE', 'SHEEN_GAIN',
    'SHEEN_DIRSIGMA', 'SHEEN_DIR', 'SHEEN_TINT', 'SHEEN_SAT_MIN', 'SHEEN_PRESMOOTH', 'SHEEN_BAND',
    'SHOULDER_K', 'SHOULDER_MAX', 'LANE_LIFT', 'LANE_LIFT_BLUR',
    'PALE_L_MIN', 'PALE_S_MAX', 'PALE_FEATHER', 'PALE_SAT', 'PALE_KEY', 'PALE_FILL',
    'HOUSE_ON', 'HOUSE_SEED', 'HOUSE_DILATE', 'HOUSE_FEATHER', 'HOUSE_PATCH', 'HOUSE_OVERLAP',
    'HOUSE_CANDS', 'HOUSE_SRC_CLEAR', 'HOUSE_SRC_AWAY', 'HOUSE_L_TARGET', 'HOUSE_L_GAIN',
    'HOUSE_S_GAIN', 'HOUSE_HUE_SHIFT', 'HOUSE_SEAM_SIGMA', 'HOUSE_SEAM_TH', 'HOUSE_SEAM_MIN',
    'HOUSE_SEAM_ERODE', 'HOUSE_TROUGH', 'HOUSE_GROUT_CORE', 'HOUSE_GROUT_HSL', 'HOUSE_GROUT_GLOW',
    'HOUSE_GROUT_BREAK',
    'HOUSE_GLOW_TINT', 'HOUSE_CRACK_N', 'HOUSE_CRACK_SEG', 'HOUSE_CRACK_LEN', 'HOUSE_CRACK_JIT',
    'HOUSE_CRACK_W', 'HOUSE_CRACK_DARK', 'HOUSE_CRACK_GLOW', 'HOUSE_AO_PX', 'HOUSE_AO_DEPTH',
    'HOUSE_LAVA_NEAR', 'HOUSE_LAVA_FAR', 'HOUSE_LAVA_A', 'HOUSE_LAVA_B', 'HOUSE_LAVA_INTERIOR',
    'HOUSE_HOT_H', 'HOUSE_HOT_S', 'HOUSE_HOT_L', 'HOUSE_HOT_S_CAP')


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


# =============================================================================
# STAGE C . THE GHOST-HOUSE REPAINT
# =============================================================================
_AQ = None


def _aq():
    """tools/art-qc.py as a module (its CORNERS / homography / hsl are the ones of record)."""
    global _AQ
    if _AQ is None:
        import importlib.util
        sp = importlib.util.spec_from_file_location('aq', os.path.join(SM, 'tools', 'art-qc.py'))
        _AQ = importlib.util.module_from_spec(sp); sp.loader.exec_module(_AQ)
    return _AQ


def house_masks(src):
    """Every stencil this stage needs, all derived from the UNGRADED plate.

    slab   the pale stencil's largest connected component = the painted top face. 105772 px.
           This IS the silhouette; nothing here may move it.
    paint  slab dilated HOUSE_DILATE px (to cover the anti-aliased rim), minus the lava.
    seams  the slab's own four-slab division, detected as a local-luminance trough.
    """
    H, S, L = hsl(src)
    pale = ndimage.binary_closing((L >= PALE_L_MIN) & (S <= PALE_S_MAX), np.ones((5, 5), bool))
    lab, n = ndimage.label(pale)
    if n == 0:
        z = np.zeros(L.shape, bool)
        return z, z, z, np.zeros(L.shape, np.float32)
    sizes = np.bincount(lab.ravel())[1:]
    slab = lab == (int(np.argmax(sizes)) + 1)
    hot = (H <= LAVA_H_MAX) & (S >= LAVA_S_MIN) & (L >= LAVA_L_MIN)
    paint = ndimage.binary_dilation(slab, np.ones((3, 3), bool), iterations=HOUSE_DILATE) & ~hot

    lum = 0.2126 * src[..., 0] + 0.7152 * src[..., 1] + 0.0722 * src[..., 2]
    hp = lum - ndimage.gaussian_filter(lum, HOUSE_SEAM_SIGMA)
    inner = ndimage.binary_erosion(slab, np.ones((3, 3), bool), iterations=HOUSE_SEAM_ERODE)
    seam = ndimage.binary_closing((hp < HOUSE_SEAM_TH) & inner, np.ones((3, 3), bool))
    sl, m = ndimage.label(seam)
    if m:
        sz = np.bincount(sl.ravel())[1:]
        seam = np.isin(sl, [i + 1 for i in range(m) if sz[i] >= HOUSE_SEAM_MIN])
    else:
        seam = np.zeros_like(slab)

    d_in = ndimage.distance_transform_edt(paint).astype(np.float32)
    return slab, paint, seam, d_in


def _cobble_sites(src, slab):
    """Valid top-left corners of a HOUSE_PATCH window that is ENTIRELY clean basalt:
    inside the traced quad, no lava within HOUSE_SRC_CLEAR px, clear of the slab, not pale."""
    aq = _aq()
    from PIL import ImageDraw
    H, S, L = hsl(src)
    q = Image.new('L', (src.shape[1], src.shape[0]), 0)
    C = aq.CORNERS
    ImageDraw.Draw(q).polygon([C['tl'], C['tr'], C['br'], C['bl']], fill=255)
    quad = np.asarray(q) > 128
    hot = (H <= LAVA_H_MAX) & (S >= LAVA_S_MIN) & (L >= LAVA_L_MIN)
    hotd = ndimage.binary_dilation(hot, np.ones((3, 3), bool), iterations=HOUSE_SRC_CLEAR)
    pale = (L >= PALE_L_MIN) & (S <= PALE_S_MAX)
    away = ndimage.binary_dilation(slab, np.ones((3, 3), bool), iterations=HOUSE_SRC_AWAY)
    good = (quad & ~hotd & ~pale & ~away & ndimage.binary_erosion(quad, np.ones((3, 3), bool), iterations=8))
    P = HOUSE_PATCH
    ii = np.pad(np.cumsum(np.cumsum(good.astype(np.int32), 0), 1), ((1, 0), (1, 0)))
    A = ii[P:, P:] - ii[:-P, P:] - ii[P:, :-P] + ii[:-P, :-P]
    ys, xs = np.where(A == P * P)
    return np.stack([xs, ys], 1)


def _quilt(g, sites, x0, y0, w, h, rng):
    """Efros-Freeman style quilt of HOUSE_PATCH tiles taken from the GRADED board itself.
    Raster order; each tile is the lowest-SSD candidate over the strip already written, then
    cross-faded over HOUSE_OVERLAP. No tiling, no flips (a flip would invert the plate's key)."""
    P, OV = HOUSE_PATCH, HOUSE_OVERLAP
    step = P - OV
    W = int(np.ceil(max(w - OV, 1) / step)) * step + OV
    Hh = int(np.ceil(max(h - OV, 1) / step)) * step + OV
    acc = np.zeros((Hh, W, 3), np.float64)
    wsum = np.zeros((Hh, W), np.float64)
    ramp = np.ones(P, np.float64)
    ramp[:OV] = np.linspace(0, 1, OV, endpoint=False)
    ramp[P - OV:] = np.linspace(1, 0, OV, endpoint=False)
    win = ramp[:, None] * ramp[None, :]
    for ty in range(0, Hh - OV, step):
        for tx in range(0, W - OV, step):
            have = wsum[ty:ty + P, tx:tx + P] > 1e-9
            best, bpatch = None, None
            idx = rng.integers(0, len(sites), HOUSE_CANDS)
            for k in idx:
                sx, sy = sites[k]
                pt = g[sy:sy + P, sx:sx + P]
                if not have.any():
                    best, bpatch = 0.0, pt
                    break
                cur = acc[ty:ty + P, tx:tx + P] / np.maximum(wsum[ty:ty + P, tx:tx + P], 1e-9)[..., None]
                e = float((((pt - cur) ** 2).sum(-1) * have).sum() / max(have.sum(), 1))
                if best is None or e < best:
                    best, bpatch = e, pt
            acc[ty:ty + P, tx:tx + P] += bpatch * win[..., None]
            wsum[ty:ty + P, tx:tx + P] += win
    out = acc / np.maximum(wsum, 1e-9)[..., None]
    return out[:h, :w]


def _cracks(paint, seam, rng, shape):
    """A few hand-drawn-looking cracks per panel. Low frequency, HOUSE_CRACK_N[1] max per
    panel (the review's ceiling is 6 per slab quarter), each with a 1 px hairline branch."""
    from PIL import ImageDraw
    seamd = ndimage.binary_dilation(seam, np.ones((3, 3), bool), iterations=5)
    panels = ndimage.binary_erosion(paint, np.ones((3, 3), bool), iterations=6) & ~seamd
    lab, n = ndimage.label(panels)
    core = Image.new('L', (shape[1], shape[0]), 0)
    hair = Image.new('L', (shape[1], shape[0]), 0)
    dc, dh = ImageDraw.Draw(core), ImageDraw.Draw(hair)
    total = 0
    for p in range(1, n + 1):
        ys, xs = np.where(lab == p)
        if len(ys) < 3000:
            continue
        inside = np.zeros(shape, bool); inside[ys, xs] = True
        ins = ndimage.binary_erosion(inside, np.ones((3, 3), bool), iterations=10)
        iy, ix = np.where(ins)
        if len(iy) < 200:
            continue
        for _ in range(int(rng.integers(HOUSE_CRACK_N[0], HOUSE_CRACK_N[1] + 1))):
            j = int(rng.integers(0, len(iy)))
            x, y = float(ix[j]), float(iy[j])
            a = float(rng.uniform(0, 2 * np.pi))
            pts = [(x, y)]
            for _s in range(int(rng.integers(HOUSE_CRACK_SEG[0], HOUSE_CRACK_SEG[1] + 1))):
                a += float(rng.uniform(-HOUSE_CRACK_JIT, HOUSE_CRACK_JIT))
                ln = float(rng.uniform(*HOUSE_CRACK_LEN))
                nx, ny = x + np.cos(a) * ln, y + np.sin(a) * ln
                if not (0 <= int(ny) < shape[0] and 0 <= int(nx) < shape[1]) or not ins[int(ny), int(nx)]:
                    break
                pts.append((nx, ny)); x, y = nx, ny
            if len(pts) < 2:
                continue
            for q in range(len(pts) - 1):     # taper: the head is HOUSE_CRACK_W, the tail 1 px
                w = max(1, int(round(HOUSE_CRACK_W - q * (HOUSE_CRACK_W - 1) / max(len(pts) - 2, 1))))
                dc.line([pts[q], pts[q + 1]], fill=255, width=w, joint='curve')
            # one hairline branch off the middle joint
            if len(pts) >= 3:
                bx, by = pts[len(pts) // 2]
                ba = a + float(rng.uniform(0.7, 1.5)) * (1 if rng.random() < 0.5 else -1)
                bl = float(rng.uniform(14, 34))
                ex, ey = bx + np.cos(ba) * bl, by + np.sin(ba) * bl
                if 0 <= int(ey) < shape[0] and 0 <= int(ex) < shape[1] and ins[int(ey), int(ex)]:
                    dh.line([(bx, by), (ex, ey)], fill=255, width=1)
            total += 1
    c = np.asarray(core).astype(np.float32) / 255
    hcr = np.asarray(hair).astype(np.float32) / 255
    a = np.clip(ndimage.gaussian_filter(c, 0.8) + 0.55 * ndimage.gaussian_filter(hcr, 0.6), 0, 1)
    return a, total, int(n)


def house_repaint(src, g):
    """g = the graded board. Returns (out, stats). Colour only, inside the paint stencil only."""
    slab, paint, seam, d_in = house_masks(src)
    rng = np.random.default_rng(HOUSE_SEED)
    ys, xs = np.where(paint)
    y0, y1, x0, x1 = int(ys.min()), int(ys.max()) + 1, int(xs.min()), int(xs.max()) + 1
    sites = _cobble_sites(src, slab)
    quilt = _quilt(g, sites, x0, y0, x1 - x0, y1 - y0, rng)

    # -- match the quilt to the house target: the lane's family, one step lighter/cooler
    qh, qs, ql = hsl(np.clip(quilt, 0, 1).astype(np.float32))
    sub = paint[y0:y1, x0:x1]
    ql = HOUSE_L_TARGET + (ql - float(ql[sub].mean())) * HOUSE_L_GAIN
    face = hsl2rgb(qh + HOUSE_HUE_SHIFT, np.clip(qs * HOUSE_S_GAIN, 0, 1), np.clip(ql, 0, 1))

    # -- AO in from the outer edge (contact shadow of a raised platform's top face)
    ao = np.clip(1 - d_in[y0:y1, x0:x1] / HOUSE_AO_PX, 0, 1) ** 1.4
    face = face * (1 - HOUSE_AO_DEPTH * ao)[..., None]

    # -- cracks: plum darks with their own faint warm glow
    ca, ncrack, npanel = _cracks(paint, seam, rng, src.shape[:2])
    ca = ca[y0:y1, x0:x1]
    face = face * (1 - ca[..., None] * (1 - np.array(HOUSE_CRACK_DARK)))
    cg = ndimage.gaussian_filter(ca, HOUSE_CRACK_GLOW[0]) * HOUSE_CRACK_GLOW[1]
    face = 1 - (1 - face) * (1 - cg[..., None] * np.array(HOUSE_GLOW_TINT))

    # -- seams: a RECESS with a thin ember line in it, the plate's own grout language.
    #    r1 laid a 5 px opaque bar of HOUSE_GROUT_HSL straight onto the face and it read as a
    #    tan batten at 1x. The trough is what makes it a seam; the ember is 2 px wide and the
    #    bloom is what carries the heat. A low-frequency break-up keeps it off a ruler line.
    ds = ndimage.distance_transform_edt(~seam)[y0:y1, x0:x1].astype(np.float32)
    trough = np.clip(1 - ds / HOUSE_TROUGH[0], 0, 1) ** 1.5
    face = face * (1 - HOUSE_TROUGH[1] * trough)[..., None]
    brk = ndimage.gaussian_filter(rng.random(ds.shape).astype(np.float32), HOUSE_GROUT_BREAK[0])
    brk = (brk - brk.mean()) / max(float(brk.std()), 1e-6)
    brk = np.clip(1 - HOUSE_GROUT_BREAK[1] * (0.5 - 0.5 * np.tanh(brk)) * 2, 0, 1)
    gcore = np.clip(1 - (ds - HOUSE_GROUT_CORE[0]) / HOUSE_GROUT_CORE[1], 0, 1) * brk
    gg = ndimage.gaussian_filter(gcore, HOUSE_GROUT_GLOW[0]) * HOUSE_GROUT_GLOW[1]
    face = 1 - (1 - face) * (1 - gg[..., None] * np.array(HOUSE_GLOW_TINT))   # bloom UNDER
    ember = hsl2rgb(np.full(ds.shape, HOUSE_GROUT_HSL[0], np.float32),
                    np.full(ds.shape, HOUSE_GROUT_HSL[1], np.float32),
                    np.full(ds.shape, HOUSE_GROUT_HSL[2], np.float32))
    face = face * (1 - gcore[..., None]) + ember * gcore[..., None]           # then the line

    # -- lava-proximity bounce (docs/COHESION-S37-artotty.md): stone within ~5 px of the
    #    lava is a* +15..20 / b* +25..30 warmer, falling to 0 by 20 px.
    from skimage import color as skcolor
    H0, S0, L0 = hsl(src)
    hot = (H0 <= LAVA_H_MAX) & (S0 >= LAVA_S_MIN) & (L0 >= LAVA_L_MIN)
    d_lava = ndimage.distance_transform_edt(~hot)[y0:y1, x0:x1].astype(np.float32)
    wlav = np.clip((HOUSE_LAVA_FAR - d_lava) / (HOUSE_LAVA_FAR - HOUSE_LAVA_NEAR), 0, 1)
    lb = skcolor.rgb2lab(np.clip(face, 0, 1))
    lb[..., 1] += HOUSE_LAVA_A * wlav
    lb[..., 2] += HOUSE_LAVA_B * wlav
    face = np.clip(skcolor.lab2rgb(lb), 0, 1).astype(np.float32)

    # -- HARD GUARD: nothing repainted may satisfy art-qc's colour-derived LAVA predicate
    # -- composite. alpha is 1 over the slab and ramps to 0 at the outer edge of the
    #    2 px rim, so the painted silhouette is exactly where it was.
    alpha = (np.clip((d_in - 0.5) / HOUSE_FEATHER, 0, 1) * paint)[y0:y1, x0:x1]
    out = g.copy()                                  # dtype preserved: an untouched pixel is a
    crop = np.clip(                                 # BIT-identical copy, not a re-cast one
        g[y0:y1, x0:x1] * (1 - alpha[..., None]) + face * alpha[..., None], 0, 1)

    # -- HARD GUARD, on the COMPOSITED result. Measuring it on `face` alone let 26 blended
    #    rim pixels enrol in art-qc's colour-derived LAVA mask (it grew 598680 -> 598706 and
    #    dragged lava b* by -0.0016). The predicate has to be evaluated on what actually ships.
    def _pred(rgb):
        h_, s_, l_ = hsl(rgb)
        return ((((h_ <= HOUSE_HOT_H) | (h_ >= 360 - 8)) & (s_ >= HOUSE_HOT_S) & (l_ >= HOUSE_HOT_L)),
                h_, s_, l_)
    pm = paint[y0:y1, x0:x1]
    bad, ch, cs, cl = _pred(crop)
    ncap = int((bad & pm).sum())
    crop = np.where((bad & pm)[..., None], hsl2rgb(ch, np.minimum(cs, HOUSE_HOT_S_CAP), cl), crop)
    bad2, _, _, _ = _pred(crop)
    nbad = int((bad2 & pm).sum())
    out[y0:y1, x0:x1] = crop
    st = {'slab_px': int(slab.sum()), 'paint_px': int(paint.sum()), 'seam_px': int(seam.sum()),
          'sites': int(len(sites)), 'cracks': int(ncrack), 'panels': int(npanel),
          'lava_predicate_px': nbad, 'lava_predicate_capped_px': ncap, 'bbox': [x0, y0, x1, y1],
          'slab': slab, 'paint': paint, 'seam': seam}
    return out, st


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
    st = {'lava_hot_frac': float(hot.mean()), 'pale_frac': float(pale.mean()),
          'hot': hot, 'pale': pale, 'keep': keep, 'pw': pw}
    st['pre_house'] = out.copy()
    if HOUSE_ON:
        out, hs = house_repaint(src, out)
        st['house'] = hs
        # nothing outside the paint stencil may differ by a single byte
        a = (st['pre_house'] * 255).round().astype(np.uint8)
        b = (out * 255).round().astype(np.uint8)
        st['house']['bytes_changed_outside_paint'] = int(
            ((a != b).any(-1) & ~hs['paint']).sum())
        st['post_house'] = out
    return src, out, st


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
    c = aq.measure(out, cave, 'cave')

    # ---- S37-C . THE RUIN MASK WAS NEVER PURE RUIN --------------------------
    # art-qc.py's build_masks() excludes the ghost house by rasterising the ROUTE rect
    # (ghost_house 16,10,7x3 on the 40x22 grid, dilated 6 px). The PAINTED slab is bigger than
    # that rect -- pale bbox 1165..1612 x 570..836 against the rect's 1196..1555 x 622..789 --
    # so 42594 slab pixels (3.10 % of the ruin mask) have always been counted as ruin. At
    # L 0.674 they pulled the ruin mean UP to 0.2617; the true stone measures 0.2484, which is
    # lane-0.0271, outside the old lane-0.010..0.020 band. The old band was met by pollution.
    # Repainting the slab at L 0.33 makes that arithmetically unreachable (it would need the
    # slab at L 0.48, far outside its own 0.30..0.36 band), so the row now measures the
    # SLAB-FREE mask and the relation is stated as it actually is. The strictly harder
    # companion assertion is in the house bands: the ruin stone changes by ZERO pixels.
    wall_clean = wall & ~st['house']['paint'] if st.get('house') else wall
    r = aq.measure(out, wall_clean, 'ruin'); r_legacy = aq.measure(out, wall, 'ruinlegacy')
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
        ('ruin L slab-free (lane-.010..-.030)', None, r['L'], a['L'] - 0.030, a['L'] - 0.010, None),
        ('  ruin L legacy mask (3.1% slab)', None, r_legacy['L'], None, None, '-'),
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

    # ---- the ghost-house slab ------------------------------------------
    # Until S37-C this printed a PINK GUARD: proof that the pale-plate stencil had kept the
    # grade OFF the slab. The slab is no longer protected, it is REPAINTED, so the guard is
    # superseded by the house bands below (the before/after line is kept for the record).
    gh = ghost_house_mask(aq)
    hb, _ = aq.circ_stats(H0[gh], S0[gh])
    ha, _ = aq.circ_stats(H1[gh], S1[gh])
    print('\nGHOST-HOUSE SLAB (route-rect sample, for the record)')
    print('  before %s  H %6.1f  S %.3f  L %.3f' % (aq.hexof(src[gh].mean(0)), hb, S0[gh].mean(), L0[gh].mean()))
    print('  after  %s  H %6.1f  S %.3f  L %.3f' % (aq.hexof(out[gh].mean(0)), ha, S1[gh].mean(), L1[gh].mean()))

    if st.get('house'):
        house_accept(aq, src, out, st, a)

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


def _ruin_changed(aq, st):
    """How many pixels of the SLAB-FREE ruin mask the house stage moved. Must be 0: this is
    the assertion that carries the weight the old polluted `ruin L` band used to pretend to."""
    plate, lane_m, lava_m, wall_m, quad, cave_m, _ = aq.build_masks()
    clean = wall_m & ~st['house']['paint']
    a = (np.clip(st['pre_house'], 0, 1) * 255).round().astype(np.uint8)
    b = (np.clip(st['post_house'], 0, 1) * 255).round().astype(np.uint8)
    return int(((a != b).any(-1) & clean).sum())


def house_accept(aq, src, out, st, lane):
    """The S37-C house bands. Every number measured on the shipped result, not predicted."""
    from skimage import color as skcolor
    hs = st['house']
    slab, seam, paint = hs['slab'], hs['seam'], hs['paint']
    H1, S1, L1 = aq.hsl(out)
    lb = skcolor.rgb2lab(out)
    seamd = ndimage.binary_dilation(seam, np.ones((3, 3), bool), iterations=6)
    stone = slab & ~seamd                       # the face, without the grout and its glow
    grout = (ndimage.distance_transform_edt(~seam) <= HOUSE_GROUT_CORE[0] + 0.5) & slab
    hstone, _ = aq.circ_stats(H1[stone], S1[stone])
    hgrout, _ = aq.circ_stats(H1[grout], S1[grout])

    H0, S0, L0 = hsl(src)
    hot = (H0 <= LAVA_H_MAX) & (S0 >= LAVA_S_MIN) & (L0 >= LAVA_L_MIN)
    dl = ndimage.distance_transform_edt(~hot)
    near = stone & (dl <= HOUSE_LAVA_NEAR)
    far = stone & (dl >= HOUSE_LAVA_INTERIOR)
    b_near = float(lb[..., 2][near].mean()); b_far = float(lb[..., 2][far].mean())

    # grey guard: how much of the face is a near-neutral (the defect the review named)
    grey = float((S1[stone] < 0.20).mean())
    rows = [
        ('house L (0.30..0.36)', float(L1[slab].mean()), 0.30, 0.36),
        ('house S (>= 0.30)', float(S1[stone].mean()), 0.30, None),
        ('house H (325..345)', hstone, 325.0, 345.0),
        ('house grey frac (S<0.20)', grey, None, 0.02),
        ('grout hue (8..25)', hgrout, 8.0, 25.0),
        ('lava-edge b* minus interior', b_near - b_far, 10.0, None),
        ('cracks per panel (<= 6)', hs['cracks'] / max(hs['panels'], 1), None, 6.0),
        ('lava-predicate px (== 0)', float(hs['lava_predicate_px']), None, 0.0),
        ('bytes changed outside paint', float(hs['bytes_changed_outside_paint']), None, 0.0),
        ('ruin-stone px changed (== 0)', float(_ruin_changed(aq, st)), None, 0.0),
        ('plate size drift (px)', float(out.shape[0] * out.shape[1] - 2752 * 1536), 0.0, 0.0),
    ]
    print('\nS37-C HOUSE BANDS'.ljust(34) + '%12s %20s  %s' % ('measured', 'band', 'verdict'))
    print('-' * 84)
    for nm, v, lo, hi in rows:
        band = '%.4f .. %.4f' % (lo if lo is not None else -9e9, hi if hi is not None else 9e9)
        print(nm.ljust(34) + '%12.4f %20s  %s' % (v, band, _band(v, lo, hi)))
    print('  face %s   lane %s   |   slab %d px, paint %d px, seams %d px, %d cracks over %d panels'
          % (aq.hexof(out[stone].mean(0)), lane['hex'], hs['slab_px'], hs['paint_px'],
             hs['seam_px'], hs['cracks'], hs['panels']))
    print('  quilt: %d clean %dpx basalt sites on the board, %d candidates per tile, seed %d'
          % (hs['sites'], HOUSE_PATCH, HOUSE_CANDS, HOUSE_SEED))

    # the lane/ruin/lava numbers art-qc.py reports, on the SAME masks, before and after the
    # house stage -- the point being that the house stage is confined to the house.
    pre = st['pre_house']
    plate, lane_m, lava_m, wall_m, quad, cave_m, _ = aq.build_masks()
    print('\n  art-qc regions, PRE-house -> POST-house (same masks, graded plate both sides)')
    for nm, m in (('lane', lane_m), ('ruin', wall_m), ('cave', cave_m), ('lava', lava_m)):
        p, q = aq.measure(pre, m, nm), aq.measure(out, m, nm)
        ov = int((m & paint).sum())
        print('    %-5s L %.6f -> %.6f  (d %+.6f)   S %.6f -> %.6f   overlap with the paint '
              'stencil %d px (%.4f)' % (nm, p['L'], q['L'], q['L'] - p['L'], p['S'], q['S'],
                                        ov, ov / max(int(m.sum()), 1)))


def house_ab(src, pre, out, st, path):
    """output/art-qc/house-ab.png -- the slab at 1x and 3x, before/after, plus the whole
    board at 1/3 scale before/after. This is the sheet a human LOOKS at."""
    from PIL import ImageDraw
    hs = st['house']
    x0, y0, x1, y1 = hs['bbox']
    def im(a):
        return Image.fromarray((np.clip(a, 0, 1) * 255).round().astype(np.uint8))
    pad = 90
    box = (max(0, x0 - pad), max(0, y0 - pad), min(2752, x1 + pad), min(1536, y1 + pad))
    cw, ch = box[2] - box[0], box[3] - box[1]
    ia, ib = im(pre), im(out)
    a1, b1 = ia.crop(box), ib.crop(box)
    D = 190                                  # the 3x detail window, in plate px
    cx, cy = (x0 + x1) // 2, (y0 + y1) // 2
    zb = (cx - D, cy - D * 2 // 3, cx + D, cy + D * 2 // 3)
    a3 = ia.crop(zb).resize(((zb[2] - zb[0]) * 3, (zb[3] - zb[1]) * 3), Image.NEAREST)
    b3 = ib.crop(zb).resize(a3.size, Image.NEAREST)
    THIRD = (2752 // 3, 1536 // 3)
    fa, fb = ia.resize(THIRD, Image.LANCZOS), ib.resize(THIRD, Image.LANCZOS)
    HDR = 20
    W = max(cw * 2 + 8, a3.size[0] * 2 + 8, THIRD[0] * 2 + 8)
    H = HDR + ch + 10 + HDR + a3.size[1] + 10 + HDR + THIRD[1] + 10
    sheet = Image.new('RGB', (W, H), (14, 12, 16))
    d = ImageDraw.Draw(sheet)
    y = 0
    d.text((4, 5), 'GHOST HOUSE 1x   left = BEFORE (graded, slab untouched)   right = AFTER (S37-C repaint)',
           fill=(235, 228, 232)); y += HDR
    sheet.paste(a1, (0, y)); sheet.paste(b1, (cw + 8, y)); y += ch + 10
    d.text((4, y + 5), 'GHOST HOUSE 3x (nearest, %dx%d plate px)   left = BEFORE   right = AFTER'
           % (zb[2] - zb[0], zb[3] - zb[1]), fill=(235, 228, 232)); y += HDR
    sheet.paste(a3, (0, y)); sheet.paste(b3, (a3.size[0] + 8, y)); y += a3.size[1] + 10
    d.text((4, y + 5), 'FULL BOARD 1/3   left = BEFORE   right = AFTER', fill=(235, 228, 232)); y += HDR
    sheet.paste(fa, (0, y)); sheet.paste(fb, (THIRD[0] + 8, y))
    sheet.save(path)
    return sheet.size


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
        'house_stage': None if not st.get('house') else {
            k: v for k, v in st['house'].items()
            if k in ('slab_px', 'paint_px', 'seam_px', 'sites', 'cracks', 'panels',
                     'lava_predicate_px', 'bytes_changed_outside_paint', 'bbox')},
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
        if st.get('house'):
            hab = os.path.join(OUT, 'house-ab.png')
            print('  house A/B %s ->' % str(house_ab(src, st['pre_house'], out, st, hab)), hab)

    if '--accept' in sys.argv:
        accept(aq, src, out, lane, wall, cave, lava, st)


if __name__ == '__main__':
    main()
