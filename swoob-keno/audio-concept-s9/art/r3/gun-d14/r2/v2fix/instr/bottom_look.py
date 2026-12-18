"""plateotty v2fix: the pale strip under the front wheel at recoil. rows = rest | fire+80; cols = full | slot ids
(basepatch/bastion=blue, occluder=green, gun=red, d14/bg=black) ; bottom 90 px of the gun window, 4x."""
import json, os
import numpy as np
from PIL import Image
from rast2 import *
D14 = np.asarray(Image.open(os.path.join(KENO, 'art/r3/backdrop/desktop-d14.png')).convert('RGB')).astype(np.float32) / 255
seq = json.load(open(os.path.join(INSTR, 'numbers_cannon_seq.json')))
rows = []
for g in ('bl', 'br', 'phone'):
    slot = 'bastion' if g == 'phone' else 'basepatch'
    X0, Y0, W, H = seq[g]['window']; view = (1, -1, -X0, -Y0)
    bg = np.zeros((H, W, 3), np.float32) + 0.1
    if g != 'phone':
        bg[:] = 0; sx0, sy0 = max(0, X0), max(0, Y0); sx1, sy1 = min(2752, X0 + W), min(1536, Y0 + H)
        bg[sy0 - Y0:sy1 - Y0, sx0 - X0:sx1 - X0] = D14[sy0:sy1, sx0:sx1]
    rq = quads(f'rest_{g}')[0]['quads']
    rg = raster(rq, view, W, H, only=lambda s: s in ('carriage', 'barrel'))[..., 3]
    ys, xs = np.nonzero(rg > 0.5); y1 = ys.max() + 12; y0 = y1 - 80; x0, x1 = xs.min() - 10, xs.max() + 10
    out = []
    for f in (quads(f'rest_{g}')[0], min(quads(f'normal_{g}'), key=lambda x: abs(x['t'] - 140))):
        full = over_rgb(bg, raster(f['quads'], view, W, H, skip=lambda s: s.startswith('muzzle')))
        ids = np.zeros_like(full)
        ids[..., 2] = raster(f['quads'], view, W, H, only=lambda s: s == slot)[..., 3]
        ids[..., 1] = raster(f['quads'], view, W, H, only=lambda s: s == 'occluder')[..., 3]
        ids[..., 0] = raster(f['quads'], view, W, H, only=lambda s: s in ('carriage', 'barrel'))[..., 3]
        out.append(np.hstack([full[y0:y1, x0:x1], np.ones((80, 3, 3)), ids[y0:y1, x0:x1]]))
    rows.append(np.vstack([out[0], np.ones((3, out[0].shape[1], 3)), out[1]]))
Wm = max(r.shape[1] for r in rows)
out = np.vstack([np.pad(r, ((0, 6), (0, Wm - r.shape[1]), (0, 0)), constant_values=1) for r in rows])
save(os.path.join(HERE, 'bottom_look.png'), np.kron(out, np.ones((3, 3, 1))))
