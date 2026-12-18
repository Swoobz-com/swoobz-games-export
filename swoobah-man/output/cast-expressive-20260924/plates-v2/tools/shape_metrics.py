"""Silhouette tear metrics on a posed thief composite (plate px; 1 plate px = 45/496 game px):
 holes    : px with alpha < 128 enclosed by the silhouette (fill_holes), minus the rest pose's own holes
 notch    : closing(sil, disk 4) - sil, minus the rest's own (concavities <= 8 px wide that the rest does not have)
 spike    : sil - opening(sil, disk 4), minus the rest's own (protrusions <= 8 px wide: flaps, ears, socket teeth)
 exposed  : px that are visible in the pose, hidden at rest (the moved part's top texel came from under a cover) - info only"""
import numpy as np
from scipy import ndimage as ndi
G = 45 / 496.0
R_OPEN = 6
def disk(r):
    y, x = np.mgrid[-r:r + 1, -r:r + 1]; return x * x + y * y <= r * r
def sil(cv): return cv[..., 3] >= 128
def metrics(cv, rest, roi=None):
    s, s0 = sil(cv), sil(rest); D = disk(R_OPEN)
    hole = ndi.binary_fill_holes(s) & ~s; hole0 = ndi.binary_fill_holes(s0) & ~s0
    notch = ndi.binary_closing(s, D) & ~s; notch0 = ndi.binary_closing(s0, D) & ~s0
    spike = s & ~ndi.binary_opening(s, D); spike0 = s0 & ~ndi.binary_opening(s0, D)
    r = {}
    for k, m, m0 in [('holes', hole, hole0), ('notch', notch, notch0), ('spike', spike, spike0)]:
        x = m & ~ndi.binary_dilation(m0, iterations=2)
        if roi is not None: x &= roi
        r[k + '_px'] = int(x.sum()); r[k + '_game_px2'] = round(float(x.sum() * G * G), 2)
    return r
