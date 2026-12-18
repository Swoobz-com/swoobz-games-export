"""gateotty diagnostics (never gated): R2 side walk L (plain walk frames of all thief lanes, no LA/turn/start overlay), per walk frame wf:
root-relative lowest row raw / shown, render-time lift, top height; step symmetry = |metric(wf) - metric(wf+8)|; W1 (wf0) vs W3 (wf8) outline
Hausdorff (game px, alpha >= 128, same root).
usage: python diag.py <gv_r2 dir>"""
import json, sys, re
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
W = Path(sys.argv[1]); OUT = Path(__file__).resolve().parents[1] / 'data'; SS = 12
RUNS = json.loads((W / 'cf' / 'runs.json').read_text()); M = json.loads((OUT / 'pose_metrics.json').read_text())
wf = {}
for n, fr in RUNS.items():
    if not n.endswith('|act') or n.startswith(('cyan', 'I-12', 'I-13', 'I-14')): continue
    for r in fr:
        m = re.fullmatch(r'walk L wf(\d+)', r['state'])
        if m: wf.setdefault(int(m.group(1)), r['pid'])
rows = {}
for k in sorted(wf):
    x = M[f'thief:{wf[k]}']
    rows[k] = {'pid': wf[k], 'raw_below': x['raw_a128']['below'], 'shown_below': x['shown_a128']['below'], 'lift_board_px': x['lift'], 'top': x['shown_a128']['top']}
sym = {k: {m: round(abs(rows[k][m] - rows[k + 8][m]), 3) for m in ('shown_below', 'lift_board_px', 'top')} for k in range(8) if k in rows and k + 8 in rows}
def mask(pid): return np.asarray(Image.open(W / 'render' / 'thief-ship' / f'{pid}.png').convert('RGBA'))[..., 3] >= 128
def hd(a, b):
    ca, cb = a & ~ndi.binary_erosion(a), b & ~ndi.binary_erosion(b)
    return max(ndi.distance_transform_edt(~cb)[ca].max(), ndi.distance_transform_edt(~ca)[cb].max()) / SS
out = {'side_walk_per_wf': rows, 'step_symmetry_wf_vs_wf8': sym, 'W1_vs_W3_outline_HD_game_px': round(hd(mask(wf[0]), mask(wf[8])), 2) if 0 in wf and 8 in wf else None,
       'wf_available': sorted(wf)}
(OUT / 'diag.json').write_text(json.dumps(out, indent=1)); print(json.dumps({k: v for k, v in out.items() if k != 'side_walk_per_wf'}))
print({k: (v['raw_below'], v['shown_below'], v['lift_board_px'], v['top']) for k, v in rows.items()})
