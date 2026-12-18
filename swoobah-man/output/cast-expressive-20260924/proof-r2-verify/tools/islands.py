"""gateotty: detached pieces and hairline slivers on the silhouette (tears clause 'no hidden or cut edge on the outline').
island   = a connected component of the composite alpha mask other than the main figure (thresholds 1 / 64 / 128), game px^2 + its max
           alpha after a 1x box-down (what the player can see)
sliver   = mask px removed by an opening with a disc of r = 0.25 game px (3 hi-res px) that lie within 1 game px of the outline: thin
           filaments (< 0.5 game px wide); reported as area and, per component, the top slot from my rasterizer
usage: python islands.py <gv_r2 dir>"""
import json, sys, gzip
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
W = Path(sys.argv[1]); OUT = Path(__file__).resolve().parents[1] / 'data'; SS = 12
def disc(r):
    y, x = np.mgrid[-r:r + 1, -r:r + 1]; return x * x + y * y <= r * r
RUNS = json.loads((W / 'cf' / 'runs.json').read_text())
shown = {}
for n, fr in RUNS.items():
    if n.endswith('|act'):
        rig = 'cyan' if n.startswith(('cyan', 'I-12', 'I-13', 'I-14')) else 'thief'
        for r in fr: shown.setdefault((rig, r['pid']), []).append(f"{n[:-4]} k{r['k']} {r['state']}")
REST = json.loads((W / 'cf' / 'rest.json').read_text())
for rig, vv in REST.items():
    for v, pid in vv.items(): shown.setdefault((rig, pid), []).append(f'REST {v}')
res = {}
for (rig, pid), where in shown.items():
    D = W / 'render' / f'{rig}-ship'
    if not (D / f'{pid}.png').exists(): D = W / 'render' / f'{rig}-ext'
    st = json.loads((D / 'stats.json').read_text()) if (rig, str(D)) not in res else None
    im = np.asarray(Image.open(D / f'{pid}.png').convert('RGBA')); a = im[..., 3]
    r = {'where': where[:3], 'n_frames': len(where)}
    for th in (1, 64, 128):
        m = a >= th; lab, n = ndi.label(m, structure=np.ones((3, 3)))
        if n > 1:
            sz = ndi.sum(m, lab, range(1, n + 1)); main = int(np.argmax(sz)) + 1
            isl = m & (lab != main)
            H2, W2 = a.shape[0] // SS, a.shape[1] // SS
            g = (a[:H2 * SS, :W2 * SS].astype(float) * isl[:H2 * SS, :W2 * SS]).reshape(H2, SS, W2, SS).mean((1, 3))
            r[f'island_{th}'] = [round(float(isl.sum()) / SS ** 2, 3), round(float(g.max()), 1)]
        else:
            r[f'island_{th}'] = [0.0, 0.0]
    m = a >= 64
    op = ndi.binary_opening(m, structure=disc(3))
    thin = m & ~op & (ndi.distance_transform_edt(ndi.binary_fill_holes(m)) <= SS)
    lab, n = ndi.label(thin, structure=np.ones((3, 3)))
    big = 0.0; bigext = 0.0
    for i in range(1, n + 1):
        ys, xs = np.nonzero(lab == i); ext = max(np.ptp(ys), np.ptp(xs)) / SS
        if ext > bigext: bigext = ext; big = len(ys) / SS ** 2
    r['sliver_max_extent_game_px'] = round(bigext, 2); r['sliver_area_game_px2'] = round(big, 3)
    res[f'{rig}:{pid}'] = r
(OUT / 'islands.json').write_text(json.dumps(res, indent=0))
for th in (1, 64, 128):
    for rig in ('thief', 'cyan'):
        w = max((v for k, v in res.items() if k.startswith(rig)), key=lambda v: v[f'island_{th}'][0])
        cnt = sum(1 for k, v in res.items() if k.startswith(rig) and v[f'island_{th}'][0] > 0)
        print(f'island a>={th} {rig}: poses with an island {cnt}; worst {w[f"island_{th}"]} at {w["where"]}')
for rig in ('thief', 'cyan'):
    rest = [v['sliver_max_extent_game_px'] for k, v in res.items() if k.startswith(rig) and any(s.startswith('REST') for s in v['where'])]
    w = sorted((v for k, v in res.items() if k.startswith(rig)), key=lambda v: -v['sliver_max_extent_game_px'])[:6]
    print(rig, 'sliver extent at REST', rest, '| worst', [(x['sliver_max_extent_game_px'], x['where'][0]) for x in w])
