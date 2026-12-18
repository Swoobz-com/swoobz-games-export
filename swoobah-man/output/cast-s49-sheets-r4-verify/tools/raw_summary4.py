"""gateotty s49 r4: summarise raw_gates4.json per gate for the r4 poses (thief) and the r3 control (r3ctl), poses mapped to their sheet cells
(r4 sheets for thief, r3 sheets for r3ctl). Adds the R16 reading for F_body runs (per-tone rim: the rest-of-outline reference is taken only
from outline px whose inside luma is on the same side of the slot's inside-luma Otsu split as the run's) -> computed in x3_r16.py, not here.
usage: raw_summary4.py <raw json> <output dir> <out json>"""
import json, sys, collections
from pathlib import Path
R = json.loads(Path(sys.argv[1]).read_text()); O = Path(sys.argv[2])
def where_of(r):
    SJ = json.loads((O / f'cast-s49-sheets-{r}' / 'sheets.json').read_text(encoding='utf-8'))
    w = collections.defaultdict(list)
    for clip, b in SJ['figures']['thief']['clips'].items():
        for sk, s in b.items():
            for i, c in enumerate(s['s49']['cells']): w[c['pid']].append(f'{clip}/{sk}[{i}]')
    return w
W = {'thief': where_of('r4'), 'r3ctl': where_of('r3')}
S = {}
for tag in ('thief', 'r3ctl'):
    P = R[tag]; w = lambda p: W[tag][p]
    s = {'poses': len(P)}
    s['G5-1_island_defects'] = [(w(p), m['islands']) for p, m in P.items() if m['island_defects']]
    s['islands_any_listed'] = [(w(p), m['islands']) for p, m in P.items() if m['islands']]
    s['X1_hole_max'] = max(m['hole_max_game_px2'] for m in P.values()); s['X1_gt_0.5'] = [(w(p), m['hole_max_game_px2']) for p, m in P.items() if m['hole_max_game_px2'] > 0.5]
    s['X4_ground_max'] = max(m['ground_below_a64_game_px'] for m in P.values()); s['X4_gt_0.40'] = [(w(p), m['ground_below_a64_game_px']) for p, m in P.items() if m['ground_below_a64_game_px'] > 0.40]
    s['X5_clip'] = [(w(p), m['clip_game_px2']) for p, m in P.items() if m['clip_game_px2'] > 0]
    s['top_max'] = max(m['top_a128'] for m in P.values())
    runs = [(p, r) for p, m in P.items() for r in m.get('cut_runs', [])]
    s['G5-3_hidden_straight_runs'] = len(runs)
    s['G5-3_defects_k5'] = [(w(p), r['slot'], r['att'], r['len'], r['drop_k5'], r['drop_k6'], r['swapped'], r['xy_game']) for p, r in runs if r['DEFECT']]
    s['G5-3_defects_k6_only'] = [(w(p), r['slot'], r['len'], r['drop_k5'], r['drop_k6']) for p, r in runs if r['DEFECT_k6'] and not r['DEFECT']]
    s['G5-3_near_threshold_5_to_10'] = [(w(p), r['slot'], r['len'], r['drop_k5']) for p, r in runs if r['drop_k5'] is not None and 5 <= r['drop_k5'] <= 10]
    s['G5-3_rim_unmeasurable'] = [(w(p), r['slot'], r['len']) for p, r in runs if r['drop_k5'] is None]
    s['G5-3_stubL_runs_all'] = [(w(p), r['len'], r['drop_k5'], r['drop_k6'], r['xy_game']) for p, r in runs if r['slot'] == 'F_stub-L']
    s['X6_visor_outside_clip'] = [(w(p), m['X6_visor_outside_clip_hires']) for p, m in P.items() if any(m['X6_visor_outside_clip_hires'].values())]
    s['X6_poses_with_clip'] = sum(1 for m in P.values() if m['X6_visor_outside_clip_hires'])
    s['X7'] = [(w(p), m['X7_far_arm_px'], m['X7_far_att']) for p, m in P.items() if m.get('X7_far_arm_px') or m.get('X7_far_att')]
    s['X9'] = [(w(p), m['X9_34_atts']) for p, m in P.items() if m.get('X9_34_atts')]
    tips = [m['X8_tip_P'] for m in P.values() if m.get('X8_tip_P') is not None]; s['X8_tip_P_max'] = max(tips) if tips else None; s['X8_n'] = len(tips)
    a7 = [(w(p), m['X10_A7']) for p, m in P.items() if m.get('X10_A7')]
    s['X10_A7_poses'] = len(a7); s['X10_A7_fail'] = [(x, j['why']) for x, j in a7 if not j['PASS']]
    S[tag] = s
Path(sys.argv[3]).write_text(json.dumps(S, indent=1))
for tag in S:
    for k, v in S[tag].items(): print(tag, k, v if not isinstance(v, list) else (len(v), v[:40]))
