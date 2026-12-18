"""gateotty: input-frame law by MY counterfactual PIXELS. For every event (my events.json): compose the event-on run and its counterfactual run
frame by frame at game size (1x) and find the first frame whose pixels differ.
Frame = MY render of the frame's pose (the SHOWN render: maker's ground post-pass replayed), mirrored about the root if flip, placed at the
root position x vs (vs = 22.5 / 34.396: board-wide median cellPx; the maker uses the lane median, which moves nothing but sub-px phase),
at 12x sub-pixel precision, then box-averaged to 1x (premultiplied), uint8. Compared in a common window.
Thresholds swept: max |d| > 0, > 2, > 8 (0..255). Frames with the same pid, flip and root are identical by construction (not composed).
usage: python events_px.py <gv_r2 dir>"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image
W = Path(sys.argv[1]); OUT = Path(__file__).resolve().parents[1] / 'data'; SS = 12
VS = 22.5 / 34.396
RUNS = json.loads((W / 'cf' / 'runs.json').read_text()); EV = json.loads((W / 'cf' / 'events.json').read_text())
_c = {}
def img(rig, pid):
    k = (rig, pid)
    if k not in _c:
        D = W / 'render' / f'{rig}-ship'
        if not (D / f'{pid}.png').exists(): D = W / 'render' / f'{rig}-ext'
        a = np.asarray(Image.open(D / f'{pid}.png').convert('RGBA')).astype(np.float32)
        a[..., :3] *= a[..., 3:4] / 255.0
        _c[k] = a
        if len(_c) > 60: _c.pop(next(iter(_c)))
    return _c[k]
def frame(rig, r, origin):
    a = img(rig, r['pid'])
    if r['flip']: a = a[:, ::-1]
    H, Wd = a.shape[:2]; RX, RY = Wd // 2, 92 * SS
    ox = int(round((r['pos'][0] - origin[0]) * VS * SS)) - RX; oy = int(round((r['pos'][1] - origin[1]) * VS * SS)) - RY
    # place into a 12x-aligned patch
    gx0, gy0 = (ox // SS), (oy // SS); px, py = ox - gx0 * SS, oy - gy0 * SS
    Hp, Wp = ((H + py) // SS + 1) * SS, ((Wd + px) // SS + 1) * SS
    P = np.zeros((Hp, Wp, 4), np.float32); P[py:py + H, px:px + Wd] = a
    g = P.reshape(Hp // SS, SS, Wp // SS, SS, 4).mean((1, 3))
    return gx0, gy0, np.round(g).astype(np.int16)
def diff(f1, f2):
    x0, y0 = min(f1[0], f2[0]), min(f1[1], f2[1])
    x1 = max(f1[0] + f1[2].shape[1], f2[0] + f2[2].shape[1]); y1 = max(f1[1] + f1[2].shape[0], f2[1] + f2[2].shape[0])
    A = np.zeros((y1 - y0, x1 - x0, 4), np.int16); B = A.copy()
    A[f1[1] - y0:f1[1] - y0 + f1[2].shape[0], f1[0] - x0:f1[0] - x0 + f1[2].shape[1]] = f1[2]
    B[f2[1] - y0:f2[1] - y0 + f2[2].shape[0], f2[0] - x0:f2[0] - x0 + f2[2].shape[1]] = f2[2]
    return int(np.abs(A - B).max())
rows = []
for clip, ev, det, k, cfname, mode in EV:
    rig = 'cyan' if clip.startswith(('cyan', 'I-12', 'I-13', 'I-14')) else 'thief'
    act = RUNS[f'{clip}|act'] if mode == 'full' else RUNS[f'{clip}|la_off']
    cf = RUNS[cfname]; origin = act[0]['pos']
    first = {0: None, 2: None, 8: None}; data_first = None; before = []
    for j in range(min(len(act), len(cf))):
        a, b = act[j], cf[j]
        same_data = a['pid'] == b['pid'] and a['flip'] == b['flip'] and a['pos'] == b['pos']
        if not same_data and data_first is None: data_first = j
        if same_data: continue
        d = diff(frame(rig, a, origin), frame(rig, b, origin))
        for t in first:
            if first[t] is None and d > t: first[t] = j
        if j < k and d > 0: before.append((j, d))
        if all(v is not None for v in first.values()): break
    rows.append({'clip': clip, 'event': ev, 'detail': det, 'event_frame': k, 'first_px_change_gt0': first[0], 'gt2': first[2], 'gt8': first[8],
                 'first_data_change': data_first, 'px_change_before_event': before[:5], 'compare': 'LA off in both runs' if mode != 'full' else 'as shown'})
    r = rows[-1]; print(f"{clip:28s} {ev:12s} {det:8s} event k{k:4d}  first px change >0/>2/>8: {r['first_px_change_gt0']}/{r['gt2']}/{r['gt8']}  data {data_first}")
# look-ahead lead: first LA frame -> turn-cell frame, per act run
lead = {}
for n, fr in RUNS.items():
    if not n.endswith('|act') or n.startswith(('cyan', 'I-12', 'I-13', 'I-14')): continue
    las = [r['k'] for r in fr if '+LA-' in r['state']]
    tk = [r['k'] for r in fr if any(e[0] == 'turn' for e in r['events'])]
    if las:
        tt = [x for x in tk if x > las[0]]
        if not tt:
            lead[n[:-4]] = {'la_first': las[0], 'la_last': las[-1], 'turn_frame': None, 'note': 'want cancelled: no turn'}; continue
        t = tt[0]
        lead[n[:-4]] = {'la_first': las[0], 'la_last': las[-1], 'turn_frame': t, 'lead_frames': t - las[0], 'lead_ms_displayed': round((t - las[0]) * 1000 / 60, 1),
                        'head_shown_after_turn_cell': any(r['k'] >= t and '+LA-' in r['state'] for r in fr)}
(OUT / 'events_px.json').write_text(json.dumps({'rows': rows, 'la_lead': lead}, indent=1))
print(json.dumps(lead, indent=0))
