"""Key an object off a flat (slightly vignetted) grey studio background.
usage: python key.py in.png out_rgba.png [tol]
bg model: quadratic fit of RGB over the border band; background = pixels flood-connected to the border whose colour is
within tol of the model; alpha edge = soft ramp on colour distance, then 1 px choke + unmatte against the model colour.
"""
import sys, numpy as np, cv2
from PIL import Image

src, dst = sys.argv[1], sys.argv[2]
tol = float(sys.argv[3]) if len(sys.argv) > 3 else 12.0
im = np.array(Image.open(src).convert('RGB')).astype(np.float32)
H, W, _ = im.shape
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
xn, yn = xx / W - .5, yy / H - .5
band = np.zeros((H, W), bool); b = max(8, H // 40)
band[:b] = band[-b:] = True; band[:, :b] = band[:, -b:] = True
A = np.stack([np.ones_like(xn), xn, yn, xn * xn, yn * yn, xn * yn], -1)
bg = np.zeros_like(im)
for c in range(3):
    coef, *_ = np.linalg.lstsq(A[band], im[..., c][band], rcond=None)
    bg[..., c] = A @ coef
dist = np.sqrt(((im - bg) ** 2).sum(-1))
sat = im.max(-1) - im.min(-1)
bglike = ((dist < tol) & (sat < 14)).astype(np.uint8)
# flood from the border through bg-like pixels
n, lab = cv2.connectedComponents(bglike, connectivity=4)
border_labels = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
bgmask = np.isin(lab, list(border_labels))
obj = ~bgmask
# keep the largest object components (drop specks)
n2, lab2, st, _ = cv2.connectedComponentsWithStats(obj.astype(np.uint8), 8)
keep = np.zeros_like(obj)
if n2 > 1:
    big = st[1:, cv2.CC_STAT_AREA].max()
    for i in range(1, n2):
        if st[i, cv2.CC_STAT_AREA] > big * 0.02:
            keep |= lab2 == i
# fill holes inside the object that are bg-coloured but not border-connected (already object) -> fine
alpha = keep.astype(np.float32)
# soft edge: ramp on colour distance in a 2 px ring
ring = cv2.dilate(keep.astype(np.uint8), np.ones((5, 5), np.uint8)) - cv2.erode(keep.astype(np.uint8), np.ones((5, 5), np.uint8))
soft = np.clip((dist - tol * 0.5) / (tol * 2.0), 0, 1)
alpha = np.where(ring > 0, np.minimum(np.maximum(alpha * 0.0 + soft, 0), 1) * keep.astype(np.float32) + soft * (1 - keep) * 0, alpha)
alpha = cv2.GaussianBlur(alpha, (0, 0), 0.7)
alpha = np.clip(alpha, 0, 1)
# unmatte: remove the grey background contribution from edge pixels
a3 = np.maximum(alpha[..., None], 1e-3)
fg = np.clip((im - bg * (1 - a3)) / a3, 0, 255)
fg = np.where(alpha[..., None] > 0.98, im, fg)
out = np.dstack([fg, alpha * 255]).astype(np.uint8)
Image.fromarray(out, 'RGBA').save(dst)
ys, xs = np.nonzero(alpha > 0.5)
print(dst, 'bbox', xs.min(), ys.min(), xs.max(), ys.max(), 'cover', round(float((alpha > 0.5).mean()), 4))
