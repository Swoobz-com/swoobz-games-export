"""look2: 8x grid zoom of bastion-local x150-300, y290-345: d14 | bastion plate | rest composite; grid every 10 px (label rows in stdout)."""
import os, sys
import numpy as np
from PIL import Image, ImageDraw
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'v2fix', 'instr'))
from rast2 import *
OUT = os.path.dirname(os.path.abspath(__file__)); PK = os.path.abspath(os.path.join(OUT, '..', '..'))
D14 = np.asarray(Image.open(os.path.join(KENO, 'art/r3/backdrop/desktop-d14.png')).convert('RGB')).astype(np.float32) / 255
bas = np.asarray(Image.open(os.path.join(PK, 'r2/phone/bastion_bl_r2.png')).convert('RGBA')).astype(np.float32) / 255
f = quads('rest_phone')[0]
full = over_rgb(np.zeros((506, 540, 3)) + .1, raster(f['quads'], (1, -1, 0, 0), 540, 506, skip=lambda s: s.startswith('muzzle')))
X0, X1, Y0, Y1 = int(sys.argv[1]), int(sys.argv[2]), int(sys.argv[3]), int(sys.argv[4]); Z = int(sys.argv[5]) if len(sys.argv) > 5 else 8
ims = [D14[1030:1536, :540], bas[..., :3], full]
tiles = []
for im in ims:
    t = Image.fromarray((np.clip(im[Y0:Y1, X0:X1], 0, 1) * 255).astype(np.uint8)).resize(((X1 - X0) * Z, (Y1 - Y0) * Z), Image.NEAREST)
    d = ImageDraw.Draw(t)
    for x in range(X0 - X0 % 10 + 10, X1, 10): d.line([((x - X0) * Z, 0), ((x - X0) * Z, t.size[1])], fill=(0, 255, 255) if x % 50 == 0 else (0, 120, 120))
    for y in range(Y0 - Y0 % 10 + 10, Y1, 10): d.line([(0, (y - Y0) * Z), (t.size[0], (y - Y0) * Z)], fill=(255, 255, 0) if y % 50 == 0 else (120, 120, 0))
    tiles.append(np.asarray(t))
out = np.vstack([np.pad(t, ((0, 6), (0, 0), (0, 0)), constant_values=255) for t in tiles])
Image.fromarray(out).save(os.path.join(OUT, sys.argv[6] if len(sys.argv) > 6 else 'look2.png'))
