"""plates-v4 P3a / P3b / P3c (spec v4 §1.3 / §5): a readable PROFILE eye facing travel, $0, procedural.
Frame = the right-view plate frame (hood-notip at (32, 3), visor at (41, 69); side faces screen-LEFT, forward = -x).
P3b hood-notip: the face opening's REAR rim (face -> orange lip) moves back by delta(y) <= DMAX plate px (<= 13 = 1.2 game px), only
    at the opening: per row, a monotone horizontal remap of [rim - 22, rim + 70] that stretches the dark face and compresses the side cloth
    behind the rim, so the rim keeps its own shading; delta(y) is a smooth bump (0 above y 100 and below y 236, full on y 132-204).
    Alpha is untouched (outline IoU = 1 by construction, checked).
P3a visor-clip: the R2 polygon (plates-v2 parts.json right visor_clip_polygon_plate_px) with its rear chain densified every 4 px
    and moved back by the same delta(y); written as a Spine clipping attachment on S_hood (rig units, S_hood local), end S_visor.
P3c visor: the eye glow (rows above y 194) scaled x SX about its FRONT edge and x SY about its centre; the smile end below stays as
    painted (feathered join); glow outside the new clip polygon set to 0 (E4); one component at alpha >= 16 (specks dropped).
usage: python p3_face.py [DMAX] [SX] [SY] [EYE_FRONT] [outdir]"""
import sys, cv2
from p4lib import *
from scipy import ndimage as ndi

POLY = [[62, 67], [66, 71], [66, 80], [81, 126], [86, 164], [85, 208], [81, 222], [64, 244], [54, 251], [50, 248], [48, 234], [40, 220],
        [40, 206], [44, 202], [40, 196], [40, 163], [42, 161], [42, 145], [46, 129], [62, 96], [59, 73]]
REAR = (2, 7)                     # POLY[2] .. POLY[7] = the rear (rim) chain
HOOD_WORLD = (1.0, 27.0)
VIS_O = (41, 69)
VIS_BONE = (-13.0, 36.5)


def ss(x):
    x = np.clip(x, 0, 1); return x * x * (3 - 2 * x)


def delta_of(y, dmax):
    return dmax * ss((y - 100) / 32.0) * ss((236 - y) / 32.0)


def rim_x(h, oy=3, ox=32):
    """per plate row: x of the face -> rim edge = scanning FORWARD from x 110, the last px before the first non-orange px
    (the dark face carries a baked cyan reflection, so a 'last dark px' scan jumped to the eye rows)"""
    R = {}
    for y in range(96, 240):
        row = h[y - oy]
        orange = (row[:, 3] > 200) & (row[:, 0] > 150) & (row[:, 0] > row[:, 2] + 60)
        x = 110 - ox
        while x > 40 - ox and orange[x]: x -= 1
        if x < 108 - ox: R[y] = float(x + ox)
    ys = np.array(sorted(R)); v = np.array([R[y] for y in ys])
    v = ndi.median_filter(v, 9); v = ndi.gaussian_filter1d(v, 3.0)
    return dict(zip(ys.tolist(), v.tolist()))


def warp_hood(h, dmax, oy=3, ox=32):
    rim = rim_x(h, oy, ox); H, W = h.shape[:2]
    mx = np.tile(np.arange(W, dtype=np.float32), (H, 1)); my = np.tile(np.arange(H, dtype=np.float32)[:, None], (1, W))
    dmap = {}
    for y, xr in rim.items():
        d = delta_of(y + 0.5, dmax)
        if d < 0.05: continue
        xa, xb = xr - 22.0, xr + 70.0
        X = np.arange(W, dtype=np.float32) + ox + 0.5
        src = X.copy()
        m1 = (X >= xa) & (X < xr + d); src[m1] = xa + (X[m1] - xa) * (xr - xa) / (xr + d - xa)
        m2 = (X >= xr + d) & (X < xb); src[m2] = xr + (X[m2] - xr - d) * (xb - xr) / (xb - xr - d)
        mx[y - oy] = src - ox - 0.5; dmap[y] = round(d, 2)
    a = h[..., 3:] / 255.0
    pm = np.concatenate([h[..., :3] * a, h[..., 3:]], -1)
    out = cv2.remap(pm, mx, my, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    al = out[..., 3:]; rgb = np.where(al > 1e-3, out[..., :3] / np.maximum(al / 255.0, 1e-3), 0)
    res = np.concatenate([rgb, h[..., 3:]], -1)                  # alpha untouched (outline unchanged)
    changed = np.abs(mx - np.arange(W)[None]) > 1e-3
    res[..., :3] = np.where(changed[..., None], res[..., :3], h[..., :3])
    return res, rim, dmap


def new_poly(dmax):
    P = [tuple(map(float, p)) for p in POLY]
    rear = P[REAR[0]:REAR[1] + 1]; dense = []
    for (x0, y0), (x1, y1) in zip(rear[:-1], rear[1:]):
        n = max(1, int(np.ceil(np.hypot(x1 - x0, y1 - y0) / 4.0)))
        for k in range(n):
            t = k / n; dense.append((x0 + t * (x1 - x0), y0 + t * (y1 - y0)))
    dense.append(rear[-1])
    dense = [(x + delta_of(y, dmax), y) for x, y in dense]
    Q = P[:REAR[0]] + dense + P[REAR[1] + 1:]
    return [[round(x, 2), round(y, 2)] for x, y in Q]


def poly_stats(Q):
    p = np.asarray(Q, float); x, y = p[:, 0], p[:, 1]; x1, y1 = np.roll(x, -1), np.roll(y, -1); cr = x * y1 - x1 * y; A = cr.sum() / 2
    return abs(A), ((x + x1) * cr).sum() / (6 * A), ((y + y1) * cr).sum() / (6 * A)


def clip_att(Q):
    vv = []
    for (px, py) in Q:
        vv += [round((px - 174.5) / K - HOOD_WORLD[0], 4), round((504.0 - py) / K - HOOD_WORLD[1], 4)]
    return {'type': 'clipping', 'end': 'S_visor', 'vertexCount': len(Q), 'vertices': vv, 'color': 'ce3a3aff'}


def poly_mask(Q, H, W, ox, oy):
    m = np.zeros((H, W), np.uint8)
    cv2.fillPoly(m, [np.round((np.asarray(Q) - [ox, oy]) * 8).astype(np.int32)], 255, shift=3, lineType=cv2.LINE_AA)
    return m.astype(np.float32) / 255.0


def eye_core(v, thr=0.5):
    al = v[..., 3:] / 255; c = (v[..., :3] * al).mean(-1); return c >= thr * c.max()


def repaint_visor(v, Q, sx, sy, front):
    H, W = v.shape[:2]; Wn = 64
    core = eye_core(v); ys, xs = np.nonzero(core[:194 - VIS_O[1]])
    fx = xs.min() + VIS_O[0]; cy = (ys.min() + ys.max() + 1) / 2 + VIS_O[1]
    pad = np.zeros((H, Wn, 4), np.float32); pad[:, :W] = v
    edge = ss((W - 0.5 - np.arange(Wn, dtype=np.float32)) / 7.0)[None, :]      # the R2 halo was cut by its 43 px canvas: fade it before stretching
    a = pad[..., 3:] / 255.0 * edge[..., None]; pm = np.concatenate([pad[..., :3] * a, a], -1)
    X = np.arange(Wn, dtype=np.float32) + VIS_O[0] + 0.5; Y = np.arange(H, dtype=np.float32) + VIS_O[1] + 0.5
    mx = np.tile(fx + (X - front) / sx - VIS_O[0] - 0.5, (H, 1)); my = np.tile((cy + (Y - cy) / sy - VIS_O[1] - 0.5)[:, None], (1, Wn))
    eye = cv2.remap(pm, mx.astype(np.float32), my.astype(np.float32), cv2.INTER_LINEAR, borderValue=0)
    wy = ss((196.0 - Y) / 6.0)[:, None, None]                     # 1 above y 190 (eye), 0 below y 196 (smile as painted)
    pm0 = np.concatenate([pad[..., :3] * (pad[..., 3:] / 255.0), pad[..., 3:] / 255.0], -1)
    out = eye * wy + pm0 * (1 - wy)
    al = out[..., 3:]; rgb = np.where(al > 1e-4, out[..., :3] / np.maximum(al, 1e-4), 0)
    res = np.concatenate([rgb, al * 255.0], -1)
    res[..., 3] = res[..., 3] * poly_mask(Q, H, Wn, *VIS_O)
    res[..., 3] = np.where(res[..., 3] < 2, 0, res[..., 3])
    res, nrm, _ = one_component(res)
    xs_ = np.nonzero(res[..., 3].max(0) > 0)[0]; wcrop = int(xs_.max()) + 2
    res = bleed(res[:, :wcrop])
    return res, {'eye_front_src': int(fx), 'eye_cy': float(cy), 'minor_components_removed': nrm, 'canvas': [wcrop, H]}


if __name__ == '__main__':
    dmax = float(sys.argv[1]) if len(sys.argv) > 1 else 12.0
    sx = float(sys.argv[2]) if len(sys.argv) > 2 else 1.55
    sy = float(sys.argv[3]) if len(sys.argv) > 3 else 1.11
    front = float(sys.argv[4]) if len(sys.argv) > 4 else 43.0
    outdir = sys.argv[5] if len(sys.argv) > 5 else os.path.join(V4, 'thief', 'side')
    h = load(os.path.join(V3, 'thief', 'side', 'hood-notip.png'))
    hw, rim, dmap = warp_hood(h, dmax)
    Q = new_poly(dmax)
    v = load(os.path.join(V2, 'thief', 'C-sunlit-form', 'right', 'visor.png'))
    vis, vmeta = repaint_visor(v, Q, sx, sy, front)
    save(hw, os.path.join(outdir, 'hood-notip.png')); save(vis, os.path.join(outdir, 'visor.png'))
    A0, cx0, cy0 = poly_stats(POLY); A1, cx1, cy1 = poly_stats(Q)
    core = eye_core(vis); ys, xs = np.nonzero(core[:194 - VIS_O[1]])
    meta = {'dmax_plate_px': dmax, 'sx': sx, 'sy': sy, 'eye_front_plate_x': front, 'delta_by_row': dmap,
            'rim_x_by_row_R2': {k: round(v_, 2) for k, v_ in rim.items()},
            'clip_polygon_plate_px': Q, 'clip_attachment': clip_att(Q),
            'poly_area_game_px2': [round(A0 / GPX ** 2, 2), round(A1 / GPX ** 2, 2)], 'poly_centroid_x_plate': [round(cx0, 2), round(cx1, 2)],
            'eye_core_plate_px': {'x': [int(xs.min() + VIS_O[0]), int(xs.max() + VIS_O[0])], 'y': [int(ys.min() + VIS_O[1]), int(ys.max() + VIS_O[1])],
                                  'w': int(np.ptp(xs) + 1), 'h': int(np.ptp(ys) + 1), 'centroid_x': round(float(xs.mean() + VIS_O[0]), 2)},
            'visor': vmeta, 'visor_region': region_att('side/visor', VIS_O[0], VIS_O[1], vis.shape[1], vis.shape[0], VIS_BONE)}
    meta['E2_eye_forward_of_opening_centroid_game_px'] = round((cx1 - meta['eye_core_plate_px']['centroid_x']) / GPX, 3)
    json.dump(meta, open(os.path.join(outdir if len(sys.argv) > 5 else HERE, '_p3_meta.json'), 'w'), indent=1)
    print({k: meta[k] for k in ('poly_area_game_px2', 'poly_centroid_x_plate', 'eye_core_plate_px', 'E2_eye_forward_of_opening_centroid_game_px', 'visor_region')})
