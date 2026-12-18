"""gateotty delta diag: where do the phone stone-block rest diffs and the desktop outside-footprint rest diffs sit?"""
import json, os
import numpy as np, cv2
from PIL import Image
from rast3 import *
seqn = json.load(open(os.path.join(HERE, 'numbers_cannon_seq.json')))
q8 = lambda x: np.round(np.clip(x, 0, 1) * 255).astype(np.int16)
iso = lambda f, v, W, H, n: raster(f['quads'], v, W, H, only=lambda s: s in n)[..., 3]
D14 = np.asarray(Image.open(os.path.join(KENO, 'art/r3/backdrop/desktop-d14.png')).convert('RGB')).astype(np.float32) / 255
res = {}
g = 'phone'; X0, Y0, W, H = seqn[g]['window']; view = (1, -1, -X0, -Y0)
BAST = np.asarray(Image.open(os.path.join(RIG, 'images', 'bastion_bl.png')).convert('RGBA')).astype(np.float32) / 255
bast = np.zeros((H, W, 3), np.float32)
ys, xs = slice(max(0, -Y0), min(H, BAST.shape[0] - Y0)), slice(max(0, -X0), min(W, BAST.shape[1] - X0))
bast[ys, xs] = BAST[ys.start + Y0:ys.stop + Y0, xs.start + X0:xs.stop + X0, :3]
r = quads('rest_phone')[0]
comp = np.load(os.path.join(HERE, 'rest_phone.npy'))
occ = iso(r, view, W, H, ('occluder',)); sha = iso(r, view, W, H, ('shadow',)); gun = iso(r, view, W, H, ('carriage', 'barrel'))
d = np.abs(q8(comp) - q8(bast)).max(-1)
sel = (d > 2) & (occ > 0.5)
res['phone_blockdiff'] = {'n': int(sel.sum()), 'occ_alpha_of_diff_px_p50_min_max': [float(np.median(occ[sel])), float(occ[sel].min()), float(occ[sel].max())] if sel.any() else None,
                          'shadow_alpha_max_there': float(sha[sel].max()) if sel.any() else None, 'gun_alpha_max_there': float(gun[sel].max()) if sel.any() else None,
                          'n_occ_ge_0.99': int(((d > 2) & (occ >= 0.99)).sum()), 'n_occ_ge_0.99_max_lsb': int(d[(occ >= 0.99)].max())}
# region outside the bastion's stone block but on the parapet top? report total px changed vs bastion outside gun footprint at rest
fp = gun > 1 / 255
res['phone_rest_vs_bastion_outside_fp'] = {'px_gt2': int(((d > 2) & ~fp).sum()), 'of_which_shadow_gt0': int(((d > 2) & ~fp & (sha > 0)).sum()), 'max': int(d[~fp].max())}
for g in ('bl', 'br'):
    X0, Y0, W, H = seqn[g]['window']; view = (1, -1, -X0, -Y0)
    bg = np.zeros((H, W, 3), np.float32); valid = np.zeros((H, W), bool); sx0, sy0 = max(0, X0), max(0, Y0); sx1, sy1 = min(2752, X0 + W), min(1536, Y0 + H)
    bg[sy0 - Y0:sy1 - Y0, sx0 - X0:sx1 - X0] = D14[sy0:sy1, sx0:sx1]; valid[sy0 - Y0:sy1 - Y0, sx0 - X0:sx1 - X0] = True
    r = quads(f'rest_{g}')[0]
    comp = np.load(os.path.join(HERE, f'rest_{g}.npy'))
    gun = iso(r, view, W, H, ('carriage', 'barrel')); bp = iso(r, view, W, H, ('basepatch',)); sha = iso(r, view, W, H, ('shadow',)); occ = iso(r, view, W, H, ('occluder',))
    d = np.abs(q8(comp) - q8(bg)).max(-1); o = (gun <= 1 / 255)
    ch = (d > 2) & o
    res[f'rest_{g}'] = {'changed_gt2_outside_fp': int(ch.sum()), 'in_invalid_(off_d14)': int((ch & ~valid).sum()), 'under_basepatch_a>0': int((ch & (bp > 0)).sum()),
                        'under_shadow_a>0': int((ch & (sha > 0)).sum()), 'under_occluder': int((ch & (occ > 0)).sum()),
                        'else': int((ch & valid & (bp <= 0) & (sha <= 0) & (occ <= 0)).sum()),
                        'basepatch_alpha_extends_outside_fp_px': int(((bp > 0) & o).sum())}
json.dump(res, open(os.path.join(HERE, 'numbers_diag1.json'), 'w'), indent=1); print(json.dumps(res, indent=1))
