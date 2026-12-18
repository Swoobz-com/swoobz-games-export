import os, sys, json, math
sys.dont_write_bytecode = True
import numpy as np
from PIL import Image
from scipy import ndimage
W = os.path.dirname(os.path.abspath(__file__)); WORK = os.path.dirname(W); OUT = os.path.dirname(WORK)
MOT = os.path.join(OUT, 'env-motion-20260929')
def rd(p): return np.asarray(Image.open(p).convert('RGB'))
def Lstar(u8):
    c = u8.astype(np.float32) / 255; c = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    Y = 0.2126 * c[..., 0] + 0.7152 * c[..., 1] + 0.0722 * c[..., 2]
    return np.where(Y > 216 / 24389, 116 * np.cbrt(Y) - 16, Y * 24389 / 27)
F = {'fA': ((396, 44, 474, 90), 4800), 'fE': ((26, 530, 148, 672), 8000), 'fB': ((1286, 78, 1352, 150), 6000)}
ROCK = {'R-a': (1127, 410, 1166, 449), 'R-b': (983, 279, 1021, 312), 'R-c': (275, 644, 343, 700)}
frames = [Lstar(rd(os.path.join(WORK, 'frames-proof', 'desktop-full', 'f%04d.png' % k))) for k in range(0, 300, 2)]
old0 = Lstar(rd(os.path.join(MOT, 'frames-r3', 'desktop-full', 'f0000.png')))
R = {}
t = np.arange(0, 300, 2) / 60.0
for n, ((x0, y0, x1, y1), per) in F.items():
    z = np.load(os.path.join(WORK, 'masks', n + '.npz')); a, s = z['a'], z['s']
    src = old0[y0:y1, x0:x1]
    out = {}
    for band, m in (('root', (a > 0.5) & (s < 0.15)), ('stem', (a > 0.5) & (s > 0.35) & (s < 0.6)), ('cap', (a > 0.5) & (s >= 0.8))):
        mm = ndimage.binary_dilation(m, iterations=2)
        shifts = np.arange(-6, 6.01, 0.1); cand = [ndimage.shift(src, (0, d), order=1, mode='nearest') for d in shifts]
        ser = []
        for L in frames:
            c = L[y0:y1, x0:x1]
            ser.append(float(shifts[int(np.argmin([((c - cs)[mm] ** 2).mean() for cs in cand]))]))
        ser = np.array(ser)
        w = 2 * math.pi / (per / 1000.0)
        X = np.stack([np.sin(w * t), np.cos(w * t), np.ones_like(t)], 1); co, res, *_ = np.linalg.lstsq(X, ser, rcond=None)
        amp = math.hypot(co[0], co[1]); ph = math.atan2(co[1], co[0])
        fit_r = float(1 - ((ser - X @ co) ** 2).sum() / max(((ser - ser.mean()) ** 2).sum(), 1e-9))
        out[band] = {'px': int(m.sum()), 'ptp_shift_px': round(float(np.ptp(ser)), 2), 'fit_amp_px': round(amp, 2), 'phase_rad': round(ph, 3), 'fit_R2': round(fit_r, 3)}
    if out['stem']['fit_amp_px'] > 0.2 and out['cap']['fit_amp_px'] > 0.2:
        dph = (out['stem']['phase_rad'] - out['cap']['phase_rad'] + math.pi) % (2 * math.pi) - math.pi
        out['cap_lag_ms_from_known_period_sine_fit'] = round(dph / (2 * math.pi) * per, 1)
    R[n] = out
# rocks: dark-area (L* below rock/lava midpoint) inside the ROI over time vs rest; rigid motion preserves it, a ghost/double rim grows it
for n, (x0, y0, x1, y1) in ROCK.items():
    c0 = old0[y0:y1, x0:x1]; thr = 0.5 * (np.percentile(c0, 10) + np.percentile(c0, 90))
    a0 = int((c0 < thr).sum()); areas = [int((L[y0:y1, x0:x1] < thr).sum()) for L in frames]
    R[n] = {'thr_L': round(float(thr), 1), 'dark_px_rest_r3': a0, 'dark_px_min': min(areas), 'dark_px_max': max(areas),
            'k_at_max': int(2 * int(np.argmax(areas)))}
json.dump(R, open(os.path.join(W, 'v3_fungi_rocks.json'), 'w'), indent=1)
print(json.dumps(R))
