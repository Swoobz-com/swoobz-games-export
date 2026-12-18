"""plateotty v4c board: celebrate f0 / f1 (front), before vs after, at 1x (true size), 3x (1x box-down enlarged nearest) and 12x (hi-res),
plus |after-before| x4 at 12x and the plate crop at 8x. usage: python board4c.py <scratch>  -> plates-v4c/board/SLEEVE-RIM.png"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
sys.path.insert(0, str(Path(__file__).parent)); from vlib import down
S = Path(sys.argv[1]); H = Path(__file__).resolve().parents[1]; CAST = H.parent
BG = (40, 42, 52); SS = 12; GX, GY, GW = 79, 85, 20          # window in game px (canvas 140 x 128, root at 70,108), stub centre ~ (91.5, 97.8)
POSES = [('7eb59a29cb05', 'celebrate f0 (front)'), ('4ffd42bb6cd8', 'celebrate f1 (front)'),
         ('2604a2b174e7', 'walk F wf2 (context: one of the 59 other front poses where the underside shows; window on the change)')]


def over(rgba):
    a = rgba[..., 3:4] / 255.0; return (rgba[..., :3] * a + np.array(BG) * (1 - a)).round().clip(0, 255).astype(np.uint8)


def window(pid):
    if pid in ('7eb59a29cb05', '4ffd42bb6cd8'): return GX, GY
    o = np.asarray(Image.open(S / 'r' / 'old-ex' / f'{pid}.png').convert('RGBA')).astype(int); n = np.asarray(Image.open(S / 'r' / 'new-ex' / f'{pid}.png').convert('RGBA')).astype(int)
    ys, xs = np.nonzero(np.any(o != n, -1)); return int(round(xs.mean() / SS)) - GW // 2 - 2, int(round(ys.mean() / SS)) - GW // 2 - 2


def views(tag, pid):
    gx, gy = window(pid)
    im = np.asarray(Image.open(S / 'r' / f'{tag}-ex' / f'{pid}.png').convert('RGBA')).astype(np.float32)
    hi = im[gy * SS:(gy + GW) * SS, gx * SS:(gx + GW) * SS]; one = down(hi, SS)
    return over(one), over(hi)


rows = []
for pid, lab in POSES:
    b1, b12 = views('old', pid); a1, a12 = views('new', pid)
    d = np.abs(a12.astype(int) - b12.astype(int)).max(-1); dimg = np.zeros(b12.shape, np.uint8); dimg[..., 0] = np.clip(d * 4, 0, 255)
    dimg[..., 1] = (b12.mean(-1) * 0.25).astype(np.uint8); dimg[..., 2] = dimg[..., 1]
    rows.append((lab, pid, b1, a1, b12, a12, dimg, int((d > 0).sum()), int(d.max())))
P = 240; PAD = 10; TOP = 34
cols = ['B 1x', 'A 1x', 'before 3x', 'after 3x', 'before 12x', 'after 12x', '|diff| x4 12x']
W = PAD + 2 * (20 + 3 * PAD) + 2 * (60 + PAD) + 3 * (P + PAD); Hh = 26 + len(rows) * (P + TOP) + 26 + 8 * 32 + 30
board = Image.new('RGB', (W, Hh), (18, 18, 22)); dr = ImageDraw.Draw(board)
dr.text((PAD, 6), 'SLEEVE-RIM  plateotty v4c  front/stub-L underside light rim (RGB only, alpha identical)  window 20x20 game px  B = before (r3b export), A = after (v4c plate swapped into a copy)', fill=(255, 230, 90))
y = 26
for lab, pid, b1, a1, b12, a12, dimg, nd, md in rows:
    dr.text((PAD, y + 2), f'{lab} [{pid}]  changed hi-res px {nd}, max {md}/255', fill=(230, 230, 230)); yy = y + 18; x = PAD
    for k, (img, s) in enumerate(((b1, 1), (a1, 1), (b1, 3), (a1, 3), (b12, 1), (a12, 1), (dimg, 1))):
        pim = Image.fromarray(img).resize((img.shape[1] * s, img.shape[0] * s), Image.NEAREST); board.paste(pim, (x, yy))
        dr.text((x, yy + pim.size[1] + 1), cols[k], fill=(160, 160, 170)) if k < 4 else dr.text((x + 4, yy + 4), cols[k], fill=(255, 255, 255))
        x += pim.size[0] + (3 * PAD if s == 1 and img.shape[0] == GW else PAD)
    y += P + TOP
dr.text((PAD, y + 4), 'plate front/stub-L.png, texels x 26-66, y 92-122, 8x nearest over grey: before | after', fill=(230, 230, 230)); y += 26
for i, pth in enumerate((CAST / 'proof-r3b' / 'export' / 'thief' / 'images' / 'front' / 'stub-L.png', H / 'thief' / 'images' / 'front' / 'stub-L.png')):
    c = np.asarray(Image.open(pth).convert('RGBA')).astype(np.float32)[92:122, 26:66]
    board.paste(Image.fromarray(over(c)).resize((320, 240), Image.NEAREST), (PAD + i * 330, y))
(H / 'board').mkdir(exist_ok=True); board.save(H / 'board' / 'SLEEVE-RIM.png'); print('board', board.size)
