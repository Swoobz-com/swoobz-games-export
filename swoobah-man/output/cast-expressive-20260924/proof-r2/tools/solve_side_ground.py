"""R2 deviation R2-D4: a SYMMETRIC ground lift for the side walk (both steps bob the same).

The per-pose ground post-pass (v2 §3.2 rule 3) lifted the side walk 1.5 board px at wf0-4 (near cloak thrown back to rf +12: its front hem
corner, 13 units ahead of the collar pivot, digs 1.7 game px) but only 0-1.0 at wf8-12. That is a 1.2 vs 0.4 game px bob per step, i.e. a limp
(user P1: "both steps keep an equal rhythm"). This bakes L(wf) = max(need(wf), need(wf+8)) (cap 1.5 board px) and the post-pass cloak scale
min(s(wf), s(wf+8)) into the walk pose, so the half-cycles are mirror-equal. Input: the pre-lift depth the renderer logged for the 16 plain
side-walk poses rendered WITHOUT this table (depth_before_game_px). Output: build/side-walk-ground.json (frozen; re-run only after a walk
table change, with the table disabled: SIDE_GROUND_OFF=1).
usage: python solve_side_ground.py <scratch>
"""
import json, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
BUILD = HERE.parent / 'build'
TMP = Path(sys.argv[1])
rs = json.loads((TMP / 'render-thief.json').read_text())['stats']
TL = json.loads((BUILD / 'timeline.json').read_text())
pid = {}
for t in TL.values():
    for fr in t['panels'].values():
        for r in fr:
            if r.get('rig') == 'thief' and r['state'].startswith('walk L wf') and '+' not in r['state']:
                pid.setdefault(int(r['state'][9:]), r['pid'])
assert sorted(pid) == list(range(16)), sorted(pid)
need, scl = {}, {}
for wf, p in pid.items():
    d0 = rs[p]['depth_before_game_px']
    need[wf] = min(max(d0 - 0.3, 0.0) * 55.0 / 45.0, 1.5) if d0 > 0.4 else 0.0
    scl[wf] = rs[p]['cloak_rot_scale']
table = {wf: {'lift_board_px': round(max(need[wf], need[(wf + 8) % 16]), 4), 'cloak_rot_scale': min(scl[wf], scl[(wf + 8) % 16]),
              'per_pose_postpass_was': [round(need[wf], 4), scl[wf]]} for wf in range(16)}
(BUILD / 'side-walk-ground.json').write_text(json.dumps(table, indent=1))
for wf in range(16):
    print(wf, table[wf])
