import sys
from PIL import Image, ImageDraw
h = sys.argv[1]; out = sys.argv[2]; kinds = sys.argv[3].split(",")
widths = [320, 340, 360, 375, 390, 414, 430]
rows = []
for c in kinds:
    for w in widths:
        for tag in ("worst",):
            p = "%s/%s-%dx%s-%s.png" % (c, c, w, h, tag)
            try: rows.append((c + " " + str(w) + "x" + h + " " + tag, Image.open(p).convert("RGB")))
            except Exception as e: print("missing", p)
W = max(im.width for _, im in rows) + 4
H = sum(im.height + 14 for _, im in rows)
canvas = Image.new("RGB", (W, H), (30, 30, 30)); d = ImageDraw.Draw(canvas); y = 0
for name, im in rows:
    d.text((2, y), name, fill=(255, 255, 0)); canvas.paste(im, (0, y + 12)); y += im.height + 14
canvas.save(out); print(out, canvas.size)
