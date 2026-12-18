"""plates-v4b boards. usage: python board.py <scratch>
  board/R3B-PLATES.png       thief: per changed plate, the export pose where the defect lives: before | after at 1x (true size), 3x (1x px, nearest),
                             and a native 12x crop around the defect (red box on the 1x/3x tiles); + the F/S/B rests before | after at 3x.
  board/R3B-PLATES-ALONE.png each changed thief plate alone over dark grey: before | after | changed texels (red = alpha lowered)
  board/GRIN-1x-8x.png       cyan: calm smile | R3 grin | r3b grin, front and side, on the board, at 1x and 8x nearest, two sub-px phases
Renders: rv.mjs (gateotty's instrument copy) of the proof-r3 EXPORT json with old vs plates-v4b images, scratch dirs r/old-ex, r/new-ex, r/cyold, r/cynew."""
import sys, json
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
sys.path.insert(0, str(Path(__file__).parent))
from boardlib import on_board, nearest, board_bg
SC = Path(sys.argv[1]); HERE = Path(__file__).resolve().parents[1]; OUT = HERE / 'board'; OUT.mkdir(exist_ok=True)
CAST = HERE.parent; SRC = CAST / 'proof-r3' / 'export' / 'thief' / 'images'
BG = (18, 18, 22)
def rgba(d, k): return np.asarray(Image.open(SC / 'r' / d / f'{k}.png').convert('RGBA'))
def box(img, xy, r, col=(255, 40, 40)):
    im = Image.fromarray(img.clip(0, 255).astype(np.uint8)); dr = ImageDraw.Draw(im); x, y = xy; dr.rectangle([x - r, y - r, x + r, y + r], outline=col); return np.asarray(im).astype(float)
def label(w, h, text, fg=(235, 235, 235)):
    im = Image.new('RGB', (w, h), BG); ImageDraw.Draw(im).text((4, 2), text, fill=fg); return np.asarray(im).astype(float)
def hcat(ims, gap=8):
    H = max(i.shape[0] for i in ims); out = []
    for i in ims: out += [np.pad(i, ((0, H - i.shape[0]), (0, 0), (0, 0)), constant_values=18), np.full((H, gap, 3), 18.)]
    return np.concatenate(out[:-1], 1)
def vcat(ims, gap=6):
    W = max(i.shape[1] for i in ims); out = []
    for i in ims: out += [np.pad(i, ((0, 0), (0, W - i.shape[1]), (0, 0)), constant_values=18), np.full((gap, W, 3), 18.)]
    return np.concatenate(out, 0)
CROP1 = (38, 36, 102, 112)   # 1x tile window (game px) on the 140 x 128 canvas
def thief_row(title, key, gxy, where='lane'):
    a0, a1 = rgba('old-ex', key), rgba('new-ex', key)
    t = []
    cx, cy = 70 + gxy[0], 108 - gxy[1]
    for a in (a0, a1):
        one = on_board(a, where, crop=CROP1); t.append(box(one, (cx - CROP1[0], cy - CROP1[1]), 3))
    for a in (a0, a1):
        one = on_board(a, where, crop=CROP1); t.append(box(nearest(one, 3), ((cx - CROP1[0]) * 3 + 1, (cy - CROP1[1]) * 3 + 1), 9))
    hx, hy = int(840 + 12 * gxy[0]), int(1296 - 12 * gxy[1]); R = 60
    for a in (a0, a1):
        c = a[hy - R:hy + R, hx - R:hx + R].astype(float); al = c[..., 3:] / 255
        bg = np.full(c.shape[:2] + (3,), [40, 42, 52.]); t.append(nearest(c[..., :3] * al + bg * (1 - al), 2))
    row = hcat(t)
    return vcat([label(row.shape[1], 14, title), label(row.shape[1], 12, 'before 1x | after 1x | before 3x | after 3x | before 12x crop | after 12x crop (native render, red box = crop)', (170, 170, 170)), row], 2)
ROWS = [('L1  side/stub-L: shadow halo + cast-shadow crescent removed. walk L wf0 (thief-ex 317f6af6336d), near arm in front of the cloak edge', '317f6af6336d', (-15.3, 7.1)),
        ('L1  front/cloak-R: edge spike + echo line removed. idle f7 (1aae9a46083c)', '1aae9a46083c', (-17.2, 9.4)),
        ('L1  front/cloak-L hem specks + echo line removed. idle f7 (1aae9a46083c), hem at the ground', '1aae9a46083c', (5.5, 0.4)),
        ('L2  side/cloak-L: hidden top-rear corner pulled in ~1 game px. walk L wf8 (df71224919fb)', 'df71224919fb', (10.4, 27.2)),
        ('N3  side/cloak-R: hidden rear hem edge pulled in. side stop (c) f0 from W4 (61426617f591, not in the proof clips)', '61426617f591', (13.9, 6.7)),
        ('NEW L2 hit (2.51 px, I-5 k58-59 / I-15 k49): the far cloak front edge the stub halo used to cover. turn f1 + walk wf1 (6dd51b49b062)', '6dd51b49b062', (-14.9, 7.5)),
        ('N3 RESIDUAL (unchanged, blocked)  back/cloak collar edge. back stop (c) f2 from W1 (7bc6125e4b11)', '7bc6125e4b11', (14.6, 25.6)),
        ('N3 RESIDUAL (unchanged, blocked)  front/cloak-R collar corner. front walk wf11 LA-F-R (afb5091f3d2b)', 'afb5091f3d2b', (-14.0, 24.9))]
blocks = [thief_row(*r) for r in ROWS]
REST = json.loads((CAST / 'proof-r3' / 'build' / 'rest-pids.json').read_text())['thief']
rt = []
for v, p in REST.items():
    for d in ('old-ex', 'new-ex'): rt.append(nearest(on_board(rgba(d, p), crop=CROP1), 3))
rrow = hcat(rt)
blocks.append(vcat([label(rrow.shape[1], 14, 'REST F | S | B at 3x (1x px): before | after each. F/B rests change only in sub-16 alpha echo px + the cloak-R spike; S rest: the stub halo (interior tone)'), rrow], 2))
sheet = vcat([label(1400, 16, 'plates-v4b R3B thief plates on the characterpacman board (lane cell, 22.5 game px per tile), proof-r3 EXPORT json, raw (no post-pass)', (255, 220, 120))] + blocks)
Image.fromarray(sheet.clip(0, 255).astype(np.uint8)).save(OUT / 'R3B-PLATES.png')
# plates alone
pl_rows = []
for pl in ('side/stub-L', 'front/cloak-L', 'front/cloak-R', 'front/hood', 'back/cloak', 'side/cloak-L', 'side/cloak-R'):
    o = np.asarray(Image.open(SRC / f'{pl}.png').convert('RGBA')).astype(float); n = np.asarray(Image.open(HERE / 'thief' / 'images' / f'{pl}.png').convert('RGBA')).astype(float)
    def flat(a): al = a[..., 3:] / 255; return a[..., :3] * al + np.array([60, 60, 66.]) * (1 - al)
    ch = flat(o) * 0.35; lo = n[..., 3] < o[..., 3] - 0.5; ch[lo] = [255, 40, 40]
    s = 2 if o.shape[0] > 200 else 3
    row = hcat([nearest(flat(o), s), nearest(flat(n), s), nearest(ch, s)])
    pl_rows.append(vcat([label(row.shape[1], 14, f'{pl}  ({o.shape[1]} x {o.shape[0]}, unchanged size): before | after | alpha lowered (red)'), row], 2))
Image.fromarray(vcat(pl_rows).clip(0, 255).astype(np.uint8)).save(OUT / 'R3B-PLATES-ALONE.png')
# grin
G = []
for ph in [(0, 0), (6, 6)]:
    for view, sm, gr in (('front', 'F_smile', 'F_grin'), ('side', 'S_smile', 'S_grin')):
        cells = [('calm smile', 'cyold', sm), ('R3 grin', 'cyold', gr), ('r3b grin', 'cynew', gr)]
        ones = [on_board(rgba(d, k), ph=ph)[54:104, 45:95] for _, d, k in cells]
        big = [nearest(o, 8) for o in ones]
        tiny = hcat([np.pad(o, ((0, 0), (0, 0), (0, 0))) for o in ones], 4)
        row = hcat(big + [tiny])
        G.append(vcat([label(row.shape[1], 14, f'{view}, sub-px phase {ph}: calm smile | R3 grin | r3b grin at 8x nearest (1x px), then the three at TRUE 1x'), row], 2))
Image.fromarray(vcat([label(1300, 16, 'plates-v4b cyan GRIN (ruling R2): same shape and plate size, new colouring (dark rim + interior, eye-white upper teeth, darker tongue). Board = characterpacman lane cell', (255, 220, 120))] + G).clip(0, 255).astype(np.uint8)).save(OUT / 'GRIN-1x-8x.png')
print('boards written')
