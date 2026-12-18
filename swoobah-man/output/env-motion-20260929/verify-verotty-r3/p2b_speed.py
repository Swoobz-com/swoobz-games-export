"""P2b: phase speed per pool at a harmonic that belongs to exactly one wave and not to the vein warp (warp runs at P1)."""
import json
import numpy as np
from scipy import ndimage
from vm_common import *
M = masks(); S = 2
Dg = np.load(HERE / '_Dgrid.npy', mmap_mode='r')
setup = json.loads((WORK / 'build-r2' / 'setup.json').read_text())
PP = setup['pools']
lbl, n = ndimage.label(M['pool'], np.ones((3, 3))); lbg = lbl[::S, ::S]
er = ndimage.binary_erosion(M['pool'][::S, ::S], iterations=3)
out = []
for pid in range(1, n + 1):
    p = PP.get(str(pid))
    if p is None or p['P2'] == p['P1'] or p['P2'] == p.get('Pw'):
        continue
    m = (lbg == pid) & er
    if m.sum() < 400:
        continue
    ys, xs = np.nonzero(m)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    blk = np.asarray(Dg[:, y0:y1, x0:x1], np.float32)
    f = 1 / p['P2']; ki = int(round(f * NF / FPS))
    z = (np.fft.rfft(blk - blk.mean(0), axis=0) * 2 / NF)[ki]
    gy, gx = np.gradient(z)
    amp = np.abs(z)
    kx = np.imag(np.conj(z) * gx) / np.maximum(amp ** 2, 1e-9); ky = np.imag(np.conj(z) * gy) / np.maximum(amp ** 2, 1e-9)
    km = np.hypot(kx, ky) / S
    mm = m[y0:y1, x0:x1] & (amp > 0.3)
    if mm.sum() < 100:
        continue
    v = 2 * np.pi * f / km[mm]
    out.append({'pool': pid, 'P2': p['P2'], 'design_px_s': round(p['lam2'] / p['P2'], 2), 'median_px_s': round(float(np.median(v)), 2),
                'p90_px_s': round(float(np.quantile(v, .9)), 2), 'wavelength_px': round(float(np.median(2 * np.pi / km[mm])), 1), 'n': int(mm.sum())})
res = {'per_pool_wave2': out, 'max_median_px_s': max(o['median_px_s'] for o in out), 'max_p90_px_s': max(o['p90_px_s'] for o in out)}
res['max_median_pct_vh_s'] = round(res['max_median_px_s'] / 846 * 100, 3)
(HERE / 'p2b-speed.json').write_text(json.dumps(res, indent=1)); print(json.dumps({k: v for k, v in res.items() if k != 'per_pool_wave2'})); print(out[:8])
