"""cohesion-qc.py -- measure the CAST **against its own local plate** on the real
composited game renders in output/cohesion-s37/.

    python tools/cohesion-qc.py            # all tables + masks to output/cohesion-s37/qc/
    python tools/cohesion-qc.py --only thief

Yesterday's tools/art-qc.py measured the cast on its SHEETS and the plate on its PLATE,
separately. Tim's complaint ("de monsters, het touw en de warden komen niet samen met de
art van de map") is about the pair, so every number here is a sprite measured against the
ring of plate 6-14 px outside its own silhouette IN THE SAME CROP, off the same photograph
of the running game.

Read-only on js/ and assets/ and on output/cohesion-s37/*.png. Nothing is edited.

METHOD
  crops       every capture is nearest-neighbour zoomed, so crop[::z,::z] recovers the
              exact native game pixels. Rects + subject screen positions come from
              output/cohesion-s37/_meta.json.
  silhouette  the plate is a KNOWN palette: the three bare-plate reference crops
              (lane / ruin / lava, same magnification, no cast) are subsampled into a Lab
              point cloud. A pixel is CAST if its Lab distance to the nearest plate colour
              exceeds PLATE_DE **and** it is in the connected component that contains the
              subject's screen position. Pellets and lava veins are inside the plate cloud
              by construction, so they fall out on their own. Every mask is written to
              output/cohesion-s37/qc/mask-<subject>.png (green = sprite, blue = ring) and
              was looked at by eye before any number in the report was used.
  ring        dilate(mask, RING_OUT) minus dilate(mask, RING_IN) = the 6-14 px collar of
              local plate, minus any other cast pixels.

AXES  (all in CIE Lab / HSL on the composited pixels)
  light       silhouette split at its centroid: mean L / a* / b* of top vs bottom and left
              vs right, for the sprite AND for its ring. The plate's lava is under the
              floor, so the ring is warmer at the BOTTOM; a sprite that is brighter at the
              top and cooler at the bottom is lit by a different sun than the map.
  bounce      mean a*/b* of the sprite's darkest L-quartile vs the ring's mean a*/b*.
              Zero delta-carry = the shadow side never picked up the room -> pasted on.
  edge        sprite outer 2-px ring mean L vs the plate's own outline darkness (darkest
              5% of the ring's high-gradient pixels), and the alpha ramp width (px over
              which the L profile crosses the boundary) vs the plate's edge gradient.
  value       sprite L p10/p50/p90 + mean S vs the ring's.
  ground      mean L of the 8-px band under the silhouette base vs the ring, and the lift
              (rows between the base and the darkest row).
  scale       mask bbox width / lane pitch, where the lane pitch is the median
              nearest-neighbour distance between pellet blobs in the same crop.
"""
import os, sys, sys, json, math, argparse
import numpy as np
from PIL import Image
from scipy import ndimage
from skimage import color as skcolor

SM = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# S37d: the capture set is QC_CAP now - there are three of them (s37 before, s37d desktop,
# s37d-mobile) and a probe that silently reads the wrong one is worse than no probe.
CAP = os.path.join(SM, 'output', os.environ.get('QC_CAP', 'cohesion-s37'))
QC = os.path.join(CAP, 'qc')
os.makedirs(QC, exist_ok=True)

# reuse art-qc's colour maths rather than re-deriving it
sys.path.insert(0, os.path.join(SM, 'tools'))
import importlib.util
_spec = importlib.util.spec_from_file_location('artqc', os.path.join(SM, 'tools', 'art-qc.py'))
_aq = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module.__self__ if False else None
try:
    _spec.loader.exec_module(_aq)
    hsl, circ_stats, hexof = _aq.hsl, _aq.circ_stats, _aq.hexof
except Exception:  # art-qc measures on import in some revisions; fall back to local copies
    def hsl(rgb):
        mx, mn = rgb.max(-1), rgb.min(-1)
        L = (mx + mn) / 2
        d = mx - mn
        S = np.where(d < 1e-8, 0.0, d / np.maximum(1 - np.abs(2 * L - 1), 1e-8))
        r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
        idx = np.argmax(rgb, -1)
        m = d > 1e-8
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
        R = math.hypot(C, S)
        return math.degrees(math.atan2(S, C)) % 360, math.degrees(math.sqrt(max(0.0, -2 * math.log(max(R, 1e-9)))))

    def hexof(rgb):
        return '#%02x%02x%02x' % tuple(int(round(np.clip(v, 0, 1) * 255)) for v in rgb)

PLATE_DE = 16.0     # Lab dE to the plate point cloud above which a pixel is "not this map"
RING_IN, RING_OUT = 6, 14
META = json.load(open(os.path.join(CAP, '_meta.json')))


# ------------------------------------------------------------------ crop loading
def native(fname):
    """Return the crop's NATIVE game pixels (undo the nearest-neighbour zoom) + its rect."""
    m = META['meta'][fname]
    z = int(m['zoom'])
    im = np.asarray(Image.open(os.path.join(CAP, fname + '.png')).convert('RGB'), float) / 255
    return im[::z, ::z], m['rect'], m


def lab(rgb):
    return skcolor.rgb2lab(rgb)


# ------------------------------------------------------------------ plate model
def plate_cloud():
    """Occupancy of the map's own MATERIAL in a 1-unit Lab voxel grid, from the three
    BARE-plate reference crops, then a Euclidean distance transform of the empty space, so
    plate_distance() is a table lookup: exact dE to the nearest colour that exists on the map.

    The pellets are excluded from the cloud on purpose. They are the only bright pale thing
    on the bare plate, and leaving them in made the whole pale end of Lab "plate", which
    swallowed the warden and the white ghost whole. Pellets in a subject crop therefore come
    back as off-plate, but they are 3-40 px blobs and the component test drops them."""
    pts = []
    for f in ('ref-lane-2x', 'ref-ruin-2x', 'ref-lava-2x'):
        rgb, _, _ = native(f)
        H, S, Lh = hsl(rgb)
        bright = Lh > 0.52
        lb, n = ndimage.label(bright)
        pellets = np.zeros_like(bright)
        for i in range(1, n + 1):
            c = lb == i
            if c.sum() <= 120:                      # a pellet + its glow, never a lava field
                pellets |= c
        keep = ~ndimage.binary_dilation(pellets, np.ones((3, 3)), 2)
        pts.append(lab(rgb)[keep])
    P = np.concatenate(pts, 0)
    lo = np.array([0.0, -128.0, -128.0])
    occ = np.zeros((101, 257, 257), bool)
    ix = np.clip(np.round(P - lo).astype(int), 0, [100, 256, 256])
    occ[ix[:, 0], ix[:, 1], ix[:, 2]] = True
    dt = ndimage.distance_transform_edt(~occ)
    return dt, lo


CLOUD_DT, CLOUD_LO = plate_cloud()


def plate_distance(rgb):
    """Per-pixel Lab dE to the nearest colour that exists on the bare plate."""
    L = lab(rgb)
    ix = np.clip(np.round(L - CLOUD_LO).astype(int), 0, np.array([100, 256, 256]))
    return CLOUD_DT[ix[..., 0], ix[..., 1], ix[..., 2]]


# ------------------------------------------------------------------ silhouette
def silhouette(rgb, seed_xy, de=PLATE_DE, min_px=120):
    """CAST pixels = off-plate colour, in the component holding the subject position."""
    off = plate_distance(rgb) > de
    off = ndimage.binary_closing(off, np.ones((3, 3)), iterations=2)
    off = ndimage.binary_opening(off, np.ones((3, 3)))
    lab_, n = ndimage.label(off)
    if n == 0:
        return off, {}
    sx, sy = seed_xy
    sx = int(np.clip(sx, 0, rgb.shape[1] - 1)); sy = int(np.clip(sy, 0, rgb.shape[0] - 1))
    idx = lab_[sy, sx]
    if idx == 0:                      # seed landed on a hole: take the biggest blob near it
        cand = [(i, ndimage.sum(off, lab_, i)) for i in range(1, n + 1)]
        cand = [c for c in cand if c[1] >= min_px]
        if not cand:
            return np.zeros_like(off), {}
        cy, cx = np.array(ndimage.center_of_mass(off, lab_, [c[0] for c in cand]))[:, 0], None
        centres = ndimage.center_of_mass(off, lab_, [c[0] for c in cand])
        d = [math.hypot(c[1] - sx, c[0] - sy) for c in centres]
        idx = cand[int(np.argmin(d))][0]
    m = ndimage.binary_fill_holes(lab_ == idx)
    return m, {'seedHit': bool(lab_[sy, sx] == idx)}


def ring_of(mask, others=None):
    out = ndimage.binary_dilation(mask, ndimage.generate_binary_structure(2, 2), RING_OUT)
    inn = ndimage.binary_dilation(mask, ndimage.generate_binary_structure(2, 2), RING_IN)
    r = out & ~inn
    if others is not None:
        r &= ~others
    return r


# ------------------------------------------------------------- TRUE-ALPHA silhouette
#
# Colour thresholding cannot cut the thief or the warden out of this plate, and that is
# itself the headline finding: the thief's body lives INSIDE the lava's Lab cloud and the
# warden's inside the basalt's, so a per-pixel "is this the map or is this the cast" test
# has no answer for them. The honest silhouette therefore comes from the sprite's OWN alpha:
# every character is blitted as `drawImage(sheet, tile, x-ra, y-lift-ra, 2ra, 2ra)`
# (js/xlplay.js drawPlayer / drawHunter / drawGhosts), so the drawn shape is exactly one
# 128-px sheet tile's alpha, resampled to a square of side 2*ra. We fit that square:
# brute-force over (sheet frame, facing, side, dx, dy), scoring how well the template's
# 2-px boundary band lands on the crop's own gradient ridge. assets/ are only READ.
from scipy.signal import fftconvolve

FOOTPRINT = {}   # body mask id -> the alpha>0.35 bloom footprint the ring must start outside of

SHEETS = os.path.join(SM, 'assets')


def tiles_of(png, box=128, cols=6):
    a = np.asarray(Image.open(png).convert('RGBA'), float)[..., 3] / 255
    rows = a.shape[0] // box
    return [a[r * box:(r + 1) * box, c * box:(c + 1) * box] for r in range(rows) for c in range(cols)]


def _resize(a, side):
    return np.asarray(Image.fromarray((a * 255).astype(np.uint8)).resize((side, side), Image.BILINEAR), float) / 255


def fit_silhouette(rgb, cand_pngs, frames, sides, centre, win=14):
    """Best (png, frame, side, dx, dy) by boundary-on-gradient score. Returns the mask."""
    H, S, Lh = hsl(rgb)
    gy, gx = np.gradient(Lh)
    G = np.hypot(gy, gx)
    best = (-1, None)
    for png in cand_pngs:
        if not os.path.exists(png):
            continue
        tl = tiles_of(png)
        for f in frames:
            if f >= len(tl):
                continue
            for side in sides:
                t = _resize(tl[f], side) > 0.5
                if t.sum() < 40:
                    continue
                band = ndimage.binary_dilation(t, np.ones((3, 3))) & ~ndimage.binary_erosion(t, np.ones((3, 3)))
                if band.sum() < 20:
                    continue
                sc = fftconvolve(G, band[::-1, ::-1], mode='same') / band.sum()
                cy, cx = centre[1], centre[0]
                y0, y1 = max(0, int(cy) - win), min(rgb.shape[0], int(cy) + win + 1)
                x0, x1 = max(0, int(cx) - win), min(rgb.shape[1], int(cx) + win + 1)
                sub = sc[y0:y1, x0:x1]
                k = int(np.argmax(sub)); yy, xx = np.unravel_index(k, sub.shape)
                v = float(sub[yy, xx])
                if v > best[0]:
                    best = (v, (png, f, side, x0 + xx, y0 + yy, t))
    if best[1] is None:
        return None, {}
    png, f, side, cx, cy, t = best[1]
    tl_ = tiles_of(png)
    A = _resize(tl_[f], side)
    t_body = ndimage.binary_erosion(A > 0.75, np.ones((3, 3)))   # no plate fringe inside the sprite stats
    t_foot = A > 0.35                                            # the bloom footprint the ring must clear
    m = np.zeros(rgb.shape[:2], bool)
    oy, ox = cy - side // 2, cx - side // 2
    ys0, xs0 = max(0, oy), max(0, ox)
    ys1, xs1 = min(rgb.shape[0], oy + side), min(rgb.shape[1], ox + side)
    m[ys0:ys1, xs0:xs1] = t_body[ys0 - oy:ys1 - oy, xs0 - ox:xs1 - ox]
    foot = np.zeros(rgb.shape[:2], bool)
    foot[ys0:ys1, xs0:xs1] = t_foot[ys0 - oy:ys1 - oy, xs0 - ox:xs1 - ox]
    FOOTPRINT[id(m)] = foot
    return m, dict(fit_sheet=os.path.relpath(png, SM).replace(os.sep, '/'), fit_frame=f,
                   fit_side=side, fit_centre=[int(cx), int(cy)], fit_score=round(best[0], 4))


# ------------------------------------------------------------------ measurements
def half_stats(rgb, mask):
    """mean L/a*/b* of the mask's top vs bottom and left vs right halves (split at centroid)."""
    Lb = lab(rgb)
    ys, xs = np.nonzero(mask)
    if len(ys) == 0:
        return {}
    cy, cx = ys.mean(), xs.mean()
    yy, xx = np.mgrid[0:mask.shape[0], 0:mask.shape[1]]
    parts = {'top': mask & (yy < cy), 'bot': mask & (yy >= cy),
             'left': mask & (xx < cx), 'right': mask & (xx >= cx)}
    o = {}
    for k, p in parts.items():
        if p.sum() < 5:
            continue
        o[k] = dict(L=float(Lb[..., 0][p].mean()), a=float(Lb[..., 1][p].mean()), b=float(Lb[..., 2][p].mean()), n=int(p.sum()))
    o['dL_TB'] = o['top']['L'] - o['bot']['L'] if 'top' in o and 'bot' in o else float('nan')
    o['db_TB'] = o['top']['b'] - o['bot']['b'] if 'top' in o and 'bot' in o else float('nan')
    o['dL_LR'] = o['left']['L'] - o['right']['L'] if 'left' in o and 'right' in o else float('nan')
    return o


def basic(rgb, mask):
    Lb = lab(rgb)
    H, S, Lh = hsl(rgb)
    m = mask
    if m.sum() == 0:
        return {}
    Ls = Lh[m]
    hue, spread = circ_stats(H[m], S[m])
    return dict(n=int(m.sum()),
                L10=float(np.percentile(Ls, 10)), L50=float(np.percentile(Ls, 50)), L90=float(np.percentile(Ls, 90)),
                Lmean=float(Ls.mean()), S=float(S[m].mean()),
                Lab_L=float(Lb[..., 0][m].mean()), a=float(Lb[..., 1][m].mean()), b=float(Lb[..., 2][m].mean()),
                hue=hue, hspread=spread, hex=hexof(rgb[m].mean(0)))


def bounce(rgb, mask, ring):
    """Does the sprite's shadow side carry the room's hue?"""
    Lb = lab(rgb)
    H, S, Lh = hsl(rgb)
    if mask.sum() < 20 or ring.sum() < 20:
        return {}
    thr = np.percentile(Lh[mask], 25)
    dark = mask & (Lh <= thr)
    return dict(dark_a=float(Lb[..., 1][dark].mean()), dark_b=float(Lb[..., 2][dark].mean()),
                ring_a=float(Lb[..., 1][ring].mean()), ring_b=float(Lb[..., 2][ring].mean()),
                da=float(Lb[..., 1][dark].mean() - Lb[..., 1][ring].mean()),
                db=float(Lb[..., 2][dark].mean() - Lb[..., 2][ring].mean()),
                dark_hex=hexof(rgb[dark].mean(0)), ring_hex=hexof(rgb[ring].mean(0)))


def edges(rgb, mask, ring):
    """sprite outline darkness + ramp width vs the plate's own outlines."""
    H, S, Lh = hsl(rgb)
    er = mask & ~ndimage.binary_erosion(mask, np.ones((3, 3)), 2)      # outer 2px of the sprite
    gy, gx = np.gradient(Lh)
    g = np.hypot(gy, gx)
    band = ndimage.binary_dilation(mask, np.ones((3, 3)), 3) & ~ndimage.binary_erosion(mask, np.ones((3, 3)), 3)
    plate_edge = ring & (g > np.percentile(g[ring], 90)) if ring.sum() > 30 else ring
    o = dict(sprite_edge_L=float(Lh[er].mean()) if er.sum() else float('nan'),
             sprite_body_L=float(Lh[mask].mean()),
             sprite_edge_grad=float(np.percentile(g[band], 90)) if band.sum() else float('nan'),
             plate_edge_grad=float(np.percentile(g[ring], 90)) if ring.sum() else float('nan'),
             plate_outline_L=float(np.percentile(Lh[plate_edge], 5)) if plate_edge.sum() > 5 else float('nan'))
    o['edge_vs_body'] = o['sprite_edge_L'] - o['sprite_body_L']
    o['outline_deficit'] = o['sprite_edge_L'] - o['plate_outline_L']
    # alpha ramp: how many px the L profile takes to cross the boundary, per boundary column
    ramps = []
    ys, xs = np.nonzero(mask)
    if len(xs):
        for x in range(xs.min(), xs.max() + 1, max(1, (xs.max() - xs.min()) // 24 or 1)):
            col = mask[:, x]
            if not col.any():
                continue
            y0 = int(np.nonzero(col)[0].min())
            prof = Lh[max(0, y0 - 5):y0 + 6, x]
            if len(prof) < 8:
                continue
            lo, hi = prof.min(), prof.max()
            if hi - lo < 0.05:
                continue
            inb = (prof > lo + 0.15 * (hi - lo)) & (prof < lo + 0.85 * (hi - lo))
            ramps.append(int(inb.sum()))
    o['alpha_ramp_px'] = float(np.median(ramps)) if ramps else float('nan')
    return o


def ground(rgb, mask, ring):
    H, S, Lh = hsl(rgb)
    ys, xs = np.nonzero(mask)
    if len(ys) == 0:
        return {}
    base = ys.max()
    x0, x1 = xs.min(), xs.max()
    h = rgb.shape[0]
    band = np.zeros_like(mask)
    band[base + 1:min(h, base + 9), x0:x1 + 1] = True
    band &= ~mask
    if band.sum() < 10:
        return dict(under_L=float('nan'))
    rowL = [(y, float(Lh[y, x0:x1 + 1].mean())) for y in range(base + 1, min(h, base + 15))]
    darkest = min(rowL, key=lambda t: t[1]) if rowL else (base, float('nan'))
    return dict(under_L=float(Lh[band].mean()), ring_L=float(Lh[ring].mean()) if ring.sum() else float('nan'),
                drop=float(Lh[ring].mean() - Lh[band].mean()) if ring.sum() else float('nan'),
                lift_px=int(darkest[0] - base), darkest_row_L=darkest[1])


def lane_pitch(rgb, mask):
    """Lane pitch from the pellets in the same crop: median nearest-neighbour distance."""
    H, S, Lh = hsl(rgb)
    cand = (Lh > 0.62) & ~ndimage.binary_dilation(mask, np.ones((3, 3)), 3)
    lb, n = ndimage.label(cand)
    if n == 0:
        return float('nan'), 0
    cs = []
    for i in range(1, n + 1):
        sz = int((lb == i).sum())
        if 3 <= sz <= 90:
            cy, cx = ndimage.center_of_mass(lb == i)
            cs.append((cx, cy))
    if len(cs) < 3:
        return float('nan'), len(cs)
    P = np.array(cs)
    D = np.linalg.norm(P[:, None] - P[None], axis=2) + np.eye(len(P)) * 1e6
    nn = D.min(1)
    nn = nn[nn < 80]
    return (float(np.median(nn)), len(cs)) if len(nn) else (float('nan'), len(cs))


def save_mask(fname, rgb, mask, ring, tag):
    v = (rgb * 255).astype(np.uint8).copy()
    v[mask] = (0.45 * v[mask] + 0.55 * np.array([0, 255, 90])).astype(np.uint8)
    v[ring] = (0.55 * v[ring] + 0.45 * np.array([60, 120, 255])).astype(np.uint8)
    Image.fromarray(np.kron(v, np.ones((3, 3, 1), np.uint8))).save(os.path.join(QC, 'mask-%s.png' % tag))


# ------------------------------------------------------------------ subjects
DIRS = ('L', 'R', 'U', 'D')


def glob_sheets(sub, pref=None):
    d = os.path.join(SHEETS, sub)
    if not os.path.isdir(d):
        return []
    fs = [os.path.join(d, f) for f in sorted(os.listdir(d)) if f.endswith('.png')]
    if pref:
        fs = [f for f in fs if any(('_' + k + '.png') in f for k in pref)] or fs
    return fs


# tag, capture, subject screen xy, candidate sheets, candidate frames, candidate drawn sides
def subject_defs():
    S = []
    S.append(('thief', 'thief-2x', [739, 505], glob_sheets('player'), range(12), range(48, 86, 2)))
    for tag, cap_, xy, sub, fr in (
            ('warden-approach', 'warden-approach-2x', [798, 108], 'hunter', range(12)),
            ('warden-search', 'warden-search-2x', [829, 169], 'hunter-clips/search', [15]),
            ('warden-caught', 'warden-caught-2x', [795, 535], 'hunter-clips/lunge', [8])):
        S.append((tag, cap_, xy, glob_sheets(sub), fr, range(56, 104, 2)))
    for col, cap_, xy in (('cyan', 'ghost-cyan-2x', [883, 536]), ('violet', 'ghost-violet-2x', [554, 306]),
                          ('pink', 'ghost-pink-2x', [1207, 464]), ('white', 'ghost-white-2x', [1313, 649])):
        S.append(('ghost-' + col, cap_, xy, glob_sheets('ghost-' + col), range(12), range(48, 90, 2)))
    S.append(('ghost-taunt-violet', 'ghost-taunt-2x', [550, 306], glob_sheets('ghost-clips/violet/taunt'), [5], range(48, 90, 2)))
    return S


# the rope and its plaque have no character sheet in this shape; they keep the colour cut,
# which their masks show is clean (they are the only steel / gold on a basalt plate).
COLOUR_SUBJECTS = [('rope-dead', 'rope-dead-2x', [365, 195]), ('rope-live', 'rope-live-2x', [365, 195])]


def run_subject(tag, fname, screen, sheets=None, frames=None, sides=None, de=PLATE_DE):
    rgb, rect, m = native(fname)
    sx = (screen[0] - rect[0]); sy = (screen[1] - rect[1])
    if sheets:
        # the drawn box centre sits LIFT squares above the cell, so the search window is
        # placed a little above the reported subject position
        mask, info = fit_silhouette(rgb, sheets, list(frames), list(sides), (sx, sy - 6), win=16)
        info['method'] = 'alpha-template'
    else:
        mask, info = silhouette(rgb, (sx, sy), de=de)
        info['method'] = 'plate-colour-cut'
    if mask is None or mask.sum() < 60:
        return None
    ring = ring_of(FOOTPRINT.get(id(mask), mask))
    save_mask(fname, rgb, mask, ring, tag)
    ys, xs = np.nonzero(mask)
    pitch, npel = lane_pitch(rgb, mask)
    return dict(tag=tag, file=fname, px=int(mask.sum()),
                w=int(xs.max() - xs.min() + 1), h=int(ys.max() - ys.min() + 1),
                sprite=basic(rgb, mask), ring=basic(rgb, ring),
                sHalf=half_stats(rgb, mask), rHalf=half_stats(rgb, ring),
                bounce=bounce(rgb, mask, ring), edge=edges(rgb, mask, ring),
                ground=ground(rgb, mask, ring), pitch=pitch, pellets=npel, **info)


def plate_refs():
    out = {}
    for f, k in (('ref-lane-2x', 'lane'), ('ref-ruin-2x', 'ruin'), ('ref-lava-2x', 'lava')):
        rgb, _, _ = native(f)
        allm = np.ones(rgb.shape[:2], bool)
        H, S, Lh = hsl(rgb)
        gy, gx = np.gradient(Lh)
        g = np.hypot(gy, gx)
        st = basic(rgb, allm)
        st['outline_L'] = float(np.percentile(Lh[g > np.percentile(g, 90)], 5))
        st['edge_grad_p90'] = float(np.percentile(g, 90))
        st['pitch'] = lane_pitch(rgb, np.zeros(rgb.shape[:2], bool))[0]
        # vertical light: is the plate warmer low in the frame? (lava is under the floor)
        h = rgb.shape[0]
        Lb = lab(rgb)
        st['b_top'] = float(Lb[:h // 2, :, 2].mean()); st['b_bot'] = float(Lb[h // 2:, :, 2].mean())
        st['L_top'] = float(Lb[:h // 2, :, 0].mean()); st['L_bot'] = float(Lb[h // 2:, :, 0].mean())
        out[k] = st
    return out



# ------------------------------------------------------------------ 7 · the plaque
def plaque_and_board():
    """The CASHOUT plaque's yellow against every other hue on the board.

    js/xlplay.js sets SIGN_TEXT_FILL as a literal, so the word is not sampled from the art at
    all. This measures what that literal does on the real board: the word's own hue/S, the plate
    it sits on, and how much of the whole board shares its hue family.

    S37d - THE HUE WINDOW MOVED, 30..60 -> 15..35. It was cut for '#ffd166', a UI gold at hue 44,
    and the S37 pass took that colour off the rope and off the plaque: SIGN_TEXT_FILL is now
    '#ff9a52' (hue 22) and ROPE_LIVE_FILL '#ff7a33' (hue 19), both measured off the plate's own
    lava rather than picked. Left at 30..60 this probe counts ZERO word pixels and reports a
    plaque that is not there - a measurement that silently stops measuring, which is the failure
    mode this file exists to catch. The window now brackets the ember family the game actually
    uses; the lava's own seam cores sit at hue 19-20, so the probe deliberately overlaps them and
    the board-share number below is read WITH that in mind."""
    out = {}
    rgb = np.asarray(Image.open(os.path.join(CAP, 'rope-context-live-1x.png')).convert('RGB'), float) / 255
    H, S, Lh = hsl(rgb)
    word = (H > 15) & (H < 35) & (S > 0.75) & (Lh > 0.55)     # S37d: the ember family (#ff9a52 h22 / #ff7a33 h19), lit
    lb, n = ndimage.label(word)
    keep = np.zeros_like(word)
    for i in range(1, n + 1):
        c = lb == i
        if c.sum() >= 4:
            keep |= c
    out['word_px'] = int(keep.sum())
    if keep.sum():
        hu, sp = circ_stats(H[keep], S[keep])
        out['word'] = dict(hue=hu, hspread=sp, S=float(S[keep].mean()), L=float(Lh[keep].mean()),
                           hex=hexof(rgb[keep].mean(0)))
    # the plaque plate = the bright warm slab immediately around the word
    around = ndimage.binary_dilation(keep, np.ones((3, 3)), 5) & ~keep & (Lh > 0.30)
    if around.sum():
        hu, sp = circ_stats(H[around], S[around])
        out['plaque_plate'] = dict(hue=hu, S=float(S[around].mean()), L=float(Lh[around].mean()), hex=hexof(rgb[around].mean(0)))
    # the whole board: how rare is that hue?
    b = np.asarray(Image.open(os.path.join(CAP, 'board-full.png')).convert('RGB'), float) / 255
    b = b[55:800, 130:1470]
    Hb, Sb, Lb_ = hsl(b)
    sat = Sb > 0.35
    out['board_px'] = int(sat.sum())
    for lo, hi, name in ((30, 60, 'plaque-yellow 30-60deg'), (0, 30, 'lava-orange 0-30deg'),
                         (330, 360, 'basalt-red 330-360deg'), (60, 330, 'everything else')):
        m = ((Hb >= lo) & (Hb < hi)) if lo < hi else ((Hb >= lo) | (Hb < hi % 360))
        out['board_' + name] = float((m & sat).sum() / max(1, sat.sum()))
    # and the same hue band, but only where it is as PURE as the word (S>0.75, L>0.55)
    pure = (Hb > 15) & (Hb < 35) & (Sb > 0.75) & (Lb_ > 0.55) & sat   # S37d: same window as the word above
    out['board_pure_yellow_frac'] = float(pure.sum() / max(1, sat.sum()))
    out['board_pure_yellow_px'] = int(pure.sum())
    return out


def pooled_plate_light(rows):
    """The ring numbers per subject are noisy (a lava patch above or below one sprite swings
    them), so the plate's actual vertical light law is the POOLED ring average plus the three
    bare-plate reference windows."""
    dl = [r['rHalf'].get('dL_TB') for r in rows if r['rHalf'].get('dL_TB') == r['rHalf'].get('dL_TB')]
    db = [r['rHalf'].get('db_TB') for r in rows if r['rHalf'].get('db_TB') == r['rHalf'].get('db_TB')]
    sl = [r['sHalf'].get('dL_TB') for r in rows if r['sHalf'].get('dL_TB') == r['sHalf'].get('dL_TB')]
    sb = [r['sHalf'].get('db_TB') for r in rows if r['sHalf'].get('db_TB') == r['sHalf'].get('db_TB')]
    return dict(ring_dL=float(np.mean(dl)), ring_db=float(np.mean(db)),
                sprite_dL=float(np.mean(sl)), sprite_db=float(np.mean(sb)), n=len(dl))


def lava_mask(rgb):
    H, S, Lh = hsl(rgb)
    return ndimage.binary_opening((Lh > 0.45) & (S > 0.60), np.ones((3, 3)))


def bounce_law(rgb, domain=None, near=5, far=14):
    """THE decisive test. The map is lit BY the lava, so the map's own stone gets warmer and
    brighter the closer it sits to a lava field. Measure that law on the bare plate, then run
    the identical test inside each sprite: its own pixels near the lava vs its own pixels far
    from it, in the same crop, under the same camera."""
    lv = lava_mask(rgb)
    if lv.sum() < 50:
        return None
    Lb = lab(rgb)
    d = ndimage.distance_transform_edt(~lv)
    dom = domain if domain is not None else (~lv & (d > 0))
    n, f = dom & (d > 0) & (d <= near), dom & (d >= far)
    if n.sum() < 30 or f.sum() < 30:
        return None
    return dict(dL=float(Lb[..., 0][n].mean() - Lb[..., 0][f].mean()),
                da=float(Lb[..., 1][n].mean() - Lb[..., 1][f].mean()),
                db=float(Lb[..., 2][n].mean() - Lb[..., 2][f].mean()),
                nn=int(n.sum()), nf=int(f.sum()))


def report_bounce(rows):
    print('\n=== 1c · THE LAVA-BOUNCE LAW — the number that decides Tim\'s complaint ===')
    print('  (stone/sprite pixels NEAR a lava field minus the same surface FAR from it)')
    print(f'  {"surface":22} {"dL":>7} {"da*":>7} {"db*":>7} {"n near":>7} {"n far":>7}')
    pl = []
    for f in ('ref-lane-2x', 'ref-ruin-2x', 'ref-lava-2x', 'detail-plate-lane-4x', 'detail-plate-lava-4x'):
        r = bounce_law(native(f)[0])
        if r:
            pl.append(r)
            print(f'  PLATE {f:16} {r["dL"]:+7.2f} {r["da"]:+7.2f} {r["db"]:+7.2f} {r["nn"]:>7} {r["nf"]:>7}')
    ca = []
    for row in rows:
        mp = os.path.join(QC, 'mask-%s.png' % row['tag'])
        if not os.path.exists(mp):
            continue
        mv = np.asarray(Image.open(mp).convert('RGB'), float)[::3, ::3] / 255
        sub = (mv[..., 1] > mv[..., 0] + 0.12) & (mv[..., 1] > mv[..., 2] + 0.12)
        rgb = native(row['file'])[0]
        if sub.shape != rgb.shape[:2]:
            continue
        r = bounce_law(rgb, domain=sub, near=8, far=16)
        if r:
            ca.append(r)
            print(f'  CAST  {row["tag"]:16} {r["dL"]:+7.2f} {r["da"]:+7.2f} {r["db"]:+7.2f} {r["nn"]:>7} {r["nf"]:>7}')
    if pl and ca:
        print(f'  {"PLATE MEAN":22} {np.mean([r["dL"] for r in pl]):+7.2f} {np.mean([r["da"] for r in pl]):+7.2f} {np.mean([r["db"] for r in pl]):+7.2f}')
        print(f'  {"CAST MEAN":22} {np.mean([r["dL"] for r in ca]):+7.2f} {np.mean([r["da"] for r in ca]):+7.2f} {np.mean([r["db"] for r in ca]):+7.2f}')
        print('  NB the cast\'s dL is inflated by alpha-edge pixels compositing over the lava behind')
        print('     them, so its +db* is an UPPER bound on the bounce it actually carries.')
    return dict(plate=pl, cast=ca)


def fmt(v, n=2):
    try:
        if v is None or (isinstance(v, float) and math.isnan(v)):
            return '—'
        return f'{v:.{n}f}'
    except Exception:
        return str(v)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--only')
    a = ap.parse_args()

    refs = plate_refs()
    print('\n=== PLATE REFERENCE (bare, no cast, same magnification) ===')
    print(f'{"region":6} {"Lp50":>6} {"Lmean":>6} {"S":>5} {"hue":>6} {"a*":>6} {"b*":>6} {"outlineL":>8} {"grad90":>7} {"b_top":>6} {"b_bot":>6} {"L_top":>6} {"L_bot":>6}')
    for k, s in refs.items():
        print(f'{k:6} {fmt(s["L50"]):>6} {fmt(s["Lmean"]):>6} {fmt(s["S"]):>5} {fmt(s["hue"],1):>6} {fmt(s["a"],1):>6} {fmt(s["b"],1):>6} {fmt(s["outline_L"],3):>8} {fmt(s["edge_grad_p90"],3):>7} {fmt(s["b_top"],1):>6} {fmt(s["b_bot"],1):>6} {fmt(s["L_top"],1):>6} {fmt(s["L_bot"],1):>6}')

    rows = []
    jobs = [(t, f, xy, sh, fr, sd) for (t, f, xy, sh, fr, sd) in subject_defs()]
    jobs += [(t, f, xy, None, None, None) for (t, f, xy) in COLOUR_SUBJECTS]
    for tag, fname, screen, sh, fr, sd in jobs:
        if a.only and a.only not in tag:
            continue
        r = run_subject(tag, fname, screen, sh, fr, sd)
        if r is None:
            print('!! no silhouette for', tag)
            continue
        rows.append(r)

    def table(title, header, line):
        print('\n=== ' + title + ' ===')
        print(header)
        for r in rows:
            print(line(r))

    table('1 · LIGHT DIRECTION  (Lab; sprite halves vs its own ring)',
          f'{"subject":16} {"spr dL(T-B)":>11} {"ring dL(T-B)":>12} {"spr db(T-B)":>11} {"ring db(T-B)":>12} {"spr dL(L-R)":>11} {"ring dL(L-R)":>12}',
          lambda r: f'{r["tag"]:16} {fmt(r["sHalf"].get("dL_TB")):>11} {fmt(r["rHalf"].get("dL_TB")):>12} {fmt(r["sHalf"].get("db_TB")):>11} {fmt(r["rHalf"].get("db_TB")):>12} {fmt(r["sHalf"].get("dL_LR")):>11} {fmt(r["rHalf"].get("dL_LR")):>12}')

    table('2 · COLOUR CONTAMINATION  (sprite darkest quartile vs its ring)',
          f'{"subject":16} {"dark a*":>8} {"dark b*":>8} {"ring a*":>8} {"ring b*":>8} {"da*":>7} {"db*":>7} {"darkhex":>9} {"ringhex":>9}',
          lambda r: f'{r["tag"]:16} {fmt(r["bounce"].get("dark_a"),1):>8} {fmt(r["bounce"].get("dark_b"),1):>8} {fmt(r["bounce"].get("ring_a"),1):>8} {fmt(r["bounce"].get("ring_b"),1):>8} {fmt(r["bounce"].get("da"),1):>7} {fmt(r["bounce"].get("db"),1):>7} {r["bounce"].get("dark_hex","—"):>9} {r["bounce"].get("ring_hex","—"):>9}')

    table('3 · EDGE  (sprite outline vs the plate\'s own outlines)',
          f'{"subject":16} {"edgeL":>6} {"bodyL":>6} {"plateOutlnL":>11} {"deficit":>8} {"rampPx":>7} {"sprGrad":>8} {"plateGrad":>9}',
          lambda r: f'{r["tag"]:16} {fmt(r["edge"].get("sprite_edge_L"),3):>6} {fmt(r["edge"].get("sprite_body_L"),3):>6} {fmt(r["edge"].get("plate_outline_L"),3):>11} {fmt(r["edge"].get("outline_deficit"),3):>8} {fmt(r["edge"].get("alpha_ramp_px"),1):>7} {fmt(r["edge"].get("sprite_edge_grad"),3):>8} {fmt(r["edge"].get("plate_edge_grad"),3):>9}')

    table('4 · VALUE + SATURATION  (sprite vs its ring)',
          f'{"subject":16} {"L p10":>6} {"L p50":>6} {"L p90":>6} {"S":>5} | {"ring p50":>8} {"ring S":>7} | {"dL50":>6} {"dS":>6} {"hue":>6}',
          lambda r: f'{r["tag"]:16} {fmt(r["sprite"]["L10"]):>6} {fmt(r["sprite"]["L50"]):>6} {fmt(r["sprite"]["L90"]):>6} {fmt(r["sprite"]["S"]):>5} | {fmt(r["ring"]["L50"]):>8} {fmt(r["ring"]["S"]):>7} | {fmt(r["sprite"]["L50"]-r["ring"]["L50"]):>6} {fmt(r["sprite"]["S"]-r["ring"]["S"]):>6} {fmt(r["sprite"]["hue"],1):>6}')

    table('5 · GROUNDING  (8-px band under the base vs the ring)',
          f'{"subject":16} {"underL":>7} {"ringL":>7} {"drop":>7} {"lift px":>8}',
          lambda r: f'{r["tag"]:16} {fmt(r["ground"].get("under_L"),3):>7} {fmt(r["ground"].get("ring_L"),3):>7} {fmt(r["ground"].get("drop"),3):>7} {str(r["ground"].get("lift_px","—")):>8}')

    table('6 · SCALE  (drawn size vs the local lane pitch from pellet spacing)',
          f'{"subject":16} {"w px":>5} {"h px":>5} {"pitch":>6} {"pellets":>8} {"w/lane":>7} {"h/lane":>7}',
          lambda r: f'{r["tag"]:16} {r["w"]:>5} {r["h"]:>5} {fmt(r["pitch"],1):>6} {r["pellets"]:>8} {fmt(r["w"]/r["pitch"] if r["pitch"]==r["pitch"] else float("nan")):>7} {fmt(r["h"]/r["pitch"] if r["pitch"]==r["pitch"] else float("nan")):>7}')

    bl = report_bounce(rows)
    pl = pooled_plate_light(rows)
    print('\n=== 1b · POOLED PLATE LIGHT LAW (all %d rings averaged; local lava cancels) ===' % pl['n'])
    print('  ring   dL(top-bottom) %+.2f   db*(top-bottom) %+.2f   -> the plate is %s low' % (
        pl['ring_dL'], pl['ring_db'], 'BRIGHTER + WARMER' if pl['ring_dL'] < 0 and pl['ring_db'] < 0 else 'mixed'))
    print('  cast   dL(top-bottom) %+.2f   db*(top-bottom) %+.2f' % (pl['sprite_dL'], pl['sprite_db']))

    pq = plaque_and_board()
    print('\n=== 7 · THE CASHOUT PLAQUE vs THE WHOLE BOARD ===')
    if 'word' in pq:
        w = pq['word']
        print('  word   hue %.1f deg  spread %.1f  S %.2f  L %.2f  %s   (%d px)' % (w['hue'], w['hspread'], w['S'], w['L'], w['hex'], pq['word_px']))
    if 'plaque_plate' in pq:
        q = pq['plaque_plate']
        print('  plate  hue %.1f deg  S %.2f  L %.2f  %s' % (q['hue'], q['S'], q['L'], q['hex']))
    print('  board saturated pixels by hue family:')
    for k, v in pq.items():
        if k.startswith('board_') and isinstance(v, float):
            print('    %-28s %6.2f%%' % (k[6:], v * 100))
    print('  board pixels as PURE as the word (30-60deg, S>0.75, L>0.55): %d px = %.3f%% of saturated board' % (
        pq['board_pure_yellow_px'], pq['board_pure_yellow_frac'] * 100))
    json.dump(dict(plaque=pq, pooled=pl), open(os.path.join(QC, 'plaque-and-light.json'), 'w'), indent=1, default=float)

    json.dump([{k: v for k, v in r.items()} for r in rows],
              open(os.path.join(QC, 'cohesion-qc.json'), 'w'), indent=1, default=float)
    json.dump(refs, open(os.path.join(QC, 'plate-refs.json'), 'w'), indent=1, default=float)
    print('\nmasks + json -> ' + QC)


if __name__ == '__main__':
    main()
