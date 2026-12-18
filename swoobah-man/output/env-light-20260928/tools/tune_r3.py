"""quick gate probe for the r3 C lava parameters on the desktop BOARD layer (no cast) -- tuning aid, logged in BUILD-LOG-R3."""
import sys, importlib.util, itertools, json
import numpy as np
from pathlib import Path
from scipy import ndimage
W = Path(__file__).resolve().parents[1]
sys.argv = ['x']
s = importlib.util.spec_from_file_location('r3', W / 'build-light-compare-r3.py'); R3 = importlib.util.module_from_spec(s); s.loader.exec_module(R3)
R, R2 = R3.R, R3.R2
v = R.View('desktop'); M = dict(np.load(W / 'build-r3/masks-desktop.npz'))
Pz = np.load(W / 'build/pellets-desktop.npz'); P, A = Pz['P'], Pz['A']
now = v.on; nl = R2.lava_col(now) & M['play']
Ln = R.lch(R.lab_of(now))[0]; tile = 18.9
bn = R2.band_pass(Ln, M['pool'], 1.0, 4.0)
core = M['core'] & ~M['pellets']
far = core & (ndimage.distance_transform_edt(~M['route']) >= tile)
for combo in json.loads(sys.argv_extra if False else open(W / 'build-r3/tune-grid.json').read()):
    R3.P3.update(combo)
    img, _ = R3.grade_C(v, M, 'C', P, A)
    L = R.lch(R.lab_of(img))[0]
    lc = R2.lava_col(img) & M['play']
    iou = (lc & nl).sum() / (lc | nl).sum()
    corr = np.corrcoef(bn[core], R2.band_pass(L, M['pool'], 1.0, 4.0)[core])[0, 1]
    hot = np.load(W / 'build-r3/hot-desktop.npy') & core
    t10 = far & (L >= np.quantile(L[far], 0.90))
    print(combo, 'IoU %.4f corr %.3f gap_hot %.1f gap_top10 %.1f broad %.1f' % (iou, corr, L[hot].mean() - np.median(L[core & ~hot]),
          L[t10].mean() - np.median(L[core & ~t10]), np.median(L[core & ~hot])))
