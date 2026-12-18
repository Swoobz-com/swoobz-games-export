"""fx_r2.py - RULING-GUNS §2: painted d14 fire, keyed from the two round-2 green-screen sheets. $0 after generation.

  python r2/fx_r2.py -> r2/fx/muzzle_flash_{0,1,2}.png (288x192, pivot (20,96), +x = barrel axis)
                        r2/fx/fire_hit_{0,1,2}_{256,176,120}.png (square, centre pivot)
                        r2/fx/fire_core_add_{256,176,120}.png (ADDITIVE, <= 8 % of the hit F0 area)
                        r2/qa/fx_key_light_dark.png, r2/qa/numbers_fx_r2.json
Sheets (see PACK-LOG round 2): gen/sheet_M_r1_seed1401.png (1 row x 3), gen/sheet_H_r1_seed1402.png (2 rows x 3, the TOP
row ships; the bottom row is an unused alternate). Keyer: green-excess difference key against the sheet's own border
median, then un-mix of the key colour, then despill (G <= max(R,B)) in the 4 px edge band only, then bleed-fill of the
RGB under alpha 0 (no key colour left in transparent pixels). Resampling is premultiplied (INTER_AREA).
"""
import json, os
import numpy as np, cv2
from PIL import Image

R2 = os.path.dirname(os.path.abspath(__file__))
GEN, FX, QA = (os.path.join(R2, d) for d in ('gen', 'fx', 'qa'))
SHEET_M = os.path.join(GEN, 'sheet_M_r1_seed1401.png')
SHEET_H = os.path.join(GEN, 'sheet_H_r1_seed1402.png')
MUZZLE_SIZE, MUZZLE_PIVOT = (288, 192), (20, 96)
HIT_SIZES = (256, 176, 120)
F0_MUZZLE_EXTRA = None  # solved so F1 flame length = 2.0 x F0 (ruling), see main()
KNEE, CAP = 232.0, 246.0  # soft highlight knee: nothing reaches 250 in all channels (whiteout gate)


# ---------------------------------------------------------------- keying
def key_sheet(path):
    img = np.array(Image.open(path).convert('RGB')).astype(np.float32)
    ring = np.concatenate([img[:12].reshape(-1, 3), img[-12:].reshape(-1, 3), img[:, :12].reshape(-1, 3), img[:, -12:].reshape(-1, 3)])
    K = np.median(ring, 0)
    ge = img[..., 1] - np.maximum(img[..., 0], img[..., 2])
    ge_bg = K[1] - max(K[0], K[2])
    lo = 3.0  # alpha 1 only where G <= max(R,B)+3: olive edge mixes (ge 5-15) must stay partial
    a = np.clip((ge_bg - 12.0 - ge) / (ge_bg - 12.0 - lo), 0, 1)
    # divider lines / near-black non-subject: handled by component filtering per cell
    am = np.maximum(a, 1e-3)[..., None]
    F = (img - (1 - a[..., None]) * K) / am
    F = np.clip(F, 0, 255)
    # known-foreground unmix in the 4 px band around the solid interior: the green-excess alpha assumes a subject with
    # G - max(R,B) ~ 18, which is wrong for dark soot (-38) and gave a 1 px olive rim. Here the band pixel takes the
    # colour of the nearest interior pixel and alpha = projection of (C - K) onto (F_in - K).
    interior = cv2.erode((a >= 0.97).astype(np.uint8), np.ones((5, 5), np.uint8))
    F_in = bleed(F, interior.astype(np.float32), it=30)
    band = (interior == 0) & (a > 0)  # every partial pixel incl. glow halos (a glow is the core colour at low alpha)
    d = F_in - K; num = ((img - K) * d).sum(-1); den = np.maximum((d * d).sum(-1), 1.0)
    a2 = np.clip(num / den, 0, 1)
    a = np.where(band, a2, a)
    F = np.where(band[..., None], F_in, F)
    # despill everywhere else in the edge band (glow halos farther out): G <= max(R,B)
    edge = cv2.dilate((a < 0.999).astype(np.uint8), np.ones((9, 9), np.uint8)) > 0
    gcap = np.maximum(F[..., 0], F[..., 2])
    F[..., 1] = np.where(edge & ~band, np.minimum(F[..., 1], gcap), F[..., 1])
    return F, a, K


def soft_cap(rgb):
    x = rgb.copy()
    hi = x > KNEE
    x[hi] = KNEE + (CAP - KNEE) * (1 - np.exp(-(x[hi] - KNEE) / (CAP - KNEE)))
    return x


def clean_components(a, min_area=12, keep_near=None):
    m = (a > 0.35).astype(np.uint8)
    n, lab, st, _ = cv2.connectedComponentsWithStats(m, 8)
    keep = np.zeros_like(m)
    big = np.argmax(st[1:, cv2.CC_STAT_AREA]) + 1 if n > 1 else 0
    for i in range(1, n):
        if st[i, cv2.CC_STAT_AREA] >= min_area:
            keep[lab == i] = 1
    keep = cv2.dilate(keep, np.ones((5, 5), np.uint8))
    return a * keep


def bleed(rgb, a, it=24):
    """fill RGB under alpha 0 from the nearest opaque colour (no key colour in transparent pixels)."""
    rgb = rgb.copy(); known = a > 0.02
    rgb[~known] = 0
    k = known.astype(np.float32)
    for _ in range(it):
        s = cv2.blur(rgb * k[..., None], (3, 3)); w = cv2.blur(k, (3, 3))
        new = (w > 0) & (k == 0)
        rgb[new] = s[new] / w[new][:, None]; k[new] = 1
        if k.min() > 0: break
    rgb[k == 0] = rgb[k > 0].mean(0)
    return rgb


def to_png(path, rgb, a):
    o = np.dstack([bleed(rgb, a), a * 255]).clip(0, 255).round().astype(np.uint8)
    Image.fromarray(o, 'RGBA').save(path)
    return o


def warp_premul(rgb, a, M, size):
    """affine M (2x3, src->dst) applied premultiplied, INTER_AREA-like by supersampling x4."""
    ss = 4
    M4 = M.copy(); M4[:, :] *= ss
    P = np.dstack([rgb * a[..., None], a]).astype(np.float32)
    big = cv2.warpAffine(P, M4, (size[0] * ss, size[1] * ss), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=0)
    sm = cv2.resize(big, size, interpolation=cv2.INTER_AREA)
    al = np.clip(sm[..., 3], 0, 1)
    out = np.where(al[..., None] > 1e-4, sm[..., :3] / np.maximum(al, 1e-4)[..., None], 0)
    return out, al


def rot_scale(angle_deg, s, src_pt, dst_pt):
    """dst = s * R(-angle) (src - src_pt) + dst_pt : rotates the direction angle_deg onto +x."""
    th = np.radians(-angle_deg)
    R = np.array([[np.cos(th), -np.sin(th)], [np.sin(th), np.cos(th)]]) * s
    t = np.array(dst_pt) - R @ np.array(src_pt)
    return np.hstack([R, t[:, None]]).astype(np.float32)


# ---------------------------------------------------------------- measurements
def hsv(rgb):
    h = cv2.cvtColor(np.clip(rgb, 0, 255).astype(np.uint8), cv2.COLOR_RGB2HSV_FULL).astype(np.float32)
    return h[..., 0] * 360 / 256, h[..., 1] / 255, h[..., 2] / 255


def fire_mask(rgb, a):
    H, S, V = hsv(rgb)
    return (a > 0.5) & (H >= 8) & (H <= 60) & (S >= 0.45)


def fringe_stats(o):
    rgb = o[..., :3].astype(np.float32); a = o[..., 3].astype(np.float32) / 255
    part = (a > 0.03) & (a < 0.97)
    solid = (a >= 0.5).astype(np.uint8)
    outline = cv2.morphologyEx(solid, cv2.MORPH_GRADIENT, np.ones((3, 3), np.uint8)).sum() / 2 + 1
    green = part & (rgb[..., 1] > np.maximum(rgb[..., 0], rgb[..., 2]) + 6)
    H_, S_, V_ = hsv(rgb)
    olive = part & (H_ >= 62) & (H_ <= 170) & (S_ > 0.2)
    green_all = (a > 0.03) & (rgb[..., 1] > np.maximum(rgb[..., 0], rgb[..., 2]) + 6)
    # composite over pure black and pure white, count visibly green ring pixels
    def over(bg):
        c = rgb * a[..., None] + np.array(bg, np.float32) * (1 - a[..., None])
        return (a > 0.03) & (a < 0.97) & (c[..., 1] > np.maximum(c[..., 0], c[..., 2]) + 10)
    return dict(partial_band_px_per_outline_px=round(float(part.sum() / outline), 2),
                spill_pct_of_visible=round(float(green_all.sum() / max(1, (a > 0.03).sum()) * 100), 3),
                green_edge_px=int(green.sum()), olive_or_green_hue_edge_px=int(olive.sum()), green_on_black=int(over((0, 0, 0)).sum()), green_on_white=int(over((255, 255, 255)).sum()),
                whiteout_px=int(((rgb >= 250).all(-1) & (a > 0.5)).sum()),
                max_rgb=int(rgb[a > 0.5].max()) if (a > 0.5).any() else 0)


# ---------------------------------------------------------------- muzzle
def cells(n, W):
    return [(int(round(i * W / n)), int(round((i + 1) * W / n))) for i in range(n)]


def muzzle():
    F, a, K = key_sheet(SHEET_M)
    Hh, W = a.shape
    frames = []
    for i, (x0, x1) in enumerate(cells(3, W)):
        rgb = F[:, x0:x1].copy(); al = clean_components(a[:, x0:x1].copy())
        al[:, :6] = 0; al[:, -6:] = 0
        if i == 0:  # F0 is painted as a comet (core leading, tongues trailing to the left): mirror so core = mouth side
            rgb = rgb[:, ::-1].copy(); al = al[:, ::-1].copy()
        frames.append((rgb, al))
    info = []
    # axis of F0 and F1 from their fire pixels: core centroid (brightest) -> tip centroid (red-orange)
    for i, (rgb, al) in enumerate(frames[:2]):
        fm = fire_mask(rgb, al); H, S, V = hsv(rgb)
        ys, xs = np.nonzero(fm)
        L = rgb[..., 0] * .2126 + rgb[..., 1] * .7152 + rgb[..., 2] * .0722
        core = fm & (L > np.percentile(L[fm], 85))
        tip = fm & (H < 28)
        c0 = np.array([np.nonzero(core)[1].mean(), np.nonzero(core)[0].mean()])
        c1 = np.array([np.nonzero(tip)[1].mean(), np.nonzero(tip)[0].mean()])
        P = np.stack([xs, ys], 1).astype(np.float64); mu = P.mean(0)
        w_, v_ = np.linalg.eigh(np.cov((P - mu).T)); ax = v_[:, np.argmax(w_)]
        if ax @ (c1 - c0) < 0: ax = -ax
        proj = (P - c0) @ ax
        info.append(dict(core=c0, ax=ax, ang=float(np.degrees(np.arctan2(ax[1], ax[0]))), rear=float(proj.min()), front=float(proj.max())))
    # F2 (smoke only) uses F1's axis; its mouth = rear extent of the smoke along that axis, at the smoke centroid's line
    rgb2, al2 = frames[2]; ys, xs = np.nonzero(al2 > 0.5); P = np.stack([xs, ys], 1).astype(np.float64)
    ax = info[1]['ax']; mu = P.mean(0)
    info.append(dict(core=mu, ax=ax, ang=info[1]['ang'], rear=float(((P - mu) @ ax).min()), front=float(((P - mu) @ ax).max())))
    # mouth point per frame (source px): core line, at the rear extent of the fire (F0/F1) or smoke (F2)
    # F1: the smoke puff wraps the flame base, so the mouth moves back to the puff's rear (2nd pct), keeping the whole
    # puff in front of the barrel instead of fading it at the pivot
    rgb1, al1 = frames[1]; ys, xs = np.nonzero(al1 > 0.5); P1 = np.stack([xs, ys], 1).astype(np.float64)
    info[1]['fire_rear'] = info[1]['rear']
    info[1]['rear'] = min(info[1]['rear'], float(np.percentile((P1 - info[1]['core']) @ info[1]['ax'], 2)))
    for d in info:
        d['mouth'] = d['core'] + d['ax'] * d['rear']
    flame_len = [info[0]['front'] - info[0]['rear'], info[1]['front'] - info[1]['fire_rear']]
    extra0 = (flame_len[1] / 2.0) / flame_len[0]  # F1 tongue = 2 x F0 (ruling)
    # common scale: every frame fits [-20, 268-4] x [-92, 92] around the mouth after rotation (F0 with its extra factor)
    need = []
    for i, ((rgb, al), d) in enumerate(zip(frames, info)):
        ys, xs = np.nonzero(al > 0.05); P = np.stack([xs, ys], 1) - d['mouth']
        ax = d['ax']; pp = np.array([-ax[1], ax[0]])
        fwd = (P @ ax).max(); perp = np.abs(P @ pp).max()
        f = extra0 if i == 0 else 1.0
        need.append(min((MUZZLE_SIZE[0] - MUZZLE_PIVOT[0] - 4) / (fwd * f), (MUZZLE_SIZE[1] / 2 - 4) / (perp * f)))
    s = min(need)
    outs, nums = [], {}
    for i, ((rgb, al), d) in enumerate(zip(frames, info)):
        f = extra0 if i == 0 else 1.0
        M = rot_scale(d['ang'], s * f, d['mouth'], MUZZLE_PIVOT)
        o_rgb, o_a = warp_premul(soft_cap(rgb), al, M, MUZZLE_SIZE)
        # smoke/fire behind the mouth (x < pivot) fades out so the barrel is not painted over
        xx = np.arange(MUZZLE_SIZE[0])[None, :]
        o_a = o_a * np.clip((xx - 2) / (MUZZLE_PIVOT[0] + 6 - 2), 0, 1)
        o = to_png(os.path.join(FX, f'muzzle_flash_{i}.png'), o_rgb, o_a)
        outs.append(o)
        fm = fire_mask(o[..., :3].astype(np.float32), o[..., 3] / 255.0)
        ys, xs = np.nonzero(fm)
        Lo = o[..., :3].astype(np.float32) @ np.array([.2126, .7152, .0722])
        core = fm & (Lo > 200)
        nums[f'muzzle_flash_{i}'] = dict(source_axis_deg=round(d['ang'], 1), mirrored=(i == 0), scale=round(s * f, 4),
                                          fill_pct=round(float((o[..., 3] > 127).mean() * 100), 1),
                                          fire_len_px=int(xs.max() - MUZZLE_PIVOT[0]) if len(xs) else 0,
                                          core_len_px=int(np.nonzero(core)[1].max() - np.nonzero(core)[1].min()) if core.any() else 0,
                                          fire_px=int(fm.sum()), **fringe_stats(o))
    nums['F1_over_F0_flame_length_source'] = round(flame_len[1] / flame_len[0], 2)
    nums['F0_extra_scale_for_2x'] = round(extra0, 3)
    return outs, nums


# ---------------------------------------------------------------- hit
def hit():
    F, a, K = key_sheet(SHEET_H)
    Hh, W = a.shape
    row = (0, Hh // 2)
    bounds = [(0, 457), (459, 917), (919, W)]  # the sheet's own black divider lines at x 457-458 / 917-918
    frames = []
    for i, (x0, x1) in enumerate(bounds):
        rgb = F[row[0]:row[1], x0:x1].copy(); al = a[row[0]:row[1], x0:x1].copy()
        al[:, :5] = 0; al[:, -5:] = 0; al[:5] = 0; al[-5:] = 0
        al = clean_components(al, min_area=10)
        frames.append((rgb, al))
    # centre = centre of the alpha bbox of the main body (alpha > 0.5, components >= 400 px)
    cents, rads = [], []
    for rgb, al in frames:
        m = (al > 0.5).astype(np.uint8)
        n, lab, st, cen = cv2.connectedComponentsWithStats(m, 8)
        body = np.isin(lab, [j for j in range(1, n) if st[j, cv2.CC_STAT_AREA] >= 400])
        ys, xs = np.nonzero(body)
        c = np.array([(xs.min() + xs.max()) / 2, (ys.min() + ys.max()) / 2])
        yy, xx = np.nonzero(al > 0.05)
        r = np.percentile(np.hypot(xx - c[0], yy - c[1]), 99.7)
        cents.append(c); rads.append(r)
    # F1 as generated has an OPEN centre (raft shows through at 83-125 ms, G-FIRE (a) 21 % at K 1.0). The ruling only asks
    # for the open centre on F2, so the shipped F1 tucks F0's fireball (scaled to 1.8 x F1 hole radius) UNDER the
    # F1 ring: the fireball is still burning out while the ring curls away. fire_hit_1_open_* = the untouched F1.
    rgb1, al1 = frames[1]; c1 = cents[1]
    ang = np.linspace(0, 2 * np.pi, 72, endpoint=False); hole = []
    for t in ang:
        for r in range(4, int(rads[1])):
            x, y = int(c1[0] + r * np.cos(t)), int(c1[1] + r * np.sin(t))
            if 0 <= x < al1.shape[1] and 0 <= y < al1.shape[0] and al1[y, x] > 0.5:
                hole.append(r); break
    hole_r = float(np.median(hole))
    f = 1.8 * hole_r / rads[0]  # large enough that its soot rim hides under the F1 ring
    M = rot_scale(0.0, f, cents[0], tuple(c1))
    P0 = np.dstack([frames[0][0] * frames[0][1][..., None], frames[0][1]]).astype(np.float32)
    w0 = cv2.warpAffine(P0, M, (al1.shape[1], al1.shape[0]), flags=cv2.INTER_AREA)
    a_mix = al1 + w0[..., 3] * (1 - al1)
    rgb_mix = (rgb1 * al1[..., None] + w0[..., :3] * (1 - al1[..., None])) / np.maximum(a_mix, 1e-4)[..., None]
    frames.append(frames[1]); frames[1] = (rgb_mix, a_mix)  # frames[3] = the open original, shipped as *_open
    Rmax = max(rads)
    outs, nums = {'hole_r_src_px': hole_r, 'underlay_scale': f}, {}
    for sz in HIT_SIZES:
        s = (sz / 2 - 1) / Rmax
        for i, ((rgb, al), c) in enumerate(zip(frames, cents + [cents[1]])):
            M = rot_scale(0.0, s, c, (sz / 2, sz / 2))
            o_rgb, o_a = warp_premul(soft_cap(rgb), al, M, (sz, sz))
            name = f'fire_hit_{i}_{sz}.png' if i < 3 else f'fire_hit_1_open_{sz}.png'
            o = to_png(os.path.join(FX, name), o_rgb, o_a)
            outs[(i, sz)] = o
            if (sz == 176 or sz == 120) and i < 3:
                fm = fire_mask(o[..., :3].astype(np.float32), o[..., 3] / 255.0)
                nums[f'fire_hit_{i}_{sz}'] = dict(scale=round(s, 4), fill_pct=round(float((o[..., 3] > 127).mean() * 100), 1),
                                                  fire_pct_of_body=round(float(fm.sum() / max(1, (o[..., 3] > 127).sum()) * 100), 1),
                                                  **fringe_stats(o))
        # additive core: disc at the F0 centre, area = 7 % of F0's alpha>0.5 area (ruling: <= 8 %)
        a0 = outs[(0, sz)][..., 3] > 127
        r = np.sqrt(0.07 * a0.sum() / np.pi)
        yy, xx = np.mgrid[0:sz, 0:sz] + 0.5
        d = np.hypot(xx - sz / 2, yy - sz / 2) / r
        core_a = np.clip(1 - d, 0, 1) ** 0.8
        core = np.dstack([np.full((sz, sz), 150.), np.full((sz, sz), 105.), np.full((sz, sz), 30.)])
        Image.fromarray(np.dstack([core, core_a * 255]).round().astype(np.uint8), 'RGBA').save(os.path.join(FX, f'fire_core_add_{sz}.png'))
        nums[f'fire_core_add_{sz}'] = dict(radius_px=round(float(r), 1), area_pct_of_F0=round(float((core_a > 0.02).sum() / a0.sum() * 100), 1))
    nums['hit_common_radius_src_px'] = round(float(Rmax), 1)
    nums['F1_hole_radius_src_px'] = round(outs.pop('hole_r_src_px'), 1); nums['F1_underlay_F0_scale'] = round(outs.pop('underlay_scale'), 3)
    nums['hit_frame_radius_src_px'] = [round(float(x), 1) for x in rads]
    return outs, nums


def light_dark_sheet(muz, hits):
    tiles = []
    def over(o, bg):
        a = o[..., 3:4] / 255.0
        return (o[..., :3] * a + np.array(bg, np.float32) * (1 - a))
    rowsM = [np.hstack([over(o, bg) for o in muz]) for bg in ((24, 24, 28), (235, 235, 235), (162, 131, 91))]
    hs = [hits[(i, 256)] for i in range(3)]
    rowsH = [np.hstack([over(o, bg) for o in hs]) for bg in ((24, 24, 28), (235, 235, 235), (162, 131, 91))]
    wM = rowsM[0].shape[1]; wH = rowsH[0].shape[1]; W = max(wM, wH)
    pad = lambda x: np.pad(x, ((0, 0), (0, W - x.shape[1]), (0, 0)), constant_values=60)
    Image.fromarray(np.vstack([pad(r) for r in rowsM + rowsH]).clip(0, 255).astype(np.uint8)).save(os.path.join(QA, 'fx_key_light_dark.png'))


def main():
    os.makedirs(FX, exist_ok=True); os.makedirs(QA, exist_ok=True)
    muz, nm = muzzle()
    hits, nh = hit()
    light_dark_sheet(muz, hits)
    nums = dict(muzzle=nm, hit=nh)
    json.dump(nums, open(os.path.join(QA, 'numbers_fx_r2.json'), 'w'), indent=1)
    print(json.dumps(nums, indent=1))


if __name__ == '__main__':
    main()
