import sys
from PIL import Image, ImageDraw
tag = sys.argv[1]
sizes = ["360x664", "375x667", "390x844", "1440x900"]
rows = []
for s in sizes:
    ims = [Image.open(f"shots/{tag}-pill-{s}-{k}.png").convert("RGB") for k in range(3)]
    rows.append((s, ims))
pad = 8
cw = max(i.width for _, ims in rows for i in ims)
ch = max(i.height for _, ims in rows for i in ims)
W = 80 + 3 * (cw + pad)
H = len(rows) * (ch + pad)
sheet = Image.new("RGB", (W, H), (30, 30, 40))
d = ImageDraw.Draw(sheet)
for r, (s, ims) in enumerate(rows):
    d.text((4, r * (ch + pad) + ch // 2), s, fill=(255, 255, 255))
    for k, im in enumerate(ims):
        sheet.paste(im, (80 + k * (cw + pad), r * (ch + pad)))
sheet.save(f"shots/{tag}-pill-sheet.png")
print(sheet.size)
