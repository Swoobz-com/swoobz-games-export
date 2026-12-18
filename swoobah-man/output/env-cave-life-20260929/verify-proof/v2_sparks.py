import os, sys, json, math
sys.dont_write_bytecode = True
import numpy as np
from scipy import ndimage
W = os.path.dirname(os.path.abspath(__file__))
E = np.load(os.path.join(W, 'E1_dL.npy'))          # (300, H, W) L*(new) - L*(r3) in window x0=1108,y0=317
sx, sy = 1126 - 1108, 363 - 317
PHI = (math.sqrt(5) - 1) / 2
ang = [-16, -4, 9, 20]; v0 = [62, 70, 58, 66]
R = {'sparks': []}
for i in range(4):
    life = 1100 + 300 * ((i * PHI + 0.3) % 1.0); tl = 1050 + 35 * i
    vis3, vis6, rows = None, None, []
    for k in range(300):
        tau = k * 1000 / 60 - 1500 - tl
        if tau < 0 or tau >= life: continue
        q = (1 - math.exp(-2.3 * tau / 1000)) / 2.3
        px, py = sx + v0[i] * math.sin(math.radians(ang[i])) * q, sy - v0[i] * math.cos(math.radians(ang[i])) * q
        ix, iy = int(round(px)), int(round(py))
        patch = E[k, max(0, iy - 1):iy + 2, max(0, ix - 1):ix + 2]
        pk = float(patch.max())
        rows.append((k, round(tau), round(sy - py, 2), round(pk, 1)))
        if pk > 3: vis3 = (round(tau), round(sy - py, 2))
        if pk > 6: vis6 = (round(tau), round(sy - py, 2))
    R['sparks'].append({'i': i, 'life_ms': round(life), 'authored_rise_at_death_px': rows[-1][2], 'last_visible_dL>3 (tau_ms, rise_px)': vis3,
                        'last_visible_dL>6': vis6, 'samples_every_6th (k,tau,rise,peak_dL)': rows[::6]})
# distinct emitted peaks beyond the burst ring
cnt = []
for k in range(300):
    d = E[k]; mx = ndimage.maximum_filter(d, 3)
    ys, xs = np.nonzero((d == mx) & (d > 3))
    far = [(x, y) for x, y in zip(xs, ys) if math.hypot(x - sx, y - sy) > 7.5]
    cnt.append(len(far))
R['max_distinct_peaks_dL>3_beyond_7.5px'] = int(max(cnt)); R['frames_with>=3_peaks'] = int(sum(c >= 3 for c in cnt)); R['frames_with>=4'] = int(sum(c >= 4 for c in cnt))
# neighbour separation of predicted centres at tau=300,600 ms
def pos(i, tau):
    q = (1 - math.exp(-2.3 * tau / 1000)) / 2.3
    return v0[i] * math.sin(math.radians(ang[i])) * q, -v0[i] * math.cos(math.radians(ang[i])) * q
for t in (300, 600, 900):
    p = [pos(i, t) for i in range(4)]
    R['neighbour_sep_px_tau%d' % t] = [round(math.hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]), 2) for i in range(3)]
json.dump(R, open(os.path.join(W, 'v2_sparks.json'), 'w'), indent=1)
print(json.dumps(R, indent=0))
