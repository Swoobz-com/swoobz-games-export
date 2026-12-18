"""plateotty v4c: rim contrast on the RENDER (12x hi-res) of a front pose, F_stub-L.
edge px = outline of the composite a>=128 mask where F_stub-L is the top slot; run px = the given texels' footprint on that outline
(texel = floor of the probe sample position); inner = median L of F_stub-L-top px whose depth inside the composite mask is in [k, k+1]
within a disk of radius k+3 around the edge px. L = Rec.601 luma of the straight RGB. Reports edge - inner (mean, median, n) for the run
px and for the rest of the stub outline, for several k (k in hi-res px; 12 hi-res px = 1 game px).
usage: python rim4c.py <scratch> <tag> <texels json> <pid> [<pid> ...]  -> prints json"""
import json, sys, os
from pathlib import Path
import numpy as np
from scipy import ndimage as ndi
sys.path.insert(0, str(Path(__file__).parent)); from vlib import RD
S = Path(sys.argv[1]); tag = sys.argv[2]; TX = {tuple(t) for t in json.loads(Path(sys.argv[3]).read_text())['texel_union']}
D = RD(S / 'r' / f'{tag}-ex'); SLOT = 'F_stub-L'; PTAG = os.environ.get('PROBE_TAG', tag)  # the probe carries only geometry (alpha identical), so a paint trial may reuse the old probe
KS = (3, 4, 5, 6, 9)


def rim(pid):
    img = D.rgba(pid).astype(float); L = 0.299 * img[..., 0] + 0.587 * img[..., 1] + 0.114 * img[..., 2]
    a = img[..., 3]; b128, b64, top, fl = D.bits(pid); mk = a >= 128; st = top == D.sidx[SLOT]
    edge = mk & ~ndi.binary_erosion(mk) & st
    q = np.fromfile(S / 'r' / f'{PTAG}-probe' / f'{pid}__{SLOT}.f32', np.float32).reshape(-1, 5)
    runpx = np.zeros(mk.shape, bool)
    for p, x, y, *_ in q:
        if (int(np.floor(x)), int(np.floor(y))) in TX: runpx.flat[int(p)] = True
    depth = ndi.distance_transform_edt(mk)
    ys, xs = np.nonzero(edge); res = {}
    for k in KS:
        band = st & mk & (depth >= k) & (depth < k + 1); by, bx = np.nonzero(band); vals = {'run': [], 'rest': []}
        for y, x in zip(ys, xs):
            r = k + 3; sel = (np.abs(by - y) <= r) & (np.abs(bx - x) <= r); sel &= (by - y) ** 2 + (bx - x) ** 2 <= r * r
            if not sel.any(): continue
            vals['run' if runpx[y, x] else 'rest'].append(L[y, x] - float(np.median(L[by[sel], bx[sel]])))
        res[f'k{k}'] = {g: [round(float(np.mean(v)), 1), round(float(np.median(v)), 1), len(v)] if v else None for g, v in vals.items()}
    return res


out = {pid: rim(pid) for pid in sys.argv[4:]}
print(json.dumps(out))
