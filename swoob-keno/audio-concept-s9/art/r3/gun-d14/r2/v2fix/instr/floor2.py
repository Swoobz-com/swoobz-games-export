"""gateotty v2 - revealed floor at recoil, three readings (named). L* = CIELAB of the displayed composite."""
import json, os
import numpy as np, cv2
from PIL import Image
from skimage.color import rgb2lab
from rast2 import *
D14 = np.asarray(Image.open(os.path.join(KENO, 'art/r3/backdrop/desktop-d14.png')).convert('RGB')).astype(np.float32) / 255
seq = json.load(open(os.path.join(INSTR, 'numbers_cannon_seq.json')))
Ls = lambda x: rgb2lab(np.clip(x, 0, 1))[..., 0]
GUN = ('carriage', 'barrel')
res = {}
for g in ('bl', 'br', 'phone'):
    X0, Y0, W, H = seq[g]['window']; view = (1, -1, -X0, -Y0)
    bg = np.zeros((H, W, 3), np.float32) + 0.1
    if g != 'phone':
        bg[:] = 0; sx0, sy0 = max(0, X0), max(0, Y0); sx1, sy1 = min(2752, X0 + W), min(1536, Y0 + H)
        bg[sy0 - Y0:sy1 - Y0, sx0 - X0:sx1 - X0] = D14[sy0:sy1, sx0:sx1]
    rest = quads(f'rest_{g}')[0]
    rg = raster(rest['quads'], view, W, H, only=lambda s: s in GUN)[..., 3] > 0.5
    res[g] = {}
    for tt in (80, 120, 160, 200):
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
        ring = ((cv2.dilate(cur, np.ones((41, 41), np.uint8)) - cv2.dilate(cur, np.ones((9, 9), np.uint8))) > 0) & (bp > 0.98) & (occ < 0.02) & (muz < 0.05) & ~rev
        near = cv2.dilate(rev.astype(np.uint8), np.ones((61, 61), np.uint8)) > 0
        bandB = ring & near
        bandC = bandB & (sha < 0.05)
        revC = rev & (sha < 0.05)
        r = {'revealed_px': int(rev.sum()), 'revealed_unshadowed_px': int(revC.sum()),
             'B_full_vs_ring_same_frame_dLstar': round(float(L[rev].mean() - L[bandB].mean()), 2),
             'C_unshadowed_revealed_vs_unshadowed_ring_dLstar': round(float(L[revC].mean() - L[bandC].mean()), 2) if revC.sum() > 20 and bandC.sum() > 20 else None,
             'revealed_Lstar_p5_p95': [round(float(np.percentile(L[rev], 5)), 1), round(float(np.percentile(L[rev], 95)), 1)],
             'ring_Lstar_p5_p95': [round(float(np.percentile(L[bandB], 5)), 1), round(float(np.percentile(L[bandB], 95)), 1)]}
        res[g][f'fire+{tt}'] = r
json.dump(res, open(os.path.join(HERE, 'numbers_floor2.json'), 'w'), indent=1)
print(json.dumps(res, indent=1))
