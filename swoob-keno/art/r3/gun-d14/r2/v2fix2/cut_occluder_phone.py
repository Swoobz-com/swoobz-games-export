"""plateotty v2fix2 (2026-09-23) - RULING-GUNS 'Floor gate v2' (2): the phone front-parapet occluder.

Why: the phone gun group is rotated -15 deg, but the rig reuses occluder_bl.png, which was cut for the UNROTATED desktop
gun. Its front piece only covers the strip where the desktop wheel sat, and its lower edge is a straight diagonal cut, so
at rest a pale stone wedge sits on top of the rotated wheel, and at the recoil peak the wheel slides out below the piece
in front of the stone's front face.

What: occluder_phone.png, bastion-local, static (NOT rotated):
  front piece = the painted front parapet block (top face + right side face + front face, traced on bastion_bl_r2.png),
                MINUS the rotated rest footprint of carriage + barrel (any coverage >= 0.5/255) dilated 2 px; the notch this
                leaves is taken per column (lowest dilated-footprint row), closed over 15 px and smoothed, so it is one
                smooth scoop and never a sawtooth.
                RGB = bastion_bl_r2 pixels, so it is invisible wherever no gun layer lies under it.
                Its outline is the painted stone contour: per-column / per-row L* midpoint crossings, resampled along arc
                length and smoothed (Gaussian sigma 3 px), rasterised at 4x -> <= 1 px anti-alias band.
  right piece = occluder_bl's right component, verbatim except the same footprint subtraction (3 px touched the
                upper wheel at rest).
  dropped     = occluder_bl's two 1-px stray specks.

  python r2/v2fix2/cut_occluder_phone.py  -> r2/phone/occluder_phone.png, r2/v2fix2/occluder_phone_meta.json,
                                              r2/phone/phone_layout_r2.json (adds the new layer; old entries kept)
Originals: r2/pre-v2fix2/ (phone_layout_r2.json). occluder_bl.png is NOT modified.
"""
import json, os, shutil, sys
import numpy as np, cv2
from PIL import Image
from skimage.color import rgb2lab

HERE = os.path.dirname(os.path.abspath(__file__)); R2 = os.path.dirname(HERE); PK = os.path.dirname(R2)
sys.path.insert(0, os.path.join(R2, 'v2fix', 'instr'))
from rast2 import quads, raster  # noqa: E402  (gateotty's rasteriser, read-only on the rig)

BAS = os.path.join(R2, 'phone', 'bastion_bl_r2.png')
OCC_BL = os.path.join(PK, 'occluder_bl.png'); OCC_BL_OFF = (130, 202)      # bastion-local (phone_layout_r2)
OUT_PNG = os.path.join(R2, 'phone', 'occluder_phone.png')
LAYOUT = os.path.join(R2, 'phone', 'phone_layout_r2.json')
SS = 4            # raster supersampling
DIL = 2.0         # footprint dilation, px (ruling)
SMOOTH = 3.0      # outline smoothing sigma along arc length, px
NOTCH_SMOOTH = 2.0  # notch envelope smoothing sigma, px


def load():
    b = np.asarray(Image.open(BAS).convert('RGBA')).astype(np.float32) / 255
    return b, rgb2lab(b[..., :3])[..., 0]


def crossing(profile, thr):
    """first index i (scanning from 0) where profile goes from >= thr to < thr; subpixel by linear interpolation."""
    for i in range(1, len(profile)):
        if profile[i - 1] >= thr > profile[i]:
            return i - 1 + (profile[i - 1] - thr) / (profile[i - 1] - profile[i])
    return None


def trace(L):
    pts_top, pts_left, pts_right = [], [], []
    # top edge: scan UP from inside the top face (y 313) to the floor; threshold = mid(stone, darkest px above)
    for x in range(131, 241):
        col = L[296:314, x][::-1]                       # index 0 = y 313
        thr = 0.5 * (np.median(L[309:313, x]) + np.median(L[296:306, x]))   # floor median, NOT the min (a dark tile seam
                                                                              # above the edge would pull the crossing up)
        c = crossing(col, thr)
        if c is not None: pts_top.append((x + 0.5, 313 + 0.5 - c))
    # left edge: scan LEFT from inside the face; threshold = mid(face, open floor x 100-110)
    for y in range(310, 334):
        row = L[y, 100:141][::-1]                       # index 0 = x 140
        thr = 0.5 * (np.median(L[y, 136:141]) + np.median(L[y, 100:110]))
        c = crossing(row, thr)
        if c is not None: pts_left.append((140 + 0.5 - c, y + 0.5))
    # right boundary (top face or its dark side face vs the lit floor on the right): scan LEFT from the floor at x 258,
    # inverted profile (floor is lighter than the side face, darker than the top face -> use |L - floor|)
    for y in range(309, 339):
        floor = np.median(L[y, 256:260])
        row = -np.abs(L[y, 236:260] - floor)[::-1]      # index 0 = x 259; 0 on floor, negative on the block
        dmax = row.min()
        c = crossing(row, 0.5 * dmax)
        if c is not None: pts_right.append((259 + 0.5 - c, y + 0.5))
    return np.array(pts_top), np.array(pts_left), np.array(pts_right)


def smooth_curve(P, sigma):
    """resample an open polyline to 0.25 px arc steps, Gaussian-smooth x and y along arc (ends clamped)."""
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]
    s = np.arange(0, d[-1], 0.25)
    x = np.interp(s, d, P[:, 0]); y = np.interp(s, d, P[:, 1])
    k = int(sigma * 4 * 4) | 1
    pad = k
    xs = np.pad(x, pad, mode='edge'); ys = np.pad(y, pad, mode='edge')
    g = cv2.getGaussianKernel(k, sigma * 4).ravel()
    return np.stack([np.convolve(xs, g, 'same')[pad:-pad], np.convolve(ys, g, 'same')[pad:-pad]], 1)


def main():
    b, L = load()
    Hb, Wb = L.shape
    top, left, right = trace(L)
    # one open outline: left edge (bottom -> top), top edge (left -> right), right edge (top -> bottom)
    outline = np.vstack([left[::-1], top, right])
    sm = smooth_curve(outline, SMOOTH)
    # extend the ends straight down (below the recoil sweep; these edges are never crossed by the gun, checked in qa)
    yb = 362.0
    poly = np.vstack([[sm[0, 0] - 2, yb], sm, [sm[-1, 0] + 3, yb]])
    stone = np.zeros((Hb * SS, Wb * SS), np.uint8)
    # trace coords are edge convention (pixel k spans [k, k+1)); fillPoly wants 4x pixel centres -> 4p - 0.5
    cv2.fillPoly(stone, [np.round((poly * SS - 0.5) * 16).astype(np.int32)], 1, lineType=cv2.LINE_8, shift=4)
    # rotated rest footprint of carriage + barrel, any coverage, dilated 2 px (distance measured at 4x)
    rq = quads('rest_phone')[0]['quads']
    gun = raster(rq, (1, -1, 0, 0), Wb, Hb, only=lambda s: s in ('carriage', 'barrel'))[..., 3]
    fp = (gun >= 0.5 / 255).astype(np.uint8)
    fp4 = cv2.resize(fp, (Wb * SS, Hb * SS), interpolation=cv2.INTER_NEAREST)
    dist = cv2.distanceTransform((1 - fp4).astype(np.uint8), cv2.DIST_L2, 5)
    near4 = dist <= DIL * SS                                            # footprint dilated 2 px, at 4x
    # the notch: per 4x column the LOWEST dilated-footprint row, 1-D closed over 15 px (so no stone spike is left standing
    # in the V between the carriage corner and the wheel, it would read as a sawtooth when the wheel recoils through it),
    # then smoothed (Gaussian 2 px) under the constraint 'never shallower than the closed envelope' (iterated).
    Hs, Ws = near4.shape
    rows = np.arange(Hs)[:, None]
    env = np.where(near4.any(0), (np.where(near4, rows, -1)).max(0) + 1, 0).astype(np.float32)   # 4x rows, exclusive
    w = 15 * SS | 1
    envc = cv2.erode(cv2.dilate(env[None], np.ones((1, w))), np.ones((1, w)))[0]
    envc = np.maximum(envc, env)
    ys_ = envc.copy()
    for _ in range(60):
        ys_ = np.maximum(cv2.GaussianBlur(ys_[None], (0, 0), NOTCH_SMOOTH * SS)[0], envc)
    ys_ = np.maximum(cv2.GaussianBlur(ys_[None], (0, 0), NOTCH_SMOOTH * SS)[0], envc)
    front4 = stone.astype(bool) & (rows >= ys_[None, :]) & ~near4
    front = front4.reshape(Hb, SS, Wb, SS).mean((1, 3)).astype(np.float32)
    # right piece of occluder_bl, verbatim (component with bbox centre above y 280); strays dropped
    ob = np.asarray(Image.open(OCC_BL).convert('RGBA')).astype(np.float32) / 255
    n, lab, st, cen = cv2.connectedComponentsWithStats((ob[..., 3] > 0).astype(np.uint8), connectivity=8)
    keep = [i for i in range(1, n) if st[i, 4] > 50 and cen[i][1] + OCC_BL_OFF[1] < 280]
    right_a = np.zeros((Hb, Wb), np.float32); right_rgb = np.zeros((Hb, Wb, 3), np.float32)
    ox, oy = OCC_BL_OFF; h, w = ob.shape[:2]
    m = np.isin(lab, keep)
    right_a[oy:oy + h, ox:ox + w] = ob[..., 3] * m
    near = near4.reshape(Hb, SS, Wb, SS).mean((1, 3)).astype(np.float32)
    right_a *= (1 - near)          # same footprint subtraction (1 px of the verbatim piece touched the upper wheel at rest)
    right_rgb[oy:oy + h, ox:ox + w] = ob[..., :3]
    assert float((right_a * front).max()) == 0.0, 'pieces overlap'
    alpha = np.maximum(front, right_a)
    rgb = np.where((right_a > 0)[..., None], right_rgb, b[..., :3])     # bleed = bastion RGB (no key colour anywhere)
    ys, xs = np.nonzero(alpha > 0)
    x0, y0, x1, y1 = xs.min() - 2, ys.min() - 2, xs.max() + 3, ys.max() + 3
    out = np.dstack([rgb, alpha])[y0:y1, x0:x1]
    im = (np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8)
    Image.fromarray(im, 'RGBA').save(OUT_PNG)
    meta = dict(file='r2/phone/occluder_phone.png', offset_bastion_local=[int(x0), int(y0)], size=[int(x1 - x0), int(y1 - y0)],
                static=True, rotated=False, draw_order='above carriage + barrel, below muzzle (same slot as occluder_bl)',
                replaces_on_phone='occluder_bl.png at (130, 202)', dilation_px=DIL, smooth_sigma_px=SMOOTH, supersample=SS,
                traced_pts=dict(top=len(top), left=len(left), right=len(right)),
                front_px_alpha_gt0=int((front > 0).sum()), right_px_alpha_gt0=int((right_a > 0).sum()),
                dropped_occluder_bl_strays=int(sum(st[i, 4] for i in range(1, n) if st[i, 4] <= 50)))
    json.dump(dict(meta, outline_smoothed=np.round(sm[::8], 2).tolist(), trace_top=np.round(top, 2).tolist(),
                   trace_left=np.round(left, 2).tolist(), trace_right=np.round(right, 2).tolist()),
              open(os.path.join(HERE, 'occluder_phone_meta.json'), 'w'), indent=1)
    # layout: keep every old entry, add the new layer
    pre = os.path.join(R2, 'pre-v2fix2', 'phone_layout_r2.json')
    if not os.path.exists(pre):
        os.makedirs(os.path.dirname(pre), exist_ok=True); shutil.copy2(LAYOUT, pre)
    lay = json.load(open(pre))
    lay['gun_group']['layers_bastion_local']['occluder_phone (static, not rotated; REPLACES occluder_bl on phone)'] = [int(x0), int(y0)]
    lay['occluder_phone'] = dict(plate='r2/phone/occluder_phone.png', offset_bastion_local=[int(x0), int(y0)], plate_px=[int(x1 - x0), int(y1 - y0)],
                                 static=True, note='v2fix2 2026-09-23: phone only; desktop keeps occluder_bl/occluder_br. '
                                 'Same slot and draw order as occluder_bl (above carriage + barrel, below muzzle).')
    json.dump(lay, open(LAYOUT, 'w'), indent=1)
    print(json.dumps(meta, indent=1))


if __name__ == '__main__':
    main()
