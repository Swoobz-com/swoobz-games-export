# Audit: how much of each clip's motion is WHOLE-BODY (translate / rotate / scale of one silhouette)
# vs articulated (parts moving relative to each other). Input = the 112-px strips of the cast sheet
# (output/motion-overview-20260924/data.json), which are sliced 1:1 from the sheets the game loads.
import json, cv2, numpy as np
SRC = 'output/motion-overview-20260924/'
d = json.load(open(SRC + 'data.json'))

def frames(v):
    im = cv2.imread(SRC + v['file'], cv2.IMREAD_UNCHANGED)
    if im.shape[2] == 3: im = cv2.cvtColor(im, cv2.COLOR_BGR2BGRA)
    return [im[:, i * v['w']:(i + 1) * v['w']] for i in range(v['n'])]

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

def rigid_warp(m0, M0, Mi, shape):
    cx0, cy0, th0, s0, _ = M0; cxi, cyi, thi, si, _ = Mi
    dth = thi - th0
    dth = (dth + np.pi / 2) % np.pi - np.pi / 2
    # anisotropic scale along frame-0 principal axes, then rotate by dth, then translate
    R0 = np.array([[np.cos(th0), -np.sin(th0)], [np.sin(th0), np.cos(th0)]])
    S = np.diag(si[::-1] / s0[::-1])            # eigvalsh ascending -> major first after reverse
    Rd = np.array([[np.cos(dth), -np.sin(dth)], [np.sin(dth), np.cos(dth)]])
    A = Rd @ R0 @ S @ R0.T
    t = np.array([cxi, cyi]) - A @ np.array([cx0, cy0])
    W = np.hstack([A, t[:, None]]).astype(np.float32)
    return cv2.warpAffine(m0.astype(np.uint8) * 255, W, (shape[1], shape[0]), flags=cv2.INTER_NEAREST) > 127

def lum(f): return cv2.cvtColor(f[:, :, :3], cv2.COLOR_BGR2GRAY).astype(np.float32)

def audit(v):
    fr = frames(v); masks = [f[:, :, 3] > 128 for f in fr]
    Ms = [moments(m) for m in masks]
    if Ms[0] is None: return None
    raw, res, inner, curves = [], [], [], []
    H = max(1, Ms[0][3].max() * 4)                 # ~ figure extent (4 sigma of major axis)
    for i, (f, m, M) in enumerate(zip(fr, masks, Ms)):
        if M is None: continue
        raw.append(1 - iou(masks[0], m))
        res.append(1 - iou(rigid_warp(masks[0], Ms[0], M, m.shape), m))
        # interior detail change after translation alignment (faces, eyes, emissive): mean |dL| inside both masks
        T = np.float32([[1, 0, M[0] - Ms[0][0]], [0, 1, M[1] - Ms[0][1]]])
        l0 = cv2.warpAffine(lum(fr[0]), T, (m.shape[1], m.shape[0]))
        m0 = cv2.warpAffine(masks[0].astype(np.uint8), T, (m.shape[1], m.shape[0])) > 0
        k = np.logical_and(m0, m)
        k = cv2.erode(k.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
        inner.append(float(np.abs(l0 - lum(f))[k].mean()) if k.sum() else 0.0)
        curves.append([M[1], M[3][1], M[3][0], np.degrees(M[2]), M[0]])
    raw_m, res_m = float(np.mean(raw)), float(np.mean(res))
    c = np.array(curves)
    return {'n': len(fr), 'raw_change': round(raw_m, 4), 'nonrigid_residual': round(res_m, 4),
            'rigid_share': round(1 - res_m / raw_m, 3) if raw_m > 0.005 else None,
            'interior_dL': round(float(np.mean(inner)), 2),
            'bob_pct': round(float(np.ptp(c[:, 0]) / H * 100), 2), 'height_pct': round(float(np.ptp(c[:, 1]) / c[0, 1] * 100), 2),
            'tilt_deg': round(float(np.ptp(((c[:, 3] + 90) % 180) - 90)), 1), 'sway_pct': round(float(np.ptp(c[:, 4]) / H * 100), 2),
            'curves': c[:, :4].round(3).tolist()}

out = {}
for ch, groups in d.items():
    for g, clips in groups.items():
        for c in clips:
            for view, v in c['views'].items():
                r = audit(v)
                if r: out[f'{ch}|{g}|{c["clip"]}|{view}'] = r
# cross-character sameness: the four live ghosts per clip, front view, Pearson r of the (bob, height, width, tilt) curves
same = {}
for clip in ['zweven', 'uitdagen', 'sprint', 'aanval', 'schrikken']:
    cs = {g: np.array(out[f'{g}|live|{clip}|voor']['curves']) for g in ['cyan', 'violet', 'pink', 'white']}
    rs = []
    for a in cs:
        for b in cs:
            if a < b:
                A, B = cs[a], cs[b]; n = min(len(A), len(B))
                for k in range(3):
                    x, y = A[:n, k], B[:n, k]
                    if x.std() > 1e-3 and y.std() > 1e-3: rs.append(float(np.corrcoef(x, y)[0, 1]))
    same[clip] = {'mean_r': round(float(np.mean(rs)), 3), 'min_r': round(float(np.min(rs)), 3)}
for k in out: out[k].pop('curves')
json.dump({'clips': out, 'ghost_sameness': same}, open('output/cast-expressive-20260924/audit/rigid-audit.json', 'w'), indent=1)
print(f"{'clip':44s} {'n':>3} {'raw':>6} {'resid':>6} {'rigid%':>6} {'intdL':>6} {'bob%':>5} {'h%':>5} {'tilt':>5} {'sway%':>5}")
for k, r in out.items():
    if '|voor' in k or '|zij' in k or '|links' in k:
        print(f"{k:44s} {r['n']:>3} {r['raw_change']:>6} {r['nonrigid_residual']:>6} {str(r['rigid_share']):>6} {r['interior_dL']:>6} {r['bob_pct']:>5} {r['height_pct']:>5} {r['tilt_deg']:>5} {r['sway_pct']:>5}")
print('ghost sameness', same)
