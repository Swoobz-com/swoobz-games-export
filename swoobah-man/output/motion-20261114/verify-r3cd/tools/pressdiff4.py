import sys, os
import numpy as np
from PIL import Image
dW, dP = sys.argv[1], sys.argv[2]
def ld(d, n):
    p = os.path.join(d, n)
    return np.asarray(Image.open(p).convert('RGB')).astype(int) if os.path.exists(p) else None
def cnt(a, b):
    if a is None or b is None: return 'n/a'
    if a.shape != b.shape: return 'shape %s vs %s' % (a.shape, b.shape)
    d = np.abs(a - b).max(axis=2); return '%d/%d (max %d)' % ((d > 8).sum(), d.size, d.max())
names = sorted(set(f.rsplit('_idle.png', 1)[0] for f in os.listdir(dW) if f.endswith('_idle.png')))
for n in names:
    w0, p0 = ld(dW, n + '_idle.png'), ld(dP, n + '_idle.png')
    f1, a10 = ld(dW, n + '_f1.png'), ld(dW, n + '_after10.png')
    print('%-11s idle W vs pre3b: %-20s | f1 vs idle: %-22s | after10 vs idle: %s' % (n, cnt(w0, p0), cnt(f1, w0), cnt(a10, w0)))
