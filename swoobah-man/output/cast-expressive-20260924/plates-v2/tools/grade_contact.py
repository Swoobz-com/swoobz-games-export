import sys, os, numpy as np
from PIL import Image
from plib import *
from thief_lib import load_set, compose, SRC_SET
from grade_stats import to45, live
sets = [('live', None), ('clay', SRC_SET)] + [(os.path.basename(p), p) for p in sys.argv[2:]]
BG = np.array([97, 44, 65, 255.0])   # the lane stone #612c41
rows = []
for view in ('front', 'left', 'back'):
    big, small = [], []
    for n, f in sets:
        if f is None: g = to45(live(view)); pl = resize_rgba(g, (g.shape[1] * 5, g.shape[0] * 5), Image.LANCZOS)
        else:
            V, P = load_set(f, view); cv, _ = compose(V, P); g = to45(cv); pl = to45(cv, 225)
        t = np.zeros((240, 200, 4)); t[...] = BG; h, w = pl.shape[:2]; t[240 - h - 8:240 - 8, 100 - w // 2:100 - w // 2 + w] = over(t[240 - h - 8:240 - 8, 100 - w // 2:100 - w // 2 + w], pl)
        big.append(t)
        s = np.zeros((52, 50, 4)); s[...] = BG; h, w = g.shape[:2]; s[52 - h - 3:52 - 3, 25 - w // 2:25 - w // 2 + w] = over(s[52 - h - 3:52 - 3, 25 - w // 2:25 - w // 2 + w], g)
        small.append(np.kron(s, np.ones((4, 4, 1)))[:240, :200])
    rows.append(np.concatenate(big, 1)); rows.append(np.concatenate(small, 1))
im = np.concatenate(rows, 0)[..., :3]
Image.fromarray(np.clip(im, 0, 255).astype(np.uint8)).save(sys.argv[1]); print(im.shape, [n for n, _ in sets])
