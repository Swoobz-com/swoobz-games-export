"""plateotty v2fix: reading D - edge continuity of the revealed floor on the displayed composite.
For every revealed px within 4 px of a non-revealed, non-gun/occluder/muzzle neighbour (the visible seam of the revealed
zone), compare L* of a 4 px strip inside vs a 4 px strip outside, both restricted to sha<0.05 (D_unsh) and all (D_all).
Also the local 12 px context reading (revC vs unshadowed ctx within 12 px). Prints per frame."""
import json, os
import numpy as np, cv2
from PIL import Image
from skimage.color import rgb2lab
from rast2 import *
D14 = np.asarray(Image.open(os.path.join(KENO, 'art/r3/backdrop/desktop-d14.png')).convert('RGB')).astype(np.float32) / 255
seq = json.load(open(os.path.join(INSTR, 'numbers_cannon_seq.json')))
Ls = lambda x: rgb2lab(np.clip(x, 0, 1))[..., 0]
GUN = ('carriage', 'barrel'); res = {}
k9 = np.ones((9, 9), np.uint8)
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
        full = over_rgb(bg, raster(f['quads'], view, W, H)); L = Ls(full)
        gun = raster(f['quads'], view, W, H, only=lambda s: s in GUN)[..., 3]
        occ = raster(f['quads'], view, W, H, only=lambda s: s == 'occluder')[..., 3]
        muz = raster(f['quads'], view, W, H, only=lambda s: s.startswith('muzzle'))[..., 3]
        sha = raster(f['quads'], view, W, H, only=lambda s: s == 'shadow')[..., 3]
        rev = rg & (gun < 0.5) & (occ < 0.5) & (muz < 0.05)
        free = ~rev & (gun < 0.02) & (occ < 0.02) & (muz < 0.05) & ~cv2.dilate((gun > 0.02).astype(np.uint8), np.ones((5, 5), np.uint8)).astype(bool)
        inS = rev & (cv2.dilate(free.astype(np.uint8), k9) > 0)
        outS = free & (cv2.dilate(rev.astype(np.uint8), k9) > 0)
        uns = sha < 0.05
        m = lambda a: float(L[a].mean()) if a.sum() > 20 else None
        dU = (m(inS & uns) - m(outS & uns)) if m(inS & uns) is not None and m(outS & uns) is not None else None
        loc = (cv2.dilate((rev & uns).astype(np.uint8), np.ones((25, 25), np.uint8)) > 0) & free & uns
        res[g][f'fire+{tt}'] = {'seam_in_px': int(inS.sum()), 'seam_out_px': int(outS.sum()),
                                'D_all_dLstar': round(m(inS) - m(outS), 2) if inS.sum() > 20 and outS.sum() > 20 else None,
                                'D_unshadowed_dLstar': round(dU, 2) if dU is not None else None,
                                'local12_unshadowed_dLstar': round(m(rev & uns) - m(loc), 2) if (rev & uns).sum() > 20 and loc.sum() > 20 else None}
json.dump(res, open(os.path.join(HERE, 'numbers_seamD.json'), 'w'), indent=1)
for g in res: print(g, {t: tuple(v.values())[2:] for t, v in res[g].items()})
