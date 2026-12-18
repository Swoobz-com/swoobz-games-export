"""plateotty v2fix: the floor plate itself (no shadow) with rest-footprint (cyan) and revealed-at-fire+80 (red) outlines; 3x."""
import json, os, sys
import numpy as np, cv2
from PIL import Image
from rast2 import *
seq = json.load(open(os.path.join(INSTR, 'numbers_cannon_seq.json')))
g = sys.argv[1]; slot = 'bastion' if g == 'phone' else 'basepatch'
X0, Y0, W, H = seq[g]['window']; view = (1, -1, -X0, -Y0)
rq = quads(f'rest_{g}')[0]['quads']
q = [q for q in rq if q['slot'] == slot][0]; v = q['verts']
px, py = int(round(min(v[0::2]) - X0)), int(round(min(-y for y in v[1::2]) - Y0))
P = np.asarray(Image.open(PLATE_PATHS[slot + '_bl' if g == 'phone' else f'{slot}_{g}']).convert('RGBA')).astype(np.float32) / 255
h, w = P.shape[:2]
rg = raster(rq, view, W, H, only=lambda s: s in ('carriage', 'barrel'))[..., 3][py:py + h, px:px + w]
f = min(quads(f'normal_{g}'), key=lambda x: abs(x['t'] - 140))
gun = raster(f['quads'], view, W, H, only=lambda s: s in ('carriage', 'barrel'))[..., 3][py:py + h, px:px + w]
rev = ((rg > 0.5) & (gun < 0.5)).astype(np.uint8)
img = P[..., :3] * P[..., 3:] + 0.2 * (1 - P[..., 3:])
for m, col in (((rg > 0.5).astype(np.uint8), (0, 1, 1)), (rev, (1, 0, 0))):
    e = m - cv2.erode(m, np.ones((3, 3), np.uint8)); img[e > 0] = col
if g == 'phone':
    ys, xs = np.nonzero(rg > 0.01); img = img[max(0, ys.min() - 30):ys.max() + 30, max(0, xs.min() - 30):xs.max() + 30]
save(os.path.join(HERE, f'plate_look_{g}.png'), np.kron(img, np.ones((3, 3, 1))))
