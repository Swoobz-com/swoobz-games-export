"""gateotty r3b: A7 neck run under five instrument variants on MY raster (per-slot coverage a>=128), every side pose with an exposed near stub.
v1 r3 (mine): fig & near & dil4(E,1), extent max(ptp)+1 · v2 maker metrics.py: border8(fill(fig)) & near & dil4(E,2) · v3 border8(fill(fig)) & near & dil8(E,1)
v4 base of the exposed part: E pixels 4-adjacent to fig · euclid = max pairwise distance of the v1 set. usage: a7_variants.py <scratch>"""
import json, sys
from pathlib import Path
import numpy as np
from scipy import ndimage as ndi
sys.path.insert(0, str(Path(__file__).parent)); from vlib import RD
S = Path(sys.argv[1]); D = RD(S / 'r' / 'thief-ex'); T = json.loads((S / 'tm_ex.json').read_text()); SS = 12
CR = np.array([[0, 1, 0], [1, 1, 1], [0, 1, 0]]); EI = np.ones((3, 3))
def ext(m):
    lab, n = ndi.label(m, structure=EI); out = []
    for i in range(1, n + 1):
        yy, xx = np.nonzero(lab == i); P = np.stack([xx, yy], 1)
        e = (max(np.ptp(yy), np.ptp(xx)) + 1) / SS
        d = np.sqrt(((P[:, None, :] - P[None, :, :]) ** 2).sum(-1)).max() + 1 if len(P) < 3000 else None
        out.append([round(float(e), 3), round(float(d) / SS, 3) if d is not None else None])
    return out
res = {}
for p, m in T.items():
    if not m.get('A7_runs'): continue
    b128 = D.bits(p)[0]; near = D.m(b128, ['S_stub-L']); fig = D.mnot(b128, ['S_stub-L', 'S_stub-R', 'bounds_anchor'])
    E = near & ~fig; F0 = ndi.binary_fill_holes(fig); Bd = F0 & ~ndi.binary_erosion(F0, structure=EI)
    res[p] = {'C': m['C_near'], 'exposed_px2': m['near_exposed_px2'],
              'v1': ext((near & fig) & ndi.binary_dilation(E, structure=CR)),
              'v2': ext(Bd & near & ndi.binary_dilation(E, iterations=2)),
              'v3': ext(Bd & near & ndi.binary_dilation(E, structure=EI)),
              'v4': ext(E & ndi.binary_dilation(fig, structure=CR))}
out = S.parent / 'a7_tmp.json'
Path(sys.argv[2]).write_text(json.dumps(res, indent=1))
for p, v in sorted(res.items(), key=lambda kv: kv[1]['v1'][0][0]):
    print(p, v['C'], v['exposed_px2'], 'v1', v['v1'], 'v2', v['v2'], 'v3', v['v3'], 'v4', v['v4'])
