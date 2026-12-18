"""gateotty: aggregate MY per-pose metrics over the frames the R2 lanes SHOW (my act runs == shipped timeline R2 panels, proven)."""
import json, sys
from pathlib import Path
W = Path(sys.argv[1]); D = Path(__file__).resolve().parents[1] / 'data'
M = json.loads((D / 'pose_metrics.json').read_text()); RUNS = json.loads((W / 'cf' / 'runs.json').read_text())
REST = json.loads((W / 'cf' / 'rest.json').read_text())
rows = {}; worst = {}
def upd(k, v, where):
    if k not in worst or v > worst[k][0]: worst[k] = (v, where)
for name, fr in RUNS.items():
    if not name.endswith('|act'): continue
    clip = name[:-4]; rig = 'cyan' if clip.startswith(('cyan', 'I-12', 'I-13', 'I-14')) else 'thief'
    agg = {}
    for r in fr:
        m = M[f"{rig}:{r['pid']}"]; where = f"{clip} k{r['k']} {r['state']}"
        vals = {'hole_128': m['hole_max_128'], 'hole_64': m['hole_max_64'], 'hole_192': m['hole_max_192'],
                'below_shown_128': m['shown_a128']['below'], 'below_shown_64': m['shown_a64']['below'], 'below_shown_1': m['shown_a1']['below'],
                'below_raw_128': m['raw_a128']['below'], 'below_raw_64': m['raw_a64']['below'], 'below_raw_1': m['raw_a1']['below'],
                'top_1': m['shown_a1']['top'], 'left_1': m['shown_a1']['left'], 'right_1': m['shown_a1']['right'],
                'top_64': m['shown_a64']['top'], 'left_64': m['shown_a64']['left'], 'right_64': m['shown_a64']['right'],
                'canvas_edge': float(m['shown_a1']['edge']), 'cut_outline_px': m['cut_outline_px'], 'cut_inner_px2': m['cut_inner_px2'],
                'lift_board_px': m['lift']}
        if rig == 'cyan' and m['skin'] != 'back':
            for t in ('128', '64'):
                vals[f'pupil_off_eye_{t}'] = m[f'pupil_off_eye_{t}']; vals[f'eye_off_dome_{t}'] = m[f'eye_off_dome_{t}']
        for k, v in vals.items():
            if k not in agg or v > agg[k][0]: agg[k] = (v, f"k{r['k']} {r['state']}")
            upd(f'{rig}:{k}', v, where)
    rows[clip] = {k: [round(v[0], 3), v[1]] for k, v in agg.items()}
size = {}
for rig, views in REST.items():
    for v, pid in views.items():
        m = M[f'{rig}:{pid}']
        size[f'{rig} {v}'] = {th: {'height': m[f'raw_{th}']['height'], 'tiles': round(m[f'raw_{th}']['height'] / 22.5, 4)} for th in ('a128', 'a64', 'a1')}
out = {'per_clip': rows, 'worst': {k: [round(v[0], 3), v[1]] for k, v in sorted(worst.items())}, 'size': size}
(D / 'aggregate.json').write_text(json.dumps(out, indent=1))
for k, v in sorted(worst.items()): print(f'{k:32s} {v[0]:8.3f}  {v[1]}')
print(json.dumps(size))
