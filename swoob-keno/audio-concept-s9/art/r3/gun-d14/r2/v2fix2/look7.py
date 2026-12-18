"""look7: floor gate v2 masks at one frame. cols: composite | composite with REV unshadowed (red tint), BAND (green tint),
AO-dropped (blue tint), shadow>0.1 (dark) ; rows = bl, br, phone. 2x"""
import os, sys
import numpy as np, cv2
from floor_gate_v2 import *   # noqa
tf = float(sys.argv[1]) if len(sys.argv) > 1 else 80
rows = []
for g in ('bl', 'br', 'phone'):
    W, H, view, bg, base_L, valid, static_L = setup(g)
    rest = quads(f'rest_{g}')[0]
    RF = raster(rest['quads'], view, W, H, only=lambda s: s in GUN)[..., 3] > 0.5
    dout = cv2.distanceTransform((~RF).astype(np.uint8), cv2.DIST_L2, 5); ring = (dout >= 4) & (dout <= 16)
    f = min(quads(f'normal_{g}'), key=lambda q: abs(q['t'] - 60 - tf))
    d, full = frame_layers(g, f, W, H, view)
    if full is None: full = over_rgb(bg, raster(f['quads'], view, W, H))
    REV = RF & (d['gun'] < 0.5) & (d['occ'] < 0.5) & (d['muz'] < 0.05)
    near_gun = cv2.dilate((d['gun'] > 0.02).astype(np.uint8), k5).astype(bool)
    OPEN = ~RF & ~near_gun & (d['occ'] < 1 / 255) & (d['muz'] < 0.05) & valid
    uns = d['sha'] <= 0.1; cand = OPEN & ring & uns; med = np.median(base_L[cand]); notAO = base_L >= med - 8
    ov = full.copy()
    ov[REV & uns] = ov[REV & uns] * 0.5 + np.array([1, 0, 0]) * 0.5
    ov[cand & notAO] = ov[cand & notAO] * 0.5 + np.array([0, 1, 0]) * 0.5
    ov[cand & ~notAO] = ov[cand & ~notAO] * 0.5 + np.array([0, 0, 1]) * 0.5
    ys, xs = np.nonzero(ring | RF); y0, y1, x0, x1 = ys.min(), ys.max(), xs.min(), xs.max()
    rows.append(np.hstack([full[y0:y1, x0:x1], np.ones((y1 - y0, 3, 3)), ov[y0:y1, x0:x1]]))
Wm = max(r.shape[1] for r in rows)
out = np.vstack([np.pad(r, ((0, 4), (0, Wm - r.shape[1]), (0, 0)), constant_values=1) for r in rows])
save(os.path.join(os.path.dirname(os.path.abspath(__file__)), f'look7_masks_fire{int(tf)}.png'), out)
