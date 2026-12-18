# -*- coding: utf-8 -*-
"""S49 r3: + the new-action records of spec v5 (G7 / G8; caught flagged optional). r2 header: S49 sheet bake r2 - stage 2: the CLIP PLAN (r2: missing cells keep their generator pose id, so s49_complete.py can export them;
G7 / G8 are RESERVED slots for animotty's spec, never generated here)

r1 header: (which export pose goes in which engine cell), from build/coverage.json.

A record is PLAYABLE (goes into sheets.json `figures`) only if every cell its engine rule can reach is an export pose. Records with a
reachable cell missing go to `partial` (baked for the gates and for review, never loaded by the engine) and every missing cell is a GAP.

Reachable sets (engine rule = the proof's 60 fps frame selection, script_r3.thief_sim / cyan_sim):
  thief move_in  start from standstill at 7.2 c/s: output frame j = 0..12 after the input shows start f floor(0.4 j) + walk wf floor(0.48 (j+1))
                 -> ONE fixed 13-frame 60 fps sequence (duplicates kept so the stock onceFrameAt plays it; fps 60).
  thief turn     time n = floor(24 t) (t from the turn frame) x distance wf = floor(4 (s - corner)): at 60 fps with any sub-frame corner offset
                 d in (0, 0.12] cell the pairs are f0 wf0-1, f1 wf1-2, f2 wf2-3, f3 wf3-4, f4 wf4-6 (11 cells); f5 = the zero overlay = the
                 plain walk cell (the move sheet plays it). Stored as a (n, wf) grid.
  thief stop     (a) 9 f @24 (T7: from start / turn) and (c) 9 f @24 per walk bucket W1..W4 (T6: from plain walk).
  thief look     LA-S-cam / LA-S-up / LA-F-L / LA-F-R (= LA-F-U) / LA-B-L / LA-B-R: 16 wf each (the LA starts on any walk cell).
  cyan           idle 51 @30 loop (front: the proof's idle is always front), blink = idle f8-f12 after a stop, perk 26 @30, float 12 ff over
                 1.5 tiles, start 5 @30, stop 6 @30, taunt 38 / 1250 ms, turn 7 @30 per entry phase (0.172 / 0.506 / 0.839) per view.
"""
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
OUT = HERE.parent
SKIN = {'F': 'front', 'S': 'side', 'B': 'back'}


def start_seq():
    return [(int(0.4 * j), int(0.48 * (j + 1))) for j in range(13)]


RESERVED_G7 = {}                                   # r3: G7 / G8 are built (spec v5); nothing is reserved any more
RESERVED = {
    'thief': {'idle_break_a': {'gap': 'G7', 'status': 'FILLED r3: records idle_break_a front / side / back (spec v5 §2)'},
              'idle_break_b': {'gap': 'G7', 'status': 'FILLED r3: records idle_break_b front / side + move_in_from_b front / side (spec v5 §3)'},
              'hit': {'gap': 'G8', 'status': 'FILLED r3: records hit front (standing) + move_hit front / side / back (walking) (spec v5 §4)'}},
    'cyan': {'power': {'gap': 'G8', 'status': 'FILLED r3: the s41 power mapping is replaced by records strike and spook, front / side / back (spec v5 §6, §7)'}}}
OPTIONAL = {'thief': {'caught': 'spec v5 §5 + orchestrator D2: built ONLY as a proof lane (PR-5) so the user can judge whether the hands read around '
                               'the warden; the engine loads it only if the user keeps it'}}
TURN_PAIRS = [(0, 0), (0, 1), (1, 1), (1, 2), (2, 2), (2, 3), (3, 3), (3, 4), (4, 4), (4, 5), (4, 6)]


def plan(cov):
    T, C = cov['thief'], cov['cyan']
    P = {'thief': {}, 'cyan': {}}          # fig -> clip -> skin -> record
    partial = {'thief': {}, 'cyan': {}}
    gaps = []

    def add(fig, clip, view, cells, meta, reach_note):
        """cells: list of cell dicts (pid, in_export, descriptor). Complete -> playable; else partial + gaps."""
        miss = [c for c in cells if not c['in_export']]
        rec = dict(meta, cells=cells)
        skin = SKIN.get(view, view)
        if not miss:
            P[fig].setdefault(clip, {})[skin] = rec
        else:
            have = [c for c in cells if c['in_export']]
            if have:
                partial[fig].setdefault(clip, {})[skin] = dict(meta, cells=have, missing=[{k: v for k, v in c.items() if k not in ('in_export',)} for c in miss])
            g = {'figure': fig, 'clip': clip, 'skin': skin, 'reachable': len(cells), 'in_export': len(cells) - len(miss),
                 'missing': len(miss), 'why': reach_note,
                 'missing_cells': [{k: v for k, v in c.items() if k not in ('in_export',)} for c in miss]}
            if (fig, clip) in RESERVED_G7:
                g['reserved_for'] = RESERVED_G7[(fig, clip)]
            gaps.append(g)

    def by(cells, **kw):
        for c in cells:
            if all(c.get(k) == v for k, v in kw.items()):
                return c
        raise KeyError(kw)

    # ---------------- THIEF
    for v in 'FSB':
        add('thief', 'idle', v, T['idle'][v], dict(fps=24.0, loop=True, drive='time: n = floor(24 t) % 27, t from the idle entry (reset at the stop end, T1 / delta 1)'),
            'idle loop 27 f')
        add('thief', 'move', v, T['move'][v], dict(fps=28.8, loop=True, drive='distance: wf = floor(16 * frac((s - phase0) / 4)), phase0 = 0 at the input, = the corner at every turn'),
            'walk 16 wf')
        seq = [dict(by(T['move_in'][v], n=n, wf=wf), j=j) for j, (n, wf) in enumerate(start_seq())]
        add('thief', 'move_in', v, seq, dict(fps=60.0, loop=False, drive='time: cell = min(12, floor(60 t)), t from the input frame (the 60 fps sequence, duplicates kept)'),
            'start from standstill: 13 output frames at 60 fps')
        grid = [by(T['turn'][v], n=n, wf=wf) for n, wf in TURN_PAIRS]
        if v == 'S' and not by(T['turn'][v], n=4, wf=6)['in_export'] and by(T['turn'][v], n=4, wf=5)['in_export']:
            # the side turn misses ONE reachable pair (f4 + wf6, the last overlay frame one walk cell later). It is kept playable with a
            # DECLARED substitute (f4 + wf5: same overlay frame, one walk cell earlier, shown for <= 1 output frame) and listed as a gap.
            gaps.append({'figure': 'thief', 'clip': 'turn', 'skin': 'side', 'reachable': 11, 'in_export': 10, 'missing': 1,
                         'why': 'turn: 11 (n, wf) pairs reachable at 60 fps; f4 + wf6 (corner offset >= 0.06 cell) is not in the export',
                         'missing_cells': [{'n': 4, 'wf': 6, 'pid': by(T['turn'][v], n=4, wf=6)['pid']}], 'substituted_in_playable_record': 'f4 + wf5'})
            grid = [c if c['in_export'] else dict(by(T['turn'][v], n=4, wf=5), wf_asked=6, substituted='f4 + wf5 for the missing f4 + wf6')
                    for c in grid]
            P['thief'].setdefault('turn', {})['side'] = dict(fps=24.0, loop=False, cells=grid, substituted=[[4, 6]],
                drive='grid: n = floor(24 t) (t from the turn frame), wf = floor(4 (s - corner)); n = 5 -> the move cell. (4, 6) -> the (4, 5) cell (declared substitute)')
            continue_turn = True
        else:
            continue_turn = False
        if not continue_turn:
          add('thief', 'turn', v, grid, dict(fps=24.0, loop=False, drive='grid: n = floor(24 t) (t from the turn frame), wf = floor(4 (s - corner)); n = 5 -> the move cell'),
            'turn: 11 (n, wf) pairs reachable at 60 fps')
        add('thief', 'move_out', v, T['move_out'][v], dict(fps=24.0, loop=False, drive='time: n = floor(24 t), t from the release frame; T7 (a): release during start / turn'),
            'stop (a) 9 f')
        for bk in ('w1', 'w2', 'w3', 'w4'):
            add('thief', 'move_out_' + bk, v, T['move_out_' + bk][v],
                dict(fps=24.0, loop=False, drive=f'time as move_out; T6 (c): release from plain walk with the last wf in bucket {bk.upper()} (nearest of wf 0/4/8/12)'),
                f'stop (c) bucket {bk.upper()} 9 f')
    for clip in ('look_s_cam', 'look_s_up'):
        add('thief', clip, 'S', T[clip]['S'], dict(fps=28.8, loop=True, drive='distance, the SAME wf as move; shown on k_LA .. k_turn - 1 (delta LA)'), 'look-ahead 16 wf')
    for clip in ('look_f_l', 'look_f_r'):
        add('thief', clip, 'F', T[clip]['F'], dict(fps=28.8, loop=True, drive='distance, the SAME wf as move; shown on k_LA .. k_turn - 1 (delta LA); LA-F-U plays look_f_r'),
            'look-ahead 16 wf')
    for clip in ('look_b_l', 'look_b_r'):
        add('thief', clip, 'B', T[clip]['B'], dict(fps=28.8, loop=True, drive='distance, the SAME wf as move (delta LA)'), 'look-ahead 16 wf')
    add('thief', 'celebrate', 'front', T['celebrate']['seq'],
        dict(fps=24.0, loop=False, drive='time: n = floor(24 t), t from the cash-out frame; ONE clip for every facing (RG-C5), never mirrored by facing; cells carry their own view (f7 is pre-mirrored)'),
        'celebrate 30 f')
    # ---- r3: the NEW ACTIONS (spec v5)
    for v in 'FSB':
        add('thief', 'idle_break_a', v, T['idle_break_a'][v], dict(fps=24.0, loop=False,
            drive='time: n = floor(24 t), t from the first idle seam (idle f0) at or after 2600 + 4800 k ms parked; k even (and every break in the back view); then idle f0 (clock reset)'),
            'idle-break A 30 f (spec v5 §2)')
        add('thief', 'move_hit', v, T['move_hit'][v], dict(fps=28.8, loop=True,
            drive='distance: the SAME wf as move, while a hit window runs and the thief walks; exit to move at the first frame with t - hitAt >= 972 ms and wf in {0, 8}; '
                  'RELEASE while it shows (I-18, v5.1 D3 rule (a)): the carrier ENDS and the travel-view stop move_out_wN plays from the release frame '
                  '(T6 (c) bucket of the current move_hit wf, same facing); no hit cell for the rest of that window; a new input starts the ordinary move_in'),
            'walking hit 16 wf (spec v5 §4.3)')
    for v in 'FS':
        add('thief', 'idle_break_b', v, T['idle_break_b'][v], dict(fps=24.0, loop=False,
            drive='time: as idle_break_a, break index k odd (front / side only; the back plays A)'), 'idle-break B 30 f (spec v5 §3)')
        add('thief', 'move_in_from_b', v, T['move_in_from_b'][v], dict(fps=60.0, loop=False,
            drive='time: as move_in (13 cells at 60 fps from the input frame); used when the input lands on idle_break_b f5-f25'), 'T4 (c) start from B (spec v5 §3)')
    add('thief', 'hit', 'F', T['hit']['F'], dict(fps=24.0, loop=False,
        drive='time: n = floor(24 t), t from play.hitAtMs; standing only (a walking-hit release never enters this record, v5.1 D3); FRONT from any facing on the hit frame; f29 -> idle front f0, facing D, clock reset'),
        'standing hit 30 f (spec v5 §4.2)')
    add('thief', 'caught', 'F', T['caught']['F'], dict(fps=24.0, loop=False, optional=True,
        drive='time: n = floor(24 t), t from play.caughtAtMs (the warden lunge stage start); last cell held until the round resets. OPTIONAL (proof lane PR-5)'),
        'caught 12 f (spec v5 §5, optional)')
    # reference cells: the setup REST per view (a gate reference, not an engine clip)
    for v in 'FSB':
        partial['thief'].setdefault('rest', {})[SKIN[v]] = dict(fps=1.0, loop=False, drive='reference only (gates)', cells=T['rest'][v])

    # ---------------- CYAN
    for v in 'FSB':
        add('cyan', 'move', v, C['move'][v], dict(fps=12 / (1.5 / 3.6), loop=True, drive='distance: ff = floor(12 * frac(s / 1.5)), s = the ghost odometer from its move start (reset only at a move edge)'),
            'float 12 ff')
        add('cyan', 'move_in', v, C['move_in'][v], dict(fps=30.0, loop=False, drive='time: n = floor(30 t), t from the input / release frame'), 'start 5 f')
        add('cyan', 'move_out', v, C['move_out'][v], dict(fps=30.0, loop=False, drive='time: n = floor(30 t), t from the stop frame; then idle f0 front (clock reset)'), 'stop 6 f')
        add('cyan', 'taunt', v, C['taunt'][v], dict(fps=38 / 1.25, loop=False, drive='time: n = floor(38 t / 1.25 s), t from the taunt frame; a junction swaps the view at the same n (T12)'),
            'taunt 38 f')
        for e, lab in ((0.172, '0172'), (0.506, '0506'), (cov['cyan_turn_entry_in_export'], '0839')):
            cells = [c for c in C['turn'][v] if abs(c['entry_phase'] - round(e, 6)) < 1e-9]
            add('cyan', 'turn_' + lab, v, cells, dict(fps=30.0, loop=False, entry_phase=e,
                drive='time: n = floor(30 t), t from the turn frame (67 ms before the cell); variant by entry phase (T11 (c)): 0.172 / 0.506 / 0.839'),
                f'turn 7 f at entry phase {lab}')
    for v in 'FSB':                                              # r3: G8 cyan strike / spook (spec v5 §6, §7)
        add('cyan', 'strike', v, C['strike'][v], dict(fps=30.0, loop=False,
            drive='time: n = floor(30 t), t from g.strikeAtMs; f0-f4 FRONT (dir null), the travel view from the departure (first update >= 180 ms, inside f5); '
                  'S / B f0-f4 are copies of their f5 (unreachable, index alignment); then the float at the phase reached at 500 ms (ff 9)'), 'strike 15 f')
        add('cyan', 'spook', v, C['spook'][v], dict(fps=30.0, loop=False,
            drive='time: n = floor(30 t), t from g.spookAtMs; 29 cells = 967 ms; then the float with phase 1/3 (ff 4 = f28). Not drawn while the '
                  'thief hit window runs (1250 ms from play.hitAtMs); a junction swaps the view at the same n'), 'spook 29 f')
    # idle is FRONT only in the r3c design (cyan_sim: idle / perk always render view F). Side / back idle are not in the design: no gap.
    idle = C['idle']['F']
    blink = {c['idle_n']: c for c in C['blink']['F']}
    if all(c['in_export'] for c in idle):
        P['cyan'].setdefault('idle', {})['front'] = dict(fps=30.0, loop=True, drive='time: n = floor(30 t) % 51, t from the idle entry', cells=idle)
    else:
        miss = [c for c in idle if not c['in_export']]
        gaps.append({'figure': 'cyan', 'clip': 'idle', 'skin': 'front', 'reachable': 51, 'in_export': 51 - len(miss), 'missing': len(miss),
                     'why': 'idle loop 51 f: the plain (no-blink) f8-f11 exist in the export ONLY as the post-stop blink',
                     'missing_cells': [{'n': c['n'], 'pid': c['pid']} for c in miss]})
        subst = []
        for c in idle:
            if c['in_export']:
                subst.append(c)
            else:
                b = blink[c['n']]
                subst.append(dict(b, n=c['n'], substituted='blink (idle f%d blink) for the missing plain idle f%d' % (c['n'], c['n'])))
        P['cyan'].setdefault('idle', {})['front'] = dict(fps=30.0, loop=True, cells=subst,
            drive='time: n = floor(30 t) % 51, t from the idle entry. SUBSTITUTED: cells 8-11 are the blink poses (the plain ones are not in the export) - every loop blinks until the export carries them',
            substituted=[c['n'] for c in idle if not c['in_export']])
    P['cyan'].setdefault('blink', {})['front'] = dict(fps=30.0, loop=False, cells=C['blink']['F'],
        drive='whole-cell substitute for idle n 8..12 of the FIRST idle cycle after a stop (blink_after_stop = 8); NOT an s41 eyelid overlay')
    P['cyan'].setdefault('perk', {})['front'] = dict(fps=30.0, loop=False, cells=C['perk']['F'],
        drive='time: n = floor(30 t), t from the perk start (the idle insert; grin held f15-f24 = 333 ms)')
    assert all(c['in_export'] for c in C['perk']['F']) and all(c['in_export'] for c in C['blink']['F'])
    for v in 'FSB':
        partial['cyan'].setdefault('rest', {})[SKIN[v]] = dict(fps=1.0, loop=False, drive='reference only (gates)', cells=C['rest'][v])
    return {'figures': P, 'partial': partial, 'gaps': gaps, 'reserved': RESERVED, 'optional': OPTIONAL}


if __name__ == '__main__':
    cov = json.loads((OUT / 'build' / 'coverage.json').read_text())
    p = plan(cov)
    for fig in ('thief', 'cyan'):
        print(fig, {c: {s: len(r['cells']) for s, r in b.items()} for c, b in p['figures'][fig].items()})
        print(' partial', {c: {s: len(r['cells']) for s, r in b.items()} for c, b in p['partial'][fig].items()})
    for g in p['gaps']:
        print('GAP', g['figure'], g['clip'], g['skin'], f"{g['in_export']}/{g['reachable']}")
