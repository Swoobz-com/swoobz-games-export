"""gateotty s49 r3: summarise raw_gates.json per gate, with every pose mapped to its sheet cells (record/view/n). usage: raw_summary.py <raw json> <r3 dir> <out json>"""
import json, sys, collections
from pathlib import Path
R = json.loads(Path(sys.argv[1]).read_text()); SJ = json.loads((Path(sys.argv[2]) / 'sheets.json').read_text())
where = collections.defaultdict(list)
for fig, F in SJ['figures'].items():
    for clip, b in F['clips'].items():
        for sk, s in b.items():
            for i, c in enumerate(s['s49']['cells']): where[(fig, c['pid'])].append(f'{clip}/{sk}[{i}]')
S = {}
for fig in ('thief', 'cyan'):
    P = R[fig]; w = lambda p: where[(fig, p)]
    s = {'poses': len(P)}
    s['G5-1_island_defects'] = [(w(p), m['islands']) for p, m in P.items() if m['island_defects']]
    s['islands_any_listed'] = [(w(p), m['islands']) for p, m in P.items() if m['islands']]
    s['X1_hole_max'] = max(m['hole_max_game_px2'] for m in P.values()); s['X1_gt_0.5'] = [(w(p), m['hole_max_game_px2']) for p, m in P.items() if m['hole_max_game_px2'] > 0.5]
    s['X4_ground_max'] = max(m['ground_below_a64_game_px'] for m in P.values()); s['X4_gt_0.40'] = [(w(p), m['ground_below_a64_game_px']) for p, m in P.items() if m['ground_below_a64_game_px'] > 0.40]
    s['X5_clip'] = [(w(p), m['clip_game_px2']) for p, m in P.items() if m['clip_game_px2'] > 0]
    s['top_max'] = max(m['top_a128'] for m in P.values())
    runs = [(p, r) for p, m in P.items() for r in m.get('cut_runs', [])]
    s['G5-3_hidden_straight_runs'] = len(runs)
    s['G5-3_defects_k5'] = [(w(p), r['slot'], r['att'], r['len'], r['drop_k5'], r['drop_k6'], r['swapped']) for p, r in runs if r['DEFECT']]
    s['G5-3_defects_k6_only'] = [(w(p), r['slot'], r['len'], r['drop_k5'], r['drop_k6']) for p, r in runs if r['DEFECT_k6'] and not r['DEFECT']]
    s['G5-3_near_threshold_5_to_10'] = [(w(p), r['slot'], r['len'], r['drop_k5']) for p, r in runs if r['drop_k5'] is not None and 5 <= r['drop_k5'] <= 10]
    s['G5-3_rim_unmeasurable'] = [(w(p), r['slot'], r['len']) for p, r in runs if r['drop_k5'] is None]
    if fig == 'thief':
        s['X6_visor_outside_clip'] = [(w(p), m['X6_visor_outside_clip_hires']) for p, m in P.items() if any(m['X6_visor_outside_clip_hires'].values())]
        s['X6_poses_with_clip'] = sum(1 for m in P.values() if m['X6_visor_outside_clip_hires'])
        s['X7'] = [(w(p), m['X7_far_arm_px'], m['X7_far_att']) for p, m in P.items() if m.get('X7_far_arm_px') or m.get('X7_far_att')]
        s['X9'] = [(w(p), m['X9_34_atts']) for p, m in P.items() if m.get('X9_34_atts')]
        tips = [m['X8_tip_P'] for m in P.values() if m.get('X8_tip_P') is not None]; s['X8_tip_P_max'] = max(tips); s['X8_n'] = len(tips)
        a7 = [(w(p), m['X10_A7']) for p, m in P.items() if m.get('X10_A7')]
        s['X10_A7_poses'] = len(a7); s['X10_A7_fail'] = [(x, j['why'], j.get('main_neck_v1'), j.get('main_base')) for x, j in a7 if not j['PASS']]
        s['X10_A7_min_main'] = min(min(j.get('main_neck_v1') or 0, j.get('main_base') or 0) for x, j in a7) if a7 else None
    else:
        nb = {p: m for p, m in P.items() if m['skin'] != 'back'}
        for k in ('pupil_off_eye_128_hires', 'pupil_off_eye_64_hires', 'eye_off_dome_128_hires', 'eye_off_dome_64_hires', 'mouth_off_dome_64_hires', 'mouth_off_dome_128_hires'):
            s[f'X6_{k}_max'] = max(m[k] for m in nb.values()); s[f'X6_{k}_poses'] = [w(p) for p, m in nb.items() if m[k]][:6]
        s['X6_poses'] = len(nb)
        s['heights'] = {p: m['height_a128'] for p, m in P.items()}
    S[fig] = s
D = R['d4_r2_control']; S['d4_r2_control'] = {p: [(r['slot'], r['len'], r['drop_k5'], r['drop_k6'], r['DEFECT']) for r in m['cut_runs']] for p, m in D.items()}
d4new = [p for p in R['thief'] if 'look_f_l/front[4]' in where[('thief', p)]]
S['d4_r3_cell'] = {p: [(r['slot'], r['len'], r['drop_k5'], r['DEFECT']) for r in R['thief'][p]['cut_runs']] for p in d4new}
Path(sys.argv[3]).write_text(json.dumps(S, indent=1))
for fig in ('thief', 'cyan'):
    for k, v in S[fig].items():
        if k == 'heights': continue
        print(fig, k, v if not isinstance(v, list) else (len(v), v[:30]))
print('D4 r2 control', S['d4_r2_control']); print('D4 r3 cell', S['d4_r3_cell'])
