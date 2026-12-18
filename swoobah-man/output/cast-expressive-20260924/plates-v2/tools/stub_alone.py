"""Socket metrics on each front/back stub ALONE (the thing that shows when it swings up): spikes = alpha>=128 minus its opening
(disk 3), notches = closing(disk 3) minus alpha>=128, holes, dark specks (L* < 0.6 x the stub's median, alpha>=128), and the
outline roughness = perimeter / perimeter of the opened+closed shape. Plate px; game px^2 = x (45/496)^2."""
import os, json, numpy as np
from scipy import ndimage as ndi
from plib import rgb2lab, V2
from thief_lib import load_set, SRC_SET
from shape_metrics import disk, G
def perim(m): return int((m & ~ndi.binary_erosion(m)).sum())
res = {}
for v in ('front', 'back'):
    for tag, folder in (('old', SRC_SET), ('new', os.path.join(V2, 'thief', 'clay-repaired'))):
        V, P = load_set(folder, v)
        for st in ('stub-L', 'stub-R'):
            img = P[st]['img']; m = img[..., 3] >= 128; m = np.pad(m, 6)
            D = disk(3); op = ndi.binary_opening(m, D); sm = ndi.binary_closing(op, D)
            L = rgb2lab(img[..., :3])[..., 0]; Lm = np.median(L[img[..., 3] >= 128])
            r = dict(spike_px=int((m & ~op).sum()), notch_px=int((ndi.binary_closing(m, D) & ~m).sum()), holes_px=int((ndi.binary_fill_holes(m) & ~m).sum()),
                     dark_specks_px=int(((L < 0.6 * Lm) & (img[..., 3] >= 128)).sum()), roughness=round(perim(m) / max(1, perim(sm)), 3))
            res[f'{v}/{st}/{tag}'] = r; print(v, st, tag, r)
json.dump(res, open(os.path.join(V2, 'gates-stub-alone.json'), 'w'), indent=1)
