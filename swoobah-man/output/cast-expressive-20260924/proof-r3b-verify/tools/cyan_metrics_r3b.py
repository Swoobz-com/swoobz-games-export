"""gateotty proof-r3 cyan: per pose (my raw renders of the EXPORT json at cyan_px_per_rig = 0.5, SS 12) + lanes.
height a>=128 · islands a>=64/128 · holes · clip (x -30..30, up 56, down 4) · pupil off eye, eye off dome (body|bottom-wave|body-skirt), mouth off
dome at texel a>=64 (hi-res px) · mouth attachment + mouth bone scale from the POSED skeleton · mouth area at 1x (mouth slot on top at a>=128,
box coverage >= 0.5, 5 phases). Z1 rest height, Z2 H_rest at 24 px/rig, Z4 per-frame heights of cyan-main, M-e sequence rules.
usage: cyan_metrics.py <scratch>"""
import json, sys, collections
from pathlib import Path
import numpy as np
from scipy import ndimage as ndi
sys.path.insert(0, str(Path(__file__).parent)); from vlib import RD, components
S = Path(sys.argv[1]); CAST = Path(__file__).resolve().parents[2]; OUT = CAST / 'proof-r3b-verify' / 'data'
TL = json.loads((CAST / 'proof-r3b' / 'build' / 'timeline.json').read_text()); REST = json.loads((CAST / 'proof-r3b' / 'build' / 'rest-pids.json').read_text())
BOX = (-30, 30, 56, 4); PH = [(0, 0), (6, 0), (0, 6), (6, 6), (3, 9)]
def pose_metrics(D):
    res = {}
    for key, r in D.rec.items():
        a = D.alpha(key); b128, b64, top, fl = D.bits(key); SS = D.SS; m = {'skin': r['skin'], 'mouth_att': r['atts'].get('mouth')}
        ys = np.nonzero((a >= 128).any(1))[0]; m['height_a128'] = round((np.ptp(ys) + 1) / SS, 4)
        for th in (64, 128):
            lab, n, sz = components(a >= th); m[f'islands_a{th}_px2'] = round(float(sz.sum() - sz.max()) / SS ** 2, 4) if n > 1 else 0.0
        mk = a >= 128; hl = ndi.binary_fill_holes(mk) & ~mk; lab, n = ndi.label(hl)
        m['hole_max'] = round(float(ndi.sum(hl, lab, range(1, n + 1)).max()) / SS ** 2, 4) if n else 0.0
        o = a >= 26; x0, x1 = int(D.RX + BOX[0] * SS), int(D.RX + BOX[1] * SS); y0, y1 = int(D.RY - BOX[2] * SS), int(D.RY + BOX[3] * SS)
        o[max(0, y0):y1, max(0, x0):x1] = False; m['clip_px2'] = round(float(o.sum()) / SS ** 2, 4)
        if r['skin'] != 'back':
            for tag, b in (('128', b128), ('64', b64)):
                pup, eye, dome = D.m(b, ['pupil-L', 'pupil-R']), D.m(b, ['eye-L', 'eye-R']), D.m(b, ['body', 'bottom-wave', 'body-skirt'])
                m[f'pupil_off_eye_{tag}'] = round(float((pup & ~eye).sum()) / SS ** 2, 4); m[f'eye_off_dome_{tag}'] = round(float((eye & ~dome).sum()) / SS ** 2, 4)
                m[f'mouth_off_dome_{tag}_hires'] = int((D.m(b, ['mouth']) & ~dome).sum())
            mo = (D.m(b128, ['mouth']) & (top == D.sidx['mouth'])).astype(float); ar = []
            for ph in PH:
                x = mo[ph[1]:, ph[0]:]; H2, W2 = x.shape[0] // SS, x.shape[1] // SS
                g = x[:H2 * SS, :W2 * SS].reshape(H2, SS, W2, SS).mean((1, 3)) >= 0.5
                yy, xx = np.nonzero(g); ar.append([int(g.sum()), int(np.ptp(xx) + 1) if len(xx) else 0, int(np.ptp(yy) + 1) if len(yy) else 0])
            m['mouth_1x'] = ar
        b = r['bones'].get('mouth')
        if b: m['mouth_scale'] = [round(b[9], 5), round(b[10], 5)]
        res[key] = m
    return res
P = pose_metrics(RD(S / 'r' / 'cyan-ex')); PI = {}
R = {}
hi = RD(S / 'r' / 'cyan-hi'); H = {}
for k in hi.rec:
    a = hi.alpha(k); ys = np.nonzero((a >= 128).any(1))[0]; H[k] = (np.ptp(ys) + 1) / 24.0
R['Z2_H_rest_rig_units_24px_per_rig'] = {k: round(v, 4) for k, v in H.items()}
R['Z2_vs_maker_90.0_pct'] = round(abs(H['rest_F'] - 90.0) / 90.0 * 100, 4)
R['Z1_front_rest_height_px'] = P[REST['cyan']['F']]['height_a128']; R['Z6_side_back_rest_px'] = [P[REST['cyan']['S']]['height_a128'], P[REST['cyan']['B']]['height_a128']]
R['Z1_from_hi_res'] = round(H['rest_F'] * 0.5, 4)
lanes = {f'{ln} | {pn}': fr for ln, v in TL.items() for pn, fr in v['panels'].items() if fr[0]['rig'] == 'cyan'}
hts = [P[r['pid']]['height_a128'] for r in lanes['cyan-main | R3b']]
R['Z4_cyan_main'] = {'min': float(min(hts)), 'max': float(max(hts)), 'PASS': bool(min(hts) <= 43.5 and max(hts) >= 46.5)}
R['Z4_control_normalised'] = {'min': 45.0, 'max': 45.0, 'fails_as_required': bool(not (45.0 <= 43.5 and 45.0 >= 46.5))}
allp = [P[p] for p in P if P[p]['skin'] != 'back']
for k in ('pupil_off_eye_128', 'pupil_off_eye_64', 'eye_off_dome_128', 'eye_off_dome_64', 'mouth_off_dome_64_hires', 'mouth_off_dome_128_hires'):
    R[f'export_max_{k}'] = max(m[k] for m in allp)
R['export_islands_a64_max'] = max(m['islands_a64_px2'] for m in P.values()); R['export_islands_a128_max'] = max(m['islands_a128_px2'] for m in P.values())
R['export_hole_max'] = max(m['hole_max'] for m in P.values()); R['export_clip_max'] = max(m['clip_px2'] for m in P.values())
TA = REST['cyan_side_taunt']
R['side_taunt_f0_f37'] = [{'f': i, 'pid': p, 'eye_off_dome_128_px2': P[p]['eye_off_dome_128'], 'eye_off_dome_64_px2': P[p]['eye_off_dome_64'], 'pupil_off_eye_128': P[p]['pupil_off_eye_128'],
    'mouth_off_dome_64_hires': P[p]['mouth_off_dome_64_hires'], 'mouth_att': P[p]['mouth_att']} for i, p in enumerate(TA)]
R['side_taunt_eye_off_dome_max_128'] = max(x['eye_off_dome_128_px2'] for x in R['side_taunt_f0_f37'])
R['side_taunt_eye_off_dome_max_64'] = max(x['eye_off_dome_64_px2'] for x in R['side_taunt_f0_f37'])
# mouth sequence per lane (posed skeleton)
seq = {}
for ln, fr in lanes.items():
    runs = []; fails = []
    prev = None
    for r in fr:
        m = P[r['pid']]; cur = (m['mouth_att'], tuple(m.get('mouth_scale') or [1, 1]))
        if prev is not None and cur != prev:
            if cur[1] != prev[1] and cur[0] == prev[0]:
                # scale change without a swap: only the taunt ramp may do this, monotonic up
                if not (cur[0] == 'mouth-grin' and cur[1][0] > prev[1][0] and 'taunt' in r['state']): fails.append((r['k'], r['state'], prev, cur))
        if runs and runs[-1][0] == cur[0] and (cur[1] == runs[-1][2] or cur[0] == 'mouth-grin' and 'taunt' in r['state']):
            runs[-1][1] += 1; runs[-1][2] = cur[1]
        else:
            runs.append([cur[0], 1, cur[1], r['k'], r['state']])
        prev = cur
    seq[ln] = {'runs': [[a, round(n * 1000 / 60, 1), list(s), k, st] for a, n, s, k, st in runs], 'M2_fails': fails}
R['mouth_sequences'] = seq
face = json.loads((CAST / 'proof-r3b' / 'build' / 'face-card-poses.json').read_text())['cyan']
R['mouth_face_card'] = {f['label']: (P.get(f['pid']) or PI.get(f['pid']) or {}).get('mouth_1x') for f in face}
R['mouth_face_card_scale'] = {f['label']: (P.get(f['pid']) or PI.get(f['pid']) or {}).get('mouth_scale') for f in face}
(OUT / 'cyan_gates.json').write_text(json.dumps(R, indent=1, default=lambda o: o.item() if hasattr(o, 'item') else str(o)))
json.dump(P, open(S / 'cm_ex.json', 'w'))
print(json.dumps({k: v for k, v in R.items() if k not in ('mouth_sequences',)}, indent=0)[:6000])
for ln, v in seq.items(): print(ln, v['M2_fails'][:3], [x[:3] for x in v['runs']][:14])
