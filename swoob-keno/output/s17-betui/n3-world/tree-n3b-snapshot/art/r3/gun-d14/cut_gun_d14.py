"""cut_gun_d14.py - SWOOB KENO r3: cut the two painted cannon carriages off the SHIPPED backdrop
art/r3/backdrop/desktop-d14.png (2752x1536), build occluders, fill inputs, patches, gates.

Re-runnable. Reads ONLY desktop-d14.png (+ the flux fill results saved in fill/). Writes ONLY into art/r3/gun-d14/.

  python cut_gun_d14.py cut      # masks, carriage/occluder layers, geometry, flux fill inputs
  python cut_gun_d14.py patch    # after fill/fill_<g>_out.png exist: base patches + seam gate + rest diff

Seeds / picks below were read off 2x-3x gridded zooms of desktop-d14.png (backdrop px, +-3 px).
"""
import json, sys, os
import numpy as np, cv2
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
BD = os.path.join(HERE, '..', 'backdrop', 'desktop-d14.png')
OUT = HERE
IMG = np.array(Image.open(BD).convert('RGB'))
H_, W_ = IMG.shape[:2]

GUNS = {
    # bl = painted carriage on the lower-LEFT tower, br = lower-RIGHT tower
    'bl': dict(roi=(100, 1110, 360, 1340), reg=(60, 1080, 420, 1400),
               occ_fg=[(340, 1260), (380, 1300), (305, 1300), (312, 1330), (200, 1372), (260, 1378), (150, 1385), (300, 1362), (400, 1380)],
               occ_bg=[(110, 1250), (140, 1310), (270, 1305), (90, 1200), (150, 1170), (180, 1320)],
               hub_front=(333, 1255), hub_rear=(235, 1308),       # near-side wheel hub caps
               wheel_rear_ell=((231, 1305), (28, 27)),           # donor wheel ellipse (centre, radii)
               trunnions=[(250, 1147), (302, 1193)],
               # lit top face of the near parapet block (GrabCut reads it as floor); picked on a 4x grid
               occ_poly=[[(60, 1340), (110, 1335), (241, 1335), (247, 1342), (250, 1400), (60, 1400)], [(296, 1290), (357, 1241), (372, 1234), (395, 1231), (420, 1245), (420, 1365), (330, 1365), (300, 1335), (296, 1305)]]),
    'br': dict(roi=(2380, 1110, 2660, 1340), reg=(2340, 1080, 2700, 1400),
               occ_fg=[(2380, 1280), (2410, 1300), (2360, 1260), (2425, 1320), (2480, 1372), (2550, 1372), (2440, 1352), (2680, 1335), (2610, 1380)],
               occ_bg=[(2600, 1260), (2640, 1250), (2560, 1322), (2600, 1300), (2470, 1330), (2620, 1200)],
               hub_front=(2420, 1257), hub_rear=(2515, 1308),
               wheel_rear_ell=((2520, 1305), (27, 27)),
               trunnions=[(2500, 1150), (2450, 1193)],
               occ_poly=[[(2507, 1334), (2640, 1334), (2640, 1400), (2497, 1400), (2500, 1362)], [(2335, 1255), (2377, 1236), (2400, 1250), (2440, 1278), (2458, 1292), (2458, 1302), (2450, 1335), (2430, 1360), (2335, 1360)]]),
}
RECOIL_BACK = 0.18   # of carriage length, spec 2.1
RECOIL_FWD = 0.04 + 0.02  # overshoot + anticipation


def hsv():
    h = cv2.cvtColor(IMG, cv2.COLOR_RGB2HSV_FULL).astype(float)
    return h[..., 0] * 360 / 256, h[..., 1] / 255, h[..., 2] / 255


def fill_holes(m):
    ff = m.copy(); h, w = m.shape; k = np.zeros((h + 2, w + 2), np.uint8)
    cv2.floodFill(ff, k, (0, 0), 1)
    return (m | (1 - ff)).astype(np.uint8)


def largest(m):
    n, lab, st, _ = cv2.connectedComponentsWithStats(m.astype(np.uint8))
    if n <= 1: return m
    return (lab == (np.argmax(st[1:, 4]) + 1)).astype(np.uint8)


def carriage_mask(g):
    H, S, V = hsv()
    x0, y0, x1, y1 = g['roi']
    sub = IMG[y0:y1, x0:x1]
    wood = ((S > 0.45) & (H > 8) & (H < 45) & (V > 0.2))[y0:y1, x0:x1].astype(np.uint8)
    core = largest(wood)
    hm = np.zeros_like(core); cv2.fillConvexPoly(hm, cv2.convexHull(cv2.findNonZero(core)), 1)
    gc = np.full(core.shape, cv2.GC_BGD, np.uint8)
    gc[cv2.dilate(hm, np.ones((25, 25), np.uint8)) > 0] = cv2.GC_PR_BGD
    gc[hm > 0] = cv2.GC_PR_FGD
    gc[cv2.erode(core, np.ones((5, 5), np.uint8)) > 0] = cv2.GC_FGD
    cv2.setRNGSeed(7)
    cv2.grabCut(cv2.cvtColor(sub, cv2.COLOR_RGB2BGR), gc, None, np.zeros((1, 65)), np.zeros((1, 65)), 8, cv2.GC_INIT_WITH_MASK)
    m = ((gc == 1) | (gc == 3)).astype(np.uint8)
    m = fill_holes(largest(m))
    # remove shadowed FLOOR seen between the wheels (low saturation, cool) that GrabCut kept;
    # bolts are also low-S but enclosed, so fill_holes restores them.
    Ssub = S[y0:y1, x0:x1]; Hsub = H[y0:y1, x0:x1]
    floorlike = (Ssub < 0.30) | ((Hsub > 200) & (Ssub < 0.40))
    m2 = fill_holes(largest((m & (1 - floorlike.astype(np.uint8))).astype(np.uint8)))
    m2 = cv2.morphologyEx(m2, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    # trunnion caps (dark, low-S cylinders sitting in the cheek notches) are part of the carriage:
    # keep GrabCut's pixels AND a colour-grown region inside a 16 px disc around each pick
    caps = np.zeros_like(m2)
    for (tx, ty) in g['trunnions']: cv2.circle(caps, (tx - x0, ty - y0), 16, 1, -1)
    Lab = cv2.cvtColor(sub, cv2.COLOR_RGB2LAB).astype(float)
    cap_col = np.array([Lab[ty - y0 - 2:ty - y0 + 3, tx - x0 - 2:tx - x0 + 3].reshape(-1, 3).mean(0) for (tx, ty) in g['trunnions']])
    dcap = np.min([np.linalg.norm(Lab - c, axis=2) for c in cap_col], axis=0)
    m2 = m2 | (caps & ((m > 0) | (dcap < 28)).astype(np.uint8))
    m2 = fill_holes(largest(m2))
    full = np.zeros((H_, W_), np.uint8); full[y0:y1, x0:x1] = m2
    return full


def occluder_mask(g, cm):
    X0, Y0, X1, Y1 = g['reg']
    sub = IMG[Y0:Y1, X0:X1]
    c = cm[Y0:Y1, X0:X1]
    gc = np.full(c.shape, cv2.GC_PR_BGD, np.uint8)
    gc[cv2.erode(c, np.ones((3, 3))) > 0] = cv2.GC_BGD
    for p in g['occ_fg']: cv2.circle(gc, (p[0] - X0, p[1] - Y0), 5, cv2.GC_FGD, -1)
    for p in g['occ_bg']: cv2.circle(gc, (p[0] - X0, p[1] - Y0), 5, cv2.GC_BGD, -1)
    cv2.setRNGSeed(7)
    cv2.grabCut(cv2.cvtColor(sub, cv2.COLOR_RGB2BGR), gc, None, np.zeros((1, 65)), np.zeros((1, 65)), 10, cv2.GC_INIT_WITH_MASK)
    om = ((gc == 1) | (gc == 3)).astype(np.uint8)
    n, lab, st, _ = cv2.connectedComponentsWithStats(om)
    keep = set(lab[p[1] - Y0, p[0] - X0] for p in g['occ_fg']) - {0}
    om = np.isin(lab, list(keep)).astype(np.uint8)
    poly = np.zeros_like(om); cv2.fillPoly(poly, [np.array(q) - [X0, Y0] for q in g['occ_poly']], 1)
    om = fill_holes((om | poly).astype(np.uint8)) & (1 - c)
    full = np.zeros((H_, W_), np.uint8); full[Y0:Y1, X0:X1] = om
    return full


def unit(v):
    v = np.array(v, float); return v / np.linalg.norm(v)


def complete_wheel(g, cm, om):
    """Hidden part of the FRONT wheel (behind the parapet block) completed from the unoccluded REAR wheel
    of the same carriage (same size in this near-orthographic view). Returns RGB image + mask of added px."""
    (cx, cy), (rx, ry) = g['wheel_rear_ell']
    d = np.array(g['hub_front'], float) - np.array(g['hub_rear'], float)
    dx, dy = int(round(d[0])), int(round(d[1]))
    ell = np.zeros((H_, W_), np.uint8)
    cv2.ellipse(ell, (cx, cy), (rx, ry), 0, 0, 360, 1, -1)
    donor = ell & cm   # rear wheel pixels that are carriage
    M = np.float32([[1, 0, dx], [0, 1, dy]])
    moved = cv2.warpAffine(donor, M, (W_, H_), flags=cv2.INTER_NEAREST)
    movedrgb = cv2.warpAffine(IMG, M, (W_, H_), flags=cv2.INTER_NEAREST)
    add = (moved > 0) & (om > 0) & (cm == 0)
    return movedrgb, add.astype(np.uint8), (dx, dy)


def unmix_edge(rgb, m, bgsrc, exclude):
    """1-px outer ring of a binary mask: alpha + colour unmixed against the local background (bgsrc).
    Pixels bordering `exclude` (occlusion edges) stay alpha 1."""
    a = m.astype(float)
    out = rgb.astype(float).copy()
    er = cv2.erode(m, np.ones((3, 3), np.uint8))
    ring = (m > 0) & (er == 0)
    inner = cv2.erode(m, np.ones((5, 5), np.uint8)) > 0
    outside = (cv2.dilate(m, np.ones((7, 7), np.uint8)) > 0) & (m == 0) & (exclude == 0)
    near_ex = cv2.dilate(exclude, np.ones((3, 3), np.uint8)) > 0
    ys, xs = np.nonzero(ring)
    f = bgsrc.astype(float)
    for y, x in zip(ys, xs):
        if near_ex[y, x]: continue
        y0, y1, x0, x1 = max(0, y - 4), y + 5, max(0, x - 4), x + 5
        fi = inner[y0:y1, x0:x1]; bo = outside[y0:y1, x0:x1]
        if fi.sum() < 2 or bo.sum() < 2: continue
        F = np.median(f[y0:y1, x0:x1][fi], 0); B = np.median(f[y0:y1, x0:x1][bo], 0)
        FB = F - B; n2 = FB @ FB
        if n2 < 400: continue
        al = float(np.clip((f[y, x] - B) @ FB / n2, 0.0, 1.0))
        a[y, x] = al
        if al > 0.05: out[y, x] = np.clip(B + (f[y, x] - B) / al, 0, 255)
        else: out[y, x] = F
    return out, a


def bbox(m, pad=0):
    ys, xs = np.nonzero(m)
    return [int(xs.min()) - pad, int(ys.min()) - pad, int(xs.max()) + 1 + pad, int(ys.max()) + 1 + pad]


def save_rgba(path, rgb, a, bb):
    x0, y0, x1, y1 = bb
    rgba = np.dstack([np.clip(rgb[y0:y1, x0:x1], 0, 255), np.clip(a[y0:y1, x0:x1] * 255, 0, 255)]).round().astype(np.uint8)
    # bleed-fill RGB of alpha-0 texels from nearest content so no dark/stone halo on bilinear sampling
    al = rgba[..., 3]
    if (al == 0).any() and (al > 0).any():
        _, lab = cv2.distanceTransformWithLabels((al == 0).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
        ys, xs = np.nonzero(al > 0)
        lut = np.zeros((lab.max() + 1, 3), np.uint8)
        src = np.zeros(al.shape, np.int32)
        # map labels of zero-pixels (labels are seeded on the non-zero pixels)
        seeds = lab[al > 0]
        lut[seeds] = rgba[..., :3][al > 0]
        z = al == 0
        rgba[..., :3][z] = lut[lab[z]]
    Image.fromarray(rgba, 'RGBA').save(path)


# ---------- screen mapping ----------
VIEWS = {'desktop_1440x900': (1440, 900, 0.5, 0.5), 'phone_412x915': (412, 915, 0.5, 0.34),
         'phone_393x852': (393, 852, 0.5, 0.34), 'phone_390x844': (390, 844, 0.5, 0.34)}


def view_map(W, H, px, py):
    # .ground { position: fixed; inset: -8px } -> box (W+16)x(H+16) at (-8,-8); background cover at (px,py);
    # the ground also swells translateY +-6 px (gfx-ground-swell), reported as a band.
    bw, bh = W + 16, H + 16
    s = max(bw / W_, bh / H_)
    ox = -8 + (bw - W_ * s) * px
    oy = -8 + (bh - H_ * s) * py
    return s, ox, oy


def stage_cut():
    os.makedirs(os.path.join(OUT, 'fill'), exist_ok=True)
    os.makedirs(os.path.join(OUT, 'qa'), exist_ok=True)
    geo = {'source': 'art/r3/backdrop/desktop-d14.png', 'source_size': [W_, H_], 'units': 'backdrop px, y down', 'guns': {}}
    Hh, Ss, Vv = hsv()
    for name, g in GUNS.items():
        cm = carriage_mask(g)
        om = occluder_mask(g, cm)
        # the painted contour of the parapet block where it occludes the carriage belongs to the BLOCK:
        # move a 2 px band of carriage pixels along every occlusion edge into the occluder
        edge = (cm > 0) & (cv2.dilate(om, np.ones((5, 5), np.uint8)) > 0)
        edge = edge.astype(np.uint8)
        om_true = om.copy()
        om = (om | edge).astype(np.uint8); cm = (cm & (1 - edge)).astype(np.uint8)
        movedrgb, add, dxy = complete_wheel(g, cm, om)
        # carriage layer rgb: original + completed wheel pixels
        crgb = IMG.astype(float).copy(); crgb[add > 0] = movedrgb[add > 0]
        full = (cm | add | edge).astype(np.uint8)   # edge px outside the donor keep their original colour
        # unmix non-occlusion edges against the ORIGINAL surroundings
        crgb2, ca = unmix_edge(crgb, full, IMG, om)
        # geometry
        ax = unit(np.array(g['hub_front'], float) - np.array(g['hub_rear'], float))  # muzzle direction (rear->front)
        ys, xs = np.nonzero(full)
        proj = (xs - g['hub_rear'][0]) * ax[0] + (ys - g['hub_rear'][1]) * ax[1]
        L = float(proj.max() - proj.min())
        tr = np.array(g['trunnions'], float).mean(0)
        # front point: extreme of the mask along the axis through the trunnion midpoint (+-6 px band)
        perp = np.array([-ax[1], ax[0]])
        dperp = (xs - tr[0]) * perp[0] + (ys - tr[1]) * perp[1]
        band = np.abs(dperp) <= 6
        pf = ((xs - tr[0]) * ax[0] + (ys - tr[1]) * ax[1])[band].max()
        front = tr + ax * pf
        cb = bbox(full, 2)
        save_rgba(os.path.join(OUT, f'carriage_{name}.png'), crgb2, ca, cb)
        # occluder: binary, original pixels, limited to the recoil sweep of the carriage (+8 px)
        sweep = np.zeros((H_, W_), np.uint8)
        for t in np.linspace(-RECOIL_FWD * L, RECOIL_BACK * L + 6, 40):
            M = np.float32([[1, 0, t * -ax[0]], [0, 1, t * -ax[1]]])
            sweep |= cv2.warpAffine(full, M, (W_, H_), flags=cv2.INTER_NEAREST)
        sweep = cv2.dilate(sweep, np.ones((17, 17), np.uint8))
        occ = (om & sweep).astype(np.uint8)
        ob = bbox(occ, 1)
        # occluder alpha: 1 on the block; on the 2 px occlusion band, unmix block (F) vs carriage (B) so the wheel
        # colour baked into the block's edge does not stay behind as a brown sliver when the carriage recoils
        oa = occ.astype(float); orgb = IMG.astype(float).copy()
        blk_in = cv2.erode(om_true, np.ones((3, 3), np.uint8)) > 0
        car_in = (cm > 0)
        ys_, xs_ = np.nonzero((edge > 0) & (occ > 0))
        for y, x in zip(ys_, xs_):
            y0_, y1_, x0_, x1_ = y - 4, y + 5, x - 4, x + 5
            fi = blk_in[y0_:y1_, x0_:x1_]; bi = car_in[y0_:y1_, x0_:x1_]
            if fi.sum() < 2 or bi.sum() < 2:
                continue
            F = np.median(IMG[y0_:y1_, x0_:x1_][fi].astype(float), 0); B = np.median(crgb2[y0_:y1_, x0_:x1_][bi], 0)
            FB = F - B; n2 = FB @ FB
            if n2 < 400:
                continue
            al = float(np.clip((IMG[y, x] - B) @ FB / n2, 0, 1))
            oa[y, x] = al
            orgb[y, x] = F if al <= 0.05 else np.clip(B + (IMG[y, x] - B) / al, 0, 255)
        save_rgba(os.path.join(OUT, f'occluder_{name}.png'), orgb, oa, ob)
        # fill input for flux: 384x384 crop around the carriage, upscaled x2 -> 768x768
        cx, cy = (cb[0] + cb[2]) // 2, (cb[1] + cb[3]) // 2
        fx0 = int(np.clip(cx - 192, 0, W_ - 384)); fy0 = int(np.clip(cy - 192, 0, H_ - 384))
        fillm = cv2.dilate(cm | edge, np.ones((11, 11), np.uint8)) & (1 - om_true)   # carriage + 5 px, never the true occluder
        crop = IMG[fy0:fy0 + 384, fx0:fx0 + 384]
        mcrop = fillm[fy0:fy0 + 384, fx0:fx0 + 384]
        if not os.path.exists(os.path.join(OUT, 'fill', f'fill_{name}_in.png')):   # flux-fill inputs of record (rejected run), kept as evidence
            Image.fromarray(cv2.resize(crop, (768, 768), interpolation=cv2.INTER_LANCZOS4)).save(os.path.join(OUT, 'fill', f'fill_{name}_in.png'))
            Image.fromarray((cv2.resize(mcrop, (768, 768), interpolation=cv2.INTER_NEAREST) * 255).astype(np.uint8)).save(os.path.join(OUT, 'fill', f'fill_{name}_mask.png'))
        np.savez_compressed(os.path.join(OUT, 'fill', f'masks_{name}.npz'), m=np.stack([cm, om, add, full, fillm, occ]),
                            om_true=om_true, edge=edge, occ_alpha=oa.astype(np.float32))
        geo['guns'][name] = dict(
            carriage_png=f'carriage_{name}.png', carriage_offset=cb[:2], carriage_size=[cb[2] - cb[0], cb[3] - cb[1]],
            occluder_png=f'occluder_{name}.png', occluder_offset=ob[:2], occluder_size=[ob[2] - ob[0], ob[3] - ob[1]],
            carriage_bbox=bbox(cm), carriage_area_px=int(cm.sum()), wheel_completion_px=int(add.sum()), wheel_donor_shift=list(dxy),
            muzzle_dir_image=[round(float(ax[0]), 4), round(float(ax[1]), 4)],
            muzzle_angle_deg_image=round(float(np.degrees(np.arctan2(ax[1], ax[0]))), 2),
            recoil_dir_image=[round(float(-ax[0]), 4), round(float(-ax[1]), 4)],
            carriage_length_L=round(L, 1), recoil_peak_px=round(RECOIL_BACK * L, 1),
            trunnion_mid=[round(float(tr[0]), 1), round(float(tr[1]), 1)],
            front_point=[round(float(front[0]), 1), round(float(front[1]), 1)],
            hub_front=list(g['hub_front']), hub_rear=list(g['hub_rear']),
            fill_crop=[fx0, fy0, 384, 384, 2])
    # screen mapping + board check
    board = {'desktop_1440x900': (331, 235, 1109, 715)}
    geo['views'] = {}
    for vn, (W, H, px, py) in VIEWS.items():
        s, ox, oy = view_map(W, H, px, py)
        v = {'scale': round(s, 5), 'offset': [round(ox, 2), round(oy, 2)], 'swell_y': [-6, 6], 'guns': {}}
        for name, gg in geo['guns'].items():
            x0, y0, x1, y1 = gg['carriage_bbox']
            sb = [ox + x0 * s, oy + y0 * s, ox + x1 * s, oy + y1 * s]
            vis_w = max(0, min(sb[2], W) - max(sb[0], 0)); vis_h = max(0, min(sb[3], H + 6) - max(sb[1], -6))
            frac = vis_w * vis_h / ((sb[2] - sb[0]) * (sb[3] - sb[1]))
            fp = gg['front_point']
            v['guns'][name] = dict(screen_bbox=[round(q, 1) for q in sb], visible_fraction=round(frac, 3),
                                   front_point_screen=[round(ox + fp[0] * s, 1), round(oy + fp[1] * s, 1)])
            if vn in board:
                bx0, by0, bx1, by1 = board[vn]; c = np.array([(bx0 + bx1) / 2, (by0 + by1) / 2])
                f = np.array(v['guns'][name]['front_point_screen'])
                to = unit(c - f); ax = np.array(gg['muzzle_dir_image'])
                v['guns'][name]['angle_muzzle_vs_board_centre_deg'] = round(float(np.degrees(np.arccos(np.clip(to @ ax, -1, 1)))), 1)
        # what backdrop x-range is on screen
        v['visible_backdrop_x'] = [round((0 - ox) / s, 1), round((W - ox) / s, 1)]
        v['visible_backdrop_y'] = [round((0 - oy) / s, 1), round((H - oy) / s, 1)]
        geo['views'][vn] = v
    json.dump(geo, open(os.path.join(OUT, 'geometry_d14.json'), 'w'), indent=1)
    print(json.dumps(geo, indent=1)[:6000])


if __name__ == '__main__':
    {'cut': stage_cut}.get(sys.argv[1] if len(sys.argv) > 1 else 'cut', stage_cut)()
