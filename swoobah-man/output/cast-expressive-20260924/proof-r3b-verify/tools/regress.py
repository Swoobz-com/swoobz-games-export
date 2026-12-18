"""gateotty r3b: regression vs r3, lane frame by lane frame (same lane, same k, same state; my r3 metrics vs my r3b metrics, same instrument).
usage: regress.py <scratch> <out>"""
import json, sys, collections
from pathlib import Path
S = Path(sys.argv[1]); CAST = Path(__file__).resolve().parents[2]
T = json.loads((S / 'tm_ex.json').read_text()); T3 = json.loads((CAST / 'proof-r3-verify' / 'data' / 'thief_pose_metrics_export.json').read_text())
t3 = json.loads((CAST / 'proof-r3' / 'build' / 'timeline.json').read_text()); tb = json.loads((CAST / 'proof-r3b' / 'build' / 'timeline.json').read_text())
KEYS = {'below_a64_rows': ('up', 0), 'hole_max_a128': ('up', 0.01), 'clip_px2': ('up', 0), 'tip_P': ('up', 0.09), 'tip_exposed_px2': ('up', 0.05),
        'C_near': ('abs', 0.09), 'near_exposed_px2': ('abs', 0.2), 'top_a64': ('abs', 0.09), 'height_a128': ('abs', 0.09), 'E2_centroid_forward': ('down', 0.05),
        'eye_hires_px2': ('abs', 0.3), 'tip_above_hood_top': ('up', 0.09)}
rep = collections.defaultdict(lambda: {'frames': 0, 'worse': 0, 'max_delta': 0.0, 'example': None})
n = 0
for ln, v in tb.items():
    for pn, fr in v['panels'].items():
        if fr[0]['rig'] != 'thief' or not pn.startswith('R3b'): continue
        f3 = t3[ln]['panels'][pn.replace('R3b', 'R3')]
        for a, b in zip(f3, fr):
            m3, mb = T3.get(a['pid']), T[b['pid']]; n += 1
            if m3 is None: continue
            for k, (mode, tol) in KEYS.items():
                x, y = m3.get(k), mb.get(k)
                if x is None or y is None: continue
                d = y - x; r = rep[k]; r['frames'] += 1
                bad = d > tol if mode == 'up' else (d < -tol if mode == 'down' else abs(d) > tol)
                if bad:
                    r['worse'] += 1
                    if abs(d) > abs(r['max_delta']): r['max_delta'] = round(d, 4); r['example'] = [f'{ln} | {pn}', b['k'], b['state'], x, y]
            n3 = len(m3.get('islands_a64', [])); nb = len(mb.get('islands_a64', []))
            if nb > n3: rep['islands_a64_count']['worse'] += 1
            rep['islands_a64_count']['frames'] += 1
out = {'frames': n, 'rows': dict(rep)}
Path(sys.argv[2]).write_text(json.dumps(out, indent=1)); print(json.dumps(out, indent=1))
