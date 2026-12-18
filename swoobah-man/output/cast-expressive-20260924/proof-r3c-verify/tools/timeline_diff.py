"""gateotty r3c: every lane frame r3b vs r3c; the only allowed change is a pose-id substitution along the 8 pairs of file_json_diff.json."""
import json
from pathlib import Path
C = Path(__file__).resolve().parents[2]; D = C/'proof-r3c-verify'/'data'
A = json.loads((C/'proof-r3b/build/timeline.json').read_text()); B = json.loads((C/'proof-r3c/build/timeline.json').read_text())
pair = {p['r3b'][2:]: p['r3c'][2:] for p in json.loads((D/'file_json_diff.json').read_text())['pairs']}
out = {'lanes_r3b': sorted(A), 'lanes_r3c': sorted(B), 'frames': 0, 'pid_sub': [], 'other_diffs': [], 'top_level_diffs': []}
for ln in A:
    if ln not in B: out['other_diffs'].append(['lane missing', ln]); continue
    for k in set(A[ln]) | set(B[ln]):
        if k not in ('panels', 'titles') and A[ln].get(k) != B[ln].get(k): out['top_level_diffs'].append([ln, k, str(A[ln].get(k))[:80], str(B[ln].get(k))[:80]])
    for pn in A[ln]['panels']:
        fa, fb = A[ln]['panels'][pn], B[ln]['panels'].get(pn.replace('R3b', 'R3c'))
        if fb is None or len(fa) != len(fb): out['other_diffs'].append([ln, pn, 'length']); continue
        for ra, rb in zip(fa, fb):
            out['frames'] += 1
            ks = {k for k in set(ra) | set(rb) if ra.get(k) != rb.get(k)}
            if ks <= {'pid', 'body_sig'} and 'pid' in ks and pair.get(ra['pid']) == rb['pid']: out['pid_sub'].append([ln, pn, ra.get('k'), ra.get('state'), ra['pid'], rb['pid']])
            elif ks: out['other_diffs'].append([ln, pn, ra.get('k'), sorted(ks), {k: [ra.get(k), rb.get(k)] for k in ks if k != 'panels'}])
(D/'timeline_diff.json').write_text(json.dumps(out, indent=1))
print('frames', out['frames'], 'pid_sub', len(out['pid_sub']), 'other', len(out['other_diffs']), 'top', out['top_level_diffs'][:5])
for r in out['pid_sub']: print(r)
for r in out['other_diffs'][:10]: print('OTHER', r)
