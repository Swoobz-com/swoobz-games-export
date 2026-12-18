import sys
from PIL import Image, ImageDraw
# usage: bsheet.py out.png file1:label1 file2:label2 ...   (images are put side by side, same height, label strip on top)
out = sys.argv[1]; items = [a.rsplit(':', 1) for a in sys.argv[2:]]
ims = [(Image.open(f).convert('RGB'), l) for f, l in items]
h = max(i.size[1] for i, _ in ims); w = sum(i.size[0] for i, _ in ims) + 6 * (len(ims) - 1)
sheet = Image.new('RGB', (w, h + 18), (40, 40, 40)); d = ImageDraw.Draw(sheet); x = 0
for im, lab in ims:
    sheet.paste(im, (x, 18)); d.text((x + 3, 3), lab, fill=(255, 255, 0)); x += im.size[0] + 6
sheet.save(out); print(out, sheet.size)
