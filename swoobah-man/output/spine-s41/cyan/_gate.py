"""S41 §0 gate for cyan: reassemble every layer in setup order and diff against the tile."""
import json, numpy as np
from PIL import Image, ImageDraw, ImageFont

FIGURE = 'cyan'                       # ONE variable; violet is this line (S42)
SRC = 'output/cast-s40r/final/%s.png' % FIGURE
OUT = 'output/spine-s41/' + FIGURE
M = json.load(open(f'{OUT}/parts.json'))
tile = Image.open(SRC).convert('RGBA')
W, H = tile.size
ta = np.asarray(tile)

order = sorted(M['parts'], key=lambda k: M['parts'][k]['z'])
setup = [k for k in order if M['parts'][k]['visible_in_setup']]
canvas = Image.new('RGBA', (W, H), (0, 0, 0, 0))
for k in setup:
    canvas.alpha_composite(Image.open(M['parts'][k]['file']).convert('RGBA'), (0, 0))
canvas.save(f'{OUT}/_reassembled.png')
ra = np.asarray(canvas)

am, bm = ta[..., 3] > 40, ra[..., 3] > 40
iou = float((am & bm).sum() / max(1, (am | bm).sum()))
op = ta[..., 3] > 200
d = np.abs(ra[..., :3].astype(int) - ta[..., :3].astype(int)).sum(-1)
mean_diff = float(d[op].mean())
maxd = int(d[op].max())
bad = float((d[op] > 8).mean())
cov = float((am & bm).sum() / max(1, am.sum()))
spill = float((bm & ~am).sum() / max(1, am.sum()))
print(f'REASSEMBLY GATE (setup order, eyelids hidden: {[k for k in order if k not in setup]})')
print(f'  layers composited : {len(setup)}  ({" -> ".join(setup)})')
print(f'  IoU vs tile       : {iou:.5f}   (floor 0.98)  {"PASS" if iou >= 0.98 else "FAIL"}')
print(f'  mean RGB diff     : {mean_diff:.4f} over {int(op.sum())} opaque px   '
      f'(max {maxd}, >8 on {bad*100:.4f}%)  {"PASS" if mean_diff < 1.0 else "FAIL"}')
print(f'  coverage / spill  : {cov*100:.3f}% / {spill*100:.3f}%')

E = json.load(open('output/cast-s40r/eyes.json'))[FIGURE]
k = M['scale_tile_to_rig'] / 2.0            # tile px -> BOARD px (rig is 2x board)
print(f'\nEYE BOX vs eyes.json (delta in BOARD px, tile->board k={k:.6f})')
rows = []
for tag, ref in (('eye-L', 'eye_L'), ('eye-R', 'eye_R')):
    p = M['parts'][tag]
    rx, ry = M['root']['x_tile'], M['root']['y_tile']
    cx, cy = p['x'] + rx, ry - p['y']       # back to tile top-left
    rx0, ry0, rw, rh = E[ref]['tile']
    dv = [(cx - rx0) * k, (cy - ry0) * k, (p['w'] - rw) * k, (p['h'] - rh) * k]
    rows.append((tag, [cx, cy, p['w'], p['h']], [rx0, ry0, rw, rh], dv))
    print(f'  {tag}: cut tile [{cx:.0f},{cy:.0f},{p["w"]}x{p["h"]}]  eyes.json [{rx0},{ry0},{rw}x{rh}]  '
          f'delta x{dv[0]:+.2f} y{dv[1]:+.2f} w{dv[2]:+.2f} h{dv[3]:+.2f} board px')
json.dump(dict(iou=round(iou, 5), mean_rgb_diff=round(mean_diff, 4), max_rgb_diff=maxd,
               frac_gt8=round(bad, 6), coverage=round(cov, 5), spill=round(spill, 5),
               setup_layers=setup, hidden_in_setup=[k2 for k2 in order if k2 not in setup],
               eye_delta_board_px={r[0]: dict(cut=r[1], eyes_json=r[2],
                                              delta=[round(v, 3) for v in r[3]]) for r in rows}),
          open(f'{OUT}/gate.json', 'w'), indent=1)

# ---------------------------------------------------------------- contact sheet
try:
    F = ImageFont.truetype('C:/Windows/Fonts/arialbd.ttf', 14)
    Fh = ImageFont.truetype('C:/Windows/Fonts/arialbd.ttf', 20)
except Exception:
    F = Fh = ImageFont.load_default()
C = 150
cells = [('tile', tile), ('reassembled', canvas), ('diff heat', None)] + \
        [(k2, Image.open(M['parts'][k2]['file']).convert('RGBA')) for k2 in order]
img = Image.new('RGB', (C * len(cells), C + 46), (238, 238, 242))
dr = ImageDraw.Draw(img)
dr.text((10, 10), f'CYAN · S41 §0 CUT · tile | reassembled (setup) | diff heat | every layer   ·   '
                  f'IoU {iou:.4f}  mean RGB diff {mean_diff:.3f}  rig {M["rig_height_px"]} px '
                  f'(scale {M["scale_tile_to_rig"]:.5f})', fill=(20, 20, 26), font=Fh)
for i, (name, im) in enumerate(cells):
    x = C * i
    dr.rectangle([x, 46, x + C - 1, 46 + C - 1], fill=(250, 250, 252), outline=(190, 190, 198))
    if im is None:
        v = np.clip(d * 24, 0, 255).astype(np.uint8)
        v = np.where(am | bm, v, 0)
        im = Image.fromarray(np.stack([v, v // 3, v // 3], -1)).convert('RGBA')
    s = min((C - 12) / im.width, (C - 26) / im.height)
    im2 = im.resize((max(1, int(im.width * s)), max(1, int(im.height * s))), Image.LANCZOS)
    img.paste(im2, (x + (C - im2.width) // 2, 46 + 20 + (C - 26 - im2.height) // 2), im2)
    lab = name if name in ('tile', 'reassembled', 'diff heat') else f"z{M['parts'][name]['z']} {name}"
    dr.text((x + 5, 50), lab, fill=(150, 30, 30) if name.startswith('eyelid') else (25, 25, 32), font=F)
img.save(f'{OUT}/../contact-{FIGURE}.png')
print(f'\ncontact-{FIGURE}.png {img.size}')
