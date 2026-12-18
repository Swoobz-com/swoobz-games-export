import os, sys, json
sys.dont_write_bytecode = True
import numpy as np
from PIL import Image
W = os.path.dirname(os.path.abspath(__file__)); WORK = os.path.dirname(W); MOT = os.path.join(os.path.dirname(WORK), 'env-motion-20260929')
def Lstar(u8):
    c = u8.astype(np.float32) / 255; c = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    Y = 0.2126 * c[..., 0] + 0.7152 * c[..., 1] + 0.0722 * c[..., 2]
    return np.where(Y > 216 / 24389, 116 * np.cbrt(Y) - 16, Y * 24389 / 27)
ROCK = {'R-a': ((1127, 410, 1166, 449), 48.6), 'R-b': ((983, 279, 1021, 312), 44.8), 'R-c': ((275, 644, 343, 700), 42.3)}
R = {}
for n, ((x0, y0, x1, y1), thr) in ROCK.items():
    r = {'r3': [], 'new': []}
    for k in range(0, 300, 2):
        for tag, base in (('r3', os.path.join(MOT, 'frames-r3', 'desktop-full')), ('new', os.path.join(WORK, 'frames-proof', 'desktop-full'))):
            L = Lstar(np.asarray(Image.open(os.path.join(base, 'f%04d.png' % k)).convert('RGB'))[y0:y1, x0:x1])
            r[tag].append(int((L < thr).sum()))
    d = np.array(r['new']) - np.array(r['r3'])
    R[n] = {'r3_dark_min_max': [min(r['r3']), max(r['r3'])], 'new_dark_min_max': [min(r['new']), max(r['new'])],
            'new_minus_r3_min_max': [int(d.min()), int(d.max())], 'k_at_max_excess': int(2 * np.argmax(d))}
json.dump(R, open(os.path.join(W, 'v4_rockctl.json'), 'w'), indent=1); print(json.dumps(R))
