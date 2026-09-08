"""whitecheck.py -- the S38 acceptance checks that are specific to this pass.

  1. the WHITE family's union over every posted frame of every white set, at alpha > 8 and > 128,
     against the shipped shared box [13,0,499,486]  (if it escapes -> STOP-AND-REPORT)
  2. walk frame 0's ALPHA is byte-identical to the sheet that shipped before this pass
     (only the colour was allowed to change)
"""
import os, glob, sys
import numpy as np
from PIL import Image

SM = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.chdir(SM)
BOX = (13, 0, 499, 486)
TAGS = ['ghost_s37_white'] + ['ghost_white_%s_s37' % k for k in ('taunt', 'sprint', 'strike', 'spook')]


def union(thresh):
    x0 = y0 = 10 ** 9; x1 = y1 = -1; n = 0
    for t in TAGS:
        for d in 'DULR':
            for p in sorted(glob.glob('output/fal/%s%s/f[0-9][0-9][0-9]-k.png' % (t, d))):
                a = np.asarray(Image.open(p).convert('RGBA'))
                ys, xs = np.where(a[..., 3] > thresh)
                if not len(ys): continue
                x0 = min(x0, int(xs.min())); y0 = min(y0, int(ys.min()))
                x1 = max(x1, int(xs.max()) + 1); y1 = max(y1, int(ys.max()) + 1)
                n += 1
    return (x0, y0, x1, y1), n


print('shared box %s' % (BOX,))
for th in (8, 60, 128):
    u, n = union(th)
    inside = u[0] >= BOX[0] and u[1] >= BOX[1] and u[2] <= BOX[2] and u[3] <= BOX[3]
    print('  white union alpha > %3d  %s over %d frames  ->  %s'
          % (th, u, n, 'INSIDE' if inside else 'ESCAPES'))

print('')
for d in 'DULR':
    a = np.asarray(Image.open('assets/ghost-white/walk_%s.png' % d).convert('RGBA'))
    b = np.asarray(Image.open('output/cast-s38/before/walk_%s.png' % d).convert('RGBA'))
    if a.shape != b.shape:
        print('  walk_%s SHAPE CHANGED %s vs %s' % (d, a.shape, b.shape)); continue
    tile = (slice(0, 256), slice(0, 256))          # frame 0 = the top-left 256 box of the 6-col sheet
    da = np.abs(a[tile][..., 3].astype(int) - b[tile][..., 3].astype(int))
    dr = np.abs(a[tile][..., :3].astype(int) - b[tile][..., :3].astype(int))
    print('  walk_%s f0  alpha max|diff| %d  (%s)   colour max|diff| %d'
          % (d, da.max(), 'BYTE-IDENTICAL' if da.max() == 0 else 'CHANGED', dr.max()))
