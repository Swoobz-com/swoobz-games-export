"""plates-v4 P1 (spec v4 §5 / §1.1): side hood-tip v4 = the plates-v3 tip LENGTHENED along its painted axis, same fold, curvature,
cloth and rim. $0, procedural. Source = the plates-v2 grade-C right-view hood (the same source plates-v3 cut the tip from).
  1. tip alpha on the hood canvas: the lip beyond the v3 fold line P0-P1 (alpha = hood alpha) + a base OVERLAP band on the hood side of the fold
     (full to OV_FULL, fading to 0 at OV_END plate px from the fold, restricted to rows <= Y_MAX and kept >= 3 px inside the hood contour so no
     rim ghost rides along); the overlap carries the hood's own px, so the rest pose is exact where the tip covers the hood.
  2. lengthen: an AFFINE stretch of the lip along the axis d (-20 deg below the backward horizontal), anchored on the fold line
     (q = p + c*s(p)*d, so s(q) = K*s(p)): the fold does not move, contours stay smooth, the point moves back by DELTA. (A first try with a
     u/s-ramped displacement made the underside crease wavy; rejected on sight.) Premultiplied bilinear resampling.
  3. crop to content (alpha >= 3) + 1 px; pivot = the v3 fold pivot (bone setup unchanged: S_hood + (7.5317, 27.2637)).
usage: python p1_hoodtip.py [DELTA] -> plates-v4/thief/side/hood-tip.png + tools/_p1_meta.json"""
import sys, cv2
from p4lib import *
from scipy import ndimage as ndi

P0, P1, PIVOT = np.array([247.0, 9.0]), np.array([284.0, 56.0]), np.array([251.44, 14.64])
AX = np.radians(20.0); D = np.array([np.cos(AX), np.sin(AX)])          # image frame, y down: backward and 20 deg down
OV_FULL, OV_END, Y_MAX = 8.5, 12.5, 54.0
U0, U1, S_A, S_B = 22.0, 46.0, 2.0, 14.0
BBOX = [32, 3, 289, 266]; CANVAS = (349, 512)
BONE_WORLD = (8.5317, 54.2637)


def ss(x):
    x = np.clip(x, 0, 1); return x * x * (3 - 2 * x)


def fold_s(X, Y):
    dd = P1 - P0; n = np.array([dd[1], -dd[0]]) / np.hypot(*dd)
    return (X - P0[0]) * n[0] + (Y - P0[1]) * n[1]


def build(delta):
    H, W = CANVAS
    hood = np.zeros((H, W, 4), np.float32)
    img = load(os.path.join(V2, 'thief', 'C-sunlit-form', 'right', 'hood.png'))
    x, y, w, h = BBOX; hood[y:y + h, x:x + w] = img[:h, :w]
    a = hood[..., 3]
    yy, xx = np.mgrid[:H, :W].astype(np.float32) + 0.5
    s = fold_s(xx, yy)
    zone = (yy < P1[1] + 14) & (xx > P0[0] - 30)
    dist_in = ndi.distance_transform_edt(a >= 240)          # the plate carries 251-alpha noise rows; 254.5 cut the band
    inner = np.clip((dist_in - 3.0) / 3.0, 0, 1)
    ov = np.clip((s + OV_END) / (OV_END - OV_FULL), 0, 1) * inner * np.clip((Y_MAX + 3 - yy) / 3.0, 0, 1)
    fw = np.where(s > 0, 1.0, ov) * zone
    tipA = a * fw
    pm = np.concatenate([hood[..., :3] * (tipA[..., None] / 255.0), tipA[..., None]], -1)   # premultiplied tip layer (source)

    # affine stretch along d anchored on the fold line: q = p + c*s(p)*d, c = (K-1)/(n.d)  ->  s(q) = K*s(p); lip only (s > 0)
    dd = P1 - P0; n = np.array([dd[1], -dd[0]]) / np.hypot(*dd); nd = float(n @ D)
    s_pt = fold_s(305.5, 36.5)                                   # the v3 point (tip plate 65,33)
    kk = 1.0 + delta * nd / s_pt                                   # point moves back by `delta` along d
    c = (kk - 1.0) / nd
    sq = np.maximum(s, 0.0)
    px, py = xx - c * (sq / kk) * D[0], yy - c * (sq / kk) * D[1]
    out = cv2.remap(pm, (px - 0.5).astype(np.float32), (py - 0.5).astype(np.float32), cv2.INTER_LINEAR, borderValue=0)
    al = out[..., 3]
    rgb = np.where(al[..., None] > 1e-3, out[..., :3] / np.maximum(al[..., None], 1e-3) * 255.0, 0)
    res = np.concatenate([rgb, al[..., None]], -1)
    res[..., 3] = np.where(res[..., 3] < 20.0, 0, res[..., 3])      # drop the faint feather tail (hidden under the hood) so the alpha>=16 content stays <= 83 x 52
    res, nrm, pxrm = one_component(res)
    ys, xs = np.nonzero(res[..., 3] > 0)
    ox, oy = int(xs.min()) - 1, int(ys.min()) - 1; x1, y1 = int(xs.max()) + 2, int(ys.max()) + 2
    crop = bleed(res[oy:y1, ox:x1])
    meta = {'delta_plate_px': delta, 'stretch_k_along_axis_from_fold': round(kk, 4), 'axis_deg_below_backward_horizontal': 20.0, 
            'overlap_full_end_ymax': [OV_FULL, OV_END, Y_MAX], 'fold_P0_P1': [P0.tolist(), P1.tolist()],
            'canvas_origin_hood_frame': [ox, oy], 'size': [x1 - ox, y1 - oy],
            'pivot_plate_px_in_tip_plate': [round(PIVOT[0] - ox, 2), round(PIVOT[1] - oy, 2)], 'pivot_hood_frame': PIVOT.tolist(),
            'minor_components_removed': nrm, 'region': region_att('side/hood-tip', ox, oy, x1 - ox, y1 - oy, BONE_WORLD)}
    return crop, meta, res


if __name__ == '__main__':
    delta = float(sys.argv[1]) if len(sys.argv) > 1 else 12.0
    crop, meta, _ = build(delta)
    dst = sys.argv[2] if len(sys.argv) > 2 else os.path.join(V4, 'thief', 'side', 'hood-tip.png')
    save(crop, dst)
    json.dump(meta, open(os.path.join(HERE, '_p1_meta.json') if len(sys.argv) <= 2 else dst + '.json', 'w'), indent=1)
    print(json.dumps(meta))
