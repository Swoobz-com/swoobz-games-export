"""gateotty s49 r4: frame-to-frame outline steps on the SHEETS (symmetric Hausdorff of the a>=128 outlines, same cell/root, game px) for the changed
records, r3 vs r4, to catch a pop at a seam between re-keyed and kept frames (hit f4|f5, f12|f13, f15|f16; break B f0|f1, f25|f26; mib j4|j5) and
the X15 entry hand-off move_in_from_b front j0 vs idle_break_b front f12-f22 (the B hold it is entered from).
Also H-16 (judge instrument): per cell f5-f12 of hit, count of px whose max-channel |d| vs the cell before > 24 (composited on nothing: RGBA).
usage: steps.py <output dir> <out json>"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
O = Path(sys.argv[1]); G = 2.444444
SJ = {r: json.loads((O / f'cast-s49-sheets-{r}' / 'sheets.json').read_text(encoding='utf-8'))['figures']['thief']['clips'] for r in ('r3', 'r4')}
_im = {}
def cell(r, clip, sk, n):
    s = SJ[r][clip][sk]; f = O / f'cast-s49-sheets-{r}' / s['file']
    if f not in _im: _im[f] = np.asarray(Image.open(f).convert('RGBA')).astype(int)
    cw = s['cell'][0]; return _im[f][:, n * cw:(n + 1) * cw]
def haus(a, b, th=128):
    A, B = a[..., 3] >= th, b[..., 3] >= th
    if (A == B).all(): return 0.0
    ea, eb = A & ~ndi.binary_erosion(A), B & ~ndi.binary_erosion(B)
    da, db = ndi.distance_transform_edt(~eb), ndi.distance_transform_edt(~ea)
    return round(float(max(da[ea].max(), db[eb].max())) / G, 3)
res = {'steps': {}}
for clip, sk in (('hit', 'front'), ('idle_break_b', 'front'), ('move_in_from_b', 'front'), ('caught', 'front'), ('move_hit', 'front'), ('move_hit', 'side')):
    n = SJ['r4'][clip][sk]['frames']; lp = SJ['r4'][clip][sk]['loop']
    rng = range(1, n) if not lp else range(n)
    res['steps'][f'{clip}/{sk}'] = {r: [haus(cell(r, clip, sk, (k - 1) % n), cell(r, clip, sk, k)) for k in rng] for r in ('r3', 'r4')}
res['X15_mib_j0_vs_bB'] = {f: haus(cell('r4', 'move_in_from_b', 'front', 0), cell('r4', 'idle_break_b', 'front', f)) for f in range(12, 23)}
res['X15_mib_j0_vs_bB_r3'] = {f: haus(cell('r3', 'move_in_from_b', 'front', 0), cell('r3', 'idle_break_b', 'front', f)) for f in range(12, 23)}
res['H-16'] = {k: int((np.abs(cell('r4', 'hit', 'front', k) - cell('r4', 'hit', 'front', k - 1)).max(-1) > 24).sum()) for k in range(5, 13)}
Path(sys.argv[2]).write_text(json.dumps(res, indent=1))
for k, v in res['steps'].items():
    d = [(i, a, b) for i, (a, b) in enumerate(zip(v['r3'], v['r4'])) if abs(a - b) > 1e-9]
    print(k, 'r3 max', max(v['r3']), 'r4 max', max(v['r4']), '| r4 steps', v['r4'])
print('X15 mib j0 vs bB f12-22', res['X15_mib_j0_vs_bB'], 'r3', res['X15_mib_j0_vs_bB_r3']); print('H-16', res['H-16'])
