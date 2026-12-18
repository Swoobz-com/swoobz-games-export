"""plateotty v2fix: isolate the revealed zone at fire+80: full | no shadow slot | shadow alpha x3 | basepatch only; 4x crop."""
import json, os, sys
import numpy as np
from PIL import Image
from rast2 import *
D14 = np.asarray(Image.open(os.path.join(KENO, 'art/r3/backdrop/desktop-d14.png')).convert('RGB')).astype(np.float32) / 255
seq = json.load(open(os.path.join(INSTR, 'numbers_cannon_seq.json')))
rows = []
for g in ('bl', 'br', 'phone'):
    X0, Y0, W, H = seq[g]['window']; view = (1, -1, -X0, -Y0)
    bg = np.zeros((H, W, 3), np.float32) + 0.1
    if g != 'phone':
        bg[:] = 0; sx0, sy0 = max(0, X0), max(0, Y0); sx1, sy1 = min(2752, X0 + W), min(1536, Y0 + H)
        bg[sy0 - Y0:sy1 - Y0, sx0 - X0:sx1 - X0] = D14[sy0:sy1, sx0:sx1]
    rq = quads(f'rest_{g}')[0]['quads']
    rg = raster(rq, view, W, H, only=lambda s: s in ('carriage', 'barrel'))[..., 3]
    f = min(quads(f'normal_{g}'), key=lambda x: abs(x['t'] - 140))
    gun = raster(f['quads'], view, W, H, only=lambda s: s in ('carriage', 'barrel'))[..., 3]
    rev = (rg > 0.5) & (gun < 0.5)
    ys, xs = np.nonzero(rev); y0, y1, x0, x1 = max(0, ys.min() - 20), ys.max() + 20, max(0, xs.min() - 20), xs.max() + 20
    nm = lambda s: s.startswith('muzzle')
    a = over_rgb(bg, raster(f['quads'], view, W, H, skip=nm))
    b = over_rgb(bg, raster(f['quads'], view, W, H, skip=lambda s: nm(s) or s == 'shadow'))
    sh = np.repeat(np.clip(raster(f['quads'], view, W, H, only=lambda s: s == 'shadow')[..., 3:] * 3, 0, 1), 3, -1)
    rows.append(np.hstack([np.pad(i[y0:y1, x0:x1], ((0, 0), (0, 3), (0, 0)), constant_values=1) for i in (a, b, sh)]))
Wm = max(r.shape[1] for r in rows)
out = np.vstack([np.pad(r, ((0, 3), (0, Wm - r.shape[1]), (0, 0)), constant_values=1) for r in rows])
save(os.path.join(HERE, 'iso_look_fire80.png'), np.kron(out, np.ones((3, 3, 1))))
