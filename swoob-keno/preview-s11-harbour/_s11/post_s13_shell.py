"""S13 · cannonball render -> art/r3/fx/shell_0.png drop-in: 40x40 RGBA, one frame, ball centred at (20,20), diameter = the live
ball's (alpha > 26 bbox 9..31 = 23 px). Usage (from preview-s11-harbour/): python _s11/post_s13_shell.py <shell_full.png> <out.png>"""
import sys, numpy as np, cv2
from PIL import Image
src, out = sys.argv[1], sys.argv[2]
live = np.array(Image.open('../art/r3/fx/shell_0.png').convert('RGBA')).astype(np.float32)
ys, xs = np.nonzero(live[..., 3] > 26); D = float(max(xs.max() - xs.min(), ys.max() - ys.min()) + 1)        # 23
a = np.array(Image.open(src).convert('RGBA')).astype(np.float32) / 255
ys, xs = np.nonzero(a[..., 3] > 0.5); cx, cy = (xs.min() + xs.max()) / 2, (ys.min() + ys.max()) / 2; d = float(max(xs.max() - xs.min(), ys.max() - ys.min()) + 1)
s = D / d; M = np.float32([[s, 0, 20 - cx * s], [0, s, 20 - cy * s]])       # pixel-index coords: the live ball is centred on index (20, 20)
pm = np.dstack([a[..., :3] * a[..., 3:], a[..., 3:]])                                  # premultiplied for the area resample
o = cv2.warpAffine(pm, M, (40, 40), flags=cv2.INTER_AREA)
rgb = o[..., :3] / np.maximum(o[..., 3:], 1e-4)
yy, xx = np.mgrid[0:40, 0:40].astype(np.float32) + 0.5; r = np.hypot(xx - 20.5, yy - 20.5)
alpha = np.clip(D / 2 - r + 0.5, 0, 1)                                                  # an exact disc, 1 px anti-aliased edge: stays round under the in-flight rotation
alpha = np.minimum(alpha, np.clip(o[..., 3] * 4, 0, 1) + (r < D / 2 - 1))
img = np.dstack([np.clip(rgb, 0, 1), alpha]); img[alpha == 0] = 0
Image.fromarray((img * 255 + 0.5).astype(np.uint8)).save(out)
b = np.array(Image.open(out).convert('RGBA')).astype(np.float32); ys, xs = np.nonzero(b[..., 3] > 26); w = b[..., 3]
m = w > 128; L = b[..., :3][m] @ [.299, .587, .114]
print('size', b.shape[1], b.shape[0], '| bbox a>26', xs.min(), ys.min(), xs.max(), ys.max(), '| centroid', round(float((np.mgrid[0:40, 0:40][1] * w).sum() / w.sum()), 2), round(float((np.mgrid[0:40, 0:40][0] * w).sum() / w.sum()), 2),
      '| opaque px', int(m.sum()), 'mean', b[..., :3][m].mean(0).round(0).tolist(), 'luma p5/50/95/99', np.percentile(L, [5, 50, 95, 99]).round(1).tolist())
