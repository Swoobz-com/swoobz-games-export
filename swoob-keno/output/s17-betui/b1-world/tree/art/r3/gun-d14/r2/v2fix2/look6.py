"""look6: rest, where does the new composite differ from today / from no-occluder? rows: today | new | none | |new-today|x4 | |new-none|x4 ; 3x"""
import os, numpy as np
from phonelib import *
OUT = os.path.dirname(os.path.abspath(__file__))
f = quads('rest_phone')[0]
dn, do, dx = layers(f, 'new'), layers(f, 'old'), layers(f, None)
cn, co, cx = [composite(d, muzzle=False) for d in (dn, do, dx)]
g = dn['gun'][..., 3]
A = dn['occ'][..., 3]
ov = np.argwhere((A > 0) & (g >= 1 / 255)); print('overlap px (float alpha):', ov.tolist(), [(round(float(A[y, x]), 4), round(float(g[y, x]), 4)) for y, x in ov])
sh = dn['shadow'][..., 3]; print('shadow alpha under new occluder (A>0.5): px>0.02', int(((A > .5) & (sh > .02)).sum()), 'max', float(sh[A > .5].max()))
x0, y0, x1, y1 = 100, 250, 400, 370
tiles = [co, cn, cx, np.abs(cn - co) * 4, np.abs(cn - cx) * 4, np.dstack([sh, A, g])]
out = np.vstack([np.pad(t[y0:y1, x0:x1], ((0, 2), (0, 0), (0, 0)), constant_values=1) for t in tiles])
save(os.path.join(OUT, 'look6_rest_diff.png'), np.kron(out, np.ones((2, 2, 1))))
