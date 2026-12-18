"""gateotty proof-r3c verify (copy of thief_agg_r3b.py; windows = r3c export + r3c lanes; the "R3" reference rows now = MY r3b metrics on the r3b lanes) (from r3 thief_agg.py): windows = every export pose (R3) + every shown lane frame; regression vs my r3 metrics per lane frame. thief HARD rows over the WINDOWS the spec names, from my per-pose metrics (thief_metrics.py) mapped onto every
frame of every R3 thief lane (build/timeline.json, reproduced byte-identically by my simulator copy). usage: thief_agg.py <scratch>"""
import json, sys, re, math, collections
from pathlib import Path
S = Path(sys.argv[1]); CAST = Path(__file__).resolve().parents[2]; OUT = CAST / 'proof-r3c-verify' / 'data'
T = json.loads((S / 'tm_ex.json').read_text()); T3 = json.loads((CAST / 'proof-r3b-verify' / 'data' / 'thief_pose_metrics_export.json').read_text())
TL = json.loads((CAST / 'proof-r3c' / 'build' / 'timeline.json').read_text()); TL3 = json.loads((CAST / 'proof-r3b' / 'build' / 'timeline.json').read_text())
lanes = {f'{ln} | {pn}': fr for ln, v in TL.items() for pn, fr in v['panels'].items() if fr[0]['rig'] == 'thief'}
r3lanes = {f'{ln} | {pn}': fr for ln, v in TL3.items() for pn, fr in v['panels'].items() if fr[0]['rig'] == 'thief'}
nfr = sum(len(f) for f in lanes.values())
R = {'lanes': {k: len(v) for k, v in lanes.items()}, 'frames': nfr}
def frames():
    for ln, fr in lanes.items():
        for r in fr: yield ln, r, T[r['pid']]
SS = 12
# ---------------- G
g = [(m['below_a64_rows'], ln, r['k'], r['state']) for ln, r, m in frames()]
R['G'] = {'max_rows_a64': max(g)[0], 'max_px_a64': round(max(g)[0] / SS, 4), 'worst': max(g)[1:], 'frames_over_0.40': sum(x[0] > 4.8 for x in g),
          'max_px_a128': round(max(m['below_a128_rows'] for _, _, m in frames()) / SS, 4), 'every_export_pose_max_px_a64': round(max(v['below_a64_rows'] for v in T.values()) / SS, 4),
          'fringe_a1_max_px': round(max(m['below_a1_rows'] for _, _, m in frames()) / SS, 4)}
# ---------------- L1 islands
isl = {}
for th in (64, 128, 16):
    per = collections.Counter(); src = collections.Counter(); area = 0; pk = 0; fr_ = []
    for ln, r, m in frames():
        if m[f'islands_a{th}']:
            per[ln] += 1; fr_.append((ln, r['k'], r['state']))
            for i in m[f'islands_a{th}']:
                src[str(i['slot'])] += 1; area = max(area, i['area_px2']); pk = max(pk, i['peak_alpha_1x'])
    isl[th] = {'frames': sum(per.values()), 'per_lane': dict(per), 'by_slot': dict(src), 'max_area_px2': area, 'max_peak_alpha_1x_of_255': pk,
               'export_poses': sum(1 for v in T.values() if v[f'islands_a{th}']), 'examples': fr_[:6]}
# r3 same lane frames (my r3 metrics) : regression reference
isl3 = {}
for th in (64, 128):
    n = 0
    for ln, fr in r3lanes.items():
        for r in fr:
            if T3[r['pid']][f'islands_a{th}']: n += 1
    isl3[th] = {'frames': n, 'export_poses': sum(1 for v in T3.values() if v[f'islands_a{th}'])}
iso = []
for p, v in T.items():
    for th in (128, 64, 16):
        for i in v[f'islands_a{th}']: iso.append({'pid': p, 'th': th, **i})
R['L1'] = {'R3b': isl, 'R3_same_lanes_my_r3': isl3, 'every_export_island': [x for x in iso if x['th'] in (64, 128)], 'a16_islands_export': sum(1 for x in iso if x['th'] == 16)}
# ---------------- L3 holes, CLIP
R['L3'] = {'hole_max_a128_px2': max(m['hole_max_a128'] for _, _, m in frames()), 'hole_max_a64_px2': max(m['hole_max_a64'] for _, _, m in frames()),
           'every_export_pose_a128': max(v['hole_max_a128'] for v in T.values())}
R['CLIP'] = {'max_px2': max(v['clip_px2'] for v in T.values()), 'canvas_edge_any': any(v['canvas_edge'] for v in T.values())}
# ---------------- L2 cut runs, both R9 readings, every export pose
state_of = {}
for ln, fr in lanes.items():
    for r in fr: state_of.setdefault(r['pid'], []).append((ln, r['k'], r['state']))
PT = json.loads((CAST / 'proof-r3c' / 'build' / 'poses-thief.json').read_text())
L2 = {}
for tag in ('cut_runs_top', 'cut_runs_comp'):
    rows = []
    for p, v in T.items():
        if v[tag]: rows.append({'pid': p, 'skin': v['skin'], 'runs': v[tag], 'shown': state_of.get(p, [])[:3], 'n_shown_frames': len(state_of.get(p, [])), 'gen': PT[p]['gen']})
    L2[tag] = {'export_poses_with_runs': len(rows), 'shown_frames_with_runs': sum(r['n_shown_frames'] for r in rows), 'rows': rows}
L2['swapped_excluded_any'] = sorted({s for v in T.values() for s in v['swapped_excluded']})
R['L2'] = L2
# ---------------- side windows
side = [(ln, r, m) for ln, r, m in frames() if m['skin'] == 'side']
side_pids = {p for p, v in T.items() if v['skin'] == 'side'}
def mx(key, pool=None):
    pool = pool if pool is not None else [T[p] for p in side_pids]
    v = [(m.get(key), i) for i, m in enumerate(pool) if m.get(key) is not None]
    return max(v)[0] if v else None
def mn(key, pool=None):
    pool = pool if pool is not None else [T[p] for p in side_pids]
    v = [m.get(key) for m in pool if m.get(key) is not None]
    return min(v) if v else None
WALK = {}
for ln, r, m in side:
    mm = re.fullmatch(r'walk (L|R) wf(\d+)', r['state'])
    if mm: WALK[int(mm.group(2))] = r['pid']
R['walk_pids'] = WALK
B = {}
B['B1_P_max_every_side_frame'] = mx('tip_P'); B['B1_P_band_max'] = mx('tip_P_band')
B['B2_exposed_max_px2'] = mx('tip_exposed_px2'); B['B2_exposed_vs_others_a64_max'] = mx('tip_exposed_vs_o64_px2')
B['B4_above_hood_top_max'] = mx('tip_above_hood_top'); B['B4_point_below_fold_max'] = mx('tip_point_below_fold')
B['B5_overlap_along_axis_min'] = mn('tip_overlap_along_axis'); B['B5_components_max'] = mx('tip_union_hood_components')
B['tip_len_max'] = mx('tip_len')
Pw = [T[WALK[k]]['tip_P'] for k in range(16)]
B['T1_P_mean_walk'] = round(sum(Pw) / 16, 3); B['T2_P_min_walk'] = min(Pw); B['P_walk_wf0_15'] = Pw
B['worst_B1'] = max(((T[p]['tip_P'], p) for p in side_pids if T[p].get('tip_P') is not None))
B['worst_B2'] = max(((T[p]['tip_exposed_px2'], p) for p in side_pids if T[p].get('tip_exposed_px2') is not None))
R['tip'] = B
A = {}
Cn = [T[WALK[k]].get('C_near') for k in range(16)]; Cf = [T[WALK[k]].get('C_far') for k in range(16)]
A['C_near_wf'] = Cn; A['C_far_wf'] = Cf; A['far_any_pixel_every_pose'] = [p for p in side_pids if T[p].get('C_far') is not None or T[p].get('far_exposed_px2')]
A['A1_near_peak_step1'] = max(Cn[k % 16] for k in (14, 15, 0, 1, 2)); A['A2_far_peak_step2'] = None
A['A4_near_behind_rear_W3'] = max(T[WALK[k]]['near_behind_rear'] for k in (7, 8, 9, 10))
A['A5_root_cover_min'] = mn('A5_root_cover'); A['A6_covered_share_min'] = mn('A6_covered_share')
a7 = [(p, T[p]['A7_runs'], T[p].get('near_exposed_px2'), T[p].get('C_near'), T[p].get('A7_E_max_width')) for p in side_pids if T[p].get('A7_runs')]
A['A7_poses_with_exposed_near'] = len(a7)
A['A7_fails'] = [(p, runs, e, c, w, state_of.get(p, [])[:2]) for p, runs, e, c, w in a7 if len(runs) != 1 or runs[0] < 3.0]
A['A7_all'] = sorted([(min(runs), len(runs), e, c, p, state_of.get(p, [])[:1]) for p, runs, e, c, w in a7])[:6]
A['A7_min_run'] = min(r[0] for _, r, *_ in a7) if a7 else None
A['A8_C_near_max'] = mx('C_near'); A['A8_exposed_max_px2'] = mx('near_exposed_px2')
far = {p: T[p] for p in side_pids if T[p].get('far_exposed_px2', 0) > 0}
wf_of = {p: k for k, p in WALK.items()}
a9 = []
for p, m in far.items():
    shown = [(ln, r['k'], r['state']) for ln, r, mm in side if r['pid'] == p]
    wf = None
    if shown:
        mm_ = re.search(r'wf(\d+)', shown[0][2]); wf = int(mm_.group(1)) if mm_ else None
    bad = []
    if m.get('far_exposed_components', 1) != 1: bad.append('components')
    if m.get('far_attach_len', 0) < 2.0: bad.append('attach<2.0')
    if m['far_exposed_px2'] > 8: bad.append('area>8')
    if m.get('far_exposed_behind_rear', 0) > 0: bad.append('behind rear')
    plain_walk = bool(shown) and re.fullmatch(r'walk (L|R) wf\d+( \+LA-.*)?', shown[0][2]) is not None
    if wf is None or wf not in range(6, 11): bad.append('outside W3+-2')
    a9.append({'pid': p, 'shown_as': shown[:2], 'n_shown': len(shown), 'exposed_px2': m['far_exposed_px2'], 'attach': m.get('far_attach_len'),
               'components': m.get('far_exposed_components'), 'wf': wf, 'violations': bad})
A['A9_exposed_poses'] = a9; A['A9_violations_shown'] = [x for x in a9 if x['violations'] and x['n_shown']]
A['A9_violations_unshown'] = [x for x in a9 if x['violations'] and not x['n_shown']]
def rng(bn, pool):
    rf = [T[p][f'loc_{bn}']['rf'] for p in pool]; tf = [math.hypot(T[p][f'loc_{bn}']['dx'], T[p][f'loc_{bn}']['dy']) * 45 / 55 for p in pool]
    st = [max(T[p][f'loc_{bn}']['sx'], T[p][f'loc_{bn}']['sy']) for p in pool]
    return {'rf': [round(min(rf), 2), round(max(rf), 2)], 'tf_max_px': round(max(tf), 3), 'stretch_max': round(max(st), 4)}
A['A10_walk'] = {'near': rng('S_stub-L', list(WALK.values()))}
A['A10_all_side'] = {'near': rng('S_stub-L', list(side_pids))}
R['arm'] = A
# ---------------- eye
E = {}
prof = [p for p in side_pids if T[p]['atts'].get('S_visor') and '34' not in T[p]['atts']['S_visor']]
la = [p for p in side_pids if T[p]['atts'].get('S_visor') and '34' in T[p]['atts']['S_visor']]
shown_prof = {r['pid'] for ln, r, m in side if r['pid'] in prof}
E['profile_poses'] = len(prof); E['la_poses'] = len(la)
E['E2_centroid_forward_min'] = mn('E2_centroid_forward', [T[p] for p in prof]); E['E2_front_gap_max'] = mx('E2_front_edge_gap', [T[p] for p in prof])
E['E4_outside_clip_max_hires_px'] = mx('E4_visor_a64_outside_clip_hires', [T[p] for p in prof])
E['E3_opening_max_px2'] = mx('opening_px2', [T[p] for p in prof]); E['LA_opening_px2'] = mx('opening_px2', [T[p] for p in la])
fc = [(max(x[2] for x in T[p]['eye1x_full_composite']), max(x[0] for x in T[p]['eye1x_full_composite']), min(x[0] for x in T[p]['eye1x_full_composite']),
       min(x[1] for x in T[p]['eye1x_full_composite']), min(x[2] for x in T[p]['eye1x_full_composite'])) for p in prof]
E['full_composite_1x_profile'] = {'area_max': max(x[0] for x in fc), 'width_max': max(x[1] for x in fc), 'width_min': min(x[2] for x in fc),
                                  'height_min': min(x[3] for x in fc), 'area_min': min(x[4] for x in fc)}
fcl = [max(x[2] for x in T[p]['eye1x_full_composite']) for p in la]
E['full_composite_1x_LA_area_max'] = max(fcl) if fcl else None; E['full_composite_1x_LA_area_min'] = min(fcl) if fcl else None
R['eye'] = E
# ---------------- 3/4 only on LA frames
mism = []
for ln, r, m in frames():
    has34 = any('34' in v for s, v in m['atts'].items() if s.endswith(('hood', 'visor')))
    if has34 != ('+LA-' in r['state'] and '+LA-S-up' not in r['state'] and r['view'] in 'FS'): mism.append((ln, r['k'], r['state']))
R['LA_34_only_on_LA_frames'] = {'mismatches': mism}
# ---------------- tip continuity on k_LA
tc = []
for ln, fr in lanes.items():
    for i, r in enumerate(fr):
        if 'LA' in r['marks'] and i > 0 and r['view'] == 'S':
            tc.append((ln, r['k'], T[fr[i - 1]['pid']]['tip_P'], T[r['pid']]['tip_P'], round(T[r['pid']]['tip_P'] - T[fr[i - 1]['pid']]['tip_P'], 4)))
R['LA_tip_continuity'] = tc
# ---------------- equal steps
es = []
for k in range(8):
    a, b = T[WALK[k]], T[WALK[k + 8]]
    es.append({'wf': [k, k + 8], 'top_diff_px': round(abs(a['top_a64'] - b['top_a64']), 4), 'low_diff_px': round(abs(a['below_a64_rows'] - b['below_a64_rows']) / SS, 4),
               'keys_equal': all(a[f'loc_{bn}'] == b[f'loc_{bn}'] for bn in ('S_body', 'S_hood', 'S_hood-tip', 'S_visor'))})
R['equal_steps'] = {'max_top_diff': max(x['top_diff_px'] for x in es), 'max_low_diff': max(x['low_diff_px'] for x in es), 'keys_equal_all': all(x['keys_equal'] for x in es), 'rows': es}
(OUT / 'thief_gates.json').write_text(json.dumps(R, indent=1))
print(json.dumps({k: v for k, v in R.items() if k not in ('walk_pids',)}, indent=0)[:9000])
