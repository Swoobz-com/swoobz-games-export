import os, sys, json
sys.dont_write_bytecode = True
import numpy as np
from PIL import Image
from scipy import ndimage
W = os.path.dirname(os.path.abspath(__file__)); WORK = os.path.dirname(W); OUT = os.path.dirname(WORK)
def rd(p): return np.asarray(Image.open(p).convert('RGB'))
def Lstar(u8):
    c = u8.astype(np.float64) / 255; c = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    Y = 0.2126 * c[..., 0] + 0.7152 * c[..., 1] + 0.0722 * c[..., 2]
    return np.where(Y > 216 / 24389, 116 * np.cbrt(Y) - 16, Y * 24389 / 27)
still = rd(os.path.join(OUT, 'env-light-20260928', 'img-r3', 'board-desktop-C.png'))
R = {}
for n, (x0, y0, x1, y1) in {'fA': (396, 44, 474, 90), 'fB': (1286, 78, 1352, 150)}.items():
    a = np.load(os.path.join(WORK, 'masks', n + '.npz'))['a']; core = a > 0.5
    gb = int(np.nonzero(core.any(1))[0].max())
    band = np.zeros_like(core); band[gb - 10:gb + 1] = True; band &= a > 0.05
    Ls = Lstar(still[y0:y1, x0:x1]); mx = np.zeros(a.shape); kk = np.zeros(a.shape, int); fr = {}
    for k in range(0, 300, 2):
        L = Lstar(rd(os.path.join(WORK, 'frames-proof-r2', 'desktop-full', 'f%04d.png' % k))[y0:y1, x0:x1]); fr[k] = L
        d = np.abs(L - Ls); upd = d > mx; mx = np.where(upd, d, mx); kk = np.where(upd, k, kk)
    mb = np.where(band, mx, 0); iy, ix = np.unravel_index(np.argmax(mb), mb.shape); k = int(kk[iy, ix])
    row_s, row_e = Ls[iy], fr[k][iy]; cols = np.arange(max(0, ix - 6), min(a.shape[1], ix + 7))
    errs = {round(s, 1): float(((ndimage.shift(row_s, s, order=1, mode='nearest') - row_e)[cols] ** 2).mean()) for s in np.arange(-4, 4.01, 0.2)}
    best = min(errs, key=errs.get)
    rgb_s = still[y0 + iy, x0 + ix].tolist(); rgb_e = rd(os.path.join(WORK, 'frames-proof-r2', 'desktop-full', 'f%04d.png' % k))[y0 + iy, x0 + ix].tolist()
    R[n] = {'gb_local_row': gb, 'max_dL_in_bottom10rows_a>0.05': round(float(mb.max()), 2), 'at(k,x,y)': [k, int(ix + x0), int(iy + y0)],
            'rows_above_gb': int(gb - iy), 'src_alpha': round(float(a[iy, ix]), 2), 'rgb_still': rgb_s, 'rgb_frame': rgb_e,
            'row_best_shift_px': best, 'ssd_best': round(errs[best], 2), 'ssd_0': round(errs[0.0], 2),
            'px_in_band_gt5': int((mb > 5).sum()), 'rows_above_gb_of_px_gt5': sorted(set((gb - np.nonzero(mb > 5)[0]).tolist()))}
json.dump(R, open(os.path.join(W, 't3_rootband.json'), 'w'), indent=1); print(json.dumps(R))
