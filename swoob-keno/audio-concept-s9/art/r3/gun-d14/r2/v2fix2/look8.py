"""look8: where are the dark (L* < band median - 8) px inside the revealed zone? per gun at fire+80 (and the static plate
under them). cols: composite | overlay: revealed-dark (magenta), revealed-ok (red), band (green) | static plate alone. 3x"""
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
    L = Ls(full)
    stat = over_rgb(bg, raster(rest['quads'], view, W, H, only=lambda s: s in ('basepatch', 'bastion')))
    REV = RF & (d['gun'] < 0.5) & (d['occ'] < 0.5) & (d['muz'] < 0.05)
    near_gun = cv2.dilate((d['gun'] > 0.02).astype(np.uint8), k5).astype(bool)
    OPEN = ~RF & ~near_gun & (d['occ'] < 1 / 255) & (d['muz'] < 0.05) & valid
    uns = d['sha'] <= 0.1; cand = OPEN & ring & uns; med = np.median(base_L[cand]); notAO = base_L >= med - 8
    Lst = Ls(stat)
    dark = REV & uns & (Lst < med - 8)
    print(g, 'rev-uns', int((REV & uns).sum()), 'dark(static L*<med-8)', int(dark.sum()), 'mean L* of dark', round(float(L[dark].mean()), 1))
    ov = full.copy()
    ov[REV & uns & ~dark] = ov[REV & uns & ~dark] * .5 + np.array([1, 0, 0]) * .5
    ov[dark] = ov[dark] * .3 + np.array([1, 0, 1]) * .7
    ov[cand & notAO] = ov[cand & notAO] * .5 + np.array([0, 1, 0]) * .5
    ys, xs = np.nonzero(RF); y0, y1, x0, x1 = ys.min() - 16, ys.max() + 16, xs.min() - 16, xs.max() + 16
    rows.append(np.hstack([full[y0:y1, x0:x1], np.ones((y1 - y0, 3, 3)), ov[y0:y1, x0:x1], np.ones((y1 - y0, 3, 3)), stat[y0:y1, x0:x1]]))
Wm = max(r.shape[1] for r in rows)
out = np.vstack([np.pad(r, ((0, 4), (0, Wm - r.shape[1]), (0, 0)), constant_values=1) for r in rows])
save(os.path.join(os.path.dirname(os.path.abspath(__file__)), f'look8_dark_fire{int(tf)}.png'), np.kron(out, np.ones((2, 2, 1))))
