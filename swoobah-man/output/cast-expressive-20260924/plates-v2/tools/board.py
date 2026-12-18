"""plateotty plates-v2 (2026-09-24): ON THE REAL BOARD. Composites the thief grade candidates and the cyan (old vs new eyes, three
size options) onto characterpacman/board-plate-XL.png at the in-game camera scale, using the engine's own numbers:
  * cell geometry: js/boardxl.js cellToScreen / cellSize (board_geom.cjs, headless, view.scale 1 = plate px);
  * thief: 128 box drawn 2 * PLAYER_ART_RADIUS_CELLS (1.6479) * s wide, centred PLAYER_ART_LIFT_CELLS (0.320) * s above the cell centre;
    the live walk_D f0 figure fills 79/128 of the box (alpha>128), so the thief is 2.034 s tall;
  * cyan, s41 path: 1 board px = s / S41_TILE_BOARD_PX (27.5) screen px, rig root on the cell centre, board_px_tall 45;
  * the live default cyan (Blender ghost): 128 box drawn 2 * GHOST_ART_RADIUS_CELLS (1.8889) * s, centred GHOST_ART_LIFT_CELLS (0.5659) * s up.
The camera scale is SOLVED so the thief is 45 px tall at the median lane cell (the user's board), view.scale = 45 / (2.034 * 34.40).
Everything is drawn 4x supersampled and box-downsampled once (the engine draws with imageSmoothingQuality 'high').
Engine extras NOT drawn: spotlight ring, contact shadows, lava bounce, breath/squash. usage: python board.py"""
import os, json, numpy as np
from PIL import Image
from plib import *
from thief_lib import load_set, compose, SRC_SET

SUP = 4
PLAYER_R, PLAYER_LIFT, GHOST_R, GHOST_LIFT, TILE_BOARD = 1.6479, 0.320, 1.8889, 0.5659, 27.5
geom = json.load(open(os.path.join(TMP, 'board_geom.json')))
cells = np.array(geom['cells'])
plate = load_rgba(os.path.join(ROOT, 'characterpacman', 'board-plate-XL.png'))
if plate.shape[2] == 3: plate = np.concatenate([plate, np.full(plate.shape[:2] + (1,), 255.0)], -1)
thief_box = load_rgba(os.path.join(ROOT, 'assets', 'player', 'walk_D.png'))[0:128, 0:128]
ghost_box = load_rgba(os.path.join(ROOT, 'assets', 'ghosts-small', 'cyan_D.png'))[0:128, 0:128]
def fig_rows(a): ys = np.nonzero((a > 128).any(1))[0]; return ys.min(), ys.max() + 1
t0, t1 = fig_rows(thief_box[..., 3]); THIEF_FRAC = (t1 - t0) / 128.0            # 79/128
g0, g1 = fig_rows(ghost_box[..., 3]); GHOST_FRAC = (g1 - g0) / 128.0
S_MED = float(np.median(cells[:, 4]))
VIEW_SCALE = 45.0 / (THIEF_FRAC * 2 * PLAYER_R * S_MED)

def lava_mask():
    rgb = plate[..., :3] / 255; mx = rgb.max(-1); mn = rgb.min(-1); L = (mx + mn) / 2; d = mx - mn
    S = np.where(d > 0, d / np.maximum(1 - np.abs(2 * L - 1), 1e-6), 0)
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    H = np.where(mx == r, (60 * (g - b) / np.maximum(d, 1e-6)) % 360, np.where(mx == g, 60 * (b - r) / np.maximum(d, 1e-6) + 120, 60 * (r - g) / np.maximum(d, 1e-6) + 240))
    return (H <= 45) & (S >= 0.45) & (L >= 0.20) & (d > 0)

def pick_cells():
    lv = lava_mask(); out = {}
    fr = []
    for c, r, x, y, s in cells:
        x0, x1, y0, y1 = int(x - 1.6 * s), int(x + 1.6 * s), int(y - 1.2 * s), int(y + 1.2 * s)
        fr.append(lv[y0:y1, x0:x1].mean())
    fr = np.array(fr)
    mid = (np.abs(cells[:, 4] - S_MED) < 2.5) & (cells[:, 3] > 300) & (cells[:, 3] < 1300) & (cells[:, 2] > 800) & (cells[:, 2] < 1950)   # near the median scale, away from the board edges
    i_lane = int(np.argmin(np.where(mid, fr, 9))); i_lava = int(np.argmax(np.where(mid, fr, -1)))
    return {'lane': (cells[i_lane], float(fr[i_lane])), 'lava': (cells[i_lava], float(fr[i_lava]))}

def paste(canvas, src, cx, top):
    """alpha-composite src (straight RGBA) with its top-left at (cx - w/2, top) on canvas, integer px at SUP resolution"""
    h, w = src.shape[:2]; x0 = int(round(cx - w / 2)); y0 = int(round(top))
    ys0, xs0 = max(0, -y0), max(0, -x0); ys1, xs1 = min(h, canvas.shape[0] - y0), min(w, canvas.shape[1] - x0)
    if ys1 <= ys0 or xs1 <= xs0: return
    canvas[y0 + ys0:y0 + ys1, x0 + xs0:x0 + xs1] = over(canvas[y0 + ys0:y0 + ys1, x0 + xs0:x0 + xs1], src[ys0:ys1, xs0:xs1])

def crop_board(cell, wcells=4.2, hcells=3.6):
    """the plate region around the cell, resized to SUP x screen scale; returns canvas, the cell centre in canvas px, s (screen cell px)"""
    c, r, x, y, sp = cell; s = sp * VIEW_SCALE
    W, H = int(round(wcells * s)), int(round(hcells * s))
    k = VIEW_SCALE * SUP; half_w, half_h = W / 2 / VIEW_SCALE, H * 0.62 / VIEW_SCALE
    px0, py0 = x - half_w, y - half_h
    reg = plate[int(py0):int(py0 + H / VIEW_SCALE) + 2, int(px0):int(px0 + W / VIEW_SCALE) + 2]
    cv = resize_rgba(reg, (int(round(reg.shape[1] * k)), int(round(reg.shape[0] * k))))[:H * SUP, :W * SUP].copy()
    return cv, ((x - int(px0)) * k, (y - int(py0)) * k), s

def draw_thief_box(cv, cxy, s):
    r = PLAYER_R * s * SUP; box = resize_rgba(thief_box, (int(round(2 * r)), int(round(2 * r))))
    paste(cv, box, cxy[0], cxy[1] - PLAYER_LIFT * s * SUP - r)
    return (t1 - t0) / 128 * 2 * r / SUP, cxy[1] - PLAYER_LIFT * s * SUP - r + t1 / 128 * 2 * r     # height px, bottom (SUP px)

def draw_fig(cv, rgba, cx, bottom, height_sup):
    ys, xs = np.nonzero(rgba[..., 3] > 128); c = rgba[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    sc = height_sup / c.shape[0]; im = resize_rgba(c, (max(1, int(round(c.shape[1] * sc))), max(1, int(round(height_sup)))))
    paste(cv, im, cx, bottom - im.shape[0])

def draw_ghost_box(cv, cxy, s):
    r = GHOST_R * s * SUP; box = resize_rgba(ghost_box, (int(round(2 * r)), int(round(2 * r))))
    paste(cv, box, cxy[0], cxy[1] - GHOST_LIFT * s * SUP - r)
    return (g1 - g0) / 128 * 2 * r / SUP

def draw_rig(cv, render_rgba, SS, cxy, s, board_px_scale=1.0):
    """a rig render (root at RX,RY, SS px per board px) placed with its root on the cell centre, 1 board px = s/27.5 * scale"""
    k = s / TILE_BOARD * board_px_scale * SUP / SS
    H, W = render_rgba.shape[:2]; im = resize_rgba(render_rgba, (max(1, int(round(W * k))), max(1, int(round(H * k)))))
    return im, k

def finish(cv):
    return box_down(cv, SUP)
