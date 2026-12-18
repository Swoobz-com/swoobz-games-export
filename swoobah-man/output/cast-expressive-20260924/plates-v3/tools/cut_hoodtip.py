"""plateotty plates-v3 (2026-09-24): separate the SIDE hood tip (grade C, right-view plate = the rig's side skin) into
  hood-tip  : the flared lip behind the fold + a FEATHERED overlap 10 px onto the hood (alpha 1 at the fold -> 0 at 10 px),
              drawn ABOVE S_hood (spec v3 slot S_hood-tip). The overlap carries the hood's own px, so the rest pose stays exact
              (a*X + (1-a)*X = X) and a rotated tip has no hard straight cut over the hood.
  hood (no tip): the hood with the lip removed and a rounded shoulder (quadratic Bezier P0-C-P1) painted in its place: the
              shoulder fill is a harmonic continuation of the hood's own px and exists ONLY where the tip is opaque at rest
              (tip alpha 255, eroded 1 px), so nothing stacks at the soft rim.
The fold line P0-P1 runs from the top edge to the crease under the lip (read off a 4x zoom with a plate-px grid).
Pivot = 12 % down the fold from its top end, where the lip hinges on the hood's top edge. usage: python cut_hoodtip.py [src_hood_png] [out_prefix]"""
import sys, json, numpy as np, cv2
from scipy import ndimage as ndi
from p3lib import *
from cut34 import harmonic

P0, P1, CTRL = np.array([247.0, 9.0]), np.array([284.0, 56.0]), np.array([277.0, 12.0])
PIVOT = P0 + 0.12 * (P1 - P0)     # the hinge sits near the top of the fold: the lip hangs from the hood's top edge
FEATHER = 10.0
BBOX = [32, 3, 289, 266]          # right-view hood bbox (plates-v2 C-sunlit-form parts.json)
CANVAS = (512, 349)


def side_of_line(X, Y):
    d = P1 - P0; n = np.array([d[1], -d[0]]) / np.hypot(*d)   # normal pointing to the tip side (+x)
    return (X - P0[0]) * n[0] + (Y - P0[1]) * n[1]


def cut(src=None):
    H, W = CANVAS
    hood = np.zeros((H, W, 4), np.float32)
    img = load(src or os.path.join(V2, 'thief', 'C-sunlit-form', 'right', 'hood.png'))
    x, y, w, h = BBOX; hood[y:y + h, x:x + w] = img[:h, :w]
    a = hood[..., 3]
    yy, xx = np.mgrid[:H, :W].astype(np.float32) + 0.5
    s = side_of_line(xx, yy)
    zone = (yy < P1[1] + 14) & (xx > P0[0] - 20)
    T = (s > 0) & zone & (a > 0)                 # the lip (tip owner)
    # tip alpha: own px beyond the fold, feathered overlap before it
    fw = np.clip(1 + s / FEATHER, 0, 1) * zone
    fw = np.where(s > 0, 1.0, fw)
    # the overlap stays off the hood's outer contour (>= 3 px inside), so a rotated tip carries no ghost of the top rim
    dist_in = ndi.distance_transform_edt(a >= 254.5)
    inner = np.clip((dist_in - 3.0) / 3.0, 0, 1)
    fw = np.where(s > 0, 1.0, fw * inner)
    tip = hood.copy(); tip[..., 3] = a * fw * zone
    # shoulder: region between the fold line and the Bezier P0-C-P1, inside the lip's opaque interior
    t = np.linspace(0, 1, 200)[:, None]
    bez = ((1 - t) ** 2) * P0 + 2 * (1 - t) * t * CTRL + t ** 2 * P1
    poly = np.vstack([bez, P0[None]]).astype(np.float32)
    m = np.zeros((H, W), np.uint8); cv2.fillPoly(m, [np.round(poly * 8).astype(np.int32)], 1, shift=3)
    shoulder = (m > 0) & (s > -1)
    tip_op = ndi.binary_erosion(a >= 254.5, iterations=1)
    fill_px = shoulder & T & tip_op
    notip = hood.copy()
    notip[..., 3] = np.where(T, 0, a)
    known = (a >= 254.5) & ~T & ~fill_px
    rgbF = harmonic(hood[..., :3].astype(np.float64), fill_px, known)
    notip[..., :3] = np.where(fill_px[..., None], rgbF, notip[..., :3])
    notip[..., 3] = np.where(fill_px, 255, notip[..., 3])
    return hood, tip, notip, {'P0': P0.tolist(), 'P1': P1.tolist(), 'ctrl': CTRL.tolist(), 'pivot_plate_px': PIVOT.tolist(),
                               'feather_px': FEATHER, 'tip_px_a255': int((tip[..., 3] >= 254.5).sum()), 'shoulder_fill_px': int(fill_px.sum()),
                               'lip_px': int(T.sum())}


if __name__ == '__main__':
    hood, tip, notip, st = cut(sys.argv[1] if len(sys.argv) > 1 else None)
    d = os.path.join(TMP, 'tip'); os.makedirs(d, exist_ok=True)
    save(tip, os.path.join(d, 'tip_canvas.png')); save(notip, os.path.join(d, 'notip_canvas.png'))
    json.dump(st, open(os.path.join(d, 'tip.json'), 'w'), indent=1); print(st)
