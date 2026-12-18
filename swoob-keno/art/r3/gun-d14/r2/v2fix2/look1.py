"""plateotty v2fix2 look1: bastion-local crop around the phone occluder. rows: d14 original | bastion plate | occluder over bastion
| rest composite ; overlays: occluder alpha contour (green), rotated rest footprint carriage (red), 5x."""
import os, sys, json
import numpy as np, cv2
from PIL import Image
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'v2fix', 'instr'))
from rast2 import *
OUT = os.path.dirname(os.path.abspath(__file__)); PK = os.path.abspath(os.path.join(OUT, '..', '..'))
D14 = np.asarray(Image.open(os.path.join(KENO, 'art/r3/backdrop/desktop-d14.png')).convert('RGB')).astype(np.float32) / 255
bas = np.asarray(Image.open(os.path.join(PK, 'r2/phone/bastion_bl_r2.png')).convert('RGBA')).astype(np.float32) / 255
occ = np.asarray(Image.open(os.path.join(PK, 'occluder_bl.png')).convert('RGBA')).astype(np.float32) / 255
Hb, Wb = 506, 540
view = (1, -1, 0, 0)
f = quads('rest_phone')[0]
car = raster(f['quads'], view, Wb, Hb, only=lambda s: s == 'carriage')[..., 3]
full = over_rgb(np.zeros((Hb, Wb, 3)) + .1, raster(f['quads'], view, Wb, Hb, skip=lambda s: s.startswith('muzzle')))
d14 = D14[1030:1536, 0:540]
O = np.zeros((Hb, Wb)); O[202:332, 130:378] = occ[..., 3]
Orgb = np.zeros((Hb, Wb, 3)); Orgb[202:332, 130:378] = occ[..., :3]
b_rgb = bas[..., :3] * bas[..., 3:] + .1 * (1 - bas[..., 3:])
oo = Orgb * O[..., None] + b_rgb * (1 - O[..., None])
x0, y0, x1, y1 = 120, 195, 390, 340
def ov(img):
    img = img.copy()
    e1 = cv2.morphologyEx((O > .5).astype(np.uint8), cv2.MORPH_GRADIENT, np.ones((2, 2), np.uint8)) > 0
    e2 = cv2.morphologyEx((car > .5).astype(np.uint8), cv2.MORPH_GRADIENT, np.ones((2, 2), np.uint8)) > 0
    img[e1] = (0, 1, 0); img[e2] = (1, 0, 0); return img
rows = [np.hstack([d14[y0:y1, x0:x1], np.ones((y1 - y0, 3, 3)), ov(d14)[y0:y1, x0:x1]]) for _ in [0]]
for im in (b_rgb, oo, full):
    rows.append(np.hstack([im[y0:y1, x0:x1], np.ones((y1 - y0, 3, 3)), ov(im)[y0:y1, x0:x1]]))
out = np.vstack([np.pad(r, ((0, 3), (0, 0), (0, 0)), constant_values=1) for r in rows])
save(os.path.join(OUT, 'look1.png'), np.kron(out, np.ones((3, 3, 1))))
print('bastion == d14 inside occluder box? mean|d| =', float(np.abs(b_rgb[202:332,130:378]-d14[202:332,130:378]).mean()))
print('occluder rgb vs bastion under occ a>0.5: mean|d| =', float(np.abs(Orgb-b_rgb)[O>.5].mean()))
