# V0: validate my instrument before scoring. (1) composite alpha>128 vs my own rasterizer's slot-bit union, every pose;
# (2) figure height at game size; (3) thief setup vs the source plate (shape), (4) cyan setup vs S46 idle-front f0 strip shape.
import json, os, numpy as np
from PIL import Image
from vlib import *
res = {'iou_comp_vs_mine': {}, 'height': {}}
for rig in ['thief', 'cyan']:
    L = log(rig); worst = (1, None)
    for key in L['poses']:
        anim, view = key.split('__')
        p = Pose(rig, anim, view)
        mine = p.bits > 0
        # the bounds_anchor slot is a transparent region image; exclude nothing else
        i = iou(p.mask(), mine); res['iou_comp_vs_mine'][f'{rig}:{key}'] = round(i, 5)
        if i < worst[0]: worst = (i, key)
        if anim == 'setup' or anim in ('idle.I1', 'idle.C1', 's46idle.f0'):
            ys, xs = np.nonzero(p.mask())
            g = p.game()[..., 3] > 128; gy, gx = np.nonzero(g)
            res['height'][f'{rig}:{key}'] = {'hires_game_px': round((ys.max() - ys.min() + 1) / p.SS, 2), 'gamesize_rows': int(gy.max() - gy.min() + 1),
                                              'width_game_px': round((xs.max() - xs.min() + 1) / p.SS, 2), 'bottom_y_game': round(float(p.to_game(0, ys.max())[1]), 2)}
    print(rig, 'worst IoU composite vs my rasterizer', round(worst[0], 5), worst[1])
# (3) thief front setup vs plate
ROOT = '../../../../'
pl = np.asarray(Image.open(ROOT + 'assets/skins/thief/views/front_512.png').convert('RGBA'))[..., 3]
p = Pose('thief', 'setup', 'F'); m = p.mask()
ys, xs = np.nonzero(pl > 128); ph = ys.max() - ys.min() + 1
ys2, xs2 = np.nonzero(m); mh = ys2.max() - ys2.min() + 1
sc = mh / ph
im = Image.fromarray(pl).resize((round(pl.shape[1] * sc), round(pl.shape[0] * sc)), Image.BILINEAR)
pm = np.asarray(im) > 128
# align bbox bottom-centre, then search +-4 px
yb, xb = np.nonzero(pm); best = 0
canvas = np.zeros_like(m)
for dy in range(-4, 5):
    for dx in range(-4, 5):
        c = np.zeros_like(m)
        oy = ys2.max() - yb.max() + dy; ox = int(round((xs2.min() + xs2.max()) / 2 - (xb.min() + xb.max()) / 2)) + dx
        Y = yb + oy; X = xb + ox; ok = (Y >= 0) & (Y < m.shape[0]) & (X >= 0) & (X < m.shape[1]); c[Y[ok], X[ok]] = True
        best = max(best, iou(c, m))
res['thief_setup_front_vs_plate_iou'] = round(best, 4); res['thief_plate_px_per_hires_px'] = round(1 / sc, 4)
print('thief setup F vs plate (scaled to same height) IoU', round(best, 4), 'scale', round(sc, 4))
print(json.dumps(res['height'], indent=0))
json.dump(res, open('../data/v0_validate.json', 'w'), indent=1)
