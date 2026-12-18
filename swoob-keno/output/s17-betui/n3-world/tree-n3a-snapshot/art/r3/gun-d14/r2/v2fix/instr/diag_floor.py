"""plateotty v2fix: LOOK at the floor2 masks (rev, revC, bandC) on the displayed composite at fire+80."""
import json, os, sys
import numpy as np, cv2
from PIL import Image
from skimage.color import rgb2lab
from rast2 import *
D14 = np.asarray(Image.open(os.path.join(KENO, 'art/r3/backdrop/desktop-d14.png')).convert('RGB')).astype(np.float32) / 255
seq = json.load(open(os.path.join(INSTR, 'numbers_cannon_seq.json')))
GUN = ('carriage', 'barrel')
tt = int(sys.argv[1]) if len(sys.argv) > 1 else 80
rows = []
for g in ('bl', 'br', 'phone'):
    X0, Y0, W, H = seq[g]['window']; view = (1, -1, -X0, -Y0)
    bg = np.zeros((H, W, 3), np.float32) + 0.1
    if g != 'phone':
        bg[:] = 0; sx0, sy0 = max(0, X0), max(0, Y0); sx1, sy1 = min(2752, X0 + W), min(1536, Y0 + H)
        bg[sy0 - Y0:sy1 - Y0, sx0 - X0:sx1 - X0] = D14[sy0:sy1, sx0:sx1]
    rest = quads(f'rest_{g}')[0]
    rg = raster(rest['quads'], view, W, H, only=lambda s: s in GUN)[..., 3] > 0.5
    f = min(quads(f'normal_{g}'), key=lambda x: abs(x['t'] - 60 - tt))
    full = over_rgb(bg, raster(f['quads'], view, W, H))
    restc = over_rgb(bg, raster(rest['quads'], view, W, H))
    nogun = over_rgb(bg, raster(f['quads'], view, W, H, only=lambda s: s in ('basepatch', 'bastion', 'shadow')))
    gun = raster(f['quads'], view, W, H, only=lambda s: s in GUN)[..., 3]
    occ = raster(f['quads'], view, W, H, only=lambda s: s == 'occluder')[..., 3]
    muz = raster(f['quads'], view, W, H, only=lambda s: s.startswith('muzzle'))[..., 3]
    sha = raster(f['quads'], view, W, H, only=lambda s: s == 'shadow')[..., 3]
    bp = raster(f['quads'], view, W, H, only=lambda s: s in ('basepatch', 'bastion'))[..., 3]
    rev = rg & (gun < 0.5) & (occ < 0.5) & (muz < 0.05)
    cur = (gun > 0.5).astype(np.uint8)
    ring = ((cv2.dilate(cur, np.ones((41, 41), np.uint8)) - cv2.dilate(cur, np.ones((9, 9), np.uint8))) > 0) & (bp > 0.98) & (occ < 0.02) & (muz < 0.05) & ~rev
    near = cv2.dilate(rev.astype(np.uint8), np.ones((61, 61), np.uint8)) > 0
    bandC = ring & near & (sha < 0.05); revC = rev & (sha < 0.05)
    m = full.copy()
    m[revC] = m[revC] * 0.4 + np.array([1, 0, 0]) * 0.6
    m[rev & ~revC] = m[rev & ~revC] * 0.4 + np.array([1, 0.6, 0]) * 0.6
    m[bandC] = m[bandC] * 0.4 + np.array([0, 0.8, 1]) * 0.6
    ys, xs = np.nonzero(near); y0, y1, x0, x1 = max(0, ys.min() - 20), ys.max() + 20, max(0, xs.min() - 20), xs.max() + 20
    crop = lambda a: a[y0:y1, x0:x1]
    rows.append((g, [crop(restc), crop(full), crop(nogun), crop(m), np.repeat(crop(sha)[..., None], 3, -1)]))
Hm = max(r[1][0].shape[0] for r in rows)
out = []
for g, ims in rows:
    ims = [np.pad(i, ((0, Hm - i.shape[0]), (0, 4), (0, 0)), constant_values=1) for i in ims]
    out.append(np.hstack(ims))
Wm = max(o.shape[1] for o in out)
out = np.vstack([np.pad(o, ((0, 4), (0, Wm - o.shape[1]), (0, 0)), constant_values=1) for o in out])
save(os.path.join(HERE, f'diag_floor_fire{tt}.png'), np.kron(out, np.ones((2, 2, 1))))
