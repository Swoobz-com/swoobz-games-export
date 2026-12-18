"""fx_d14.py - procedural ($0) fire plates for the d14 cannon rig. Re-runnable, deterministic (fixed seeds).

  python fx_d14.py  -> fx/fire_burst_{0,1}_{256,176,120}.png, fx/fire_core_add_{256,176,120}.png,
                       fx/muzzle_flash_{0,1,2}.png, qa/numbers_fx.json, qa/fx_sheet.png, qa/gfire_sim.png

HIT burst (NORMAL blend) + small ADDITIVE core. Sizes: 256 master, 176 = desktop cell 88 px @2x, 120 = phone cell 60 px
@2x. At rig scale 1.0 the burst's tongue tips touch the canvas edge, so its diameter = one cell width.
Muzzle flash: 3 frames, local +x = muzzle direction, pivot (MUZZLE_PIVOT) = the muzzle mouth; solid alpha-255 core.
d14's key light comes from the upper right (cast shadows fall lower-left); the plates bake a lighter lobe on local
upper side (-y) and a darker rim on the lower side, which stays "up" on screen for both guns (bl rotates -28.4 deg,
br is the mirror image).
"""
import json, os
import numpy as np, cv2
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
FX = os.path.join(HERE, 'fx'); QA = os.path.join(HERE, 'qa')
os.makedirs(FX, exist_ok=True); os.makedirs(QA, exist_ok=True)
SS = 4  # supersampling for clean edges
MUZZLE_PIVOT = (20, 96)
MUZZLE_SIZE = (288, 192)


def hsv2rgb(h, s, v):
    hsv = np.dstack([h, s, v]).astype(np.float32)          # float HSV in OpenCV: H 0-360, S/V 0-1
    return cv2.cvtColor(hsv, cv2.COLOR_HSV2RGB) * 255.0


def smooth(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t)


def downsample(rgba_premul, n):
    return cv2.resize(rgba_premul, None, fx=1 / n, fy=1 / n, interpolation=cv2.INTER_AREA)


def to_straight(p):
    a = p[..., 3:4]
    rgb = np.where(a > 1e-4, p[..., :3] / np.maximum(a, 1e-4), 0)
    return np.dstack([rgb.clip(0, 255), (a * 255).clip(0, 255)]).round().astype(np.uint8)


def bleed(rgba):
    al = rgba[..., 3]
    if (al == 0).any() and (al > 0).any():
        _, lab = cv2.distanceTransformWithLabels((al == 0).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
        lut = np.zeros((lab.max() + 1, 3), np.uint8); lut[lab[al > 0]] = rgba[..., :3][al > 0]
        z = al == 0; rgba[..., :3][z] = lut[lab[z]]
    return rgba


def fire_colour(d, up, hue_in=30.0, hue_body=25.0, hue_rim=18.0):
    """d = 0 centre .. 1 silhouette; up = -1..1 light term (upper side lighter)."""
    h = hue_in + (hue_body - hue_in) * smooth(0.18, 0.45, d) + (hue_rim - hue_body) * smooth(0.72, 0.98, d)
    s = 0.80 + 0.12 * smooth(0.3, 0.9, d)
    v = 1.0 - 0.18 * smooth(0.70, 1.0, d) - 0.07 * np.clip(-up, 0, 1) + 0.0 * up
    return hsv2rgb(h, np.clip(s, 0, 1), np.clip(v, 0, 1))


def star(r, th, R, K, base, seed, twist, sharp=1.1, minor=0.72):
    """flame-tongue silhouette radius per pixel: K pointed major tongues + K minor tongues between them, jittered
    phase/length/width, and a pinwheel curl so the tips lick sideways. sharp>1 = concave (spiky) tongue sides."""
    rng = np.random.default_rng(seed)
    ph = rng.uniform(0, 2 * np.pi)
    thw = th + twist * (r / R) ** 1.6
    prof = np.zeros_like(r)
    for i in range(2 * K):
        a0 = ph + np.pi * i / K + rng.uniform(-0.18, 0.18) * np.pi / K
        ln = (rng.uniform(0.86, 1.0) if i % 2 == 0 else rng.uniform(minor - 0.08, minor + 0.06))
        hw = (np.pi / K) * (rng.uniform(0.95, 1.25) if i % 2 == 0 else rng.uniform(0.7, 0.9))
        dth = np.abs(np.angle(np.exp(1j * (thw - a0))))
        prof = np.maximum(prof, np.clip(1 - dth / hw, 0, 1) ** sharp * ln)
    return R * (base + (1 - base) * prof)


def burst(size=256, seed=11, stage=0):
    """stage 0 = contact frame (solid body, tongues out); stage 1 = +60..150 ms (tongues longer and curled, centre
    opening so the flames ring the numeral)."""
    N = size * SS; c = (N - 1) / 2; R = N / 2 * 0.985
    y, x = np.mgrid[:N, :N].astype(np.float32)
    dx, dy = x - c, y - c
    r = np.hypot(dx, dy); th = np.arctan2(dy, dx)
    up = (-dy / R) * 0.8 + (dx / R) * 0.2            # upper(-right) side lighter: d14 key light
    if stage == 0:
        rr = star(r, th, R, 8, 0.53, seed, 0.35, 1.05)
        rin = star(r, th + 0.3, R * 0.64, 7, 0.52, seed + 1, 0.25, 1.0)
    else:
        rr = star(r, th + 0.1, R, 8, 0.42, seed, 0.65, 1.25)
        rin = star(r, th + 0.5, R * 0.60, 7, 0.45, seed + 1, 0.45, 1.2)
    d = r / rr
    a_out = np.clip((1.0 - d) * rr / (0.9 * SS) + 0.5, 0, 1)
    din = r / rin
    a_in = np.clip((1.0 - din) * rin / (0.9 * SS) + 0.5, 0, 1)
    h = 26.0 - 6.0 * smooth(0.74, 0.99, d)
    sat = 0.88 + 0.06 * smooth(0.74, 0.99, d)
    v = 1.0 - 0.20 * smooth(0.76, 1.0, d) - 0.10 * np.clip(-up, 0, 1)
    rgb = hsv2rgb(h, sat, np.clip(v, 0, 1))
    rgb_in = hsv2rgb(np.full_like(r, 30.0), np.full_like(r, 0.76), np.clip(1.0 - 0.05 * np.clip(-up, 0, 1), 0, 1))
    k = a_in * smooth(1.0, 0.75, din) ** 0.6
    rgb = rgb * (1 - k[..., None]) + rgb_in * k[..., None]
    alpha = a_out
    if stage == 1:
        alpha = alpha * (0.15 + 0.85 * smooth(0.16 * R, 0.40 * R, r))
    return np.dstack([rgb * alpha[..., None], alpha]).astype(np.float32)


def core_add(size=256):
    N = size * SS; c = (N - 1) / 2
    y, x = np.mgrid[:N, :N].astype(np.float32)
    r = np.hypot(x - c, y - c) / (N / 2)
    a = np.clip(1 - smooth(0.0, 0.30, r), 0, 1) ** 1.2      # radius 0.30 of the burst radius
    col = np.array([150, 105, 30], np.float32)               # additive amount at alpha 1 (yellow push, never white)
    prem = np.dstack([col[None, None] * a[..., None], a]).astype(np.float32)
    return prem


def muzzle(frame, seed=5):
    """3 frames; +x = muzzle direction, MUZZLE_PIVOT = the muzzle mouth. 0: tight bright blast with a solid core,
    1: widest fan (peak), 2: dispersing tongues, darker, no core."""
    rng = np.random.default_rng(seed + frame)
    W, H = MUZZLE_SIZE[0] * SS, MUZZLE_SIZE[1] * SS
    px, py = MUZZLE_PIVOT[0] * SS, MUZZLE_PIVOT[1] * SS
    y, x = np.mgrid[:H, :W].astype(np.float32)
    dx, dy = x - px, y - py
    r = np.hypot(dx, dy); th = np.arctan2(dy, dx)
    L = W - px
    cfg = {0: dict(n=5, spread=34, ln=(0.72, 0.86), core=0.19, hs=0.0, sharp=0.9, hw=(17, 22), curl=0.10),
           1: dict(n=7, spread=48, ln=(0.86, 1.0), core=0.13, hs=-2.0, sharp=1.0, hw=(15, 20), curl=0.14),
           2: dict(n=6, spread=46, ln=(0.66, 0.84), core=0.0, hs=-5.0, sharp=1.2, hw=(13, 17), curl=0.18)}[frame]
    prof = np.zeros_like(r)
    angs = np.linspace(-cfg['spread'], cfg['spread'], cfg['n'])
    for a in angs:
        a = np.radians(a + rng.uniform(-4, 4))
        fall = np.cos(a) ** 3.0                               # side tongues shorter than the forward ones
        ln = rng.uniform(*cfg['ln']) * fall
        hw = np.radians(rng.uniform(*cfg['hw']))
        curl = cfg['curl'] * np.sign(a) * (r / L) ** 1.5               # tips curl outward
        dth = np.abs(np.angle(np.exp(1j * (th - a - curl))))
        prof = np.maximum(prof, ln * L * np.clip(1 - dth / hw, 0, 1) ** cfg['sharp'])
    base_r = 0.22 * L
    rr = np.maximum(prof, base_r * (np.abs(th) < np.radians(95)))
    d = np.where(rr > 0, r / np.maximum(rr, 1e-3), 9)
    inside = np.clip((1.0 - d) * np.maximum(rr, 1) / (0.9 * SS) + 0.5, 0, 1)
    inside[dx < -0.08 * L] = 0
    if frame == 2:
        inside = inside * (0.35 + 0.65 * smooth(0.10 * L, 0.35 * L, r)) * 0.94
    up = -dy / (0.5 * H)
    h = 26.0 + cfg['hs'] - 7.0 * smooth(0.72, 0.99, d)
    sat = 0.88 + 0.06 * smooth(0.72, 0.99, d)
    v = 1.0 - 0.22 * smooth(0.74, 1.0, d) - 0.10 * np.clip(-up, 0, 1) - (0.12 if frame == 2 else 0)
    rgb = hsv2rgb(h, sat, np.clip(v, 0, 1))
    # inner lighter flame along the axis
    rin = 0.55 * rr
    kin = smooth(1.0, 0.6, r / np.maximum(rin, 1e-3)) * (1 if frame < 2 else 0.5)
    rgb_in = hsv2rgb(np.full_like(r, 30.0 + cfg['hs'] * 0.5), np.full_like(r, 0.76), np.ones_like(r))
    rgb = rgb * (1 - kin[..., None]) + rgb_in * kin[..., None]
    if cfg['core'] > 0:                                     # solid alpha-255 core, yellow but not blown (L709 < 225)
        core_r = cfg['core'] * L
        k = 1 - smooth(0.55 * core_r, core_r, r)
        corecol = np.array([255, 212, 110], np.float32)
        rgb = rgb * (1 - k[..., None]) + corecol * k[..., None]
        inside = np.maximum(inside, k)
    return np.dstack([rgb * inside[..., None], inside]).astype(np.float32)


def L709(rgb):
    return rgb[..., 0] * 0.2126 + rgb[..., 1] * 0.7152 + rgb[..., 2] * 0.0722


def fire_stats(rgba):
    a = rgba[..., 3] / 255.0; m = a > 0.5
    hsv = cv2.cvtColor(rgba[..., :3], cv2.COLOR_RGB2HSV_FULL).astype(np.float32)
    H = hsv[..., 0] * 360 / 256; S = hsv[..., 1] / 255
    fire = (H >= 20) & (H <= 30) & (S >= 0.75)
    return dict(canvas_fill_pct=round(float(m.mean() * 100), 1), fire_hue_20_30_S075_pct_of_body=round(float(fire[m].mean() * 100), 1),
                body_hue_median=round(float(np.median(H[m])), 1), body_S_median=round(float(np.median(S[m])), 3),
                body_L709_max=round(float(L709(rgba[..., :3].astype(np.float32))[m].max()), 1), alpha255_px=int((rgba[..., 3] == 255).sum()))


def gfire_sim(burst_rgba, core_rgba, cell_px, scale, bg):
    """G-FIRE proxy (gateotty r3): burst NORMAL + core ADDITIVE at rig scale over a flat cell of colour bg."""
    size = int(round(cell_px * scale)); cell = np.ones((cell_px, cell_px, 3), np.float32) * np.array(bg, np.float32)
    b = cv2.resize(burst_rgba, (size, size), interpolation=cv2.INTER_AREA).astype(np.float32)
    cr = cv2.resize(core_rgba, (size, size), interpolation=cv2.INTER_AREA).astype(np.float32)
    canvas = np.zeros((max(size, cell_px),) * 2 + (3,), np.float32); off = (canvas.shape[0] - cell_px) // 2
    canvas[off:off + cell_px, off:off + cell_px] = cell
    o = (canvas.shape[0] - size) // 2
    reg = canvas[o:o + size, o:o + size]
    ab = b[..., 3:] / 255; reg[:] = b[..., :3] * ab + reg * (1 - ab)
    ac = cr[..., 3:] / 255; reg[:] = np.minimum(255, reg + cr[..., :3] * ac)
    out = canvas[off:off + cell_px, off:off + cell_px]
    dL = L709(out) - L709(cell)
    lit = dL > 30
    hsv = cv2.cvtColor(out.clip(0, 255).astype(np.uint8), cv2.COLOR_RGB2HSV_FULL).astype(np.float32)
    H = hsv[..., 0] * 360 / 256; S = hsv[..., 1] / 255
    firec = (H >= 20) & (H <= 30) & (S >= 0.75)
    firec_loose = (H <= 50) & (S >= 0.45)
    return out, dict(lit_pct_of_cell=round(float(lit.mean() * 100), 1),
                     fire_20_30_S075_pct_of_lit=round(float(firec[lit].mean() * 100) if lit.any() else 0, 1),
                     fire_loose_pct_of_lit=round(float(firec_loose[lit].mean() * 100) if lit.any() else 0, 1),
                     whiteout_L235_pct_of_cell=round(float((L709(out) > 235).mean() * 100), 2))


def main():
    nums = {'burst': {}, 'core': {}, 'muzzle': {}, 'gfire_proxy': {}}
    files = {}
    masters = {}
    for st in (0, 1):
        pm = burst(256, seed=11, stage=st)
        for sz in (256, 176, 120):
            rg = bleed(to_straight(downsample(pm if sz == 256 else cv2.resize(pm, (sz * SS, sz * SS), interpolation=cv2.INTER_AREA), SS)))
            fn = f'fire_burst_{st}_{sz}.png'; Image.fromarray(rg, 'RGBA').save(os.path.join(FX, fn)); files[fn] = rg.shape[:2]
            if sz == 256: masters[f'burst{st}'] = rg
        nums['burst'][f'fire_burst_{st}'] = fire_stats(masters[f'burst{st}'])
    pc = core_add(256)
    for sz in (256, 176, 120):
        rg = bleed(to_straight(downsample(pc if sz == 256 else cv2.resize(pc, (sz * SS, sz * SS), interpolation=cv2.INTER_AREA), SS)))
        fn = f'fire_core_add_{sz}.png'; Image.fromarray(rg, 'RGBA').save(os.path.join(FX, fn))
        if sz == 256: masters['core'] = rg
    ca = masters['core'][..., 3] / 255; ba = masters['burst0'][..., 3] / 255
    nums['core'] = dict(core_area_pct_of_burst_area=round(float((ca > 0.1).sum() / (ba > 0.5).sum() * 100), 1),
                        additive_rgb_at_alpha1=[150, 105, 30])
    for f in (0, 1, 2):
        rg = bleed(to_straight(downsample(muzzle(f), SS)))
        fn = f'muzzle_flash_{f}.png'; Image.fromarray(rg, 'RGBA').save(os.path.join(FX, fn)); masters[f'm{f}'] = rg
        st = fire_stats(rg)
        cy, cx = MUZZLE_PIVOT[1], MUZZLE_PIVOT[0]
        st['alpha_at_pivot'] = int(rg[cy, cx + 2, 3])
        ys, xs = np.nonzero(rg[..., 3] > 127)
        st['length_px'] = int(xs.max() - MUZZLE_PIVOT[0]); st['width_px'] = int(ys.max() - ys.min())
        nums['muzzle'][fn] = st
    # G-FIRE proxy over flat cells (the real gate is gateotty's, over the real cell with the boat)
    sims = []
    for cell_px, key in ((88, 'desktop_88'), (60, 'phone_60')):
        for bg, bgn in (((196, 160, 112), 'tan_raft'), ((40, 110, 130), 'dark_water')):
            for sc in (1.0, 1.25):
                out, s = gfire_sim(masters['burst0'], masters['core'], cell_px, sc, bg)
                nums['gfire_proxy'][f'{key}_{bgn}_scale{sc}'] = s
                sims.append(cv2.resize(out, (176, 176), interpolation=cv2.INTER_NEAREST))
    Image.fromarray(np.hstack(sims).clip(0, 255).astype(np.uint8)).save(os.path.join(QA, 'gfire_sim.png'))
    # the G-FIRE "lit = dL>30" term is HOST-dependent: brightest colour inside the fire window (hue 30, S 0.75, V 1)
    top = hsv2rgb(np.full((1, 1), 30.0), np.full((1, 1), 0.75), np.full((1, 1), 1.0))[0, 0]
    nums['fire_window_max_L709'] = round(float(L709(top[None])[0]), 1)
    sweep = {}
    for hostL in (60, 90, 120, 140, 155, 170):
        g = hostL / 255.0
        _, s_ = gfire_sim(masters['burst0'], masters['core'], 88, 1.25, (hostL, hostL, hostL))
        sweep[f'grey_host_L{hostL}'] = s_
    nums['gfire_host_sweep_desktop_scale1.25'] = sweep
    # sheet over checker / dark / light
    def over(rg, bgv):
        a = rg[..., 3:] / 255.0
        return rg[..., :3] * a + bgv * (1 - a)
    tiles = []
    for k in ('burst0', 'burst1', 'core'):
        rg = masters[k].astype(np.float32)
        if k == 'core':
            a = rg[..., 3:] / 255; tiles.append(np.minimum(255, 30 + rg[..., :3] * a)); continue
        tiles += [over(rg, 235), over(rg, 25)]
    sheet1 = np.hstack([cv2.resize(t.astype(np.float32), (256, 256)) for t in tiles])
    mz = [over(masters[f'm{f}'].astype(np.float32), 25) for f in (0, 1, 2)]
    sheet2 = np.hstack(mz + [np.zeros((MUZZLE_SIZE[1], sheet1.shape[1] - 3 * MUZZLE_SIZE[0], 3), np.float32)])
    Image.fromarray(np.vstack([sheet1, sheet2]).clip(0, 255).astype(np.uint8)).save(os.path.join(QA, 'fx_sheet.png'))
    json.dump(nums, open(os.path.join(QA, 'numbers_fx.json'), 'w'), indent=1)
    print(json.dumps(nums, indent=1))


if __name__ == '__main__':
    main()
