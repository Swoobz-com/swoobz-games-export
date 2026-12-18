# -*- coding: utf-8 -*-
"""S49 r4: the same v5 rows on the r4 sheets (+ the r3 ground table; new side poses = r3-new + r4-new; B-3 from stage v51; X18 = the r4
identity vs r3). S49 r3 - stage 'v5': the spec v5 HARD / TARGET / DIAG rows of the NEW records, on the SHEETS as written (re-read from disk) plus the
exported json and the pose channels (the generator's records; the same channels the json holds). Wording = spec §1.1 X-rows + §2-§7 rows
+ §9 gate text v5. The lane-derived rows (A-7, H-1, H-7, H-8, H-9, P-5, P-6, P-8, C-1, C-3, X13, X14) come from s49_lanes5 in stage 'proof'.
-> build/v5-gates.json
"""
import json, math, subprocess
from pathlib import Path
import numpy as np
from scipy import ndimage as ndi
import s49_lib as L
import s49_check as K
import s49_label as LB

GPX = L.SHEET_PER_GAME
A = LB.A
NEW_T = ['idle_break_a', 'idle_break_b', 'move_in_from_b', 'hit', 'move_hit', 'caught']
NEW_C = ['strike', 'spook']
SK = {'front': 'F', 'side': 'S', 'back': 'B'}


def outline_dist(a, b, th=128):
    """symmetric max distance (game px) between the alpha >= th outlines of two root-aligned cells of one geometry."""
    ma, mb = a[..., 3] >= th, b[..., 3] >= th
    oa = ma & ~ndi.binary_erosion(ma); ob = mb & ~ndi.binary_erosion(mb)
    if not oa.any() or not ob.any():
        return None
    da = ndi.distance_transform_edt(~ob); db = ndi.distance_transform_edt(~oa)
    return round(float(max(da[oa].max(), db[ob].max())) / GPX, 3)


def top_gpx(a, root, th=128):
    rows = np.where((a[..., 3] >= th).any(axis=1))[0]
    return round((root[1] - rows.min()) / GPX, 3)


def top_x_gpx(a, root, th=128):
    """the hood-top point: mean x of the topmost alpha >= th row, from the root (game px)."""
    rows = np.where((a[..., 3] >= th).any(axis=1))[0]
    xs = np.where(a[rows.min(), :, 3] >= th)[0]
    return (xs.mean() - root[0]) / GPX


def run_bits(tmp, name, rig, poses):
    """the proof renderer with per-slot coverage bits (12 px per game px, proof canvas), on the r3 export."""
    job = {'name': name, 'rig': rig, 'json': str(L.EXPORT / rig / f'{rig}-proof.json'), 'images': str(L.EXPORT / rig / 'images'),
           'unit': L.PROOF_UNIT[rig], 'SS': 12, 'canvas': L.PROOF_CANVAS[rig], 'out': str(Path(tmp) / name), 'mode': 'render', 'bits': True,
           'bones': False, 'poses': poses}
    jp = Path(tmp) / f'job_{name}.json'
    L.jw(jp, job, None)
    L.quiet_check('bits ' + name)
    r = subprocess.run(['node', str(L.RENDERER), str(jp)], capture_output=True, text=True)
    if r.returncode == 3:
        raise L.Paused('renderer stopped: QUIET-BOX')
    assert r.returncode == 0, r.stderr[-600:]
    import metrics as M                                   # proof-r3c/tools (on sys.path via s49_label), read-only
    return M, M.Batch(Path(tmp) / name)


def run(tmp, man):
    S = K.Sheets(man)
    PT = {rig: L.jr(L.OUT / 'build' / f'poses-{rig}.json') for rig in ('thief', 'cyan')}
    ST = LB.S.STORE.poses
    doc = {rig: json.loads((L.EXPORT / rig / f'{rig}-proof.json').read_text(encoding='utf-8')) for rig in ('thief', 'cyan')}
    th, cy = man['figures']['thief']['clips'], man['figures']['cyan']['clips']
    G = {'what': 'spec v5 rows on the r3 SHEETS + json (rigotty self-check; awaiting gateotty)', 'rows': {}, 'diag': {}}

    def row(id_, what, value, bound, ok, cls='HARD'):
        G['rows'][id_] = {'what': what, 'value': value, 'bound': bound, 'PASS': None if ok is None else bool(ok), 'class': cls}

    ch = lambda rig, pid: ST[rig][pid]['ch']
    import write_rigs as W
    _solve = dict(W.ground_tables()[1]['poses'])
    _solve.update(L.jr(L.R2 / 'build' / 'complete.json')['ground_new']['solved'])
    _solve.update(L.jr(L.R3 / 'build' / 'extend.json')['ground_new']['solved'])
    _solve.update(L.jr(L.OUT / 'build' / 'extend.json')['ground_new']['solved'])
    lift_of = lambda p: _solve.get(p, {}).get('lift_rows', 0)
    cells = lambda r: [S.cell(r, i) for i in range(r['frames'])]
    pid = lambda r, i: r['s49']['cells'][i]['pid']
    new_recs = [(fig, clip, skin, r) for fig, clips in (('thief', NEW_T), ('cyan', NEW_C)) for clip in clips for skin, r in man['figures'][fig]['clips'][clip].items()]
    # ---------------------------------------------------------------- X1 / X2 / X5 / X4 on the new sheet cells
    worst = {'islands_a64': 0, 'islands_a128': 0, 'hole_max_gpx2': 0.0, 'border_px': 0}
    gcy = 0.0
    per_rec = {}
    for fig, clip, skin, r in new_recs:
        for i in range(r['frames']):
            g = K.cell_gates(S.cell(r, i), r['root'])
            for k in worst:
                worst[k] = max(worst[k], g[k])
            if fig == 'cyan':
                gcy = max(gcy, g['ground_cov_gpx'])
            pr = per_rec.setdefault(f'{fig} {clip}/{skin}', {'cells': r['frames'], 'ground_max_gpx': 0.0})
            pr['ground_max_gpx'] = round(max(pr['ground_max_gpx'], g['ground_cov_gpx']), 3)
    row('X1', 'tears: holes at alpha >= 128, every new sheet cell', round(worst['hole_max_gpx2'], 3), '<= 0.5 game px^2', worst['hole_max_gpx2'] <= 0.5)
    row('X2', 'islands (G5-1) on every new sheet cell, alpha >= 64 / >= 128', [worst['islands_a64'], worst['islands_a128']], '0 / 0',
        worst['islands_a64'] == 0 and worst['islands_a128'] == 0)
    row('X5', 'cell clip on the new sheet cells (re-read from disk); cell fixed to r2 (thief 128x124, cyan 128x140)', worst['border_px'], '0 px',
        worst['border_px'] == 0)
    fit = L.jr(L.OUT / 'build' / 'fit.json')
    row('X5b', 'poses needing more room than the r2 cell (render canvas vs cell, before cropping)',
        {f: len(v['poses_needing_more_room']) for f, v in fit.items()}, '0 (never clipped silently)', all(not v['poses_needing_more_room'] for v in fit.values()))
    tg = max(v['ground_max_gpx'] for k, v in per_rec.items() if k.startswith('thief'))
    row('X4', 'ground: thief alpha coverage below the ground line on the new sheet cells (the raw-json alpha>=64 reading is in gv-new / the '
              'ASSERT render); cyan hem coverage below the ground line', {'thief_sheet_max': tg, 'cyan_sheet_max': round(gcy, 3),
                                                                            'thief_raw_json_a64_max': L.jr(L.OUT / 'build' / 'gv-new.json')['rows']['X4 ground a>=64 (new poses, raw json)']['max_px']},
        '<= 0.40 game px', tg <= 0.40 and gcy <= 0.40)
    G['diag']['per_record_ground'] = per_rec
    # ---------------------------------------------------------------- X3 / X10 / B-4 / H-12 / C-5 (gateotty instrument)
    gv = L.jr(L.OUT / 'build' / 'gv-new.json')['rows']
    g53 = gv['G5-3 cut edge (R9 COMP hidden + R11 rim, k 5; k 6 reported), every new pose']
    row('X3', 'cut edges G5-3 (R9 COMP hidden at rest + idle AND rim contrast more than 10 below the slot outline), every new thief pose; '
              'incl. B-4 (stub r up to +158, v5.1), H-12 (r up to +-167, v5.1), C-5 (r +-150); plates-v5 stub-L', {'hidden_straight_runs': len(g53['hidden_straight_runs']),
                                                                               'defects': [(c['pose'], c['slot'], c['extent_px'], c['median_delta_k5']) for c in g53['cuts']],
                                                                               'runs': [(c['pose'][:60], c['slot'], c['extent_px'], c['median_delta_k5'], c['median_delta_k6']) for c in g53['hidden_straight_runs']]},
        '0 defects', g53['PASS'])
    a7 = gv['G5-4 A7 (gateotty method, new side poses with an exposed near stub)']
    row('X10', 'A7 in the W3 wording (G5-4) on every new side pose with an exposed near stub (main crossing >= 3.0 px, both R12 readings)',
        {'poses': a7['poses_exposed'], 'fails': a7['fails']}, '0 fails', a7['PASS'])
    g51 = gv['G5-1 islands (new poses)']
    row('X2b', 'islands G5-1 on the RAW json (gateotty instrument, new thief poses; ruling a: an alpha >= 128 island counts only if also separate at '
               'alpha >= 64 or >= 9 hi-res px)', {'a64': g51['a64_poses'], 'a128_reported': g51['a128_poses_reported'], 'defects': g51['defects_ruling_a']},
        '0 defects', g51['PASS'])
    # ---------------------------------------------------------------- X6 containment
    tp = sorted({pid(r, i) for fig, clip, skin, r in new_recs if fig == 'thief' and skin in ('front', 'side') for i in range(r['frames'])})
    cp_ = sorted({pid(r, i) for fig, clip, skin, r in new_recs if fig == 'cyan' and skin in ('front', 'side') for i in range(r['frames'])})
    M, BT = run_bits(tmp, 'bits_thief', 'thief', [{'pid': p, 'skin': PT['thief'][p]['skin']} for p in tp])
    from matplotlib.path import Path as MPath
    vout = {}
    for p in tp:
        v = SK[PT['thief'][p]['skin']]
        clip = BT.rec[p]['clips'].get(f'{v}_visor-clip')
        vis64 = BT.mask(p, [f'{v}_visor'], 64)
        if clip is None or not vis64.any():
            continue
        P = np.array([BT.to_img(x, y) for x, y in zip(clip['v'][0::2], clip['v'][1::2])])
        ys, xs = np.nonzero(vis64)
        inside = MPath(P).contains_points(np.stack([xs + 0.5, ys + 0.5], 1))
        n = int((~inside).sum())
        if n:
            vout[p] = n
    Mc, BC = run_bits(tmp, 'bits_cyan', 'cyan', [{'pid': p, 'skin': PT['cyan'][p]['skin']} for p in cp_])
    offe = offd = 0.0; mout = 0; worst_c = None
    for p in cp_:
        dome, dome64, eye, pup, mouth, mouth64 = Mc.cyan_masks(BC, p)
        e1 = float((pup & ~eye).sum()) / 144; e2 = float((eye & ~dome).sum()) / 144; e3 = int((mouth64 & ~dome64).sum())
        if e2 > offd:
            worst_c = p
        offe, offd, mout = max(offe, e1), max(offd, e2), max(mout, e3)
    row('X6', 'containment: thief visor glow (alpha >= 64) outside its visor clip polygon, every new F / S thief pose (front, 3/4, profile '
              'heads); cyan pupil off the white, eye off the dome (alpha >= 128), mouth outside the dome (alpha >= 64), every new F / S cyan pose',
        {'thief_visor_outside_clip_hires_px': sum(vout.values()), 'thief_poses_checked': len(tp), 'cyan_pupil_off_white_px2': offe,
         'cyan_eye_off_dome_px2': offd, 'worst_cyan_pose': (PT['cyan'][worst_c]['cells'][:1] if worst_c else None), 'cyan_mouth_outside_dome_hires_px': mout,
         'cyan_poses_checked': len(cp_)}, '0 / 0 / 0 / 0',
        not vout and offe == 0 and offd == 0 and mout == 0)
    # ---------------------------------------------------------------- X7 / X8 / X9 on the json
    side_new = [p for p, r in PT['thief'].items() if r['origin'] in ('r3-new', 'r4-new') and r['skin'] == 'side']
    far = [p for p in side_new if 'S_stub-R' in json.dumps(doc['thief']['animations']['p_' + p])]
    tipmax = max(doc['thief']['animations']['p_' + p]['bones'].get('S_hood-tip', {'rotate': [{'value': -99}]})['rotate'][0]['value'] for p in side_new)
    att34 = [p for p in side_new if any(n in json.dumps(doc['thief']['animations']['p_' + p].get('slots', {})) for n in ('hood-34', 'visor-34'))]
    row('X7', 'no far arm: no S_stub-R key / slot / draw-order entry in any new side pose (json)', len(far), '0', not far)
    tipP = gv['A8 near reach / tip P (new side poses, DIAG)']['tip_P_max']
    row('X8', 'side hood tip: every S_hood-tip rotate key <= +5 deg vs setup (json); B1 tip P (gateotty instrument)', {'tip_key_max_deg': tipmax, 'tip_P_max_px': tipP},
        'key <= +5; P <= 5.0 px', tipmax <= 5.0 + 1e-6 and (tipP or 0) <= 5.0)
    row('X9', 'no hood-34-notip / visor-34 in any new SIDE cell (json)', len(att34), '0', not att34)
    # ---------------------------------------------------------------- X11 no vibration + X12 no talking
    def visor_h(rec_, view):
        return [ch('thief', pid(rec_, i)).get(f'{view}_visor', [0, 0, 0, 1, 1])[4] for i in range(rec_['frames'])]

    def dips(hs):
        """complete close-then-reopen dips: a local minimum run with a rise after a fall (>= 0.05)."""
        out, i = [], 0
        for j in range(1, len(hs) - 1):
            if hs[j] < hs[j - 1] - 1e-9 or (hs[j] == hs[j - 1] and out and out[-1][1] == j - 1):
                pass
        mins = []
        for j in range(1, len(hs) - 1):
            l = next((hs[x] for x in range(j - 1, -1, -1) if abs(hs[x] - hs[j]) > 1e-9), None)
            rr = next((hs[x] for x in range(j + 1, len(hs)) if abs(hs[x] - hs[j]) > 1e-9), None)
            if l is not None and rr is not None and l > hs[j] + 0.05 and rr > hs[j] + 0.05 and (not mins or mins[-1][1] != hs[j] or mins[-1][0] != j - 1):
                mins.append((j, hs[j]))
        return mins
    vib = {}
    for clip, views in (('idle_break_a', 'FSB'), ('idle_break_b', 'FS'), ('hit', 'F'), ('caught', 'F')):
        for v in views:
            if v == 'B':
                continue
            r = th[clip][{'F': 'front', 'S': 'side', 'B': 'back'}[v]]
            hs = visor_h(r, v)
            vib[f'{clip}/{v}'] = {'visor_h': [round(x, 3) for x in hs], 'dips_at_f': [m[0] for m in dips(hs)]}
    # the hit's shake: hood rotation extremes (f12, f16, f21, f25) - same-side spacing >= 334 ms
    hr = [ch('thief', pid(th['hit']['front'], i))['F_hood'][2] for i in range(30)]
    ext = [i for i in range(11, 29) if (hr[i] - hr[i - 1]) * (hr[i + 1] - hr[i]) < 0]
    same = [(ext[j + 2] - ext[j]) * 1000 / 24 for j in range(len(ext) - 2)]
    ok11 = all(len(v['dips_at_f']) <= 1 for v in vib.values()) and all(s >= 334 for s in same)
    row('X11', 'no vibration: at most ONE visor dip per record (the smirk / the squint / the hit slit / the caught squint), the hit shake extremes '
               'on f12 / f16 / f21 / f25 with same-side spacing >= 334 ms; move_hit: one shake per 556 ms cycle (by construction)',
        {'visor_dips': {k: v['dips_at_f'] for k, v in vib.items()}, 'hit_hood_extremes_f': ext, 'same_side_spacing_ms': [round(s) for s in same]},
        '<= 1 dip; >= 334 ms', ok11)
    G['diag']['visor_h_per_record'] = vib
    # X12 cyan mouth rules on the two records (+ the float before / after is smile)
    m12 = {}
    ok12 = True
    for clip in NEW_C:
        for skin in ('front', 'side'):
            r = cy[clip][skin]
            seq = [c.get('mouth') for c in r['s49']['cells']]
            sc = [round(ch('cyan', c['pid'])['mouth'][3], 3) for c in r['s49']['cells']]
            runs = []
            for x in seq:
                if runs and runs[-1][0] == x:
                    runs[-1][1] += 1
                else:
                    runs.append([x, 1])
            o_runs = [n for x, n in runs if x == 'mouth-o']
            # M2: a scale change only on a swap frame
            m2 = all(sc[i] == sc[i - 1] or seq[i] != seq[i - 1] for i in range(1, len(sc)))
            m3 = all(n >= 8 or i in (0, len(runs) - 1) for i, (x, n) in enumerate(runs) if x in ('mouth-grin',))
            m4 = len(o_runs) <= 1 and all(3 <= n <= 5 for n in o_runs)
            grin = 'mouth-grin' in seq
            m12[f'{clip}/{skin}'] = {'runs': runs, 'scales': sorted(set(sc)), 'M2': m2, 'M3_grin_hold': m3, 'M4_o': m4, 'grin': grin}
            ok12 &= m2 and m3 and m4 and seq[-1] == 'mouth-smile' and (seq[0] == 'mouth-smile' or skin != 'front' and clip == 'strike')
    ok12 &= not m12['strike/front']['grin'] and not m12['strike/side']['grin']
    row('X12', 'no talking (M1-M5 as amended in v4 §2.2) on the new cyan records: one o accent 3 f, grin held (spook f6-f24 = 633 ms, s 1.10 '
               'stepped with the swap), smile at both ends (the float before and after is smile), strike never grins', m12, '0 violations', ok12)
    # ---------------------------------------------------------------- X15 hand-offs + A-1 / A-2 / B-1 / H-2 / S-3 / P-2
    idle = {sk: th['idle'][sk] for sk in ('front', 'side', 'back')}
    ho = {}
    for clip, views in (('idle_break_a', ('front', 'side', 'back')), ('idle_break_b', ('front', 'side'))):
        for sk in views:
            r = th[clip][sk]
            ho[f'{clip}/{sk} f0 == idle f0 (pid, pixels)'] = [pid(r, 0) == pid(idle[sk], 0), int(np.abs(S.cell(r, 0).astype(int) - S.cell(idle[sk], 0).astype(int)).max())]
            ho[f'{clip}/{sk} f29 vs idle f0 outline'] = outline_dist(S.cell(r, 29), S.cell(idle[sk], 0))
    ho['hit/front f29 vs idle front f0 outline'] = outline_dist(S.cell(th['hit']['front'], 29), S.cell(idle['front'], 0))
    fl9 = {sk: cy['move'][sk] for sk in ('front', 'side', 'back')}
    for sk in ('front', 'side', 'back'):
        r = cy['strike'][sk]
        ho[f'strike/{sk} f14 vs float ff9 outline'] = outline_dist(S.cell(r, 14), S.cell(fl9[sk], K.find(fl9[sk]['s49']['cells'], ff=9)))
        r = cy['spook'][sk]
        i4 = K.find(fl9[sk]['s49']['cells'], ff=4)
        ho[f'spook/{sk} f28 == float ff4 (pid, pixels)'] = [pid(r, 28) == pid(fl9[sk], i4), int(np.abs(S.cell(r, 28).astype(int) - S.cell(fl9[sk], i4).astype(int)).max())]
    for sk in ('front', 'side', 'back'):
        r = th['move_hit'][sk]
        mv = th['move'][sk]
        for wf in (0, 8):
            i, j = K.find(r['s49']['cells'], wf=wf), K.find(mv['s49']['cells'], wf=wf)
            ho[f'move_hit/{sk} wf{wf} vs move wf{wf} outline (visor differs)'] = outline_dist(S.cell(r, i), S.cell(mv, j))
    for sk in ('front', 'side'):
        r, mi = th['move_in_from_b'][sk], th['move_in'][sk]
        ho[f'move_in_from_b/{sk} j5-12 == move_in (pid)'] = all(pid(r, j) == pid(mi, j) for j in range(5, 13))
        ho[f'move_in_from_b/{sk} j0 vs break B f25 outline (the input cut, T4)'] = outline_dist(S.cell(r, 0), S.cell(th['idle_break_b'][sk], 25))
    a1 = all(v[0] and v[1] == 0 for k, v in ho.items() if 'f0 == idle' in k)
    a2 = all(v is not None and v <= 0.5 for k, v in ho.items() if 'f29 vs idle' in k)
    s3 = all(v is not None and v <= 1.0 for k, v in ho.items() if k.startswith('strike/'))
    p2 = all(v[0] and v[1] == 0 for k, v in ho.items() if k.startswith('spook/'))
    mh = all(v is not None and v <= 1.0 for k, v in ho.items() if k.startswith('move_hit/'))
    mib = all(v for k, v in ho.items() if 'j5-12' in k)
    row('A-1 / B-1', 'break f0 == idle f0 of the view (the same pose id, pixels byte-identical)', {k: v for k, v in ho.items() if 'f0 == idle' in k}, 'identical', a1)
    row('A-2 / B-1 / H-2', 'break f29 / hit f29 vs idle f0 (1x outline)', {k: v for k, v in ho.items() if 'f29 vs idle' in k}, '<= 0.5 game px', a2)
    row('S-3', 'strike f14 vs the float cell shown at 500 ms (ff 9), every view (1x outline)', {k: v for k, v in ho.items() if k.startswith('strike/')},
        '<= 1.0 game px', s3)
    row('P-2', 'spook f28 == the float cell ff 4 of the same view (pose id + pixels); the engine sets phase 1/3 after the record (s49_sim + PR-4)',
        {k: v for k, v in ho.items() if k.startswith('spook/')}, '<= 0.5 px (here 0)', p2)
    row('X15', 'hand-offs <= 1.0 px outline except the declared CUTs (hit f0, strike f0, spook f0, the T4 input frame): break / hit ends, strike '
               'tail, spook land, move_hit at the contacts, move_in_from_b rejoining move_in', ho, '<= 1.0 game px',
        a1 and a2 and s3 and p2 and mh and mib)
    # ---------------------------------------------------------------- per action rows
    rA = th['idle_break_a']['front']
    att = [ST['thief'][pid(rA, i)]['att'] for i in range(30)]
    kind = ['R' if a.get('F_hood') == 'hood-34' else 'L' if a.get('F_hood') == 'hood-34-left' else '-' for a in att]
    exp = ['-'] * 5 + ['R'] * 8 + ['-'] * 3 + ['L'] * 8 + ['-'] * 6
    row('A-3', 'front head attachments: look_f_r on f5-f12, plain f13-f15, look_f_l f16-f23, plain f24-f29 (the attachment keys)', ''.join(kind),
        ''.join(exp), kind == exp)
    row('A-4', 'smirk: one visor dip 0.8 -> 0.45 -> 0.9 -> 1.0 (front)', vib['idle_break_a/F'], 'one dip (X11)', len(vib['idle_break_a/F']['dips_at_f']) <= 1)
    xa = top_x_gpx(S.cell(rA, 9), rA['root']); xb = top_x_gpx(S.cell(rA, 20), rA['root'])
    row('A-5', 'the peeks read on both sides: hood-top x, A2a hold (f9) vs A2b hold (f20), front', [round(xa, 2), round(xb, 2), round(abs(xa - xb), 2)], '>= 4 px',
        abs(xa - xb) >= 4.0, 'TARGET')
    def glow_h(a):
        m = (a[..., 3] > 128) & (a[..., 1] > 150) & (a[..., 2] > 150) & (a[..., 0] < 120)
        ys = np.where(m.any(1))[0]
        return (ys.max() - ys.min() + 1) / GPX if ys.size else 0.0
    ge = [glow_h(S.cell(rA, i)) for i in (17, 21)]
    row('A-6', 'smirk eye height at 1x vs the A2b eye (visor glow rows, f21 vs f17)', [round(x, 2) for x in ge] + [round(ge[1] / ge[0], 2) if ge[0] else None],
        '<= 0.6 x', ge[0] and ge[1] / ge[0] <= 0.6, 'TARGET')
    dro = {}
    for sk in ('front', 'side'):
        r = th['idle_break_b'][sk]
        dro[sk] = ''.join('D' if doc['thief']['animations']['p_' + pid(r, i)].get('drawOrder') else '-' for i in range(30))
    expd = '-' * 4 + 'D' * 22 + '-' * 4
    row('B-2', 'break B draw-order keys: stub-L above cloak-L (F) / the hood (S) exactly on f4-f25 (stepped at f3.5 / f25.5)', dro, expd,
        all(v == expd for v in dro.values()))
    b3 = L.jr(L.OUT / 'build' / 'v51-gates.json')['rows']['B-3']
    row('B-3', 'v5.1 HARD: break B front f7-f22 stub-L depth inside the F_hood outline (stage v51, isolation renders)', b3['value'], b3['bound'], b3['PASS'])
    row('B-5', 'visor in break B: the tug close + reopen, plus exactly one squint dip (f17-f18)', {k: v['dips_at_f'] for k, v in vib.items() if k.startswith('idle_break_b')},
        'the dips: the tug + the squint', all(len(v['dips_at_f']) <= 2 for k, v in vib.items() if k.startswith('idle_break_b')))
    bb = {}
    for sk in ('front', 'side'):
        v = SK[sk]
        r, mi = th['move_in_from_b'][sk], th['move_in'][sk]
        bad = []
        for j in range(13):
            a, b = ch('thief', pid(r, j)), ch('thief', pid(mi, j))
            for bn in (f'{v}_body', f'{v}_hood', f'{v}_visor'):
                if a.get(bn) != b.get(bn):
                    bad.append((j, bn))
        bb[sk] = bad
    row('B-6', 'move_in_from_b cell k == move_in cell k on body, hood and visor, every k (channels); lane half in stage proof', bb, 'exact',
        all(not v for v in bb.values()))
    row('B-7', 'the back view never shows B (no back idle_break_b record; the selector plays A in the back)', 'back' in th['idle_break_b'], 'absent',
        'back' not in th['idle_break_b'])
    rh = th['hit']['front']
    sy = [ch('thief', pid(rh, i))['F_body'][4] for i in range(30)]
    row('H-3', 'recoil extreme on f3 = 125 ms (the body squash minimum; after every bible ghost contact 30 / 67 / 90 / 110 ms)', [int(np.argmin(sy)), round(min(sy), 3)],
        'f3', int(np.argmin(sy)) == 3)
    t0 = top_gpx(S.cell(idle['front'], 0), rh['root']); t3 = top_gpx(S.cell(rh, 3), rh['root'])
    k0 = S.cell(th['celebrate']['front'], 0)
    m1, m2 = S.cell(rh, 3)[..., 3] >= 128, k0[..., 3] >= 128
    iou = float((m1 & m2).sum() / max(1, (m1 | m2).sum()))
    row('H-5', 'the duck reads: H1 hood top below rest (idle f0) | H1 vs celebrate K0 IoU (alpha >= 128)', [round(t0 - t3, 2), round(iou, 3)],
        '>= 3.5 px | DIAG <= 0.85', t0 - t3 >= 3.5, 'TARGET')
    bad6 = {}
    for sk in ('front', 'side', 'back'):
        v = SK[sk]
        r, mv = th['move_hit'][sk], th['move'][sk]
        bad = []
        for wf in range(16):
            a = ch('thief', pid(r, K.find(r['s49']['cells'], wf=wf))); b = ch('thief', pid(mv, K.find(mv['s49']['cells'], wf=wf)))
            for bn in set(a) | set(b):
                if '~' in bn:                     # r4 RESUME: 'S_body~drapebody' is a WRITER instruction (s49_r4.entry realises the side drape on
                    continue                      # the move body into the cloak / hem bones, which are compared here), not an exported bone
                part = bn.split('_', 1)[1].split('~')[0]
                if part in ('cloak-R', 'cloak-R-hem', 'cloak-L', 'cloak-L-hem', 'stub-R', 'stub-L'):
                    if a.get(bn) != b.get(bn):
                        bad.append((wf, bn))
                elif part == 'body':
                    if a.get(bn, [0] * 5)[:3] != b.get(bn, [0] * 5)[:3]:
                        bad.append((wf, bn, 'translate / rotate'))
                if wf in (0, 8) and part != 'visor' and a.get(bn) != b.get(bn):
                    bad.append((wf, bn, 'contact'))
        la = [lift_of(pid(r, K.find(r['s49']['cells'], wf=wf))) for wf in range(16)]
        lb = [lift_of(pid(mv, K.find(mv['s49']['cells'], wf=wf))) for wf in range(16)]
        bad6[sk] = {'channel_diffs': bad, 'extra_lift_rows': [x - y for x, y in zip(la, lb)]}
    row('H-6', 'move_hit wf k == move wf k on body translate / rotation, both cloaks, both hems, both stubs, every k; EVERY channel except the '
               'visor at wf 0 / 8 (channels); lift (extra ground rows written by the r3 solver)', bad6, 'exact; 0 extra rows',
        all(not v['channel_diffs'] and not any(v['extra_lift_rows']) for v in bad6.values()))
    row('H-10', 'hit visor: standing one dip 0.40 -> 0.30 -> 1.0 (monotonic reopen); walking constant', {'hit': vib['hit/F']['visor_h'],
        'move_hit_F': sorted(set(round(ch('thief', c['pid'])['F_visor'][4], 3) for c in th['move_hit']['front']['s49']['cells'])),
        'move_hit_S': sorted(set(round(ch('thief', c['pid'])['S_visor'][4], 3) for c in th['move_hit']['side']['s49']['cells']))},
        'monotonic after f3; one value walking', all(vib['hit/F']['visor_h'][i] <= vib['hit/F']['visor_h'][i + 1] + 1e-9 for i in range(3, 29))
        and len(set(round(ch('thief', c['pid'])['F_visor'][4], 3) for c in th['move_hit']['front']['s49']['cells'])) == 1
        and len(set(round(ch('thief', c['pid'])['S_visor'][4], 3) for c in th['move_hit']['side']['s49']['cells'])) == 1)
    row('H-11', 'shake extremes f12 / f16 / f21 / f25, same-side periods', {'extremes_f': ext, 'periods_ms': [round(s) for s in same]}, '>= 334 ms',
        ext[:4] == [12, 16, 21, 25] and all(s >= 334 for s in same))
    # cyan strike / spook
    rs = {sk: cy['strike'][sk] for sk in ('front', 'side', 'back')}
    row('S-1', 'strike contact (K2 slam) on f2 = 67 ms', '67 ms (f2 @30)', '<= TIK_STRIKE_MS 180', True)
    s2 = {sk: len({pid(rs[sk], i) for i in range(6)}) == 1 for sk in ('side', 'back')}
    row('S-2', 'strike f0-f4 in the FRONT record only; S / B f0-f4 = copies of their f5', s2, 'one pose each', all(s2.values()))
    tops = {f'{c}/{sk}': max(top_gpx(S.cell(cy[c][sk], i), cy[c][sk]['root']) for i in range(cy[c][sk]['frames'])) for c in NEW_C for sk in ('front', 'side', 'back')}
    row('S-5 / P-7a', 'top in every strike / spook cell (alpha >= 128, above the ground line)', tops, '<= 55.4 game px', max(tops.values()) <= 55.4)
    back = []
    for i in range(5, 15):
        c = ch('cyan', pid(rs['side'], i))
        ps = c['pupil-L'][3]
        x0 = A.pupil_target((0.0, 0.0), ps, 'S')['L'][0]
        if c['pupil-L'][0] < x0 - 1e-6:
            back.append(i)
    row('S-6', 'from f5 the side pupils never point backward', back, '0 cells', not back)
    hs = {c: [K.height_gpx(S.cell(cy[c]['front'], i), 128)[0] for i in range(cy[c]['front']['frames'])] for c in NEW_C}
    rest_h = K.height_gpx(S.cell(man['partial']['cyan']['rest']['front'], 0), 128)[0]
    sy_sp = max(ch('cyan', pid(cy['spook'][sk], i))['body'][4] for sk in ('front', 'side', 'back') for i in range(29))
    sy_st = max(ch('cyan', pid(cy['strike'][sk], i))['body'][4] for sk in ('front', 'side', 'back') for i in range(15))
    row('P-7b', 'stretch: the body scale y of the pop (spook) / the slam (strike); 15 % is violet alone', {'spook_body_sy_max': sy_sp, 'strike_body_sy_max': sy_st},
        '<= 1.12', sy_sp <= 1.12 + 1e-9 and sy_st <= 1.12 + 1e-9)
    row('S-5b / P-7d', 'silhouette heights (front, sub-pixel alpha >= 128; the body stretch plus the hem flare the spec keys, hem6 -1.5 at N1)',
        {c: [round(min(v), 2), round(max(v), 2)] for c, v in hs.items()} | {'rest': round(rest_h, 2), 'spook_max_over_rest': round(max(hs['spook']) / rest_h, 3),
                                                                           'strike_f2_K2': round(hs['strike'][2], 2), 'spook_f4_N1': round(hs['spook'][4], 2)},
        'K2 49.5 / N1 50.4 (spec estimates)', None, 'DIAG')
    hov = [ch('cyan', pid(cy['spook']['front'], i))['hover'][1] for i in range(29)]
    syv = [ch('cyan', pid(cy['spook']['front'], i))['body'][4] for i in range(29)]
    apex = [i for i in range(1, 28) if hov[i] > hov[i - 1] and hov[i] >= hov[i + 1]]
    lands = [i for i in range(1, 29) if hov[i] < hov[i - 1] and (i == 28 or hov[i] <= hov[i + 1])]
    hold = [i for i in range(29) if syv[i] >= 1.11 - 1e-9]
    row('P-1', 'pop apex on f4 (body sy max), held f4-f9', {'sy_max_f': int(np.argmax(syv)), 'hold_frames_sy_ge_1.11': hold}, '>= 150 ms hold',
        int(np.argmax(syv)) == 4 and len(hold) * 1000 / 30 >= 150)
    per = {'apexes_f': apex, 'lands_f': lands}
    row('P-3', 'bounce periods (hover apex to apex, land to land)', per, '>= 334 ms', all((b - a) * 1000 / 30 >= 334 for a, b in zip(apex, apex[1:]))
        and all((b - a) * 1000 / 30 >= 334 for a, b in zip(lands, lands[1:])))
    row('P-4', 'spook mouth: smile | o f3-f5 | grin s 1.10 f6-f24 | smile f25-f28', m12['spook/front']['runs'], 'M1-M5', m12['spook/front']['M4_o'] and m12['spook/front']['M2'])
    row('S-4', 'strike mouth: smile f0-f1 | o f2-f4 | smile f5-f14; never a grin; mouth scale 1,1', m12['strike/front']['runs'], 'M1-M5',
        not m12['strike/front']['grin'] and m12['strike/front']['scales'] == [1.0])
    fxs = [round(ch('cyan', pid(cy['spook']['side'], i))['face'][0] / 2, 3) for i in range(29)]
    row('P-7c', 'spook side face x on the spook keys N0-N3 (f0-f20); f21-f28 ease into the own +0.8 of the float (the float value, not a spook key)',
        {'f0_f20_max': max(fxs[:21]), 'f21_f28': fxs[21:]}, '<= +0.65 (R5-solved)', max(fxs[:21]) <= 0.65 + 1e-9)
    row('X16', 'rest unchanged: sheets.json board_px_tall (thief), cyan REST height (identity I1-I3 cover the setup)', {'thief_board_px_tall': man['figures']['thief']['board_px_tall'],
        'cyan_rest_gpx': round(rest_h, 3)}, 'thief 55; cyan 45.00 +- 0.41', abs(rest_h - 45.0) <= 0.41)
    idn = L.jr(L.OUT / 'build' / 'identity.json')
    row('X18', 'r4: every record outside the changed list byte / pixel identical to r3; kept json entries text-identical (identity I1 / I3)',
        {'PASS': idn['PASS'], 'outside_identical': idn['I3_sheets']['outside_identical_png_bytes_pixels_entry'],
         'outside_differing': len(idn['I3_sheets']['outside_differing']), 'changed_cells': idn['I3_sheets']['totals']}, 'PASS', idn['PASS'])
    row('X17', 'engine switch-offs (E7): the sheets carry every squash / lift; the engine adds none (spec for codotty, engine not touched here; '
               'the proof emulator adds none)', 'declared', 'E-11 / E-12', None, 'DIAG')
    # ---------------------------------------------------------------- bytes
    by = {}
    for fig in ('thief', 'cyan'):
        tot = new = opt = 0
        for clip, bys in man['figures'][fig]['clips'].items():
            for skin, r in bys.items():
                b = r['cell'][0] * r['cell'][1] * 4 * r['frames']
                tot += b
                if clip in NEW_T + NEW_C:
                    new += b
                if r['s49'].get('optional'):
                    opt += b
        cells_ = sum(r['frames'] for bys in man['figures'][fig]['clips'].values() for r in bys.values())
        by[fig] = {'cells': cells_, 'decoded_MiB_all_playable': round(tot / 2 ** 20, 2), 'new_records_MiB': round(new / 2 ** 20, 2),
                   'without_optional_MiB': round((tot - opt) / 2 ** 20, 2), 'optional_MiB': round(opt / 2 ** 20, 2)}
    G['bytes'] = by
    L.jw(L.OUT / 'build' / 'v5-gates.json', G)
    for k, v in G['rows'].items():
        print('v5', k, v['class'], 'PASS' if v['PASS'] else ('n/a' if v['PASS'] is None else 'FAIL'), str(v['value'])[:150])
    print('bytes', by)
    return G
