import sys
from PIL import Image, ImageDraw
# stack.py out.png file1 file2 ... : stack crops left-aligned on dark bg with a label per crop
out = sys.argv[1]; files = sys.argv[2:]
ims = [Image.open(f).convert("RGB") for f in files]
W = max(i.width for i in ims) + 20; lab = 26
H = sum(i.height + lab + 6 for i in ims) + 6
canvas = Image.new("RGB", (W, H), (30, 30, 34)); d = ImageDraw.Draw(canvas); y = 6
for f, im in zip(files, ims):
    d.text((8, y + 6), f.split("/")[-1].replace(".png", ""), fill=(255, 230, 120)); y += lab
    canvas.paste(im, (8, y)); y += im.height + 6
canvas.save(out); print(out, canvas.size)
