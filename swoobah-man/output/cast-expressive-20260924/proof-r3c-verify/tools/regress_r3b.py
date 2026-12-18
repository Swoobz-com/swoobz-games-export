"""gateotty r3c: regression r3b -> r3c pose by pose, MY r3b metrics (proof-r3b-verify/data/thief_pose_metrics_export.json) vs MY r3c metrics
(same instrument). Common pose ids and the 8 renamed turn pairs. Every scalar key compared; islands / cut runs by count.
usage: regress_r3b.py <scratch> <out>"""
import json, sys
from pathlib import Path
S = Path(sys.argv[1]); C = Path(__file__).resolve().parents[2]
Tb = json.loads((C / 'proof-r3b-verify' / 'data' / 'thief_pose_metrics_export.json').read_text()); Tc = json.loads((S / 'tm_ex.json').read_text())
pairs = {p['r3b'][2:]: p['r3c'][2:] for p in json.loads((C / 'proof-r3c-verify' / 'data' / 'file_json_diff.json').read_text())['pairs']}
diffs = {}; same = 0
for pb, mb in Tb.items():
    pc = pairs.get(pb, pb); mc = Tc[pc]; d = {}
    for k in set(mb) | set(mc):
        a, b = mb.get(k), mc.get(k)
        if isinstance(a, list) and k.startswith(('islands', 'cut_runs')): a, b = len(a), len(b or [])
        if a != b: d[k] = [a, b]
    if d: diffs[f'{pb}->{pc}'] = d
    else: same += 1
out = {'poses': len(Tb), 'metrics_identical': same, 'differ': diffs}
Path(sys.argv[2]).write_text(json.dumps(out, indent=1))
print('identical', same, 'differ', len(diffs))
for k, v in diffs.items(): print(k, {kk: vv for kk, vv in v.items() if not kk.startswith('loc_')})
