"""Contact sheet from a capture-hud-vs.mjs folder.

  python scripts/ui/sheet.py <capdir> <out.png> --t 5000-7000 [--every 3] [--cols 3] [--w 640] [--crop x0,y0,x1,y1 (fractions)]
  python scripts/ui/sheet.py <capdir> <out.png> --files f-001005.jpg,f-002306.jpg ...

Every tile is labelled with its timestamp, phase and probe summary.
"""
import sys, json, os
from PIL import Image, ImageDraw


def main():
    a = sys.argv[1:]
    d, out = a[0], a[1]
    opt = lambda n, dflt=None: a[a.index('--' + n) + 1] if '--' + n in a else dflt
    idx = json.load(open(os.path.join(d, 'index.json')))
    rows = idx['rows']
    if opt('files'):
        want = opt('files').split(',')
        rows = [r for r in rows if r['file'] in want]
    else:
        lo, hi = [int(x) for x in opt('t', '0-999999').split('-')]
        rows = [r for r in rows if lo <= r['t'] <= hi][:: int(opt('every', 1))]
    cols = int(opt('cols', 3))
    w = int(opt('w', 640))
    crop = opt('crop')
    tiles = []
    for r in rows:
        im = Image.open(os.path.join(d, r['file'])).convert('RGB')
        if crop:
            x0, y0, x1, y1 = [float(v) for v in crop.split(',')]
            im = im.crop((int(x0 * im.width), int(y0 * im.height), int(x1 * im.width), int(y1 * im.height)))
        h = int(im.height * w / im.width)
        im = im.resize((w, h), Image.LANCZOS)
        dr = ImageDraw.Draw(im)
        label = f"{r['t']}ms {r['phase']} seg {r['seg1']}/{r['seg2']} card {r['card']['op'] if r['card'] else '-'} w{r['wards']}"
        dr.rectangle((0, 0, w, 14), fill=(0, 0, 0))
        dr.text((3, 2), label, fill=(255, 255, 0))
        tiles.append(im)
    if not tiles:
        print('no frames')
        return
    th = tiles[0].height
    rowsn = (len(tiles) + cols - 1) // cols
    sheet = Image.new('RGB', (cols * w, rowsn * th), (20, 20, 20))
    for i, t in enumerate(tiles):
        sheet.paste(t, ((i % cols) * w, (i // cols) * th))
    sheet.save(out)
    print(out, sheet.size, len(tiles), 'tiles')


main()
