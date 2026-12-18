"""resid_map: per px inside the rest footprint, mean over fire+0..+250 frames of (L* - band mean) where the px is
revealed floor (revF, as floor_gate_v2). Saves resid_<g>.npz (window coords) + a look (3x): static plate | residual map
(blue = darker than band, red = lighter; +-10 L* full scale) | rest gun alpha==1 region outline."""
import os, sys
import numpy as np, cv2
from floor_gate_v2 import *   # noqa
OUT = os.path.dirname(os.path.abspath(__file__))
rows = []
for g in (sys.argv[1:] or ['bl', 'br', 'phone']):
    W, H, view, bg, base_L, valid, static_L = setup(g)
    rest = quads(f'rest_{g}')[0]
    ga = raster(rest['quads'], view, W, H, only=lambda s: s in GUN)[..., 3]
    RF = ga > 0.5
    dout = cv2.distanceTransform((~RF).astype(np.uint8), cv2.DIST_L2, 5); ring = (dout >= 4) & (dout <= 16)
    S = np.zeros((H, W)); N = np.zeros((H, W))
    for f in quads(f'normal_{g}'):
        tf = f['t'] - 60
        if not (-2 <= tf <= 252): continue
        d, full = frame_layers(g, f, W, H, view)
        if full is None: full = over_rgb(bg, raster(f['quads'], view, W, H))
        L = Ls(full)
        REV = RF & (d['gun'] < 0.5) & (d['occ'] < 0.5) & (d['muz'] < 0.05)
        near_gun = cv2.dilate((d['gun'] > 0.02).astype(np.uint8), k5).astype(bool)
        OPEN = ~RF & ~near_gun & (d['occ'] < 1 / 255) & (d['muz'] < 0.05) & valid
        uns = d['sha'] <= 0.1; cand = OPEN & ring & uns; med = np.median(base_L[cand]); notAO = base_L >= med - 8
        band = L[cand & notAO].mean()
        revF = REV & uns & (static_L >= med - 8)
        S[revF] += L[revF] - band; N[revF] += 1
    R = np.where(N > 0, S / np.maximum(N, 1), np.nan)
    np.savez(os.path.join(OUT, f'resid_{g}.npz'), R=R, N=N, rest_alpha=ga)
    din = cv2.distanceTransform(RF.astype(np.uint8), cv2.DIST_L2, 5)
    full255 = ga >= 254.5 / 255
    print(g, 'px ever revealed-floor', int((N > 0).sum()), 'mean resid', round(float(np.nanmean(R)), 2),
          'by depth', [(a, round(float(np.nanmean(R[(din >= a) & (din < a + 2)])), 2)) for a in (0, 2, 4, 6, 8, 12, 16, 24)],
          'share of revealed px with rest alpha<255/255:', round(float(((N > 0) & ~full255).sum() / max(1, (N > 0).sum())), 3))
    ys, xs = np.nonzero(RF); y0, y1, x0, x1 = ys.min() - 4, ys.max() + 4, xs.min() - 4, xs.max() + 4
    stat = over_rgb(bg, raster(rest['quads'], view, W, H, only=lambda s: s in ('basepatch', 'bastion')))
    vis = np.zeros((H, W, 3)); r = np.nan_to_num(R) / 10
    vis[..., 0] = np.clip(r, 0, 1); vis[..., 2] = np.clip(-r, 0, 1); vis[..., 1] = (N > 0) * 0.15
    e = cv2.morphologyEx(full255.astype(np.uint8), cv2.MORPH_GRADIENT, np.ones((2, 2), np.uint8)) > 0
    vis[e] = 1
    rows.append(np.hstack([stat[y0:y1, x0:x1], np.ones((y1 - y0, 3, 3)), vis[y0:y1, x0:x1]]))
Wm = max(r.shape[1] for r in rows)
out = np.vstack([np.pad(r, ((0, 4), (0, Wm - r.shape[1]), (0, 0)), constant_values=1) for r in rows])
save(os.path.join(OUT, 'look_resid.png'), np.kron(out, np.ones((2, 2, 1))))
