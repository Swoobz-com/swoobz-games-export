"""gateotty s49 r4: ruling R16 reading of G5-3 for the two-tone F_body plate. For every F_body DEFECT run in raw_gates4 (r4 and r3ctl): the rim
reference 'rest of that plate's outline' is taken only from outline px of the SAME TONE as the run: tone = inside luma (EDT depth 5) above or
below the Otsu split of all F_body inside samples of that pose. DEFECT_R16 iff median(rest same tone) - median(run) > 10 at k = 5.
usage: x3_r16.py <scratch> <raw json> <out json>"""
import json, sys
from pathlib import Path
import numpy as np
from scipy import ndimage as ndi
sys.path.insert(0, str(Path(__file__).parent)); from vlib import RD
S = Path(sys.argv[1]); RG = json.loads(Path(sys.argv[2]).read_text()); SS = 12; EI = np.ones((3, 3), bool)
luma = lambda rgb: 0.2126 * rgb[..., 0] + 0.7152 * rgb[..., 1] + 0.0722 * rgb[..., 2]
def otsu(v):
    h, e = np.histogram(v, 64); c = (e[:-1] + e[1:]) / 2; w = np.cumsum(h); m = np.cumsum(h * c); T = w[-1]; best, th = -1, c[0]
    for i in range(len(h) - 1):
        w0, w1 = w[i], T - w[i]
        if not w0 or not w1: continue
        b = w0 * w1 * (m[i] / w0 - (m[-1] - m[i]) / w1) ** 2
        if b > best: best, th = b, c[i]
    return th
out = []
for tag, rdir in (('thief', 'thief-new'), ('r3ctl', 'thief-r3ctl')):
    D = RD(S / 'r' / rdir)
    for p, m in RG[tag].items():
        for r in m.get('cut_runs', []):
            if not (r['DEFECT'] and r['slot'] == 'F_body'): continue
            rgba = D.rgba(p); b128, b64, top, fl = D.bits(p); mk = rgba[..., 3] >= 128; sil = mk & ~ndi.binary_erosion(mk, structure=EI)
            sidx = D.sidx['F_body']; topm = top == sidx; L = luma(rgba.astype(np.float32))
            dist = ndi.distance_transform_edt(topm); ring = topm & (dist >= 4.5) & (dist < 5.5); _, idx = ndi.distance_transform_edt(~ring, return_indices=True)
            edge = sil & topm; ey, ex = np.nonzero(edge); inside = L[idx[0][ey, ex], idx[1][ey, ex]]; rimv = L[ey, ex] - inside
            outl = sil & ((fl & 8) > 0); lab, n = ndi.label(outl, structure=EI)
            cx, cy = D.RX + r['xy_game'][0] * SS, D.RY - r['xy_game'][1] * SS
            best = min(range(1, n + 1), key=lambda i: np.hypot(*(np.array(np.nonzero(lab == i)).mean(1) - [cy, cx])))
            run = (lab == best)[ey, ex]; far = ~ndi.binary_dilation(lab == best, iterations=36)[ey, ex]
            th = otsu(inside); tone_run = np.median(inside[run]) > th
            same = far & ((inside > th) == tone_run)
            e = {'tag': tag, 'pid': p, 'len': r['len'], 'drop_k5_plain': r['drop_k5'], 'otsu_inside_luma': round(float(th), 1),
                 'run_tone': 'light' if tone_run else 'dark', 'run_rim': round(float(np.median(rimv[run])), 1),
                 'rest_same_tone_rim': round(float(np.median(rimv[same])), 1) if same.any() else None, 'n_same_tone': int(same.sum())}
            e['drop_R16'] = None if e['rest_same_tone_rim'] is None else round(e['rest_same_tone_rim'] - e['run_rim'], 1)
            e['DEFECT_R16'] = bool(e['drop_R16'] is not None and e['drop_R16'] > 10)
            out.append(e)
Path(sys.argv[3]).write_text(json.dumps(out, indent=1))
for e in out: print(e)
