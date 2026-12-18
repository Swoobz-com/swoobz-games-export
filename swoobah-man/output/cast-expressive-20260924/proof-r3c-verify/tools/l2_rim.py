"""gateotty r3c: R11 rim contrast of the celebrate sleeve underside run, measured with MY instrument, r3b plate vs r3c plate.
Run = the L2 COMP-flag straight run on the a>=128 outline, top slot F_stub-L, celebrate f1 (4ffd42bb6cd8) (+ f0 twin 7eb59a29cb05 through the
same texels). Contrast = L(edge) - L(inside at depth k=5), L = Rec.709 luma of straight RGB, median.
PLATE reading (texel space, front/stub-L.png): edge = plate alpha>=128 boundary texels (8-conn erosion), inside = nearest texel at EDT depth 4.5..5.5;
  run texels = the texels my probe maps the run px to, snapped to the nearest plate-edge texel (<= 2 texels); rest = every other edge texel > 3 texels away.
COMPOSITE reading (hi-res render): edge = px whose top slot is F_stub-L with an 8-neighbour of another top slot / background, inside = nearest px
  at depth 4.5..5.5 hi-res px inside the F_stub-L top region; run px vs the rest of that edge (> 3 px from the run).
R11 PASS iff |median(run) - median(rest)| <= 10 in the reading named by R11 (plate's outline); both reported. usage: l2_rim.py <scratch> <out>"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
sys.path.insert(0, str(Path(__file__).parent)); from vlib import RD
S = Path(sys.argv[1]); SS = 12; EI = np.ones((3, 3), bool)
Dc, Db = RD(S / 'r' / 'thief-ex'), RD(S / 'r' / 'thief-b')
luma = lambda rgb: 0.2126 * rgb[..., 0] + 0.7152 * rgb[..., 1] + 0.0722 * rgb[..., 2]
def run_px(pid):
    a = Dc.alpha(pid); b128, b64, top, fl = Dc.bits(pid); mk = a >= 128
    outl = mk & ~ndi.binary_erosion(mk) & ((fl & 8) > 0) & (top == Dc.sidx['F_stub-L'])
    lab, n = ndi.label(outl, structure=EI); keep = np.zeros_like(outl)
    for i in range(1, n + 1):
        ys, xs = np.nonzero(lab == i)
        if len(xs) < 2 * SS: continue
        P = np.stack([xs, ys], 1).astype(float); P -= P.mean(0); u, s, vt = np.linalg.svd(P, full_matrices=False)
        if np.ptp(P @ vt[0]) / SS >= 2.0 and s[1] / np.sqrt(len(P)) / SS <= 1.0 / SS: keep |= lab == i
    return keep
def contrast(L, region, edge, k=5):
    dist = ndi.distance_transform_edt(region); ring = region & (dist >= k - 0.5) & (dist < k + 0.5)
    _, idx = ndi.distance_transform_edt(~ring, return_indices=True)
    ey, ex = np.nonzero(edge); iy, ix = idx[0][ey, ex], idx[1][ey, ex]
    c = np.zeros(L.shape, np.float32); c[ey, ex] = L[ey, ex] - L[iy, ix]; return c
pr = np.fromfile(S / 'r' / 'probe-F' / '4ffd42bb6cd8__F_stub-L.f32', np.float32).reshape(-1, 5)
meta = json.loads((S / 'r' / 'probe-F' / 'meta.json').read_text())['meta']['4ffd42bb6cd8']['F_stub-L']
run = run_px('4ffd42bb6cd8'); W = Dc.W
sel = run.ravel()[pr[:, 0].astype(int)]; tex = {(int(x), int(y)) for x, y in pr[sel, 1:3]}
out = {'run_hires_px': int(run.sum()), 'run_texels_probe': len(tex)}
for tag, D, imgdir in (('r3b', Db, S / 'src' / 'thief_b'), ('r3c', Dc, S / 'src' / 'thief_c')):
    P = np.asarray(Image.open(imgdir / 'images' / 'front' / 'stub-L.png').convert('RGBA')).astype(np.float32)
    L = luma(P[..., :3]); mk = P[..., 3] >= 128; edge = mk & ~ndi.binary_erosion(mk, structure=EI)
    c = contrast(L, mk, edge)
    tm = np.zeros(mk.shape, bool)
    for x, y in tex: tm[y, x] = True
    _, idx = ndi.distance_transform_edt(~edge, return_indices=True); snapped = np.zeros_like(tm)
    dE = ndi.distance_transform_edt(~edge)
    for y, x in zip(*np.nonzero(tm)):
        if dE[y, x] <= 2: snapped[idx[0][y, x], idx[1][y, x]] = True
    far = ~ndi.binary_dilation(snapped, iterations=3)
    rv, ov = c[snapped], c[edge & far]
    plate = {'run_edge_texels': int(snapped.sum()), 'median_run': round(float(np.median(rv)), 1), 'median_rest': round(float(np.median(ov)), 1), 'n_rest': int(ov.size),
             'mean_run': round(float(rv.mean()), 1), 'p25_run': round(float(np.percentile(rv, 25)), 1)}
    plate['diff'] = round(plate['median_rest'] - plate['median_run'], 1); plate['R11_PASS'] = abs(plate['diff']) <= 10
    comp = {}
    for pid, lab in (('4ffd42bb6cd8', 'celebrate f1'),):
        rgba = D.rgba(pid).astype(np.float32); top = Dc.bits(pid)[2]; reg = top == Dc.sidx['F_stub-L']
        Lc = luma(rgba[..., :3]); ed = reg & ~ndi.binary_erosion(reg, structure=EI); cc = contrast(Lc, reg, ed)
        rr = run & ed; far2 = ~ndi.binary_dilation(run, iterations=36)
        comp[lab] = {'median_run': round(float(np.median(cc[rr])), 1) if rr.any() else None, 'n_run': int(rr.sum()),
                     'median_rest': round(float(np.median(cc[ed & far2])), 1), 'n_rest': int((ed & far2).sum())}
        comp[lab]['diff'] = round(comp[lab]['median_rest'] - comp[lab]['median_run'], 1) if rr.any() else None
    out[tag] = {'plate': plate, 'composite': comp}
Path(sys.argv[2]).write_text(json.dumps(out, indent=1)); print(json.dumps(out, indent=1))
