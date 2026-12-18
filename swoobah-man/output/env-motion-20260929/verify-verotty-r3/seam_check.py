import json, numpy as np
from scipy import ndimage
from vm_common import *
M = masks()
still = load_u8(LIGHT / 'img-r3' / 'board-desktop-C.png')
F = {k: load_u8(WORK / 'frames-r3' / 'desktop-full' / ('f%04d.png' % k)) for k in (717, 718, 719, 0, 1)}
R = {k: load_u8(WORK / 'frames-r3' / 'desktop-reduced' / ('f%04d.png' % k)) for k in (718, 719, 0)}
res = {}
for a, b in ((718, 719), (719, 0), (0, 1)):
    d = np.abs(F[a].astype(int) - F[b].astype(int)).max(-1)
    zone = ndimage.binary_dilation((R.get(a, still) != still).any(-1) | (R.get(b, still) != still).any(-1), iterations=3) if a in R and b in R else None
    pel = ndimage.binary_dilation(M['pellets'], iterations=2)
    res['%d->%d' % (a, b)] = {'px_changed': int((d > 2).sum()), 'px_changed_in_pellet_mask': int(((d > 2) & pel).sum()),
                             'px_changed_in_pool': int(((d > 2) & M['pool']).sum())}
    if zone is not None:
        res['%d->%d' % (a, b)]['px_changed_outside_cast_pellets_pool'] = int(((d > 2) & ~zone & ~pel & ~ndimage.binary_dilation(M['pool'], iterations=3)).sum())
(HERE / 'seam-check.json').write_text(json.dumps(res, indent=1)); print(json.dumps(res))
