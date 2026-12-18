"""gateotty delta: rest composite NEW vs PREV (8-bit), per gun, classified by layer (shadow support in either rig, barrel, footprint)."""
import json, os, sys
import numpy as np
W_ = os.environ['DELTA']
q8 = lambda x: np.round(np.clip(x, 0, 1) * 255).astype(np.int16)
res = {}
for g in ('bl', 'br', 'phone'):
    wn = json.load(open(os.path.join(W_, 'new', 'numbers_cannon_seq.json')))[g]['window']; wp = json.load(open(os.path.join(W_, 'prev', 'numbers_cannon_seq.json')))[g]['window']
    a = np.load(os.path.join(W_, 'new', f'rest_{g}.npy')); b = np.load(os.path.join(W_, 'prev', f'rest_{g}.npy'))
    x0, y0 = max(wn[0], wp[0]), max(wn[1], wp[1]); x1, y1 = min(wn[0] + wn[2], wp[0] + wp[2]), min(wn[1] + wn[3], wp[1] + wp[3])
    A = a[y0 - wn[1]:y1 - wn[1], x0 - wn[0]:x1 - wn[0]]; B = b[y0 - wp[1]:y1 - wp[1], x0 - wp[0]:x1 - wp[0]]
    d = np.abs(q8(A) - q8(B)).max(-1)
    res[g] = {'common_window': [x0, y0, x1 - x0, y1 - y0], 'px_changed_ge1': int((d >= 1).sum()), 'px_changed_gt2': int((d > 2).sum()), 'max_lsb': int(d.max())}
    np.save(os.path.join(W_, f'restdelta_{g}.npy'), d)
json.dump(res, open(os.path.join(W_, 'numbers_restdelta.json'), 'w'), indent=1); print(json.dumps(res))
