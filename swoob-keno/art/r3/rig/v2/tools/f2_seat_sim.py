"""F2 smoke seat simulator (rigotty, v2fix pack). Plate domain, barrel-axis frame, 1 unit = 1 plate px = 1 backdrop px.
Barrel plate rotated so the axis (cascabel -> mouth, MODE_B) runs along +x with the mouth at the origin; the F2 plate is
placed with its pivot at (-back, 0) and scaled s about the mouth (the rig's 1.00 -> 1.15 grow). Solid = alpha > 0.5.
Prints: axial gap per row band (barrel's last solid px -> smoke's first solid px, per row, max over rows), and the
min Euclidean distance smoke-solid -> barrel-solid. Only a predictor: the render decides."""
import math, sys, json
import numpy as np, cv2
from PIL import Image
sys.dont_write_bytecode = True
import os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import build_v2 as B

UP = 4   # sub-pixel supersampling of the axis frame
def axis_frame(g):
    pl = np.asarray(Image.open(B.IMAGES + f"/barrel_{g}.png").convert("RGBA")).astype(np.float32) / 255
    (mx, my), (kx, ky) = B.MODE_B[g]
    ang = math.degrees(math.atan2(my - ky, mx - kx))           # image y-down
    W, H = 360 * UP, 200 * UP                                   # frame: x in [-300, 60), y in [-100, 100)
    ox, oy = 300 * UP, 100 * UP
    t = math.radians(-ang)
    c, s = math.cos(t), math.sin(t)
    # dst = UP * R(-ang) (src - mouth) + (ox, oy)   (pixel centres)
    A = UP * np.array([[c, -s], [s, c]])
    m = np.array([mx, my])
    Mx = np.zeros((2, 3)); Mx[:, :2] = A; Mx[:, 2] = np.array([ox, oy]) - A @ m + (UP - 1) / 2 * 0 
    a = cv2.warpAffine(pl[..., 3], Mx.astype(np.float32), (W, H), flags=cv2.INTER_LINEAR)
    if B.MIRROR[g] < 0:   # br: plate +x runs toward the mouth too after rotation; mirror flips y (lit side up)
        pass
    return a, (ox, oy)

def smoke(back, sc, shape, org, mirror=1):
    pl = np.asarray(Image.open(B.IMAGES + "/muzzle_flash_2.png").convert("RGBA")).astype(np.float32)[..., 3] / 255
    if mirror < 0:          # br: the frame bone's -1 scaleY flips the plate about its pivot row (pivot y 96 of 192)
        pl = pl[::-1].copy()
    piv = B.HANDOFF["muzzle_timeline_24fps"]["pivot"]
    ox, oy = org
    k = UP * sc
    Mx = np.array([[k, 0, ox - k * (piv[0] + back)], [0, k, oy - k * piv[1]]], np.float32)
    # scale is about the mouth (bone origin); the seat offset is inside the region, so it scales too
    return cv2.warpAffine(pl, Mx, (shape[1], shape[0]), flags=cv2.INTER_LINEAR)

def gaps(g, back, sc):
    ba, org = axis_frame(g)
    sa = smoke(back, sc, ba.shape, org, B.MIRROR[g])
    bs, ss = ba > 0.5, sa > 0.5
    ox, oy = org
    res = {}
    for band in (3, 8, 12):
        worst = 0.0
        for dy in range(-band * UP, band * UP + 1):
            row_b, row_s = bs[oy + dy], ss[oy + dy]
            xb = np.nonzero(row_b)[0]
            if not len(xb):
                continue
            xe = xb.max()
            xs = np.nonzero(row_s[xe:])[0]
            gap = 0.0 if (row_s[:xe + 1] & (np.arange(len(row_s))[:xe + 1] >= xe - 2 * UP)).any() else ((xs.min() / UP) if len(xs) else 99.0)
            worst = max(worst, gap)
        res[f"axial_gap_band_pm{band}px"] = round(worst, 2)
    dt = cv2.distanceTransform((~bs).astype(np.uint8), cv2.DIST_L2, 5) / UP
    res["euclid_min_px"] = round(float(dt[ss].min()), 2) if ss.any() else None
    # how far behind the mouth face the smoke's solid px reach, on the axis band +-3
    yy = slice(oy - 3 * UP, oy + 3 * UP + 1)
    xb = np.nonzero(bs[yy].any(0))[0].max()
    xs = np.nonzero(ss[yy].any(0))[0]
    res["smoke_first_solid_minus_barrel_end_axis_px"] = round((xs.min() - xb) / UP, 2) if len(xs) else None
    return res

if __name__ == "__main__":
    out = {}
    for g in ("bl", "br"):
        for back in (5, 15, 17, 18, 19, 20):
            out[f"{g} back {back}"] = {f"s{sc}": gaps(g, back, sc) for sc in (1.0, 1.15)}
            print(g, back, json.dumps(out[f"{g} back {back}"]))
