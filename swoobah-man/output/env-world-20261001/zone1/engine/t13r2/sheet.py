# t13r2: compose crop sheets: rows = ROIs, cols = tags. usage: python sheet.py <prefix> <vp> <out.png> tag1 tag2 ...
import sys
from PIL import Image, ImageDraw
pre, vp, out = sys.argv[1], sys.argv[2], sys.argv[3]; tags = sys.argv[4:]
rois = ['S15', 'FB', 'FN1', 'P03', 'P10', 'steam', 'lant']
ims = [[Image.open(f'{pre}-{vp}-{r}-{t}.png').convert('RGB') for t in tags] for r in rois]
cw = max(i.width for row in ims for i in row); rh = [max(i.height for i in row) for row in ims]
W = 60 + len(tags) * (cw + 6); H = 18 + sum(h + 6 for h in rh)
S = Image.new('RGB', (W, H), (20, 20, 20)); d = ImageDraw.Draw(S)
for j, t in enumerate(tags): d.text((60 + j * (cw + 6), 2), t, fill=(255, 255, 255))
y = 18
for i, r in enumerate(rois):
    d.text((2, y + 2), r, fill=(255, 255, 255))
    for j, im in enumerate(ims[i]): S.paste(im, (60 + j * (cw + 6), y))
    y += rh[i] + 6
S.save(out); print(out, S.size)
