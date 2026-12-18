# -*- coding: utf-8 -*-
"""S49 r4 - stage 'v51': the spec v5.1 rows (KEY-POSES-THIEF-CYAN-v5.1-DELTA.md) on the r4 EXPORT json (raw renders) and the r4 SHEETS
(re-read from disk). Lane rows (H-19, amended H-8, H-4b) come from s49_lanes5 / s49_page in stage 'proof'.

 HARD  H-13 (hit f6-f10 stub depth inside the F_hood outline >= 1.0 game px, both sides; + >= 10 px^2 of mitt outside)
       H-14 (hit f0-f4 / f13-f29 keep the r3 channels: json compare; pixels vs the plates-v5 re-bake of the r3 keys)
       H-15 (hit f5-f12 root band x F_hood alpha >= 64 = 0 px) · B-3 (break B front f7-f22 depth >= 1.0) · B-9 (f4-f25 band = 0 px)
       H-6 (move_hit F / S / B = move on every json bone except visor / hood / tip / body scale) · H-10 (walking visor constant 0.55)
       X1 on the changed records (sheet holes) · H-12 / B-4 (G5-3 from gv-new) · X15 hand-offs of the changed records
 TARGET H-16 (no still cell f5-f12 at 1x) · B-3b (grip rides the hood) · B-3c (mitt top above the visor glow) · H-20 (release pop) · H-21 (eye)
 DIAG  H-5b (IoU vs celebrate K0 over f7-f10)
 -> build/v51-gates.json
"""
import json
from pathlib import Path
import numpy as np
from scipy import ndimage as ndi
import s49_lib as L
import s49_r4 as R4
import s49_check as K
import s49_label as LB
import s49_actions as X

GPX = L.SHEET_PER_GAME
DARK = np.array([38, 34, 52], np.float32)


def to1x(c):
    """sheet cell (straight u8) -> 1x game px on a dark floor (area: x8 nearest, blocks of round(8 * 2.444) = 20)."""
    up = np.repeat(np.repeat(c.astype(np.float32), 8, 0), 8, 1)
    B = int(round(8 * GPX))
    H2, W2 = up.shape[0] // B, up.shape[1] // B
    up = up[:H2 * B, :W2 * B]
    a = up[..., 3:4] / 255.0
    pm = np.concatenate([up[..., :3] * a, a], -1).reshape(H2, B, W2, B, 4).mean((1, 3))
    return pm[..., :3] + DARK * (1 - pm[..., 3:4])


def glow_h(a):
    m = (a[..., 3] > 128) & (a[..., 1] > 150) & (a[..., 2] > 150) & (a[..., 0] < 120)
    ys = np.where(m.any(1))[0]
    return (ys.max() - ys.min() + 1) / GPX if ys.size else 0.0


def run(tmp, man):
    tmp = Path(tmp)
    S = K.Sheets(man)
    th = man['figures']['thief']['clips']
    G = {'what': 'spec v5.1 rows on the r4 export json + sheets (rigotty self-check; awaiting gateotty)', 'rows': {}, 'diag': {}}

    def row(id_, what, value, bound, ok, cls='HARD'):
        G['rows'][id_] = {'what': what, 'value': value, 'bound': bound, 'PASS': None if ok is None else bool(ok), 'class': cls}

    pid = lambda r, i: r['s49']['cells'][i]['pid']
    rh, rb = th['hit']['front'], th['idle_break_b']['front']
    # ---------------------------------------------------------------- H-13 / H-15 / B-3 / B-9 / B-3b / B-3c on the EXPORT json
    poses = {f'hit{n}': pid(rh, n) for n in range(3, 14)}
    poses.update({f'bB{n}': pid(rb, n) for n in range(2, 27)})
    iso = R4.iso51(tmp, 'final', L.EXPORT / 'thief' / 'thief-proof.json', poses)
    cr = {k: {sd: R4.contact(o, sd) for sd in (('R', 'L') if k.startswith('hit') else ('L',))} for k, o in iso.items()}
    h13 = {n: [cr[f'hit{n}'][s]['depth_gpx'] for s in 'RL'] for n in range(6, 11)}
    h13o = {n: [cr[f'hit{n}'][s]['outside_gpx2'] for s in 'RL'] for n in range(6, 11)}
    row('H-13', 'clutch contact: hit f6-f10, each stub alpha >= 128 lies >= 1.0 game px inside the F_hood alpha >= 128 outline (EDT depth, isolation '
                'renders of the slots on the RAW r4 json, SS 12); >= 10 game px^2 of mitt outside the hood; solve target 1.5-2.5',
        {'depth_R_L_gpx': h13, 'outside_R_L_gpx2': h13o, 'frames_in_1.5_2.5': [n for n, v in h13.items() if 1.5 <= min(v) and max(v) <= 2.5]},
        '>= 1.0 px both sides; >= 10 px^2', all(min(v) >= 1.0 for v in h13.values()) and all(min(v) >= 10 for v in h13o.values()))
    h15 = {n: [cr[f'hit{n}'][s]['band_overlap_hires_px'] for s in 'RL'] for n in range(5, 13)}
    h15c = {n: [cr[f'hit{n}'][s]['band_clearance_gpx'] for s in 'RL'] for n in range(5, 13)}
    row('H-15', 'the stub ROOT BAND (plate rows 3-20, the rest of the plate alpha 0) never overlaps F_hood alpha >= 64 on hit f5-f12 (hi-res px at SS 12)',
        {'overlap_R_L_hires_px': h15, 'clearance_R_L_gpx': h15c}, '0 px', all(max(v) == 0 for v in h15.values()))
    b3 = {n: cr[f'bB{n}']['L']['depth_gpx'] for n in range(7, 23)}
    row('B-3', 'break B front f7-f22: stub-L alpha >= 128 lies >= 1.0 game px inside the F_hood alpha >= 128 outline (as H-13)', b3, '>= 1.0 px',
        all(v >= 1.0 for v in b3.values()))
    b9 = {n: cr[f'bB{n}']['L']['band_overlap_hires_px'] for n in range(4, 26)}
    b9c = {n: cr[f'bB{n}']['L']['band_clearance_gpx'] for n in range(4, 26)}
    row('B-9', 'break B front f4-f25: the stub-L root band never overlaps F_hood alpha >= 64', {'overlap_hires_px': b9, 'clearance_gpx': b9c}, '0 px',
        all(v == 0 for v in b9.values()))
    row('B-3 reach', 'break B front f3: stub-L x F_hood = 0 (the reach eases in before the contact)', cr['bB3']['L']['depth_gpx'], '0', cr['bB3']['L']['depth_gpx'] == 0.0,
        'DIAG')
    tips = {n: R4.tip_in_hood(iso[f'bB{n}'], 'L') for n in range(7, 23)}
    hs = np.array([tips[n]['hood_space'] for n in range(12, 23)])
    var = float(np.hypot(*(hs.max(0) - hs.min(0))))
    wy = [tips[n]['world'][1] for n in range(7, 13)]
    row('B-3b', 'the grip rides the hood: the stub-L tip in F_hood bone space over f12-f22 (spread, board px = rig units) and its world y f7 -> f12',
        {'hood_space_spread_board_px': round(var, 3), 'world_y_f7_f12': [round(y, 3) for y in wy]}, 'spread <= 0.5; y falls',
        var <= 0.5 and wy[-1] < wy[0], 'TARGET')
    b3c = {n: round((R4.top_row(iso[f'bB{n}']['vis'], 64) - R4.top_row(iso[f'bB{n}']['sL'], 128)) / 12.0, 3) for n in range(12, 23)}
    row('B-3c', 'the mitt top sits above the visor glow top (alpha >= 64) on f12-f22 (game px, + = above)', b3c, '>= 2 px', min(b3c.values()) >= 2.0, 'TARGET')
    # ---------------------------------------------------------------- H-14 json + pixels
    r3 = L.jr(L.R3 / 'sheets.json')['figures']['thief']['clips']['hit']['front']
    d3 = json.loads((L.SRC_EXPORT / 'thief' / 'thief-proof.json').read_text(encoding='utf-8'))['animations']
    d4 = json.loads((L.EXPORT / 'thief' / 'thief-proof.json').read_text(encoding='utf-8'))['animations']
    route_w = {n: (0.5 if n in (1, 15) else 1.0) for n in range(1, 16)}
    h14 = {}
    for n in list(range(0, 5)) + list(range(13, 30)):
        p3, p4 = pid(r3, n), pid(rh, n)
        if p3 == p4:
            h14[n] = 'same pose id'
            continue
        a, b = d3['p_' + p3]['bones'], d4['p_' + p4]['bones']
        diffs = {bn for bn in set(a) | set(b) if json.dumps(a.get(bn)) != json.dumps(b.get(bn))}
        dx = {bn: round(b[bn]['translate'][0]['x'] - a[bn]['translate'][0]['x'], 5) for bn in diffs if bn in ('F_stub-R', 'F_stub-L')}
        only_tx = all(json.dumps({k: v for k, v in a[bn].items() if k != 'translate'}) == json.dumps({k: v for k, v in b[bn].items() if k != 'translate'})
                      and a[bn]['translate'][0]['y'] == b[bn]['translate'][0]['y'] for bn in diffs if bn in a and bn in b)
        exp = {'F_stub-R': round(R4.X1_ROUTE[1] * route_w[n], 5), 'F_stub-L': round(-R4.X1_ROUTE[1] * route_w[n], 5)}
        h14[n] = {'bones_differing': sorted(diffs), 'stub_tx_delta': dx, 'route_expected': exp,
                  'only_the_route': diffs <= {'F_stub-R', 'F_stub-L'} and only_tx and all(abs(dx[k] - exp[k]) < 1e-4 for k in dx)}
    lit = [n for n, v in h14.items() if v != 'same pose id']
    ok14 = all(v == 'same pose id' or v['only_the_route'] for v in h14.values())
    # pixels: the r3 keys re-baked on plates-v5 (the r3 json, v5 plate) vs the r4 cells on the route frames
    rpx = {}
    if lit:
        r3p = [{'pid': pid(r3, n), 'skin': 'front'} for n in lit]
        L.render(tmp, 'h14_r3keys', 'thief', r3p, L.SS, L.SS * L.SCALE * L.BOARD_PER_RIG['thief'], L.CANVAS['thief'],
                 json_path=L.SRC_EXPORT / 'thief' / 'thief-proof.json', images=R4.images_v5(tmp))
        cv = L.CANVAS['thief']
        x0, y0 = cv['rx'] - rh['root'][0], cv['ry'] - rh['root'][1]
        for n in lit:
            a = L.to_straight_u8(L.box(L.load_premul(tmp / 'h14_r3keys' / f'{pid(r3, n)}.png'), L.SS))[y0:y0 + rh['cell'][1], x0:x0 + rh['cell'][0]]
            d = np.abs(a.astype(int) - S.cell(rh, n).astype(int))
            rpx[n] = {'max_abs_d': int(d.max()), 'changed_px': int((d.max(axis=2) > 0).sum()),
                      'outline_dist_gpx': outline(a, S.cell(rh, n))}
    row('H-14', 'hit f0-f4 and f13-f29 keep the r3 channels (json compare of the exported bones); pixels vs the plates-v5 re-bake of the r3 keys. '
                'DECLARED: the orchestrator-forwarded X1 key route (stubs x -+0.5 mirrored, f1-f15, 0.5 at f1 / f15) is the ONLY json difference allowed '
                'on f1-f4 / f13-f15 (literal reading: these 7 frames differ)', {'json': h14, 'frames_differing_literal': lit, 'pixels_route_frames': rpx},
        'exact except the forwarded route', ok14)
    # ---------------------------------------------------------------- H-6 / H-10 on the json (move_hit vs move, every view)
    h6 = {}
    for sk in ('front', 'side', 'back'):
        r, mv = th['move_hit'][sk], th['move'][sk]
        v = {'front': 'F', 'side': 'S', 'back': 'B'}[sk]
        bad = []
        for wf in range(16):
            a = d4['p_' + pid(r, K.find(r['s49']['cells'], wf=wf))]['bones']
            b = d4['p_' + pid(mv, K.find(mv['s49']['cells'], wf=wf))]['bones']
            for bn in set(a) | set(b):
                part = bn.split('_', 1)[1]
                if part in ('visor', 'hood', 'hood-tip'):
                    continue
                if part == 'body':
                    ea = {k: x for k, x in a[bn].items() if k != 'scale'}; eb = {k: x for k, x in b[bn].items() if k != 'scale'}
                    if json.dumps(ea) != json.dumps(eb):
                        bad.append([wf, bn, 'translate / rotate'])
                elif json.dumps(a.get(bn)) != json.dumps(b.get(bn)):
                    bad.append([wf, bn])
        h6[sk] = bad
    row('H-6', 'move_hit wf k == move wf k in the EXPORTED json on every bone except the visor / hood / hood-tip and the body scale (the squash): '
               'cloaks, hems (incl. the side drape shear), stubs, body translate (the ground lift) / rotate; F / S / B, every wf',
        h6, 'exact', all(not v for v in h6.values()))
    ST = LB.S.STORE.poses['thief']
    vh = {sk: sorted({round(ST[c['pid']]['ch'][f'{v}_visor'][4], 4) for c in th['move_hit'][sk]['s49']['cells']}) for sk, v in (('front', 'F'), ('side', 'S'))}
    row('H-10', 'walking visor constant, 0.55 on F and S (v5.1 D4); the standing hit keeps its one dip (v5 H-10, stage v5)', vh, '[0.55] each',
        all(v == [0.55] for v in vh.values()))
    # ---------------------------------------------------------------- X1 on the changed records (sheet cells from disk)
    x1 = {}
    for clip, sk in (('hit', 'front'), ('idle_break_b', 'front'), ('move_in_from_b', 'front'), ('caught', 'front'), ('move_hit', 'front'), ('move_hit', 'side')):
        r = th[clip][sk]
        hol = [round(K.cell_gates(S.cell(r, i), r['root'])['hole_max_gpx2'], 3) for i in range(r['frames'])]
        x1[f'{clip}/{sk}'] = {'max': max(hol), 'per_cell': hol}
    row('X1 (changed records)', 'tears on the sheet cells of the changed records (alpha >= 128 enclosed background)', {k: v['max'] for k, v in x1.items()},
        '<= 0.5 game px^2', all(v['max'] <= 0.5 for v in x1.values()))
    G['diag']['x1_per_cell'] = x1
    # ---------------------------------------------------------------- H-16 no still cell (1x, max-channel > 24 on >= 1 px)
    ones = [to1x(S.cell(rh, i)) for i in range(4, 13)]
    h16 = {i + 5: int((np.abs(ones[i + 1] - ones[i]).max(axis=2) > 24).sum()) for i in range(8)}
    row('H-16', 'no dead hold: every hit cell f5-f12 differs from the cell before it at 1x (px with max-channel |d| > 24; sheet cell area-resampled '
                'to game px on a dark floor)', h16, '>= 1 px each', all(v >= 1 for v in h16.values()), 'TARGET')
    # ---------------------------------------------------------------- H-5b
    k0 = S.cell(th['celebrate']['front'], 0)[..., 3] >= 128
    iou = {}
    for n in range(7, 11):
        m = S.cell(rh, n)[..., 3] >= 128
        iou[n] = round(float((m & k0).sum() / max(1, (m | k0).sum())), 3)
    row('H-5b', 'IoU (alpha >= 128, sheet cells) of hit f7-f10 vs celebrate K0 (H-5 f3 stays)', iou, 'report; expect < 0.831', None, 'DIAG')
    # ---------------------------------------------------------------- H-20 release pop / H-21 eye
    import s49_v5gates as V5
    h20 = {}
    for sk in ('side', 'front', 'back'):
        r, mv = th['move_hit'][sk], th['move'][sk]
        rows_ = []
        for wf in range(16):
            bk = ['w1', 'w2', 'w3', 'w4'][int(round(wf / 4.0)) % 4]
            st0 = S.cell(th[f'move_out_{bk}'][sk], 0)
            a = V5.outline_dist(S.cell(r, K.find(r['s49']['cells'], wf=wf)), st0)
            b = V5.outline_dist(S.cell(mv, K.find(mv['s49']['cells'], wf=wf)), st0)
            rows_.append([wf, bk, a, b, round(a - b, 3)])
        h20[sk] = rows_
    row('H-20', 'release pop (X15 outline instrument): move_hit wf k -> move_out_wN cell 0 vs plain walk wf k -> the same stop cell, every wf, '
                'per view [wf, bucket, hit pop, plain pop, excess] (game px)', h20, 'excess <= 1.2 px',
        all(x[4] <= 1.2 for v in h20.values() for x in v), 'TARGET')
    h21 = {}
    for sk in ('front', 'side'):
        r, mv = th['move_hit'][sk], th['move'][sk]
        rat = []
        for wf in range(16):
            gh = glow_h(S.cell(r, K.find(r['s49']['cells'], wf=wf))); gw = glow_h(S.cell(mv, K.find(mv['s49']['cells'], wf=wf)))
            rat.append(round(gh / gw, 3) if gw else None)
        h21[sk] = {'max_ratio': max(x for x in rat if x is not None), 'min_ratio': min(x for x in rat if x is not None), 'per_wf': rat}
    row('H-21', 'the walking-hit eye still reads narrowed: visor glow height (sheet cells, the A-6 glow mask) move_hit / move, every wf', h21,
        '<= 0.65 x', all(v['max_ratio'] <= 0.65 for v in h21.values()), 'TARGET')
    # ---------------------------------------------------------------- hand-offs of the changed records
    idle0 = S.cell(th['idle']['front'], 0)
    ho = {'hit f29 vs idle f0': V5.outline_dist(S.cell(rh, 29), idle0), 'break B front f29 vs idle f0': V5.outline_dist(S.cell(rb, 29), idle0),
          'break B front f0 == idle f0 (pid)': pid(rb, 0) == pid(th['idle']['front'], 0),
          'move_in_from_b front j0 vs break B f25 (the T4 input cut)': V5.outline_dist(S.cell(th['move_in_from_b']['front'], 0), S.cell(rb, 25))}
    for sk in ('front', 'side'):
        r, mv = th['move_hit'][sk], th['move'][sk]
        for wf in (0, 8):
            ho[f'move_hit/{sk} wf{wf} vs move wf{wf} (outline)'] = V5.outline_dist(S.cell(r, K.find(r['s49']['cells'], wf=wf)), S.cell(mv, K.find(mv['s49']['cells'], wf=wf)))
    row('X15 (changed records)', 'hand-offs of the re-keyed records (1x outline, game px)', ho, '<= 0.5 (A-2 / H-2) / <= 1.0',
        ho['hit f29 vs idle f0'] <= 0.5 and ho['break B front f29 vs idle f0'] <= 0.5 and ho['break B front f0 == idle f0 (pid)']
        and all(v <= 1.0 for k, v in ho.items() if k.startswith('move_hit')))
    G['diag']['v51_values'] = dict(X.V51)
    L.jw(L.OUT / 'build' / 'v51-gates.json', G)
    for k, v in G['rows'].items():
        print('v51', k, v['class'], 'PASS' if v['PASS'] else ('n/a' if v['PASS'] is None else 'FAIL'), str(v['value'])[:160])
    return G


def outline(a, b):
    import s49_v5gates as V5
    return V5.outline_dist(a, b)
