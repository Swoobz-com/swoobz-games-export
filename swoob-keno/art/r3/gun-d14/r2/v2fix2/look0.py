"""plateotty v2fix2: look at the phone front parapet at rest. cols: full | occluder alone over grey | ids (occluder=green, gun=red) ; 4x."""
import os, sys, json
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'v2fix', 'instr'))
from rast2 import *
OUT = os.path.dirname(os.path.abspath(__file__))
X0, Y0, W, H = json.load(open(os.path.join(INSTR, 'numbers_cannon_seq.json')))['phone']['window']
view = (1, -1, -X0, -Y0)
bg = np.zeros((H, W, 3), np.float32) + 0.1
f = quads('rest_phone')[0]
full = over_rgb(bg, raster(f['quads'], view, W, H, skip=lambda s: s.startswith('muzzle')))
occ = raster(f['quads'], view, W, H, only=lambda s: s == 'occluder')
gun = raster(f['quads'], view, W, H, only=lambda s: s in ('carriage', 'barrel'))[..., 3]
ids = np.zeros_like(full); ids[..., 1] = occ[..., 3]; ids[..., 0] = gun
og = over_rgb(np.zeros_like(full) + 0.5, occ)
# occluder bastion-local (130,202)-(378,332) -> window x = 130-X0, y = 202-Y0
x0, y0 = 130 - X0 - 10, 202 - Y0 - 10; x1, y1 = 378 - X0 + 10, 332 - Y0 + 10
print('occ over gun px (a>0 & gun>0):', int(((occ[..., 3] > 0) & (gun > 0)).sum()), ' >0.5:', int(((occ[..., 3] > .5) & (gun > .5)).sum()))
out = np.hstack([full[y0:y1, x0:x1], np.ones((y1 - y0, 2, 3)), og[y0:y1, x0:x1], np.ones((y1 - y0, 2, 3)), ids[y0:y1, x0:x1]])
save(os.path.join(OUT, 'look0_phone_rest.png'), np.kron(out, np.ones((3, 3, 1))))
