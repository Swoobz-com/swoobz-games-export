# diag/mkstrip.py -- python mkstrip.py NAME [cols] : tiles data/strips/NAME/f*.png into data/strips/NAME.png with labels
import sys, os, json
from PIL import Image, ImageDraw, ImageFont
HERE = os.path.dirname(os.path.abspath(__file__))
name = sys.argv[1]
cols = int(sys.argv[2]) if len(sys.argv) > 2 else 6
d = os.path.join(HERE, 'data', 'strips', name)
meta = json.load(open(os.path.join(d, 'meta.json')))
labels = meta['spec'].get('labels', {})
fr = meta['frames']
tiles = []
for f in fr:
    im = Image.open(os.path.join(d, 'f%05d.png' % f['k'])).convert('RGB')
    tiles.append((f, im))
tw = max(t[1].width for t in tiles)
th = max(t[1].height for t in tiles)
pad, lab = 6, 34
rows = (len(tiles) + cols - 1) // cols
W = cols * (tw + pad) + pad
H = rows * (th + lab + pad) + pad + 26
sheet = Image.new('RGB', (W, H), (18, 18, 22))
dr = ImageDraw.Draw(sheet)
try:
    font = ImageFont.truetype('C:/Windows/Fonts/consola.ttf', 13)
    big = ImageFont.truetype('C:/Windows/Fonts/consolab.ttf', 15)
except Exception:
    font = big = ImageFont.load_default()
dr.text((pad, 4), meta['spec'].get('title', name), fill=(255, 220, 120), font=big)
for i, (f, im) in enumerate(tiles):
    r, c = divmod(i, cols)
    x = pad + c * (tw + pad)
    y = 26 + pad + r * (th + lab + pad)
    sheet.paste(im, (x, y))
    dr.rectangle([x - 1, y - 1, x + im.width, y + im.height], outline=(90, 90, 110))
    cap = labels.get(str(f['k']), '')
    dr.text((x + 2, y + th + 2), 'k=%d  %s' % (f['k'], f.get('hs') or f['ph']), fill=(230, 230, 230), font=font)
    if cap:
        dr.text((x + 2, y + th + 17), cap, fill=(255, 140, 120), font=font)
out = os.path.join(HERE, 'data', 'strips', name + '.png')
sheet.save(out)
print(out, sheet.size)
