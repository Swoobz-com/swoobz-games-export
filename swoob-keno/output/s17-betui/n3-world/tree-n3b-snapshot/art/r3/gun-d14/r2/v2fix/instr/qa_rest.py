"""plateotty v2fix: rest composite change per layer (8-bit displayed rest composite, pre-v2fix plates vs shipped plates,
one layer swapped at a time) + outer-seam safety (px changed within 12 px of each floor plate's alpha boundary)."""
import json, os, importlib
import numpy as np, cv2
from PIL import Image
os.environ['PLATESET'] = 'pre'
import rast2
seq = json.load(open(os.path.join(rast2.INSTR, 'numbers_cannon_seq.json')))
D14 = np.asarray(Image.open(os.path.join(rast2.KENO, 'art/r3/backdrop/desktop-d14.png')).convert('RGB')).astype(np.float32) / 255
R2 = rast2.R2
SRC = {'basepatch_bl': 'patch/basepatch_r2_bl.png', 'basepatch_br': 'patch/basepatch_r2_br.png', 'shadow_bl': 'patch/shadow_bl.png',
       'shadow_br': 'patch/shadow_br.png', 'barrel_bl': 'barrel/barrel_bl_alt_d14exact.png', 'bastion_bl': 'phone/bastion_bl_r2.png'}
PRE = {k: os.path.join(R2, 'pre-v2fix', os.path.basename(v)) for k, v in SRC.items()}
CUR = {k: os.path.join(R2, v) for k, v in SRC.items()}
BOUNDS = rast2._BOUNDS if hasattr(rast2, '_BOUNDS') else None
BASE = np.asarray(Image.open(os.path.join(rast2.RIG, 'swoob_rig_v2.png')).convert('RGBA')).astype(np.float32) / 255
B = {'basepatch_bl': (544, 2), 'basepatch_br': (2, 512), 'shadow_bl': (285, 512), 'shadow_br': (565, 512), 'barrel_bl': (292, 771), 'bastion_bl': (2, 2)}


def atlas(paths):
    A = BASE.copy()
    for k, (x, y) in B.items():
        im = np.asarray(Image.open(paths[k]).convert('RGBA')).astype(np.float32) / 255
        A[y:y + im.shape[0], x:x + im.shape[1]] = im
    return np.concatenate([A[..., :3] * A[..., 3:], A[..., 3:]], -1)


def rest8(g, A):
    rast2.ATLAS = A
    X0, Y0, W, H = seq[g]['window']; view = (1, -1, -X0, -Y0)
    bg = np.zeros((H, W, 3), np.float32) + 0.1
    if g != 'phone':
        bg[:] = 0; sx0, sy0 = max(0, X0), max(0, Y0); sx1, sy1 = min(2752, X0 + W), min(1536, Y0 + H)
        bg[sy0 - Y0:sy1 - Y0, sx0 - X0:sx1 - X0] = D14[sy0:sy1, sx0:sx1]
    return np.clip(rast2.over_rgb(bg, rast2.raster(rast2.quads(f'rest_{g}')[0]['quads'], view, W, H)) * 255 + 0.5, 0, 255).astype(np.uint8)


res = {'rest_change': {}, 'outer_seam_band_changed_px': {}}
Apre = atlas(PRE)
groups = {'floor': ['basepatch_bl', 'basepatch_br', 'bastion_bl'], 'shadow': ['shadow_bl', 'shadow_br'], 'barrel': ['barrel_bl'], 'all': list(B)}
for g in ('bl', 'br', 'phone'):
    r0 = rest8(g, Apre).astype(int)
    res['rest_change'][g] = {}
    for gn, keys in groups.items():
        p = dict(PRE); p.update({k: CUR[k] for k in keys})
        d = np.abs(rest8(g, atlas(p)).astype(int) - r0).max(-1)
        res['rest_change'][g][gn] = {'px_changed_gt0': int((d > 0).sum()), 'px_changed_gt2': int((d > 2).sum()), 'max_0_255': int(d.max())}
for k in ('basepatch_bl', 'basepatch_br', 'bastion_bl'):
    a = np.asarray(Image.open(PRE[k]).convert('RGBA')).astype(int); b = np.asarray(Image.open(CUR[k]).convert('RGBA')).astype(int)
    # the pre-l-fix original is the base of the new bl/br plates: compare against it for the seam band too
    lf = os.path.join(R2, 'patch', 'pre-l-fix', os.path.basename(CUR[k]))
    c = np.asarray(Image.open(lf).convert('RGBA')).astype(int) if os.path.exists(lf) else a
    inside = (b[..., 3] >= 255).astype(np.uint8)
    edge = cv2.dilate(inside - cv2.erode(inside, np.ones((3, 3), np.uint8)), np.ones((25, 25), np.uint8)) > 0
    res['outer_seam_band_changed_px'][k] = {'vs_pre_l_fix_or_pre': int(((np.abs(b - c).max(-1) > 0) & edge).sum()), 'alpha_identical_to_pre': bool((a[..., 3] == b[..., 3]).all())}
json.dump(res, open(os.path.join(rast2.INSTR, 'out_cur', 'numbers_qa_rest.json'), 'w'), indent=1)
print(json.dumps(res, indent=1))
# LOOK: rest composite pre | shipped | |diff|x4, per gun, 2x
looks = []
for g in ('bl', 'br', 'phone'):
    a = rest8(g, Apre); b = rest8(g, atlas(CUR)); d = np.clip(np.abs(a.astype(int) - b.astype(int)) * 4, 0, 255).astype(np.uint8)
    ys, xs = np.nonzero(d.max(-1) > 0); y0, y1, x0, x1 = max(0, ys.min() - 10), ys.max() + 10, max(0, xs.min() - 10), xs.max() + 10
    looks.append(np.hstack([a[y0:y1, x0:x1], np.full((y1 - y0, 3, 3), 255, np.uint8), b[y0:y1, x0:x1], np.full((y1 - y0, 3, 3), 255, np.uint8), d[y0:y1, x0:x1]]))
Wm = max(l.shape[1] for l in looks)
L = np.vstack([np.pad(l, ((0, 4), (0, Wm - l.shape[1]), (0, 0)), constant_values=255) for l in looks])
Image.fromarray(L).resize((L.shape[1] * 2, L.shape[0] * 2), Image.NEAREST).save(os.path.join(rast2.INSTR, 'out_cur', 'look_rest_pre_vs_shipped.png'))
