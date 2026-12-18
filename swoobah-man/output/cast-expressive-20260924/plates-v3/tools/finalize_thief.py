"""plateotty plates-v3 (2026-09-24): write the thief swap attachments + rig data (thief/attachments.json).
Inputs: TMP/cut34/<S34|F34Rm|F34L>_{hood,visor}_canvas.png + _poly.npy (tools/cut34.py) and TMP/tip/*_canvas.png (tools/cut_hoodtip.py).
Rig mapping = proof-v1 build_rigs.py: K = 496/55 plate px per rig unit, board = ((px - root_x) / K, (504 - py) / K); region x, y = the
image centre minus the bone's world setup position; clip vertices relative to the hood bone (as build_rigs does for visor-clip)."""
import json, numpy as np
from scipy import ndimage as ndi
from p3lib import *

PJ = json.load(open(os.path.join(CE, 'thief-parts', 'parts.json')))
ROOTX = {'front': PJ['views']['front']['root_plate_px'][0], 'right': PJ['views']['right']['root_plate_px'][0]}
BONES = {  # proof-v1 world setup positions (rig units), build_rigs.py SPEC_PIV
    'F': {'hood': (0.0, 26.0), 'visor': (-1.3, 35.8)},
    'S': {'hood': (1.0, 27.0), 'visor': (-13.0, 36.5), 'hood-tip': (6.0, 45.0)},
}
SKIN = {'F': 'front', 'S': 'side'}
VIEW = {'F': 'front', 'S': 'right'}


def to_board(view, px, py):
    return ((px - ROOTX[view]) / K, (ROOT_Y - py) / K)


def bleed(img):
    a = img[..., 3]
    if (a == 0).any() and (a > 0).any():
        _, (iy, ix) = ndi.distance_transform_edt(a == 0, return_indices=True)
        img[..., :3] = np.where((a == 0)[..., None], img[..., :3][iy, ix], img[..., :3])
    return img


def crop_save(canvas, path, bbox=None):
    a = canvas[..., 3]
    if bbox is None:
        ys, xs = np.nonzero(a > 0.5)
        x0, y0, x1, y1 = xs.min() - 2, ys.min() - 2, xs.max() + 3, ys.max() + 3
        x0, y0 = max(x0, 0), max(y0, 0); x1, y1 = min(x1, canvas.shape[1]), min(y1, canvas.shape[0])
        bbox = [int(x0), int(y0), int(x1 - x0), int(y1 - y0)]
    x, y, w, h = bbox
    img = bleed(canvas[y:y + h, x:x + w].copy())
    img[..., 3] = np.round(img[..., 3])
    save(img, path)
    return bbox


def region(vk, bbox, bone, path):
    x0, y0, w, h = bbox
    cx, cy = to_board(VIEW[vk], x0 + w / 2, y0 + h / 2)
    bx, by = BONES[vk][bone]
    return {'path': path, 'x': round(cx - bx, 4), 'y': round(cy - by, 4), 'scaleX': round(1 / K, 6), 'scaleY': round(1 / K, 6),
            'width': w, 'height': h, 'bbox_plate_px': bbox}


def clip(vk, poly, end_slot):
    hx, hy = BONES[vk]['hood']; vv = []
    for px, py in poly:
        X, Y = to_board(VIEW[vk], px + 0.5, py + 0.5)
        vv += [round(X - hx, 4), round(Y - hy, 4)]
    return {'type': 'clipping', 'end': end_slot, 'vertexCount': len(poly), 'vertices': vv, 'color': 'ce3a3aff'}


if __name__ == '__main__':
    d34 = os.path.join(TMP, 'cut34'); dt = os.path.join(TMP, 'tip')
    out = {'made_by': 'plateotty plates-v3 2026-09-24 (tools/cut34.py, cut_hoodtip.py, finalize_thief.py)', 'grade': 'C-sunlit-form',
           'plate_px_per_rig_unit': K, 'mapping': 'board = ((px - root_x) / K, (504 - py) / K); region x,y = image centre - bone world setup',
           'skins': {'front': {}, 'side': {}}, 'bones': {}, 'slots': {}, 'notes': []}
    jobs = [('S', 'S34', '', 'side'), ('F', 'F34Rm', '', 'front'), ('F', 'F34L', '-left', 'front')]
    for vk, tag, suf, sd in jobs:
        hood = load(os.path.join(d34, f'{tag}_hood_canvas.png')); vis = load(os.path.join(d34, f'{tag}_visor_canvas.png'))
        poly = np.load(os.path.join(d34, f'{tag}_poly.npy'))
        bb_h = crop_save(hood, os.path.join(V3, 'thief', sd, f'hood-34{suf}.png'))
        bb_v = crop_save(vis, os.path.join(V3, 'thief', sd, f'visor-34{suf}.png'))
        sk = out['skins'][SKIN[vk]]
        sk.setdefault(f'{vk}_hood', {})[f'hood-34{suf}'] = region(vk, bb_h, 'hood', f'{sd}/hood-34{suf}')
        sk.setdefault(f'{vk}_visor', {})[f'visor-34{suf}'] = region(vk, bb_v, 'visor', f'{sd}/visor-34{suf}')
        sk.setdefault(f'{vk}_visor-clip', {})[f'visor-clip-34{suf}'] = clip(vk, poly, f'{vk}_visor')
    # side hood tip
    tip = load(os.path.join(dt, 'tip_canvas.png')); notip = load(os.path.join(dt, 'notip_canvas.png')); T = json.load(open(os.path.join(dt, 'tip.json')))
    bb_hood = [32, 3, 289, 266]
    crop_save(notip, os.path.join(V3, 'thief', 'side', 'hood-notip.png'), bb_hood)
    bb_t = crop_save(tip, os.path.join(V3, 'thief', 'side', 'hood-tip.png'))
    pvx, pvy = to_board('right', *T['pivot_plate_px'])
    hx, hy = BONES['S']['hood']
    BONES['S']['hood-tip'] = (pvx, pvy)
    out['bones']['S_hood-tip'] = {'parent': 'S_hood', 'x': round(pvx - hx, 4), 'y': round(pvy - hy, 4), 'world_setup': [round(pvx, 4), round(pvy, 4)],
                                  'pivot_plate_px': T['pivot_plate_px'], 'was': {'x': 5, 'y': 18}}
    out['slots']['S_hood-tip'] = {'bone': 'S_hood-tip', 'attachment': 'hood-tip', 'draw': 'directly ABOVE S_hood (below S_visor-clip)'}
    out['skins']['side'].setdefault('S_hood-tip', {})['hood-tip'] = region('S', bb_t, 'hood-tip', 'side/hood-tip')
    out['skins']['side'].setdefault('S_hood', {})['hood'] = {'path': 'side/hood-notip', 'bbox_plate_px': bb_hood,
        'note': 're-point the EXISTING S_hood mesh (same bbox, same UV grid) to side/hood-notip.png when S_hood-tip is used; set its hood-tip weights to 0 (spec v3)'}
    out['tip_cut'] = T
    out['name_map_spec_v3'] = {
        'LA-S-cam': {'S_hood': 'hood-34', 'S_visor': 'visor-34', 'S_visor-clip': 'visor-clip-34', 'S_hood-tip': None},
        'LA-F-R': {'F_hood': 'hood-34', 'F_visor': 'visor-34', 'F_visor-clip': 'visor-clip-34'},
        'LA-F-L': {'F_hood': 'hood-34-left', 'F_visor': 'visor-34-left', 'F_visor-clip': 'visor-clip-34-left'},
        'LA-F-U': 'same as LA-F-R (spec)',
        'side walk with trailing tip': {'S_hood': 'hood (path side/hood-notip, weights to S_hood-tip = 0)', 'S_hood-tip': 'hood-tip'},
        'side cloak (near stub ghost removed)': {'S_cloak-L': 'cloak-L (path side/cloak-L = plates-v3/thief/side/cloak-L.png, same size/UVs as proof-v1)'}}
    out['notes'] += [
        'front hood-34 = head turned toward screen-RIGHT (want R); hood-34-left = toward screen-LEFT (want L), cut from the mirrored edit over the unmirrored collar, so no rig flip is needed',
        'side hood-34 faces screen-left like the side skin; side R = the usual skin flip',
        'hood-34 carries its own painted tip: hide S_hood-tip (stepped null) while hood-34 is shown (spec v3 LA-S-cam)',
        'swap S_visor-clip / F_visor-clip to visor-clip-34[-left] on the same key as hood-34 and visor-34',
        'moving the S_hood-tip bone to the new pivot WITHOUT zeroing the old S_hood mesh weights stretches the hood (seen in a test render): re-weight first',
        'side cloak-L.png replaces proof-v1 side/cloak-L.png (same 343x317 canvas): the teardrop ghost under the near stub is painted out; rest changes only through the stub soft rim',
        'the collar/lapel rows of every hood-34 are the current hood\'s own px (crossfade band in cut34 stats), so a stepped swap does not move the neck']
    json.dump(out, open(os.path.join(V3, 'thief', 'attachments.json'), 'w'), indent=1)
    print(json.dumps({k: list(v.keys()) for k, v in out['skins'].items()}), out['bones'])
