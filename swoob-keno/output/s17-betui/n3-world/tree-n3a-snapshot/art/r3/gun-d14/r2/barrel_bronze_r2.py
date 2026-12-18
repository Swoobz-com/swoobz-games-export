"""barrel_bronze_r2.py - RULING-GUNS §1: free ($0) gradient-map remap of the round-1 violet-iron barrel to d14 bronze.

Geometry, alpha and size are untouched; only RGB of barrel pixels changes. Wood/bolt fragments that the round-1 cut carries
(S > 0.35, hue 0-45 deg) keep their colour.
  luminance -> #5E3426 (t=0) / #955A47 (t=0.5) / #CE9577 (t=1), extrapolated below t=0 toward #3A1F17 for core shadow
  band pixels (the old blue-grey rings/rim, soft weight from B-R) use the same ramp with the mid stop at #6E3F2E
Acceptance (ruling): mean dE00 <= 8 to d14 barrel samples (d14.jpg, capsules along both painted barrels);
                     >= 15 to the stone (#746667 and the real stone ring around the barrel in the composite).

  python r2/barrel_bronze_r2.py -> r2/barrel/barrel_{bl,br}.png, r2/barrel/barrel_bronze_numbers.json,
                                   r2/qa/barrel_bronze_{bl,br}.png (d14 | r1 iron | r2 bronze composite)
"""
import json, os, sys
import numpy as np, cv2
from PIL import Image
from skimage.color import rgb2lab, deltaE_ciede2000

R2 = os.path.dirname(os.path.abspath(__file__)); PK = os.path.dirname(R2)
sys.path.insert(0, PK)
os.chdir(PK)
from cut_gun_d14 import IMG  # the shipped backdrop desktop-d14.png (read-only)
from patch_gun_d14 import composite

hexrgb = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], np.float32)
S0, S1, S2, BAND, DEEP = map(hexrgb, ['#5E3426', '#955A47', '#CE9577', '#6E3F2E', '#3A1F17'])
STONE = hexrgb('#746667')
D14 = np.array(Image.open(os.path.join(PK, '..', '..', 'directions', 'd14.jpg')).convert('RGB')).astype(np.float32)
# d14 barrel centrelines (d14.jpg px), picked on a 2x crop grid, +-3 px; radius stays inside the barrel body
D14_CAPS = {'bl': ((190, 1205), (400, 1105), 32), 'br': ((2575, 1215), (2350, 1110), 32)}
# solved Lab trim on the ruling ramp (see solve_trim): L* scale/offset and chroma gain; filled in main()
TRIM = dict(a=1.0, b=0.0, k=1.0)


def ramp(t, mid):
    t = t[..., None]
    lo = DEEP + (S0 - DEEP) * np.clip(t + 0.4, 0, 0.4) / 0.4
    a = S0 + (mid - S0) * np.clip(t / 0.5, 0, 1)
    b = mid + (S2 - mid) * np.clip((t - 0.5) / 0.5, 0, 1)
    return np.where(t < 0, lo, np.where(t < 0.5, a, b))


def lab(p):
    return rgb2lab(np.clip(p, 0, 255).reshape(-1, 1, 3) / 255.0).reshape(-1, 3)


def d14_samples(g):
    (x0, y0), (x1, y1), r = D14_CAPS[g]
    m = np.zeros(D14.shape[:2], np.uint8); cv2.line(m, (x0, y0), (x1, y1), 1, 2 * r)
    p = D14[m > 0]
    hsv = cv2.cvtColor(p.reshape(-1, 1, 3).astype(np.uint8), cv2.COLOR_RGB2HSV_FULL).reshape(-1, 3).astype(np.float32)
    # bronze only: drop stone (S<0.2), wood/flame (S>0.62) and sky (hue>40)
    keep = (hsv[:, 1] / 255 > 0.2) & (hsv[:, 1] / 255 < 0.62) & (hsv[:, 0] * 360 / 256 < 40)
    return p[keep]


def quant_de(Lo, Lr):
    q = np.linspace(1, 99, 99) / 100
    qo = np.sort(Lo[:, 0]); qr = np.sort(Lr[:, 0])
    io = np.argsort(Lo[:, 0])[(q * (len(Lo) - 1)).astype(int)]; ir = np.argsort(Lr[:, 0])[(q * (len(Lr) - 1)).astype(int)]
    return float(deltaE_ciede2000(Lo[io], Lr[ir]).mean())


def trim_lab(Lx, a, b, k):
    o = Lx.copy(); o[..., 0] = Lx[..., 0] * a + b; o[..., 1:] *= k
    return o


def ramp_rgb(g):
    a = np.array(Image.open(f'barrel/barrel_{g}.png').convert('RGBA')).astype(np.float32)
    rgb, al = a[..., :3], a[..., 3]
    hsv = cv2.cvtColor(rgb.astype(np.uint8), cv2.COLOR_RGB2HSV_FULL).astype(np.float32)
    H = hsv[..., 0] * 360 / 256; S = hsv[..., 1] / 255
    # wood/bolt fragments of the EDIT's re-drawn carriage ride in the round-1 barrel cut; 96-99 % of them lie over the
    # ORIGINAL d14 carriage, so they are removed from the barrel layer (alpha 0) and the real carriage shows through.
    # Kept as bronze they read as a rust patch (seen in the first r2 pass).
    wood = (S > 0.28) & (H < 45) & (rgb[..., 0] > rgb[..., 2] + 15) & (al > 0)
    wood = cv2.morphologyEx(wood.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
    wood = cv2.morphologyEx(wood, cv2.MORPH_OPEN, np.ones((2, 2), np.uint8))
    n, lab_, st, _ = cv2.connectedComponentsWithStats(wood, 8)
    wood = np.isin(lab_, [i for i in range(1, n) if st[i, cv2.CC_STAT_AREA] >= 12])
    wsoft = cv2.GaussianBlur(cv2.dilate(wood.astype(np.uint8), np.ones((3, 3), np.uint8)).astype(np.float32), (0, 0), 0.7)
    al = al * (1 - np.clip(wsoft, 0, 1))
    body = (al > 0) & ~wood
    L = rgb @ np.array([0.2126, 0.7152, 0.0722], np.float32)
    # isolated dark specks of the edit's texture (invisible on iron, loud on bronze): grey closing where it lifts > 18
    Lc = cv2.morphologyEx(L, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)))
    L = np.where((Lc - L > 18) & body & (cv2.erode((al > 250).astype(np.uint8), np.ones((5, 5), np.uint8)) > 0), Lc, L)
    p5, p95 = np.percentile(L[body & (al > 250)], [5, 95])
    t = (L - p5) / (p95 - p5)
    bandw = cv2.GaussianBlur(np.clip((rgb[..., 2] - rgb[..., 0]) / 20.0, 0, 1), (0, 0), 1.2)
    new = ramp(t, S1) * (1 - bandw[..., None]) + ramp(t, BAND) * bandw[..., None]
    return rgb, al, body, wood, new, (p5, p95)


def stone_ring(g, al, off):
    M = np.zeros(IMG.shape[:2], np.uint8); h, w = al.shape
    M[off[1]:off[1] + h, off[0]:off[0] + w] = (al > 128)
    ring = (cv2.dilate(M, np.ones((29, 29), np.uint8)) > 0) & ~(cv2.dilate(M, np.ones((13, 13), np.uint8)) > 0)
    rp = IMG[ring].astype(np.float32)
    rh = cv2.cvtColor(rp.reshape(-1, 1, 3).astype(np.uint8), cv2.COLOR_RGB2HSV_FULL).reshape(-1, 3) / 255.0
    return lab(rp[rh[:, 1] < 0.25]).mean(0)


def apply_trim(new, body, a, b, k):
    Lx = rgb2lab(np.clip(new, 0, 255) / 255.0)
    from skimage.color import lab2rgb
    return np.where(body[..., None], lab2rgb(trim_lab(Lx, a, b, k)) * 255.0, new)


def quantile_transfer(g, pooled, k, dl=0.0):
    """pass 2 (shipped): L* by rank -> the d14 barrels' pooled L* distribution; a*b* = d14's conditional mean at that
    L* (d14 bronze is low-chroma in shadow, richer in the light) x chroma gain k; band pixels pulled toward #6E3F2E."""
    rgb, al, body, wood, new, _ = ramp_rgb(g)
    L = rgb @ np.array([0.2126, 0.7152, 0.0722], np.float32)
    Lc = cv2.morphologyEx(L, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)))
    L = np.where((Lc - L > 18) & body, Lc, L)
    solid = body & (al > 250)
    srt = np.sort(L[solid])
    p = np.searchsorted(srt, L, side='left') / max(1, len(srt) - 1)
    ref = np.sort(pooled[:, 0])
    Lout = np.interp(np.clip(p, 0, 1), np.linspace(0, 1, len(ref)), ref)
    Lout = Lout + dl * (1 - np.clip((Lout - 60) / 25, 0, 1))   # darken shadows/mids, keep the specular
    bins = np.arange(10, 95, 3.0); am, bm_ = [], []
    for b0 in bins:
        m = np.abs(pooled[:, 0] - b0) < 4
        am.append(pooled[m, 1].mean() if m.sum() > 20 else np.nan); bm_.append(pooled[m, 2].mean() if m.sum() > 20 else np.nan)
    am, bm_ = np.array(am), np.array(bm_); ok = ~np.isnan(am)
    A = np.interp(Lout, bins[ok], am[ok]) * k; Bb = np.interp(Lout, bins[ok], bm_[ok]) * k
    bandw = cv2.GaussianBlur(np.clip((rgb[..., 2] - rgb[..., 0]) / 20.0, 0, 1), (0, 0), 1.2)
    # bands (the old blue-grey rings) toward the ruling's band tone #6E3F2E (L* ~33): L* pulled 35 % toward 33 and chroma
    # held at the body level - without this they rank as the lightest pixels and turn brass-gold
    Lout = Lout + (33.0 - Lout) * 0.35 * bandw
    A = A * (1 - 0.25 * bandw); Bb = Bb * (1 - 0.25 * bandw)
    from skimage.color import lab2rgb
    out = lab2rgb(np.dstack([Lout, A, Bb])) * 255.0
    return rgb, al, body, wood, np.where(body[..., None], out, rgb)


def main():
    geo = json.load(open('geometry_d14.json')); bm = json.load(open('barrel/barrel_meta.json'))
    G = {g: ramp_rgb(g) for g in ('bl', 'br')}
    refs = {g: lab(d14_samples(g)) for g in G}
    pooled = np.vstack(list(refs.values()))
    st_hex = lab(STONE[None])[0]
    rings = {g: stone_ring(g, G[g][1], bm[g]['barrel_offset']) for g in G}
    # pass 1 (logged, rejected on sight: flat salmon clay): the ruling's ramp; its pooled quantile dE00 for the record
    base_qd = quant_de(np.vstack([lab(G[g][4][G[g][2] & (G[g][1] > 250)]) for g in G]), pooled)
    # pass 2: quantile transfer; solve the smallest chroma gain k with both stone distances >= 15.3 on both guns
    # smallest chroma gain k (x d14's own conditional a*b*) with both stone distances >= 15.3 on both guns. Darkening
    # (an L* offset) was tried and does not help: at L* 33-46 the stone distance stays 11-15 while the quantile match
    # to d14 degrades to 10-14 (grid logged in PACK-LOG). d14's OWN barrel is only dE00 11.2 (br) / 14.5 (bl) from the
    # stone, so the two ruling gates conflict at k = 1.0; k ~ 1.4 satisfies both.
    import warnings; warnings.filterwarnings('ignore')
    best = None
    for k_ in np.arange(1.0, 1.81, 0.05):
        Q = {g: quantile_transfer(g, pooled, k_) for g in G}
        Ls = {g: lab(Q[g][4][Q[g][2] & (Q[g][1] > 250)]) for g in G}
        smin = min(min(deltaE_ciede2000(Ls[g].mean(0)[None], st_hex[None])[0], deltaE_ciede2000(Ls[g].mean(0)[None], rings[g][None])[0]) for g in G)
        if smin >= 15.3:
            best = (k_, smin, Q, None, 0.0); break
    # alternate for artotty: d14-exact bronze (k = 1.0), fails the stone gate by construction (like d14 itself)
    for g in G:
        rgb_, al_, body_, wood_, res_ = quantile_transfer(g, pooled, 1.0)
        Image.fromarray(np.dstack([res_, al_]).clip(0, 255).round().astype(np.uint8), 'RGBA').save(os.path.join(R2, 'barrel', f'barrel_{g}_alt_d14exact.png'))
    K_, smin, Q, _, DL = best
    TRIM.update(method='quantile transfer to d14 pooled L*, d14 conditional a*b* x k, L* offset dl on mids', k=round(float(K_), 2), dl=float(DL))
    out = dict(trim=TRIM, pass1_ruling_ramp_pooled_quantile_dE00=round(base_qd, 2), guns={})
    for g, (rgb, al, body, wood, res) in Q.items():
        o = np.dstack([res, al]).clip(0, 255).round().astype(np.uint8)
        Image.fromarray(o, 'RGBA').save(os.path.join(R2, 'barrel', f'barrel_{g}.png'))
        ours = o[..., :3][body & (al > 250)].astype(np.float32); Lo = lab(ours)
        de_q_own = quant_de(Lo, refs[g]); de_q_pool = quant_de(Lo, pooled)
        de_mc = float(deltaE_ciede2000(Lo.mean(0)[None], pooled.mean(0)[None])[0])
        de_sh = float(deltaE_ciede2000(Lo.mean(0)[None], st_hex[None])[0])
        de_sr = float(deltaE_ciede2000(Lo.mean(0)[None], rings[g][None])[0])
        d14_st = float(deltaE_ciede2000(refs[g].mean(0)[None], st_hex[None])[0])
        r1_st = float(deltaE_ciede2000(lab(rgb[body & (al > 250)]).mean(0)[None], st_hex[None])[0])
        cw_ = np.array(Image.open(geo['guns'][g]['carriage_png']).convert('RGBA')).astype(np.float32)
        de_wood = float(deltaE_ciede2000(Lo.mean(0)[None], lab(cw_[..., :3][cw_[..., 3] > 250]).mean(0)[None])[0])
        de_wood_d14 = float(deltaE_ciede2000(refs[g].mean(0)[None], lab(cw_[..., :3][cw_[..., 3] > 250]).mean(0)[None])[0])
        out['guns'][g] = dict(dE00_vs_carriage_wood=round(de_wood, 2), d14_barrel_dE00_vs_carriage_wood=round(de_wood_d14, 2),barrel_px=int((body & (al > 250)).sum()), edit_wood_removed_px=int(wood.sum()),
                              d14_sample_px=int(len(refs[g])), r2_mean_rgb=ours.mean(0).round(1).tolist(),
                              dE00_quantile_vs_d14_own_gun=round(de_q_own, 2), dE00_quantile_vs_d14_pooled=round(de_q_pool, 2),
                              dE00_meancolour_vs_d14_pooled=round(de_mc, 2),
                              dE00_vs_stone_746667=round(de_sh, 2), dE00_vs_real_stone_ring=round(de_sr, 2),
                              r1_iron_dE00_vs_stone=round(r1_st, 2), d14_own_barrel_dE00_vs_stone=round(d14_st, 2),
                              gate_d14_le8='PASS' if max(de_q_pool, de_mc) <= 8 else 'FAIL',
                              gate_stone_ge15='PASS' if min(de_sh, de_sr) >= 15 else 'FAIL')
        gg = geo['guns'][g]; off = bm[g]['barrel_offset']
        Lf = lambda f: np.array(Image.open(f).convert('RGBA')).astype(np.float32)
        img = composite(IMG.astype(np.float32), Lf(gg['basepatch_png']), gg['basepatch_offset'])
        img = composite(img, Lf(gg['carriage_png']), gg['carriage_offset'])
        i1 = composite(composite(img, Lf(f'barrel/barrel_{g}.png'), off), Lf(gg['occluder_png']), gg['occluder_offset'])
        i2 = composite(composite(img, o.astype(np.float32), off), Lf(gg['occluder_png']), gg['occluder_offset'])
        h, w = al.shape; x0, y0 = off[0] - 40, off[1] - 30; x1, y1 = x0 + w + 80, y0 + h + 90
        tiles = [D14[y0:y1, x0:x1], i1[y0:y1, x0:x1], i2[y0:y1, x0:x1]]
        Image.fromarray(np.hstack(tiles).clip(0, 255).astype(np.uint8)).resize(((x1 - x0) * 6, (y1 - y0) * 2)).save(
            os.path.join(R2, 'qa', f'barrel_bronze_{g}.png'))
    json.dump(out, open(os.path.join(R2, 'barrel', 'barrel_bronze_numbers.json'), 'w'), indent=1)
    print(json.dumps(out, indent=1))


if __name__ == '__main__':
    main()
