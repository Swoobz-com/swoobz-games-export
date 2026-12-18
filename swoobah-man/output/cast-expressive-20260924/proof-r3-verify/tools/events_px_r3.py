"""gateotty proof-r3: input law, LA lead and LA body identity by MY counterfactual PIXELS.
Frame = MY raw render of the frame's pose (thief-ex = the export json; thief-cfx = cf-only poses from the EXT doc), mirrored about the root if
flip, placed at the root position x VS (22.5 / 34.396 game px per board px) at 12x sub-px precision, box-averaged to 1x (premultiplied), uint8.
First changed frame = first k where max |d| over the union window > 0 / > 2 / > 8 (0..255).
LA lead (per lane): act (LA on) vs la_off: first / last differing frame; turn frame = the LA-off run's first pixel change vs the straight-lane
LA-off counterfactual. Lead = k_turn - k_LA(px). Body identity: body-only renders (head slots hidden) of every act/off pid pair, max |d| on
the hi-res frame. Must-fail control: thief-main with LA_MAX_LEAD 9. usage: events_px_r3.py <scratch>"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image
S = Path(sys.argv[1]); CAST = Path(__file__).resolve().parents[2]; OUT = CAST / 'proof-r3-verify' / 'data'; SS = 12
VS = 22.5 / 34.396
RUNS = json.loads((S / 'cf' / 'runs.json').read_text()); EV = json.loads((S / 'cf' / 'events.json').read_text())
st = json.loads((S / 'r' / 'thief-ex' / 'stats.json').read_text()); RX, RY = st['RX'], st['RY']
_c = {}
def img(pid, d=None):
    if (pid, d) not in _c:
        if d is None:
            p = S / 'r' / 'thief-ex' / f'{pid}.png'
            if not p.exists(): p = S / 'r' / 'thief-cfx' / f'{pid}.png'
        else:
            p = S / 'r' / d / f'{pid}.png'
        a = np.asarray(Image.open(p).convert('RGBA')).astype(np.float32); a[..., :3] *= a[..., 3:4] / 255.0
        _c[(pid, d)] = a
        if len(_c) > 80: _c.pop(next(iter(_c)))
    return _c[(pid, d)]
def frame(r, origin):
    a = img(r['pid'])
    if r['flip']: a = a[:, ::-1]; rx = a.shape[1] - RX
    else: rx = RX
    ox = int(round((r['pos'][0] - origin[0]) * VS * SS)) - rx; oy = int(round((r['pos'][1] - origin[1]) * VS * SS)) - RY
    gx0, gy0 = ox // SS, oy // SS; px, py = ox - gx0 * SS, oy - gy0 * SS
    H, Wd = a.shape[:2]; Hp, Wp = ((H + py) // SS + 1) * SS, ((Wd + px) // SS + 1) * SS
    P = np.zeros((Hp, Wp, 4), np.float32); P[py:py + H, px:px + Wd] = a
    return gx0, gy0, np.round(P.reshape(Hp // SS, SS, Wp // SS, SS, 4).mean((1, 3))).astype(np.int16)
def diff(f1, f2):
    x0, y0 = min(f1[0], f2[0]), min(f1[1], f2[1])
    x1 = max(f1[0] + f1[2].shape[1], f2[0] + f2[2].shape[1]); y1 = max(f1[1] + f1[2].shape[0], f2[1] + f2[2].shape[0])
    A = np.zeros((y1 - y0, x1 - x0, 4), np.int16); B = A.copy()
    A[f1[1] - y0:f1[1] - y0 + f1[2].shape[0], f1[0] - x0:f1[0] - x0 + f1[2].shape[1]] = f1[2]
    B[f2[1] - y0:f2[1] - y0 + f2[2].shape[0], f2[0] - x0:f2[0] - x0 + f2[2].shape[1]] = f2[2]
    return int(np.abs(A - B).max())
def first_changes(A, B, upto):
    origin = A[0]['pos']; first = {0: None, 2: None, 8: None}; per = []
    for j in range(min(len(A), len(B), upto)):
        a, b = A[j], B[j]
        d = 0 if (a['pid'] == b['pid'] and a['flip'] == b['flip'] and a['pos'] == b['pos']) else diff(frame(a, origin), frame(b, origin))
        per.append(d)
        for t in first:
            if first[t] is None and d > t: first[t] = j
    return first, per
# ---------------- LA lead per lane, from pixels
la = {}
for name in [n[:-4] for n in RUNS if n.endswith('|act')] + ['thief-main|ctl']:
    A = RUNS[f'{name}|act'] if not name.endswith('|ctl') else RUNS['thief-main|ctl_lead9']
    base = name.replace('|ctl', '')
    OFF = RUNS[f'{base}|la_off']
    _, per = first_changes(A, OFF, len(A))
    ks = [k for k, d in enumerate(per) if d > 0]
    runs_, cur = [], None
    for k in ks:
        if cur and k == cur[1] + 1: cur[1] = k
        else: cur = [k, k]; runs_.append(cur)
    wants = [r['k'] for r in A for e in r['events'] if e[0] == 'want']
    turns_px = []
    for n2 in [n for n in RUNS if n.startswith(base + '|cf_straight@') and n.endswith('|la_off')]:
        f, _ = first_changes(OFF, RUNS[n2], len(OFF)); turns_px.append(f[0])
    rows = []
    for a0, a1 in runs_:
        kt = min([t for t in turns_px if t is not None and t > a1] or [None]) if turns_px else None
        if kt is None:   # I-15 lanes: the want's own junction frame from the data (cancelled lane has no turn)
            kt = next((r['k'] for r in A if any(e[0] == 'turn' for e in r['events']) and r['k'] > a1), None)
        kw = max([w for w in wants if w <= a0] or [None]) if wants else None
        rows.append({'k_want': kw, 'k_LA_px': a0, 'last_LA_px': a1, 'k_turn_px': kt, 'lead': (kt - a0) if kt is not None else None,
                     'ends_before_turn': kt is None or a1 < kt, 'PASS': kt is not None and 2 <= kt - a0 <= 8 and (kw is None or a0 >= kw) and a1 == kt - 1})
    la[name] = {'rows': rows, 'turn_frames_px': turns_px}
# ---------------- body identity
bi = {}
for name in [n[:-4] for n in RUNS if n.endswith('|act')]:
    A, OFF = RUNS[f'{name}|act'], RUNS[f'{name}|la_off']; mx, pairs, pos_same = 0, 0, True
    for a, b in zip(A, OFF):
        if a['pos'] != b['pos'] or a['flip'] != b['flip'] or a['wf'] != b['wf']: pos_same = False
        if a['pid'] != b['pid']:
            pairs += 1; mx = max(mx, int(np.abs(img(a['pid'], 'thief-body') - img(b['pid'], 'thief-body')).max()))
    bi[name] = {'pairs': pairs, 'body_only_max_abs_diff': mx, 'root_wf_flip_identical': pos_same}
# ---------------- events
ev = []
lead_by_lane = {k: v['rows'] for k, v in la.items()}
for clip, e, det, k, cfn, mode in EV:
    A = RUNS[f'{clip}|act'] if mode == 'act' else RUNS[f'{clip}|la_off']
    f, per = first_changes(A, RUNS[cfn], k + 25)
    exp = k
    if e == 'want' and det.startswith('corner'):
        row = next((r for r in lead_by_lane[clip] if r['k_want'] == k), None)
        exp = row['k_LA_px'] if row else None      # blocked LA: the turn is the first change
        if exp is None:
            exp = next((t for t in la[clip]['turn_frames_px'] if t is not None and t >= k), None)
    elif e == 'want' and clip.startswith('I-15'):
        row = next((r for r in lead_by_lane[clip] if r['k_want'] == k), None); exp = row['k_LA_px'] if row else k
    ev.append({'clip': clip, 'event': e, 'detail': det, 'k': k, 'expected': exp, 'first_px_gt0': f[0], 'first_px_gt2': f[2], 'first_px_gt8': f[8],
               'd_at_expected': per[exp] if exp is not None and exp < len(per) else None, 'PASS': f[0] == exp})
res = {'la_lead_px': la, 'body_identity': bi, 'events': ev, 'events_pass': sum(x['PASS'] for x in ev), 'events_n': len(ev)}
(OUT / 'events_la_px.json').write_text(json.dumps(res, indent=1))
for n, v in la.items(): print('LA', n, v['rows'], 'turn px', v['turn_frames_px'])
for n, v in bi.items(): print('BODY', n, v)
for x in ev:
    if not x['PASS']: print('EVENT FAIL', x)
print('events', res['events_pass'], '/', res['events_n'])
