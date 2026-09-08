"""S40 warden rig - phase E: hand-pack the 2x atlas.

The Spine Trial CLI cannot pack (recipe section 1: `--pack` needs a value the MCP does
not send), so this is a 40-line shelf packer writing libgdx atlas format. Region names
are the attachment `path` values, so the runtime resolves them unchanged.
"""
import json, os
from PIL import Image

DST = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
IMG = os.path.join(DST, 'images')
OUT = os.path.join(DST, 'atlas')
PAD = 2

files = []
for view in ('front', 'side', 'back'):
    for f in sorted(os.listdir(os.path.join(IMG, view))):
        if f.endswith('.png'):
            files.append(('%s/%s' % (view, f[:-4]), os.path.join(IMG, view, f)))

ims = {n: Image.open(p).convert('RGBA') for n, p in files}
order = sorted(ims, key=lambda n: -ims[n].height)

W = 256
shelf_y, shelf_h, x = 0, 0, 0
place = {}
for n in order:
    im = ims[n]
    w, h = im.width + PAD, im.height + PAD
    if x + w > W:
        shelf_y += shelf_h
        shelf_h, x = 0, 0
    place[n] = (x, shelf_y)
    x += w
    shelf_h = max(shelf_h, h)
H = shelf_y + shelf_h
H = 1 << (H - 1).bit_length()

os.makedirs(OUT, exist_ok=True)
sheet = Image.new('RGBA', (W, H), (0, 0, 0, 0))
for n, (px, py) in place.items():
    sheet.alpha_composite(ims[n], (px, py))
sheet.save(os.path.join(OUT, 'warden.png'))

lines = ['warden.png', 'size: %d,%d' % (W, H), 'format: RGBA8888',
         'filter: Nearest,Nearest', 'repeat: none']
for n in sorted(place):
    im = ims[n]
    px, py = place[n]
    lines += [n, '  rotate: false', '  xy: %d, %d' % (px, py),
              '  size: %d, %d' % (im.width, im.height),
              '  orig: %d, %d' % (im.width, im.height),
              '  offset: 0, 0', '  index: -1']
open(os.path.join(OUT, 'warden.atlas'), 'w').write('\n'.join(lines) + '\n')
print('atlas %dx%d, %d regions' % (W, H, len(place)))
