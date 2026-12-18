"""look5: 6x zoom, bastion-local x0..x1,y0..y1: rest new composite | occ alpha contour (green) + gun alpha>0 (red) over it; frames"""
import sys, os
import numpy as np, cv2
from PIL import Image, ImageDraw
from phonelib import *
OUT = os.path.dirname(os.path.abspath(__file__))
X0, X1, Y0, Y1, Z = 120, 260, 285, 345, 6
fr = quads('normal_phone'); rows = []
for t in [float(v) for v in sys.argv[1].split(',')]:
    f = quads('rest_phone')[0] if t < 0 else min(fr, key=lambda q: abs(q['t'] - t))
    d = layers(f, sys.argv[3] if len(sys.argv) > 3 else 'new'); c = composite(d, muzzle=False)
    ov = c.copy()
    e = cv2.morphologyEx((d['occ'][..., 3] > .5).astype(np.uint8), cv2.MORPH_GRADIENT, np.ones((2, 2), np.uint8)) > 0
    g = cv2.morphologyEx((d['gun'][..., 3] > 0).astype(np.uint8), cv2.MORPH_GRADIENT, np.ones((2, 2), np.uint8)) > 0
    ov[g] = (1, 0, 0); ov[e] = (0, 1, 0)
    rows.append(np.hstack([c[Y0:Y1, X0:X1], np.ones((Y1 - Y0, 1, 3)), ov[Y0:Y1, X0:X1]]))
out = np.vstack([np.pad(r, ((0, 1), (0, 0), (0, 0)), constant_values=1) for r in rows])
save(os.path.join(OUT, sys.argv[2]), np.kron(out, np.ones((Z, Z, 1))))
