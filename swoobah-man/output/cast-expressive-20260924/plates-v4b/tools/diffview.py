"""plates-v4b: side-by-side old | new | diff (red) of two renders of one key, over a dark board grey. usage: diffview.py <dirA> <dirB> <out> key..."""
import sys
from pathlib import Path
import numpy as np
from PIL import Image
A, B, OUT = Path(sys.argv[1]), Path(sys.argv[2]), sys.argv[3]; rows = []
for k in sys.argv[4:]:
    a = np.asarray(Image.open(A / f'{k}.png').convert('RGBA')).astype(float); b = np.asarray(Image.open(B / f'{k}.png').convert('RGBA')).astype(float)
    bg = np.array([40, 42, 52.])
    ca = a[..., :3] * a[..., 3:] / 255 + bg * (1 - a[..., 3:] / 255); cb = b[..., :3] * b[..., 3:] / 255 + bg * (1 - b[..., 3:] / 255)
    d = np.abs(a - b).max(-1) > 0; cd = ca * 0.35; cd[d] = [255, 0, 0]
    ys, xs = np.nonzero((a[..., 3] > 0) | (b[..., 3] > 0)); y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    rows.append(np.concatenate([ca[y0:y1, x0:x1], cb[y0:y1, x0:x1], cd[y0:y1, x0:x1]], 1))
W = max(r.shape[1] for r in rows); rows = [np.pad(r, ((0, 8), (0, W - r.shape[1]), (0, 0)), constant_values=255) for r in rows]
Image.fromarray(np.concatenate(rows, 0).clip(0, 255).astype(np.uint8)).save(OUT)
