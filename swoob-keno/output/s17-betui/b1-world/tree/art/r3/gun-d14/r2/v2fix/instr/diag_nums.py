"""plateotty v2fix: decompose floor2 reading C (which px, which L*) per frame."""
import json, os, sys
import numpy as np, cv2
from PIL import Image
from skimage.color import rgb2lab
from rast2 import *
D14 = np.asarray(Image.open(os.path.join(KENO, 'art/r3/backdrop/desktop-d14.png')).convert('RGB')).astype(np.float32) / 255
seq = json.load(open(os.path.join(INSTR, 'numbers_cannon_seq.json')))
Ls = lambda x: rgb2lab(np.clip(x, 0, 1))[..., 0]
GUN = ('carriage', 'barrel')
for g in ('bl', 'br', 'phone'):
    X0, Y0, W, H = seq[g]['window']; view = (1, -1, -X0, -Y0)
    bg = np.zeros((H, W, 3), np.float32) + 0.1
    if g != 'phone':
        bg[:] = 0; sx0, sy0 = max(0, X0), max(0, Y0); sx1, sy1 = min(2752, X0 + W), min(1536, Y0 + H)
        bg[sy0 - Y0:sy1 - Y0, sx0 - X0:sx1 - X0] = D14[sy0:sy1, sx0:sx1]
    rest = quads(f'rest_{g}')[0]
    rg = raster(rest['quads'], view, W, H, only=lambda s: s in GUN)[..., 3] > 0.5
    for tt in (80, 200):
        f = min(quads(f'normal_{g}'), key=lambda x: abs(x['t'] - 60 - tt))
        full = over_rgb(bg, raster(f['quads'], view, W, H))
        gun = raster(f['quads'], view, W, H, only=lambda s: s in GUN)[..., 3]
        occ = raster(f['quads'], view, W, H, only=lambda s: s == 'occluder')[..., 3]
        muz = raster(f['quads'], view, W, H, only=lambda s: s.startswith('muzzle'))[..., 3]
        sha = raster(f['quads'], view, W, H, only=lambda s: s == 'shadow')[..., 3]
        bp = raster(f['quads'], view, W, H, only=lambda s: s in ('basepatch', 'bastion'))[..., 3]
        L = Ls(full)
        rev = rg & (gun < 0.5) & (occ < 0.5) & (muz < 0.05)
        cur = (gun > 0.5).astype(np.uint8)
        ringw = ((cv2.dilate(cur, np.ones((41, 41), np.uint8)) - cv2.dilate(cur, np.ones((9, 9), np.uint8))) > 0) & (occ < 0.02) & (muz < 0.05) & ~rev
        near = cv2.dilate(rev.astype(np.uint8), np.ones((61, 61), np.uint8)) > 0
        bandC = ringw & (bp > 0.98) & near & (sha < 0.05)
        bandW = ringw & near & (sha < 0.05)
        revC = rev & (sha < 0.05)
        # revealed px's own 12-px neighbourhood of unshadowed non-gun px (local context)
        loc = (cv2.dilate(revC.astype(np.uint8), np.ones((25, 25), np.uint8)) > 0) & ~rev & (gun < 0.5) & (occ < 0.02) & (muz < 0.05) & (sha < 0.05)
        m = lambda k: round(float(L[k].mean()), 1) if k.sum() else None
        print(g, tt, 'revC', int(revC.sum()), m(revC), '| bandC', int(bandC.sum()), m(bandC), '| band incl d14', int(bandW.sum()), m(bandW), '| local 12px ctx', int(loc.sum()), m(loc), '| rev(all)', m(rev), '| sha in rev mean', round(float(sha[rev].mean()), 3))
