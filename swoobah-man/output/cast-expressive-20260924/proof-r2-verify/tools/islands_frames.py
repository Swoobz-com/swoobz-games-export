"""gateotty: per R2 lane, frames that show a detached island (alpha mask component other than the figure) and its peak alpha when the
frame is box-averaged to 1x (game size) and to 3x (native 3x); plus the raw-json ground depth (no render-time post-pass) per lane.
usage: python islands_frames.py <gv_r2 dir>"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
W = Path(sys.argv[1]); OUT = Path(__file__).resolve().parents[1] / 'data'; SS = 12
RUNS = json.loads((W / 'cf' / 'runs.json').read_text()); M = json.loads((OUT / 'pose_metrics.json').read_text())
_c = {}
def isl(pid, th):
    if (pid, th) in _c: return _c[(pid, th)]
    D = W / 'render' / 'thief-ship'
    if not (D / f'{pid}.png').exists(): D = W / 'render' / 'thief-ext'
    a = np.asarray(Image.open(D / f'{pid}.png').convert('RGBA'))[..., 3].astype(float); m = a >= th
    lab, n = ndi.label(m, structure=np.ones((3, 3)))
    if n < 2: r = (0.0, 0.0, 0.0)
    else:
        sz = ndi.sum(m, lab, range(1, n + 1)); I = m & (lab != np.argmax(sz) + 1)
        # the island's own pixels at every alpha (grow the island into its alpha>0 fringe, not into the figure)
        I2 = ndi.binary_dilation(I, iterations=3) & (a > 0) & ~(lab == np.argmax(sz) + 1)
        v = a * I2
        def down(f): H, Wd = v.shape[0] // f * f, v.shape[1] // f * f; return v[:H, :Wd].reshape(H // f, f, Wd // f, f).mean((1, 3)).max()
        r = (float(I.sum()) / SS ** 2, float(down(12)), float(down(4)))
    _c[(pid, th)] = r; return r
out = {}
for name, fr in RUNS.items():
    if not name.endswith('|act') or name.startswith(('cyan', 'I-12', 'I-13', 'I-14')): continue
    clip = name[:-4]; rows = {}
    for th in (128, 64):
        hits = [(r['k'], r['state'], *isl(r['pid'], th)) for r in fr]; hits = [h for h in hits if h[2] > 0]
        w = max(hits, key=lambda h: h[4]) if hits else None
        rows[f'a{th}'] = {'frames_with_island': len(hits), 'of': len(fr), 'worst_by_3x_alpha': None if not w else {'k': w[0], 'state': w[1], 'area_game_px2': round(w[2], 3), 'peak_alpha_1x': round(w[3], 1), 'peak_alpha_3x': round(w[4], 1)}}
    raw = [(M[f"thief:{r['pid']}"]['raw_a128']['below'], r['k'], r['state']) for r in fr]
    rows['raw_json_below_ground_max'] = max(raw)[:2]; rows['raw_json_frames_below_0.5'] = sum(1 for x in raw if x[0] > 0.5)
    rows['shown_frames_below_0.5_a64'] = sum(1 for r in fr if M[f"thief:{r['pid']}"]['shown_a64']['below'] > 0.5)
    out[clip] = rows; print(clip, json.dumps(rows))
(OUT / 'islands_frames.json').write_text(json.dumps(out, indent=1))
