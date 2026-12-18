"""plateotty plates-v3 (2026-09-24): every new attachment on the REAL board (characterpacman/board-plate-XL.png) at the plates-v2
board.json scale (view.scale 0.6432; thief and cyan 45 px at the median lane cell 34.40 plate px, so 41.8 px on the lane cell and 45.1 px
on the lava cell). 1x = game size; 3x = rendered natively at 3x (resampled once from the 12 px-per-game-px renders), never upscaled.
Placement: thief ground line 0.55 cell below the cell centre, cyan hover root on the cell centre (s41 path); no spotlight, no shadow.
usage: python board_contact.py  (needs TMP/tr, TMP/tref, TMP/cm renders)"""
import json, numpy as np
from PIL import Image, ImageDraw
from p3lib import *

B = json.load(open(os.path.join(V2, 'board', 'board.json')))
VS, S_MED = B['view_scale'], B['median_lane_cell_plate_px']
PLATE = Image.open(os.path.join(SWM, 'characterpacman', 'board-plate-XL.png')).convert('RGBA')
TR, TREF, CM = (os.path.join(TMP, d) for d in ('tr', 'tref', 'cm'))
THIEF = [('current side', TREF, 'S_rest'), ('side hood-34', TR, 'S_34'), ('tip -14', TR, 'S_tip_m14'), ('tip -24', TR, 'S_tip_m24'),
         ('stub +28', TR, 'S_stub_p28'), ('stub -28', TR, 'S_stub_m28'), ('current front', TREF, 'F_rest'), ('front hood-34', TR, 'F_34R'),
         ('front hood-34-left', TR, 'F_34L')]
CYAN = [('S46 mouth', CM, 'F_mouth'), ('mouth-smile', CM, 'F_mouth-smile'), ('mouth-grin', CM, 'F_mouth-grin'), ('mouth-o', CM, 'F_mouth-o'),
        ('side smile', CM, 'S_mouth-smile'), ('side grin', CM, 'S_mouth-grin'), ('side o', CM, 'S_mouth-o')]
ROOT = {'thief': (504, 888), 'cyan': (360, 640)}


def fig(d, k, scale):
    im = Image.open(os.path.join(d, k + '__full.png')).convert('RGBA')
    a = np.asarray(im).astype(np.float32); al = a[..., 3:] / 255
    pm = Image.fromarray(np.clip(np.concatenate([a[..., :3] * al, a[..., 3:]], -1), 0, 255).astype(np.uint8), 'RGBA')
    w, h = round(im.width * scale), round(im.height * scale)
    r = np.asarray(pm.resize((w, h), Image.LANCZOS)).astype(np.float32)
    al2 = np.clip(r[..., 3:], 0, 255) / 255
    rgb = np.where(al2 > 1e-4, r[..., :3] / np.maximum(al2, 1e-4), 0)
    return Image.fromarray(np.clip(np.concatenate([rgb, r[..., 3:]], -1), 0, 255).astype(np.uint8), 'RGBA')


def tile(cell, rig, d, k, mag):
    cx, cy = cell['centre_plate_px']; cp = cell['cell_plate_px']
    s = cp * VS * mag                                   # screen cell px at this magnification
    W, H = int(round(3.0 * s)), int(round(3.3 * s))
    k_px = VS * mag
    x0, y0 = cx - W / 2 / k_px, cy - H * 0.60 / k_px
    bg = PLATE.crop((int(x0), int(y0), int(x0 + W / k_px) + 1, int(y0 + H / k_px) + 1)).resize((W, H), Image.LANCZOS)
    scale = (cp / S_MED) * mag / 12.0
    f = fig(d, k, scale)
    rx, ry = ROOT[rig][0] * scale, ROOT[rig][1] * scale
    gx, gy = W / 2, H * 0.60 + (0.55 * s if rig == 'thief' else 0.0)
    bg.alpha_composite(f, (int(round(gx - rx)), int(round(gy - ry))))
    return bg


def row(rig, items, where, mag):
    cell = B['cells'][where]
    ts = [tile(cell, rig, d, k, mag) for _, d, k in items]
    lab = 14 if mag >= 3 else 0
    out = Image.new('RGBA', (sum(t.width for t in ts), ts[0].height + lab), (20, 20, 24, 255)); x = 0
    dr = ImageDraw.Draw(out)
    for (name, _, _), t in zip(items, ts):
        out.paste(t, (x, lab))
        if lab: dr.text((x + 3, 1), name, fill=(235, 235, 235, 255))
        x += t.width
    return out


if __name__ == '__main__':
    os.makedirs(os.path.join(V3, 'board'), exist_ok=True)
    for rig, items in (('thief', THIEF), ('cyan', CYAN)):
        for where in ('lane', 'lava'):
            for mag in (1, 3):
                row(rig, items, where, mag).convert('RGB').save(os.path.join(V3, 'board', f'{rig}-{where}-{mag}x.png'))
    print('ok')
