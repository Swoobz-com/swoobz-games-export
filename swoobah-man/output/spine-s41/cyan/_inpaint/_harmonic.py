"""Harmonic (Laplace) fill of the mask from its own boundary — no invention, no new highlights."""
import numpy as np
from PIL import Image

im = Image.open('parts/body.png').convert('RGBA')
arr = np.asarray(im).astype(np.float64)
mask = np.asarray(Image.open('_inpaint/mask.png')) > 127

def solve(ch, mask, iters=3000):
    u = ch.copy()
    # coarse-to-fine pyramid init
    levels = []
    c, m = ch.copy(), mask.copy()
    for _ in range(5):
        c = c[::2, ::2].copy(); m = m[::2, ::2].copy()
        levels.append((c, m))
    prev = None
    for c, m in reversed(levels):
        if prev is not None:
            up = np.repeat(np.repeat(prev, 2, 0), 2, 1)[:c.shape[0], :c.shape[1]]
            c = np.where(m, up, c)
        for _ in range(400):
            s = np.zeros_like(c)
            s[1:-1, 1:-1] = (c[:-2, 1:-1] + c[2:, 1:-1] + c[1:-1, :-2] + c[1:-1, 2:]) / 4.0
            c = np.where(m, s, c)
        prev = c
    up = np.repeat(np.repeat(prev, 2, 0), 2, 1)[:ch.shape[0], :ch.shape[1]]
    u = np.where(mask, up, ch)
    for _ in range(iters):
        s = np.zeros_like(u)
        s[1:-1, 1:-1] = (u[:-2, 1:-1] + u[2:, 1:-1] + u[1:-1, :-2] + u[1:-1, 2:]) / 4.0
        u = np.where(mask, s, u)
    return u

out = arr.copy()
for k in range(3):
    out[..., k] = solve(arr[..., k], mask)
out[..., 3] = arr[..., 3]                       # alpha untouched
res = np.clip(out, 0, 255).astype(np.uint8)
Image.fromarray(res, 'RGBA').save('_inpaint/harmonic.png')
print('harmonic done')
