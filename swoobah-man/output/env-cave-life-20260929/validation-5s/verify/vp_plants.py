# verotty: rooted pieces on DECODED desktop video vs saved isolated-r3 masks; r3 same-clock decoded = static control
import os, sys, json, math
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from scipy import ndimage
from vcommon import *
G = {}
for n in ('fA', 'fB', 'fE'):
    z = np.load(os.path.join(WORK, 'isolated-r3', 'masks', n + '.npz')); G[n] = {k: z[k] for k in z.files}
fn, fr = {n: [] for n in G}, {n: [] for n in G}
for tag, path, store in (('new', os.path.join(VAL, 'video', 'desktop-full.mp4'), fn), ('r3', os.path.join(MOT, 'video-r3', 'desktop-full.mp4'), fr)):
    stop()
    for f in dec(path, 1568, 846):
        for n, A in G.items():
            x0, y0, x1, y1 = [int(v) for v in A['roi']]; store[n].append(Lstar(f[y0:y1, x0:x1]))
still = rd(os.path.join(LIGHT, 'img-r3', 'board-desktop-C.png'))
SH = np.arange(-5, 5.01, 0.1)
def shift_series(frames, ref, m):
    mm = ndimage.binary_dilation(m, iterations=1); cands = [ndimage.shift(ref, (0, s), order=1, mode='nearest') for s in SH]
    out, res0, resb = [], [], []
    for L in frames:
        e = np.array([((L - c)[mm] ** 2).mean() for c in cands]); j = int(np.argmin(e)); out.append(SH[j]); resb.append(float(e[j])); res0.append(float(e[np.argmin(np.abs(SH))]))
    return np.array(out), np.array(resb), np.array(res0)
def fit(ser, period):
    t = np.arange(len(ser)) / 60.0; w = 2 * math.pi / (period / 1000.0)
    X = np.stack([np.sin(w * t), np.cos(w * t), np.ones_like(t)], 1); c = np.linalg.lstsq(X, ser, rcond=None)[0]
    r2 = 1 - ((ser - X @ c) ** 2).sum() / max(((ser - ser.mean()) ** 2).sum(), 1e-9)
    return math.hypot(c[0], c[1]), math.atan2(c[1], c[0]), r2
R = {}
for n, A in G.items():
    x0, y0, x1, y1 = [int(v) for v in A['roi']]; ref = Lstar(still[y0:y1, x0:x1]); per = float(A['period']); core = A['a'] > 0.5
    anch = A['anchors'] & core
    an_new = max(float(np.abs(fn[n][k] - fr[n][k])[anch].max()) for k in range(len(fn[n]))) if anch.any() else None
    an_vs_still = max(float(np.abs(fn[n][k] - ref)[anch].max()) for k in range(len(fn[n]))) if anch.any() else None
    sa, _, _ = shift_series(fn[n], ref, anch); sa_r3, _, _ = shift_series(fr[n], ref, anch)
    o = {'anchor_px': int(anch.sum()), 'anchor_dec_new_minus_dec_r3_max_absL': round(an_new, 2), 'anchor_dec_new_vs_still_max_absL': round(an_vs_still, 2),
         'anchor_best_shift_px_range_new': [float(sa.min()), float(sa.max())], 'anchor_best_shift_px_range_r3': [float(sa_r3.min()), float(sa_r3.max())]}
    lows = core & (A['s'] > 0.02) & (A['s'] < 0.3)
    if lows.any():
        sl, _, _ = shift_series(fn[n], ref, lows); amp, ph, r2 = fit(sl, per); o['low_stem_s0.02-0.3'] = {'fit_amp_px': round(amp, 2), 'phase': round(ph, 3), 'R2': round(r2, 3)}
    pcs = []
    for i in range(A['pieces'].shape[0]):
        m = A['pieces'][i] & core
        if m.sum() < 8: continue
        s, rb, r0 = shift_series(fn[n], ref, m); _, rb3, _ = shift_series(fr[n], ref, m); amp, ph, r2 = fit(s, per)
        stem = int(A['piece_stem'][i]); ms = core & (A['stem_id'] == stem) & (A['s'] > 0.05) & (A['s'] < 0.5)
        lag = None
        if ms.sum() >= 6:
            ss, _, _ = shift_series(fn[n], ref, ms); a2, p2, _ = fit(ss, per)
            if a2 > 0.15 and amp > 0.15: lag = round(((p2 - ph + math.pi) % (2 * math.pi) - math.pi) / (2 * math.pi) * per, 1)
        pcs.append({'piece': i, 'px': int(m.sum()), 'stem': stem, 'fit_amp_px': round(amp, 2), 'R2': round(r2, 3), 'cap_lag_ms_vs_stem': lag,
                    'residual_after_best_shift_max_L2': round(float(rb.max()), 2), 'r3_static_residual_max_L2': round(float(rb3.max()), 2)})
    o['pieces'] = pcs; R[n] = o
json.dump(R, open(os.path.join(V, 'vp_plants.json'), 'w'), indent=1); print(json.dumps(R, indent=0))
