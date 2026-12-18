import os, sys, math, json
sys.dont_write_bytecode = True
import importlib.util
from pathlib import Path
W = Path(__file__).resolve().parents[1]
sys.argv = ['x']
s = importlib.util.spec_from_file_location('c2', W / 'build-cave-life-r2.py'); c2 = importlib.util.module_from_spec(s); s.loader.exec_module(c2)
import numpy as np
from scipy import ndimage
C = c2.C
M = C.masks('desktop')
walk = M['route'] | M['lane'] | M['pellets']
d_walk = ndimage.distance_transform_edt(~walk); d_np = ndimage.distance_transform_edt(M['pool']); d_hot = ndimage.distance_transform_edt(~c2.HOT['desktop'])
d_act = ndimage.distance_transform_edt(~np.load(c2.BUILD / 'actor-union-desktop-720.npy'))
E0 = dict(c2.R1P['ERUPT'][0], angles=c2.E2_ANGLES, v0=c2.E2_V0)
off = c2.path_offsets(E0)[::5]
c2.EV2.update(glow_sigma=1.5, glow_a=0.20, burst_r=(3.5, 6.0)); rf, rr = c2.footprint_r(), c2.ring_r(); print('rf', rf, 'rr', rr)
ys, xs = np.nonzero(M['pool'] & (d_np >= rr + 1) & (d_hot >= rr + 2))
res = []
for y, x in zip(ys[::2], xs[::2]):
    co = np.stack([y + off[:, 1], x + off[:, 0]])
    m = dict(hot=ndimage.map_coordinates(d_hot, co, order=1).min() - rf, walk=ndimage.map_coordinates(d_walk, co, order=1).min() - rf,
             nonpool=ndimage.map_coordinates(d_np, co, order=1).min() - rf, act=ndimage.map_coordinates(d_act, co, order=1).min() - rf)
    ok = m['hot'] >= 2 and m['walk'] >= 3 and m['nonpool'] >= 1 and m['act'] >= 6
    res.append((ok, int(x), int(y), {k: round(float(v), 1) for k, v in m.items()}))
okl = [r for r in res if r[0]]
print('ring-feasible centres', len(res), 'fully feasible', len(okl))
x0, y0 = E0['xy']
okl.sort(key=lambda r: math.hypot(r[1] - x0, r[2] - y0))
for r in okl[:12]: print(r, 'phone' if 858 <= r[1] <= 1222 and r[2] <= 490 else '', round(math.hypot(r[1]-x0, r[2]-y0),1))
res.sort(key=lambda r: -min(r[3]['hot'], 5))
print('best hot margins overall:', res[:5])
print('--- phone-visible / fixed-crop region, all constraints except hotspot; ranked by hotspot margin')
cand = []
ys, xs = np.nonzero(M['pool'] & (d_np >= rr + 1))
for y, x in zip(ys, xs):
    if not (858 <= x <= 1222 and 30 <= y <= 480):
        continue
    co = np.stack([y + off[:, 1], x + off[:, 0]])
    m = dict(hot=ndimage.map_coordinates(d_hot, co, order=1).min() - rf, walk=ndimage.map_coordinates(d_walk, co, order=1).min() - rf,
             nonpool=ndimage.map_coordinates(d_np, co, order=1).min() - rf, act=ndimage.map_coordinates(d_act, co, order=1).min() - rf,
             ring_hot=d_hot[y, x] - rr)
    if m['walk'] >= 3 and m['nonpool'] >= 3 and m['act'] >= 6 and 996 <= x <= 1356 and 44 <= y <= 436:
        cand.append((round(float(min(m['hot'], m['ring_hot'])), 2), int(x), int(y), {k: round(float(v), 1) for k, v in m.items()}))
cand.sort(key=lambda r: -r[0])
print(len(cand)); [print(c) for c in cand[:10]]
