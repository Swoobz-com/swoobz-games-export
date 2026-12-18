import json, os
import numpy as np, cv2
from PIL import Image
from rast3 import *
seqn = json.load(open(os.path.join(HERE, 'numbers_cannon_seq.json'))); mg = json.load(open(os.path.join(HERE, 'numbers_mouthgap.json')))
D14 = np.asarray(Image.open(os.path.join(KENO, 'art/r3/backdrop/desktop-d14.png')).convert('RGB')).astype(np.float32) / 255
tiles = []
for g in ('bl', 'br'):
    X0, Y0, W, H = seqn[g]['window']; view = (1, -1, -X0, -Y0)
    bg = np.zeros((H, W, 3), np.float32); sx0, sy0 = max(0, X0), max(0, Y0); sx1, sy1 = min(2752, X0 + W), min(1536, Y0 + H)
    bg[sy0 - Y0:sy1 - Y0, sx0 - X0:sx1 - X0] = D14[sy0:sy1, sx0:sx1]
    worst = sorted([r for r in mg[g]['rows'] if r['seq'] == 'normal'], key=lambda r: -r['front_face_euclid_max_px'])
    picks = [next(r for r in worst if r['frame'] == 'muzzle_flash_0'), next(r for r in worst if r['frame'] == 'muzzle_flash_1')]
    for r in picks:
        f = min(quads(f'normal_{g}'), key=lambda q: abs(q['t'] - 60 - r['t']))
        M = f['bones']['mouth']; mx, my = int(M[4] - X0), int(-M[5] - Y0)
        full = over_rgb(bg, raster(f['quads'], view, W, H))
        c = full[my - 45:my + 45, mx - 45:mx + 45]
        tiles.append(cv2.resize(c, (360, 360), interpolation=cv2.INTER_NEAREST))
        print(g, r)
save(os.path.join(HERE, 'look_mouth_F0F1_x4.png'), np.hstack(tiles))
