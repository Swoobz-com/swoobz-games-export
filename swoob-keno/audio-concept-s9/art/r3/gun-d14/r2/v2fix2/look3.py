"""look3: phone frames t=clip ms (fire = t 60). rows per frame: composite with current occluder | composite WITHOUT occluder | ids. bastion-local crop, 3x"""
import os, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'v2fix', 'instr'))
from rast2 import *
OUT = os.path.dirname(os.path.abspath(__file__))
fr = quads('normal_phone'); ts = [float(t) for t in sys.argv[1].split(',')]
x0, y0, x1, y1 = 100, 190, 400, 380
rows = []
for t in ts:
    f = min(fr, key=lambda q: abs(q['t'] - t))
    a = over_rgb(np.zeros((506, 540, 3)) + .1, raster(f['quads'], (1, -1, 0, 0), 540, 506, skip=lambda s: s.startswith('muzzle')))
    b = over_rgb(np.zeros((506, 540, 3)) + .1, raster(f['quads'], (1, -1, 0, 0), 540, 506, skip=lambda s: s.startswith('muzzle') or s == 'occluder'))
    ids = np.zeros_like(a)
    ids[..., 1] = raster(f['quads'], (1, -1, 0, 0), 540, 506, only=lambda s: s == 'occluder')[..., 3]
    ids[..., 0] = raster(f['quads'], (1, -1, 0, 0), 540, 506, only=lambda s: s in ('carriage', 'barrel'))[..., 3]
    rows.append(np.hstack([a[y0:y1, x0:x1], np.ones((y1 - y0, 3, 3)), b[y0:y1, x0:x1], np.ones((y1 - y0, 3, 3)), ids[y0:y1, x0:x1]]))
out = np.vstack([np.pad(r, ((0, 3), (0, 0), (0, 0)), constant_values=1) for r in rows])
save(os.path.join(OUT, sys.argv[2]), np.kron(out, np.ones((2, 2, 1))))
