# -*- coding: utf-8 -*-
"""S49 r2 - the NEW-CELL LANES: lanes the proof never played, built with the proof's OWN simulators (proof-r3c/tools/script_r3.py
thief_sim / run (LA-off -> schedule -> LA-on) and cyan_sim, imported read-only; the board geometry from board_geom.cjs into scratch), so the
new cells can be checked the way the r3c cells were: the engine emulator (s49_check.emulate_*) picks the sheet cell per 60 fps frame from
the events + odometer + sheets.json rules, and its pose id must equal the simulator's pose id on every frame.

One declared exception, by design (T11 (c)): the cyan turn is baked in three entry-phase variants (0.172 / 0.506 / 0.839); the simulator
uses the exact entry phase. A turn frame counts as equal if the emulator's cell == the simulator pose, else it is checked against the
generator pose at the variant's phase (cyan_turn(n, view, 'c', e_variant, exit_ff(e_variant))) and reported as 'quantised'.

Lanes are L-shapes found on the real board (walkable cells only), first match in a fixed scan order, so the build is deterministic.
"""
import math
import s49_lib as L
import s49_label as LB
A, R, S = LB.A, LB.R, LB.S

DV = {'L': (-1, 0), 'R': (1, 0), 'U': (0, -1), 'D': (0, 1)}
CY_VARIANT = {0.172: 'turn_0172', 0.506: 'turn_0506'}      # + the exact 0.839 entry (coverage-r3c.json) added at run time

# name: (rig, first leg dir, cells, second leg dir, cells, kwargs, note)
THIEF_LANES = [
    ('NT-1 turn into BACK (from L) + LA-S-up + back stop (c) W4', 'L', 4, 'U', 3, dict(stop_mode='c'), 'turn back grid, LA-S-up, back stop W4 f0-1'),
    ('NT-2 turn into BACK (from R) + back stop (c) W2', 'R', 4, 'U', 5, dict(stop_mode='c'), 'turn back grid (mirrored side before), back stop W2 f0-1'),
    ('NT-3 walk U from standstill + back stop (a)', 'U', 4, None, 0, dict(stop_mode='a'), 'back stop (a) f0-1'),
    ('NT-4 walk U, turn L: LA-B-L', 'U', 3, 'L', 3, dict(stop_mode='c'), 'LA-B-L wf 8-11'),
    ('NT-5 walk U, turn R: LA-B-R', 'U', 4, 'R', 3, dict(stop_mode='c'), 'LA-B-R wf 12-15'),
    ('NT-6 walk D, turn L: LA-F-L (wf 4-7)', 'D', 2, 'L', 3, dict(stop_mode='c'), 'LA-F-L wf 4-7 (incl. the wf4 cell gateotty\'s L2 flags)'),
    ('NT-7 walk D, turn R: LA-F-R (wf 12-15)', 'D', 4, 'R', 3, dict(stop_mode='c'), 'LA-F-R wf 12-15'),
    ('NT-8 walk D 1 cell, turn L: side turn pair f4 + wf6', 'D', 1, 'L', 3, dict(stop_mode='c'), 'side turn (4,6), the cell r1 substituted'),
    ('NT-9 walk L, turn U: LA-S-up (wf 4-7) + back stop (c) W1', 'L', 2, 'U', 4, dict(stop_mode='c'), 'LA-S-up wf 4-7, back stop W1'),
]
CYAN_LANES = [
    ('NC-1 idle 2 cycles (plain f8-11) then float U + back stop', 'U', 4, None, 0, dict(idle=130), 'idle f8-f11 plain, back move_in / float / stop'),
    ('NC-2 float L 1 cell, turn U (0.506 back) + taunt in back view', 'L', 1, 'U', 6, dict(taunt_at=2.2), 'turn_0506 back, back taunt'),
    ('NC-3 float R 2, turn U (0.172 back)', 'R', 2, 'U', 3, {}, 'turn_0172 back'),
    ('NC-4 float R 3, turn U (0.839 back)', 'R', 3, 'U', 3, {}, 'turn_0839 back'),
    ('NC-5 float D 2, turn L (0.172 side) + side stop', 'D', 2, 'L', 3, {}, 'turn_0172 side, side stop'),
    ('NC-6 float U 1, turn R (0.506 side)', 'U', 1, 'R', 3, {}, 'turn_0506 side'),
    ('NC-7 float D 3, turn L (0.839 side)', 'D', 3, 'L', 3, {}, 'turn_0839 side'),
    ('NC-8 float L 2, turn D (0.172 front)', 'L', 2, 'D', 3, {}, 'turn_0172 front'),
    ('NC-9 float R 1, turn D (0.506 front)', 'R', 1, 'D', 3, {}, 'turn_0506 front'),
]


def find_lane(d1, n1, d2, n2):
    cells = sorted(S.CELL, key=lambda c: (abs(c[0] - 28) + abs(c[1] - 14), c))         # scan from the board centre outwards
    for c0 in cells:
        path = [c0]
        ok = True
        for d, n in ((d1, n1), (d2, n2)):
            if not d:
                continue
            for _ in range(n):
                c = (path[-1][0] + DV[d][0], path[-1][1] + DV[d][1])
                if c not in S.CELL:
                    ok = False; break
                path.append(c)
            if not ok:
                break
        if ok:
            wp = [c0, path[n1]] + ([path[-1]] if d2 else [])
            return wp
    raise RuntimeError(f'no lane {d1}{n1} {d2}{n2}')


def build(tmp, exact_0839):
    """-> {name: {'rig', 'frames', 'wp', 'note', 'kw'}} (frames = the simulator's 60 fps records)."""
    S.TMP = tmp
    S.load_geom()
    out = {}
    for name, d1, n1, d2, n2, kw, note in THIEF_LANES:
        wp = find_lane(d1, n1, d2, n2)
        length = n1 + n2
        nfr = 6 + int(math.ceil(length / 0.12)) + 23 + 16
        act, rows, plan = S.run(wp, nfr, 4.0, k_in=6, stop_mode=kw['stop_mode'])
        out[name] = {'rig': 'thief', 'frames': act, 'wp': wp, 'note': note, 'stop_mode': kw['stop_mode'], 'la_rows': rows,
                     'la_frames_sim': [r['k'] for r in act if '+LA-' in r['state']]}
    for name, d1, n1, d2, n2, kw, note in CYAN_LANES:
        wp = find_lane(d1, n1, d2, n2)
        length = n1 + n2
        k_in = kw.get('idle', 8)
        nfr = k_in + int(math.ceil(length / 0.06)) + 12 + 24
        fr = S.cyan_sim(wp, nfr, k_in=k_in, pre=None, taunt_at=kw.get('taunt_at'), turn_mode='c')
        out[name] = {'rig': 'cyan', 'frames': fr, 'wp': wp, 'note': note, 'pre': None}
    return out


def variant_pid(view, n, e):
    exit_ph = e + (7 * S.FPS / 30) * (S.C_SPEED / S.FPS) / 1.5
    exit_ff = int(math.floor((exit_ph % 1.0) * 12))
    return S.cpose(view, A.cyan_turn(n, view, 'c', e, exit_ff))[0]
