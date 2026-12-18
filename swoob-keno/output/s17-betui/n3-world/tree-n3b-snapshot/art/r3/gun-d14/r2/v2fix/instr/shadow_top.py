"""gateotty v2 - shadow_<g> SUPPORT boundary (alpha>0.02): where it is exposed (not under carriage/barrel/occluder/muzzle),
how hard the alpha step is (alpha 2 px inside the boundary) and how ragged (dev from sigma-8 smoothed contour), rest + recoil peak."""
import json, os
import numpy as np, cv2
from rast2 import *
from PIL import Image
D14 = np.asarray(Image.open(os.path.join(KENO, 'art/r3/backdrop/desktop-d14.png')).convert('RGB')).astype(np.float32) / 255
seq = json.load(open(os.path.join(INSTR, 'numbers_cannon_seq.json')))
res = {}
for g in ('bl', 'br'):
    X0, Y0, W, H = seq[g]['window']; view = (1, -1, -X0, -Y0)
    bg = np.zeros((H, W, 3), np.float32); sx0, sy0 = max(0, X0), max(0, Y0); sx1, sy1 = min(2752, X0 + W), min(1536, Y0 + H)
    bg[sy0 - Y0:sy1 - Y0, sx0 - X0:sx1 - X0] = D14[sy0:sy1, sx0:sx1]
    res[g] = {}
    looks = []
    for label, f in (('rest', quads(f'rest_{g}')[0]), ('recoil_peak_fire+80', min(quads(f'normal_{g}'), key=lambda x: abs(x['t'] - 140))), ('fire+180', min(quads(f'normal_{g}'), key=lambda x: abs(x['t'] - 240)))):
        sha = raster(f['quads'], view, W, H, only=lambda s: s == 'shadow')[..., 3]
        cov = raster(f['quads'], view, W, H, only=lambda s: s in ('carriage', 'barrel', 'occluder', 'muzzle_a', 'muzzle_b'))[..., 3]
        full = over_rgb(bg, raster(f['quads'], view, W, H))
        sup = (sha > 0.02).astype(np.uint8)
        cs, _ = cv2.findContours(sup, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
        c = max(cs, key=len)[:, 0, :]
        exp_ = cov[c[:, 1], c[:, 0]] < 0.05
        inner = cv2.erode(sha, np.ones((5, 5), np.uint8))  # min alpha within 2 px
        near_max = cv2.dilate(sha, np.ones((5, 5), np.uint8))  # max alpha within 2 px of the boundary px
        jump = near_max[c[:, 1], c[:, 0]]
        k = 8; idx = np.arange(-3 * k, 3 * k + 1); w = np.exp(-idx ** 2 / (2 * k * k)); w /= w.sum()
        cf = c.astype(np.float32)
        sm = np.stack([np.convolve(np.concatenate([cf[-3 * k:, i], cf[:, i], cf[:3 * k, i]]), w, 'valid') for i in (0, 1)], -1)
        dev = np.linalg.norm(cf - sm, axis=1)
        e = exp_
        hard = e & (jump >= 0.15)
        # upper half of the exposed boundary (y above the shadow centroid) = the 'top edge'
        cy = np.nonzero(sup)[0].mean()
        top = e & (c[:, 1] < cy)
        Lf = lum(full) * 255
        res[g][label] = {'support_contour_px': int(len(c)), 'exposed_px': int(e.sum()), 'exposed_top_px': int(top.sum()),
                         'exposed_hard_px(alpha>=.15 within 2px)': int(hard.sum()), 'exposed_top_hard_px': int((hard & top).sum()),
                         'alpha_within_2px_of_exposed_top_p50_p95': [round(float(np.percentile(jump[top], 50)), 3), round(float(np.percentile(jump[top], 95)), 3)] if top.any() else None,
                         'ragged_dev_px_exposed_top_rms_max': [round(float(np.sqrt((dev[top] ** 2).mean())), 2), round(float(dev[top].max()), 2)] if top.any() else None}
        vis = full.copy()
        vis[tuple(c[hard].T[::-1])] = [1, 0, 1]
        looks.append(vis)
    save(os.path.join(HERE, f'look_shadow_support_{g}.png'), np.kron(np.hstack(looks), np.ones((2, 2, 1))))
json.dump(res, open(os.path.join(HERE, 'numbers_shadow_top.json'), 'w'), indent=1)
print(json.dumps(res, indent=1))
