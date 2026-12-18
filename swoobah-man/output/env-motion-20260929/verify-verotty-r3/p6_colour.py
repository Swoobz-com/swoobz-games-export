"""P6: colours frozen? loop-mean L* per pool pixel vs the still, and pool chroma/hue per frame (every 24th frame)."""
import json
import numpy as np
from skimage import color as skc
from vm_common import *
M = masks(); S = 2
Dg = np.load(HERE / '_Dgrid.npy', mmap_mode='r')
pool = M['pool'][::S, ::S]
m = np.zeros(pool.shape, np.float64)
for k in range(NF): m += np.asarray(Dg[k], np.float64)
m /= NF
res = {'loop_mean_minus_still_absL_pool_mean': round(float(np.abs(m[pool]).mean()), 3), 'p99': round(float(np.quantile(np.abs(m[pool]), .99)), 3)}
still = load_u8(LIGHT / 'img-r3' / 'board-desktop-C.png') / 255.0
ls = skc.rgb2lab(still)[M['pool']]
Cs = np.hypot(ls[:, 1], ls[:, 2]).mean(); hs = np.degrees(np.arctan2(ls[:, 2].mean(), ls[:, 1].mean()))
dC, dh, dLm = [], [], []
for k in range(0, NF, 24):
    stop_check()
    Rp = load_u8(WORK / 'frames-r3' / 'desktop-reduced' / ('f%04d.png' % k))
    F = load_u8(WORK / 'frames-r3' / 'desktop-full' / ('f%04d.png' % k))
    free = M['pool'] & ~(Rp != (still * 255 + 0.5).astype(np.uint8)).any(-1)
    lf = skc.rgb2lab(F / 255.0)[free]; l0 = skc.rgb2lab(still)[free]
    dC.append(float(np.hypot(lf[:, 1], lf[:, 2]).mean() - np.hypot(l0[:, 1], l0[:, 2]).mean()))
    dh.append(float(np.degrees(np.arctan2(lf[:, 2].mean(), lf[:, 1].mean())) - np.degrees(np.arctan2(l0[:, 2].mean(), l0[:, 1].mean()))))
    dLm.append(float(lf[:, 0].mean() - l0[:, 0].mean()))
res['pool_mean_C_minus_still_range'] = [round(min(dC), 3), round(max(dC), 3)]
res['pool_mean_hue_minus_still_range_deg'] = [round(min(dh), 3), round(max(dh), 3)]
res['pool_mean_L_minus_still_range'] = [round(min(dLm), 3), round(max(dLm), 3)]
(HERE / 'p6-colour.json').write_text(json.dumps(res, indent=1)); print(json.dumps(res))
