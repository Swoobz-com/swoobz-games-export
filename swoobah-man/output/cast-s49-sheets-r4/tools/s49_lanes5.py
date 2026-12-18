# -*- coding: utf-8 -*-
"""S49 r4: I-18 under v5.1 D3 rule (a) in side / front / back (H-19), the amended H-8, and the R3 | R4 lanes of the changed actions
(standing hit, break B front, walking hit, the I-18 release as r3 played it vs rule (a)). S49 r3 - the spec v5 §12 PROOF LANES (PR-1 .. PR-6, face card) built with s49_sim on the real board, rendered by s49_proof, plus the
lane-derived HARD rows (A-7, B-6 lane half, H-1, H-7, H-8, H-9, P-5, P-6, P-8, C-1, C-3, X13, X14) and the TARGET readings H-4 / C-4.
-> build/lanes-v5.json, proof/*.mp4, proof/facecard-*.png, NEW-ACTIONS-PROOF.html (written by s49_page)."""
import math, inspect, re
import numpy as np
import s49_lib as L
import s49_sim as SIM
import s49_proof as P

SCHED_PR1 = (300.0, 1500.0)                  # compressed break schedule for PR-1 (both panels; labelled)


def cellrow(c0, c1, r):
    st = 1 if c1 >= c0 else -1
    return [(c, r) for c in range(c0, c1 + st, st)]


def cellcol(c, r0, r1):
    st = 1 if r1 >= r0 else -1
    return [(c, r) for r in range(r0, r1 + st, st)]


def need(CELL, cells):
    miss = [c for c in cells if c not in CELL]
    assert not miss, f'lane cells not walkable: {miss}'
    return cells


def find_junction(CELL):
    """a corner Q = (qc, r) where a ghost moving L along row r turns vertically (vert = +1 D / -1 U); the thief stands on T = (qc+1, r-vert)
    (walkable, off the path): the spook fires on arriving at (qc+1, r) (Manhattan 1), the corner comes 1 cell (278 ms) later."""
    for (qc, r) in sorted(CELL, key=lambda c: (abs(c[0] - 28) + abs(c[1] - 14), c)):
        for vert in (1, -1):
            inc = [(qc + i, r) for i in range(4, -1, -1)]
            out = [(qc, r + vert * j) for j in range(1, 4)]
            T = (qc + 1, r - vert)
            if all(c in CELL for c in inc + out) and T in CELL and (qc + 2, r - vert) not in CELL and (qc, r - vert) not in CELL:
                return inc, out, T, vert
    raise RuntimeError('no junction spot')


def rows_of(fr, pick):
    return [pick(f['sn']) for f in fr]


def first_change(a, b, k0=0):
    for k in range(k0, min(len(a), len(b))):
        if a[k] != b[k]:
            return k
    return None


def thief_cell_fn(path, th):
    return lambda k: path.cells[min(path.length, int(round(th[min(k, len(th) - 1)]['s'])))] if path.length else path.cells[0]


# ============================================================================================ lanes
def build(res):
    C = res.C
    CELL = C.CELL
    Pt = lambda cells: SIM.Path(CELL, need(CELL, cells))
    lanes, gates = {}, {}

    # ---------------- PR-1: breaks, front / side / back, compressed schedule
    segs = []
    for face, n in (('D', 240), ('L', 240), ('U', 150)):
        segs.append(SIM.run_thief(Pt([(28, 23)]), n, face=face, sched=SCHED_PR1))
    th1 = []
    for sg in segs:
        base = len(th1)
        for f in sg:
            th1.append(dict(f, k=base + f['k']))
    lanes['PR-1'] = {'title': 'PR-1 · thief standing: idle -> A -> idle -> B (front), then side A / B, back A',
                     'note': 'break schedule COMPRESSED to 300 + 1500 k ms parked in both panels (game: 2600 + 4800 k); breaks start on the first '
                             'idle seam at / after the timer; A on even k, B on odd k, the back always A. Three segments, each with its own clock.',
                     'th': th1, 'cy': None, 'panels': ('LIVE', 'V5'), 'pts': [th1[0]['pos']]}

    # ---------------- PR-2: standing thief D, cyan sprints in, strikes, leaves
    tp = Pt([(28, 23)])
    stand = SIM.run_thief(tp, 100, face='D', breaks=None)
    cyp = Pt(cellrow(24, 28, 23))
    dep = Pt(cellrow(28, 33, 23))
    cy2 = SIM.run_cyan(cyp, 100, k_move=None, thief_pos=lambda k: stand[k]['pos'], thief_cell=lambda k: (28, 23), chase_k=10, extra_path=dep)
    kc = next(f['k'] for f in cy2 if 'contact (strike)' in f['ev'])
    th2 = SIM.run_thief(tp, 100, face='D', hits=(kc,), breaks=None)
    hit_on = lambda k, ka=kc: 0 <= SIM.ms(k - ka) < SIM.CLIP_MS
    cy2 = SIM.run_cyan(cyp, 100, k_move=None, thief_pos=lambda k: th2[k]['pos'], thief_cell=lambda k: (28, 23), chase_k=10, extra_path=dep,
                       thief_hit_on=hit_on)
    lanes['PR-2'] = {'title': 'PR-2 · thief standing, cyan sprints in, strikes, leaves (striker drawn over the thief)',
                     'note': f'chase from k10 at 28 c/s, contact k{kc} (= play.hitAtMs = g.strikeAtMs), 180 ms on the thief, then it walks on R at 3.6 c/s '
                             '(its first step lands next to the thief: the spook trigger - suppressed in V5 by D1, drawn in LIVE after the strike clip).',
                     'th': th2, 'cy': cy2, 'panels': ('LIVE', 'S49-NOW', 'V5', 'V5 thief only'), 'pts': [th2[0]['pos'], cy2[0]['pos'], cy2[-1]['pos']],
                     'contact': kc}

    # ---------------- PR-3: strike on a walking thief (L side, then D front)
    for tag, tcells, ccells, dirv in (('PR-3a', cellrow(40, 26, 23), cellrow(44, 26, 23), 'L'), ('PR-3b', cellcol(42, 5, 18), cellcol(42, 1, 18), 'D')):
        tpth = Pt(tcells)
        walk = SIM.run_thief(tpth, 100, face=dirv, k_in=2, breaks=None)
        cpath = Pt(ccells)
        pre = SIM.run_cyan(cpath, 100, k_move=None, thief_pos=lambda k, w=walk: w[k]['pos'], chase_k=6, extra_path=Pt(ccells[-2:]), spook_rule=False)
        kc3 = next(f['k'] for f in pre if 'contact (strike)' in f['ev'])
        cc = tpth.cells[int(round(walk[kc3]['s']))]
        i0 = ccells.index(cc)
        dep3 = Pt(ccells[i0:])
        th3 = SIM.run_thief(tpth, 100, face=dirv, k_in=2, hits=(kc3,), breaks=None)
        cy3 = SIM.run_cyan(cpath, 100, k_move=None, thief_pos=lambda k, w=th3: w[k]['pos'], thief_cell=thief_cell_fn(tpth, th3), chase_k=6,
                           extra_path=dep3, thief_hit_on=lambda k, ka=kc3: 0 <= SIM.ms(k - ka) < SIM.CLIP_MS)
        ex = next((f['k'] for f in th3 if 'walking-hit exit' in f['ev']), None)
        lanes[tag] = {'title': f'{tag} · the same strike on a thief walking {dirv} ({"side" if dirv == "L" else "front"})',
                      'note': f'input k2, chase from k6, contact k{kc3}; the walking hit (move_hit) exits to move at k{ex} (first frame with t - hitAt '
                              '>= 972 ms and wf in {0, 8}, marked ◆).', 'th': th3, 'cy': cy3, 'panels': ('LIVE', 'S49-NOW', 'V5'),
                      'pts': [th3[0]['pos'], th3[-1]['pos'], cy3[0]['pos']], 'contact': kc3, 'exit': ex}

    # ---------------- PR-4: spook (a) front + side, (b) during the thief hit
    for tag, tcell, ccells, face in (('PR-4a side', (42, 22), cellrow(44, 36, 23), 'D'), ('PR-4a front', (41, 23), cellcol(42, 21, 27), 'D')):
        tpth = Pt([tcell])
        th4 = SIM.run_thief(tpth, 100, face=face, breaks=None)
        cy4 = SIM.run_cyan(Pt(ccells), 100, k_move=None, thief_cell=lambda k, c=tcell: c)
        ks = next(f['k'] for f in cy4 if 'spook trigger' in f['ev'])
        lanes[tag] = {'title': f'{tag} · cyan passes a standing thief within 1 square', 'note': f'spook trigger k{ks} (cyan steps onto a square '
                      'at Manhattan 1); V5: 29 cells = 967 ms, then the float at phase 1/3.', 'th': th4, 'cy': cy4, 'panels': ('LIVE', 'V5'),
                      'pts': [th4[0]['pos'], cy4[0]['pos'], cy4[-1]['pos']], 'spook': ks}
    ks = lanes['PR-4a side']['spook']
    tpth = Pt([(42, 22)])
    kh = ks - 18
    th4b = SIM.run_thief(tpth, 100, face='D', hits=(kh,), breaks=None)
    cy4b = SIM.run_cyan(Pt(cellrow(44, 36, 23)), 100, k_move=None, thief_cell=lambda k: (42, 22),
                        thief_hit_on=lambda k: 0 <= SIM.ms(k - kh) < SIM.CLIP_MS)
    lanes['PR-4b'] = {'title': 'PR-4b · the same pass during the thief\'s hit window: the spook is suppressed (D1)',
                      'note': f'thief hit at k{kh} (300 ms before the trigger; the striker is not drawn in this lane), spook trigger k{ks}: V5 draws '
                              'the float, LIVE draws the spook grin next to the hit thief.', 'th': th4b, 'cy': cy4b, 'panels': ('LIVE', 'V5'),
                      'pts': lanes['PR-4a side']['pts'], 'spook': ks, 'hit': kh}

    # ---------------- PR-5: caught (optional)
    tp5 = Pt([(28, 23)])
    k_l = 18
    th5 = SIM.run_thief(tp5, 90, face='D', breaks=None, caught_k=k_l)
    wx0, wx1 = CELL[(29, 23)][:2], CELL[(28, 23)][:2]
    wd = []
    for k in range(90):
        t = SIM.ms(k - k_l)
        if t < 0:
            pos, clip, i = wx0, 'lunge', 0
        else:
            u = min(1.0, t / 62.0)
            pos = (wx0[0] + (wx1[0] - wx0[0]) * u, wx0[1] + (wx1[1] - wx0[1]) * u)
            if t < 750:
                clip, i = 'lunge', min(59, int(math.floor(t / 750 * 60)))
            else:
                clip, i = 'caught', int(math.floor((t - 750) / 2000 * 30)) % 30
        wd.append({'fig': 'warden', 'src': 'live', 'pos': pos, 'd': 'L', 'clip': clip, 'i': i})
    lanes['PR-5'] = {'title': 'PR-5 · caught (OPTIONAL, for your decision): the live warden lunge + caught over the V5 caught thief',
                     'note': f'warden lunge stage starts k{k_l} (62 ms step, then caught; the lunge clip runs 750 ms across the stage line, then the '
                             'caught loop). Before k18 the warden waits on the next square (lunge f0) - a staging choice for this lane. The warden is '
                             'drawn OVER the thief (engine order). LIVE: the S38 thief has no caught clip.',
                     'th': th5, 'cy': None, 'wd': wd, 'panels': ('LIVE', 'V5', 'V5 thief only'), 'pts': [th5[0]['pos'], wx0], 'lunge': k_l}

    # ---------------- PR-6: interaction strips (V5)
    strips = {}
    base = Pt(cellrow(28, 22, 23))
    # I-2 input in the B hold / I-3 input in the A peek / I-22 hit during break B
    for tag, brk, k_in, hits, what in (('I-2', 'B', 6 + 35, (), 'input L in the B hold (bn 14) -> move_in_from_b (T4 (c))'),
                                       ('I-3', 'A', 6 + 20, (), 'input L in the A peek (bn 8) -> move_in (a): the hood pops, "caught looking"'),
                                       ('I-22', 'B', None, (6 + 30,), 'hit during break B (bn 12) -> hit, FRONT, on the hit frame')):
        th = SIM.run_thief(base, 96, face='D', k_in=k_in, hits=hits, breaks=[(6, brk)])
        cf = SIM.run_thief(base, 96, face='D', breaks=[(6, brk)])
        strips[tag] = {'what': what, 'th': th, 'cf': cf, 'event_k': k_in if k_in is not None else hits[0], 'pts': [th[0]['pos'], th[-1]['pos']]}
    # I-17 input during a standing hit (facing L -> the hit is FRONT; H-1)
    th = SIM.run_thief(base, 110, face='L', hits=(6,), k_in=6 + 24, breaks=None)
    cf = SIM.run_thief(base, 110, face='L', hits=(6,), breaks=None)
    strips['I-17'] = {'what': 'standing hit (thief facing L: the hit snaps FRONT), input L at 400 ms -> move_hit side wf 0', 'th': th, 'cf': cf,
                      'event_k': 30, 'hit_k': 6, 'pts': [th[0]['pos'], th[-1]['pos']]}
    # I-18 release during a walking hit (r4: v5.1 D3 rule (a) - the carrier ends, the travel-view stop plays; side / front / back)
    I18 = {'I-18': (cellrow(34, 22, 23), 'L', 'side'), 'I-18 front': (cellcol(42, 5, 18), 'D', 'front'), 'I-18 back': (cellcol(42, 18, 5), 'U', 'back')}
    for tag, (cells_, face, view) in I18.items():
        wl = Pt(cells_)
        th = SIM.run_thief(wl, 110, face=face, k_in=2, hits=(10,), k_release=40, breaks=None)
        cf = SIM.run_thief(wl, 110, face=face, k_in=2, hits=(10,), breaks=None)
        th3 = SIM.run_thief(wl, 110, face=face, k_in=2, hits=(10,), k_release=40, breaks=None, release_rule='r3')
        strips[tag] = {'what': f'walking hit ({view}), release at 500 ms -> rule (a): the carrier ends, the {view} stop move_out_wN (T6 (c) bucket of '
                               'the move_hit wf) on the release frame; no hit cell after it', 'th': th, 'cf': cf, 'th_r3': th3, 'event_k': 40,
                       'view': view, 'pts': [th[0]['pos'], th[-1]['pos']]}
    # I-19 turn during a walking hit
    inc, out, T, vert = find_junction(CELL)
    tpath = Pt(inc + out)
    th = SIM.run_thief(tpath, 90, face='L', k_in=2, hits=(8,), breaks=None)
    kt = next(f['k'] for f in th if any(e.startswith('turn') for e in f['ev']))
    cf = SIM.run_thief(Pt(inc + [(inc[-1][0] - j, inc[-1][1]) for j in range(1, 4)] if all((inc[-1][0] - j, inc[-1][1]) in CELL for j in range(1, 4))
                          else inc), 90, face='L', k_in=2, hits=(8,), breaks=None)
    strips['I-19'] = {'what': 'walking hit, turn at the corner -> move_hit in the new view from wf 0 (the view swap hides it)', 'th': th, 'cf': cf,
                      'event_k': kt, 'pts': [th[0]['pos'], th[-1]['pos']]}
    # I-20 junction during a spook / I-21 chase starts during a spook
    thJ = SIM.run_thief(Pt([T]), 100, face='D', breaks=None)
    cyJ = SIM.run_cyan(Pt(inc + out), 100, k_move=None, thief_cell=lambda k: T)
    cyJc = SIM.run_cyan(Pt(inc + [(inc[-1][0] - j, inc[-1][1]) for j in range(1, 3)] if all((inc[-1][0] - j, inc[-1][1]) in CELL for j in range(1, 3))
                           else inc), 100, k_move=None, thief_cell=lambda k: T)
    ksJ = next(f['k'] for f in cyJ if 'spook trigger' in f['ev'])
    ktJ = next(k for k in range(1, 100) if cyJ[k]['sn']['dir'] != cyJ[k - 1]['sn']['dir'])
    strips['I-20'] = {'what': 'junction during a spook: the view swaps at the same n, no turn clip', 'th': thJ, 'cy': cyJ, 'cfcy': cyJc,
                      'event_k': ktJ, 'spook_k': ksJ, 'pts': [CELL[T][:2], cyJ[0]['pos'], cyJ[-1]['pos']]}
    chase_path = Pt(inc[:-1] + [T])
    cyC = SIM.run_cyan(chase_path, 100, k_move=None, thief_cell=lambda k: T, thief_pos=lambda k: thJ[k]['pos'], chaser_after_k=ksJ + 3,
                       extra_path=Pt([T] + [(T[0], T[1] - vert * j) for j in range(1, 3)] if all((T[0], T[1] - vert * j) in CELL for j in range(1, 3)) else [T]))
    cyCc = SIM.run_cyan(chase_path, 100, k_move=None, thief_cell=lambda k: T, thief_pos=lambda k: thJ[k]['pos'])
    kcC = next((f['k'] for f in cyC if 'contact (strike)' in f['ev']), None)
    thC = SIM.run_thief(Pt([T]), 100, face='D', breaks=None, hits=(kcC,) if kcC else ())
    strips['I-21'] = {'what': 'the chase starts during a spook: sprint (= the float) outranks the spook on its first frame, then the strike',
                      'th': thC, 'cy': cyC, 'cfcy': cyCc, 'event_k': ksJ + 3, 'contact': kcC, 'pts': [CELL[T][:2], cyC[0]['pos']]}
    # ---------------- R3 | R4 (the changed actions; the same trace in both panels except I-18, where R3 = the r3 release rule)
    r34 = {}
    seg = segs[0]
    r34['R3|R4 break B front'] = {'title': 'R3 | R4 · break B front (PR-1 front segment: A then B)', 'th': seg, 'cy': None, 'panels': ('R3', 'R4'),
                                  'pts': [seg[0]['pos']], 'note': 'compressed break schedule as PR-1; R4 = the v5.1 tug (the hand on the hood rim f7-f22)'}
    ln = lanes['PR-2']
    r34['R3|R4 standing hit'] = {'title': 'R3 | R4 · standing hit (PR-2): composed and thief only', 'th': ln['th'], 'cy': ln['cy'],
                                 'panels': ('R3', 'R4', 'R3 thief only', 'R4 thief only'), 'pts': ln['pts'], 'contact': ln['contact'],
                                 'note': 'R4 = the v5.1 clutch f5-f12 (hands onto the hood sides) + the X1 key route f1-f15'}
    for tag in ('PR-3a', 'PR-3b'):
        ln = lanes[tag]
        r34[f'R3|R4 walking hit {tag[-1]}'] = {'title': f'R3 | R4 · walking hit ({"side" if tag == "PR-3a" else "front"}, {tag})', 'th': ln['th'],
                                                'cy': ln['cy'], 'panels': ('R3', 'R4'), 'pts': ln['pts'], 'exit': ln['exit'],
                                                'note': 'R4 = move_hit visor h 0.55 (softer reopen at the exit), side cloaks = the walk'}
    for tag in ('I-18', 'I-18 front', 'I-18 back'):
        s = strips[tag]
        r34[f'R3|R4 {tag} release'] = {'title': f'R3 | R4 · {tag} ({s["view"]}): release during a walking hit', 'th': s['th'], 'cy': None,
                                       'th_by_panel': {'R3': s['th_r3'], 'R4': s['th']}, 'panels': ('R3', 'R4'), 'pts': s['pts'],
                                       'note': 'R3 = the r3 rule (hit FRONT at the same n); R4 = v5.1 D3 rule (a) as the engine plays it '
                                               '(the travel-view stop on the release frame, no hit cell after it)', 'release': s['event_k']}
    return lanes, strips, r34


# ============================================================================================ lane gates
def gates(lanes, strips):
    G = {}

    def row(id_, what, value, bound, ok, cls='HARD'):
        G[id_] = {'what': what, 'value': value, 'bound': bound, 'PASS': bool(ok), 'class': cls}

    V, pv = SIM.pick_thief_v5, SIM.pick_cyan_v5
    # A-7 / I-3, I-2 (B-6 lane half), I-22
    for tag in ('I-2', 'I-3', 'I-22', 'I-17', 'I-18', 'I-18 front', 'I-18 back', 'I-19'):
        s = strips[tag]
        a, b = rows_of(s['th'], V), rows_of(s['cf'], V)
        fc = first_change(a, b, 1)
        s['first_changed'] = fc
        s['cell_at_event'] = a[s['event_k']]
    s = strips['I-3']
    row('A-7', 'input during break A (I-3): the start plays on the input frame, plain move_in (a)', [s['event_k'], s['first_changed'], s['cell_at_event'][:2]],
        'first changed frame == input frame; cell move_in', s['first_changed'] == s['event_k'] and s['cell_at_event'][0] == 'move_in')
    s = strips['I-2']
    row('B-6 (lane)', 'input in the B hold (I-2): move_in_from_b from the input frame', [s['event_k'], s['first_changed'], s['cell_at_event'][:2]],
        'first changed == input; cell move_in_from_b', s['first_changed'] == s['event_k'] and s['cell_at_event'][0] == 'move_in_from_b')
    s = strips['I-22']
    row('I-22', 'hit during break B: the hit (front f0) on the hit frame', [s['event_k'], s['first_changed'], list(s['cell_at_event'])],
        'first changed == hit frame; hit/front[0]', s['first_changed'] == s['event_k'] and s['cell_at_event'][:2] == ('hit', 'front') and s['cell_at_event'][3] == 0)
    s = strips['I-17']
    a = rows_of(s['th'], V)
    h1 = a[s['hit_k']]
    post = [a[k] for k in range(len(a)) if s['th'][k]['sn']['hit_dt'] is not None and SIM.CLIP_MS <= s['th'][k]['sn']['hit_dt']][:1]
    row('H-1', 'standing hit with the thief facing L (I-17): the hit-frame cell is hit FRONT f0', list(h1), 'hit/front[0]', h1[:2] == ('hit', 'front') and h1[3] == 0)
    pr2 = lanes['PR-2']
    a2 = rows_of(pr2['th'], V)
    kend = next(k for k in range(len(a2)) if pr2['th'][k]['sn']['hit_dt'] is not None and pr2['th'][k]['sn']['hit_dt'] >= SIM.CLIP_MS) if any(
        f['sn']['hit_dt'] is not None and f['sn']['hit_dt'] >= SIM.CLIP_MS for f in pr2['th']) else None
    row('H-1b', 'post-hit: idle FRONT f0 on the first frame after the 1250 ms window (clock reset, facing D)',
        list(a2[kend]) if kend is not None else 'lane ends inside the window', 'idle/front[0]',
        kend is None or (a2[kend][:2] == ('idle', 'front') and a2[kend][3] == 0), 'HARD' if kend is not None else 'DIAG')
    for tag in ('I-17', 'I-18', 'I-19'):
        s = strips[tag]
    row('H-9 / X14', 'switches during a hit change the cell on the input frame (I-17 input, I-18 release, I-19 turn)',
        {t: [strips[t]['event_k'], strips[t]['first_changed'], list(strips[t]['cell_at_event'])] for t in ('I-17', 'I-18', 'I-19')},
        'first changed frame == event frame', all(strips[t]['first_changed'] == strips[t]['event_k'] for t in ('I-17', 'I-18', 'I-19'))
        and strips['I-17']['cell_at_event'][0] == 'move_hit' and strips['I-17']['cell_at_event'][3] == 0
        and strips['I-18']['cell_at_event'][0].startswith('move_out_w') and strips['I-19']['cell_at_event'][0] == 'move_hit'
        and strips['I-19']['cell_at_event'][3] == 0)
    # H-19 (v5.1 D3): I-18 side / front / back under rule (a)
    h19 = {}
    for tag in ('I-18', 'I-18 front', 'I-18 back'):
        s = strips[tag]
        a = rows_of(s['th'], V)
        k = s['event_k']
        wf_before = s['th'][k - 1]['sn']['wf']
        bucket = ['w1', 'w2', 'w3', 'w4'][int(round(wf_before / 4.0)) % 4]
        win = [kk for kk in range(k, len(a)) if s['th'][kk]['sn']['hit_dt'] is not None and s['th'][kk]['sn']['hit_dt'] < SIM.CLIP_MS]
        hit_after = [kk for kk in win if a[kk][0] in ('hit', 'move_hit')]
        view_changes = [kk for kk in range(k, len(a)) if (a[kk][1], a[kk][2]) != (a[k - 1][1], a[k - 1][2])]
        h19[tag] = {'release_k': k, 'first_changed': s['first_changed'], 'cell_before': list(a[k - 1]), 'cell_at_release': list(a[k]),
                    'expected': [f'move_out_{bucket}', a[k - 1][1], a[k - 1][2], 0], 'hit_cells_after_in_window': len(hit_after),
                    'view_changes_after': len(view_changes), 'window_frames_after': len(win)}
        h19[tag]['PASS'] = (s['first_changed'] == k and list(a[k]) == h19[tag]['expected'] and not hit_after and not view_changes
                            and a[k - 1][0] == 'move_hit')
    src_ = inspect.getsource(SIM.pick_thief_v5) + inspect.getsource(SIM.run_thief)
    bad19 = re.findall(r'\b(stake|wager|win|payout|tik_size|streak|balance|ghost_id|ghostIndex|amount|bet)\b', src_, flags=re.I)
    row('H-19', 'I-18 under v5.1 D3 rule (a), side / front / back: the first changed cell is on the release frame and is move_out_wN of the travel view '
                '(T6 (c) bucket of the move_hit wf), 0 hit cells after it in the window, 0 view changes, X13 grep 0', {'strips': h19, 'grep_hits': bad19},
        'exact', all(v['PASS'] for v in h19.values()) and not bad19)
    # H-7 / H-8 on PR-3 lanes
    h7, h8 = {}, 0
    for tag in ('PR-3a', 'PR-3b'):
        ln = lanes[tag]
        th = ln['th']
        a = rows_of(th, V)
        mh = [f['k'] for f, x in zip(th, a) if x[0] == 'move_hit']
        exp = next((f['k'] for f in th if f['sn']['hit_dt'] is not None and f['sn']['hit_dt'] >= SIM.HIT_EXIT_MS and f['sn']['wf'] in (0, 8)), None)
        late = [k for k in mh if th[k]['sn']['hit_dt'] >= SIM.CLIP_MS]
        h7[tag] = {'first_move_hit': mh[0] if mh else None, 'last_move_hit': mh[-1] if mh else None, 'exit_expected': exp,
                   'cell_after_exit': list(a[exp]) if exp is not None else None, 'move_hit_cells_at_or_after_1250ms': late}
        h8 += sum(1 for f, x in zip(th, a) if x[0] in ('turn', 'move_in', 'move_in_from_b') and f['sn']['hit_dt'] is not None and 0 <= f['sn']['hit_dt'] < SIM.CLIP_MS and f['sn']['walkhit'])
    row('H-7', 'walking exit on the first frame with t - hitAt >= 972 ms and wf in {0, 8}; no move_hit at t >= 1250 ms', h7,
        'exit == expected, 0 late cells', all(v['last_move_hit'] is not None and v['exit_expected'] == v['last_move_hit'] + 1 and not v['move_hit_cells_at_or_after_1250ms']
                                             and v['cell_after_exit'][0] == 'move' for v in h7.values()))
    h8r = 0
    for tag in ('I-18', 'I-18 front', 'I-18 back'):                       # amended: the release stop is drawn on the frame the carrier ends
        s = strips[tag]
        a = rows_of(s['th'], V)
        h8r += sum(1 for f, x in zip(s['th'], a) if f['sn']['walkhit'] and x[0] != 'move_hit')
    row('H-8', 'no LA / start / stop / turn overlay while a hit carrier shows (PR-3 lanes); amended v5.1: the release stop is drawn on the frame '
               'the carrier ends, never while it shows (I-18 side / front / back)', {'PR-3': h8, 'I-18': h8r}, '0 cells', h8 == 0 and h8r == 0)
    # P-5 (PR-2 V5 + PR-4b), P-8 (I-20), P-6
    sup = {}
    for tag in ('PR-2', 'PR-4b'):
        cy = lanes[tag]['cy']
        act = [f['k'] for f in cy if f['sn']['spook_dt'] is not None and 0 <= f['sn']['spook_dt'] < SIM.SPOOK_REC_MS and f['sn']['thief_hit_on']]
        drawn = [f['k'] for f in cy if pv(f['sn'])[0] == 'spook' and f['sn']['thief_hit_on']]
        sup[tag] = {'spook_frames_inside_the_hit_window': len(act), 'spook_cells_drawn_there': len(drawn)}
    row('P-5', 'no spook cell drawn during the thief hit window (script on PR-2 V5 and PR-4b)', sup, '0 cells drawn',
        all(v['spook_cells_drawn_there'] == 0 for v in sup.values()) and sup['PR-4b']['spook_frames_inside_the_hit_window'] > 0)
    s = strips['I-20']
    ac = rows_of(s['cy'], pv)
    kt = s['event_k']
    ok = ac[kt][0] == 'spook' and ac[kt - 1][0] == 'spook' and ac[kt][1] != ac[kt - 1][1] and 0 <= ac[kt][3] - ac[kt - 1][3] <= 1
    s['first_changed'] = first_change(ac, rows_of(s['cfcy'], pv), 1)
    row('P-8', 'junction during a spook (I-20): the view swaps at the same n, no turn clip', [list(ac[kt - 1]), list(ac[kt]), s['first_changed']],
        'spook before and after, skin changes, n continuous', ok and s['first_changed'] == kt)
    s = strips['I-21']
    ac = rows_of(s['cy'], pv)
    s['first_changed'] = first_change(ac, rows_of(s['cfcy'], pv), 1)
    row('I-21', 'the chase starts during a spook: sprint (the float) outranks the spook on its first frame', [s['event_k'], s['first_changed'], list(ac[s['event_k']])],
        'first changed == chase frame; cell move', s['first_changed'] == s['event_k'] and ac[s['event_k']][0] == 'move')
    sp_side = [x for x in rows_of(lanes['PR-4a side']['cy'], pv) if x[0] == 'spook']
    sp_j = [x for x in rows_of(strips['I-20']['cy'], pv) if x[0] == 'spook' and x[1] == 'side']
    row('P-6', 'the same cells for every spook in a view: PR-4a side vs the I-20 side part (cell indices by frame)',
        [len(sp_side), len(sp_j), sp_j == sp_side[:len(sp_j)]], 'identical prefix', sp_j == sp_side[:len(sp_j)])
    # C-1 / C-3
    ln = lanes['PR-5']
    a = rows_of(ln['th'], V)
    fc = next(k for k, x in enumerate(a) if x[0] == 'caught')
    tail = [x[3] for x in a[ln['lunge'] + 28:]]                               # f11 starts 458 ms (27.5 frames) after the lunge
    row('C-1', 'no caught cell before the first frame of the lunge stage', [ln['lunge'], fc], 'first caught frame == lunge start', fc == ln['lunge'])
    row('C-3', 'the last caught cell is held (to the round reset): every frame from 458 ms after the lunge start shows f11', sorted(set(tail)), 'only cell 11', set(tail) == {11})
    # X13: selector grep + same cells per trigger
    src = inspect.getsource(SIM.pick_thief_v5) + inspect.getsource(SIM.pick_cyan_v5) + inspect.getsource(SIM.run_thief) + inspect.getsource(SIM.run_cyan)
    bad = re.findall(r'\b(stake|wager|win|payout|tik_size|streak|balance|ghost_id|ghostIndex|amount|bet)\b', src, flags=re.I)
    hit_std = [x for x in rows_of(lanes['PR-2']['th'], V) if x[0] == 'hit']
    hit_i17 = [x for x in rows_of(strips['I-17']['th'], V)[6:30]]
    row('X13', 'RG-C5: the selectors read no stake / win / tik size / streak / balance / ghost id (grep), and every standing hit plays the same '
               'cells (PR-2 vs I-17, the frames before the input)', {'grep_hits': bad, 'same_cells': hit_i17 == hit_std[:24]}, '0 hits; identical',
        not bad and hit_i17 == hit_std[:24])
    return G


def measure_exposure(res, lane, spec_pts, frames, fig_a, fig_b, Z=1):
    """TARGET readings H-4 / C-4: at 1x, the thief pixels (alpha >= 0.5) outside the other figure's alpha >= 0.5 mask; the max distance
    (px, 1x) of an exposed thief pixel from that mask, split left / right of the thief root. Rendered from the SAME figs as the lane."""
    from scipy import ndimage as ndi
    spec = P.spec_for(res, spec_pts)
    out = []
    for k, figs in frames:
        th = [f for f in figs if f['fig'] == fig_a]
        ot = [f for f in figs if f['fig'] == fig_b]
        if not th or not ot:
            continue
        z = np.zeros_like(res.C.board(spec, Z))
        a = z.copy(); P.draw_fig(res, a, spec, Z, dict(th[0]))
        b = z.copy(); P.draw_fig(res, b, spec, Z, dict(ot[0]))
        ma, mb = a[..., 3] >= 0.5, b[..., 3] >= 0.5
        exp = ma & ~mb
        dist = ndi.distance_transform_edt(~mb)
        X = (th[0]['pos'][0] - spec['x0']) * spec['vs'] * Z
        xs = np.arange(ma.shape[1])[None, :].repeat(ma.shape[0], 0)
        lft = float(dist[exp & (xs < X)].max()) if (exp & (xs < X)).any() else 0.0
        rgt = float(dist[exp & (xs >= X)].max()) if (exp & (xs >= X)).any() else 0.0
        out.append([k, round(lft, 2), round(rgt, 2), int(exp.sum())])
    return out
