"""PROOF ROUND 3c · the repair spots = r3b's seven + the two r3c spots (gateotty r3b: L2 sleeve underside, A7 turn f3), as (round-3 pose id,
round-3c pose id).
PROOF ROUND 3b · the repair spots: the poses where round 3 carried a defect this round repairs, as (round-3 pose id, round-3b pose id).
Resolved by the SAME generator tag (step / stop twins, look-ahead) or the SAME lane frame (proof-r3/build is read-only), so both columns are
the same state of the same clip. Used by render_all.py (renders the round-3 poses from proof-r3/export, read-only) and focus.py (the sheet).
"""
import json
from pathlib import Path
import anim_r3 as _R

PROOF = Path(__file__).resolve().parent.parent
R3 = PROOF.parent / 'proof-r3'

SPOTS = [
    ('gen', ['walk', 'S', 8, None], 'side walk wf8: near cloak hidden top-rear corner behind the hood (r3 L2, plates-v4b pull-in)'),
    ('gen', ['walk', 'S', 1, None], 'side walk wf1: near-arm shadow halo in front of the reach (r3 L1, plates-v4b stub-L)'),
    ('lane', ('I-5', '(a)', 'turn f2 + walk wf3', 'S'), 'turn f2 + walk wf3: the near arm grazing the front edge (r3 A7, key R4)'),
    ('gen', ['stopc', 'B', 2, 'W1'], 'back stop (c) f2 from W1: collar side edge beside the hood (N3 B_cloak, R10): pose UNCHANGED, the edge shows at rest through the hood fringe -> outline under R9'),
    ('gen', ['walk', 'F', 11, 'LA-F-R'], 'front look-ahead R wf11: collar corner at the hood junction (N3 F_cloak-R, R10): pose UNCHANGED, the corner shows in idle -> outline under R9'),
    ('gen', ['stopc', 'S', 0, 'W4'], 'side stop (c) f0 from W4: far cloak hem edge (N3 S_cloak-R, plates-v4b)'),
    ('lane', ('I-5', '(a)', 'turn f1 + walk wf1', 'S'), 'turn f1 + walk wf1: far cloak front edge after the halo removal (R10): the edge shows in 7 side idle frames -> outline under R9, no key'),
    ('lane', ('thief-main', '', 'celebrate f1 (front)', 'F'), 'R3c · celebrate f1: the raised sleeve underside (gateotty r3b L2): still hidden at rest + idle (orange), now carries the painted light rim (plates-v4c) -> painted outline under R11'),
    ('lane', ('I-5', '(a)', 'turn f3 + walk wf3', 'S'), f'R3c · turn f3 + walk wf3: the near arm grazing the cloak front edge (gateotty r3b A7 2.917 px): Q2 key eased to {-4 + _R.TURN_Q2_NEAR_EASE:+.1f} deg (R12); magenta = arm px outside the figure', 'arm'),
    ('lane', ('I-5', '(a)', 'turn f1 + walk wf1', 'S'), f'R3c TRADE · turn f1 + walk wf1 at Q2 {-4 + _R.TURN_Q2_NEAR_EASE:+.1f} deg: a wide arm crossing (main neck 5.75 px) whose upper tip thins to a 1-hi-res-px sliver along the cloak edge, touching it in two short separate places (0.58 / 0.33 px) -> A7 literal FAIL (magenta = arm px outside the figure)', 'arm'),
]


def _by_gen(poses, gen):
    return next((p for p, m in poses.items() if m['gen'] == gen), None)


def _by_lane(tl, name, key, state, view):
    fr = tl[name]['panels'][key]
    return next((r['pid'] for r in fr if r['state'] == state and r['view'] == view), None)


def resolve():
    p3 = json.loads((R3 / 'build' / 'poses-thief.json').read_text())
    pb = json.loads((PROOF / 'build' / 'poses-thief.json').read_text())
    t3 = json.loads((R3 / 'build' / 'timeline.json').read_text())
    tb = json.loads((PROOF / 'build' / 'timeline.json').read_text())
    out = []
    for kind, key, why, *fl in SPOTS:
        if kind == 'gen':
            a, b = _by_gen(p3, key), _by_gen(pb, key)
            skin = {'S': 'side', 'F': 'front', 'B': 'back'}[key[1]]
            lab = f'{key[0]} {key[1]} {key[2]} {key[3] or ""}'.strip()
        else:
            name, k, state, view = key
            a, b = _by_lane(t3, name, ('R3 ' + k).strip(), state, view), _by_lane(tb, name, ('R3c ' + k).strip(), state, view)
            skin = pb[b]['skin'] if b else 'side'
            lab = f'{name} {state}'
        out.append({'label': lab, 'why': why, 'r3': a, 'r3c': b, 'skin': skin, 'arm': 'arm' in fl})
    return out


if __name__ == '__main__':
    for s in resolve():
        print(s)
