import sys, os
import numpy as np
from PIL import Image, ImageDraw
vp, roi, a, b, sc = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4], int(sys.argv[5])
D = os.path.join(os.path.dirname(__file__), '..', 'cap', 'affine'); LOOK = os.path.join(os.path.dirname(__file__), '..', 'look')
A = Image.open(os.path.join(D, f'{vp}-{a}-pin0-{roi}.png')).convert('RGB'); Bm = Image.open(os.path.join(D, f'{vp}-{b}-pin0-{roi}.png')).convert('RGB')
d = np.abs(np.asarray(A).astype(int) - np.asarray(Bm).astype(int)).max(axis=2)
heat = np.zeros(d.shape + (3,), dtype=np.uint8); heat[..., 0] = np.minimum(255, d * 10); heat[..., 1] = np.minimum(255, d * 10); heat[..., 2] = np.where(d > 2, 255, np.minimum(255, d * 10))
H = Image.fromarray(heat)
ims = [A, Bm, H]; labs = [a + ' at rest', b + ' at rest', 'abs diff x10 (blue = >2 levels)']
w, h = A.size; sheet = Image.new('RGB', (3 * (w * sc) + 12, h * sc + 18), (40, 40, 40)); dr = ImageDraw.Draw(sheet)
for i, (im, l) in enumerate(zip(ims, labs)):
    sheet.paste(im.resize((w * sc, h * sc), Image.NEAREST), (i * (w * sc + 6), 18)); dr.text((i * (w * sc + 6) + 3, 3), l, fill=(255, 255, 0))
out = os.path.join(LOOK, f'affine-{vp}-{roi}-{a}-vs-{b}.png'); sheet.save(out); print(out, sheet.size)
