"""Procedural FX atlas for Swoob Keno (LAW: a diffusion model cannot make an alpha shoulder).
Frames, all RGBA with a real alpha shoulder, palette from THEME-AND-GRAMMAR.md:
  flash_0..2   muzzle flash (amber #ffb066, additive, 3 frames)
  shell        a short amber streak with a hot core
  splash_0..3  a volt (#00D0DE) ring expanding + fading (4 frames)
  wake         a soft mist-grey (#9aa3b2) ripple for a non-pick landing
Output: art/fx/*.png + art/fx/manifest.json. Headroom law is respected in the STILL plate: the
flash core is the only thing allowed to touch 255, and only for <= 3 frames.
"""
import json, math, os
import numpy as np
from PIL import Image

OUT = os.path.join(os.path.dirname(__file__), 'fx')
os.makedirs(OUT, exist_ok=True)
S = 128
yy, xx = np.mgrid[0:S, 0:S].astype(np.float32)
cx = cy = (S - 1) / 2
r = np.hypot(xx - cx, yy - cy) / (S / 2)          # 0 centre .. 1 edge
ang = np.arctan2(yy - cy, xx - cx)

def hexrgb(h): return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], np.float32)
AMBER, VOLT, MIST, WHITE = hexrgb('ffb066'), hexrgb('00D0DE'), hexrgb('9aa3b2'), np.array([255, 255, 255], np.float32)

def save(name, rgb, a):
    a = np.clip(a, 0, 1)
    img = np.dstack([np.clip(rgb, 0, 255), a * 255]).astype(np.uint8)
    Image.fromarray(img, 'RGBA').save(os.path.join(OUT, name + '.png'))
    return name + '.png'

manifest = {}
# muzzle flash: a spiky star, 3 frames growing then dying; hot white core -> amber skirt
for i, (scale, gain) in enumerate([(0.55, 1.0), (0.85, 0.85), (1.0, 0.45)]):
    spikes = 0.62 + 0.38 * np.cos(ang * 6) ** 2                 # 6-point star
    rr = r / (scale * spikes)
    a = np.exp(-rr ** 2 * 4.0) * gain                           # gaussian shoulder
    core = np.exp(-(r / (0.18 * scale)) ** 2 * 3.0)
    rgb = AMBER[None, None] * (1 - core[..., None]) + WHITE[None, None] * core[..., None]
    manifest[f'flash_{i}'] = save(f'flash_{i}', rgb, a)
# shell: horizontal streak, hot core at the right (nose), tail fades left
sx = (xx - cx) / (S / 2); sy = (yy - cy) / (S / 2)
tail = np.clip((sx + 0.9) / 1.7, 0, 1) ** 2 * (sx < 0.8)
a = tail * np.exp(-(sy / 0.05) ** 2) * 0.95
nose = np.exp(-(((sx - 0.75) / 0.09) ** 2 + (sy / 0.06) ** 2))
rgb = AMBER[None, None] * (1 - nose[..., None]) + WHITE[None, None] * nose[..., None]
manifest['shell'] = save('shell', rgb, np.maximum(a, nose))
# splash ring: expanding ring with a soft outer shoulder, alpha falling per frame
for i, (rad, width, gain) in enumerate([(0.18, 0.09, 0.95), (0.42, 0.11, 0.8), (0.66, 0.13, 0.5), (0.9, 0.15, 0.22)]):
    a = np.exp(-((r - rad) / width) ** 2) * gain
    rgb = np.broadcast_to(VOLT, (S, S, 3))
    manifest[f'splash_{i}'] = save(f'splash_{i}', rgb, a)
# wake: two soft concentric ripples, mist grey, low alpha
a = (np.exp(-((r - 0.35) / 0.06) ** 2) * 0.35 + np.exp(-((r - 0.6) / 0.08) ** 2) * 0.2)
manifest['wake'] = save('wake', np.broadcast_to(MIST, (S, S, 3)), a)
# measurements for the log
meas = {}
for k, f in manifest.items():
    im = np.asarray(Image.open(os.path.join(OUT, f))).astype(np.float32)
    al = im[..., 3] / 255; body = al > 0.5
    meas[k] = {'size': S, 'maxAlpha': round(float(al.max()), 3), 'bodyPx': int(body.sum()),
               'meanBrightestChannel': round(float(im[..., :3].max(axis=2)[body].mean()), 1) if body.any() else 0}
json.dump({'frames': manifest, 'size': S, 'measurements': meas}, open(os.path.join(OUT, 'manifest.json'), 'w'), indent=2)
print(json.dumps(meas, indent=1))
