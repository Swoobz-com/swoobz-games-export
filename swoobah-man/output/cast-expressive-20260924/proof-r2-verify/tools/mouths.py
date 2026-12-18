"""gateotty: cyan mouth rules M1-M5 (v3 §2.1, hard) read from the RIG, not from the timeline's mouth field: per frame, the mouth attachment
and the mouth bone scale come from the posed skeleton of the frame's pose (render_r2v.mjs), and the mouth slot's pixel area from my rasterizer
(texel alpha >= 128) confirms what is drawn. 60 fps display frames; 267 ms = 16 frames; the o <= 5 f @30 = 10 frames.
usage: python mouths.py <gv_r2 dir>"""
import json, sys, gzip
from pathlib import Path
import numpy as np
W = Path(sys.argv[1]); OUT = Path(__file__).resolve().parents[1] / 'data'; SS = 12
RUNS = json.loads((W / 'cf' / 'runs.json').read_text())
recs = {}; area = {}
for part in ('ship', 'ext'):
    D = W / 'render' / f'cyan-{part}'; st = json.loads((D / 'stats.json').read_text()); mi = st['slots'].index('mouth'); N = st['W'] * st['H']
    for k, r in st['rec'].items():
        if '__' in k: continue
        recs[k] = r
        b = np.frombuffer(gzip.decompress((D / f'{k}__bits.gz').read_bytes())[:4 * N], np.uint32)
        area[k] = round(float((((b >> np.uint32(mi)) & 1) > 0).sum()) / SS ** 2, 2)
out = {}
for clip in ('cyan-main', 'I-12', 'I-13', 'I-14'):
    fr = RUNS[f'{clip}|act']; n = len(fr)
    seq = [(r['k'], recs[r['pid']]['mouth']['att'], recs[r['pid']]['mouth']['sx'], recs[r['pid']]['mouth']['sy'], r['clip'], r['view'], area[r['pid']], r['state']) for r in fr]
    runs = []
    for k, att, sx, sy, cl, v, ar, stt in seq:
        if runs and runs[-1]['att'] == att: runs[-1]['k1'] = k; runs[-1]['n'] += 1; runs[-1]['area'].add(ar)
        else: runs.append({'att': att, 'k0': k, 'k1': k, 'n': 1, 'clip_at_start': cl, 'clip_before': seq[k - 1][4] if k else None, 'area': {ar}})
    fails = []
    for i, r in enumerate(runs):
        censored = r['k1'] == n - 1
        r['ms'] = round(r['n'] * 1000 / 60, 1); r['area'] = sorted(r['area'])
        if r['att'] not in ('mouth-smile', 'mouth-grin', 'mouth-o'):
            if not all(seq[k][5] == 'B' for k in range(r['k0'], r['k1'] + 1)): fails.append(f"M1 {r['att']} shown k{r['k0']}-{r['k1']}")
        if r['att'] in ('mouth-smile', 'mouth-grin') and r['n'] < 16 and not censored:
            interrupt = r['clip_at_start'] == 'perk' and any(e[0] == 'input' for q in fr[r['k0']:r['k1'] + 2] for e in q['events'])
            fails.append(f"M3 {r['att']} held {r['n']} f ({r['ms']} ms) k{r['k0']}-{r['k1']}" + (' [perk interrupted by input: accepted by M5]' if interrupt else ''))
        if r['att'] == 'mouth-o':
            if r['n'] > 10: fails.append(f"M4 o {r['n']} f > 10")
            nx = runs[i + 1] if i + 1 < len(runs) else None
            if not nx or nx['att'] not in ('mouth-smile', 'mouth-grin') or (nx['n'] < 16 and nx['k1'] != n - 1): fails.append('M4 o not followed by a 267 ms hold')
        if i > 0:
            k = r['k0']; ok = r['clip_at_start'] in ('perk', 'taunt')
            if not ok: fails.append(f"M5 change at k{k} in clip {r['clip_at_start']} (before: {r['clip_before']})")
    # o per clip instance + o->x->o within 1 s
    os_ = [r for r in runs if r['att'] == 'mouth-o']
    for a, b in zip(os_, os_[1:]):
        if b['k0'] - a['k1'] <= 60: fails.append('M4 o->x->o within 1 s')
    # M2: scale 1,1 outside the taunt; one monotonic ramp inside each taunt instance
    sc_out = [(k, sx, sy) for k, att, sx, sy, cl, v, ar, stt in seq if cl != 'taunt' and (abs(sx - 1) > 1e-6 or abs(sy - 1) > 1e-6)]
    if sc_out: fails.append(f'M2 scale != 1 outside the taunt at {sc_out[:3]}')
    t = [(k, sx, sy) for k, att, sx, sy, cl, v, ar, stt in seq if cl == 'taunt']
    rev = 0; ramp = []
    if t:
        vals = [s[1] for s in t]; d = np.sign(np.diff(vals)); d = d[d != 0]
        rev = int((np.diff(d) != 0).sum()) if len(d) > 1 else 0
        ramp = [min(vals), max(vals)]
        up = [(t[i][0], vals[i]) for i in range(len(vals)) if i == 0 or vals[i] != vals[i - 1]]
        out.setdefault(clip, {})['taunt_scale_steps'] = up
        # a reversal is 'back and forth' only if the scale moves back while the SAME shape is shown; a reset on the grin->smile swap is a new shape
        att_at = {s[0]: s[1] for s in seq}
        back = [(t[i][0], vals[i - 1], vals[i]) for i in range(1, len(vals)) if vals[i] < vals[i - 1]]
        same_shape_back = [b_ for b_ in back if att_at[b_[0]] == att_at[b_[0] - 1]]
        out.setdefault(clip, {})['taunt_scale_decreases'] = [(k, a_, b_, att_at[k - 1], att_at[k]) for k, a_, b_ in back]
        if same_shape_back: fails.append(f'M2 taunt mouth scale moves back inside one shape at {same_shape_back}')
    out.setdefault(clip, {}).update({'runs': runs, 'taunt_scale_range': ramp, 'taunt_scale_reversals': rev, 'o_runs': len(os_),
                                     'back_view_mouth_area_max': max([s[6] for s in seq if s[5] == 'B'], default=None), 'fails': fails})
    print(clip, [(r['att'], r['k0'], r['n'], r['ms'], r['clip_at_start'], r['area']) for r in runs], 'taunt', ramp, 'rev', rev, 'FAILS', fails)
(OUT / 'mouths.json').write_text(json.dumps(out, indent=1))
