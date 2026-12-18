"""Builds plates-v2/board/*.png (1x screen scale and 3x nearest) + board.json. See board.py for the engine numbers."""
import os, json, numpy as np
from PIL import Image
from board import *
from plib import Render, V2

OUT = os.path.join(V2, 'board'); os.makedirs(OUT, exist_ok=True)
THIEF_SETS = [('live sheet (today)', None), ('clay (approved A)', SRC_SET)] + [(n, os.path.join(V2, 'thief', n)) for n in ('A-warm', 'B-vivid', 'C-sunlit-form')]
CYAN_OLD, CYAN_NEW = os.path.join(TMP, 'c_old_all'), os.path.join(TMP, 'c_new_all')

def save(img1x, name, label_rows=None):
    Image.fromarray(np.clip(np.round(img1x[..., :3]), 0, 255).astype(np.uint8)).save(os.path.join(OUT, name + '-1x.png'))
    big = np.kron(img1x[..., :3], np.ones((3, 3, 1)))
    Image.fromarray(np.clip(np.round(big), 0, 255).astype(np.uint8)).save(os.path.join(OUT, name + '-3x.png'))

def thief_row(cell):
    tiles, info = [], []
    for label, folder in THIEF_SETS:
        cv, cxy, s = crop_board(cell)
        # the live sprite first defines the figure's height and ground line at this cell
        tmp = cv.copy(); h_live, bottom = draw_thief_box(tmp, cxy, s)
        if folder is None: cv = tmp; h = h_live
        else:
            V, P = load_set(folder, 'front'); comp, _ = compose(V, P)
            draw_fig(cv, comp, cxy[0], bottom, h_live * SUP); h = h_live
        tiles.append(finish(cv)); info.append(dict(set=label, height_px=round(h, 2)))
    return tiles, info, s

def cyan_row(cell, variants):
    tiles, info = [], []
    for label, kind, src, key, scale in variants:
        cv, cxy, s = crop_board(cell)
        if kind == 'ghost':
            h = draw_ghost_box(cv, cxy, s)
        else:
            r = Render(src, key); im, k = draw_rig(cv, r.rgba, r.SS, cxy, s, scale)
            paste(cv, im, cxy[0] + (im.shape[1] / 2 - r.RX * k), cxy[1] - r.RY * k)
            ys = np.nonzero((r.rgba[..., 3] > 128).any(1))[0]; h = (ys.max() - ys.min() + 1) * k / SUP
        tiles.append(finish(cv)); info.append(dict(variant=label, height_px=round(float(h), 2)))
    return tiles, info, s

if __name__ == '__main__':
    picks = pick_cells(); rep = dict(view_scale=round(VIEW_SCALE, 4), median_lane_cell_plate_px=S_MED, thief_frac_of_box=round(THIEF_FRAC, 4),
                                     ghost_frac_of_box=round(GHOST_FRAC, 4), cells={}, rows={})
    s_med = S_MED * VIEW_SCALE
    thief_h = THIEF_FRAC * 2 * PLAYER_R * s_med; s41_h = 45.0 / TILE_BOARD * s_med
    ghost_h = GHOST_FRAC * 2 * GHOST_R * s_med
    rep['at_median_cell'] = dict(screen_cell_px=round(s_med, 3), thief_px=round(thief_h, 2), cyan_s41_px=round(s41_h, 2), live_ghost_px=round(ghost_h, 2))
    opt = {'s41': 1.0, 'ghost': ghost_h / s41_h, 'peer': thief_h / s41_h}
    rep['cyan_size_options'] = {
        'O1 current s41 (board_px_tall 45)': dict(scale_vs_s41=1.0, px_at_median=round(s41_h, 2), board_px_tall=45.0),
        'O2 live Blender ghost (D f0, alpha>128)': dict(scale_vs_s41=round(opt['ghost'], 4), px_at_median=round(ghost_h, 2), board_px_tall=round(45 * opt['ghost'], 2)),
        'O3 peer of the thief (same figure height)': dict(scale_vs_s41=round(opt['peer'], 4), px_at_median=round(thief_h, 2), board_px_tall=round(45 * opt['peer'], 2))}
    for where, (cell, frac) in picks.items():
        rep['cells'][where] = dict(col=int(cell[0]), row=int(cell[1]), centre_plate_px=[float(cell[2]), float(cell[3])], cell_plate_px=float(cell[4]),
                                   screen_cell_px=round(float(cell[4]) * VIEW_SCALE, 3), lava_fraction_nearby=round(frac, 3))
        t, ti, s = thief_row(cell); save(np.concatenate(t, 1), f'thief-{where}'); rep['rows'][f'thief-{where}'] = ti
        cv = [('OLD S46 eyes, rest (idle f0) - s41 size', 'rig', CYAN_OLD, 's46idle.f0__F', 1.0),
              ('NEW eyes, rest (idle f0, lid 0.5) - s41 size', 'rig', CYAN_NEW, 's46idle.f0__F', 1.0),
              ('NEW eyes, open (lid 0) - s41 size', 'rig', CYAN_NEW, 'setup__F', 1.0),
              ('NEW eyes, eager (perk P2) - s41 size', 'rig', CYAN_NEW, 'perk.P2__F', 1.0),
              ('live default cyan today (Blender ghost)', 'ghost', None, None, None)]
        t, ci, s = cyan_row(cell, cv); save(np.concatenate(t, 1), f'cyan-eyes-{where}'); rep['rows'][f'cyan-eyes-{where}'] = ci
        sv = [('O1 s41 size', 'rig', CYAN_NEW, 'setup__F', opt['s41']), ('O2 live-ghost size', 'rig', CYAN_NEW, 'setup__F', opt['ghost']),
              ('O3 peer-of-thief size', 'rig', CYAN_NEW, 'setup__F', opt['peer'])]
        t, si, s = cyan_row(cell, sv)
        # the thief (candidate B) beside the size options for the peer read
        cvx, cxy, s2 = crop_board(cell); tmp = cvx.copy(); h_live, bottom = draw_thief_box(tmp, cxy, s2)
        V, P = load_set(os.path.join(V2, 'thief', 'B-vivid'), 'front'); comp, _ = compose(V, P); draw_fig(cvx, comp, cxy[0], bottom, h_live * SUP)
        save(np.concatenate(t + [finish(cvx)], 1), f'cyan-sizes-{where}'); rep['rows'][f'cyan-sizes-{where}'] = si + [dict(variant='thief B-vivid (reference)', height_px=round(h_live, 2))]
    json.dump(rep, open(os.path.join(OUT, 'board.json'), 'w'), indent=1)
    print(json.dumps(rep, indent=1)[:3000])
