"""probe1.py -- variant-only local checks before the 10 s run: E1 site/clearance for the NEW arcs, fE/rock/steam numbers,
decisive 1x keyframes. Writes evidence/probe1.json, evidence/e1-site-livelier.json, media/keyframes/probe-*.png only."""
import os, sys
sys.dont_write_bytecode = True
if os.environ.get('PYTHONDONTWRITEBYTECODE') != '1':
    raise SystemExit('set PYTHONDONTWRITEBYTECODE=1')
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lv_common as L
import json, math, time
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

t0 = time.time()
I3 = L.load_candidate()
X, C, M1, B2 = I3.X, I3.C, I3.M1, I3.B2
import livelier as LVm
LVm.install_livelier(I3)
EVD = L.LV / 'evidence'; KF = L.LV / 'media' / 'keyframes'
res = {}

# ---------------------------------------------------------------- E1 site search with the new arcs
M = C.masks('desktop')
walk = M['route'] | M['lane'] | M['pellets']
d_walk = ndimage.distance_transform_edt(~walk)
d_np = ndimage.distance_transform_edt(M['pool'])
d_hot = ndimage.distance_transform_edt(~X.HOT['desktop'])
U = np.load(L.WORK / 'build-r2' / 'actor-union-desktop-720.npy')
d_act = ndimage.distance_transform_edt(~U)
pts = LVm.path_pts(None, 5.0)
off = pts[:, 2:4]
rf, rr = X.footprint_r(), X.ring_r()
x0s, y0s = C.ERUPT[0]['xy']


def margins(x, y):
    co = np.stack([y + off[:, 1], x + off[:, 0]])
    return {'hot': float(ndimage.map_coordinates(d_hot, co, order=1).min()) - rf,
            'walk': float(ndimage.map_coordinates(d_walk, co, order=1).min()) - rf,
            'nonpool_incl_boulders': float(ndimage.map_coordinates(d_np, co, order=1).min()) - rf,
            'actor_all_720': float(ndimage.map_coordinates(d_act, co, order=1).min()) - rf,
            'ring_hot': float(d_hot[int(y), int(x)]) - rr, 'ring_nonpool': float(d_np[int(y), int(x)]) - rr}


res['e1_current_site_with_new_arcs'] = {k: round(v, 2) for k, v in margins(x0s, y0s).items()}
fx0, fy0, fx1, fy1 = C.FIXED_CROP
cands = []
ys_, xs_ = np.nonzero(M['pool'] & (d_np >= rr + 1))
for y, x in zip(ys_, xs_):
    if not (max(fx0, 858) <= x <= min(fx1 - 4, 1222) and fy0 + 4 <= y <= min(fy1 - 4, 490)):
        continue
    m = margins(x, y)
    if m['walk'] >= 3 and m['actor_all_720'] >= 6 and m['ring_nonpool'] >= 1:
        cands.append((int(x), int(y), m))
res['e1_candidates_walk3_actor6'] = len(cands)
strict = [c for c in cands if c[2]['nonpool_incl_boulders'] >= 3]
res['e1_candidates_plus_nonpool3'] = len(strict)
pool1 = [c for c in cands if c[2]['nonpool_incl_boulders'] >= 1]
res['e1_candidates_plus_nonpool1'] = len(pool1)


def pick(lst):
    if not lst:
        return None
    good = [c for c in lst if min(c[2]['hot'], c[2]['ring_hot']) >= 1.71]
    if good:
        return min(good, key=lambda c: math.hypot(c[0] - x0s, c[1] - y0s))
    return max(lst, key=lambda c: min(c[2]['hot'], c[2]['ring_hot']))


site = pick(strict) or pick(pool1)
if site is None:
    res['e1_site'] = 'NONE feasible'
else:
    res['e1_site'] = {'xy': [site[0], site[1]], 'moved_px_from_r2': round(math.hypot(site[0] - x0s, site[1] - y0s), 2),
                      'margins_px': {k: round(v, 2) for k, v in site[2].items()}, 'rule': 'nonpool>=3 if any else >=1; hotspot>=1.71 nearest r2 site else max hot'}
    # top-10 by distance for the record
    near = sorted(strict or pool1, key=lambda c: math.hypot(c[0] - x0s, c[1] - y0s))[:8]
    res['e1_nearest_feasible'] = [[c[0], c[1], {k: round(v, 1) for k, v in c[2].items()}] for c in near]
# arc numbers
arc = {}
for sp in LVm.spark_list_L(None):
    ts = np.arange(0, sp['life'] + 1, 5.0)
    p = np.array([LVm.spark_pos_L(sp, t / 1000, 1.0) for t in ts])
    ia = int(np.argmin(p[:, 1]))
    arc[sp['i']] = {'apex_up_px': round(-float(p[ia, 1]), 1), 'apex_ms': float(ts[ia]), 'x_at_apex': round(float(p[ia, 0]), 1),
                    'x_end': round(float(p[-1, 0]), 1), 'up_end': round(-float(p[-1, 1]), 1), 'life_ms': sp['life']}
res['arcs'] = arc
print(json.dumps(res, indent=1))
(EVD / 'probe1-site.json').write_text(json.dumps(res, indent=1, default=float), encoding='utf8')
print('site stage', round(time.time() - t0, 1), 's', flush=True)

# ---------------------------------------------------------------- feasibility vs travel scale (the arcs scaled about the site)
fx = {}
ys2, xs2 = np.nonzero(M['pool'] & (d_np >= rr + 1))
box = [(int(x), int(y)) for y, x in zip(ys2, xs2) if max(fx0, 858) <= x <= min(fx1 - 4, 1222) and fy0 + 4 <= y <= min(fy1 - 4, 490)]
off0 = off.copy()
for rule in ('pool_nonpool1', 'air_hot0', 'air_hotmax'):
    best = None
    for sc in (1.0, 0.9, 0.8, 0.7, 0.6, 0.5):
        off = off0 * sc
        ok = []
        for x, y in box:
            m = margins(x, y)
            if m['walk'] < 3 or m['actor_all_720'] < 6 or m['ring_nonpool'] < 1:
                continue
            if rule == 'pool_nonpool1' and m['nonpool_incl_boulders'] < 1:
                continue
            if rule == 'air_hot0' and min(m['hot'], m['ring_hot']) < 0:
                continue
            ok.append((x, y, m))
        if ok:
            c = max(ok, key=lambda c: min(c[2]['hot'], c[2]['ring_hot']))
            best = {'scale': sc, 'n': len(ok), 'best_hot_site': [c[0], c[1]], 'margins': {k: round(v, 2) for k, v in c[2].items()}}
            break
    fx[rule] = best
off = off0
print(json.dumps(fx, indent=1))
res['feasibility_by_scale'] = fx
(EVD / 'probe1-site.json').write_text(json.dumps(res, indent=1, default=float), encoding='utf8')
