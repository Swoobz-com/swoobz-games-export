import json, numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage

im = Image.open('parts/body.png').convert('RGBA')
W, H = im.size
a = np.asarray(im)[..., 3]

# --- mask: measured ellipses over the two socket domes + the mouth cavity,
#     intersected with the body alpha eroded 16 px so the rim outline is never touched.
m = Image.new('L', (W, H), 0)
d = ImageDraw.Draw(m)
E = [(302, 200, 130, 124), (562, 200, 124, 124), (434, 382, 74, 80)]
for cx, cy, rx, ry in E:
    d.ellipse([cx - rx, cy - ry, cx + rx, cy + ry], fill=255)
mm = np.asarray(m) > 127
inner = ndimage.binary_erosion(a > 128, ndimage.generate_binary_structure(2, 1), iterations=16)
mm = mm & inner
Image.fromarray((mm * 255).astype(np.uint8)).save('_inpaint/mask.png')

# --- model input: body composited on a neutral mid grey so it sees the colour, not alpha
bg = Image.new('RGBA', (W, H), (128, 128, 128, 255))
bg.alpha_composite(im)
bg.convert('RGB').save('_inpaint/input.png')
print('mask px', int(mm.sum()), 'input saved', bg.size)
