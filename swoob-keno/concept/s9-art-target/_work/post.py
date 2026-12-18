"""Composite the TRUE numeral layer (preview-s8's own perspective numerals + boat badges)
over a generated plate, cell by cell, at the generated raft/boat positions.
usage: python post.py <gen.png> <out_prefix>
writes <out_prefix>_plate1920.png, _offsets.json, _composite.png (no UI), _final.png (with production UI)
"""
import sys, json
import numpy as np, cv2
from PIL import Image

W, H = 1920, 1080
gen_path, out = sys.argv[1], sys.argv[2]
cells = json.load(open('cells.json'))
PICKS = {3, 13, 18, 27, 31, 36}          # boats
HIT = {22}                               # open chest

plate = Image.open(gen_path).convert('RGB').resize((W, H), Image.LANCZOS)
plate.save(out + '_plate1920.png')
base = np.array(Image.open('f_nonum.png').convert('RGB'))
gen = np.array(plate)

def grad(img):
    g = cv2.cvtColor(img, cv2.COLOR_RGB2GRAY).astype(np.float32)
    g = cv2.GaussianBlur(g, (0, 0), 1.2)
    gx = cv2.Sobel(g, cv2.CV_32F, 1, 0); gy = cv2.Sobel(g, cv2.CV_32F, 0, 1)
    return cv2.magnitude(gx, gy)

gb, gg = grad(base), grad(gen)
R = 16
offs = {}
for k, (x, y, w, h, v) in cells.items():
    n = int(k)
    x0, y0, x1, y1 = int(x), int(y), int(x + w), int(y + h)
    if n in PICKS: y0 -= 45                     # include the sail
    if n in HIT: y0 -= 20
    tpl = gb[y0:y1, x0:x1]
    win = gg[y0 - R:y1 + R, x0 - R:x1 + R]
    res = cv2.matchTemplate(win, tpl, cv2.TM_CCOEFF_NORMED)
    _, score, _, loc = cv2.minMaxLoc(res)
    dx, dy = loc[0] - R, loc[1] - R
    offs[n] = [dx, dy, round(float(score), 3)]

# robust: raft offsets vary smoothly; reject low-score cells to the median of their row
arr = np.array([offs[n] for n in range(1, 41)], dtype=float)
med = np.median(arr[:, :2], axis=0)
for n in range(1, 41):
    dx, dy, s = offs[n]
    if s < float(sys.argv[3] if len(sys.argv)>3 else 0.35) or abs(dx - med[0]) > 10 or abs(dy - med[1]) > 10:
        offs[n] = [int(med[0]), int(med[1]), s, 'fallback-median']
# raft cells: prefer the colour-blob measurement (blobalign.py) when given; boats/chest keep the template match
if len(sys.argv) > 4:
    blob = json.load(open(sys.argv[4]))
    rafts = [n for n in range(1, 41) if n not in PICKS | HIT and blob.get(str(n))]
    good = [(blob[str(n)]['dx'], blob[str(n)]['dtop']) for n in rafts if abs(blob[str(n)]['dx']) <= 6 and abs(blob[str(n)]['dtop']) <= 6]
    rmed = np.median(np.array(good), axis=0)
    for n in range(1, 41):
        if n in PICKS | HIT:
            continue
        b = blob.get(str(n))
        if b and abs(b['dx']) <= 6 and abs(b['dtop']) <= 6:
            offs[n] = [int(round(b['dx'])), int(round(b['dtop'])), 'blob']
        else:
            offs[n] = [int(round(rmed[0])), int(round(rmed[1])), 'blob-median']
json.dump(offs, open(out + '_offsets.json', 'w'), indent=1)

nums = np.array(Image.open('f_nums_alpha.png').convert('RGBA'))
layer = np.zeros_like(nums)
for n in range(1, 41):
    x, y, w, h, v = cells[str(n)]
    bx0, by0, bx1, by1 = int(x) - 14, int(y) - 40, int(x + w) + 14, int(y + h) + 4
    dx, dy = int(offs[n][0]), int(offs[n][1])
    piece = nums[by0:by1, bx0:bx1]
    tgt = layer[by0 + dy:by1 + dy, bx0 + dx:bx1 + dx]
    m = piece[..., 3:4] > tgt[..., 3:4]
    layer[by0 + dy:by1 + dy, bx0 + dx:bx1 + dx] = np.where(m, piece, tgt)
Image.fromarray(layer).save(out + '_numlayer.png')

comp = Image.alpha_composite(plate.convert('RGBA'), Image.fromarray(layer))
comp.convert('RGB').save(out + '_composite.png')
ui = Image.open('game_ui_alpha.png').convert('RGBA')
Image.alpha_composite(comp, ui).convert('RGB').save(out + '_final.png')
print('median offset', med, 'fallbacks', [n for n in offs if len(offs[n]) > 3])
print('offsets', {n: offs[n][:2] for n in offs})
