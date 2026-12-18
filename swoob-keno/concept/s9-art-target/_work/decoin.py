import sys, numpy as np, cv2
from PIL import Image
src, dst = sys.argv[1], sys.argv[2]
im = np.array(Image.open(src).convert('RGB'))
a = im.astype(int); R, G, B = a[..., 0], a[..., 1], a[..., 2]
gold = (R > 170) & (G > 120) & (B < 130) & (R - B > 90)
roi = np.zeros_like(gold); roi[655:725, 1050:1165] = True
chest = np.zeros_like(gold); chest[590:689, 1058:1133] = True
# the six loose coins, located by eye on a 4x zoom of the 1920 plate (x, y, r)
COINS = [(1137.5, 673, 10), (1134, 693, 10), (1065, 701, 10), (1115.5, 699.5, 9), (1120, 706.5, 9), (1140, 707.5, 9)]
m = np.zeros(gold.shape, np.uint8)
for cx, cy, r in COINS: cv2.circle(m, (int(round(cx)), int(round(cy))), r, 1, -1)
m[:689, 1058:1133] = 0          # never touch the chest itself
print('masked px', int(m.sum()))
out = cv2.inpaint(im, m * 255, 7, cv2.INPAINT_TELEA)
out = cv2.GaussianBlur(out, (0, 0), 1.0) * (m[..., None] > 0) + out * (m[..., None] == 0)
Image.fromarray(out.astype(np.uint8)).save(dst)
Image.fromarray((m * 255)).save(dst.replace('.png', '_mask.png'))
