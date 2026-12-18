"""probe2.py -- geometry-only: which arc family fits the pool (whole core+glow footprint in pool >= 1 px, walk >= 3, actors >= 6)?
Three pre-declared families, each measured once (no tuning loop). Writes evidence/probe2-arcs.json."""
import os, sys
sys.dont_write_bytecode = True
if os.environ.get('PYTHONDONTWRITEBYTECODE') != '1':
    raise SystemExit('set PYTHONDONTWRITEBYTECODE=1')
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lv_common as L
import json, math
import numpy as np
from scipy import ndimage

I3 = L.load_candidate()
X, C = I3.X, I3.C
import livelier as LVm
LVm.install_livelier(I3)
M = C.masks('desktop')
walk = M['route'] | M['lane'] | M['pellets']
d_walk = ndimage.distance_transform_edt(~walk); d_np = ndimage.distance_transform_edt(M['pool'])
HOT = X.HOT['desktop']; d_hot = ndimage.distance_transform_edt(~HOT)
d_act = ndimage.distance_transform_edt(~np.load(L.WORK / 'build-r2' / 'actor-union-desktop-720.npy'))
rf, rr = X.footprint_r(), X.ring_r()
x0s, y0s = C.ERUPT[0]['xy']
fx0, fy0, fx1, fy1 = C.FIXED_CROP
ys2, xs2 = np.nonzero(M['pool'] & (d_np >= rr + 1))
box = [(int(x), int(y)) for y, x in zip(ys2, xs2) if max(fx0, 858) <= x <= min(fx1 - 4, 1222) and fy0 + 4 <= y <= min(fy1 - 4, 490)]
FAM = {'A_wide_planned': dict(angles=[-24, -8, 10, 25], v0=[100, 116, 106, 92]),
       'B_taller_narrower': dict(angles=[-16, -5, 7, 17], v0=[112, 126, 118, 104]),
       'C_tall_mid': dict(angles=[-19, -6, 8, 20], v0=[104, 122, 112, 98])}
out = {}
base = dict(LVm.SP)
for name, f in FAM.items():
    LVm.SP.update(angles=f['angles'], v0=[float(v) for v in f['v0']])
    pts = LVm.path_pts(None, 5.0); off = pts[:, 2:4]
    arcs = {}
    for sp in LVm.spark_list_L(None):
        p = np.array([LVm.spark_pos_L(sp, t / 1000, 1.0) for t in np.arange(0, sp['life'] + 1, 5.0)])
        arcs[sp['i']] = [round(-float(p[:, 1].min()), 1), round(float(p[np.argmin(p[:, 1]), 0]), 1)]
    ok = []
    for x, y in box:
        co = np.stack([y + off[:, 1], x + off[:, 0]])
        m = {'walk': float(ndimage.map_coordinates(d_walk, co, order=1).min()) - rf, 'np': float(ndimage.map_coordinates(d_np, co, order=1).min()) - rf,
             'act': float(ndimage.map_coordinates(d_act, co, order=1).min()) - rf, 'ring_np': float(d_np[y, x]) - rr, 'ring_hot': float(d_hot[y, x]) - rr}
        if m['walk'] >= 3 and m['np'] >= 1 and m['act'] >= 6 and m['ring_np'] >= 1:
            hot_hits = int((ndimage.map_coordinates(d_hot, co, order=1) < rf).sum())
            ok.append((hot_hits, round(math.hypot(x - x0s, y - y0s), 1), x, y, {k: round(v, 2) for k, v in m.items()}))
    ok.sort()
    out[name] = {'apex_up_px_and_x': arcs, 'feasible_sites': len(ok), 'best_by_fewest_hot_path_samples': ok[:5], 'path_samples': len(off)}
LVm.SP.update(base)
(L.LV / 'evidence' / 'probe2-arcs.json').write_text(json.dumps(out, indent=1, default=float), encoding='utf8')
print(json.dumps(out, indent=1, default=float))
