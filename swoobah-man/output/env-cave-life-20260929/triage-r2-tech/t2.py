import os, sys, json
sys.dont_write_bytecode = True
import numpy as np
from PIL import Image
from scipy import ndimage
W = os.path.dirname(os.path.abspath(__file__)); WORK = os.path.dirname(W); OUT = os.path.dirname(WORK)
LIGHT = os.path.join(OUT, 'env-light-20260928')
def rd(p): return np.asarray(Image.open(p).convert('RGB'))
def Lstar(u8):
    c = u8.astype(np.float64) / 255; c = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    Y = 0.2126 * c[..., 0] + 0.7152 * c[..., 1] + 0.0722 * c[..., 2]
    return np.where(Y > 216 / 24389, 116 * np.cbrt(Y) - 16, Y * 24389 / 27)
still = rd(os.path.join(LIGHT, 'img-r3', 'board-desktop-C.png'))
R = {}
for n, (x0, y0, x1, y1) in {'fA': (396, 44, 474, 90), 'fB': (1286, 78, 1352, 150)}.items():
    z = np.load(os.path.join(WORK, 'masks', n + '.npz')); core = z['a'] > 0.5
    H, Wd = core.shape; yy = np.arange(H)[:, None] * np.ones((1, Wd))
    lbl, nc = ndimage.label(core, np.ones((3, 3))); bottoms = ndimage.maximum(yy, lbl, range(1, nc + 1)); gb = max(bottoms)
    anch = np.zeros_like(core); comp_info = []
    for j, b in zip(range(1, nc + 1), bottoms):
        if b < gb - 10: continue
        m = (lbl == j) & (yy >= b - 1); anch |= m; comp_info.append((j, int(b), int(gb - b), int(m.sum())))
    Lsrc = Lstar(still[y0:y1, x0:x1]); worst = (0, None)
    frames = {}
    for k in range(300):
        L = Lstar(rd(os.path.join(WORK, 'frames-proof-r2', 'desktop-full', 'f%04d.png' % k))[y0:y1, x0:x1]); frames[k] = L
        d = np.abs(L - Lsrc) * anch
        if d.max() > worst[0]:
            iy, ix = np.unravel_index(np.argmax(d), d.shape); worst = (float(d.max()), (k, int(ix + x0), int(iy + y0), int(iy), int(lbl[iy, ix]), int(gb - iy)))
    k, X, Y, iy, j, hgt = worst[1]
    # displacement test on the worst anchor row: best horizontal shift of the source row matching the emitted row (+-4 px)
    row_s = Lsrc[iy]; row_e = frames[k][iy]; cols = np.nonzero(ndimage.binary_dilation(anch[iy], iterations=4))[0]
    errs = {round(s, 1): float(((ndimage.shift(row_s, s, order=1, mode='nearest') - row_e)[cols] ** 2).mean()) for s in np.arange(-4, 4.01, 0.2)}
    best = min(errs, key=errs.get)
    # how many anchor px exceed 3 L* at that frame, and the max over frames per component height above the group bottom
    R[n] = {'group_bottom_row_gb': int(gb), 'anchor_components(j,bottom,rows_above_gb,px)': comp_info, 'anchor_px': int(anch.sum()),
            'worst_abs_dL': round(worst[0], 2), 'worst(k,x,y,local_row,component,rows_above_gb)': worst[1],
            'worst_row_best_shift_px': best, 'ssd_at_best': round(errs[best], 3), 'ssd_at_0': round(errs[0.0], 3),
            'anchor_px_gt3_at_worst_frame': int(((np.abs(frames[k] - Lsrc) > 3) & anch).sum())}
json.dump(R, open(os.path.join(W, 't2_root.json'), 'w'), indent=1); print(json.dumps(R))
