import sys, os
import numpy as np
from PIL import Image
vp = sys.argv[1]; D = os.path.join(os.path.dirname(__file__), '..', 'cap', 'affine')
def load(b, t, r): return np.asarray(Image.open(os.path.join(D, f'{vp}-{b}-pin{t}-{r}.png')).convert('RGB')).astype(int)
def cmp(a, b):
    d = np.abs(a - b).max(axis=2); return int((d > 2).sum()), int(d.max()), round(float(d.mean()), 4), d.size
print('pair | ROI | pin | px>2 / max / mean / roiPx')
for (x, y) in [('v4', 'v6'), ('v4', 'v6eps0'), ('v6', 'v6eps0')]:
    for t in (0, 9000):
        for r in ('FN1', 'FB', 'S15', 'P10', 'E1', 'SN1', 'steam'):
            print(f'{x} vs {y} | {r} | pin{t} |', cmp(load(x, t, r), load(y, t, r)))
