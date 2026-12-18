"""gateotty r3c: R11 at GAME SIZE. celebrate f1 (4ffd42bb6cd8) and f0 (7eb59a29cb05) box-downed to 1x at 16 sub-px phases (premultiplied, straight RGB
out, vlib.down). Edge 1x px = a1x >= 128 silhouette outline px (8-erosion) whose hi-res block is >= 50 % F_stub-L top; RUN px = those whose block
holds a px of my L2 run (f1 run px; f0 uses the same texels = the f1 run mapped through my probe is not needed: f0 has the same keys but 1 % squash,
so the f0 run is located as the f0 silhouette px that sample the run texels). Contrast = L(edge px) - L(px 1 game px inward along the EDT).
Reported: median run vs median rest (rest = other stub edge px > 2 px from the run), per phase and pooled; r3b vs r3c. usage: l2_rim_1x.py <scratch> <out>"""
import json, sys
from pathlib import Path
import numpy as np
from scipy import ndimage as ndi
sys.path.insert(0, str(Path(__file__).parent)); from vlib import RD, down
S = Path(sys.argv[1]); SS = 12; EI = np.ones((3, 3), bool)
Dc, Db = RD(S / 'r' / 'thief-ex'), RD(S / 'r' / 'thief-b')
luma = lambda rgb: 0.2126 * rgb[..., 0] + 0.7152 * rgb[..., 1] + 0.0722 * rgb[..., 2]
def run_of(pid):
    a = Dc.alpha(pid); b128, b64, top, fl = Dc.bits(pid); mk = a >= 128; sil = mk & ~ndi.binary_erosion(mk, structure=EI)
    return sil & ((fl & 8) > 0) & (top == Dc.sidx['F_stub-L']), top == Dc.sidx['F_stub-L']
out = {}
for pid, name in (('4ffd42bb6cd8', 'celebrate f1'), ('7eb59a29cb05', 'celebrate f0')):
    runm, stub = run_of(pid)
    for tag, D in (('r3b', Db), ('r3c', Dc)):
        R, O = [], []
        for py in (0, 3, 6, 9):
            for px in (0, 3, 6, 9):
                g = down(D.rgba(pid), SS, (px, py)); a1 = g[..., 3] >= 128; L = luma(g[..., :3])
                sil = a1 & ~ndi.binary_erosion(a1, structure=EI)
                st = stub[py:, px:]; h2, w2 = g.shape[:2]; st = st[:h2 * SS, :w2 * SS].reshape(h2, SS, w2, SS).mean((1, 3)) >= 0.5
                rr = runm[py:, px:][:h2 * SS, :w2 * SS].reshape(h2, SS, w2, SS).any((1, 3))
                edge = sil & st; dist = ndi.distance_transform_edt(a1); ring = a1 & (dist >= 1.5) & (dist < 2.5)
                _, idx = ndi.distance_transform_edt(~ring, return_indices=True)
                c = np.full(L.shape, np.nan); ey, ex = np.nonzero(edge); c[ey, ex] = L[ey, ex] - L[idx[0][ey, ex], idx[1][ey, ex]]
                far = ~ndi.binary_dilation(rr, iterations=2)
                R += list(c[edge & rr][~np.isnan(c[edge & rr])]); O += list(c[edge & far][~np.isnan(c[edge & far])])
        out[f'{name} {tag}'] = {'median_run': round(float(np.median(R)), 1) if R else None, 'n_run': len(R), 'median_rest': round(float(np.median(O)), 1), 'n_rest': len(O),
                                'diff_rest_minus_run': round(float(np.median(O) - np.median(R)), 1) if R else None}
        out[f'{name} {tag}']['R11_within_10'] = bool(R) and abs(out[f'{name} {tag}']['diff_rest_minus_run']) <= 10
Path(sys.argv[2]).write_text(json.dumps(out, indent=1)); print(json.dumps(out, indent=1))
