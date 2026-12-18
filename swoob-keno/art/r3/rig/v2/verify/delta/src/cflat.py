"""gateotty v2 - proposed (c_flat): the value term measured on the FX layer over a FLAT raft colour (shipped raft body rgb 162,131,91,
artotty RULING-GUNS header), so a host feature (sail, numeral) cannot supply the value contrast. Same cell box (88x80 CSS at dpr 2, 60 CSS at dpr 3)."""
import json, os
import numpy as np, cv2
from skimage.color import rgb2lab
from rast3 import *
RAFT = np.array([162, 131, 91], np.float32) / 255
res = {}
for name, cw, ch in (('desk88_dpr2', 176.0, 160.4), ('phone60_dpr3', 180.0, 163.4)):
    n = int(round(cw * 3.4)) // 2 * 2
    base = np.zeros((n, n, 3), np.float32) + RAFT
    box = np.zeros((n, n), bool); X0, Y0 = n / 2 - cw / 2, n / 2 - ch / 2
    box[int(round(Y0)):int(round(Y0 + ch)), int(round(X0)):int(round(X0 + cw))] = True
    rg = int(round(0.15 * cw)); roi = np.zeros((n, n), bool); roi[int(round(Y0)) - rg:int(round(Y0 + ch)) + rg, int(round(X0)) - rg:int(round(X0 + cw)) + rg] = True
    Lb = rgb2lab(base)[..., 0]
    cfl = lambda img: round(float(((np.abs(rgb2lab(np.clip(img, 0, 1))[..., 0] - Lb) >= 25) & roi).sum() / box.sum() * 100), 1)
    s = cw / 100; view = (s, -s, n / 2, n / 2)
    r = {'fire_24fps': [(round(fq['t'], 1), cfl(raster(fq['quads'], view, n, n, base=base)[..., :3])) for fq in quads('hit24')]}
    for d in (0.6, 0.8, 1.0, 1.4):
        img = base.copy(); cv2.circle(img, (n // 2, n // 2), int(round(d / 2 * cw)), (0xF5 / 255, 0x82 / 255, 0x20 / 255), -1, lineType=cv2.LINE_AA)
        r[f'disc_{d}'] = cfl(img)
    for d in (1.0, 1.4):
        img = base.copy(); cv2.circle(img, (n // 2, n // 2), int(round(d / 2 * cw)), (0xF5 / 255, 0x82 / 255, 0x20 / 255), -1, lineType=cv2.LINE_AA)
        cv2.circle(img, (n // 2, n // 2), int(round(0.2 * d * cw)), (0xFE / 255, 0xFE / 255, 0xA9 / 255), -1, lineType=cv2.LINE_AA)
        r[f'twotone_{d}_core40pct'] = cfl(img)
    r['disc_dLstar_vs_raft'] = round(float(rgb2lab(np.array([[[0xF5, 0x82, 0x20]]], np.float32) / 255)[0, 0, 0] - rgb2lab(RAFT[None, None])[0, 0, 0]), 1)
    res[name] = r
json.dump(res, open(os.path.join(HERE, 'numbers_cflat.json'), 'w'), indent=1)
print(json.dumps(res, indent=1))
