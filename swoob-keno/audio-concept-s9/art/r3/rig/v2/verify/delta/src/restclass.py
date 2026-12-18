import json, os
import numpy as np
W_ = os.environ['DELTA']; res = {}
for g in ('bl', 'br', 'phone'):
    wn = json.load(open(os.path.join(W_, 'new', 'numbers_cannon_seq.json')))[g]['window']; wp = json.load(open(os.path.join(W_, 'prev', 'numbers_cannon_seq.json')))[g]['window']
    x0, y0 = max(wn[0], wp[0]), max(wn[1], wp[1]); x1, y1 = min(wn[0] + wn[2], wp[0] + wp[2]), min(wn[1] + wn[3], wp[1] + wp[3])
    cut = lambda a, w: a[y0 - w[1]:y1 - w[1], x0 - w[0]:x1 - w[0]]
    N = {k: cut(v, wn) for k, v in np.load(os.path.join(W_, 'new', f'restmasks_{g}.npz')).items()}
    P = {k: cut(v, wp) for k, v in np.load(os.path.join(W_, 'prev', f'restmasks_{g}.npz')).items()}
    d = np.load(os.path.join(W_, f'restdelta_{g}.npy')); ch = d > 2
    fleck = (P['barrel'] > 0) & (N['barrel'] <= 0)
    sh = ((N['shadow'] > 0) | (P['shadow'] > 0)) & ~fleck
    occ = ((N['occluder'] != P['occluder'])) & ~fleck & ~sh
    gun = (N['carriage'] > 1 / 255) | (N['barrel'] > 1 / 255)
    rest_ = ch & ~fleck & ~sh & ~occ
    res[g] = {'changed_gt2': int(ch.sum()), 'barrel_flecks': int((ch & fleck).sum()), 'shadow_support': int((ch & sh).sum()), 'shadow_support_max_lsb': int(d[ch & sh].max()) if (ch & sh).any() else 0,
              'occluder_change': int((ch & occ).sum()), 'other': int(rest_.sum()), 'other_max_lsb': int(d[rest_].max()) if rest_.any() else 0,
              'other_inside_gun_footprint': int((rest_ & gun).sum()),
              'floor_plate_only_change_outside_fp(ge1, no shadow/fleck/occ)': int(((d >= 1) & ~fleck & ~((N['shadow'] > 0) | (P['shadow'] > 0)) & ~occ & ~gun).sum())}
json.dump(res, open(os.path.join(W_, 'numbers_restclass.json'), 'w'), indent=1); print(json.dumps(res, indent=1))
