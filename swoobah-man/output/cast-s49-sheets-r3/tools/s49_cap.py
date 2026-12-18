# -*- coding: utf-8 -*-
"""S49 r3 - the cyan caps the spec itself names (R3-7, R3-10), solved on renders:
 1. FACE_CAP (spec P-7 declared fallback, the face part): the spook pop face (3.0 / 3.4 overshoot / 3.2 hold) scaled down until the eye is
    off the dome by 0 (per-slot coverage alpha >= 128, the proof renderer's bits, 12 px per game px) on every spook F / S cell. The fallback's
    "+0.5 hover" is NOT added: it would break the cell-top rule below (C-14 wins).
 2. HOVER_CAP (spec C-14: "hover capped so the top stays <= 55.4 px; no cell growth"): subtracted from the spook N1 / N1h hover and the strike
    K1 / K2 hover; the smallest cap (0.1 steps) such that every strike / spook cell of every view keeps its alpha >= 128 top <= 55.4 game px
    and no alpha on the r2 cell's outer row (sheet resolution, the bake's own box-down).
Candidates are poses in a scratch copy of the r2 cyan export. -> build/cap.json"""
import json
from pathlib import Path
import numpy as np
import s49_lib as L
import s49_label as LB
import s49_actions as X
import write_rigs as W

LIMIT = 55.4
FACES = [3.4, 3.2, 3.0, 2.8, 2.6, 2.5, 2.4, 2.2, 2.0, 1.8]
CAPS = [round(0.1 * i, 2) for i in range(0, 31)]


def cells(clip):
    fr = range(15) if clip == 'strike' else range(29)
    return [(v, n) for v in 'FSB' for n in fr if not (clip == 'strike' and v != 'F' and n < 5)]


def gen(doc, si, clip, v, n):
    pid, _ = X.cyan_pose(v, *(X.spook(n, v) if clip == 'spook' else X.strike(n, v)))
    doc['animations']['p_' + pid] = W.anim_entry(LB.S.STORE.poses['cyan'][pid], 'cyan', si, idle=LB.A.IDLE)
    return pid


def solve(tmp):
    tmp = Path(tmp)
    r2 = L.jr(L.R2 / 'sheets.json')['figures']['cyan']
    cv = L.CANVAS['cyan']
    y0 = cv['ry'] - r2['root'][1]
    base = (L.SRC_EXPORT / 'cyan' / 'cyan-proof.json').read_text(encoding='utf-8')
    rep = {}
    # ---- 1. face (eye off the dome): front keeps the spec peak if it passes; the side searches (peak, face x) on a grid
    doc = json.loads(base); si = {s['name']: i for i, s in enumerate(doc['slots'])}
    grid = [('F', pk, 0.6) for pk in (3.4, 3.0, 2.6)] + [('S', pk, sx) for pk in (3.4, 3.0, 2.6, 2.2) for sx in (0.6, 0.4, 0.2, 0.0, -0.2, -0.4)]
    tab = {}
    for v, pk, sx in grid:
        X.FACE_CAP.update({v: pk, 'S_x': sx})
        for n in range(0, 21):
            tab[(v, pk, sx, n)] = gen(doc, si, 'spook', v, n)
        X.FACE_CAP.update({'F': 3.4, 'S': 3.4, 'S_x': 0.6})
    strike_eye = {(v, n): gen(doc, si, 'strike', v, n) for v in 'FS' for n in range(15) if not (v == 'S' and n < 5)}
    jp = tmp / 'face_doc.json'; jp.write_text(json.dumps(doc), encoding='utf-8')
    poses = sorted({p for p in list(tab.values()) + list(strike_eye.values())})
    job = {'name': 'face', 'rig': 'cyan', 'json': str(jp), 'images': str(L.SRC_EXPORT / 'cyan' / 'images'), 'unit': L.PROOF_UNIT['cyan'], 'SS': 12,
           'canvas': L.PROOF_CANVAS['cyan'], 'out': str(tmp / 'face'), 'mode': 'render', 'bits': True, 'bones': False,
           'poses': [{'pid': p, 'skin': LB.S.STORE.poses['cyan'][p]['skin']} for p in poses]}
    import subprocess
    st0 = None
    for c0 in range(0, len(poses), L.CHUNK):
        L.quiet_check('face cap')
        j = dict(job, poses=job['poses'][c0:c0 + L.CHUNK]); jj = tmp / f'job_face_{c0}.json'; L.jw(jj, j, None)
        r = subprocess.run(['node', str(L.RENDERER), str(jj)], capture_output=True, text=True)
        if r.returncode == 3:
            raise L.Paused('renderer stopped: QUIET-BOX')
        assert r.returncode == 0, r.stderr[-500:]
        s_ = L.jr(tmp / 'face' / 'stats.json')
        if st0 is None:
            st0 = s_
        else:
            st0['rec'].update(s_['rec'])
    L.jw(tmp / 'face' / 'stats.json', st0, None)
    import metrics as M
    B = M.Batch(tmp / 'face')
    off = lambda p: round(float((M.cyan_masks(B, p)[2] & ~M.cyan_masks(B, p)[0]).sum()) / 144, 3)
    res = {f'{v} peak {pk} x {sx}': max(off(tab[(v, pk, sx, n)]) for n in range(21)) for v, pk, sx in grid}
    okF = [pk for v, pk, sx in grid if v == 'F' and res[f'F peak {pk} x {sx}'] == 0]
    okS = sorted([(pk, sx) for v, pk, sx in grid if v == 'S' and res[f'S peak {pk} x {sx}'] == 0], key=lambda q: ((3.4 - q[0]) / 3.4 + abs(0.6 - q[1]), -q[0]))   # the smallest change: relative peak drop + |face x shift|
    assert okF and okS, f'no face key in the grid keeps the spook eye on the dome: {res}'
    X.FACE_CAP.update({'F': okF[0], 'S': okS[0][0], 'S_x': okS[0][1]})
    rep['face'] = {'rule': 'eye off the dome == 0 (alpha >= 128 coverage bits, 12 px per game px), every spook F / S cell f0-f20; the highest pop '
                           'peak first, then the side face x closest to the spec 0.6', 'eye_off_dome_max_px2': res,
                   'chosen': dict(X.FACE_CAP), 'strike_eye_off_dome_px2_max': max(off(p) for p in strike_eye.values())}
    # ---- 2. hover caps (cell top)
    doc = json.loads(base); si = {s['name']: i for i, s in enumerate(doc['slots'])}
    tab = {}
    for clip in ('spook', 'strike'):
        for c in CAPS:
            X.HOVER_CAP[clip] = c
            for v, n in cells(clip):
                tab[(clip, c, v, n)] = gen(doc, si, clip, v, n)
            X.HOVER_CAP[clip] = 0.0
    jp = tmp / 'cap_doc.json'; jp.write_text(json.dumps(doc), encoding='utf-8')
    uniq = sorted(set(tab.values()))
    L.render(tmp, 'cap', 'cyan', [{'pid': p, 'skin': LB.S.STORE.poses['cyan'][p]['skin']} for p in uniq], L.SS,
             L.SS * L.SCALE * L.BOARD_PER_RIG['cyan'], cv, json_path=jp, images=L.SRC_EXPORT / 'cyan' / 'images')
    top = {}
    for p in uniq:
        a = L.to_straight_u8(L.box(L.load_premul(tmp / 'cap' / f'{p}.png'), L.SS))[..., 3]
        r128 = np.where((a >= 128).any(axis=1))[0].min(); r0 = np.where((a > 0).any(axis=1))[0].min()
        top[p] = (round(float((cv['ry'] - r128) / L.SHEET_PER_GAME), 3), int(r0))
    chosen, hv = {}, {}
    for clip in ('spook', 'strike'):
        res = {}
        for c in CAPS:
            t = [top[tab[(clip, c, v, n)]] for v, n in cells(clip)]
            res[c] = {'max_top_a128_gpx': max(x[0] for x in t), 'first_alpha_row_min': min(x[1] for x in t),
                      'ok': bool(max(x[0] for x in t) <= LIMIT and min(x[1] for x in t) > y0)}
        okc = [c for c in CAPS if res[c]['ok']]
        assert okc, f'no hover cap keeps {clip} inside the cell'
        chosen[clip] = okc[0]
        hv[clip] = {'before': res[0.0], 'after': res[okc[0]]}
    X.HOVER_CAP.update(chosen)
    rep['hover'] = {'rule': 'spec C-14 / S-5 / P-7 + X5: every strike / spook cell (every view) top (alpha >= 128) <= %.1f game px and no alpha on '
                            'the r2 cell border row' % LIMIT, 'chosen_cap_param_units': chosen, 'readings': hv,
                    'keys': {'spook N1 hover': round(3.0 - chosen['spook'], 2), 'spook N1h hover': round(3.3 - chosen['spook'], 2),
                             'strike K1 hover': round(5.0 - chosen['strike'], 2), 'strike K2 hover': round(3.5 - chosen['strike'], 2)}}
    rep['chosen_cap_param_units'] = chosen
    rep['chosen_face_cap'] = dict(X.FACE_CAP)
    L.jw(L.OUT / 'build' / 'cap.json', rep)
    print('FACE_CAP', X.FACE_CAP, 'HOVER_CAP', chosen)
    return rep
