"""gateotty s49 r3: X3 at GAME SIZE. For every G5-3 defect run (my raw_gates), box-down the render to 1x (4 phases) and compare the luma of
the 1x outline pixels the run falls in with the 1x outline pixels of the rest of the same slot's outline (> 3 game px away): median luma
difference (run - rest) in 8-bit units, and the number of 1x px the run occupies. usage: x3_1x.py <scratch> <raw json> <r3 dir> <out>"""
import json, sys
from pathlib import Path
import numpy as np
from scipy import ndimage as ndi
sys.path.insert(0, str(Path(__file__).parent)); from vlib import RD, down
S = Path(sys.argv[1]); RG = json.loads(Path(sys.argv[2]).read_text())['thief']; SJ = json.loads((Path(sys.argv[3]) / 'sheets.json').read_text())['figures']['thief']['clips']
D = RD(S / 'r' / 'thief-new'); SS = 12; EI = np.ones((3, 3), bool)
where = {}
for c, b in SJ.items():
    for s, x in b.items():
        for i, cc in enumerate(x['s49']['cells']): where.setdefault(cc['pid'], []).append(f'{c}/{s}[{i}]')
luma = lambda g: 0.2126 * g[..., 0] + 0.7152 * g[..., 1] + 0.0722 * g[..., 2]
out = []
for p, m in RG.items():
    for r in m['cut_runs']:
        if not r['DEFECT']: continue
        rgba = D.rgba(p); b128, b64, top, fl = D.bits(p); mk = rgba[..., 3] >= 128; sil = mk & ~ndi.binary_erosion(mk, structure=EI)
        sidx = D.sidx[r['slot']]; outl = sil & ((fl & 8) > 0) & (top == sidx); lab, n = ndi.label(outl, structure=EI)
        cx, cy = D.RX + r['xy_game'][0] * SS, D.RY - r['xy_game'][1] * SS
        best = min(range(1, n + 1), key=lambda i: np.hypot(*(np.array(np.nonzero(lab == i)).mean(1) - [cy, cx])))
        run = lab == best; slot_edge = sil & (top == sidx)
        vals = []
        for ph in [(0, 0), (6, 0), (0, 6), (6, 6)]:
            g = down(rgba, SS, ph); L = luma(g); A = g[..., 3]
            def cells(mask):
                mm = mask[ph[1]:, ph[0]:]; H2, W2 = mm.shape[0] // SS, mm.shape[1] // SS
                return mm[:H2 * SS, :W2 * SS].reshape(H2, SS, W2, SS).any((1, 3))
            rc = cells(run); far = cells(slot_edge & ~ndi.binary_dilation(run, iterations=36)) & ~rc
            if rc.any() and far.any(): vals.append((float(np.median(L[rc])) - float(np.median(L[far])), int(rc.sum()), float(np.median(A[rc]))))
        d = [v[0] for v in vals]
        out.append({'cells': where.get(p), 'slot': r['slot'], 'len': r['len'], 'drop_k5': r['drop_k5'], 'swapped': r['swapped'],
                    'luma_1x_run_minus_rest': [round(min(d), 1), round(max(d), 1)], 'px_1x': max(v[1] for v in vals)})
Path(sys.argv[4]).write_text(json.dumps(out, indent=1))
for o in sorted(out, key=lambda o: o['slot']): print(o['cells'], o['slot'], o['len'], o['drop_k5'], o['luma_1x_run_minus_rest'], o['px_1x'])
