"""qa_gun_d14.py - composite-back, recoil preview and fringe gates for the d14 carriage cut.

  python qa_gun_d14.py      -> qa/numbers_gun.json, qa/rest_diff_*.png, qa/recoil_*.png, qa/fringe_*.png

Draw order the rig must use (bottom -> top): desktop-d14 (CSS) | basepatch_<g> | carriage_<g> | occluder_<g> | FX.
"""
import json, os
import numpy as np, cv2
from PIL import Image
from cut_gun_d14 import IMG, OUT
from patch_gun_d14 import composite, lab

geo = json.load(open(os.path.join(OUT, 'geometry_d14.json')))
os.makedirs(os.path.join(OUT, 'qa'), exist_ok=True)


def L709(rgb):
    return rgb[..., 0] * 0.2126 + rgb[..., 1] * 0.7152 + rgb[..., 2] * 0.0722


def load(n):
    return np.array(Image.open(os.path.join(OUT, n)).convert('RGBA')).astype(np.float32)


def stack(name, shift=(0.0, 0.0), patch=True, occl=True):
    g = geo['guns'][name]
    img = IMG.astype(np.float32).copy()
    if patch:
        img = composite(img, load(g['basepatch_png']), g['basepatch_offset'])
    img = composite(img, load(g['carriage_png']), g['carriage_offset'], shift)
    if occl:
        img = composite(img, load(g['occluder_png']), g['occluder_offset'])
    return img


out = {}
rows = []
for name, g in geo['guns'].items():
    r = {}
    x0, y0, x1, y1 = g['carriage_bbox']
    X0, Y0, X1, Y1 = x0 - 50, y0 - 40, x1 + 50, y1 + 60
    orig = IMG.astype(np.float32)
    rest = stack(name)
    d = np.abs(rest - orig).max(2)
    dL = np.abs(L709(rest) - L709(orig))
    r['rest_vs_d14'] = dict(max_abs_rgb=round(float(d.max()), 2), mean_abs_rgb_region=round(float(d[Y0:Y1, X0:X1].mean()), 4),
                            px_dL_gt8=int((dL > 8).sum()), px_dL_gt2=int((dL > 2).sum()),
                            carriage_px=int((load(g['carriage_png'])[..., 3] > 0).sum()))
    # integer registration: shift the carriage layer +-3 px and find the minimum error vs d14 on its own alpha
    car = load(g['carriage_png']); a = car[..., 3] / 255
    ox, oy = g['carriage_offset']; h, w = a.shape
    best = None
    for dy in range(-3, 4):
        for dx in range(-3, 4):
            ref = orig[oy + dy:oy + dy + h, ox + dx:ox + dx + w, :3]
            e = float((np.abs(car[..., :3] - ref).mean(2) * (a > 0.99)).sum() / (a > 0.99).sum())
            if best is None or e < best[0]:
                best = (e, dx, dy)
    r['carriage_best_integer_shift'] = dict(dx=best[1], dy=best[2], mean_abs_err_opaque=round(best[0], 3))
    # rest diff image (x8 gain)
    dimg = np.clip(np.abs(rest - orig)[Y0:Y1, X0:X1] * 8, 0, 255).astype(np.uint8)
    Image.fromarray(dimg).save(os.path.join(OUT, 'qa', f'rest_diff_x8_{name}.png'))
    # recoil peak and overshoot previews (18 % L back, 4 % L forward along the measured axis)
    ax = np.array(g['muzzle_dir_image']); L = g['carriage_length_L']
    peak = stack(name, tuple(-ax * 0.18 * L)); over = stack(name, tuple(ax * 0.04 * L))
    nopatch = stack(name, tuple(-ax * 0.18 * L), patch=False)
    tiles = [orig, rest, peak, over, nopatch]
    strip = np.hstack([t[Y0:Y1, X0:X1] for t in tiles]).clip(0, 255).astype(np.uint8)
    Image.fromarray(strip).save(os.path.join(OUT, 'qa', f'recoil_strip_{name}.png'))
    rows.append(strip)
    # revealed area at peak (px the rest carriage covered that the moved one no longer covers)
    A0 = np.zeros(orig.shape[:2], np.float32); A0[oy:oy + h, ox:ox + w] = a
    M = np.float32([[1, 0, -ax[0] * 0.18 * L], [0, 1, -ax[1] * 0.18 * L]])
    A1 = cv2.warpAffine(A0, M, (A0.shape[1], A0.shape[0]))
    r['revealed_px_at_peak'] = int(((A0 > 0.5) & (A1 < 0.5)).sum())
    # fringe: composite over light (235) and dark (20); per inward ring k (0 = outermost), mean |dL| vs the ring 4 px in
    dist = cv2.distanceTransform((a > 0).astype(np.uint8), cv2.DIST_L2, 3)
    ring_stats = {}
    for bgv, nm in ((235.0, 'light'), (20.0, 'dark')):
        comp = car[..., :3] * a[..., None] + bgv * (1 - a[..., None])
        Lc = L709(comp)
        inner = (dist > 4) & (dist <= 6)
        # local reference: blur of the inner band's luminance pushed outwards
        num = cv2.GaussianBlur(Lc * inner, (0, 0), 3); den = cv2.GaussianBlur(inner.astype(np.float32), (0, 0), 3)
        ref = num / np.maximum(den, 1e-3)
        ks = {}
        for k in range(0, 4):
            m = (dist > k) & (dist <= k + 1) & (den > 0.05)
            ks[f'ring{k}'] = round(float(np.abs(Lc - ref)[m].mean()), 2)
        ks['inner_self_variation'] = round(float(np.abs(Lc - ref)[inner & (den > 0.05)].mean()), 2)
        ring_stats[nm] = ks
    r['fringe_dL_by_ring'] = ring_stats
    r['partial_alpha_px'] = int(((a > 0) & (a < 1)).sum())
    cnts, _ = cv2.findContours((a > 0).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    per = float(sum(cv2.arcLength(c, True) for c in cnts))
    r['partial_alpha_band_width_px'] = round(r['partial_alpha_px'] / per, 3)
    # stone contamination: the d14 floor/parapet is low-saturation (S~0.2-0.3), the wood S>0.45. Mean S and the share
    # of stone-like px (S<0.30 and L709>110, i.e. not the dark shaded wood) per ring, over the layer's own RGB
    hsvc = cv2.cvtColor(car[..., :3].clip(0, 255).astype(np.uint8), cv2.COLOR_RGB2HSV_FULL).astype(np.float32)
    Sc = hsvc[..., 1] / 255; Lc = L709(car[..., :3])
    st = {}
    for k in range(0, 4):
        m = (dist > k) & (dist <= k + 1) & (a > 0.05)
        st[f'ring{k}'] = dict(S_mean=round(float(Sc[m].mean()), 3), stone_like_pct=round(float(((Sc < 0.30) & (Lc > 110))[m].mean() * 100), 2))
    m = dist > 6
    st['interior'] = dict(S_mean=round(float(Sc[m].mean()), 3), stone_like_pct=round(float(((Sc < 0.30) & (Lc > 110))[m].mean() * 100), 2))
    r['stone_contamination_by_ring'] = st
    out[name] = r
    # checker sheets
    ys, xs = np.mgrid[:h, :w]
    chk = np.where(((ys // 8 + xs // 8) % 2) == 0, 235, 20)[..., None].astype(np.float32)
    lite = car[..., :3] * a[..., None] + 235 * (1 - a[..., None]); dark = car[..., :3] * a[..., None] + 20 * (1 - a[..., None])
    ck = car[..., :3] * a[..., None] + chk * (1 - a[..., None])
    Image.fromarray(np.hstack([lite, dark, ck]).clip(0, 255).astype(np.uint8)).resize((w * 6, h * 2), Image.NEAREST).save(os.path.join(OUT, 'qa', f'fringe_{name}.png'))

json.dump(out, open(os.path.join(OUT, 'qa', 'numbers_gun.json'), 'w'), indent=1)
print(json.dumps(out, indent=1))
