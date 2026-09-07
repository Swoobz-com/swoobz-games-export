"""art-qc.py -- measure the CAST against the MAP on the axes Tim named
(kleuren, lichten, donkerheid, gloss) and print one table.

    python tools/art-qc.py                 # full table + crops to output/art-qc/
    python tools/art-qc.py --regrade <png> # re-measure a regraded plate against the same targets

Read-only on every game file. Nothing here is a taste decision: every number is a
measurement, and docs/ART-QC-S35.md turns them into two build specs.

WHAT IS MEASURED
  characters  frame 0 of each walk_D sheet (6x5 grid of 256 boxes -> top-left tile),
              body pixels = alpha > 200.
  map         board-plate-XL.png, three masks rasterised from the SAME geometry the
              engine walks on (js/boardxl-map.js + the four traced CORNERS):
                LANE  the 57x29 route cells that are '1'
                LAVA  the 40x22 grid cells that are lava
                WALL  inside the quad, neither lane nor lava
              plus a HUE-ONLY lava mask (the one a grade pass can actually use,
              because a grader has no route table) scored against the geometric one.

AXES (per region / per character)
  L mean, L p10, L p90       HSL lightness
  S mean                     HSL saturation
  hue mean / hue spread      circular, degrees
  dark%                      L < 0.18
  hi%                        L > 0.85   <- the gloss / specular read
  blob                       largest connected L>0.85 component, px (one crisp
                             specular = one big blob; matte = none)
  rim                        mean L of the outer 3px ring minus mean L of the body
  b*                         CIE Lab b* (colour temperature: + = warm/yellow)
"""
import os, sys, json, re, math
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage
from skimage import color as skcolor

SM = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(SM, 'output', 'art-qc')
os.makedirs(OUT, exist_ok=True)
PLATE = os.path.join(SM, 'characterpacman', 'board-plate-XL.png')
PLATE_W, PLATE_H = 2752, 1536
CORNERS = {'tl': (577, 164), 'tr': (2225, 192), 'br': (2612, 1431), 'bl': (149, 1419)}
BOX, SHEET_COLS = 256, 6

# LAVA STENCIL -- the thresholds the grade pass must use to protect the lava (verified below)
LAVA_H_MAX, LAVA_S_MIN, LAVA_L_MIN, LAVA_GLOW_PX = 45.0, 0.45, 0.20, 6


# ---------------------------------------------------------------- colour maths
def hsl(rgb):
    """rgb float [0,1] (...,3) -> (H deg, S, L)."""
    mx, mn = rgb.max(-1), rgb.min(-1)
    L = (mx + mn) / 2
    d = mx - mn
    S = np.where(d < 1e-8, 0.0, d / np.maximum(1 - np.abs(2 * L - 1), 1e-8))
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    H = np.zeros_like(L)
    m = d > 1e-8
    idx = np.argmax(rgb, -1)
    with np.errstate(invalid='ignore', divide='ignore'):
        H = np.where(m & (idx == 0), ((g - b) / np.maximum(d, 1e-8)) % 6,
            np.where(m & (idx == 1), (b - r) / np.maximum(d, 1e-8) + 2,
            np.where(m & (idx == 2), (r - g) / np.maximum(d, 1e-8) + 4, 0.0)))
    return (H * 60) % 360, np.clip(S, 0, 1), L


def circ_stats(hue_deg, weights=None):
    a = np.radians(hue_deg)
    w = np.ones_like(a) if weights is None else weights
    if w.sum() < 1e-9:
        return float('nan'), float('nan')
    C, S = (w * np.cos(a)).sum() / w.sum(), (w * np.sin(a)).sum() / w.sum()
    Rlen = math.hypot(C, S)
    mean = math.degrees(math.atan2(S, C)) % 360
    spread = math.degrees(math.sqrt(max(0.0, -2 * math.log(max(Rlen, 1e-9)))))  # circular std
    return mean, spread


def rel_lum(rgb):
    c = np.asarray(rgb, float)
    c = np.where(c <= 0.03928, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    return float(0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2])


def contrast(rgb1, rgb2):
    a, b = rel_lum(rgb1), rel_lum(rgb2)
    hi, lo = max(a, b), min(a, b)
    return (hi + 0.05) / (lo + 0.05)


def hexrgb01(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))


def hexof(rgb):
    return '#%02x%02x%02x' % tuple(int(round(np.clip(v, 0, 1) * 255)) for v in rgb)


def measure(rgb, mask, label, rim_px=3):
    """rgb HxWx3 float, mask HxW bool -> dict of the axes."""
    H, S, L = hsl(rgb)
    m = mask
    n = int(m.sum())
    px = {'label': label, 'n': n}
    if n == 0:
        return px
    Lm, Sm, Hm = L[m], S[m], H[m]
    px['L'] = float(Lm.mean()); px['L10'] = float(np.percentile(Lm, 10)); px['L90'] = float(np.percentile(Lm, 90))
    px['S'] = float(Sm.mean())
    hm, hs = circ_stats(Hm, Sm)               # saturation-weighted: grey pixels carry no hue
    px['H'], px['Hspread'] = hm, hs
    px['dark'] = float((Lm < 0.18).mean())
    hi = (L > 0.85) & m
    px['hi'] = float(hi[m].mean())
    lab, nb = ndimage.label(hi)
    px['blob'] = int(np.bincount(lab.ravel())[1:].max()) if nb else 0
    px['mean_rgb'] = rgb[m].mean(0)
    px['hex'] = hexof(px['mean_rgb'])
    lab_ = skcolor.rgb2lab(rgb[m].reshape(-1, 1, 3))
    px['b*'] = float(lab_[..., 2].mean()); px['a*'] = float(lab_[..., 1].mean()); px['L*'] = float(lab_[..., 0].mean())
    er = ndimage.binary_erosion(m, np.ones((3, 3), bool), iterations=rim_px)
    ring = m & ~er
    px['rim'] = float(L[ring].mean() - L[er].mean()) if er.sum() and ring.sum() else float('nan')
    px['rim_rgb'] = rgb[ring].mean(0) if ring.sum() else None

    # light direction, measured exactly like output/cast-proc/_stylecompare.py:
    # top-half mean L minus bottom-half mean L (negative = lit from below, the magma read).
    lum = 0.2126 * rgb[..., 0] + 0.7152 * rgb[..., 1] + 0.0722 * rgb[..., 2]
    ys, xs = np.where(m)
    ymid, xmid = (ys.min() + ys.max()) // 2, (xs.min() + xs.max()) // 2
    top = m.copy(); top[ymid:] = False
    bot = m.copy(); bot[:ymid] = False
    lft = m.copy(); lft[:, xmid:] = False
    rgt = m.copy(); rgt[:, :xmid] = False
    px['lightTB'] = float(lum[top].mean() - lum[bot].mean()) if top.sum() and bot.sum() else float('nan')
    px['lightLR'] = float(lum[lft].mean() - lum[rgt].mean()) if lft.sum() and rgt.sum() else float('nan')
    gy, gx = np.gradient(lum)
    px['edge'] = float(np.sqrt(gx ** 2 + gy ** 2)[m].mean() * 100)

    # ---- S37 . THE SPLIT. `lightTB` and the mean `b*` both hide the question the cohesion review
    # actually asked -- "is this body lit by the magma the plate is lit by?" -- because a half-and-half
    # mean cancels. The plate answers it unambiguously: every cobble is HOT on the lower lip and cool
    # on the top. So the body is cut into thirds by its own bbox and the top third is measured against
    # the bottom third, in temperature (b*) and in lightness (L*).
    #   b*bot3 >= +8 AND b*top3 <= 0     the magma reaches the underside and nothing else
    #   lightTB3 = Ltop3 - Lbot3 < 0     lit from below, like the cobbles
    # b*split is reported beside them because for a body whose PIGMENT is warm (the thief at b* +40,
    # the cream ghost) the absolute top-third band is unreachable without turning the pigment blue --
    # the split is the part of the test that is about the LIGHT rather than about the paint.
    ys3, xs3 = np.where(m)
    y0, y1 = ys3.min(), ys3.max() + 1
    h3 = max(1, (y1 - y0) // 3)
    for nm, sl in (('top3', slice(y0, y0 + h3)), ('bot3', slice(y1 - h3, y1))):
        mm = np.zeros_like(m); mm[sl] = m[sl]
        if mm.sum() < 20: continue
        lb3 = skcolor.rgb2lab(rgb[mm].reshape(-1, 1, 3))
        px['b*' + nm] = float(lb3[..., 2].mean())
        px['L' + nm] = float(lb3[..., 0].mean() / 100)
    if 'b*top3' in px and 'b*bot3' in px:
        px['b*split'] = px['b*bot3'] - px['b*top3']
        px['lightTB3'] = px['Ltop3'] - px['Lbot3']

    # gloss on the BODY only: the ghosts' eye sclera is #f0ece0 (L 0.90) and would otherwise
    # be counted as a specular. Body = pixels whose hue is within 45 deg of the body hue.
    if not np.isnan(px['H']):
        lab_full = skcolor.rgb2lab(rgb)
        def near(hexc, tol):
            ref = skcolor.rgb2lab(np.array(hexrgb01(hexc)).reshape(1, 1, 3))
            return skcolor.deltaE_ciede2000(lab_full, np.broadcast_to(ref, lab_full.shape)) < tol
        # ---- S37 . the sclera and the visor as a FRACTION OF THE DRAWN BODY. Item 4 asks for a
        # sclera >= 6 % of body area at L >= 0.90 and item 5 for the thief's cyan glasses >= 4 %;
        # neither was measurable before. The eye white is #eef2ff (a COOL white, chosen partly so this
        # stencil is unambiguous under a magma key) and the thief's visor is #40e0e0.
        px['sclera'] = float((near('#eef2ff', 15) & m & (L > 0.88)).sum() / max(int(m.sum()), 1))
        px['visor'] = float((near('#40e0e0', 26) & m).sum() / max(int(m.sum()), 1))
        # S37 instrument fix: the sclera reference was the PRE-S35 hex at tolerance 16, which is a
        # dE00 16 ball around a light neutral cream -- and S37's white ghost IS a warm cream, so the
        # exclusion swallowed most of its body and reported hiBody 0.000 / blobB 0 for it no matter
        # what the render did (S35 measured the same 0.000 and read it as 'no specular'). The eyes
        # are #fbf7ea (A2) and the pupils #171523; a tight ball around those two hexes drops the eyes
        # and nothing else. Verified: on the other three ghosts hiBody moves by < 0.001.
        body = m & ~near('#eef2ff', 15) & ~near('#171523', 12)   # drop eye sclera + pupil
        if body.sum() > 200:
            hib = (L > 0.85) & body
            px['hiBody'] = float(hib[body].mean())
            lb, nb2 = ndimage.label(hib)
            sizes = np.bincount(lb.ravel())[1:] if nb2 else np.array([], int)
            px['blobBody'] = int(sizes.max()) if nb2 else 0
            # A8 asks for EXACTLY ONE blob >= 150 px -- one crisp specular, not a sparkle field. The
            # largest blob alone cannot tell those apart, so count them.
            px['nblob150'] = int((sizes >= 150).sum())
            px['L90body'] = float(np.percentile(L[body], 99))
    return px


# ---------------------------------------------------------------- sheets
def sheet_box(d):
    """S35: the thief and the warden moved to a 128 tile (docs/MOTION-QC-S35.md A3) while the ghosts
    stayed on 256, so the tile size has to come from each set's OWN manifest. Reading them all at the
    hard-wired 256 silently measured ZERO body pixels for all seven thief/warden clip sheets."""
    try: return int(json.load(open(os.path.join(d, 'manifest.json')))['box'])
    except Exception: return BOX


def frame0(path, box=BOX):
    im = Image.open(path).convert('RGBA')
    a = np.asarray(im.crop((0, 0, box, box))).astype(np.float32) / 255
    return a[..., :3], a[..., 3] > 200 / 255


def frame_n(path, n, box=BOX):
    im = Image.open(path).convert('RGBA')
    c, r = n % SHEET_COLS, n // SHEET_COLS
    a = np.asarray(im.crop((c * box, r * box, (c + 1) * box, (r + 1) * box))).astype(np.float32) / 255
    return a[..., :3], a[..., 3] > 200 / 255


# ---------------------------------------------------------------- plate masks
def _H():
    """Projective 4-point map unit square -> plate px (the board is in perspective;
    a bilinear map misregisters by up to ~30 px mid-board and drags lava into the
    lane samples)."""
    src = [(0, 0), (1, 0), (1, 1), (0, 1)]
    dst = [CORNERS['tl'], CORNERS['tr'], CORNERS['br'], CORNERS['bl']]
    A, b = [], []
    for (u, v), (x, y) in zip(src, dst):
        A.append([u, v, 1, 0, 0, 0, -u * x, -v * x]); b.append(x)
        A.append([0, 0, 0, u, v, 1, -u * y, -v * y]); b.append(y)
    h = np.linalg.solve(np.array(A, float), np.array(b, float))
    return np.append(h, 1.0).reshape(3, 3)


_HM = None


def homography(u, v):
    global _HM
    if _HM is None: _HM = _H()
    u = np.asarray(u, float); v = np.asarray(v, float)
    p = _HM @ np.stack([u, v, np.ones_like(u)])
    return np.stack([p[0] / p[2], p[1] / p[2]], -1)


def cell_poly(i, j, cols, rows, inset=0.18):
    us = np.array([i + inset, i + 1 - inset, i + 1 - inset, i + inset]) / cols
    vs = np.array([j + inset, j + inset, j + 1 - inset, j + 1 - inset]) / rows
    p = homography(us, vs)
    return [tuple(q) for q in p]


def build_masks():
    src = open(os.path.join(SM, 'js', 'boardxl-map.js'), encoding='utf8').read()
    obj = src[src.index('{'):src.rindex('};') + 1]
    M = json.loads(obj)
    move, lava = M['move'], M['lava']
    route, grid = M['route_rows'], M['grid_rows']
    lane_img = Image.new('L', (PLATE_W, PLATE_H), 0)
    lava_img = Image.new('L', (PLATE_W, PLATE_H), 0)
    quad_img = Image.new('L', (PLATE_W, PLATE_H), 0)
    ImageDraw.Draw(quad_img).polygon([CORNERS['tl'], CORNERS['tr'], CORNERS['br'], CORNERS['bl']], fill=255)
    dl = ImageDraw.Draw(lane_img)
    for j, row in enumerate(route):
        for i, ch in enumerate(row):
            if ch == '1':
                dl.polygon(cell_poly(i, j, move['cols'], move['rows'], 0.22), fill=255)
    plate = np.asarray(Image.open(PLATE).convert('RGB')).astype(np.float32) / 255
    quad_m = np.asarray(quad_img) > 128
    H, S, L = hsl(plate)

    # LAVA is defined by COLOUR, not by the gameplay grid: the 40x22 grid_rows are a
    # LEVITATION/paint grid, not a per-pixel lava stencil (its hottest char scores only
    # 0.41 hot-fraction). Hue does the job cleanly -- the cobble sits at H 320-352
    # (plum) and the lava at H 0-45 (orange), with no overlap in the body of either.
    lava_hue = (H <= LAVA_H_MAX) & (S >= LAVA_S_MIN) & (L >= LAVA_L_MIN)
    lava_m = lava_hue & quad_m
    glow = ndimage.binary_dilation(lava_m, np.ones((3, 3), bool), iterations=LAVA_GLOW_PX)

    gh = M.get('ghost_house') or {}
    house = np.zeros_like(quad_m)
    if gh:
        gi = Image.new('L', (PLATE_W, PLATE_H), 0)
        us = np.array([gh['x'], gh['x'] + gh['w'], gh['x'] + gh['w'], gh['x']], float) / lava['cols']
        vs = np.array([gh['y'], gh['y'], gh['y'] + gh['h'], gh['y'] + gh['h']], float) / lava['rows']
        ImageDraw.Draw(gi).polygon([tuple(q) for q in homography(us, vs)], fill=255)
        house = ndimage.binary_dilation(np.asarray(gi) > 128, np.ones((3, 3), bool), iterations=6)

    lane_cells = np.asarray(lane_img) > 128
    lane_m = lane_cells & quad_m & ~glow & ~house
    wall_m = quad_m & ~lane_cells & ~glow & ~house
    cave_m = ~quad_m & (np.asarray(Image.open(PLATE).convert('L')) >= 0)
    cave_m = cave_m & ~ndimage.binary_dilation(quad_m, np.ones((3, 3), bool), iterations=8)
    return plate, lane_m, lava_m, wall_m, quad_m, cave_m, {
        'lava_frac_of_quad': float(lava_m.sum() / quad_m.sum()),
        'lane_cells_px': int(lane_cells.sum()), 'lane_kept_px': int(lane_m.sum()),
        'lane_lost_to_glow': float((lane_cells & quad_m & glow).sum() / max((lane_cells & quad_m).sum(), 1)),
    }


def hue_lava_mask(plate, h_lo=0.0, h_hi=48.0, s_min=0.42, l_min=0.16):
    H, S, L = hsl(plate)
    return ((H <= h_hi) | (H >= 360 - 8)) & (S >= s_min) & (L >= l_min), (H, S, L)


# ---------------------------------------------------------------- report
S37_HDR = '%-22s %8s %6s %6s %6s %7s %6s %6s %7s %7s %7s %7s %8s %8s' % (
    'body', 'hex', 'L', 'S', 'H', 'hiBody', 'blobB', 'rim', 'b*', 'b*top3', 'b*bot3', 'b*split',
    'lightTB3', 'eye/vis%')      # eye/vis% = sclera fraction, except the thief where it is his visor


def s37_row(px):
    def g(k, d=float('nan')): return px.get(k, d)
    return '%-22s %8s %6.3f %6.3f %6.1f %7.3f %6d %6.3f %7.1f %7.1f %7.1f %7.1f %8.3f %8.3f' % (
        px['label'], px['hex'], px['L'], px['S'], px['H'], g('hiBody'), int(g('blobBody', -1)),
        px['rim'], px['b*'], g('b*top3'), g('b*bot3'), g('b*split'), g('lightTB3'),
        g('visor', 0.0) if 'THIEF' in px['label'] else g('sclera', 0.0))


def row(px, keys=('n', 'hex', 'L', 'L10', 'L90', 'S', 'H', 'Hspread', 'dark', 'hiBody', 'blobBody', 'rim', 'lightTB', 'edge', 'b*')):
    def f(k):
        v = px.get(k, float('nan'))
        if k == 'n': return '%9d' % v
        if k == 'hex': return '%9s' % v
        if k in ('blob', 'blobBody'): return '%6d' % (v if v == v else -1)
        if k in ('H', 'Hspread', 'edge'): return '%7.1f' % v
        if k == 'b*': return '%6.1f' % v
        return '%7.3f' % v
    return px['label'].ljust(22) + ' '.join(f(k) for k in keys)


HDR = 'region/character'.ljust(22) + '%9s %9s %7s %7s %7s %7s %7s %7s %7s %7s %6s %7s %7s %7s %6s' % (
    'n', 'hex', 'L', 'L10', 'L90', 'S', 'H', 'Hspr', 'dark', 'hiBody', 'blobB', 'rim', 'lightTB', 'edge', 'b*')


def main():
    print('=' * len(HDR))
    print('SWOOBAH MAN -- ART QC  (cast vs map)')
    print('=' * len(HDR))

    # ---- map
    plate, lane_m, lava_m, wall_m, quad_m, cave_m, stats = build_masks()
    print('\nMASKS  lava = %.1f%% of the board quad · lane cells %d px, %d kept (%.1f%% dropped as lava-glow rim)'
          % (100 * stats['lava_frac_of_quad'], stats['lane_cells_px'], stats['lane_kept_px'],
             100 * stats['lane_lost_to_glow']))
    regions = [('MAP lane (walk cobble)', lane_m), ('MAP ruin/off-lane', wall_m),
               ('MAP lava [EXCLUDED]', lava_m), ('MAP cave surround', cave_m)]
    rows = []
    print('\n' + HDR)
    print('-' * len(HDR))
    for lbl, m in regions:
        px = measure(plate, m, lbl)
        rows.append(px); print(row(px))

    H, S, L = hsl(plate)
    print('\nLAVA STENCIL for the grade pass:  HSL  H <= %.0f  AND  S >= %.2f  AND  L >= %.2f, dilate %d px.'
          % (LAVA_H_MAX, LAVA_S_MIN, LAVA_L_MIN, LAVA_GLOW_PX))
    print('  the two materials do not overlap in hue -- that is why this stencil is safe:')
    for nm, m in (('lava  ', lava_m), ('cobble', lane_m)):
        print('    %s H p05 %6.1f  p50 %6.1f  p95 %6.1f   S p50 %.3f   L p50 %.3f'
              % (nm, np.percentile(H[m], 5), np.percentile(H[m], 50), np.percentile(H[m], 95),
                 np.percentile(S[m], 50), np.percentile(L[m], 50)))
    print('    cobble pixels caught by the stencil: %.4f of lane, %.4f of ruin (leak)'
          % (((H <= LAVA_H_MAX) & (S >= LAVA_S_MIN) & (L >= LAVA_L_MIN) & lane_m).sum() / max(lane_m.sum(), 1),
             ((H <= LAVA_H_MAX) & (S >= LAVA_S_MIN) & (L >= LAVA_L_MIN) & wall_m).sum() / max(wall_m.sum(), 1)))

    # ---- cast
    print()
    cast = [('THIEF  player', 'assets/player/walk_D.png'),
            ('WARDEN hunter', 'assets/hunter/walk_D.png'),
            ('GHOST  cyan', 'assets/ghost-cyan/walk_D.png'),
            ('GHOST  violet', 'assets/ghost-violet/walk_D.png'),
            ('GHOST  pink', 'assets/ghost-pink/walk_D.png'),
            ('GHOST  white', 'assets/ghost-white/walk_D.png')]
    cast_px = {}
    for lbl, rel in cast:
        p = os.path.join(SM, rel)
        if not os.path.exists(p):
            print(lbl, 'MISSING', rel); continue
        rgb, m = frame0(p, sheet_box(os.path.dirname(p)))
        px = measure(rgb, m, lbl)
        px['hiAll'], px['blobAll'] = px['hi'], px['blob']
        cast_px[lbl] = px; rows.append(px); print(row(px))
        Image.fromarray((np.dstack([rgb, m.astype(np.float32)]) * 255).astype(np.uint8), 'RGBA').save(
            os.path.join(OUT, 'cast-' + lbl.split()[-1] + '.png'))

    # ---- clips (mid-motion frames, all colours)
    print('\nCLIP frames (mid-motion, frame 15) -- do the clips drift off the walk material?')
    print(HDR); print('-' * len(HDR))
    for c in ('cyan', 'violet', 'pink', 'white'):
        for clip in ('taunt', 'sprint', 'strike', 'spook'):
            p = os.path.join(SM, 'assets', 'ghost-clips', c, clip, 'walk_D.png')
            if not os.path.exists(p): continue
            rgb, m = frame_n(p, 15 if clip in ('taunt', 'spook') else 5, sheet_box(os.path.dirname(p)))
            print(row(measure(rgb, m, 'clip %s/%s' % (c, clip))))
    for who, clips in (('player', ('idle_break', 'hit', 'celebrate')),
                       ('hunter', ('search', 'lunge', 'caught', 'withdraw'))):
        for clip in clips:
            p = os.path.join(SM, 'assets', who + '-clips', clip, 'walk_D.png')
            if not os.path.exists(p): continue
            rgb, m = frame_n(p, 5, sheet_box(os.path.dirname(p)))
            print(row(measure(rgb, m, 'clip %s/%s' % (who, clip))))

    # ---- deltas cast vs map
    lane = rows[0]
    print('\nDELTA  cast - MAP lane (basalt %s, L %.3f, S %.3f, b* %.1f)' % (lane['hex'], lane['L'], lane['S'], lane['b*']))
    print('character'.ljust(22) + '%8s %8s %8s %8s %8s %8s' % ('dL', 'dS', 'db*', 'contrast', 'hi%', 'rim'))
    print('-' * 72)
    for lbl, px in cast_px.items():
        print(lbl.ljust(22) + '%8.3f %8.3f %8.1f %8.2f %8.3f %8.3f' % (
            px['L'] - lane['L'], px['S'] - lane['S'], px['b*'] - lane['b*'],
            contrast(px['mean_rgb'], lane['mean_rgb']), px['hi'], px['rim']))

    # ---- ghost separability at 40 px on the shipped small sheets
    print('\nGHOST SEPARABILITY at 40 px (assets/ghosts-small, 128 box, downscaled to 40)')
    cols = ('cyan', 'violet', 'pink', 'white')
    means, imgs = {}, {}
    for c in cols:
        p = os.path.join(SM, 'assets', 'ghosts-small', c + '_D.png')
        im = Image.open(p).convert('RGBA').crop((0, 0, 128, 128)).resize((40, 40), Image.LANCZOS)
        a = np.asarray(im).astype(np.float32) / 255
        rgb, m = a[..., :3], a[..., 3] > 0.78
        # body only: drop the eye whites/pupils by keeping the chromatic majority
        Hh, Ss, Ll = hsl(rgb)
        body = m & (Ll > 0.10) & (Ll < 0.92)
        means[c] = rgb[body].mean(0); imgs[c] = im
        print('  %-7s body %s  L %.3f  S %.3f  n %d' % (c, hexof(means[c]), Ll[body].mean(), Ss[body].mean(), body.sum()))
    print('  pairwise CIEDE2000 (JND ~2.3; a 40px silhouette needs >= 12 to be told apart at a glance):')
    for i, a in enumerate(cols):
        for b in cols[i + 1:]:
            la = skcolor.rgb2lab(means[a].reshape(1, 1, 3)); lb = skcolor.rgb2lab(means[b].reshape(1, 1, 3))
            de = float(skcolor.deltaE_ciede2000(la, lb)[0, 0])
            print('    %-7s vs %-7s  dE00 %6.2f   dL* %6.2f' % (a, b, de, float(la[0, 0, 0] - lb[0, 0, 0])))
    print('  contrast vs the lane basalt %s (WCAG, UI floor 3.0):' % lane['hex'])
    for c in cols:
        print('    %-7s %.2f:1' % (c, contrast(means[c], lane['mean_rgb'])))

    # ---- crops
    def save_region(m, name, n=3):
        ys, xs = np.where(m)
        if not len(ys): return
        for k in range(n):
            idx = len(ys) * (k * 2 + 1) // (2 * n)
            y, x = ys[idx], xs[idx]
            y = int(np.clip(y, 128, PLATE_H - 128)); x = int(np.clip(x, 128, PLATE_W - 128))
            Image.open(PLATE).convert('RGB').crop((x - 128, y - 128, x + 128, y + 128)).save(
                os.path.join(OUT, 'map-%s-%d.png' % (name, k)))
    save_region(lane_m, 'lane'); save_region(wall_m, 'wall'); save_region(lava_m, 'lava')
    ov = np.asarray(Image.open(PLATE).convert('RGB')).astype(np.float32)
    ov[lane_m] = ov[lane_m] * 0.35 + np.array([0, 255, 255]) * 0.65
    ov[lava_m] = ov[lava_m] * 0.35 + np.array([255, 0, 255]) * 0.65
    ov[wall_m] = ov[wall_m] * 0.6 + np.array([255, 255, 0]) * 0.4
    Image.fromarray(ov.clip(0, 255).astype(np.uint8)).resize((1376, 768)).save(os.path.join(OUT, 'map-masks.png'))
    strip = Image.new('RGB', (40 * 4 + 30, 40), (26, 20, 28))
    for i, c in enumerate(cols): strip.paste(imgs[c], (i * 50, 0), imgs[c])
    strip.resize((strip.width * 3, strip.height * 3), Image.NEAREST).save(os.path.join(OUT, 'ghosts-40px.png'))
    # ---------------------------------------------------------------- S37 acceptance
    print()
    print('=' * len(S37_HDR))
    print('S37 . ONE SUN, FROM THE MAGMA -- the per-body split (docs/COHESION-S37-build.md)')
    print('=' * len(S37_HDR))
    print(S37_HDR); print('-' * len(S37_HDR))
    for lbl in ('THIEF  player', 'WARDEN hunter', 'GHOST  cyan', 'GHOST  violet', 'GHOST  pink', 'GHOST  white'):
        if lbl in cast_px: print(s37_row(cast_px[lbl]))
    print()
    BANDS = [
        ('b*bot3 >= +8   (the magma reaches the underside)', lambda p: p.get('b*bot3', -99) >= 8),
        ('b*top3 <= 0    (the top is not the warm side)', lambda p: p.get('b*top3', 99) <= 0),
        ('b*split > 0    (bottom warmer than top -- the LIGHT, not the paint)', lambda p: p.get('b*split', -99) > 0),
        ('lightTB3 < 0   (lit from below, like the cobbles)', lambda p: p.get('lightTB3', 99) < 0),
        ('rim >= +0.10', lambda p: p['rim'] >= 0.10),
    ]
    for lbl, fn in BANDS:
        res = ' '.join('%s:%s' % (k.split()[-1], 'ok' if fn(v) else 'MISS') for k, v in cast_px.items())
        print('  %-62s %s' % (lbl, res))
    print('  %-62s %s' % ('rim colour clears 3.0:1 vs the graded lane',
                          ' '.join('%s:%.2f' % (k.split()[-1], contrast(v['rim_rgb'], lane['mean_rgb']))
                                   for k, v in cast_px.items() if v.get('rim_rgb') is not None)))
    print('  %-62s %s' % ('ghost body L 0.50-0.75 / S 0.55-0.80',
                          ' '.join('%s:L%.2f/S%.2f' % (k.split()[-1], v['L'], v['S'])
                                   for k, v in cast_px.items() if k.startswith('GHOST'))))
    if 'WARDEN hunter' in cast_px:
        print('  %-62s L %.3f (next darkest %.3f)' % ('warden body L 0.18-0.29, darkest of the cast',
              cast_px['WARDEN hunter']['L'], min(v['L'] for k, v in cast_px.items() if k != 'WARDEN hunter')))
    print('  %-62s %s' % ('sclera >= 6 % of body / thief visor >= 4 %',
                          ' '.join('%s:%.1f%%' % (k.split()[-1],
                                   100 * (v.get('visor', 0) if 'THIEF' in k else v.get('sclera', 0)))
                                   for k, v in cast_px.items())))
    print('  %-62s %s' % ('exactly ONE blob >= 150 px (one specular, not a sparkle field)',
                          ' '.join('%s:%d' % (k.split()[-1], v.get('nblob150', -1)) for k, v in cast_px.items())))

    print('\ncrops -> %s' % OUT)


if __name__ == '__main__':
    main()
