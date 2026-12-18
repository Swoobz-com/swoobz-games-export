"""gateotty r3c: R11 robustness table for the celebrate f1 sleeve run (4ffd42bb6cd8, my L2 COMP run, 29 hi-res px).
Rim contrast = median over edge px of L(edge) - L(inside at depth k); L = Rec.709 luma, straight RGB. Readings:
 SIL   composite silhouette outline (a>=128, 8-erosion) px whose top slot is F_stub-L (= my r3b sleeve_edge construction); inside = nearest px at
       EDT depth k of the a>=128 silhouette that is also F_stub-L top; run = the COMP run px; rest = the other SIL px > 3 px from the run
 PLATE front/stub-L.png texels; edge = plate alpha>=th boundary; inside at depth k of that mask; run texels = probe map of the run px snapped <= 2
       texels onto the edge; rest = edge texels > 3 texels away
k in 3..6, th in (128, 64); r3b and r3c. usage: l2_rim_table.py <scratch> <out>"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
sys.path.insert(0, str(Path(__file__).parent)); from vlib import RD
S = Path(sys.argv[1]); SS = 12; EI = np.ones((3, 3), bool); PID = '4ffd42bb6cd8'
Dc, Db = RD(S / 'r' / 'thief-ex'), RD(S / 'r' / 'thief-b')
luma = lambda rgb: 0.2126 * rgb[..., 0] + 0.7152 * rgb[..., 1] + 0.0722 * rgb[..., 2]
a = Dc.alpha(PID); b128, b64, top, fl = Dc.bits(PID); mk = a >= 128; sil = mk & ~ndi.binary_erosion(mk, structure=EI)
stubtop = top == Dc.sidx['F_stub-L']
outl = sil & ((fl & 8) > 0) & stubtop; lab, n = ndi.label(outl, structure=EI); run = np.zeros_like(outl)
for i in range(1, n + 1):
    ys, xs = np.nonzero(lab == i)
    if len(xs) < 2 * SS: continue
    P = np.stack([xs, ys], 1).astype(float); P -= P.mean(0); u, s, vt = np.linalg.svd(P, full_matrices=False)
    if np.ptp(P @ vt[0]) / SS >= 2.0 and s[1] / np.sqrt(len(P)) / SS <= 1.0 / SS: run |= lab == i
def med_contrast(L, region, edge, k, valid):
    dist = ndi.distance_transform_edt(region); ring = region & valid & (dist >= k - 0.5) & (dist < k + 0.5)
    _, idx = ndi.distance_transform_edt(~ring, return_indices=True); ey, ex = np.nonzero(edge)
    c = np.full(L.shape, np.nan, np.float32); c[ey, ex] = L[ey, ex] - L[idx[0][ey, ex], idx[1][ey, ex]]; return c
pr = np.fromfile(S / 'r' / 'probe-F' / f'{PID}__F_stub-L.f32', np.float32).reshape(-1, 5)
tex = {(int(x), int(y)) for x, y in pr[run.ravel()[pr[:, 0].astype(int)], 1:3]}
rows = []
for tag, D, imgdir in (('r3b', Db, S / 'src' / 'thief_b'), ('r3c', Dc, S / 'src' / 'thief_c')):
    Lc = luma(D.rgba(PID).astype(np.float32)); SILs = sil & stubtop; far = ~ndi.binary_dilation(run, iterations=36)
    Pl = np.asarray(Image.open(imgdir / 'images' / 'front' / 'stub-L.png').convert('RGBA')).astype(np.float32); Lp = luma(Pl[..., :3])
    for k in (3, 4, 5, 6):
        c = med_contrast(Lc, mk, SILs, k * 1.0, stubtop)
        rv, ov = c[run & SILs], c[SILs & far]; rv, ov = rv[~np.isnan(rv)], ov[~np.isnan(ov)]
        rows.append({'round': tag, 'reading': 'SIL', 'k': k, 'th': 128, 'median_run': round(float(np.median(rv)), 1), 'median_rest': round(float(np.median(ov)), 1),
                     'n_run': int(rv.size), 'n_rest': int(ov.size)})
        for th in (128, 64):
            m = Pl[..., 3] >= th; e = m & ~ndi.binary_erosion(m, structure=EI); cp = med_contrast(Lp, m, e, k * 1.0, m)
            tm = np.zeros(m.shape, bool)
            for x, y in tex: tm[y, x] = True
            dE, idx = ndi.distance_transform_edt(~e, return_indices=True); sn = np.zeros_like(tm)
            for y, x in zip(*np.nonzero(tm)):
                if dE[y, x] <= 2: sn[idx[0][y, x], idx[1][y, x]] = True
            fr = ~ndi.binary_dilation(sn, iterations=3); rv, ov = cp[sn], cp[e & fr]
            rows.append({'round': tag, 'reading': 'PLATE', 'k': k, 'th': th, 'median_run': round(float(np.nanmedian(rv)), 1), 'median_rest': round(float(np.nanmedian(ov)), 1),
                         'n_run': int(sn.sum()), 'n_rest': int((e & fr).sum())})
for r in rows: r['diff_rest_minus_run'] = round(r['median_rest'] - r['median_run'], 1); r['R11_within_10'] = abs(r['diff_rest_minus_run']) <= 10
Path(sys.argv[2]).write_text(json.dumps({'run_px': int(run.sum()), 'run_texels': len(tex), 'rows': rows}, indent=1))
for r in rows: print(r)
