import sys
from PIL import Image
from pathlib import Path
W = Path(__file__).resolve().parents[1]
def sheet(name, files, scale, out):
    ims = [Image.open(W / f).convert('RGBA') for f in files]
    tiles = []
    for im in ims:
        bg = Image.new('RGBA', im.size, (0, 255, 0, 255)) if 'rgba' in str(im.info) else None
        t = Image.alpha_composite(Image.new('RGBA', im.size, (40, 200, 60, 255)), im)
        tiles.append(t.resize((im.width * scale, im.height * scale), Image.NEAREST))
    w = sum(t.width for t in tiles) + 6 * len(tiles); h = max(t.height for t in tiles)
    s = Image.new('RGB', (w, h), (10, 10, 10)); x = 0
    for t in tiles:
        s.paste(t.convert('RGB'), (x, 0)); x += t.width + 6
    s.save(W / 'build/inspect' / out)
for n, sc in (('fA', 6), ('fB', 5), ('fE', 4)):
    sheet(n, ['clean-plates/%s-source.png' % n, 'masks/%s-rgba.png' % n, 'clean-plates/%s-plate.png' % n], sc, 'sheet-%s.png' % n)
sheet('P1', ['clean-plates/P1-source.png', 'masks/P1-rgba.png', 'clean-plates/P1-wall-plate.png'], 4, 'sheet-P1.png')
for r in ('R-a-desktop', 'R-b-desktop', 'R-c-desktop', 'R-a-phone'):
    sheet(r, ['clean-plates/rock-%s-source.png' % r, 'masks/rock-%s-rgba.png' % r, 'clean-plates/rock-%s-plate.png' % r], 6 if 'desktop' in r else 2, 'sheet-%s.png' % r)
print('ok')
