"""VIOLET +L* levels (Tim, S44: +12, approved and shipped) on the BODY = body layer + its hem (bottom-wave).  Lightness only: L* + 12 in CIE Lab on every alpha > 0
pixel, a*/b* held EXACTLY so the hue and the chroma direction never move.  Where the
result leaves sRGB the chroma is pulled in CONTINUOUSLY (binary search on C, hue and
L kept) instead of clipping RGB per channel, which would shift the hue.  Alpha is
copied through untouched.  Originals are kept as *-preS44.png.

    python output/spine-s41/violet/_levels12.py
"""
import numpy as np, shutil, os
from PIL import Image

ROOT = 'output/spine-s41/violet'
import sys
DL = float(sys.argv[1]) if len(sys.argv) > 1 else 12.0
TARGETS = [(ROOT + '/images/body.png', ROOT + '/images/body-preS44.png'),
           (ROOT + '/parts/body-inpaint.png', ROOT + '/parts/body-inpaint-preS44.png'),
           # the hem is the same body cut on its own layer: without it the figure had a 14 L* step
           # at the wave-root seam (body 54.1 / hem 33.6 against cyan's natural 55.4 / 47.4)
           (ROOT + '/images/bottom-wave.png', ROOT + '/images/bottom-wave-preS44.png'),
           (ROOT + '/parts/bottom-wave.png', ROOT + '/parts/bottom-wave-preS44.png')]

M = np.array([[0.4124564, 0.3575761, 0.1804375],
              [0.2126729, 0.7151522, 0.0721750],
              [0.0193339, 0.1191920, 0.9503041]])
Mi = np.linalg.inv(M)
WP = np.array([0.95047, 1.0, 1.08883])

def s2l(c):
    c = c / 255.0
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)

def l2s(c):
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * np.power(np.clip(c, 0, None), 1 / 2.4) - 0.055)

def f(t):
    return np.where(t > 0.008856, np.cbrt(t), 7.787 * t + 16.0 / 116.0)

def fi(t):
    t3 = t ** 3
    return np.where(t3 > 0.008856, t3, (t - 16.0 / 116.0) / 7.787)

def rgb2lab(rgb):
    xyz = s2l(rgb.astype(float)) @ M.T / WP
    fx, fy, fz = f(xyz[..., 0]), f(xyz[..., 1]), f(xyz[..., 2])
    return np.stack([116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)], -1)

def lab2rgb_lin(lab):
    fy = (lab[..., 0] + 16) / 116.0
    fx = fy + lab[..., 1] / 500.0
    fz = fy - lab[..., 2] / 200.0
    xyz = np.stack([fi(fx), fi(fy), fi(fz)], -1) * WP
    return xyz @ Mi.T

for src, keep in TARGETS:
    if not os.path.exists(keep):
        shutil.copyfile(src, keep)
    im = Image.open(keep).convert('RGBA')
    a = np.asarray(im).astype(float)
    rgb, al = a[..., :3], a[..., 3]
    lab = rgb2lab(rgb)
    L0 = lab[..., 0].copy()
    lab[..., 0] = np.clip(lab[..., 0] + DL, 0, 100)
    # continuous gamut pull: keep L and hue, shrink C until sRGB-representable
    lo = np.zeros(lab.shape[:2]); hi = np.ones(lab.shape[:2])
    for _ in range(24):
        mid = (lo + hi) / 2.0
        t = lab.copy(); t[..., 1] *= mid; t[..., 2] *= mid
        ok = ((lab2rgb_lin(t) >= -1e-6) & (lab2rgb_lin(t) <= 1 + 1e-6)).all(-1)
        lo = np.where(ok, mid, lo); hi = np.where(ok, hi, mid)
    lab[..., 1] *= lo; lab[..., 2] *= lo
    out = np.clip(l2s(np.clip(lab2rgb_lin(lab), 0, 1)) * 255.0, 0, 255)
    out = np.where(al[..., None] > 0, out, rgb)          # untouched where fully transparent
    res = np.dstack([np.round(out).astype(np.uint8), al.astype(np.uint8)])
    Image.fromarray(res, 'RGBA').save(src)
    m = al > 0
    L1 = rgb2lab(res[..., :3].astype(float))[..., 0]
    same_alpha = bool((np.asarray(Image.open(src).convert('RGBA'))[..., 3] == al).all())
    print('%-42s  mean L* %.2f -> %.2f (+%.2f) | chroma pulled on %d of %d px | alpha identical %s'
          % (os.path.basename(src), L0[m].mean(), L1[m].mean(), L1[m].mean() - L0[m].mean(),
             int((lo[m] < 0.999).sum()), int(m.sum()), same_alpha))
