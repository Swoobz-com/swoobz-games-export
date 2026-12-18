"""plateotty v2fix: where is the shadow support's exposed-top deviation? (same definition as shadow_top.py, recoil peak)
Paints exposed-top contour px by deviation (green <2, yellow 2-4, red >4) on the composite, 3x, bl|br."""
import json, os
import numpy as np, cv2
from PIL import Image
from rast2 import *
D14 = np.asarray(Image.open(os.path.join(KENO, 'art/r3/backdrop/desktop-d14.png')).convert('RGB')).astype(np.float32) / 255
seq = json.load(open(os.path.join(INSTR, 'numbers_cannon_seq.json')))
outs = []
for g in ('bl', 'br'):
    X0, Y0, W, H = seq[g]['window']; view = (1, -1, -X0, -Y0)
    bg = np.zeros((H, W, 3), np.float32); sx0, sy0 = max(0, X0), max(0, Y0); sx1, sy1 = min(2752, X0 + W), min(1536, Y0 + H)
    bg[sy0 - Y0:sy1 - Y0, sx0 - X0:sx1 - X0] = D14[sy0:sy1, sx0:sx1]
    f = min(quads(f'normal_{g}'), key=lambda x: abs(x['t'] - 140))
    sha = raster(f['quads'], view, W, H, only=lambda s: s == 'shadow')[..., 3]
    cov = raster(f['quads'], view, W, H, only=lambda s: s in ('carriage', 'barrel', 'occluder', 'muzzle_a', 'muzzle_b'))[..., 3]
    full = over_rgb(bg, raster(f['quads'], view, W, H, skip=lambda s: s.startswith('muzzle')))
    sup = (sha > 0.02).astype(np.uint8)
    cs, _ = cv2.findContours(sup, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE); c = max(cs, key=len)[:, 0, :]
    e = cov[c[:, 1], c[:, 0]] < 0.05
    k = 8; idx = np.arange(-3 * k, 3 * k + 1); w = np.exp(-idx ** 2 / (2 * k * k)); w /= w.sum()
    cf = c.astype(np.float32)
    sm = np.stack([np.convolve(np.concatenate([cf[-3 * k:, i], cf[:, i], cf[:3 * k, i]]), w, 'valid') for i in (0, 1)], -1)
    dev = np.linalg.norm(cf - sm, axis=1); top = e & (c[:, 1] < np.nonzero(sup)[0].mean())
    vis = full.copy()
    for (x, y), dv, tp in zip(c, dev, top):
        if tp: vis[y, x] = [0, 1, 0] if dv < 2 else ([1, 1, 0] if dv < 4 else [1, 0, 0])
    ys, xs = np.nonzero(sup); vis = vis[max(0, ys.min() - 15):ys.max() + 15, max(0, xs.min() - 15):xs.max() + 15]
    outs.append(vis)
Hm = max(o.shape[0] for o in outs)
out = np.hstack([np.pad(o, ((0, Hm - o.shape[0]), (0, 4), (0, 0)), constant_values=1) for o in outs])
save(os.path.join(HERE, 'look_shadow_dev.png'), np.kron(out, np.ones((2, 2, 1))))
