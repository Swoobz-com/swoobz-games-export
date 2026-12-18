import sys, os
import numpy as np
from PIL import Image
vp = sys.argv[1]; D = os.path.join(os.path.dirname(__file__), '..', 'cap', 'e0cmp')
def L(b, r): return np.asarray(Image.open(os.path.join(D, f'{vp}-{b}-{r}.png')).convert('RGB')).astype(int)
def cmp(a, b):
    d = np.abs(a - b).max(axis=2); return f'{int((d > 2).sum())}/{int(d.max())}/{round(float(d.mean()), 3)} of {d.size}'
for (x, y) in [('v4', 'v6'), ('v4', 'v5'), ('v5', 'v6')]:
    print(f'--- {x} vs {y}')
    for r in ('S15', 'FN1', 'FB', 'P10', 'E1', 'P03', 'SN1', 'bank', 'steam'): print(f'  {r:6}', cmp(L(x, r), L(y, r)))
