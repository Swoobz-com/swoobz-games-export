# S8 v3 raft post: Blender passes -> sprite layers. Run from art/s8/v3:  python post_v3.py
# out/raft_{v}_idle.png, raft_{v}_break_strip.png (8 f), raft_{v}_return_strip.png (5 f), raft_{v}_foam.png
# All 432x488, tile frame at (40,168). Foam is its own layer (breathes in CSS), so idle == break f0 == return last.
import os
import numpy as np
from PIL import Image

L = lambda p: np.array(Image.open(p).convert('RGBA')).astype(np.float32) / 255
TEAL = np.array([0.10, 0.42, 0.47])


def save(a, p):
    Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)).save(p)


def over(top, bot):
    a = top[..., 3:] + bot[..., 3:] * (1 - top[..., 3:])
    c = (top[..., :3] * top[..., 3:] + bot[..., :3] * bot[..., 3:] * (1 - top[..., 3:])) / np.maximum(a, 1e-6)
    return np.dstack([c, a])


def underwater(full, above, k=0.42):
    ua = np.clip(full[..., 3] - above[..., 3], 0, 1)
    return np.dstack([full[..., :3] * 0.35 + TEAL * 0.65, ua * k])


def strip(frames, path):
    h, w = frames[0].shape[:2]
    s = np.zeros((h, w * len(frames), 4), np.float32)
    for i, f in enumerate(frames):
        s[:, i * w:(i + 1) * w] = f
    save(s, path)


os.makedirs('out', exist_ok=True)
for v in 'abc':
    fr = []
    for f in range(8):
        full = L(f'{v}/break_full/{f:03d}.png'); ab = L(f'{v}/break_above/{f:03d}.png')
        fr.append(over(ab, underwater(full, ab)))
    save(fr[0], f'out/raft_{v}_idle.png')
    strip(fr, f'out/raft_{v}_break_strip.png')
    strip([fr[i] for i in (6, 4, 2, 1, 0)], f'out/raft_{v}_return_strip.png')
    save(L(f'{v}/foam.png'), f'out/raft_{v}_foam.png')
    a = fr[0][..., 3] > 0.1; ys, xs = np.nonzero(a)
    print(v, 'bbox x', xs.min(), xs.max(), 'y', ys.min(), ys.max())
