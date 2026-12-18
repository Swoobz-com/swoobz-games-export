"""gateotty: rule G must-fail control. My lift-zeroed copy of the export json (jobs.py) rendered raw; lowest a>=64 row per pose vs the export
render; plus the maker's recorded raw depth (ground-raw.json) as a cross-check of which keys carry the lift. usage: ground_ctl.py <scratch>"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image
S = Path(sys.argv[1]); CAST = Path(__file__).resolve().parents[2]
GR = json.loads((CAST / 'proof-r3b' / 'build' / 'ground-raw.json').read_text())
TL = json.loads((CAST / 'proof-r3b' / 'build' / 'timeline.json').read_text())
st = json.loads((S / 'r' / 'thief-ctl' / 'stats.json').read_text()); RY, SS = st['RY'], st['SS']
def below(p, th):
    a = np.asarray(Image.open(p).convert('RGBA'))[..., 3]; ys = np.nonzero((a >= th).any(1))[0]; return int(ys.max() + 1 - RY)
res = {}
for pid in st['rec']:
    c64 = below(S / 'r' / 'thief-ctl' / f'{pid}.png', 64); e64 = below(S / 'r' / 'thief-ex' / f'{pid}.png', 64)
    res[pid] = {'ctl_a64_px': round(c64 / SS, 4), 'export_a64_px': round(e64 / SS, 4), 'maker_raw_a64_px': GR[pid]['raw_below_a64_game_px'],
                'maker_final_a64_px': GR[pid]['final_below_a64_game_px'], 'keyed_lift_px': GR[pid]['keyed_lift_game_px'], 'm': GR[pid]['m']}
cel = {r['pid'] for fr in TL['thief-main']['panels'].values() for r in fr if r['rig'] == 'thief' and r['state'].startswith('celebrate f7 (side R')}
out = {'celebrate_f7_sideR': {p: res[p] for p in cel},
       'ctl_poses_failing_G': sum(v['ctl_a64_px'] > 0.40 for v in res.values()), 'ctl_max': max(v['ctl_a64_px'] for v in res.values()),
       'export_max': max(v['export_a64_px'] for v in res.values()),
       'maker_raw_vs_my_ctl_max_abs_diff_px': max(abs(v['ctl_a64_px'] - v['maker_raw_a64_px']) for v in res.values()),
       'maker_final_vs_my_export_max_abs_diff_px': max(abs(v['export_a64_px'] - v['maker_final_a64_px']) for v in res.values()),
       'per_pose': res}
(CAST / 'proof-r3b-verify' / 'data' / 'ground_control.json').write_text(json.dumps(out, indent=1))
print({k: v for k, v in out.items() if k != 'per_pose'})
