import sys, glob, os
import numpy as np
from PIL import Image
d = sys.argv[1]
names = sorted(set(f.split('_f-1_before')[0] for f in os.listdir(d) if f.endswith('_f-1_before.png')))
for n in names:
    b = np.asarray(Image.open(f'{d}/{n}_f-1_before.png').convert('RGB')).astype(int)
    out = []
    for f in (1, 2, 3):
        a = np.asarray(Image.open(f'{d}/{n}_f{f:03d}_down.png').convert('RGB')).astype(int)
        diff = np.abs(a - b).max(axis=2)
        out.append((int((diff > 8).sum()), int(diff.max()), diff.size))
    print(n, 'frame1 px changed(>8):', out[0][0], 'of', out[0][2], 'maxdelta', out[0][1], '| f2', out[1][0], '| f3', out[2][0])
