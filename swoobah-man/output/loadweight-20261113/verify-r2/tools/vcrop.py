# vcrop.py <asset-rel> <cx> <cy> <halfw> <out.png>: montage PNG | ship | webp70 | diff x6(ship), at desktop (0.59) and phone (2.15) on-screen scale, x3 nearest, over dark and light backdrops
import sys, os
import numpy as np, cv2
from PIL import Image
W = 'C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man'
rel, cx, cy, hw, out = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), int(sys.argv[4]), sys.argv[5]
d, b = os.path.split(rel)
paths = {'PNG': W + '/' + rel, 'ship': W + '/' + d + '/_img/ship/' + b[:-4] + '.webp', 'webp70': W + '/' + d + '/_img/webp70/' + b[:-4] + '.webp'}
def load(p):
    im = Image.open(p); im.load(); return np.asarray(im.convert('RGBA')).astype(np.float32)
A = {k: load(p) for k, p in paths.items()}
def comp(a, bg):
    al = a[..., 3:4] / 255.0; return a[..., :3] * al + np.array(bg, np.float32) * (1 - al)
def prep(a, bg, s):
    c = comp(a, bg)[cy - hw:cy + hw, cx - hw:cx + hw]
    h, w = c.shape[:2]; r = cv2.resize(c, (max(1, round(w * s)), max(1, round(h * s))), interpolation=cv2.INTER_AREA if s < 1 else cv2.INTER_CUBIC)
    return r
rows = []
for bgname, bg in (('dark', (24, 24, 30)), ('light', (225, 225, 215))):
    for sn, s in (('desktop', 0.59), ('phone', 2.15)):
        ims = {k: prep(v, bg, s) for k, v in A.items()}
        diff = np.clip(np.abs(ims['ship'] - ims['PNG']) * 6, 0, 255)
        tiles = [ims['PNG'], ims['ship'], ims['webp70'], diff]
        z = [cv2.resize(np.clip(t, 0, 255).astype(np.uint8), None, fx=3, fy=3, interpolation=cv2.INTER_NEAREST) for t in tiles]
        h = max(t.shape[0] for t in z); pad = [cv2.copyMakeBorder(t, 0, h - t.shape[0], 0, 6, cv2.BORDER_CONSTANT, value=(255, 0, 255)) for t in z]
        rows.append(np.hstack(pad))
Wm = max(r.shape[1] for r in rows); rows = [cv2.copyMakeBorder(r, 0, 6, 0, Wm - r.shape[1], cv2.BORDER_CONSTANT, value=(255, 0, 255)) for r in rows]
Image.fromarray(np.vstack(rows)).save(out); print(out, np.vstack(rows).shape)
