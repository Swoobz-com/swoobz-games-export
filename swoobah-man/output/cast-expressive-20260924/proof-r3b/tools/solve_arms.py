"""PROOF ROUND 3 · solve the side-walk arm keys and the tip flick centre BY MEASUREMENT in the real leaned walk (spec v4 §1.1 / §1.2;
plateotty's caveats 1-3). Every candidate stays INSIDE the spec bounds (A10; tip keys <= +5 deg, flick amplitude +-5 kept, same wf / lag /
ease in both halves). Each candidate = the 16 side-walk frames rendered RAW from a scratch Spine doc (write_rigs.anim_entry, the export
path) with per-slot coverage, measured with metrics.py.
Selection (written to build/arm-keys.json with every candidate's numbers):
  tip_c : the value closest to the spec (0) whose walk P max <= 4.75 px and exposed max <= 9.75 px2 (0.25 margin under the HARD B1 / B2
          bounds, because the other clips compose the tip with their own keys), T1 mean 3.0-4.0 preferred;
  near  : A1 (peak C on W1 +- 2 wf) >= 2.0 with A5-A8 holding on all 16 frames, closest to the spec keys; if none -> STOP (P7 needed);
  far   : A2 peak C on W3 +- 2 wf in 1.0-2.0 and <= A1 - 0.5 with A9 holding; if no candidate reaches 1.0, the most visible legal one
          (TARGET MISS, reported, never forced past the bounds).
usage: python solve_arms.py <tmp>
"""
import json, sys, subprocess, itertools
from pathlib import Path
import anim as A
import anim_r3 as R
import write_rigs as WR
import metrics as M

HERE = Path(__file__).resolve().parent
PROOF = HERE.parent
TMP = Path(sys.argv[1])
UNIT = 12 * 45 / 55
CANVAS = {'W': 100, 'H': 96, 'rx': 50, 'ry': 80}


def walk_recs():
    out = {}
    for wf in range(16):
        ch = R.cap_tip(R.side_walk(wf))
        out[wf] = {'skin': 'side', 'ch': {b: [round(v, 4) for v in c] for b, c in ch.items()}, 'draw': [], 'deform': None, 'att': {}, 'ground': 'walk'}
    return out


def main():
    doc = json.loads((PROOF / 'rigs' / 'thief' / 'thief-structure.json').read_text())
    si = {s['name']: i for i, s in enumerate(doc['slots'])}
    walk = json.loads((PROOF / 'build' / 'ground-walk.json').read_text()) if (PROOF / 'build' / 'ground-walk.json').exists() else {'L_walk_rows': 0}
    lift = walk['L_walk_rows'] * WR.ROW_RIG
    spec = dict(R.ARM_SPEC)
    cands = {}
    for c in (0.0, -1.0, -2.0, -3.0, -4.0, -5.0):
        cands[f'tip{c:+.0f}'] = {'tip_c': c}
    for rf, tf in itertools.product((-45.0, -47.5, -50.0), (2.8, 3.0, 3.2)):
        cands[f'near{rf:+.1f}_{tf:.1f}'] = {'near_rf': rf, 'near_tf_px': tf}
    for rf, tf in itertools.product((-40.0, -42.5, -45.0), (2.4, 2.6, 2.8)):
        cands[f'far{rf:+.1f}_{tf:.1f}'] = {'far_rf': rf, 'far_tf_px': tf}
    anims, poses = {'setup': {'bones': {}}}, []
    for tag, over in cands.items():
        R.set_keys(dict(spec, **over))
        for wf, rec in walk_recs().items():
            anims[f'p_{tag}_{wf}'] = WR.anim_entry(rec, 'thief', si, lift, 0)
            poses.append({'pid': f'{tag}_{wf}', 'skin': 'side'})
    R.set_keys(spec)
    doc['animations'] = anims
    dp = TMP / 'solve_arms.json'; dp.write_text(json.dumps(doc))
    out = TMP / 'solve_arms'
    job = {'name': 'solve_arms', 'rig': 'thief', 'json': str(dp), 'images': str(PROOF / 'rigs' / 'thief' / 'images'), 'unit': UNIT, 'SS': 12,
           'canvas': CANVAS, 'out': str(out), 'mode': 'render', 'bits': True, 'poses': poses}
    (TMP / 'job_solve_arms.json').write_text(json.dumps(job))
    r = subprocess.run(['node', str(HERE / 'render_frames.mjs'), str(TMP / 'job_solve_arms.json')])
    if r.returncode:
        raise SystemExit(f'render rc {r.returncode}')
    b = M.Batch(out)
    res = {}
    for tag in cands:
        rows = []
        for wf in range(16):
            k = f'{tag}_{wf}'
            rows.append({'wf': wf, 'tip': M.tip_metrics(b, k), 'arm': M.arm_metrics(b, k), 'ground': M.ground(b, k)})
        res[tag] = rows
    table = {}
    for tag, rows in res.items():
        P = [x['tip']['P'] for x in rows]; E = [x['tip']['exposed_px2'] for x in rows]
        nC = [x['arm']['near']['C'] for x in rows]
        near_hard = all(x['arm']['near']['root_cover_share'] >= 0.9999 and x['arm']['near']['covered_share'] >= 0.75 and
                        x['arm']['near']['C'] <= 3.5 and x['arm']['near']['exposed_px2'] <= 14.0 and
                        len(x['arm']['near']['neck_runs_px']) <= 1 and all(v >= 3.0 for v in x['arm']['near']['neck_runs_px']) for x in rows)
        fC = [x['arm']['far']['C'] for x in rows]
        far_rows = [x['arm']['far'] for x in rows]
        a9 = True
        for x, f in zip(rows, far_rows):
            comps = f['components']
            if comps:
                if not (6 <= x['wf'] <= 10): a9 = False
                if len(comps) != 1 or comps[0]['area_px2'] > 8.0 or comps[0]['attach_px'] < 2.0 or comps[0]['rear']: a9 = False
        table[tag] = {'P_max': max(P), 'P_mean': round(sum(P) / 16, 3), 'P_min': min(P), 'tip_exposed_max': max(E),
                      'A1_near_peak_C_W1pm2': max(nC[w] for w in (14, 15, 0, 1, 2)), 'near_C_per_wf': nC, 'near_A5_A8_all_frames': near_hard,
                      'A2_far_peak_C_W3pm2': max(fC[w] for w in (6, 7, 8, 9, 10)), 'far_C_per_wf': fC, 'far_A9': a9,
                      'far_exposed_max': max(f['exposed_px2'] for f in far_rows),
                      'ground_below_a64_max': max(x['ground']['below_a64'] for x in rows)}
    # ---- selection
    tips = [t for t in cands if t.startswith('tip')]
    ok = [t for t in tips if table[t]['P_max'] <= 4.75 and table[t]['tip_exposed_max'] <= 9.75]
    pick_tip = max(ok, key=lambda t: cands[t]['tip_c']) if ok else None
    nears = [t for t in cands if t.startswith('near')]
    dist = lambda t, ks: sum(abs(cands[t][k] - spec[k]) / {'near_rf': 5.0, 'near_tf_px': 0.4, 'far_rf': 5.0, 'far_tf_px': 0.4}[k] for k in ks)
    okn = [t for t in nears if table[t]['A1_near_peak_C_W1pm2'] >= 2.0 and table[t]['near_A5_A8_all_frames']]
    pick_near = min(okn, key=lambda t: dist(t, ('near_rf', 'near_tf_px'))) if okn else None
    fars = [t for t in cands if t.startswith('far')]
    a1 = table[pick_near]['A1_near_peak_C_W1pm2'] if pick_near else 0.0
    okf = [t for t in fars if table[t]['far_A9'] and 1.0 <= table[t]['A2_far_peak_C_W3pm2'] <= 2.0 and table[t]['A2_far_peak_C_W3pm2'] <= a1 - 0.5]
    if okf:
        pick_far, far_note = min(okf, key=lambda t: dist(t, ('far_rf', 'far_tf_px'))), 'A2 met'
    else:
        legal = [t for t in fars if table[t]['far_A9']]
        pick_far = max(legal, key=lambda t: table[t]['A2_far_peak_C_W3pm2']) if legal else None
        far_note = 'A2 TARGET MISS inside the A10 bounds: the most visible legal candidate is kept (reported, not forced)'
    keys = dict(spec)
    if pick_tip: keys.update(cands[pick_tip])
    if pick_near: keys.update(cands[pick_near])
    if pick_far: keys.update(cands[pick_far])
    rep = {'keys': keys, 'picked': {'tip': pick_tip, 'near': pick_near, 'far': pick_far, 'far_note': far_note,
                                   'near_note': 'A1 met inside A10' if pick_near else 'A1 NOT REACHABLE inside A10: STOP, P7 needed'},
           'spec_keys': spec, 'bounds_A10': R.A10, 'candidates': {t: dict(cands[t], **table[t]) for t in cands},
           'instrument': 'metrics.py on render_frames.mjs RAW renders of the 16 side-walk frames (12 px / game px), per-slot coverage alpha >= 128'}
    (PROOF / 'build' / 'arm-keys.json').write_text(json.dumps(rep, indent=1))
    for t in cands:
        x = table[t]
        print(t, 'P max/mean/min', x['P_max'], x['P_mean'], x['P_min'], 'tipexp', x['tip_exposed_max'], '| A1', x['A1_near_peak_C_W1pm2'], x['near_A5_A8_all_frames'],
              '| A2', x['A2_far_peak_C_W3pm2'], x['far_A9'], x['far_exposed_max'])
    print('PICK', rep['picked'])


if __name__ == '__main__':
    main()
