"""plateotty v2fix: 3x crop of the displayed composite around the revealed floor, rest | fire+80 | fire+200, per gun."""
import json, os, sys
import numpy as np, cv2
from PIL import Image
from rast2 import *
D14 = np.asarray(Image.open(os.path.join(KENO, 'art/r3/backdrop/desktop-d14.png')).convert('RGB')).astype(np.float32) / 255
seq = json.load(open(os.path.join(INSTR, 'numbers_cannon_seq.json')))
tag = sys.argv[1] if len(sys.argv) > 1 else 'x'
gs = sys.argv[2].split(',') if len(sys.argv) > 2 else ['bl', 'br', 'phone']
rows = []
for g in gs:
    X0, Y0, W, H = seq[g]['window']; view = (1, -1, -X0, -Y0)
    bg = np.zeros((H, W, 3), np.float32) + 0.1
    if g != 'phone':
        bg[:] = 0; sx0, sy0 = max(0, X0), max(0, Y0); sx1, sy1 = min(2752, X0 + W), min(1536, Y0 + H)
        bg[sy0 - Y0:sy1 - Y0, sx0 - X0:sx1 - X0] = D14[sy0:sy1, sx0:sx1]
    rest = quads(f'rest_{g}')[0]
    rg = raster(rest['quads'], view, W, H, only=lambda s: s in ('carriage', 'barrel'))[..., 3] > 0.5
    ys, xs = np.nonzero(rg); y0, y1, x0, x1 = max(0, ys.min() - 25), ys.max() + 25, max(0, xs.min() - 25), xs.max() + 25
    ims = [over_rgb(bg, raster(rest['quads'], view, W, H))[y0:y1, x0:x1]]
    for tt in (80, 200):
        f = min(quads(f'normal_{g}'), key=lambda x: abs(x['t'] - 60 - tt))
        ims.append(over_rgb(bg, raster(f['quads'], view, W, H, skip=lambda s: s.startswith('muzzle')))[y0:y1, x0:x1])
    rows.append(np.hstack([np.pad(i, ((0, 0), (0, 3), (0, 0)), constant_values=1) for i in ims]))
Wm = max(r.shape[1] for r in rows)
out = np.vstack([np.pad(r, ((0, 3), (0, Wm - r.shape[1]), (0, 0)), constant_values=1) for r in rows])
k = int(os.environ.get('ZOOM', 2))
save(os.path.join(HERE, f'look_crop_{tag}.png'), np.kron(out, np.ones((k, k, 1))))
