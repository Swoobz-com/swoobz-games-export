"""gateotty s49 r3: X1 ruling evidence. The hit/front sheet pocket (f0-f12): per cell, the enclosed a<128 holes (sheet px, game px^2), the
alpha inside them, and what survives at GAME SIZE: the sheet cell box-resampled to game px (area, 2.444 sheet px per game px) at 9 sub-px
phases; the 1x pixel over the hole centroid, its alpha and the background share (1 - a) that shows through. Also a picture:
row 1 sheet res x4 nearest on a dark floor, row 2 on a bright floor, row 3 game size (x8 nearest) on the dark floor; hole px tinted magenta
in row 1 only. usage: python x1_pocket.py <r3 dir> <out json> <out png>"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
R = Path(sys.argv[1]); SJ = json.loads((R / 'sheets.json').read_text()); G = float(SJ['s49']['sheet_px_per_game_px'])
s = SJ['figures']['thief']['clips']['hit']['front']; im = np.asarray(Image.open(R / s['file']).convert('RGBA')).astype(np.float32); cw = s['cell'][0]
DARK, BRIGHT = np.array([38, 34, 52], np.float32), np.array([235, 225, 200], np.float32)
def comp(c, bg):
    a = c[..., 3:4] / 255.0; return c[..., :3] * a + bg * (1 - a)
def to_game(c, ph):
    # area resample with a sub-px phase (in sheet px): upsample x8 nearest, shift, box-average blocks of round(8 * G)
    up = np.repeat(np.repeat(c, 8, 0), 8, 1); B = int(round(8 * G)); oy, ox = int(ph[1] * 8), int(ph[0] * 8)
    up = up[oy:, ox:]; H2, W2 = up.shape[0] // B, up.shape[1] // B; up = up[:H2 * B, :W2 * B]
    a = up[..., 3:4] / 255.0; pm = np.concatenate([up[..., :3] * a, up[..., 3:4]], -1)
    g = pm.reshape(H2, B, W2, B, 4).mean((1, 3)); A = np.maximum(g[..., 3:4] / 255.0, 1e-6); out = g.copy(); out[..., :3] = np.where(g[..., 3:4] > 0, g[..., :3] / A, 0)
    return out, B / 8.0, (oy / 8.0, ox / 8.0)
res = {}; rows = [[], [], []]
for n in range(0, 13):
    c = im[:, n * cw:(n + 1) * cw]; a = c[..., 3]; mk = a >= 128; hl = ndi.binary_fill_holes(mk) & ~mk; lab, k = ndi.label(hl)
    holes = []
    for i in range(1, k + 1):
        m = lab == i; ys, xs = np.nonzero(m)
        entry = {'sheet_px': int(m.sum()), 'game_px2': round(float(m.sum()) / G ** 2, 3), 'alpha_in_hole': [int(a[m].min()), int(a[m].max())],
                 'centroid_sheet': [round(float(xs.mean()), 1), round(float(ys.mean()), 1)]}
        vis = []
        for ph in [(x, y) for x in (0, 0.8, 1.6) for y in (0, 0.8, 1.6)]:
            g, B, (oy, ox) = to_game(c, ph); gy = int((ys.mean() - oy) / B); gx = int((xs.mean() - ox) / B)
            vis.append(round(float(g[gy, gx, 3]), 1))
        entry['game_px_alpha_over_hole_phases'] = vis; entry['min_alpha_1x'] = min(vis); entry['max_background_share_1x'] = round(1 - min(vis) / 255, 3)
        holes.append(entry)
    res[f'f{n}'] = holes
    t = comp(c, DARK); t[hl] = [255, 0, 255]
    rows[0].append(np.repeat(np.repeat(t, 4, 0), 4, 1)); rows[1].append(np.repeat(np.repeat(comp(c, BRIGHT), 4, 0), 4, 1))
    g, B, _ = to_game(c, (0, 0)); gg = comp(g, DARK); gg = np.repeat(np.repeat(gg, 8, 0), 8, 1)
    pad = np.zeros((rows[0][-1].shape[0], rows[0][-1].shape[1], 3), np.float32) + 20; pad[:gg.shape[0], :gg.shape[1]] = gg[:pad.shape[0], :pad.shape[1]]; rows[2].append(pad)
# crop to the upper body (rows 20..80 sheet px -> x4) to keep the picture small
pic = np.concatenate([np.concatenate(r, 1) for r in rows], 0)
Image.fromarray(np.clip(pic, 0, 255).astype(np.uint8)).save(sys.argv[3])
Path(sys.argv[2]).write_text(json.dumps(res, indent=1))
for k, v in res.items(): print(k, [(h['sheet_px'], h['game_px2'], h['alpha_in_hole'], h['min_alpha_1x'], h['max_background_share_1x']) for h in v])
