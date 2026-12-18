"""crop.py <png> <out.png> [x0 y0 x1 y1 in PLATE px] [zoom]  -- crop a still (using its .json view) to a plate-px box, at game size (zoom 1) or magnified."""
import sys, json
from PIL import Image
png, out = sys.argv[1], sys.argv[2]
box = [float(v) for v in sys.argv[3:7]] if len(sys.argv) >= 7 else [1790, 56, 2440, 950]
zoom = float(sys.argv[7]) if len(sys.argv) >= 8 else 1.0
j = json.load(open(png.replace('.png', '.json')))
v = j['view']
x0, y0, x1, y1 = [int(round(v['x'] + box[0] * v['s'])), int(round(v['y'] + box[1] * v['s'])), int(round(v['x'] + box[2] * v['s'])), int(round(v['y'] + box[3] * v['s']))]
im = Image.open(png).convert('RGB').crop((max(0, x0), max(0, y0), min(j['cw'], x1), min(j['ch'], y1)))
if zoom != 1: im = im.resize((int(im.width * zoom), int(im.height * zoom)), Image.LANCZOS)
im.save(out)
print(out, im.size)
