"""P1: the maker's desktop PNG frames (full + reduced) with my own instrument. Output: p1-png.json + D grid cache."""
import json, math
import numpy as np
from scipy import ndimage
from vm_common import *

M = masks()
still = load_u8(LIGHT / 'img-r3' / 'board-desktop-C.png')
Ls, Ys = Lstar_u8(still)
H, W = Ls.shape
hot = M['pool'] & (Ls >= 64.89)
lane = M['lane'] & ~M['pool']
route = M['route']
S = 2
Dg = np.zeros((NF, (H + 1) // S, (W + 1) // S), np.float16)
hotL = np.zeros((NF, int(hot.sum())), np.float32); hotC = np.zeros((NF, int(hot.sum())), bool)
res = {'lane_max_absD_outside_cast': 0.0, 'reduced_nonstill_px_outside_castzone_max': 0, 'castzone_px_max': 0,
       'full_vs_reduced_diff_outside_pool_and_cast_max8': 0}
meanY_full, meanY_amb = [], []
prevF = None; consec = []
F0 = None
for k in range(NF):
    if k % 30 == 0: stop_check()
    F = load_u8(WORK / 'frames-r2' / 'desktop-full' / ('f%04d.png' % k))
    Rd = load_u8(WORK / 'frames-r2' / 'desktop-reduced' / ('f%04d.png' % k))
    Lf, Yf = Lstar_u8(F); Lr, _ = Lstar_u8(Rd)
    castpx = (Rd != still).any(-1)
    zone = ndimage.binary_dilation(castpx, iterations=3)
    res['castzone_px_max'] = max(res['castzone_px_max'], int(zone.sum()))
    D = Lf - Lr
    Dg[k] = D[::S, ::S]
    lm = lane & ~zone
    res['lane_max_absD_outside_cast'] = max(res['lane_max_absD_outside_cast'], float(np.abs(D[lm]).max()))
    diff = (F != Rd).any(-1)
    res['full_vs_reduced_diff_outside_pool_and_cast_max8'] = max(res['full_vs_reduced_diff_outside_pool_and_cast_max8'],
        int((diff & ~ndimage.binary_dilation(M['pool'], iterations=12) & ~zone).sum()))
    hotL[k] = Lf[hot]; hotC[k] = zone[hot]
    Yamb = Ys.copy(); Yamb = Yf * (~zone) + Ys * zone
    meanY_full.append(float(Yf.mean())); meanY_amb.append(float(Yamb.mean()))
    if prevF is not None:
        consec.append(float(np.abs(F.astype(np.int16) - prevF.astype(np.int16)).mean()))
    if k == 0: F0 = F.copy(); Rd0 = Rd.copy()
    prevF = F
res['seam_mean_abs8_719_to_0'] = round(float(np.abs(F0.astype(np.int16) - prevF.astype(np.int16)).mean()), 4)
res['consecutive_mean_abs8_median'] = round(float(np.median(consec)), 4)
res['consecutive_mean_abs8_p99'] = round(float(np.quantile(consec, .99)), 4)
res['frame_meanY_full_swing_pct'] = round((max(meanY_full) - min(meanY_full)) / np.mean(meanY_full) * 100, 3)
res['frame_meanY_ambient_swing_pct'] = round((max(meanY_amb) - min(meanY_amb)) / np.mean(meanY_amb) * 100, 3)
np.save(HERE / '_Dgrid.npy', Dg)
# hotspot rule (cast-free samples only)
valid = ~hotC
dh = hotL - Ls[hot][None, :]
res['hot_px'] = int(hot.sum())
res['hot_peak_over_still_max'] = round(float(np.where(valid, dh, -99).max()), 3)
res['hot_peak_over_still_p999'] = round(float(np.quantile(np.where(valid, dh, -99).max(0), 0.999)), 3)
cols = valid.all(0)
Fh = np.fft.rfft(hotL[:, cols] - hotL[:, cols].mean(0), axis=0) * 2 / NF
fr = np.fft.rfftfreq(NF, 1 / FPS)
res['hot_amp_above_0.3Hz_max'] = round(float(np.abs(Fh[fr > 0.3]).max()), 3)
res['hot_range_over_loop_max'] = round(float((hotL[:, cols].max(0) - hotL[:, cols].min(0)).max()), 3)
res['hot_cols_castfree'] = int(cols.sum())
(HERE / 'p1-png.json').write_text(json.dumps(res, indent=1))
print(json.dumps(res))
