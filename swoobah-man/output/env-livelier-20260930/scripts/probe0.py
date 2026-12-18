"""probe0.py -- read-only inspection of the frozen candidate assets (numbers for DELTA.md). Writes only evidence/probe0.json."""
import os, sys
sys.dont_write_bytecode = True
if os.environ.get('PYTHONDONTWRITEBYTECODE') != '1':
    raise SystemExit('set PYTHONDONTWRITEBYTECODE=1')
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lv_common as L
import json, time
import numpy as np
from scipy import ndimage

t0 = time.time()
H = L.hash_all()
print('candidate hash', L.candidate_hash(H), 'n', len(H))
I3 = L.load_candidate()
X, C, M1, B2 = I3.X, I3.C, I3.M1, I3.B2
cave = C.Cave('desktop')
res = {'candidate_hash': L.candidate_hash(H)}
A = cave.fungi['fE']
res['fE'] = {'roi': A.roi, 'amp': A.P['amp'], 'lag': A.P['lag'], 'period': A.P['period'], 'h': A.h, 'n_stems': A.n_stems,
             'pieces': [], 'hole_px': int(A.hole.sum())}
for q, (m, sid) in enumerate(A.pieces):
    ys, xs = np.nonzero(m)
    res['fE']['pieces'].append({'q': q, 'px': int(m.sum()), 'stem': sid, 's': round(float(A.s[m].mean()), 3), 'bbox': [int(xs.min() + A.roi[0]), int(ys.min() + A.roi[1]),
                                int(xs.max() + A.roi[0]), int(ys.max() + A.roi[1])]})
ts = np.arange(0, 8000, 8000 / 120)
for q, (m, sid) in enumerate(A.pieces):
    xs_ = [float(X.fungus_disp2(A, t)[0][m].mean()) for t in ts]
    res['fE']['pieces'][q]['pp_px'] = round(max(xs_) - min(xs_), 2)
# free space round fE for a larger hole: distance to blocked
M = C.masks('desktop')
blocked = C.walk_block('desktop', M)
x0, y0, x1, y1 = A.roi
d_blk = ndimage.distance_transform_edt(~blocked)[y0:y1, x0:x1]
res['fE']['min_dist_core_to_blocked'] = round(float(d_blk[A.core].min()), 1)
for name, R in cave.rocks.items():
    ys, xs = np.nonzero(R.comp)
    res.setdefault('rocks', {})[name] = {'roi': R.roi, 'comp_px': int(R.comp.sum()), 'w': int(np.ptp(xs) + 1), 'h': int(np.ptp(ys) + 1), 'c': [round(R.c[1] + R.roi[0], 1), round(R.c[0] + R.roi[1], 1)],
                                          'hole_px': int(R.hole.sum()), 'P': R.P}
Pm = cave.plume
X0, Y0, X1, Y1 = Pm.roi
res['P1'] = {'roi': Pm.roi, 'bake_alpha_sum': round(float(Pm.al.sum()), 1), 'bake_px_a>0.1': int((Pm.al > 0.1).sum()), 'bake_px_a>0.3': int((Pm.al > 0.3).sum()),
             'bake_max': round(float(Pm.al.max()), 3), 'hole_px': int(Pm.hole.sum())}
ys, xs = np.nonzero(Pm.al > 0.1)
res['P1']['bake_bbox_a>0.1'] = [int(xs.min() + X0), int(ys.min() + Y0), int(xs.max() + X0), int(ys.max() + Y0)]
rows = {}
for y in range(0, Pm.al.shape[0], 4):
    r = Pm.al[y]
    if (r > 0.1).any():
        xx = np.nonzero(r > 0.1)[0]
        rows[int(y + Y0)] = [int(xx.min() + X0), int(xx.max() + X0), round(float(r.max()), 2)]
res['P1']['rows_a>0.1'] = rows
# current wisp alpha at a few clocks
for t in (0, 1000, 2500, 4000):
    al, _ = C.plume_alpha(Pm, float(t))
    res['P1']['r3_wisp_alpha_sum_t%d' % t] = round(float(al.sum()), 1)
res['E1'] = {'xy': C.ERUPT[0]['xy'], 't0': C.ERUPT[0]['t0'], 'EV': {k: v for k, v in C.EV.items()}, 'angles': C.ERUPT[0]['angles'], 'v0': C.ERUPT[0]['v0']}
res['s'] = round(time.time() - t0, 1)
(L.LV / 'evidence' / 'probe0.json').write_text(json.dumps(res, indent=1, default=float), encoding='utf8')
print(json.dumps(res, indent=1, default=float))
