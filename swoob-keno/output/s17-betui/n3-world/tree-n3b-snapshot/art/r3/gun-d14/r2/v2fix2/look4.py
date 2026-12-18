"""look4: phone, old occluder | new occluder | ids(new: occ green, gun red), frames given (clip ms, fire = 60). 2x"""
import sys, os
import numpy as np
from phonelib import *
OUT = os.path.dirname(os.path.abspath(__file__))
fr = quads('normal_phone'); rows = []
x0, y0, x1, y1 = 100, 190, 400, 380
for t in [float(v) for v in sys.argv[1].split(',')]:
    f = quads('rest_phone')[0] if t < 0 else min(fr, key=lambda q: abs(q['t'] - t))
    a = composite(layers(f, 'old'), muzzle=False); dn = layers(f, 'new'); b = composite(dn, muzzle=False)
    ids = np.zeros_like(a); ids[..., 1] = dn['occ'][..., 3]; ids[..., 0] = dn['gun'][..., 3]
    rows.append(np.hstack([a[y0:y1, x0:x1], np.ones((y1 - y0, 3, 3)), b[y0:y1, x0:x1], np.ones((y1 - y0, 3, 3)), ids[y0:y1, x0:x1]]))
out = np.vstack([np.pad(r, ((0, 3), (0, 0), (0, 0)), constant_values=1) for r in rows])
save(os.path.join(OUT, sys.argv[2]), np.kron(out, np.ones((2, 2, 1))))
