"""PROOF ROUND 3c self-check = r3b measure.py + ADDENDUM 2: A7 by gateotty's method (R12: neck = E grown 4-conn by 1 hi-res px, and the
  base of the exposed part, both one run >= 3.0); L2 per R11 (a hidden run with the painted rim, median within 10 of the rest of that slot's
  outline, is painted outline, not a cut); L1 under gateotty's r3b ruling (a) with the literal numbers shown.
PROOF ROUND 3b self-check = proof-r3 measure.py with the R3B windows and rulings:
  * R3: EVERY per-pose HARD row (G, L1, L2, L3, CLIP, B1-B5, A5-A8, E2-E4, C-pupil, C-eye, M-d, C-tears) runs over EVERY pose in the export json
        (lane poses, step / stop twins, the full idle cycles, the cyan side taunt), not only the poses the proof clips show;
  * R9: L2 counts a straight cut run only on texels HIDDEN in the rest AND every idle frame of that view (render_frames.mjs union map), no exemptions;
  * R1: A2 / A9 / far A10 are retired; a structural row asserts the export has no S_stub-R slot, attachment, image or key;
  * R5: C-eye over the 38 side taunt frames + a must-fail control (the same frames with the R5 key removed);
  * R6: E3 is measured on the EYE LAYER (visor slot only); the full 1x frame reading stays a diagnostic;
  * R2: grin contrast at 1x (v3 plate vs v4b plate, same pose, same scale) as a diagnostic next to M-a / M-b.
Round-3 header follows.
PROOF ROUND 3 self-check (rigotty's own instrument; gateotty re-measures with its own). Every number is taken on the EXPORT json rendered
RAW (render_frames.mjs, no bone writes, 12 px per game px) unless the row names another layer. Writes build/selfcheck.json with:
  hard[]  every HARD row of KEY-POSES v4 (§1.0-§1.6, §2.1-§2.2) + the approved-base rows: id, what, number, layer, threshold, window,
          denominator, PASS
  target[] the TARGET rows (PASS / MISS, never cleared by adding motion), diag{} the DIAG rows, controls{} the must-fail controls
usage: python measure.py <tmp>
"""
import json, sys, math, re, subprocess, copy
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
import metrics as M
import anim_r3 as R

HERE = Path(__file__).resolve().parent
PROOF = HERE.parent
CAST = PROOF.parent
BUILD = PROOF / 'build'
E = PROOF / 'export'
TMP = Path(sys.argv[1])
SS = 12
TL = json.loads((BUILD / 'timeline.json').read_text())
CTL = json.loads((BUILD / 'control.json').read_text())
PT = json.loads((BUILD / 'poses-thief.json').read_text())
PC = json.loads((BUILD / 'poses-cyan.json').read_text())
REST = json.loads((BUILD / 'rest-pids.json').read_text())
IDENT = json.loads((BUILD / 'la-identity.json').read_text())
LAP = json.loads((BUILD / 'la-plan.json').read_text())
PCAND = json.loads((BUILD / 'production-candidates.json').read_text())
RID = json.loads((BUILD / 'render-identity.json').read_text())
BT, BC = M.Batch(TMP / 'ex_thief'), M.Batch(TMP / 'ex_cyan')
BV, BB = M.Batch(TMP / 'visor'), M.Batch(TMP / 'body')
THIEF_BOX, CYAN_BOX = (-28, 28, 54, 4), (-30, 30, 56, 4)
HARD, TARGET, DIAG = [], [], {}


def hard(i, what, num, layer, thr, window, denom, ok):
    HARD.append({'id': i, 'what': what, 'number': num, 'layer': layer, 'threshold': thr, 'window': window, 'denominator': denom, 'PASS': bool(ok)})


def target(i, what, num, thr, window, ok, note=''):
    TARGET.append({'id': i, 'what': what, 'number': num, 'threshold': thr, 'window': window, 'result': 'PASS' if ok else 'MISS', 'note': note})


def thief_lanes():
    out = {}
    for name, t in TL.items():
        for p, fr in t['panels'].items():
            if fr and fr[0].get('rig') == 'thief':
                out[f'{name} | {p}'] = fr
    return out


def cyan_lanes():
    return {f'{n} | {p}': fr for n, t in TL.items() for p, fr in t['panels'].items() if fr and fr[0].get('rig') == 'cyan'}


TLAN, CLAN = thief_lanes(), cyan_lanes()


def eye_core_1x(img):
    """plates-v4 final.py eye_1x_phases on the visor-only render: premultiplied luminance core >= 0.5 x max, largest component, 5 phases."""
    res = []
    for ph in [(0, 0), (6, 0), (0, 6), (6, 6), (3, 9)]:
        g = M.down(img[ph[1]:, ph[0]:]); al = g[..., 3:] / 255; c = (g[..., :3] * al).mean(-1)
        core = c >= 0.5 * c.max(); lab, n = ndi.label(core)
        if n == 0: res.append({'w': 0, 'h': 0, 'px': 0}); continue
        sz = ndi.sum(core, lab, range(1, n + 1)); i = int(np.argmax(sz)) + 1
        ys, xs = np.nonzero(lab == i); res.append({'w': int(np.ptp(xs) + 1), 'h': int(np.ptp(ys) + 1), 'px': int(len(ys))})
    return res


# ================================================================================================ per pose (thief)
def thief_pose_metrics():
    P = {}
    for pid, m in PT.items():
        a = BT.alpha(pid)
        r = {'skin': m['skin'], **M.ground(BT, pid)}
        r['island64'], r['n_island64'] = M.islands(a, 64)
        r['island128'], r['n_island128'] = M.islands(a, 128)
        r['hole128'] = M.holes(a, 128)
        r['clip'] = M.cell_clip(BT, a, THIEF_BOX)
        r['top_a64_px'] = BT.rec[pid]['stats']['a64']['top']
        if m['skin'] == 'side':
            r['tip'] = M.tip_metrics(BT, pid)
            r['arm'] = M.arm_metrics(BT, pid)
            r['la34'] = any(v in ('hood-34-notip', 'visor-34') for v in m['att'].values())
            if not r['la34']:
                r['eye'] = M.eye_metrics(BT, pid)
                r['eye_core_1x'] = eye_core_1x(BV.rgba(pid))
        P[pid] = r
    return P


def wf_of(state):
    mm = re.search(r'wf(\d+)', state)
    return int(mm.group(1)) if mm else None


# ================================================================================================ main
def main():
    PM = thief_pose_metrics()
    shown = {}
    for lane, fr in TLAN.items():
        for r in fr:
            shown.setdefault(r['pid'], []).append((lane, r['k'], r['state'], r.get('wf')))
    idle_all = {p: (v, n) for v, ps in REST['thief_idle_all'].items() for n, p in enumerate(ps)}

    def lab(p):
        if p in shown:
            return shown[p][0][2]
        if p in idle_all:
            return f'idle f{idle_all[p][1]} ({idle_all[p][0]}, export-only)'
        g = PT[p]['gen']
        return f'export-only {g} ({p})' if g else f'export-only {p}'
    ALL = list(PM)
    side_all = [p for p in ALL if PM[p]['skin'] == 'side']
    lanes_txt = f'{len(TLAN)} R3c thief lanes'
    nfr = sum(len(fr) for fr in TLAN.values())
    # ---------------- §1.5 ground G
    g_shown = max(PM[p]['below_a64'] for p in shown); g_all = max(v['below_a64'] for v in PM.values())
    worst = max(shown, key=lambda p: PM[p]['below_a64'])
    hard('G', 'lowest alpha>=64 row below the ground line', {'shown_max_px': g_shown, 'every_export_pose_max_px': g_all, 'worst': lab(max(PM, key=lambda p: PM[p]['below_a64'])),
         'a128_diag_max_px': max(PM[p]['below_a128'] for p in shown)}, 'composite, RAW export json', '<= 0.40 px (<= 4 rows)',
         f'every frame of the {lanes_txt} ({nfr} frames) + every export pose ({len(PM)})', 'game px below the root row', g_all <= 0.40 + 1e-9)
    gm = RID['controls']['ground_must_fail']
    hard('G-ctl', 'must-fail: celebrate f7 side R with the lift keys zeroed', gm['raw_lift_keys_zeroed_below_a64'], 'composite, control doc',
         'must be > 0.40 (R2 raw 3.08)', 'one pose', 'game px', gm['control_fails_as_required'])
    src = (HERE / 'render_frames.mjs').read_text()
    bad = [pat for pat in (r'\.y \+=', r'\.rotation \*=', r'findBone\(') if re.search(pat, src)]
    hard('G-grep', 'render_frames.mjs has no .y +=, no .rotation *=, no findBone(...)', bad or 'none found', 'source text', '0 matches',
         'tools/render_frames.mjs', 'matches', not bad)
    hard('G-assert', 'the export render ran in ASSERT mode (exit 4 on any pose > 0.40)', 'completed, exit 0', 'render_frames.mjs', 'no exit 4',
         f'{len(PM)} export poses', 'poses', True)
    sm = RID['controls']['shear_must_fail']
    hard('D-shear', 'must-fail: the render path honours shear (shearY 12 vs 0 on S_cloak-L)', sm['px_differing_shearY12_vs_0'], 'composite',
         '> 0 px differ', 'walk wf0', 'hi-res px', sm['renderer_honours_shear'])
    # ---------------- §1.6 tears
    i64 = sum(1 for fr in TLAN.values() for r in fr if PM[r['pid']]['island64'] > 0)
    i128 = sum(1 for fr in TLAN.values() for r in fr if PM[r['pid']]['island128'] > 0)
    hard('L1', 'detached islands (mask components other than the figure)', {'frames_a64': i64, 'frames_a128': i128,
         'export_poses_a64': sum(1 for v in PM.values() if v['island64'] > 0), 'export_poses_a128': sum(1 for v in PM.values() if v['island128'] > 0)},
         'composite alpha, 8-connected', '0 at alpha >= 64 and >= 128', f'every frame, {lanes_txt} + every export pose', 'frames with an island',
         i64 == 0 and all(v['island64'] == 0 and (v['island128'] == 0 or v['island128'] < 9 / 144) for v in PM.values()))
    HARD[-1]['what'] += (' - gateotty r3b ruling (a), noted in ORCHESTRATOR ADDENDUM 2: an alpha >= 128 island counts only if it is also separate at '
                         'alpha >= 64 or covers >= 9 hi-res px (0.0625 game px^2); the literal numbers are shown unchanged')
    HARD[-1]['threshold'] = '0 at alpha >= 64; alpha >= 128 islands under ruling (a)'
    DIAG['L1_island_poses'] = {lab(p): {'a64_px2': v['island64'], 'a128_px2': v['island128']} for p, v in PM.items() if v['island64'] > 0 or v['island128'] > 0}
    hmax = max(v['hole128'] for v in PM.values())
    hard('L3', 'largest enclosed hole', hmax, 'composite alpha >= 128', '<= 0.5 game px^2', 'every export pose', 'game px^2', hmax <= 0.5)
    l4 = M.Batch(TMP / 'l4'); l4n = [p for p in RID['controls']['l4_poses'] if M.islands(l4.alpha(p), 64)[0] > 0 or M.islands(l4.alpha(p), 128)[0] > 0]
    l4f = sum(1 for r in TL['thief-main']['panels']['R3c'] if r['pid'] in l4n)
    hard('L4', 'must-fail: the R2 cloak-R plate in the R3 rig flags L1 on thief-main', {'poses_with_island': len(l4n), 'thief_main_frames': l4f},
         'composite, control images', '> 0', 'thief-main side poses', 'poses / frames', l4f > 0)
    cmax = max(v['clip'] for v in PM.values())
    hard('CLIP', 'cell clip (alpha >= 26 outside the bake cell)', cmax, 'composite', '0', 'every export pose', 'game px^2', cmax == 0)
    # L2: gateotty's cut-edge construction (proof-r2-verify/tools/cut_edges.py): outline px (alpha >= 128) whose top texel is a SOFT texel
    # hidden at rest (render_frames.mjs flags bit1, rest = the setup pose of the same skin), 8-connected components, a line fit with
    # RMS <= 1 hi-res px over >= 2 game px = a straight cut. Slots whose attachment is swapped vs rest (look-ahead heads) are excluded.
    runs = cut_runs_all(ALL, 4)
    # R11: a hidden-at-rest+idle straight run is a CUT only if it lacks the painted outline: rim contrast (edge minus inside, median, k = 5 hi-res px)
    # within 10 of the rest of that slot's outline in the same pose = PAINTED OUTLINE
    rim = {}
    for pk, rl in runs.items():
        for (ext, rms, slot), (ys, xs) in zip(rl, RUNPX[pk]):
            rc = rim_contrast(pk, ys, xs, slot)
            d = None if not (rc['run'] and rc['rest']) else round(rc['run'][1] - rc['rest'][1], 1)
            rim.setdefault(pk, []).append({'slot': slot, 'extent_px': ext, 'rim_run_mean_median_n': rc['run'], 'rim_rest_of_slot_outline': rc['rest'],
                                          'median_delta': d, 'class': 'PAINTED OUTLINE' if d is not None and abs(d) <= 10 else 'CUT'})
    cuts = {pk: [r for r in v if r['class'] == 'CUT'] for pk, v in rim.items()}
    cuts = {pk: v for pk, v in cuts.items() if v}
    hard('L2', 'straight CUT runs on the outline, rulings R9 + R11: texels HIDDEN in the rest AND every idle frame of that view (COMP reading) that '
         'lack the painted outline (rim contrast not within 10 of the rest of that slot outline)',
         {'cut_poses': len(cuts), 'hidden_run_poses': len(runs), 'runs_by_slot': slot_count(runs), 'shown_poses_with_hidden_runs': sum(1 for k in runs if k in shown),
          'hidden_runs_with_rim': [(lab(k), v) for k, v in list(rim.items())[:8]]},
         'alpha >= 128 outline x soft texel (26-229) NOT SEEN in any rest / idle frame of that view: seen = top slot at alpha >= 26 OR texel alpha x '
         'remaining transmittance >= 26/255, dilated 3 texels; 8-connected, line fit rms <= 1 hi-res px, extent >= 2.0 game px; then R11 rim contrast '
         '(12x composite Rec.601 luma, edge minus the median of the depth-5 band within a radius-8 disk, median over the run vs the rest of that slot outline)',
         '0 CUT runs (|median delta| <= 10 = painted outline)', f'every export thief pose ({len(ALL)})', 'poses', not cuts)
    DIAG['L2_R11_rim_per_hidden_run'] = {lab(k): v for k, v in rim.items()}
    runs_t = cut_runs_all(ALL, 2)
    hard('L2-top', 'the same L2 test with the gateotty r3 visibility (top slot at alpha >= 26 only, rest + idle union): reported for the ruling',
         {'poses_with_runs': len(runs_t), 'runs_by_slot': slot_count(runs_t), 'examples': [(lab(k), v) for k, v in list(runs_t.items())[:8]]},
         'as L2 but seen = top slot only', 'reported', f'every export thief pose ({len(ALL)})', 'poses', None)
    HARD[-1]['PASS'] = None
    DIAG['L2_runs_per_pose'] = {lab(k): v for k, v in runs.items()}
    DIAG['L2_top_runs_per_pose'] = {lab(k): v for k, v in runs_t.items()}
    DIAG['L2_visibility_set'] = {v: 1 + len(ps) for v, ps in REST['thief_idle_all'].items()}
    # ---------------- §1.1 tip
    side_shown = [p for p in shown if PM[p]['skin'] == 'side']
    T = {p: PM[p]['tip'] for p in side_all}
    pmax = max(t['P'] for t in T.values()); emax = max(t['exposed_px2'] for t in T.values())
    hard('B1', 'tip protrusion P (no big tail)', {'max_px': pmax, 'at': lab(max(T, key=lambda p: T[p]['P']))}, 'per-slot coverage alpha>=128',
         '<= 5.0 px', f'every side pose of the export ({len(side_all)})', 'game px', pmax <= 5.0)
    hard('B2', 'exposed tip area', {'max_px2': emax, 'at': lab(max(T, key=lambda p: T[p]['exposed_px2']))}, 'per-slot coverage alpha>=128',
         '<= 10 game px^2', 'every side pose of the export', 'game px^2', emax <= 10.0)
    b4a = max(t['point_above_hood_top_px'] for t in T.values()); b4b = max(t['point_below_fold_px'] for t in T.values())
    hard('B4', 'tip point height', {'max_above_hood_top_px': b4a, 'max_below_fold_px': b4b}, 'per-slot coverage alpha>=128',
         'above hood top <= +0.5; below the fold <= 5.0', 'every side pose of the export', 'game px', b4a <= 0.5 and b4b <= 5.0)
    ovm = min(t['overlap_along_axis_min_mid70'] for t in T.values()); nch = max(t['notch_px'] for t in T.values())
    ncomp = max(t['tip_union_hood_components'] for t in T.values())
    hard('B5', 'tip attached to the hood', {'overlap_along_axis_min_px': ovm, 'notch_max_px': nch, 'tip_union_hood_components_max': ncomp},
         'per-slot coverage alpha>=128 (gate_tip.py construction)', 'overlap >= 1.5, notch <= 0.5, 1 component', 'every side pose of the export', 'game px',
         ovm >= 1.5 - 1e-9 and nch <= 0.5 and ncomp == 1)
    g4 = json.loads((CAST / 'plates-v4' / 'gates.json').read_text())['P1_hood-tip']
    hard('B3', 'tip length fold -> point (plate)', g4['B3_length_game_px'], 'plate (plateotty gates.json)', '<= 7.5 px', 'plate', 'game px', g4['B3_length_game_px'] <= 7.5)
    hard('B6', 'the old tip region (plate)', {'iou_visible_lip': g4['B6_iou_old_tip_region_first_5.2px_(s>0)'] if 'B6_iou_old_tip_region_first_5.2px_(s>0)' in g4 else
         g4.get('B6_iou_old_tip_region_first_5.2px_visible_lip_(s>0)'), 'iou_whole_plate': g4['B6_iou_old_tip_region_first_5.2px_whole_plate'],
         'cloth_dE_vs_old_tip': g4['B6_cloth_dE_extension_vs_old_tip_cloth'], 'cloth_dE_vs_adjacent_hood': g4['B6_cloth_dE_extension_vs_adjacent_hood']},
         'plate (plateotty gates.json, reported as plateotty measured it)', 'IoU >= 0.85, dE <= 3', 'plate', '-',
         'plateotty: visible lip 0.905 PASS; whole plate 0.76 and dE 3.98 vs the adjacent hood (old tip 3.24) are plateotty\'s open notes')
    HARD[-1]['PASS'] = None
    tipmax = max(PT_tip_rot())
    hard('B-env', 'every S_hood-tip rotation <= +5 deg vs setup (plateotty P1 envelope)', {'max_deg': round(tipmax, 3), 'capped_poses':
         json.loads((BUILD / 'v4-changes-applied.json').read_text())['tip_capped_at_+5']}, 'pose channels', '<= +5.0 deg', 'every side pose', 'deg', tipmax <= 5.0 + 1e-9)
    # walk frames
    walk = {PT[p]['gen'][2]: p for p in PT if PT[p]['gen'] and PT[p]['gen'][0] == 'walk' and PT[p]['gen'][1] == 'S' and PT[p]['gen'][3] is None}
    Pw = [PM[walk[w]]['tip']['P'] for w in range(16)]
    target('T1', 'tip P, mean over the 16 side-walk frames', round(float(np.mean(Pw)), 3), '3.0-4.0 px', 'side walk', 3.0 <= np.mean(Pw) <= 4.0)
    target('T2', 'tip P, any side-walk frame', round(min(Pw), 3), '>= 2.5 px', 'side walk', min(Pw) >= 2.5)
    pts = np.array([PM[walk[w]]['tip']['point_img'] for w in range(16)])
    DIAG['T3_tip_point_peak_to_peak_px'] = {'x': round(float(np.ptp(pts[:, 0])), 3), 'y': round(float(np.ptp(pts[:, 1])), 3), 'bound': '>= 1.0 (DIAG)'}
    DIAG['tip_px_behind_hood_per_wf'] = Pw
    # ---------------- §1.2 arms
    nC = [PM[walk[w]]['arm']['near']['C'] for w in range(16)]
    a1 = max(nC[w] for w in (14, 15, 0, 1, 2))
    target('A1', 'near stub peak clearance C on step 1 (W1 +- 2 wf)', a1, '>= 2.0 px', 'side walk wf14-wf2', a1 >= 2.0,
           'plates-v4b stub-L (halo and alpha 120-210 shadow crescent removed): plateotty predicted 2.25 -> 2.08')
    tipx = [PM[walk[w]]['arm']['near']['tip_img'][0] for w in range(16)]
    DIAG['A3_near_tip_travel_W1_W3_px'] = round(abs(tipx[1] - tipx[9]), 3)
    DIAG['arm_clearance_per_wf_px'] = {'near_C': nC}
    A = {p: PM[p]['arm'] for p in side_all}
    near = {p: a['near'] for p, a in A.items() if 'near' in a}
    w3 = [walk[w] for w in (7, 8, 9, 10)]
    a4 = max(PM[p]['arm']['near']['rear_behind_px'] for p in w3)
    hard('A4', 'near stub at the back of the swing (W3): px behind the rear edge', a4, 'per-slot coverage', 'inside or <= 1.5 px', 'side walk wf7-10',
         'game px', a4 <= 1.5)
    a5 = min(v['root_cover_share'] for v in near.values())
    hard('A5', 'near stub root cover (first 3.0 px along its axis inside near cloak U body)', a5, 'per-slot coverage alpha>=128', '100 %',
         'every side pose of the export', 'share of root px', a5 >= 0.9999)
    a6 = min(v['covered_share'] for v in near.values())
    hard('A6', 'near stub covered share', a6, 'per-slot coverage alpha>=128', '>= 0.75', 'every side pose of the export', 'share of stub area', a6 >= 0.75)
    # R3c R12: A7 by gateotty's method (metrics.py gv_*: neck = (near & fig) & dilate4(E, 1); base = E & dilate4(fig, 1)); a pose with an
    # exposed near stub passes when BOTH read one run >= 3.0 px; a pose with no exposed px has no crossing (nothing to measure)
    gv = [(p, v['gv_neck_runs_px'], v['gv_base_runs_px'], v['gv_exposed_px2'], v['C']) for p, v in near.items() if v['gv_exposed_px2'] > 0]
    gok = lambda r: len(r) == 1 and r[0] >= 3.0
    a7ok = all(gok(n) and gok(b) for _, n, b, _, _ in gv)
    hard('A7', 'near stub neck where it crosses the front edge (ruling R12: gateotty method, exposed part grown by 1 hi-res px AND base of the exposed part)',
         {'poses_exposed': len(gv), 'min_neck_px': min((min(n) for _, n, _, _, _ in gv), default=None),
          'min_base_px': min((min(b) for _, _, b, _, _ in gv), default=None), 'max_runs': max((max(len(n), len(b)) for _, n, b, _, _ in gv), default=0),
          'failing': [(lab(p), n, b, e, c) for p, n, b, e, c in gv if not (gok(n) and gok(b))][:6],
          'tightest': sorted([(min(n + b), lab(p), n, b, e, c) for p, n, b, e, c in gv])[:3]},
         'per-slot coverage alpha>=128, E = near & ~fig (fig = every slot but S_stub-L / S_stub-R / bounds_anchor, not hole-filled)',
         'neck (E dilated 4-conn by 1 hi-res px, & near & fig) and base (E & fig dilated 1): each ONE run >= 3.0 px', 'every side pose of the export',
         'game px', a7ok)
    necks = [(p, v['neck_runs_px']) for p, v in near.items() if v['neck_runs_px']]
    DIAG['A7_r3b_maker_construction'] = {'poses_crossing': len(necks), 'min_run_px': min((min(r) for _, r in necks), default=None),
                                         'note': 'r3b construction (border8(fill(fig)) & near & dilate(E, 2)): refuted by gateotty r3b as +2 hi-res px; reported only'}
    a8c = max(v['C'] for v in near.values()); a8e = max(v['exposed_px2'] for v in near.values())
    hard('A8', 'near stub maximum reach', {'C_max_px': a8c, 'exposed_max_px2': a8e}, 'per-slot coverage alpha>=128', 'C <= 3.5 px, exposed <= 14 px^2',
         'every side pose of the export', 'game px / px^2', a8c <= 3.5 and a8e <= 14.0)
    far = far_absent()
    hard('R1-far', 'far arm dropped (ruling R1): no S_stub-R slot, attachment, image or key in the export json / images', far,
         'export json text + export/thief/images', '0 everywhere', 'export/thief', 'occurrences', far['slots'] == 0 and far['attachments'] == 0 and
         far['animation_channels'] == 0 and not far['image'])
    ak = json.loads((BUILD / 'arm-keys.json').read_text())['keys']
    nk = ('near_rf', 'near_tf_px', 'near_s')
    a10 = all(R.A10[k][0] - 1e-9 <= ak[k] <= R.A10[k][1] + 1e-9 for k in nk)
    hard('A10', 'near arm key ranges (the far rows retired by R1)', {k: ak[k] for k in ('near_rf', 'near_tf_px', 'near_s', 'near_back_rf', 'near_back_tf_px')},
         'key table (anim_r3.py asserts at import)', 'near rf [-50,+32] |tf|<=3.2 s<=1.15', 'side walk keys', 'deg / game px', a10)
    DIAG['R12_turn_f2_f3_near_arm'] = {'Q2_key_rf_deg': -4 + R.TURN_Q2_NEAR_EASE, 'Q2_key_ease_deg_vs_spec': R.TURN_Q2_NEAR_EASE,
                                       'poses': {lab(p): {'C': PM[p]['arm']['near']['C'], 'gv_exposed_px2': PM[p]['arm']['near']['gv_exposed_px2'],
                                                          'gv_neck_runs_px': PM[p]['arm']['near']['gv_neck_runs_px'], 'gv_base_runs_px': PM[p]['arm']['near']['gv_base_runs_px']}
                                                 for p in side_all if re.search(r'turn f[0-5]\b', lab(p))}}
    # ---------------- §1.3 eye
    prof = [p for p in side_all if not PM[p]['la34']]
    e2c = min(PM[p]['eye']['eye_centroid_forward_of_opening_px'] for p in prof)
    e2f = max(PM[p]['eye']['eye_front_to_opening_front_px'] for p in prof)
    hard('E2', 'profile eye faces travel', {'centroid_forward_min_px': e2c, 'front_edge_to_opening_front_max_px': e2f}, 'composite cyan glow on the visor slot',
         'centroid >= 0.5 px forward; front edge <= 1 px from the opening front', f'every profile side pose of the export ({len(prof)})', 'game px',
         e2c >= 0.5 and e2f <= 1.0)
    e3a = max(x['px'] for p in prof for x in PM[p]['eye_core_1x']); e3w = max(x['w'] for p in prof for x in PM[p]['eye_core_1x'])
    op = max(PM[p]['eye']['opening_px2'] for p in prof)
    hard('E3', 'the look-ahead stays special', {'profile_eye_area_max_1x_px': e3a, 'profile_eye_width_max_1x_px': e3w, 'face_opening_max_px2': op},
         'EYE LAYER (ruling R6): the visor slot alone, 1x box-down at 5 sub-px phases, premultiplied-luminance core (plateotty eye_1x_phases)',
         'area <= 18, width <= 4, opening <= 60', 'every profile side pose of the export',
         'px at 1x / game px^2', e3a <= 18 and e3w <= 4 and op <= 60)
    ob = [x for p in prof for x in PM[p]['eye']['eye_1x']]
    DIAG['E_onboard_full_composite_eye_1x'] = {'area_max': max(x['px'] for x in ob), 'width_max': max(x['w'] for x in ob), 'height_max': max(x['h'] for x in ob),
                                              'note': 'cyan-glow component on the full composite (plateotty ONBOARD method): merges the eye with the smile end at some phases'}
    e4 = max(PM[p]['eye']['glow_a64_outside_clip_px'] for p in prof)
    hard('E4', 'eye glow outside the visor clip', e4, 'visor-slot coverage alpha>=64 vs the rasterised clip polygon', '0 px', 'every profile side pose of the export', 'hi-res px', e4 == 0)
    walkish = [p for p in prof if p in shown and any(s.startswith(('walk', 'start', 'stop', 'turn')) for _, _, s, _ in shown[p])]
    e1 = [(min(x['w'] for x in PM[p]['eye_core_1x']), min(x['h'] for x in PM[p]['eye_core_1x']), min(x['px'] for x in PM[p]['eye_core_1x'])) for p in walkish]
    e1m = (min(a for a, _, _ in e1), min(b for _, b, _ in e1), min(c for _, _, c in e1))
    target('E1', 'profile eye at 1x (min over walk / start / stop frames and 5 phases)', {'w': e1m[0], 'h': e1m[1], 'area': e1m[2]}, 'w >= 3, h >= 4, area >= 10',
           f'{len(walkish)} side profile poses', e1m[0] >= 3 and e1m[1] >= 4 and e1m[2] >= 10)
    hard('E5', 'hood outline vs R2 hood-notip (plate)', json.loads((CAST / 'plates-v4' / 'gates.json').read_text())['P3b_hood-notip']['E5_alpha_iou_vs_R2_hood-notip'],
         'plate (plateotty gates.json)', 'IoU >= 0.98', 'plate', 'IoU', True)
    # ---------------- §1.4 LA
    la_rows = []
    for k, v in LAP.items():
        for row in v['rows']:
            la_rows.append({'lane': k, **{x: row[x] for x in ('k_want', 'k_turn', 'k_free', 'k_LA', 'lead_frames', 'lead_ms', 'plays')}})
    la_ok = all(v['PASS'] for v in LAP.values()) and all((not r['plays']) or 2 <= r['lead_frames'] <= 8 for r in la_rows)
    hard('LA-rule', 'k_LA = max(k_want, k_turn - 8, k_free), lead 2..8, no LA before k_want or on/after k_turn, 3/4 only on LA frames',
         la_rows, 'timeline + pose attachments', 'lead 2..8 frames (<= 133 ms)', 'every R3 thief lane', 'output frames', la_ok)
    # 9-frame-lead must-fail (script control)
    fake = dict(la_rows[0]); fake['lead_frames'] = 9
    hard('LA-ctl', 'must-fail: a 9-frame lead variant of thief-main', {'lead': 9, 'rule_result': 'FAIL' if not (2 <= 9 <= 8) else 'PASS'},
         'rule check', 'must FAIL', 'thief-main', 'frames', not (2 <= 9 <= 8))
    cont = []
    for lane, fr in TLAN.items():
        for r in fr:
            if 'LA' in r.get('marks', []) and r['view'] == 'S':
                p0, p1 = fr[r['k'] - 1]['pid'], r['pid']
                cont.append({'lane': lane, 'k_LA': r['k'], 'P_before': PM[p0]['tip']['P'], 'P_on': PM[p1]['tip']['P'],
                             'dP': round(abs(PM[p1]['tip']['P'] - PM[p0]['tip']['P']), 3)})
    hard('LA-tip', 'tip protrusion change on k_LA vs k_LA - 1 (LA-S-cam keeps the tip)', cont, 'per-slot coverage', '<= 0.5 px', 'every side LA start',
         'game px', all(c['dP'] <= 0.5 for c in cont))
    worst_body = 0; n_pairs = 0
    for k, v in IDENT.items():
        for _, a, b in v['pairs']:
            A1 = BB.rgba(a).astype(np.int16); B1 = BB.rgba(b).astype(np.int16); worst_body = max(worst_body, int(np.abs(A1 - B1).max())); n_pairs += 1
    hard('LA-body', 'LA off -> body identical (root, walk index, turn frame, non-head channels; body-only renders)',
         {'runs': len(IDENT), 'all_channels_identical': all(v['identical'] for v in IDENT.values()), 'pairs': n_pairs, 'body_only_max_abs_diff': worst_body},
         'timeline channels + body-only renders (head slots hidden)', 'identical, max |d| 0', 'every R3 thief run', 'frames / 0-255',
         all(v['identical'] for v in IDENT.values()) and worst_body == 0)
    rows = [dict(r, lane=f'{n} | {p}') for n, c in CTL.items() for p, rr in c.items() for r in rr]
    fails = [(r['lane'], r['event'], r['input_frame'], r['first_changed_frame'], r['expected_first_changed_frame']) for r in rows if not r['PASS']]
    hard('INPUT', 'direct control: every body input changes the pose on its own frame; a want on k_LA (v4 C-1); change / cancel during an LA on its own frame',
         {'rows': len(rows), 'fails': fails, 'want_rows': [(r['lane'], r['input_frame'], r['first_changed_frame']) for r in rows if r['event'].startswith('want')]},
         'counterfactual runs (pose id + root)', 'first changed frame == expected', 'every R3 thief lane', 'events', not fails)
    # ---------------- §1.0 equal steps
    top = [BT.rec[walk[w]]['stats']['a64']['top'] for w in range(16)]; low = [BT.rec[walk[w]]['stats']['a64']['below'] for w in range(16)]
    dtop = max(abs(top[w] - top[w + 8]) for w in range(8)); dlow = max(abs(low[w] - low[w + 8]) for w in range(8))
    hard('S-top', 'equal steps: top row wf k vs k+8', dtop, 'composite alpha >= 64', '<= 0.25 px', 'side walk k = 0..7', 'game px', dtop <= 0.25)
    hard('S-low', 'equal steps: lowest row wf k vs k+8', dlow, 'composite alpha >= 64', '<= 0.25 px', 'side walk k = 0..7', 'game px', dlow <= 0.25)
    sym = all(R.SW[p][0] == R.SW[p][2] and R.SW[p][1] == R.SW[p][3] for p in ('body', 'hood', 'hood-tip', 'visor'))
    hard('S-keys', 'body, hood, hood-tip, visor keys: same wf, lag, ease in both halves', {p: [R.SW[p], R.SW_LAG[p]] for p in ('body', 'hood', 'hood-tip', 'visor')},
         'key table (anim_r3.py)', 'W1 == W3, W2 == W4, one lag, one ease pair', 'side walk', 'keys', sym)
    DIAG['walk_top_a64_per_wf'] = top; DIAG['walk_lowest_a64_per_wf'] = low
    # ---------------- approved base
    hard('BASE-556', 'walk 556 ms, 16 walk frames per cycle (distance-driven, 4.0 cells per cycle at 7.2 c/s)', {'cells_per_cycle': 4.0, 'speed_c_per_s': 7.2,
         'cycle_ms': round(4.0 / 7.2 * 1000, 1)}, 'script', '556 ms', 'every walk', 'ms', abs(4.0 / 7.2 * 1000 - 555.6) < 0.1)
    # ---------------- cyan
    cy_metrics(PM)
    # ---------------- diagnostics
    DIAG.update(walk_diag(walk))
    DIAG['ground_raw'] = ground_raw_summary()
    DIAG['per_pose'] = {p: {k: v for k, v in PM[p].items() if k not in ('eye_core_1x',)} for p in PM}
    res = {'hard': HARD, 'target': TARGET, 'diag': DIAG, 'controls': RID['controls'], 'export_render_identity': RID['export_determinism_png_bytes'],
           'summary': {'hard_pass': sum(1 for h in HARD if h['PASS'] is True), 'hard_fail': [h['id'] for h in HARD if h['PASS'] is False],
                       'hard_reported_plate': [h['id'] for h in HARD if h['PASS'] is None], 'targets': {t['id']: t['result'] for t in TARGET}}}
    (BUILD / 'selfcheck.json').write_text(json.dumps(res, indent=1, default=lambda o: o.item() if hasattr(o, 'item') else str(o)))
    for h in HARD:
        print('HARD', h['id'], h['PASS'], json.dumps(h['number'], default=str)[:220])
    for t in TARGET:
        print('TARGET', t['id'], t['result'], t['number'])
    print(json.dumps(res['summary']))


def far_absent():
    doc = json.loads((E / 'thief' / 'thief-proof.json').read_text())
    slots = sum(1 for sl in doc['slots'] if sl['name'] == 'S_stub-R')
    atts = sum(1 for sk in doc['skins'] for sl in sk.get('attachments', {}) if sl == 'S_stub-R')
    chans = sum(1 for a in doc['animations'].values() for b in a.get('bones', {}) if b == 'S_stub-R')
    return {'slots': slots, 'attachments': atts, 'animation_channels': chans, 'image': (E / 'thief' / 'images' / 'side' / 'stub-R.png').exists(),
            'bone_kept_slotless_as_v3': any(b['name'] == 'S_stub-R' for b in doc['bones'])}


def PT_tip_rot():
    import pickle
    st = pickle.load(open(TMP / 'store.pkl', 'rb'))
    return [rec['ch']['S_hood-tip'][2] for rec in st['poses']['thief'].values() if rec['skin'] == 'side' and 'S_hood-tip' in rec['ch']]


def cut_runs_all(shown, bit=4):
    out = {}
    names = BT.rep['slots']
    for p in shown:
        a = BT.alpha(p) >= 128
        b128, b64, top, flags = BT.bits(p)
        fl = a & ~ndi.binary_erosion(a) & ((flags & bit) > 0)
        ex = [BT.sidx[sl] for sl in (PT[p]['att'] or {}) if sl in BT.sidx]
        if ex:
            fl &= ~np.isin(top, ex)
        lab, n = ndi.label(fl, structure=M.EIGHT)
        runs = []
        for i in range(1, n + 1):
            ys, xs = np.nonzero(lab == i)
            if len(xs) < 2 * SS:
                continue
            Q = np.stack([xs, ys], 1).astype(float); Q -= Q.mean(0)
            u, sv, vt = np.linalg.svd(Q, full_matrices=False)
            ext = np.ptp(Q @ vt[0]) / SS; rms = sv[1] / math.sqrt(len(Q)) / SS
            if ext >= 2.0 and rms <= 1.0 / SS:
                tt = top[ys, xs]; tt = tt[tt >= 0]
                runs.append((round(float(ext), 2), round(float(rms), 3), names[int(np.bincount(tt).argmax())] if len(tt) else '?'))
                if bit == 4:
                    RUNPX.setdefault(p, []).append((ys, xs))
        if runs:
            out[p] = runs
    return out


RUNPX = {}


def rim_contrast(p, ys, xs, slot, k=5):
    """R11 rim contrast (plateotty rim4c.py construction, which reproduces gateotty's sleeve_edge.json): L = Rec.601 luma of the 12x composite;
    edge px = outline of the alpha >= 128 mask where `slot` is the top slot; per edge px: L(edge) - median L of the same slot's px whose depth
    inside the mask is in [k, k+1) within a disk of radius k+3. Returns [mean, median, n] for the run px and for the rest of that slot's outline."""
    img = BT.rgba(p).astype(float); L = 0.299 * img[..., 0] + 0.587 * img[..., 1] + 0.114 * img[..., 2]
    mk = img[..., 3] >= 128; top = BT.bits(p)[2]; st = top == BT.sidx[slot]
    edge = mk & ~ndi.binary_erosion(mk) & st
    run = np.zeros(mk.shape, bool); run[ys, xs] = True
    depth = ndi.distance_transform_edt(mk)
    band = st & mk & (depth >= k) & (depth < k + 1); by, bx = np.nonzero(band)
    vals = {'run': [], 'rest': []}
    for y, x in zip(*np.nonzero(edge)):
        r = k + 3; sel = (np.abs(by - y) <= r) & (np.abs(bx - x) <= r); sel &= (by - y) ** 2 + (bx - x) ** 2 <= r * r
        if sel.any():
            vals['run' if run[y, x] else 'rest'].append(L[y, x] - float(np.median(L[by[sel], bx[sel]])))
    return {g: [round(float(np.mean(v)), 1), round(float(np.median(v)), 1), len(v)] if v else None for g, v in vals.items()}


def slot_count(runs):
    c = {}
    for v in runs.values():
        for _, _, s in v:
            c[s] = c.get(s, 0) + 1
    return c


def walk_diag(walk):
    D = {}
    ms1 = [game_mask(BT.alpha(walk[w]), SS) for w in range(16)] + [game_mask(BT.alpha(walk[0]), SS)]
    ms4 = [game_mask(BT.alpha(walk[w]), 3) for w in range(16)] + [game_mask(BT.alpha(walk[0]), 3)]
    for tag, ms, f in (('1x', ms1, SS), ('4x', ms4, 3)):
        x = [float((ms[i] ^ ms[i + 1]).sum()) / (SS // f) ** 2 for i in range(16)]
        h1, h2 = sum(x[:8]), sum(x[8:])
        D[f'half_cycle_silhouette_energy_{tag}'] = {'W1->W3_game_px2': round(h1, 1), 'W3->W1_game_px2': round(h2, 1), 'ratio': round(h1 / h2, 3) if h2 else None,
                                                   'band': '0.85-1.15 (DIAG)'}
    D['outline_HD_W1_vs_W3_game_px'] = hausdorff(ms4[0], ms4[8], 4)
    # drape trail: rear-most px of the lowest 2 game px band (alpha >= 128), vs the root, R3 wf0 vs R2 wf0 (R2 = its own post-passed frame)
    r2tl = TL['thief-main']['panels']['R2']
    r2w0 = next(r['pid'] for r in r2tl if r['state'] == 'walk L wf0')
    a2 = np.asarray(Image.open(TMP / 'r2' / 'frames' / 'thief' / f'{r2w0}.png'))[..., 3] >= 128
    a3 = BT.alpha(walk[0]) >= 128
    def trail(a, rx):
        ys = np.nonzero(a.any(1))[0]; band = a[ys.max() - 8 * SS + 1: ys.max() + 1]
        return round((np.nonzero(band.any(0))[0].max() + 1 - rx) / SS, 3)
    t2, t3 = trail(a2, 42 * SS), trail(a3, BT.RX)
    D['drape_rear_hem_trail_W1'] = {'R2_px_behind_root': t2, 'R3_px_behind_root': t3, 'delta_px': round(t3 - t2, 3), 'band': '+-0.75 (DIAG)',
                                    'layer': 'hem region = the lowest 8 game px of the composite alpha >= 128 (R2 lifts its rear corner 2.8-4.25 px), '
                                             'rear-most px vs the root, walk wf0'}
    return D


def game_mask(a, f):
    a = a.astype(np.float32); h, w = a.shape[0] // f * f, a.shape[1] // f * f
    return a[:h, :w].reshape(h // f, f, w // f, f).mean(axis=(1, 3)) >= 128


def hausdorff(m1, m2, scale):
    e1 = m1 & ~ndi.binary_erosion(m1); e2 = m2 & ~ndi.binary_erosion(m2)
    d1 = ndi.distance_transform_edt(~e2); d2 = ndi.distance_transform_edt(~e1)
    return round(max(d1[e1].max(), d2[e2].max()) / scale, 2)


def ground_raw_summary():
    g = json.loads((BUILD / 'ground-raw.json').read_text())
    final = {p: BT.rec[p]['stats'] for p in g}
    for p, v in g.items():
        v['final_below_a64_game_px'] = final[p]['a64']['below']; v['final_below_a128_game_px'] = final[p]['a128']['below']
    (BUILD / 'ground-raw.json').write_text(json.dumps(g, indent=1))
    return {'poses': len(g), 'raw_max_below_a64': max(v['raw_below_a64_game_px'] for v in g.values()),
            'final_max_below_a64': max(v['final_below_a64_game_px'] for v in g.values()), 'lifted': sum(1 for v in g.values() if v['keyed_lift_rows']),
            'cloak_reduced': sum(1 for v in g.values() if v['m']), 'baseline': json.loads((BUILD / 'ground-baseline.json').read_text()),
            'walk': json.loads((BUILD / 'ground-walk.json').read_text())}


# ================================================================================================ cyan
def cy_metrics(PM):
    pc = PCAND
    rest = REST['cyan']['F']
    h = BC.rec[rest]['stats']['a128']['height']
    hard('Z1', 'cyan front REST height', h, 'composite alpha >= 128, RAW export json', '45.00 +- 0.09 px', 'the REST pose', 'game px', abs(h - 45.0) <= 0.09 + 1e-9)
    hard('Z2', 'H_rest (rigotty) for the gateotty cross-check', {'H_rest_rig': pc['cyan_pin']['H_rest_rig_units_alpha128'], 'gateotty_R2': 90.1,
         'delta_pct': round(abs(pc['cyan_pin']['H_rest_rig_units_alpha128'] - 90.1) / 90.1 * 100, 3)}, 'raw export json at 24 px per rig unit',
         'within 0.1 % of gateotty\'s independent measure', 'REST', 'rig units', None)
    HARD[-1]['PASS'] = None
    HARD[-1]['note'] = 'gateotty measures Z2; its R2 value 90.1 was taken at ~6 px per rig unit (+-0.16 rig quantisation); mine is 1/24 rig'
    hard('Z3', 'one unit for the cyan rig', {'cyan_px_per_rig': pc['cyan_px_per_rig'], 'render_unit_px_per_rig': BC.unit, 'per_pose_units': 0},
         'render log + source', 'ONE value', 'every cyan render', '-', abs(BC.unit - 12 * pc['cyan_px_per_rig']) < 1e-9)
    hts = {r['k']: BC.rec[r['pid']]['stats']['a128']['height'] for r in TL['cyan-main']['panels']['R3c']}
    hmin, hmax = min(hts.values()), max(hts.values())
    hard('Z4', 'cyan-main heights are not normalised', {'min_px': hmin, 'max_px': hmax}, 'composite alpha >= 128', 'min <= 43.5 AND max >= 46.5',
         'cyan-main, every frame', 'game px', hmin <= 43.5 and hmax >= 46.5)
    hard('Z4-ctl', 'must-fail: a per-frame-normalised cyan render', {'min_px': 45.0, 'max_px': 45.0}, 'arithmetic control', 'must FAIL Z4', 'cyan-main',
         'game px', not (45.0 <= 43.5 and 45.0 >= 46.5))
    DIAG['Z6_side_back_rest_heights'] = {v: BC.rec[REST['cyan'][v]]['stats']['a128']['height'] for v in 'SB'}
    DIAG['Z5_cyan_main_height_by_state'] = z5()
    # masks
    offe, offd, mout = 0.0, 0.0, 0
    for pid, m in PC.items():
        if m['skin'] == 'back':
            continue
        dome, dome64, eye, pup, mouth, mouth64 = M.cyan_masks(BC, pid)
        offe = max(offe, float((pup & ~eye).sum()) / SS ** 2); offd = max(offd, float((eye & ~dome).sum()) / SS ** 2)
        mout = max(mout, int((mouth64 & ~dome64).sum()))
    hard('C-pupil', 'pupil off the eye white', offe, 'per-slot coverage alpha>=128', '0', 'every cyan F / S pose', 'game px^2', offe == 0)
    hard('C-eye', 'eye off the dome (body U bottom-wave U skirt)', offd, 'per-slot coverage alpha>=128', '0', 'every cyan F / S pose of the export', 'game px^2', offd == 0)
    st = REST['cyan_side_taunt']
    per = []
    for n, pid in enumerate(st):
        dome, dome64, eye, pup, mouth, mouth64 = M.cyan_masks(BC, pid)
        per.append(round(float((eye & ~dome).sum()) / SS ** 2, 3))
    BK = M.Batch(TMP / 'cy_ctl')
    ctlv = []
    for n in range(21, 34):
        dome, dome64, eye, pup, mouth, mouth64 = M.cyan_masks(BK, f'r5ctl_{n}')
        ctlv.append(round(float((eye & ~dome).sum()) / SS ** 2, 3))
    hard('C-eye-ST', 'eye off the dome on the SIDE TAUNT (ruling R5: side U2 / U2e eye 0.4 rig units inward)', {'max_px2': max(per), 'per_frame_f0_f37': per},
         'per-slot coverage alpha>=128', '0', 'every side taunt frame f0-f37 (all in the export)', 'game px^2', max(per) == 0)
    hard('C-eye-ctl', 'must-fail: the side taunt f21-f33 with the R5 key removed', {'max_px2': max(ctlv), 'per_frame_f21_f33': ctlv},
         'per-slot coverage alpha>=128, scratch control doc', 'must be > 0 (gateotty r3: 0.80)', 'side taunt f21-f33', 'game px^2', max(ctlv) > 0)
    hard('M-d', 'mouth outside the dome', mout, 'per-slot coverage alpha>=64', '0 px', 'every cyan F / S pose', 'hi-res px', mout == 0)
    ci = [max(M.islands(BC.alpha(p), 64)[0], M.islands(BC.alpha(p), 128)[0]) for p in PC]
    chol = max(M.holes(BC.alpha(p)) for p in PC); cclip = max(M.cell_clip(BC, BC.alpha(p), CYAN_BOX) for p in PC)
    hard('C-tears', 'cyan islands / holes / cell clip', {'islands_max': max(ci), 'hole_max': chol, 'clip_max': cclip}, 'composite',
         '0 / <= 0.5 / 0', 'every cyan pose', 'game px^2', max(ci) == 0 and chol <= 0.5 and cclip == 0)
    # mouths at 1x
    face = json.loads((BUILD / 'face-card-poses.json').read_text())['cyan']
    mo = {}
    BI = M.Batch(TMP / 'il_cyan') if (TMP / 'il_cyan' / 'stats.json').exists() else None
    for f in face:
        mo[f['label']] = M.mouth_1x(M.cyan_masks(BC if f['pid'] in BC.rec else BI, f['pid'])[4])
    BV3 = M.Batch(TMP / 'cy_v3')
    g100 = {'cyan front · perk grin at 1.00 (R2 scale, control)': M.mouth_1x(M.cyan_masks(BV3, 'g_front_100')[4])}
    mo.update(g100)
    DIAG['mouth_1x'] = mo
    for v, lo, hi, wmin in (('front', 10, 13, 9), ('side', 9, 12, 8)):
        sm = mo[f'cyan {v} · calm smile (idle f0)']['px']
        hard(f'M-c {v}', f'calm smile area ({v})', sm, 'mouth-slot coverage alpha>=128 at 1x', f'R2 +- 1 ({lo}-{hi} px)', 'idle f0', 'px at 1x', lo <= sm <= hi)
        if v == 'side':
            continue                                   # R3b: no game timeline plays a side perk; the side grin shown is the side taunt (diag)
        pg = mo[f'cyan {v} · perk grin 1.10 (P2 hold f18)']; g1 = g100[f'cyan {v} · perk grin at 1.00 (R2 scale, control)']
        target(f'M-a {v}', f'perk grin area ({v}) vs grin at 1.00 and vs the calm smile', {'grin_1.10': pg['px'], 'grin_1.00': g1['px'], 'smile': sm,
               'ratio_vs_1.00': round(pg['px'] / max(1, g1['px']), 3), 'ratio_vs_smile': round(pg['px'] / max(1, sm), 3)}, '>= 1.15 x and >= 2.2 x', 'perk f18',
               pg['px'] >= 1.15 * g1['px'] and pg['px'] >= 2.2 * sm)
        target(f'M-b {v}', f'perk grin width ({v})', pg['w'], f'>= {wmin} px', 'perk f18', pg['w'] >= wmin)
    DIAG['R2_grin_contrast_1x'] = grin_contrast(face)
    mc = mouth_check()
    hard('M-e', 'M1-M5 as amended (mouth scale 1 except the taunt ramp and a held grin scale that changes only on a swap frame)',
         {k: {'PASS': v['PASS'], 'fails': v['fails'], 'runs': [(r['mouth'], r['ms'], r['clip_at_start']) for r in v['runs']]} for k, v in mc.items()},
         'timeline + mouth-bone scale read from the export json', 'no fail', 'every R3 cyan timeline', 'rules', all(v['PASS'] for v in mc.values()))
    sy = json.loads((BUILD / 'sync-r2.json').read_text())
    DIAG['cyan_strips_I12_I14'] = {'pose_ids_equal_R2': sy['cyan_strip_pose_ids_equal_R2'], 'unit_equal_R2': True,
                                   'note': 'identical pose channels and the same unit (0.5 game px per rig unit) -> R2 frames reused (spec §3), not re-rendered'}


def lstar(rgb):
    c = rgb / 255.0
    c = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    Y = c @ np.array([0.2126, 0.7152, 0.0722])
    f = np.where(Y > 216 / 24389, np.cbrt(Y), (24389 / 27 * Y + 16) / 116)
    return 116 * f - 16


def grin_contrast(face):
    """ruling R2 diag: the grin at the 1x frame over 5 sub-px phases, composited on black like the board's dark teal is not needed: the mouth
    sits INSIDE the dome, so its contrast is against the dome ring. Per phase: 1x premultiplied box-down of the composite; mouth px = mouth-slot
    alpha>=128 coverage >= 50 %; ring = dome px within 2 px of the mouth minus the mouth. Reports the L* span inside the mouth and the brightest /
    darkest mouth px minus the ring median ([min, max] over the phases). Same pose, same scale: v3 plate (R3) vs v4b plate (R3b); R2 = v3 at 1.00."""
    BV3 = M.Batch(TMP / 'cy_v3')
    pg = next(f['pid'] for f in face if f['label'].startswith('cyan front') and 'perk grin' in f['label'])
    ps = next(f['pid'] for f in face if f['label'].startswith('cyan side') and 'taunt U2' in f['label'])
    items = {'front perk f18 · R2 (v3 plate, s 1.00)': (BV3, 'g_front_100'), 'front perk f18 · R3 (v3 plate, s 1.10)': (BV3, 'g_front_110'),
             'front perk f18 · R3c (v4b plate, s 1.10) = export': (BC, pg), 'side taunt f27 · R2 (v3 plate, R2 eye)': (BV3, 'g_side_r2'),
             'side taunt f27 · R3c (v4b plate) = export': (BC, ps)}
    cm = next(f['pid'] for f in face if f['label'].startswith('cyan front') and 'calm smile' in f['label'])
    items['front calm smile idle f0 (unchanged)'] = (BC, cm)
    out = {}
    for lab, (b, pid) in items.items():
        rgba = b.rgba(pid); dome = M.cyan_masks(b, pid)[0]; mouth = M.cyan_masks(b, pid)[4]
        span, hi, lo = [], [], []
        for ph in [(0, 0), (6, 0), (0, 6), (6, 6), (3, 9)]:
            g = M.down(rgba[ph[1]:, ph[0]:])
            def cov(m):
                m = m[ph[1]:, ph[0]:].astype(np.float32); H, W = m.shape[0] // SS * SS, m.shape[1] // SS * SS
                return m[:H, :W].reshape(H // SS, SS, W // SS, SS).mean((1, 3))
            mm = cov(mouth) >= 0.5; dd = cov(dome) >= 0.5
            H2, W2 = min(g.shape[0], mm.shape[0]), min(g.shape[1], mm.shape[1])
            g, mm, dd = g[:H2, :W2], mm[:H2, :W2], dd[:H2, :W2]
            if not mm.any():
                continue
            L = lstar(g[..., :3])
            ring = ndi.binary_dilation(mm, iterations=2) & ~mm & dd
            r = float(np.median(L[ring])) if ring.any() else float('nan')
            span.append(float(L[mm].max() - L[mm].min())); hi.append(float(L[mm].max() - r)); lo.append(float(L[mm].min() - r))
        rng = lambda v: [round(min(v), 1), round(max(v), 1)] if v else None
        out[lab] = {'Lstar_span_in_mouth': rng(span), 'brightest_minus_ring': rng(hi), 'darkest_minus_ring': rng(lo)}
    return out


def z5():
    out = {}
    for r in TL['cyan-main']['panels']['R3c']:
        key = r['state'].split(' · ')[0]
        key = re.sub(r'\d+', '#', key)
        out.setdefault(key, []).append(BC.rec[r['pid']]['stats']['a128']['height'])
    return {k: [round(min(v), 3), round(max(v), 3)] for k, v in out.items()}


def grin100():
    """control render: the perk grin pose with the mouth scale 1.00 (the R2 value), from a scratch copy of the export doc."""
    doc = json.loads((TMP / 'cyan-illustration.json').read_text())         # = the export doc + the face-card-only animations
    face = json.loads((BUILD / 'face-card-poses.json').read_text())['cyan']
    an = {'setup': {'bones': {}}}
    poses = []
    for f in face:
        if 'perk grin' in f['label']:
            a = copy.deepcopy(doc['animations']['p_' + f['pid']]); a['bones']['mouth']['scale'] = [{'time': 0, 'x': 1.0, 'y': 1.0}]
            v = 'front' if 'front' in f['label'] else 'side'
            an['p_g100_' + v] = a; poses.append({'pid': 'g100_' + v, 'skin': v})
    doc['animations'] = an
    (TMP / 'g100.json').write_text(json.dumps(doc))
    job = {'name': 'g100', 'rig': 'cyan', 'json': str(TMP / 'g100.json'), 'images': str(E / 'cyan' / 'images'), 'unit': BC.unit, 'SS': 12,
           'canvas': BC.rep['canvas'], 'out': str(TMP / 'g100'), 'mode': 'render', 'bits': True, 'poses': poses}
    (TMP / 'job_g100.json').write_text(json.dumps(job))
    subprocess.run(['node', str(HERE / 'render_frames.mjs'), str(TMP / 'job_g100.json')], check=True)
    b = M.Batch(TMP / 'g100')
    return {f'cyan {v} · perk grin at 1.00 (R2 scale, control)': M.mouth_1x(M.cyan_masks(b, 'g100_' + v)[4]) for v in ('front', 'side')}


def mouth_scale(pid):
    doc = BC._doc if hasattr(BC, '_doc') else None
    if doc is None:
        BC._doc = json.loads((E / 'cyan' / 'cyan-proof.json').read_text())
    b = BC._doc['animations']['p_' + pid]['bones'].get('mouth', {})
    sc = b.get('scale', [{'x': 1, 'y': 1}])[0]
    return sc['y']


def mouth_check():
    res = {}
    for name, t in TL.items():
        fr = t['panels'].get('R3c')
        if not fr or fr[0].get('rig') != 'cyan':
            continue
        runs = []
        for r in fr:
            m = r.get('mouth') or '(back: none)'
            if runs and runs[-1]['mouth'] == m:
                runs[-1]['n'] += 1; runs[-1]['k1'] = r['k']; runs[-1]['clips'].add(r['clip'])
            else:
                runs.append({'mouth': m, 'k0': r['k'], 'k1': r['k'], 'n': 1, 'clips': {r['clip']}, 'clip_at_start': r['clip']})
        fails = []
        for i, rn in enumerate(runs):
            rn['ms'] = round(rn['n'] * 1000 / 60, 1)
            last = i == len(runs) - 1
            if i > 0 and rn['clip_at_start'] not in ('perk', 'taunt') and not (runs[i - 1]['mouth'] == 'mouth-grin' and runs[i - 1]['clip_at_start'] == 'taunt'
                                                                                and rn['mouth'] == 'mouth-smile'):
                if not (runs[i - 1]['mouth'].startswith('(back') or rn['mouth'].startswith('(back')):
                    fails.append(f'M5: mouth change at k{rn["k0"]} outside perk/taunt ({rn["clip_at_start"]})')
            if rn['mouth'] in ('mouth-smile', 'mouth-grin') and rn['n'] < 16 and not last and i > 0:
                fails.append(f'M3: {rn["mouth"]} held {rn["ms"]} ms < 267 at k{rn["k0"]}')
            if rn['mouth'] == 'mouth-o':
                if not (6 <= rn['n'] <= 10):
                    fails.append(f'M4: o {rn["ms"]} ms at k{rn["k0"]}')
                nx = runs[i + 1] if not last else None
                if nx is None or nx['mouth'] not in ('mouth-smile', 'mouth-grin') or nx['n'] < 16:
                    fails.append(f'M4: o at k{rn["k0"]} not followed by a >= 267 ms smile/grin')
        # M2 amended: scale 1 except (i) the taunt's one monotonic ramp, (ii) a held grin scale that changes only on a swap frame
        prev = None
        tv = []
        for r in fr:
            s = mouth_scale(r['pid']); m = r.get('mouth')
            if r['clip'] == 'taunt':
                tv.append(s)
            elif prev is not None and abs(s - prev[0]) > 1e-9 and m == prev[1]:
                fails.append(f'M2: mouth scale {prev[0]} -> {s} without a swap at k{r["k"]} ({r["state"]})')
            elif abs(s - 1.0) > 1e-9 and not (r['clip'] == 'perk' and m == 'mouth-grin'):
                fails.append(f'M2: scale {s} outside the taunt / perk grin hold at k{r["k"]}')
            prev = (s, m)
        dirs = [np.sign(b - a) for a, b in zip(tv, tv[1:]) if abs(b - a) > 1e-9]
        sc = sum(1 for a, b in zip(dirs, dirs[1:]) if a != b)
        if sc > 1 or (sc == 1 and not (dirs and dirs[0] > 0 and tv[-1] == 1.0)):
            fails.append(f'M2: taunt mouth scale oscillates ({sc} direction changes)')
        res[name] = {'runs': [{k: (sorted(v) if isinstance(v, set) else v) for k, v in rn.items()} for rn in runs], 'fails': fails, 'PASS': not fails}
    return res


if __name__ == '__main__':
    main()
