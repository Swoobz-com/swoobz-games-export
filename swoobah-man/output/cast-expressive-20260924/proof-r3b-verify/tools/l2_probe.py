"""gateotty r3b: R9 visibility of each flagged L2 run, texel by texel. For every run the TOP reading flags (celebrate f1 F_stub-L, the three
back-stop B_cloak runs) and the celebrate f0 twin: the run's texels (from the probe of the flagged pose), then in the rest + 27 idle frames of
the view every hi-res pixel that samples one of those texels (exact, and within 3 texels = the dilation both instruments use):
contribution = texel alpha x slot alpha x remaining transmittance above (0..255), and T (1 = nothing above).
Also the 1x view: per run, the 1x box-down (16 phases) of the contribution those texels make at rest/idle, in /255.
usage: l2_probe.py <scratch> <out json>"""
import json, sys
from pathlib import Path
import numpy as np
from scipy import ndimage as ndi
sys.path.insert(0, str(Path(__file__).parent)); from vlib import RD
S = Path(sys.argv[1]); D = RD(S / 'r' / 'thief-ex'); SS = 12
REST = json.loads((Path(__file__).resolve().parents[2] / 'proof-r3b' / 'build' / 'rest-pids.json').read_text())
T = json.loads((S / 'tm_ex.json').read_text())
def probe(view, pid, slot):
    d = S / 'r' / f'probe-{view}'; meta = json.loads((d / 'meta.json').read_text())
    a = np.fromfile(d / f'{pid}__{slot}.f32', np.float32).reshape(-1, 5); return a, meta['meta'][pid][slot]
def run_pixels(pid, slot, bit):
    a = D.alpha(pid); b128, b64, top, fl = D.bits(pid); mk = a >= 128
    outl = mk & ~ndi.binary_erosion(mk) & ((fl & bit) > 0) & (top == D.sidx[slot])
    lab, n = ndi.label(outl, structure=np.ones((3, 3))); runs = []
    for i in range(1, n + 1):
        ys, xs = np.nonzero(lab == i)
        if len(xs) < 2 * SS: continue
        P = np.stack([xs, ys], 1).astype(float); P -= P.mean(0); u, s, vt = np.linalg.svd(P, full_matrices=False)
        ext = np.ptp(P @ vt[0]) / SS; rms = s[1] / np.sqrt(len(P)) / SS
        if ext >= 2.0 and rms <= 1.0 / SS: runs.append((ys, xs, round(float(ext), 3)))
    return runs
CASES = [('F', '4ffd42bb6cd8', 'F_stub-L', 'celebrate f1 (front)'), ('F', '7eb59a29cb05', 'F_stub-L', 'celebrate f0 (front), same arm keys'),
         ('B', '82aee399c18f', 'B_cloak', "stop (c) B 0 W1"), ('B', '7d1d0287fe22', 'B_cloak', 'stop (c) B 1 W1'), ('B', 'd5847ff43f2e', 'B_cloak', 'stop (c) B 0 W3')]
out = {}
for view, pid, slot, lab_ in CASES:
    runs = run_pixels(pid, slot, 2)
    if not runs:   # f0 has no flagged run: take the same edge region as f1 for the comparison (flag-free), via the f1 texels
        out[lab_] = {'pid': pid, 'runs_top_flag': 0, 'note': 'no straight run flagged (either reading)'}; continue
    pr, mt = probe(view, pid, slot); W = D.W
    idx = {int(p): (int(x), int(y)) for p, x, y, *_ in pr}
    R = []
    for ys, xs, ext in runs:
        tex = {idx[int(y * W + x)] for y, x in zip(ys, xs) if int(y * W + x) in idx}
        tex_arr = np.array(sorted(tex))
        grid = np.zeros((mt['th'], mt['tw']), bool); grid[tex_arr[:, 1], tex_arr[:, 0]] = True
        grid3 = ndi.binary_dilation(grid, structure=np.ones((7, 7)))
        best = {'exact': [0.0, None, None], 'd3': [0.0, None, None]}; per_pose = []
        vis_pids = [REST['thief'][view]] + REST['thief_idle_all'][view]
        for k, vp in enumerate(vis_pids):
            q, _ = probe(view, vp, slot); tx = np.floor(q[:, 1]).astype(int); ty = np.floor(q[:, 2]).astype(int)
            ok = (tx >= 0) & (ty >= 0) & (tx < mt['tw']) & (ty < mt['th']); c = q[:, 3] * q[:, 4]
            ex = np.zeros(len(q), bool); ex[ok] = grid[ty[ok], tx[ok]]; e3 = np.zeros(len(q), bool); e3[ok] = grid3[ty[ok], tx[ok]]
            row = {'pose': 'rest' if k == 0 else f'idle f{k - 1}', 'exact_px': int(ex.sum()), 'exact_max_contrib': round(float(c[ex].max()), 1) if ex.any() else 0,
                   'exact_T_min': round(float(q[ex, 4].min()), 3) if ex.any() else None, 'd3_px': int(e3.sum()), 'd3_max_contrib': round(float(c[e3].max()), 1) if e3.any() else 0}
            # 1x: contribution image of the exact texels, box-down, max over 16 phases
            if ex.any():
                img = np.zeros(D.H * D.W, np.float32); img[q[ex, 0].astype(int)] = c[ex]; img = img.reshape(D.H, D.W); pk = 0
                for py in (0, 3, 6, 9):
                    for px in (0, 3, 6, 9):
                        sub = img[py:, px:]; h2, w2 = sub.shape[0] // SS, sub.shape[1] // SS
                        pk = max(pk, float(sub[:h2 * SS, :w2 * SS].reshape(h2, SS, w2, SS).mean((1, 3)).max()))
                row['exact_1x_peak_of_255'] = round(pk, 2)
            per_pose.append(row)
            for key in ('exact', 'd3'):
                v = row[f'{key}_max_contrib']
                if v > best[key][0]: best[key] = [v, row['pose'], row.get('exact_T_min') if key == 'exact' else None]
        R.append({'extent_px': ext, 'hires_px': len(xs), 'texels': len(tex), 'xy_game': [round((xs.mean() - D.RX) / SS, 2), round((D.RY - ys.mean()) / SS, 2)],
                  'seen_comp_exact(>=26)': best['exact'][0] >= 26, 'seen_comp_d3(>=26)': best['d3'][0] >= 26, 'best': best,
                  'poses_where_exact_seen': [r['pose'] for r in per_pose if r['exact_max_contrib'] >= 26], 'per_pose': per_pose})
    out[lab_] = {'pid': pid, 'slot': slot, 'runs': R}
Path(sys.argv[2]).write_text(json.dumps(out, indent=1))
for k, v in out.items():
    print(k, v.get('note', ''))
    for r in v.get('runs', []):
        print('   ext', r['extent_px'], 'texels', r['texels'], 'xy', r['xy_game'], 'best', r['best'], 'seen exact', r['seen_comp_exact(>=26)'], 'd3', r['seen_comp_d3(>=26)'], 'poses', r['poses_where_exact_seen'][:6], len(r['poses_where_exact_seen']))
        print('   1x peak at rest/idle', max(x.get('exact_1x_peak_of_255', 0) for x in r['per_pose']))
