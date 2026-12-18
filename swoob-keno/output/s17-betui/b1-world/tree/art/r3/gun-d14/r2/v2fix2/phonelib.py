"""v2fix2 helper: phone frames on the bastion-local canvas (540x506, view (1,-1,0,0)) with a chosen occluder plate.
occ='new' -> r2/phone/occluder_phone.png at its layout offset; 'old' -> the atlas region (occluder_bl) exactly as the rig
draws it today; None -> no occluder. Order = bastion, shadow, carriage, barrel, OCCLUDER, muzzle (the rig's slot order)."""
import os, sys, json
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'v2fix', 'instr'))
from rast2 import *  # noqa
R2x = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
WB, HB = 540, 506
VIEW = (1, -1, 0, 0)


def occ_new(path=None):
    lay = json.load(open(os.path.join(R2x, 'phone', 'phone_layout_r2.json')))['occluder_phone']
    im = np.asarray(Image.open(path or os.path.join(R2x, 'phone', 'occluder_phone.png')).convert('RGBA')).astype(np.float32) / 255
    x, y = lay['offset_bastion_local']; h, w = im.shape[:2]
    P = np.zeros((HB, WB, 4), np.float32)
    P[y:y + h, x:x + w, :3] = im[..., :3] * im[..., 3:]; P[y:y + h, x:x + w, 3] = im[..., 3]
    return P


def layers(f, occ='new', occ_path=None):
    q = f['quads']
    r = lambda pred: raster(q, VIEW, WB, HB, only=pred)
    d = dict(bastion=r(lambda s: s == 'bastion'), shadow=r(lambda s: s == 'shadow'),
             gun=r(lambda s: s in ('carriage', 'barrel')), carriage=r(lambda s: s == 'carriage'),
             muzzle=r(lambda s: s.startswith('muzzle')))
    if occ == 'new': d['occ'] = occ_new(occ_path)
    elif occ == 'old': d['occ'] = r(lambda s: s == 'occluder')
    else: d['occ'] = np.zeros((HB, WB, 4), np.float32)
    return d


def over(dst, P):
    return P[..., :3] + dst * (1 - P[..., 3:])


def composite(d, bg=0.1, muzzle=True):
    out = np.zeros((HB, WB, 3), np.float32) + bg
    for k in ('bastion', 'shadow', 'gun', 'occ') + (('muzzle',) if muzzle else ()):
        out = over(out, d[k])
    return out
