
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont

OUT = 'output/cast-3d/'
BG = (11, 10, 14)
rows = json.load(open(OUT + '_rows.json'))
COLS = [('quad-near',   'quad-near   4x   (bottom ring road, biggest cells)', '-quad-near.png'),
        ('quad-far',    'quad-far   4x   (top ring road, smallest cells)',    '-quad-far.png'),
        ('c-near',      'c-near   4x   (chaser, bottom ring road)',           '-quad-c-near.png'),
        ('pixel7-crop', 'pixel7-crop   4x   (phone 412x915, DPR 2.625)',      '-pixel7-crop.png')]

def font(sz, bold=False):
    p = 'C:/Windows/Fonts/' + ('arialbd.ttf' if bold else 'arial.ttf')
    try:    return ImageFont.truetype(p, sz)
    except: return ImageFont.load_default()

F_ROW, F_SUB, F_COL = font(34, True), font(20), font(24, True)

LAB_W, HEAD_H, GX, GY, PAD = 380, 66, 26, 30, 24
tiles = [[Image.open(OUT + r['tag'] + suf).convert('RGB') for _, _, suf in COLS] for r in rows]
cw = [max(tiles[i][c].width for i in range(len(rows))) for c in range(len(COLS))]
rh = [max(t.height for t in tiles[i]) for i in range(len(rows))]

W = PAD + LAB_W + sum(cw) + GX * len(COLS) + PAD
H = PAD + HEAD_H + sum(rh) + GY * len(rows) + PAD
sheet = Image.new('RGB', (W, H), BG)
dr = ImageDraw.Draw(sheet)

x = PAD + LAB_W
for c, (_, title, _) in enumerate(COLS):
    dr.text((x + cw[c] // 2, PAD + 14), title, font=F_COL, fill=(232, 232, 238), anchor='ma')
    x += cw[c] + GX

y = PAD + HEAD_H
for i, r in enumerate(rows):
    dr.text((PAD + 8, y + rh[i] // 2 - 18), r['label'], font=F_ROW, fill=(240, 240, 246))
    dr.text((PAD + 8, y + rh[i] // 2 + 22), r['sub'],   font=F_SUB, fill=(150, 150, 162))
    x = PAD + LAB_W
    for c in range(len(COLS)):
        sheet.paste(tiles[i][c], (x, y))
        x += cw[c] + GX
    y += rh[i] + GY
sheet.save(OUT + 'CAST-3D.png')
print('CAST-3D.png %dx%d' % sheet.size)

# ---- 1x: the desktop near crop per row, the camera's 4x nearest zoom undone
# with an exact BOX/4 reduction, so these pixels ARE the shipped pixels.
ones = []
for r in rows:
    im = Image.open(OUT + r['tag'] + '-crop-near.png').convert('RGB')
    a = np.asarray(im).astype(np.float64)
    h, w = a.shape[0] // 4 * 4, a.shape[1] // 4 * 4
    a = a[:h, :w].reshape(h // 4, 4, w // 4, 4, 3).mean(axis=(1, 3))
    ones.append(Image.fromarray(np.round(a).astype(np.uint8), 'RGB'))
LW, P2, G2 = 210, 18, 16
W2 = P2 + LW + max(o.width for o in ones) + P2
H2 = P2 + sum(o.height for o in ones) + G2 * len(ones) + P2
one = Image.new('RGB', (W2, H2), BG)
d2 = ImageDraw.Draw(one)
F1 = font(19, True)
y = P2
for r, o in zip(rows, ones):
    d2.text((P2 + 6, y + o.height // 2 - 9), r['label'], font=F1, fill=(240, 240, 246))
    one.paste(o, (P2 + LW, y))
    y += o.height + G2
one.save(OUT + 'CAST-3D-1x.png')
print('CAST-3D-1x.png %dx%d  (tile %dx%d)' % (one.size + ones[0].size))

# ---- WCAG contrast: sprite mean colour (alpha-weighted) vs the mean stone in a
# 1-cell ring around it. The ring is read off <tag>-plate.png - the board with
# NO sprites on it - so neither the sprite nor its own contact shadow can
# contaminate the number it is being compared against.
def lin(c):
    c = c / 255.0
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)

def relL(rgb):
    r, g, b = lin(np.array(rgb, dtype=np.float64))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b

def ratio(c1, c2):
    a, b = relL(c1), relL(c2)
    hi, lo = max(a, b), min(a, b)
    return (hi + 0.05) / (lo + 0.05)

def sprite_mean(d):
    im = np.asarray(Image.open(os.path.join(d, 'main_U.png')).convert('RGBA')).astype(np.float64)
    a = im[..., 3]
    w = a.sum()
    return tuple((im[..., i] * a).sum() / w for i in range(3))

def ring_mean(plate, cx, cy, r_in, r_out):
    im = np.asarray(Image.open(plate).convert('RGB')).astype(np.float64)
    H, W = im.shape[:2]
    yy, xx = np.mgrid[0:H, 0:W]
    d = np.hypot(xx - cx, yy - cy)
    m = (d >= r_in) & (d <= r_out)
    return tuple(im[..., i][m].mean() for i in range(3)), int(m.sum())

lines = []
for tag in ('B-flat', 'B-shadow-lift-relit'):
    row = [r for r in rows if r['tag'] == tag][0]
    mj = json.load(open(OUT + tag + '-measure.json'))
    sm = sprite_mean(row['src'])
    dk = mj['desktop']
    ox, oy = dk['boxOrigin']
    for pos in ('near', 'far'):
        m = [x for x in dk['measured'] if x['pos'] == pos][0]
        cx = ox + m['anchorCanvas'][0] / dk['dpr']
        cy = oy + m['anchorCanvas'][1] / dk['dpr']
        s = m['cellPxCss']
        r_in = m['diameterCssPx'] / 2.0
        st, n = ring_mean(OUT + tag + '-plate.png', cx, cy, r_in, r_in + s)
        lines.append({'tag': tag, 'pos': pos, 'sprite': [round(float(v), 1) for v in sm],
                      'stone': [round(float(v), 1) for v in st], 'px': n,
                      'ratio': round(ratio(sm, st), 3),
                      'diameterCssPx': m['diameterCssPx'], 'cellPxCss': s})
json.dump(lines, open(OUT + '_contrast.json', 'w'), indent=2)
for l in lines:
    print('%-22s %-5s sprite %-20s stone %-20s -> %.3f:1' %
          (l['tag'], l['pos'], l['sprite'], l['stone'], l['ratio']))
