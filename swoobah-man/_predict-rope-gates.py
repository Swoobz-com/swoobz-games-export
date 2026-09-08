"""_predict-rope-gates.py -- PREDICT 1b / 7a / 7b (and the `deadrope` control) OFF THE SHEET INKS,
with the gate's own geometry, BEFORE any Chrome runs.

    python _predict-rope-gates.py assets/rope                 # the candidate
    python _predict-rope-gates.py output/rope-s38/s37-ref     # the shipped S37 set, as calibration

Chrome is a scarce resource on this project (one at a time, the play gate is 8 minutes) and the
rope's assertions are the ones that have flip-flopped for four sessions. Every number below is
computable from the four PNGs plus the constants in js/xlplay.js, so it is computed here first and
the browser only ever confirms it. The S37 set is the calibration: this file has to reproduce the
numbers _qa-xl-play.mjs actually printed on it (1b 2.95:1 . 7a 107.3 . 7b x2.62 . control 7a 82.9)
before any prediction it makes about a NEW set is worth anything.

WHAT IT REBUILDS, in the engine's own order (js/xlplay.js drawRope):
    lane  ->  contact shadow (rgba(0,0,0,0.42), rx 0.62 ry 0.145 at drop 0.47)
          ->  [live only] the halo, a radial gradient of ROPE_LIVE_FILL at 0.42 out to 0.77 cells
          ->  the sheet, scaled so its ink is ROPE_ART_COIL_CELLS wide, anchored on the cell centre
    dead sheet = the file (ROPE_DEAD_LIGHT_ALPHA is 0 since S37)
    live sheet = the file with ROPE_LIVE_FILL painted source-atop at ROPE_LIVE_IGNITE_ALPHA
                 -> RGB = (1-a) * sheet + a * fill, a = ROPE_LIVE_IGNITE_ALPHA, alpha untouched
NOT modelled: drawLavaBounce (a per-cell warm pass that only fires within 5 px of lava, and the
gate's rope cell is not chosen for it) and the appendix glow. Both LIFT the live state, so a
prediction without them is the pessimistic one on 7a/7b and the optimistic one on the control.

THE SAMPLES ARE THE GATE'S, in cells, around the appendix CELL CENTRE (r = ROPE_RADIUS_CELLS 0.55):
    core       0      .. 0.30 r  =  0     .. 0.165 cells
    ink ring   0.62 r .. 0.82 r  =  0.341 .. 0.451 cells     <- 1b, 7a and 7b all read THIS
    footprint          1.00 r    =          0.55  cells      <- 1b coverage
    7a coverage        1.20 r    =          0.66  cells
"""
import json, os, sys
import numpy as np
from PIL import Image

# ── the engine's constants (js/xlplay.js) ────────────────────────────────────────────────────
LANE = (58, 25, 54)                      # the graded lane the gate's A-frame samples
ROPE_RADIUS_CELLS = 0.55
ROPE_ART_COIL_CELLS = 1.35
ROPE_LIVE_FILL = (0xff, 0x7a, 0x33)
ROPE_LIVE_FILL_CONTROL = (0x5a, 0x60, 0x70)      # _qa-xl-play.mjs control `deadrope`
ROPE_LIVE_IGNITE_ALPHA = 0.36
ROPE_LIVE_HALO_A = 0.42
ROPE_LIVE_HALO_FRAC = 1.40
SHADOW_A, SHADOW_RX, SHADOW_RY, SHADOW_DROP = 0.42, 0.62, 0.145, 0.47
PPC = 220.0                              # simulation resolution, px per cell (scale-free result)


def _srgb_lum(c):
    v = np.asarray(c, float) / 255.0
    v = np.where(v <= 0.03928, v / 12.92, ((v + 0.055) / 1.055) ** 2.4)
    return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]


def contrast(a, b):
    la, lb = _srgb_lum(a), _srgb_lum(b)
    return (max(la, lb) + 0.05) / (min(la, lb) + 0.05)


def dist(a, b):
    return float(np.sqrt(((np.asarray(a, float) - np.asarray(b, float)) ** 2).sum()))


def _premul_resize(rgba, size):
    f = rgba.astype(np.float32); al = f[..., 3:4] / 255
    pre = Image.fromarray(np.dstack([f[..., :3] * al, f[..., 3:4]]).clip(0, 255).astype(np.uint8),
                          'RGBA').resize(size, Image.LANCZOS)
    p = np.asarray(pre).astype(np.float32); a2 = p[..., 3:4] / 255
    un = np.where(a2 > 0, p[..., :3] / np.maximum(a2, 1e-6), 0)
    return np.dstack([un.clip(0, 255), p[..., 3:4]]).astype(np.uint8)


def _tile(sheet, man, k):
    BOX, COLS = man['box'], man['cols']
    r, c = divmod(k, COLS)
    return sheet[r * BOX:(r + 1) * BOX, c * BOX:(c + 1) * BOX]


def compose(tile, man, live, fill, coil_cells=None):
    """One painted patch, 2.4 cells square, with the cell centre at its middle."""
    N = int(2.4 * PPC)
    cx = cy = N / 2.0
    yy, xx = np.mgrid[0:N, 0:N].astype(np.float32)
    yy = (yy + 0.5 - cy) / PPC; xx = (xx + 0.5 - cx) / PPC          # cells from the cell centre
    img = np.tile(np.array(LANE, np.float32), (N, N, 1))
    # -- the contact shadow, in both states
    e = ((xx / SHADOW_RX) ** 2 + ((yy - SHADOW_DROP) / SHADOW_RY) ** 2) <= 1.0
    img[e] = img[e] * (1 - SHADOW_A)
    # -- the halo, live only: flat to 0.70 of its radius then out to nothing
    if live:
        R = ROPE_RADIUS_CELLS * ROPE_LIVE_HALO_FRAC
        d = np.sqrt(xx ** 2 + yy ** 2) / R
        a = np.where(d <= 0.70, ROPE_LIVE_HALO_A,
                     np.where(d <= 1.0, ROPE_LIVE_HALO_A * (1 - (d - 0.70) / 0.30), 0.0))[..., None]
        img = img * (1 - a) + np.array(fill, np.float32) * a
    # -- the sheet, scaled so its ink spans ROPE_ART_COIL_CELLS and anchored on the cell centre
    w = int(round((ROPE_ART_COIL_CELLS if coil_cells is None else coil_cells) * PPC / man['coil_width_tile_frac']))
    t = _premul_resize(tile, (w, w)).astype(np.float32)
    if live:
        t[..., :3] = (1 - ROPE_LIVE_IGNITE_ALPHA) * t[..., :3] + ROPE_LIVE_IGNITE_ALPHA * np.array(fill, np.float32)
    ox = int(round(cx - man['anchor_tile_frac'][0] * w))
    oy = int(round(cy - man['anchor_tile_frac'][1] * w))
    x0, y0 = max(0, ox), max(0, oy)
    x1, y1 = min(N, ox + w), min(N, oy + w)
    sub = t[y0 - oy:y1 - oy, x0 - ox:x1 - ox]
    a = sub[..., 3:4] / 255.0
    img[y0:y1, x0:x1] = img[y0:y1, x0:x1] * (1 - a) + sub[..., :3] * a
    return img, np.sqrt(xx ** 2 + yy ** 2)


def mean_ring(img, rr, r0, r1):
    m = (rr >= r0) & (rr <= r1)
    return img[m].mean(0)


def coverage(a, b, rr, r, thresh=20):
    m = rr <= r
    d = np.sqrt(((a[m] - b[m]) ** 2).sum(1))
    return float((d > thresh).mean())


def ink_mask(tile, man, N, thresh=128, coil_cells=None):
    """The gate's S38 ink mask: the served sheet's alpha, placed by the engine's own transform and
    anchored on the cell centre. Nothing about colour enters it, so a colour assertion measured
    through it is still falsifiable."""
    cc = ROPE_ART_COIL_CELLS if coil_cells is None else coil_cells
    w = int(round(cc * PPC / man['coil_width_tile_frac']))
    t = _premul_resize(tile, (w, w))
    cx = cy = N / 2.0
    al = np.zeros((N, N), np.uint8)
    ox = int(round(cx - man['anchor_tile_frac'][0] * w))
    oy = int(round(cy - man['anchor_tile_frac'][1] * w))
    x0, y0 = max(0, ox), max(0, oy)
    x1, y1 = min(N, ox + w), min(N, oy + w)
    al[y0:y1, x0:x1] = t[y0 - oy:y1 - oy, x0 - ox:x1 - ox, 3]
    return al >= thresh


def masked_mean(img, m):
    return img[m].mean(0) if m.any() else np.zeros(3)


def run38(where, frame=1, coil_cells=None, flat=False):
    """The RESTATED assertions -- 1b / 7a / 7b on the rope's OWN INK, plus the new 7c coverage."""
    man = json.load(open(os.path.join(where, 'manifest.json')))
    hang = np.asarray(Image.open(os.path.join(where, 'hang.png')).convert('RGBA'))
    hangL = np.asarray(Image.open(os.path.join(where, 'hang-live.png')).convert('RGBA'))
    td, tl = _tile(hang, man, frame), _tile(hangL, man, frame)
    if flat:                     # `flatrope`: the dead sheet painted flat lane, alpha untouched
        td = td.copy(); td[..., :3] = np.array(LANE, np.uint8)
    cc = ROPE_ART_COIL_CELLS if coil_cells is None else coil_cells
    bare, rr = compose(td * np.array([1, 1, 1, 0], np.uint8), man, False, ROPE_LIVE_FILL, cc)
    dead, _ = compose(td, man, False, ROPE_LIVE_FILL, cc)
    N = rr.shape[0]
    disc = rr <= ROPE_RADIUS_CELLS
    m = ink_mask(td, man, N, coil_cells=cc) & disc
    inkD = masked_mean(dead, m); bgD = masked_mean(bare, m)
    out = {'7c': float(m.sum()) / float(disc.sum()), 'ink_px': int(m.sum()),
           '1b': contrast(inkD, bgD), 'inkD': inkD, 'bgD': bgD}
    for name, fill in (('normal', ROPE_LIVE_FILL), ('deadrope', ROPE_LIVE_FILL_CONTROL)):
        live, _ = compose(tl, man, True, fill, cc)
        inkL = masked_mean(live, m)
        out[name] = {'7a': dist(inkD, inkL),
                     '7b': _srgb_lum(inkL) / max(_srgb_lum(inkD), 1e-6), 'inkL': inkL}
    return out


def run(where, frame=1, label=''):
    man = json.load(open(os.path.join(where, 'manifest.json')))
    hang = np.asarray(Image.open(os.path.join(where, 'hang.png')).convert('RGBA'))
    hangL = np.asarray(Image.open(os.path.join(where, 'hang-live.png')).convert('RGBA'))
    td, tl = _tile(hang, man, frame), _tile(hangL, man, frame)
    bare, rr = compose(td * np.array([1, 1, 1, 0], np.uint8), man, False, ROPE_LIVE_FILL)  # no rope
    dead, _ = compose(td, man, False, ROPE_LIVE_FILL)
    out = {}
    for name, fill in (('normal', ROPE_LIVE_FILL), ('deadrope', ROPE_LIVE_FILL_CONTROL)):
        live, _ = compose(tl, man, True, fill)
        r = ROPE_RADIUS_CELLS
        inkD = mean_ring(dead, rr, 0.62 * r, 0.82 * r)
        inkL = mean_ring(live, rr, 0.62 * r, 0.82 * r)
        bg = mean_ring(bare, rr, 0.62 * r, 0.82 * r)
        out[name] = {
            '1b_contrast': contrast(inkD, bg),
            '1b_cov': coverage(bare, dead, rr, r),
            '7a_dist': dist(inkD, inkL),
            '7a_cov': coverage(dead, live, rr, 1.2 * r),
            '7b_ratio': _srgb_lum(inkL) / max(_srgb_lum(inkD), 1e-6),
            'inkD': inkD, 'inkL': inkL, 'bg': bg,
            'lumD': _srgb_lum(inkD), 'lumL': _srgb_lum(inkL),
            'ring_ink_frac': float(((_tile_alpha_ring(td, man, rr.shape[0])) > 0.5).mean()),
        }
    print('  %s  (hang frame %d)' % (label or where, frame))
    n, c = out['normal'], out['deadrope']
    print('    dead ink %s   bare lane %s' % (np.round(n['inkD'], 1), np.round(n['bg'], 1)))
    print('    live ink %s   control    %s' % (np.round(n['inkL'], 1), np.round(c['inkL'], 1)))
    print('    1b  contrast %.2f:1  (floor 2.00)   footprint changed %.1f %% (floor 60)'
          % (n['1b_contrast'], 100 * n['1b_cov']))
    print('    7a  dist %.1f  (floor 100)   coverage %.1f %% (floor 60)   |  control %.1f  (must be < 100)'
          % (n['7a_dist'], 100 * n['7a_cov'], c['7a_dist']))
    print('    7b  x%.2f  (floor 2.20)   lum %.4f -> %.4f            |  control x%.2f  (must be < 2.20)'
          % (n['7b_ratio'], n['lumD'], n['lumL'], c['7b_ratio']))
    return out


def _tile_alpha_ring(tile, man, n):
    """what fraction of the gate's ring the sheet's own ink actually covers -- the single number
    that decides all three assertions, because meanRing averages the ink WITH the lane it leaves
    showing."""
    w = int(round(ROPE_ART_COIL_CELLS * PPC / man['coil_width_tile_frac']))
    t = _premul_resize(tile, (w, w))
    N = n; cx = cy = N / 2.0
    yy, xx = np.mgrid[0:N, 0:N].astype(np.float32)
    yy = (yy + 0.5 - cy) / PPC; xx = (xx + 0.5 - cx) / PPC
    rr = np.sqrt(xx ** 2 + yy ** 2)
    al = np.zeros((N, N), np.float32)
    ox = int(round(cx - man['anchor_tile_frac'][0] * w)); oy = int(round(cy - man['anchor_tile_frac'][1] * w))
    x0, y0 = max(0, ox), max(0, oy); x1, y1 = min(N, ox + w), min(N, oy + w)
    al[y0:y1, x0:x1] = t[y0 - oy:y1 - oy, x0 - ox:x1 - ox, 3] / 255.0
    m = (rr >= 0.341) & (rr <= 0.451)
    return al[m]


if __name__ == '__main__':
    tgt = sys.argv[1] if len(sys.argv) > 1 else 'assets/rope'
    fr = int(sys.argv[2]) if len(sys.argv) > 2 else 1
    o = run(tgt, fr)
    print('    ring ink coverage %.1f %%  (the mean is that much rope and the rest bare lane)'
          % (100 * o['normal']['ring_ink_frac']))
