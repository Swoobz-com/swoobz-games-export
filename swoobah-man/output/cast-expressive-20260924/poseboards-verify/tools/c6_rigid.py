# CHECK 6: whole-body share of the thief walk W1-W4 and the cyan float F0-F3, by the audit's own method
# (rigid_audit.py: moments fit = anisotropic scale on frame-0 principal axes, rotate by the moment-angle delta, translate;
#  rigid_share = 1 - mean(1-IoU(warped f0, fi)) / mean(1-IoU(f0, fi)) over all frames incl. f0), re-implemented here.
# Validation first: the live thief walk strips must reproduce the audit's 0.844 (D) / 0.826 (L).
# Masks at the SAME figure height as the audit's live strips; variants: (a) audit method, (b) no rotation, (c) best rigid by search.
import json, cv2, numpy as np
from PIL import Image
from vlib import Pose
SRC = '../../../motion-overview-20260924/'
d = json.load(open(SRC + 'data.json'))
def moments(mask):
    m = cv2.moments(mask.astype(np.uint8), True)
    if m['m00'] < 20: return None
    cx, cy = m['m10'] / m['m00'], m['m01'] / m['m00']
    mu20, mu02, mu11 = m['mu20'] / m['m00'], m['mu02'] / m['m00'], m['mu11'] / m['m00']
    th = 0.5 * np.arctan2(2 * mu11, mu20 - mu02)
    ev = np.linalg.eigvalsh(np.array([[mu20, mu11], [mu11, mu02]]))
    return cx, cy, th, np.sqrt(np.maximum(ev, 1e-6)), m['m00']
def iou(a, b):
    u = np.logical_or(a, b).sum(); return np.logical_and(a, b).sum() / u if u else 1.0
def warp(m0, M0, Mi, shape, rot=True):
    cx0, cy0, th0, s0, _ = M0; cxi, cyi, thi, si, _ = Mi
    dth = ((thi - th0) + np.pi / 2) % np.pi - np.pi / 2 if rot else 0.0
    R0 = np.array([[np.cos(th0), -np.sin(th0)], [np.sin(th0), np.cos(th0)]])
    S = np.diag(si[::-1] / s0[::-1]); Rd = np.array([[np.cos(dth), -np.sin(dth)], [np.sin(dth), np.cos(dth)]])
    A = Rd @ R0 @ S @ R0.T; t = np.array([cxi, cyi]) - A @ np.array([cx0, cy0])
    return cv2.warpAffine(m0.astype(np.uint8) * 255, np.hstack([A, t[:, None]]).astype(np.float32), (shape[1], shape[0]), flags=cv2.INTER_NEAREST) > 127
def best_rigid(m0, mi):
    # search: rotation -8..8 deg (1 deg), sx, sy 0.90..1.10 (0.02), translation from centroids; keep best IoU
    M0, Mi = moments(m0), moments(mi); best = 0
    for dth in np.radians(np.arange(-8, 8.1, 1.0)):
        for sx in np.arange(0.90, 1.101, 0.02):
            for sy in np.arange(0.90, 1.101, 0.02):
                A = np.array([[np.cos(dth), -np.sin(dth)], [np.sin(dth), np.cos(dth)]]) @ np.diag([sx, sy])
                t = np.array([Mi[0], Mi[1]]) - A @ np.array([M0[0], M0[1]])
                w = cv2.warpAffine(m0.astype(np.uint8) * 255, np.hstack([A, t[:, None]]).astype(np.float32), (mi.shape[1], mi.shape[0]), flags=cv2.INTER_NEAREST) > 127
                best = max(best, iou(w, mi))
    return best
def share(masks, search=False):
    Ms = [moments(m) for m in masks]; raw, ra, rb, rc = [], [], [], []
    for m, M in zip(masks, Ms):
        raw.append(1 - iou(masks[0], m)); ra.append(1 - iou(warp(masks[0], Ms[0], M, m.shape), m))
        rb.append(1 - iou(warp(masks[0], Ms[0], M, m.shape, rot=False), m))
        if search: rc.append(1 - best_rigid(masks[0], m))
    R = float(np.mean(raw)); f = lambda r: round(1 - float(np.mean(r)) / R, 3) if R > 0.005 else None
    return {'raw_change': round(R, 4), 'share_audit': f(ra), 'share_no_rotation': f(rb), 'share_best_rigid_search': f(rc) if search else None,
            'per_frame_raw': [round(x, 4) for x in raw], 'per_frame_resid_audit': [round(x, 4) for x in ra]}
def strip(v):
    im = cv2.imread(SRC + v['file'], cv2.IMREAD_UNCHANGED)
    if im.shape[2] == 3: im = cv2.cvtColor(im, cv2.COLOR_BGR2BGRA)
    return [im[:, i * v['w']:(i + 1) * v['w'], 3] > 128 for i in range(v['n'])]
def fig_h(m):
    ys = np.nonzero(m.any(1))[0]; return ys.max() - ys.min() + 1
res = {}
live = {('thief', 'D'): d['thief']['live'][0]['views']['voor'], ('thief', 'L'): d['thief']['live'][0]['views']['links'],
        ('thief', 'U'): d['thief']['live'][0]['views']['achter'], ('cyan', 'D'): d['cyan']['live'][0]['views']['voor'],
        ('cyan', 'L'): d['cyan']['live'][0]['views']['links'], ('cyan', 'U'): d['cyan']['live'][0]['views']['achter']}
H = {}
for (rig, k), v in live.items():
    ms = strip(v); H[(rig, k)] = int(np.median([fig_h(m) for m in ms]))
    res[f'live {rig} walk {k} (12 f)'] = share(ms)
    res[f'live {rig} walk {k} (4 f: 0,3,6,9)'] = share([ms[i] for i in (0, 3, 6, 9)])
    print(f'live {rig} {k}: fig h {H[(rig, k)]} px  12f', {x: res[f"live {rig} walk {k} (12 f)"][x] for x in ("raw_change", "share_audit", "share_no_rotation")},
          ' 4f', {x: res[f"live {rig} walk {k} (4 f: 0,3,6,9)"][x] for x in ("raw_change", "share_audit")})
def ours(rig, anims, view, target_h, pad=12):
    out = []
    for a in anims:
        p = Pose(rig, a, view); al = p.alpha
        s = target_h / 540.0   # 45 game px figure = 540 hi-res px
        g = cv2.resize(al, (round(al.shape[1] * s), round(al.shape[0] * s)), interpolation=cv2.INTER_AREA) > 128
        out.append(g)
    return out
vmap = {'F': 'D', 'S': 'L', 'B': 'U'}
for rig, anims in (('thief', ['move.W1', 'move.W2', 'move.W3', 'move.W4']), ('cyan', ['float.F0', 'float.F1', 'float.F2', 'float.F3'])):
    for v in 'FSB':
        th = H[(rig, vmap[v])]
        ms = ours(rig, anims, v, th)
        r = share(ms, search=True); res[f'new {rig} {anims[0].split(".")[0]} {v} (4 keys, fig h {th})'] = r
        print(f'new {rig} {v} fig h {th}:', {x: r[x] for x in ("raw_change", "share_audit", "share_no_rotation", "share_best_rigid_search")})
    # resolution sensitivity: game size (45 px figure)
    for v in 'FSB':
        ms = ours(rig, anims, v, 45); r = share(ms)
        res[f'new {rig} {v} at 45 px'] = r; print(f'new {rig} {v} at 45 px:', {x: r[x] for x in ("raw_change", "share_audit", "share_no_rotation")})
json.dump(res, open('../data/c6_rigid.json', 'w'), indent=1)
