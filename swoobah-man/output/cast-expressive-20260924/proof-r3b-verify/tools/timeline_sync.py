"""gateotty r3b: the r3b timeline vs the r3 timeline (read-only), frame by frame, every lane: every non-pose field (k, pos, s, events, view,
flip, wf, state, marks, want) and the POSE PARTITION (r3 pid -> r3b pid must be a bijection over each lane's frames, so every pose-change
frame, every LA start and every input response frame is on the same k as r3, whose frames I verified from pixels in round 3)."""
import json
from pathlib import Path
CAST = Path(__file__).resolve().parents[2]
T3 = json.loads((CAST / 'proof-r3' / 'build' / 'timeline.json').read_text()); T3b = json.loads((CAST / 'proof-r3b' / 'build' / 'timeline.json').read_text())
F = ['k', 'pos', 's', 'events', 'view', 'flip', 'wf', 'state', 'marks', 'want']
out = {}
for ln in T3b:
    for pn, fr in T3b[ln]['panels'].items():
        if not pn.startswith('R3b'): continue
        pn3 = pn.replace('R3b', 'R3'); fr3 = T3[ln]['panels'].get(pn3)
        if fr3 is None: out[f'{ln} | {pn}'] = {'missing_in_r3': True}; continue
        diff = []; fwd = {}; bwd = {}; bij = True
        for a, b in zip(fr3, fr):
            for f in F:
                if a.get(f) != b.get(f): diff.append((b['k'], f, a.get(f), b.get(f)))
            if fwd.setdefault(a['pid'], b['pid']) != b['pid'] or bwd.setdefault(b['pid'], a['pid']) != a['pid']: bij = False
        chg3 = [a['k'] for i, a in enumerate(fr3) if i and a['pid'] != fr3[i - 1]['pid']]
        chg = [b['k'] for i, b in enumerate(fr) if i and b['pid'] != fr[i - 1]['pid']]
        la3 = [a['k'] for a in fr3 if 'LA' in (a.get('marks') or [])]; la = [b['k'] for b in fr if 'LA' in (b.get('marks') or [])]
        ev = [(b['k'], b['events']) for b in fr if b['events']]
        out[f'{ln} | {pn}'] = {'frames': [len(fr3), len(fr)], 'field_diffs': diff[:10], 'n_field_diffs': len(diff), 'pid_bijection': bij,
                               'pose_change_frames_equal': chg3 == chg, 'n_pose_changes': len(chg), 'LA_marks_equal': la3 == la, 'LA_frames': la[:3],
                               'events': ev, 'pids_same_as_r3': sum(a['pid'] == b['pid'] for a, b in zip(fr3, fr))}
(CAST / 'proof-r3b-verify' / 'data' / 'timeline_sync_r3.json').write_text(json.dumps(out, indent=1))
for k, v in out.items(): print(k, {x: v.get(x) for x in ('frames', 'n_field_diffs', 'pid_bijection', 'pose_change_frames_equal', 'LA_marks_equal', 'pids_same_as_r3')})
