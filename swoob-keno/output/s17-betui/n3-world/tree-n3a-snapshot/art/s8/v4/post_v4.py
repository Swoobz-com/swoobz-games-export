# S8 v4 hit layers: Blender passes -> sprite layers (432x488, tile frame at (40,168)). Run from art/s8/v4.
import os
import numpy as np, cv2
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
# boat wreck (5 f): f0 must match the idle hull+rig stack
wr = [over(L(f'wreck/above/{f:03d}.png'), underwater(L(f'wreck/full/{f:03d}.png'), L(f'wreck/above/{f:03d}.png'))) for f in range(5)]
# f0 IS the intact boat stack the player sees (hull + rig, above water only): the underwater tint of the
# intact hull lives in boat_water_shadow, which the consumer fades out over the wreck beat. This makes the
# boat -> wreck swap byte-identical.
ref = over(L('../v2/out/boat_rig.png'), L('../v2/out/boat_hull.png'))
wr[0] = ref
strip(wr, 'out/boat_wreck_strip.png')
back = L('out/boat_wreck_strip.png')[:, :432]
print('wreck f0 vs hull+rig max diff (after write/read)', round(float(np.abs(back - ref).max() * 255), 2), '/255')

# chest: closed = lid f0, lid open 6 f, foam, water shadow
ch = [over(L(f'chest/lid_above/{f:03d}.png'), underwater(L(f'chest/lid_full/{f:03d}.png'), L(f'chest/lid_above/{f:03d}.png'))) for f in range(6)]
save(ch[0], 'out/chest_closed.png')
strip(ch, 'out/chest_lid_open_strip.png')
save(L('chest/foam.png'), 'out/chest_foam.png')
full0 = L('chest/lid_full/000.png'); ab0 = L('chest/lid_above/000.png')
uw = np.clip(full0[..., 3] - ab0[..., 3], 0, 1)
ys, xs = np.nonzero(uw > 0.2)
cx, cy = xs.mean(), ys.min() + (ys.max() - ys.min()) * 0.3
rx = (xs.max() - xs.min()) / 2
sa = np.clip(cv2.GaussianBlur(uw, (0, 0), 10) * 0.5, 0, 0.55)
save(np.dstack([np.full(sa.shape, 0.02), np.full(sa.shape, 0.20), np.full(sa.shape, 0.25), sa]), 'out/chest_water_shadow.png')
# surfaced foam ring: widening ellipse, NO crown (must not read like the pick splash)
Y, X = np.mgrid[0:488, 0:432].astype(np.float32)
fr = []
for f in range(6):
    u = f / 5.0
    rr = rx * (0.6 + 0.45 * u)
    dd = np.hypot((X - cx) / rr, (Y - cy) / (rr * 0.64 * 0.55))
    ring = np.exp(-((dd - 1) * rr / 8.0) ** 2) * (1 - u) ** 1.1 * 0.9
    sheet = np.exp(-(dd / 0.9) ** 6) * 0.25 * (1 - u) ** 2
    A = np.clip(np.maximum(ring, sheet), 0, 1)
    fr.append(np.dstack([np.full(A.shape, 0.93), np.full(A.shape, 0.99), np.full(A.shape, 0.98), A]))
strip(fr, 'out/chest_surface_foam_strip.png')
print('chest WL centre', round(float(cx), 1), round(float(cy), 1), 'rx', round(float(rx), 1))
