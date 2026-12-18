"""P7b: redo the dot checks excluding frames where a cast sprite/shadow/ring touches the dot's 3-10 px neighbourhood (reduced PNG != still there)."""
import json, math
import numpy as np
from scipy import ndimage
from vm_common import *
on = load_u8(LIGHT / 'build' / 'board-desktop.png'); off = load_u8(LIGHT / 'build' / 'board-desktop-nomarks.png')
still = load_u8(LIGHT / 'img-r3' / 'board-desktop-C.png')
pm = np.abs(on.astype(int) - off.astype(int)).max(-1) > 6
lbl, n = ndimage.label(pm); cents = ndimage.center_of_mass(pm, lbl, range(1, n + 1))
G = {(c['c'], c['r']): c for c in json.loads((LIGHT / 'build' / 'geometry-desktop.json').read_text())['cells']}
sched = json.loads((WORK / 'build-r3' / 'pellet-schedule-r3.json').read_text())
cells = [tuple(map(int, k.split(','))) for k in sched['eat_frame']]
pel_all = ndimage.binary_dilation(pm, iterations=2)
rings = {}
for c in cells:
    g = G[c]; i = int(np.argmin([math.hypot(cy - g['y'], cx - g['x']) for cy, cx in cents])) + 1
    m = lbl == i; d = ndimage.distance_transform_edt(~m)
    rings[c] = np.nonzero((d >= 3) & (d <= 10) & ~pel_all)
near = np.zeros((NF, len(cells)), bool)
for k in range(NF):
    if k % 60 == 0: stop_check()
    Rp = load_u8(WORK / 'frames-r3' / 'desktop-reduced' / ('f%04d.png' % k))
    diff = (Rp != still).any(-1)
    for j, c in enumerate(cells):
        near[k, j] = diff[rings[c]].any()
p7 = json.loads((HERE / 'p7-pellets.json').read_text())
res = {'dots_with_cast_near_at_wrap': [list(c) for j, c in enumerate(cells) if near[719, j] or near[0, j]]}
bad_wrap = [o['cell'] for j, o in enumerate(p7['per_dot']) if o['dec_full']['wrap_jump_L'] > 10 and not (near[719, j] or near[0, j])]
res['dots_wrap_jump_gt10L_castfree'] = bad_wrap
# fade windows: cast near during the dot's own fade?
res['fades_with_cast_near'] = [list(c) for j, c in enumerate(cells) if near[[(sched['return_frame']['%d,%d' % c] + i) % NF for i in range(20)], j].any()]
(HERE / 'p7b-castfree.json').write_text(json.dumps(res, indent=1)); print(json.dumps(res))
