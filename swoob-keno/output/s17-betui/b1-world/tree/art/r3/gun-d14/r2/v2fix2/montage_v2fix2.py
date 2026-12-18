"""qa_montage_v2fix2.png - rows:
 A  phone at DEVICE scale (bastion px x 0.30 x 2.6262 = 0.788, area-resampled per layer then composited), shown 4x nearest:
    rest today | rest new | fire+80 today | fire+80 new | fire+200 new
 B  phone native 2x (look4_final): today | new | ids (occluder green, gun red) at rest, fire+40, +80, +140
 C  floor fix at fire+31.7 / +81.7 / +206.7: before | after | dL field (/10), per gun (bl, br, phone)"""
import os
import numpy as np, cv2
from PIL import Image
from phonelib import *   # noqa
OUT = os.path.dirname(os.path.abspath(__file__))
S = 0.30 * 2.6262
def dev(d):
    rs = lambda a: cv2.resize(a.astype(np.float32), None, fx=S, fy=S, interpolation=cv2.INTER_AREA)
    o = np.zeros_like(rs(d['bastion'])[..., :3]) + 0.1
    for k in ('bastion', 'shadow', 'gun', 'occ'):
        P = rs(d[k]); o = P[..., :3] + o * (1 - P[..., 3:])
    return o
fr = quads('normal_phone'); rest = quads('rest_phone')[0]
pick = lambda t: min(fr, key=lambda q: abs(q['t'] - 60 - t))
tiles = [dev(layers(rest, 'old')), dev(layers(rest, 'new')), dev(layers(pick(80), 'old')), dev(layers(pick(80), 'new')), dev(layers(pick(200), 'new'))]
y0, y1, x0, x1 = int(180 * S), int(370 * S), int(90 * S), int(400 * S)
A = np.hstack([np.pad(np.kron(t[y0:y1, x0:x1], np.ones((4, 4, 1))), ((0, 0), (0, 6), (0, 0)), constant_values=1) for t in tiles])
A = (np.clip(A, 0, 1) * 255).astype(np.uint8)
imgs = [A, np.asarray(Image.open(os.path.join(OUT, 'look4_final.png')).convert('RGB'))]
for g in ('bl', 'br', 'phone'):
    imgs.append(np.asarray(Image.open(os.path.join(OUT, f'look_fix_floor_{g}.png')).convert('RGB')))
W = max(i.shape[1] for i in imgs)
out = np.vstack([np.pad(i, ((0, 12), (0, W - i.shape[1]), (0, 0)), constant_values=255) for i in imgs])
Image.fromarray(out).save(os.path.join(os.path.dirname(OUT), 'qa_montage_v2fix2.png'))
print(out.shape)
