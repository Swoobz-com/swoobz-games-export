"""drawn.py -- measure the cast ON THE DRAWN SPRITE, not on the sheet.

    python output/s37/drawn.py <probe-tag>        # reads output/fal/s37<tag>_<who><DIR>
    python output/s37/drawn.py --assets           # reads the shipped assets/ sheets

Both re-reviews are about what the BOARD shows, and the board shows the sheet scaled down over a lit
plate. A 256-box tile measured at 256 px says nothing about two ghosts merging at 12 px: the downscale
averages the specular, the rim and the eyes into the body, and that average is the colour the player
actually sees. So every number here is taken on the composite:

    tile -> premultiplied LANCZOS to the engine's own drawn box (2 * R_CELLS * cell)
         -> composited over the GRADED lane colour
         -> measured where the sprite's alpha is > 0.5

at TWO cell sizes: the phone (412 px / 57 columns = 7.23 px a cell, body ~12 px) and the desktop
(1568 / 57 = 27.51 px a cell, body ~40 px).

  dE00 matrix   the six ghost pairs at both sizes, band >= 20
  sclera %      per FACING, of the drawn body area, band >= 6 %
  visor %       the warden's RED band (hue within 25 deg of 0, S >= 0.45), band >= 3 % in D/L/R
  L / S         the value hierarchy: the thief strictly above every ghost on both
"""
import os, sys, json, glob
import numpy as np
from PIL import Image
from skimage import color as skcolor

SM = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.chdir(SM)
import importlib.util
_s = importlib.util.spec_from_file_location('artqc', os.path.join(SM, 'tools', 'art-qc.py'))
AQ = importlib.util.module_from_spec(_s); _s.loader.exec_module(AQ)

ASSETS = '--assets' in sys.argv
TAG = None if ASSETS else (sys.argv[1] if len(sys.argv) > 1 else 'p')
CELL_PHONE, CELL_DESK = 412 / 57.0, 1568 / 57.0
R = {'ghost': 1.8889, 'thief': 1.6479, 'warden': 1.9806}
BBOX = {'ghost': (13, 0, 499, 486), 'thief': (95, 0, 417, 432), 'warden': (34, 62, 478, 506)}
BOXSZ = {'ghost': 256, 'thief': 128, 'warden': 128}
FIT = {'ghost': 221, 'thief': 111, 'warden': 111}
LANE = np.array(AQ.hexrgb01('#602b41'))
COLS = ('cyan', 'violet', 'pink', 'white')


def premul_resize(rgba, size):
    f = rgba.astype(np.float32); al = f[..., 3:4] / 255
    pre = Image.fromarray(np.dstack([f[..., :3] * al, f[..., 3:4]]).clip(0, 255).astype(np.uint8), 'RGBA').resize(size, Image.LANCZOS)
    p = np.asarray(pre).astype(np.float32); a2 = p[..., 3:4] / 255
    un = np.where(a2 > 0, p[..., :3] / np.maximum(a2, 1e-6), 0)
    return np.dstack([un.clip(0, 255), p[..., 3:4]]).astype(np.uint8)


def tile_probe(who, fam, d):
    ps = sorted(glob.glob('output/fal/s37%s_%s%s/f000-k.png' % (TAG, who, d)))
    if not ps: return None
    a = np.asarray(Image.open(ps[0]).convert('RGBA'))
    X0, Y0, X1, Y1 = BBOX[fam]
    side = max(X1 - X0, Y1 - Y0); s = FIT[fam] / side
    tw, th = round((X1 - X0) * s), round((Y1 - Y0) * s)
    t = premul_resize(a[Y0:Y1, X0:X1], (tw, th))
    box = BOXSZ[fam]
    im = np.zeros((box, box, 4), np.uint8)
    ox, oy = (box - tw) // 2, (box - th) // 2
    im[oy:oy + th, ox:ox + tw] = t
    return im


def tile_asset(who, fam, d):
    path = {'ghost': 'assets/ghost-' + who, 'thief': 'assets/player', 'warden': 'assets/hunter'}[fam]
    box = json.load(open(os.path.join(path, 'manifest.json')))['box']
    im = Image.open(os.path.join(path, 'walk_%s.png' % d)).convert('RGBA')
    return np.asarray(im.crop((0, 0, box, box)))


def get(who, fam, d):
    if ASSETS:
        return tile_asset(who.replace('ghost_', ''), fam, d)
    return tile_probe(who, fam, d)


def drawn(tile, fam, cell):
    box_px = max(4, int(round(2 * R[fam] * cell)))
    t = premul_resize(tile, (box_px, box_px)).astype(np.float32) / 255
    rgb, a = t[..., :3], t[..., 3:4]
    return rgb * a + LANE[None, None, :] * (1 - a), a[..., 0] > 0.5


def stats(out, m):
    if m.sum() < 4: return None
    mean = out[m].mean(0)
    H, S, L = AQ.hsl(out)
    return dict(mean=mean, hex=AQ.hexof(mean), L=float(L[m].mean()), S=float(S[m].mean()),
                H=float(AQ.circ_stats(H[m], S[m])[0]), n=int(m.sum()))


def de(a, b):
    return float(skcolor.deltaE_ciede2000(skcolor.rgb2lab(a.reshape(1, 1, 3)),
                                          skcolor.rgb2lab(b.reshape(1, 1, 3)))[0, 0])


def near(rgb, hexc, tol):
    lab = skcolor.rgb2lab(rgb)
    ref = skcolor.rgb2lab(np.array(AQ.hexrgb01(hexc)).reshape(1, 1, 3))
    return skcolor.deltaE_ciede2000(lab, np.broadcast_to(ref, lab.shape)) < tol


def ghost_key(c):
    return c


if __name__ == '__main__':
    worst_by_size = {}
    for cell, label in ((CELL_PHONE, 'PHONE 412x915 - cell 7.23 px, body ~12 px'),
                        (CELL_DESK, 'DESKTOP 1568 wide - cell 27.51 px, body ~40 px')):
        print('')
        print('=== %s ===' % label)
        means = {}
        print('%-8s %8s %6s %6s %6s %8s' % ('ghost', 'hex', 'L', 'S', 'H', 'body px'))
        for c in COLS:
            t = get(ghost_key(c), 'ghost', 'D')
            if t is None: continue
            out, m = drawn(t, 'ghost', cell)
            st = stats(out, m)
            if st is None: continue
            means[c] = st['mean']
            print('%-8s %8s %6.3f %6.3f %6.1f %8d' % (c, st['hex'], st['L'], st['S'], st['H'], st['n']))
        if len(means) == 4:
            worst = 9e9
            print('  pairwise dE00 on the DRAWN sprite (band >= 20):')
            for i, a in enumerate(COLS):
                for b in COLS[i + 1:]:
                    d = de(means[a], means[b]); worst = min(worst, d)
                    print('    %-7s vs %-7s %6.2f  %s' % (a, b, d, 'ok' if d >= 20 else 'FAIL'))
            print('  worst %.2f' % worst)
            worst_by_size[label.split()[0]] = worst

    print('')
    print('=== VALUE HIERARCHY (drawn at the desktop cell) ===')
    rows = []
    t = get('thief', 'thief', 'D')
    if t is not None:
        out, m = drawn(t, 'thief', CELL_DESK); rows.append(('THIEF', stats(out, m)))
    for c in COLS:
        t = get(ghost_key(c), 'ghost', 'D')
        if t is None: continue
        out, m = drawn(t, 'ghost', CELL_DESK); rows.append((c, stats(out, m)))
    for n, st in rows:
        print('  %-8s L %.3f  S %.3f  %s' % (n, st['L'], st['S'], st['hex']))
    if len(rows) == 5:
        th = rows[0][1]
        okL = all(th['L'] > r['L'] for _, r in rows[1:])
        okS = all(th['S'] > r['S'] for _, r in rows[1:])
        print('  thief strictly brightest: %s   strictly most saturated: %s'
              % ('ok' if okL else 'FAIL', 'ok' if okS else 'FAIL'))

    print('')
    print('=== SCLERA PER FACING (of the drawn body, desktop cell; band >= 6 percent) ===')
    print('%-8s %8s %8s %8s %8s' % ('ghost', 'D', 'U', 'L', 'R'))
    for c in COLS:
        vals = []
        for d in 'DULR':
            t = get(ghost_key(c), 'ghost', d)
            if t is None:
                vals.append(float('nan')); continue
            out, m = drawn(t, 'ghost', CELL_DESK)
            H, S, L = AQ.hsl(out)
            sc = (near(out, '#eef2ff', 15) & m & (L > 0.80)).sum() / max(int(m.sum()), 1)
            vals.append(100 * sc)
        print('%-8s %7.1f%% %7.1f%% %7.1f%% %7.1f%%' % (c, vals[0], vals[1], vals[2], vals[3]))

    print('')
    print('=== WARDEN VISOR (red px: hue within 25 deg of 0, S >= 0.45; band >= 3 percent in D/L/R) ===')
    for d in 'DULR':
        t = get('warden', 'warden', d)
        if t is None: continue
        out, m = drawn(t, 'warden', CELL_DESK)
        H, S, L = AQ.hsl(out)
        red = m & (((H <= 25) | (H >= 335)) & (S >= 0.45))
        st = stats(out, m)
        print('  %s  red %5.2f %%   body %s L %.3f S %.3f'
              % (d, 100 * red.sum() / max(int(m.sum()), 1), st['hex'], st['L'], st['S']))
