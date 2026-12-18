# Contact sheets for checks 3, 4, 5 (gateotty). All from MY renders + the live asset files; nothing from the maker's boards.
import json, numpy as np
from PIL import Image, ImageDraw, ImageFont
from vlib import Pose, iou, hausdorff
OUT = '../'
BG = np.array([97, 44, 65], np.float32)          # lane stone #612c41 (same ground the maker used)
try: FONT = ImageFont.truetype('arial.ttf', 13); FONTB = ImageFont.truetype('arialbd.ttf', 15)
except Exception: FONT = FONTB = ImageFont.load_default()
def over(rgba, bg=BG):
    a = rgba[..., 3:4] / 255.0; return (rgba[..., :3] * a + bg * (1 - a)).clip(0, 255).astype(np.uint8)
def canvas(w, h, col=(24, 22, 28)): return Image.new('RGB', (w, h), col)
def label(img, xy, text, bold=False, col=(235, 235, 235)): ImageDraw.Draw(img).text(xy, text, fill=col, font=FONTB if bold else FONT)
def crop_game(g, box=(56, 60)):
    """centre a game-size rgba on its alpha bbox bottom-centre in a fixed box"""
    ys, xs = np.nonzero(g[..., 3] > 10); cx = (xs.min() + xs.max()) // 2; by = ys.max()
    out = np.zeros((box[1], box[0], 4), np.float32); y0 = by - box[1] + 3; x0 = cx - box[0] // 2
    for yy in range(box[1]):
        sy = y0 + yy
        if 0 <= sy < g.shape[0]:
            for_x = np.arange(box[0]) + x0; ok = (for_x >= 0) & (for_x < g.shape[1]); out[yy, ok] = g[sy, for_x[ok]]
    return out
def up(a, k): return np.repeat(np.repeat(a, k, 0), k, 1)
# ---------------- check 3: silhouettes
c3 = {r['rig'] + r['action'] + r['view'] + r['a'] + r['b']: r for r in json.load(open('../data/c3_silhouette.json'))}
groups = [('thief', 'idle', ['idle.I1', 'idle.Ip', 'idle.I2'], ('I1', 'I2')), ('thief', 'move', ['move.W1', 'move.W2', 'move.W3', 'move.W4'], ('W1', 'W3')),
          ('cyan', 'idle', ['idle.C1', 'idle.C2', 'idle.C3', 'idle.C4'], ('C2', 'C4')), ('cyan', 'float', ['float.F0', 'float.F1', 'float.F2', 'float.F3'], ('F1', 'F3'))]
K = 4; cw, ch = 60 * K, 62 * K
rows = [(g, v) for g in groups for v in 'FSB']
img = canvas(170 + 5 * (cw + 8), 40 + len(rows) * (ch + 26))
label(img, (8, 8), 'CHECK 3 - black silhouettes at game size (x4 nearest), alpha>128. Last column: overlay of the named pair (red = only first, blue = only second).', True)
for ri, ((rig, act, poses, pair), v) in enumerate(rows):
    y = 40 + ri * (ch + 26); label(img, (8, y + ch // 2 - 10), f'{rig} {act} {v}', True)
    masks = {}
    for ci, a in enumerate(poses):
        p = Pose(rig, a, v); g = crop_game(p.game(), (60, 62)); m = g[..., 3] > 128; masks[a.split('.')[1]] = m
        tile = np.full(m.shape + (3,), 150, np.uint8); tile[m] = 0
        img.paste(Image.fromarray(up(tile, K)), (170 + ci * (cw + 8), y)); label(img, (170 + ci * (cw + 8), y + ch + 4), a.split('.')[1])
    A, B = masks[pair[0]], masks[pair[1]]
    t = np.full(A.shape + (3,), 150, np.uint8); t[A & B] = 60; t[A & ~B] = (220, 50, 50); t[B & ~A] = (40, 90, 230)
    img.paste(Image.fromarray(up(t, K)), (170 + 4 * (cw + 8), y))
    r = c3.get(rig + act + v + pair[0] + pair[1])
    if r: label(img, (170 + 4 * (cw + 8), y + ch + 4), f"{pair[0]} vs {pair[1]}: IoU {r['iou_game']:.3f}  HD {r['hausdorff_game_px']:.2f}  aligned {r['hausdorff_centroid_aligned_game_px']:.2f} px")
img.save(OUT + 'c3-silhouettes.png')
# ---------------- check 4: faces
ex = {(r['pose'], r['view']): r for r in json.load(open('../data/c4_expression.json'))['rig']}
poses = ['setup', 's46idle.f0', 'idle.C1', 'idle.C2', 'scan.SC2a', 'scan.SC2b', 'perk.P1', 'perk.P2', 'perk.P3', 'float.F0', 'float.F1', 'start.T1', 'stop.B1', 'stop.B3', 'turn.N1', 'taunt.U1', 'taunt.hop1', 'taunt.U2', 'taunt.U3']
tw, th = 190, 118; cols = 5
img = canvas(20 + cols * (tw + 10), 70 + ((len(poses) + 1 + cols - 1) // cols) * (th + 70))
label(img, (8, 8), 'CHECK 4 - cyan front faces (hi-res crop, 6 px per game px) + game size x4. open = painted white / socket ellipse; 1.0 = fully open eye.', True)
label(img, (8, 28), 'Every rig pose stays at open <= 0.29 (SLEEPY < 0.50). Last tile: the LIVE default cyan (Blender ghost, cyan_D f0), same crop scale in board px.')
for i, a in enumerate(poses + ['LIVE']):
    x = 10 + (i % cols) * (tw + 10); y = 60 + (i // cols) * (th + 70)
    if a == 'LIVE':
        im = np.asarray(Image.open('../../../../assets/ghosts-small/cyan_D.png').convert('RGBA')).astype(np.float32)[0:128, 0:128]
        s = (2 * 1.8889 * 27.5) / 128 * 6            # board px per sheet px x 6 px per board px
        big = np.asarray(Image.fromarray(im.astype(np.uint8)).resize((round(128 * s), round(128 * s)), Image.LANCZOS)).astype(np.float32)
        ys, xs = np.nonzero(big[..., 3] > 128); cy = ys.min() + int(0.30 * (ys.max() - ys.min())); cx = (xs.min() + xs.max()) // 2
        c = over(big[max(0, cy - 59):cy + 59, cx - 95:cx + 95]); img.paste(Image.fromarray(c), (x, y))
        d = json.load(open('../data/c4_expression.json'))['live_blender_cyan_f0']['D']
        label(img, (x, y + th + 2), 'LIVE default (Blender) D f0'); label(img, (x, y + th + 18), f"white {sum(e['white_board_px2'] for e in d['eyes']):.0f} board px2 (both eyes)")
        label(img, (x, y + th + 34), f"eye h/w {np.mean([e['hw'] for e in d['eyes']]):.2f}  -> OPEN, pupils inside"); continue
    p = Pose('cyan', a, 'F'); em = p.slots('^eye-(L|R)$'); ys, xs = np.nonzero(em); cy, cx = int(ys.mean()), int(xs.mean())
    c = over(p.rgba[cy - 118:cy + 118, cx - 190:cx + 190]); c = np.asarray(Image.fromarray(c).resize((tw, th), Image.LANCZOS))
    img.paste(Image.fromarray(c), (x, y))
    g = over(p.game()); gy, gx = cy // 12, cx // 12; gc = g[gy - 9:gy + 8, gx - 16:gx + 16]
    img.paste(Image.fromarray(up(gc, 2)), (x + tw - 64, y + th + 2))
    r = ex[(a, 'F')]; label(img, (x, y + th + 2), a); label(img, (x, y + th + 18), f"open {r['openness']:.2f}  white {r['white']:.0f} px2"); label(img, (x, y + th + 34), f"lid {r['lid']:.2f} eye x{r['eye_scale']:.2f} pup-out {r['pupil_out']:.0f}")
img.save(OUT + 'c4-expression.png')
# ---------------- check 5: old vs new at rest, TRUE relative scale (board 0.818 = the thief drawn 45 px tall), x4 nearest
SC = 45 / 55   # game px per board px on the user's board
def sheet_cell(path, col, row, box, board_per_px):
    im = Image.open(path).convert('RGBA'); a = np.asarray(im)[row * box[1]:(row + 1) * box[1], col * box[0]:(col + 1) * box[0]]
    k = board_per_px * SC; im2 = Image.fromarray(a).resize((max(1, round(a.shape[1] * k)), max(1, round(a.shape[0] * k))), Image.LANCZOS)
    return np.asarray(im2).astype(np.float32)
def rig_cell(rig, anim, v):
    p = Pose(rig, anim, v); g = p.game()
    if rig == 'cyan':   # my cyan render is 1 board px = 1 game px; bring it to the thief's board scale
        g = np.asarray(Image.fromarray(g.astype(np.uint8)).resize((round(g.shape[1] * SC), round(g.shape[0] * SC)), Image.LANCZOS)).astype(np.float32)
    return g
def fig_h(g):
    ys = np.nonzero((g[..., 3] > 128).any(1))[0]; return ys.max() - ys.min() + 1
T_LIVE = 2 * 1.6479 * 27.5 / 128; G_LIVE = 2 * 1.8889 * 27.5 / 128; S41 = 0.5
cols_t = [('LIVE default sheet f0', lambda v: sheet_cell(f'../../../../assets/player/walk_{ {"F": "D", "S": "L", "B": "U"}[v]}.png', 0, 0, (128, 128), T_LIVE)),
          ('NEW rig setup', lambda v: rig_cell('thief', 'setup', v)), ('NEW idle I1', lambda v: rig_cell('thief', 'idle.I1', v))]
cols_c = [('LIVE default sheet f0 (Blender ghost)', lambda v: sheet_cell(f'../../../../assets/ghosts-small/cyan_{ {"F": "D", "S": "L", "B": "U"}[v]}.png', 0, 0, (128, 128), G_LIVE)),
          ('s41 sheet cell 0 (?cast=s41, NOT default)', lambda v: sheet_cell(f'../../../../assets/cast-s41/cyan/idle-{ {"F": "front", "S": "side", "B": "back"}[v]}.png', 0, 0, (120, 112), S41)),
          ('S46 idle f0 (approved, not wired)', lambda v: rig_cell('cyan', 's46idle.f0', v)), ('NEW rig setup', lambda v: rig_cell('cyan', 'setup', v)), ('NEW idle C1', lambda v: rig_cell('cyan', 'idle.C1', v))]
K = 4; box = (60, 60)
img = canvas(150 + 5 * (box[0] * K + 12), 60 + 6 * (box[1] * K + 60))
label(img, (8, 8), 'CHECK 5 - OLD vs NEW at rest, TRUE relative size on the user board (thief 55 board px drawn 45 px => 0.818 px per board px), x4 nearest, lane stone.', True)
label(img, (8, 28), 'The cyan the game shows by default is the Blender ghost (assets/ghosts-small, 128 box, 6 cols, 12 frames); s41 is the ?cast=s41 path only.')
r = 0
for rig, cols in (('thief', cols_t), ('cyan', cols_c)):
    for v in 'FSB':
        y = 60 + r * (box[1] * K + 60); label(img, (8, y + 90), f'{rig} {v}', True)
        for ci, (name, fn) in enumerate(cols):
            g = crop_game(fn(v), box); x = 150 + ci * (box[0] * K + 12)
            img.paste(Image.fromarray(up(over(g), K)), (x, y))
            label(img, (x, y + box[1] * K + 4), name); label(img, (x, y + box[1] * K + 20), f'figure {fig_h(g)} px tall at this board scale')
        r += 1
img.save(OUT + 'c5-old-vs-new-rest.png')
print('sheets written')
