"""plateotty v2fix: locate the dark ragged patch in the revealed zone at fire+80 (no shadow slot) and say which plate px /
which edit class they are in (E = rest gun alpha>=.999 & plate alpha>=.98; ramp; outside E)."""
import json, os
import numpy as np, cv2
from PIL import Image
from skimage.color import rgb2lab
from rast2 import *
D14 = np.asarray(Image.open(os.path.join(KENO, 'art/r3/backdrop/desktop-d14.png')).convert('RGB')).astype(np.float32) / 255
seq = json.load(open(os.path.join(INSTR, 'numbers_cannon_seq.json')))
for g in ('bl', 'br', 'phone'):
    slot = 'bastion' if g == 'phone' else 'basepatch'
    X0, Y0, W, H = seq[g]['window']; view = (1, -1, -X0, -Y0)
    bg = np.zeros((H, W, 3), np.float32) + 0.1
    if g != 'phone':
        bg[:] = 0; sx0, sy0 = max(0, X0), max(0, Y0); sx1, sy1 = min(2752, X0 + W), min(1536, Y0 + H)
        bg[sy0 - Y0:sy1 - Y0, sx0 - X0:sx1 - X0] = D14[sy0:sy1, sx0:sx1]
    rq = quads(f'rest_{g}')[0]['quads']
    q = [q for q in rq if q['slot'] == slot][0]; v = q['verts']
    px, py = int(round(min(v[0::2]) - X0)), int(round(min(-y for y in v[1::2]) - Y0))
    rg = raster(rq, view, W, H, only=lambda s: s in ('carriage', 'barrel'))[..., 3]
    f = min(quads(f'normal_{g}'), key=lambda x: abs(x['t'] - 140))
    gun = raster(f['quads'], view, W, H, only=lambda s: s in ('carriage', 'barrel'))[..., 3]
    occ = raster(f['quads'], view, W, H, only=lambda s: s == 'occluder')[..., 3]
    bp = raster(f['quads'], view, W, H, only=lambda s: s == slot)[..., 3]
    rev = (rg > 0.5) & (gun < 0.5) & (occ < 0.5)
    img = over_rgb(bg, raster(f['quads'], view, W, H, skip=lambda s: s.startswith('muzzle') or s == 'shadow'))
    L = rgb2lab(np.clip(img, 0, 1))[..., 0]
    med = cv2.medianBlur(np.clip(L * 2.55, 0, 255).astype(np.uint8), 31).astype(np.float32) / 2.55
    dark = rev & (L < med - 6)
    ys, xs = np.nonzero(dark)
    E_in = (rg >= 0.999) & (bp >= 0.98)
    print(g, 'rev', int(rev.sum()), 'dark', int(dark.sum()), 'in E', int((dark & E_in).sum()), 'rg<.999', int((dark & (rg < 0.999)).sum()),
          'bp<.98', int((dark & (bp < 0.98)).sum()), 'bbox window', [int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())] if len(xs) else None,
          'plate', [int(xs.min() - px), int(ys.min() - py), int(xs.max() - px), int(ys.max() - py)] if len(xs) else None)
