"""STYLE COMPARISON — the map plate vs every character candidate, measured the SAME way.

    python output/cast-proc/_stylecompare.py

Every sample is resampled to the same pixel scale before measuring (128 px on its short side),
so the edge number (mean luminance gradient) compares hardness of edges, not resolution.
Reported per sample: saturation (median), luminance (median / p90), edge (mean gradient x100),
light direction = luminance of the top half minus the bottom half of the figure (positive = lit
from above, negative = lit from below like the magma lights the stone).
Writes output/cast-proc/STYLE-COMPARE.png and prints the table.
"""
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont

OUT = 'output/cast-proc/'


def font(sz):
    return ImageFont.truetype('C:/Windows/Fonts/segoeui.ttf', sz)


def norm(im, mask=None, short=128):
    w, h = im.size
    s = short / min(w, h)
    im2 = im.resize((max(1, round(w * s)), max(1, round(h * s))), Image.LANCZOS)
    m2 = None
    if mask is not None:
        m2 = np.asarray(Image.fromarray((mask * 255).astype(np.uint8)).resize(im2.size, Image.BILINEAR)) > 128
    return im2, m2


def stats(im, mask=None):
    im, mask = norm(im, mask)
    a = np.asarray(im.convert('RGB')).astype(np.float32) / 255
    if mask is None:
        mask = np.ones(a.shape[:2], bool)
    px = a[mask]
    mx = px.max(1); mn = px.min(1); sat = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0)
    L = 0.2126 * a[..., 0] + 0.7152 * a[..., 1] + 0.0722 * a[..., 2]
    lum = L[mask]
    gy, gx = np.gradient(L); g = np.sqrt(gx ** 2 + gy ** 2)[mask]
    ys = np.where(mask)[0]; mid = (ys.min() + ys.max()) / 2
    top = L[:int(mid)][mask[:int(mid)]]; bot = L[int(mid):][mask[int(mid):]]
    return dict(sat=float(np.median(sat)), lum=float(np.median(lum)), p90=float(np.percentile(lum, 90)),
                edge=float(np.mean(g) * 100), light=float(np.mean(top) - np.mean(bot)))


def sprite(path):
    im = Image.open(path).convert('RGBA'); a = np.asarray(im)[..., 3] > 128
    ys, xs = np.where(a); im = im.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)); a = a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    return im, a


plate = Image.open('characterpacman/board-plate-XL.png').convert('RGB')
W, H = plate.size
rows = [('MAP  stone lane (bottom ring road)', plate.crop((int(W * 0.30), int(H * 0.855), int(W * 0.70), int(H * 0.935))), None),
        ('MAP  magma pool + stone edge', plate.crop((int(W * 0.36), int(H * 0.64), int(W * 0.50), int(H * 0.76))), None)]
# a raised stone block: the figure-like thing the map already has (a wall segment, top + south face)
rows.append(('MAP  one wall block (top + south face)', plate.crop((int(W * 0.445), int(H * 0.545), int(W * 0.555), int(H * 0.66))), None))
for lab, p in [('S30  plush player, generated (knit + fur)', 'output/cast-v2/optD/main_D.png'),
               ('S30  knitted ghost, generated', 'output/cast-v2/optD/ghost1_D.png')]:
    im, a = sprite(p); rows.append((lab, im, a))
m = json.load(open(OUT + 'proc-measure.json'))
f6 = Image.open(OUT + 'proc-f06.png').convert('RGBA')
for pos, lab in [('P1-near', 'PROC P1 ember pebble (engine-drawn)'), ('P2-near', 'PROC P2 swoob mark'), ('P3-near', 'PROC P3 magma drop'), ('H-near', 'PROC H buster')]:
    pl = [q for q in m['desktop']['measured'] if q['pos'] == pos][0]
    x, y, w, h = pl['quad']; c = pl['cellPxCss']
    # the D sprite is the second of four along the lane, 2 cells right of the anchor
    ax = x + 3 * c + 2 * c; ay = y + 3.4 * c
    crop = f6.crop((int(ax - 1.1 * c), int(ay - 1.5 * c), int(ax + 1.1 * c), int(ay + 0.9 * c)))
    rows.append((lab, crop, None))
extra = sys.argv[1:]  # optional: label=path pairs of keyed sprites to add
for e in extra:
    lab, p = e.split('=', 1)
    im, a = sprite(p); rows.append((lab, im, a))

out = Image.new('RGB', (1500, 60 + len(rows) * 140 + 30), (18, 16, 22)); d = ImageDraw.Draw(out)
d.text((20, 12), 'STIJL-VERGELIJKING  -  alles op dezelfde pixelschaal gemeten. sat = verzadiging, lum = helderheid (mediaan/p90), edge = randhardheid, light = boven-onder (negatief = van onderen belicht, zoals de magma de steen belicht)', font=font(15), fill=(232, 228, 240))
y = 60; table = []
for lab, im, mask in rows:
    st = stats(im, mask)
    tile = im.copy().convert('RGBA'); tile.thumbnail((250, 125), Image.LANCZOS)
    bgt = Image.new('RGBA', (250, 125), (40, 34, 46, 255)); bgt.alpha_composite(tile, ((250 - tile.width) // 2, (125 - tile.height) // 2)); out.paste(bgt.convert('RGB'), (20, y))
    d.text((290, y + 14), lab, font=font(19), fill=(232, 228, 240))
    d.text((290, y + 48), f"sat {st['sat']:.2f}   lum {st['lum']:.2f} / {st['p90']:.2f}   edge {st['edge']:.1f}   light {st['light']:+.2f}", font=font(17), fill=(170, 164, 185))
    table.append((lab, st)); y += 140
out.save(OUT + 'STYLE-COMPARE.png')
for lab, st in table:
    print(f"{lab:44s} sat {st['sat']:.2f}  lum {st['lum']:.2f}/{st['p90']:.2f}  edge {st['edge']:5.1f}  light {st['light']:+.2f}")
