"""phone_r2.py - RULING-GUNS §4: ONE bastion, bottom-left, on phone portrait; fallbacks; Pixel 7 mocks.

Bastion plate: backdrop rect (0,1030)-(540,1536) of d14 with basepatch_r2_bl (de-shadowed floor) over it, water keyed,
the cut wall stub at the top-left removed (it would show a straight crop edge on screen), the tower's right wall that the
540 px rect truncates (sprite rows 344-505) faded over 24 px so no vertical cut edge shows at 35 % vw.
Gun group on the bastion (bastion-local = backdrop - (0,1030)): shadow_bl (r2) + carriage_bl + barrel_bl (r2 bronze),
rotated -15 deg (screen CCW) about the wheelbase centre; occluder_bl stays static above it.
Placement (ruling): scale 0.30, left bleed -4 % vw, bottom bleed -3 % vh on 412x915 CSS.
Fallbacks: scale 0.24 (panel left edge < 40 % vw); off-screen gun (panel left edge < 30 % vw): no bastion, muzzle
F1 -> F2 smoke with the mouth at the left screen edge, y 88 % vh, on the same -49.6 deg aim.
Mock: output/shots-s7r2/pixel7-drawing.png (1082x2402 = 412x915 CSS @ 2.626). The OLD top-down cannon plate and the stray
barrel tip above the control panel are removed IN THE MOCK ONLY (box-replaced with tiled water, low frequencies fitted to the surrounding water); the game code is codotty's job.

  python r2/phone_r2.py -> r2/phone/bastion_bl_r2.png, r2/phone/gun_group_bl_rot15_preview.png, r2/phone/phone_layout_r2.json,
                           r2/phone/mock_pixel7_{bastion030,bastion030_fire,bastion024,offscreen}.png, r2/qa/phone_mocks_r2.png
"""
import json, os, sys
import numpy as np, cv2
from PIL import Image

R2 = os.path.dirname(os.path.abspath(__file__)); PK = os.path.dirname(R2)
sys.path.insert(0, PK); os.chdir(PK)
from cut_gun_d14 import IMG, largest, fill_holes
from patch_gun_d14 import composite

GAME = os.path.dirname(os.path.dirname(os.path.dirname(PK)))
SHOT = os.path.join(GAME, 'output', 'shots-s7r2', 'pixel7-drawing.png')
PH = os.path.join(R2, 'phone'); QA = os.path.join(R2, 'qa')
RECT = (0, 1030, 540, 1536)
VW, VH = 412.0, 915.0
ROT = -15.0                      # deg, screen CCW (image y down): aim -34.6 -> -49.6
STUB = np.array([(0, 0), (304, 0), (292, 18), (262, 16), (196, 26), (186, 58), (140, 76), (104, 58), (62, 64), (22, 104), (0, 116)], np.int32)


def rgba(path):
    return np.array(Image.open(path).convert('RGBA')).astype(np.float32)


def bastion_plate():
    geo = json.load(open('geometry_d14.json'))['guns']['bl']
    dn = json.load(open(os.path.join(R2, 'patch', 'deshadow_numbers.json')))['bl']
    base = composite(IMG.astype(np.float32), rgba(os.path.join(R2, 'patch', 'basepatch_r2_bl.png')), dn['basepatch_r2_offset'])
    x0, y0, x1, y1 = RECT
    c = base[y0:y1, x0:x1]
    hsv = cv2.cvtColor(c.clip(0, 255).astype(np.uint8), cv2.COLOR_RGB2HSV_FULL).astype(np.float32)
    H = hsv[..., 0] * 360 / 256; S = hsv[..., 1] / 255; V = hsv[..., 2] / 255
    water = (H > 165) & (H < 215) & (S > 0.30) & (V > 0.30)
    land = largest(cv2.morphologyEx((~water).astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)))
    land = fill_holes(np.pad(land, 1))[1:-1, 1:-1].astype(np.float32)
    stub = np.zeros_like(land, np.uint8); cv2.fillPoly(stub, [STUB], 1)
    land = land * (1 - stub)
    a = cv2.GaussianBlur(land, (0, 0), 0.8)
    xx = np.arange(c.shape[1])[None, :].astype(np.float32); yy = np.arange(c.shape[0])[:, None]
    fade = np.where(yy >= 330, np.clip((c.shape[1] - 1 - xx) / 24.0, 0, 1), 1.0)
    a = a * fade
    return c, a, geo, dn


def rot_about(angle, piv):
    th = np.radians(-angle)  # image coords: a negative screen angle is CCW
    R = np.array([[np.cos(th), np.sin(th)], [-np.sin(th), np.cos(th)]])
    t = np.array(piv) - R @ np.array(piv)
    return np.hstack([R, t[:, None]]).astype(np.float32), R


def place_layer(dst_rgb, dst_a, layer, off, M):
    """layer RGBA at bastion-local offset, transformed by affine M (bastion-local), premultiplied over."""
    H_, W_ = dst_a.shape
    T = np.array([[1, 0, off[0]], [0, 1, off[1]], [0, 0, 1]], np.float32)
    MM = (np.vstack([M, [0, 0, 1]]) @ T)[:2]
    P = np.dstack([layer[..., :3] * layer[..., 3:] / 255.0, layer[..., 3] / 255.0])
    w = cv2.warpAffine(P, MM, (W_, H_), flags=cv2.INTER_LINEAR)
    a = w[..., 3]
    rgb = w[..., :3] + dst_rgb * dst_a[..., None] * (1 - a[..., None])
    out_a = a + dst_a * (1 - a)
    return rgb / np.maximum(out_a, 1e-4)[..., None], out_a


def build_sprite(with_gun=True):
    c, a, geo, dn = bastion_plate()
    ox, oy = RECT[0], RECT[1]
    rgb, al = c.copy(), a.copy()
    bm = json.load(open('barrel/barrel_meta.json'))['bl']
    piv = ((235 + 333) / 2 - ox, (1308 + 1255) / 2 - oy)  # wheelbase centre (near-side hubs), bastion-local
    M, R = rot_about(ROT, piv)
    I = np.hstack([np.eye(2), np.zeros((2, 1))]).astype(np.float32)
    if with_gun:
        for layer, off, m in ((rgba(os.path.join(R2, 'patch', 'shadow_bl.png')), dn['shadow_offset'], M),
                              (rgba(geo['carriage_png']), geo['carriage_offset'], M),
                              (rgba(os.path.join(R2, 'barrel', 'barrel_bl.png')), bm['barrel_offset'], M),
                              (rgba(geo['occluder_png']), geo['occluder_offset'], I)):
            rgb, al = place_layer(rgb, al, layer, (off[0] - ox, off[1] - oy), m)
    mouth = np.array(bm['muzzle_mouth']) - [ox, oy]
    mouth_r = R @ (mouth - piv) + piv
    axis = R @ np.array(bm['barrel_axis_image'])
    return rgb, al, dict(pivot_bastion_local=[round(float(v), 1) for v in piv], mouth_bastion_local=[round(float(v), 1) for v in mouth_r],
                         barrel_axis_after_rot=[round(float(v), 4) for v in axis], aim_deg=round(float(np.degrees(np.arctan2(axis[1], axis[0]))), 1))


def placement(scale, w=540, h=506):
    left = -0.04 * VW; bottom = -0.03 * VH
    x0 = left; y0 = VH - bottom - h * scale
    return dict(scale=scale, css_size=[round(w * scale, 1), round(h * scale, 1)], css_left=round(x0, 2), css_top=round(y0, 2),
                right_edge_pct_vw=round((x0 + w * scale) / VW * 100, 1), top_edge_pct_vh=round(y0 / VH * 100, 1))


def clean_shot(shot):
    """remove the old top-down cannon plate (bottom-left) and the stray barrel tip above the panel - MOCK ONLY.
    Whole boxes are replaced (a colour mask missed the old cannon's cyan-lit highlights and left a ghost): mirror-tiled
    clean water, its own low frequencies swapped for a plane fitted to the water ring around the box, feathered 10 px."""
    img = shot.astype(np.float32)
    Hs, Ws = img.shape[:2]
    src = img[1740:1925, 132:408]
    tile = np.vstack([np.hstack([src, src[:, ::-1]]), np.hstack([src[::-1], src[::-1, ::-1]])])
    fill = np.tile(tile, (Hs // tile.shape[0] + 1, Ws // tile.shape[1] + 1, 1))[:Hs, :Ws]
    hf = fill - cv2.GaussianBlur(fill, (0, 0), 30)
    hsv = cv2.cvtColor(shot, cv2.COLOR_RGB2HSV_FULL).astype(np.float32)
    waterish = ((hsv[..., 0] * 360 / 256 > 150) & (hsv[..., 0] * 360 / 256 < 215) & (hsv[..., 1] > 60))
    removed = np.zeros((Hs, Ws), np.uint8)
    out = img.copy()
    for (x0, y0, x1, y1) in ((0, 1940, 302, 2402),):
        box = np.zeros((Hs, Ws), np.uint8); box[y0:y1, x0:x1] = 1
        ring = (cv2.dilate(box, np.ones((41, 41), np.uint8)) > 0) & (box == 0) & waterish
        yy, xx = np.nonzero(ring)
        A = np.stack([np.ones_like(xx), xx, yy, yy * yy / 1000.0], 1).astype(np.float64)
        Y, X = np.mgrid[0:Hs, 0:Ws]
        low = np.zeros_like(img)
        for c in range(3):
            k, *_ = np.linalg.lstsq(A, img[..., c][ring].astype(np.float64), rcond=None)
            low[..., c] = k[0] + k[1] * X + k[2] * Y + k[3] * Y * Y / 1000.0
        rep = np.clip(low + hf, 0, 255)
        feather = cv2.GaussianBlur(cv2.dilate(box, np.ones((11, 11), np.uint8)).astype(np.float32), (0, 0), 4)
        feather = np.maximum(feather, box.astype(np.float32))
        # never paint over the control panel (dark, low-saturation) that borders the tip box
        panel = (shot.max(-1) < 70)
        feather[panel & (box == 0)] = 0
        out = rep * feather[..., None] + out * (1 - feather[..., None])
        removed |= box
    # the small stray tip above the panel: Telea inpaint (the water there is soft; a tiled patch showed as a box)
    # inpainted on a crop that ENDS above the panel border (y 2008) so no brown/dark is pulled up from below
    out = out.clip(0, 255).astype(np.uint8)
    cy0, cy1, cx0, cx1 = 1840, 2008, 780, 1040
    tipm = np.zeros((cy1 - cy0, cx1 - cx0), np.uint8); tipm[1915 - cy0:, 845 - cx0:975 - cx0] = 1
    out[cy0:cy1, cx0:cx1] = cv2.inpaint(np.ascontiguousarray(out[cy0:cy1, cx0:cx1]), tipm, 15, cv2.INPAINT_TELEA)
    removed[cy0:cy1, cx0:cx1] |= tipm
    return out, removed


def over(dst, rgb, a, x, y, s):
    """composite a straight-alpha sprite at device px (x, y) scaled by s, premultiplied resize."""
    h, w = a.shape
    W, H = int(round(w * s)), int(round(h * s))
    P = np.dstack([rgb * a[..., None], a]).astype(np.float32)
    P = cv2.resize(P, (W, H), interpolation=cv2.INTER_AREA)
    ix, iy = int(round(x)), int(round(y))
    X0, Y0 = max(0, ix), max(0, iy); X1, Y1 = min(dst.shape[1], ix + W), min(dst.shape[0], iy + H)
    if X1 <= X0 or Y1 <= Y0: return dst
    sub = P[Y0 - iy:Y1 - iy, X0 - ix:X1 - ix]
    d = dst[Y0:Y1, X0:X1].astype(np.float32)
    dst[Y0:Y1, X0:X1] = (sub[..., :3] + d * (1 - sub[..., 3:])).clip(0, 255).astype(np.uint8)
    return dst


def muzzle_sprite(frame, angle_deg):
    m = rgba(os.path.join(R2, 'fx', f'muzzle_flash_{frame}.png'))
    piv = (20, 96)
    Wc = 700
    M, _ = rot_about(angle_deg, piv)
    M[:, 2] += [Wc / 2 - piv[0], Wc / 2 - piv[1]]
    P = np.dstack([m[..., :3] * m[..., 3:] / 255.0, m[..., 3] / 255.0])
    w = cv2.warpAffine(P, M, (Wc, Wc), flags=cv2.INTER_LINEAR)
    a = w[..., 3]
    return w[..., :3] / np.maximum(a, 1e-4)[..., None], a, (Wc / 2, Wc / 2)


def main():
    os.makedirs(PH, exist_ok=True)
    c, a, geo, dn = bastion_plate()
    Image.fromarray(np.dstack([c, a * 255]).clip(0, 255).round().astype(np.uint8), 'RGBA').save(os.path.join(PH, 'bastion_bl_r2.png'))
    rgb, al, gun = build_sprite(True)
    Image.fromarray(np.dstack([rgb, al * 255]).clip(0, 255).round().astype(np.uint8), 'RGBA').save(os.path.join(PH, 'gun_group_bl_rot15_preview.png'))
    shot = np.array(Image.open(SHOT).convert('RGB'))
    dpr = shot.shape[1] / VW
    clean, rm = clean_shot(shot)
    Image.fromarray(clean).save(os.path.join(QA, '_p7_cleaned.png'))
    layout = dict(viewport_css=[VW, VH], dpr=round(dpr, 4), plate='r2/phone/bastion_bl_r2.png', plate_px=[540, 506],
                  backdrop_rect=list(RECT), gun_group=dict(rotation_deg=ROT, **gun,
                  layers_bastion_local={'shadow_bl': [dn['shadow_offset'][0] - RECT[0], dn['shadow_offset'][1] - RECT[1]],
                                        'carriage_bl': [geo['carriage_offset'][0] - RECT[0], geo['carriage_offset'][1] - RECT[1]],
                                        'barrel_bl (r2)': [json.load(open('barrel/barrel_meta.json'))['bl']['barrel_offset'][0] - RECT[0],
                                                           json.load(open('barrel/barrel_meta.json'))['bl']['barrel_offset'][1] - RECT[1]],
                                        'occluder_bl (static, not rotated)': [geo['occluder_offset'][0] - RECT[0], geo['occluder_offset'][1] - RECT[1]]}),
                  mock_removed_px=int(rm.sum()), variants={})
    mocks = []
    for name, scale in (('bastion030', 0.30), ('bastion024', 0.24)):
        pl = placement(scale)
        mouth = np.array(gun['mouth_bastion_local'])
        mcss = [pl['css_left'] + mouth[0] * scale, pl['css_top'] + mouth[1] * scale]
        pl.update(muzzle_css=[round(mcss[0], 1), round(mcss[1], 1)], muzzle_pct=[round(mcss[0] / VW * 100, 1), round(mcss[1] / VH * 100, 1)],
                  aim_deg=gun['aim_deg'])
        layout['variants'][name] = pl
        img = clean.copy()
        img = over(img, rgb, al, pl['css_left'] * dpr, pl['css_top'] * dpr, scale * dpr)
        Image.fromarray(img).save(os.path.join(PH, f'mock_pixel7_{name}.png')); mocks.append(img)
        if scale == 0.30:
            # firing frame F1 on the barrel axis; muzzle plate at the rig's desktop size ratio: 288 px plate -> barrel
            # length 246 px backdrop, so plate px = backdrop px x 1.0 (same scale as the bastion)
            fi = img.copy()
            mr, ma, pv = muzzle_sprite(1, gun['aim_deg'])
            s_ = scale * dpr
            fi = over(fi, mr, ma, mcss[0] * dpr - pv[0] * s_, mcss[1] * dpr - pv[1] * s_, s_)
            Image.fromarray(fi).save(os.path.join(PH, f'mock_pixel7_{name}_fire.png')); mocks.append(fi)
    # off-screen fallback: F1 at the left edge, y 88 %, same aim; F2 alongside for the record
    img = clean.copy()
    s_ = 0.30 * dpr
    mr, ma, pv = muzzle_sprite(1, gun['aim_deg'])
    img = over(img, mr, ma, 0 - pv[0] * s_, 0.88 * VH * dpr - pv[1] * s_, s_)
    Image.fromarray(img).save(os.path.join(PH, 'mock_pixel7_offscreen.png')); mocks.append(img)
    layout['variants']['offscreen'] = dict(bastion=None, muzzle_mouth_css=[0.0, round(0.88 * VH, 1)], muzzle_frames='F1 (83 ms) -> F2 (167 ms)',
                                           aim_deg=gun['aim_deg'], plate_scale=0.30)
    json.dump(layout, open(os.path.join(PH, 'phone_layout_r2.json'), 'w'), indent=1)
    # QA board: the four mocks, bottom 45 % of the screen, side by side
    crops = [m[1250:, :] for m in mocks]
    Image.fromarray(np.hstack(crops)).resize((sum(x.shape[1] for x in crops) // 2, crops[0].shape[0] // 2)).save(os.path.join(QA, 'phone_mocks_r2.png'))
    print(json.dumps(layout, indent=1))


if __name__ == '__main__':
    main()
