import json, sys, numpy as np
from PIL import Image, ImageFilter, ImageDraw, ImageFont
from scipy import ndimage

SRC_FILL = sys.argv[1] if len(sys.argv) > 1 else '_inpaint/harmonic.png'
MODEL    = sys.argv[2] if len(sys.argv) > 2 else 'none (harmonic Laplace fill)'
GENS     = int(sys.argv[3]) if len(sys.argv) > 3 else 0
COST     = float(sys.argv[4]) if len(sys.argv) > 4 else 0.0

body = Image.open('parts/body.png').convert('RGBA')
W, H = body.size
ba = np.asarray(body).astype(np.float64)
mask = np.asarray(Image.open('_inpaint/mask.png')) > 127

fill = Image.open(SRC_FILL).convert('RGB')
if fill.size != (W, H):
    fill = fill.resize((W, H), Image.LANCZOS)
fa = np.asarray(fill).astype(np.float64)

# 2 px feathered paste, inside the mask only
soft = np.asarray(Image.fromarray((mask * 255).astype(np.uint8))
                  .filter(ImageFilter.GaussianBlur(2.0))).astype(np.float64) / 255.0
soft = soft * mask                       # never bleed outside the mask
out = ba.copy()
for k in range(3):
    out[..., k] = ba[..., k] * (1 - soft) + fa[..., k] * soft
out[..., 3] = ba[..., 3]                 # alpha: the original, untouched
res = np.clip(out, 0, 255).astype(np.uint8)
Image.fromarray(res, 'RGBA').save('parts/body-inpaint.png')

# ---------------------------------------------------------------- gate
new = Image.open('parts/body-inpaint.png').convert('RGBA')
na = np.asarray(new)
alpha_identical = bool(np.array_equal(na[..., 3], np.asarray(body)[..., 3]))

M = json.load(open('parts.json'))
tile = Image.open('../../cast-s40r/final/cyan.png').convert('RGBA')
ta = np.asarray(tile)
order = sorted(M['parts'], key=lambda k: M['parts'][k]['z'])
setup = [k for k in order if M['parts'][k]['visible_in_setup']]
canvas = Image.new('RGBA', (W, H), (0, 0, 0, 0))
for k in setup:
    f = 'parts/body-inpaint.png' if k == 'body' else M['parts'][k]['file'].replace('output/spine-s41/cyan/', '')
    canvas.alpha_composite(Image.open(f).convert('RGBA'), (0, 0))
canvas.save('_inpaint/reassembled-inpaint.png')
ra = np.asarray(canvas)
am, bm = ta[..., 3] > 40, ra[..., 3] > 40
iou = float((am & bm).sum() / max(1, (am | bm).sum()))

# socket delta: mean RGB inside each former feature box vs a ring around it
E = json.load(open('../../cast-s40r/eyes.json'))['cyan']
yy, xx = np.mgrid[0:H, 0:W]
deltas = {}
for tag, box in (('eye-L', M['parts']['eye-L']), ('eye-R', M['parts']['eye-R']), ('mouth', M['parts']['mouth'])):
    rx, ry = M['root']['x_tile'], M['root']['y_tile']
    x0, y0 = box['x'] + rx, ry - box['y']
    w, h = box['w'], box['h']
    reg = (xx >= x0) & (xx < x0 + w) & (yy >= y0) & (yy < y0 + h)
    ring = ndimage.binary_dilation(reg, iterations=30) & ~ndimage.binary_dilation(reg, iterations=8)
    ring = ring & (na[..., 3] > 200)
    a_in = na[reg][..., :3].mean(0)
    a_rg = na[ring][..., :3].mean(0)
    deltas[tag] = dict(inside=[round(float(v), 2) for v in a_in],
                       ring=[round(float(v), 2) for v in a_rg],
                       delta=[round(float(a - b), 2) for a, b in zip(a_in, a_rg)],
                       abs_mean=round(float(np.abs(a_in - a_rg).mean()), 2))

ok = alpha_identical and iou >= 0.98 and max(d['abs_mean'] for d in deltas.values()) < 14.0
json.dump(dict(generations=GENS, model=MODEL, cost_estimate=round(COST, 3), iou=round(iou, 5),
               alpha_identical=alpha_identical, socket_delta_rgb=deltas, ok=ok),
          open('parts/inpaint-gate.json', 'w'), indent=1)
print(json.dumps(dict(iou=iou, alpha_identical=alpha_identical, deltas=deltas, ok=ok), indent=1))

# ---------------------------------------------------------------- compare.png (2x board = 90 px)
S = 90
def board(im, bgc=(238, 238, 242)):
    c = Image.new('RGBA', im.size, bgc + (255,)); c.alpha_composite(im)
    return c.convert('RGB').resize((int(im.width * S / 865.0), S), Image.LANCZOS)
cells = [('original body', board(body)),
         ('mask', Image.fromarray((mask * 255).astype(np.uint8)).convert('RGB').resize(
             (int(W * S / 865.0), S), Image.LANCZOS)),
         ('inpainted body', board(new)),
         ('orig 4x', board(body).resize((int(W * S / 865.0) * 4, S * 4), Image.NEAREST)),
         ('inpaint 4x', board(new).resize((int(W * S / 865.0) * 4, S * 4), Image.NEAREST)),
         ('REJECTED gen1 4x', Image.open('_inpaint/gen1.png').convert('RGB')
             .resize((int(W * S / 865.0), S), Image.LANCZOS)
             .resize((int(W * S / 865.0) * 4, S * 4), Image.NEAREST)),
         ('REJECTED gen2 4x', Image.open('_inpaint/gen2.png').convert('RGB')
             .resize((int(W * S / 865.0), S), Image.LANCZOS)
             .resize((int(W * S / 865.0) * 4, S * 4), Image.NEAREST))]
try:
    F = ImageFont.truetype('C:/Windows/Fonts/arialbd.ttf', 15)
except Exception:
    F = ImageFont.load_default()
pad, gap = 14, 18
wsum = sum(c[1].width for c in cells) + gap * (len(cells) - 1)
img = Image.new('RGB', (wsum + pad * 2, max(c[1].height for c in cells) + 46 + pad), (238, 238, 242))
dr = ImageDraw.Draw(img)
dr.text((pad, 8), f'CYAN body inpaint  ·  IoU {iou:.5f}  ·  alpha identical {alpha_identical}  ·  '
                  f'gens {GENS} ({MODEL})', fill=(20, 20, 26), font=F)
x = pad
for name, im2 in cells:
    img.paste(im2, (x, 40))
    dr.text((x, 40 + im2.height + 2), name, fill=(40, 40, 48), font=F)
    x += im2.width + gap
img.save('_inpaint/compare.png')
print('compare.png', img.size)
