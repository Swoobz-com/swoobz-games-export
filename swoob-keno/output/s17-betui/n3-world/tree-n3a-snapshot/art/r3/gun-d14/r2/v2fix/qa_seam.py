"""plateotty v2fix: basepatch outer seam, same method as deshadow_r2/lfix_r2 (patch_gun_d14.seam_stats: 3 px in vs 3 px out,
9x9 windows, every 3rd contour px, outside excludes the occluder), on pre-l-fix / pre-v2fix (lfix) / shipped plates."""
import os, sys, json
import numpy as np, cv2
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); R2 = os.path.dirname(HERE); PK = os.path.dirname(R2)
sys.path.insert(0, PK); os.chdir(PK)
from cut_gun_d14 import IMG, H_, W_
from patch_gun_d14 import composite, seam_stats, band
OFF = {'bl': ((102, 1100), (130, 1232)), 'br': ((2370, 1101), (2377, 1236))}   # basepatch / occluder backdrop offsets (rig rest quads)
res = {}
for g, (poff, ooff) in OFF.items():
    occ = np.asarray(Image.open(os.path.join(PK, f'occluder_{g}.png')).convert('RGBA'))
    om = np.zeros((H_, W_), np.uint8); om[ooff[1]:ooff[1] + occ.shape[0], ooff[0]:ooff[0] + occ.shape[1]] = occ[..., 3] > 0
    res[g] = {}
    for tag, p in (('pre_l_fix', f'r2/patch/pre-l-fix/basepatch_r2_{g}.png'), ('lfix_pre_v2fix', f'r2/pre-v2fix/basepatch_r2_{g}.png'), ('shipped_v2fix', f'r2/patch/basepatch_r2_{g}.png')):
        patch = np.asarray(Image.open(os.path.join(PK, p)).convert('RGBA'))
        base = composite(IMG.astype(np.float32), patch, poff)
        A = np.zeros((H_, W_), np.float32); A[poff[1]:poff[1] + patch.shape[0], poff[0]:poff[0] + patch.shape[1]] = patch[..., 3] / 255.0
        inside = (A >= 0.999).astype(np.uint8); outside = ((A <= 0.001) & (om == 0)).astype(np.uint8)
        cnts, _ = cv2.findContours(inside, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
        pts = np.concatenate([c.reshape(-1, 2) for c in cnts])[::3]
        Lb = cv2.cvtColor(np.clip(base, 0, 255).astype(np.uint8), cv2.COLOR_RGB2LAB).astype(float) * [100 / 255, 1, 1] - [0, 128, 128]
        s = seam_stats(Lb, pts, band(inside), band(outside)); s['gate(dL<=6,dE00<=8)'] = 'PASS' if s['dL_mean'] <= 6 and s['dE00_mean'] <= 8 else 'FAIL'
        res[g][tag] = s
json.dump(res, open(os.path.join(HERE, 'numbers_seam_outer.json'), 'w'), indent=1); print(json.dumps(res, indent=1))
