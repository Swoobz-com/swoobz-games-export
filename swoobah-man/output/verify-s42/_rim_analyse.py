"""VERIFIER (S43): analyse the baked rim images + the live crops written by _probe-rim.mjs.
   python output/verify-s42/_rim_analyse.py
"""
import json, os, base64, io, math
import numpy as np
from PIL import Image
from scipy import ndimage

import sys
FIG = sys.argv[1] if len(sys.argv) > 1 else 'cyan'
OUT = 'output/verify-s42/rim/' if FIG == 'cyan' else f'output/verify-s42/rim-{FIG}/'
SHEET = f'assets/cast-s41/{FIG}/'
CH = 56 if FIG == 'cyan' else 62
EMBER = (0xff, 0x6a, 0x2a)

def to_lab(rgb):
    c = np.asarray(rgb, float) / 255.0
    c = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    X = (0.4124 * c[..., 0] + 0.3576 * c[..., 1] + 0.1805 * c[..., 2]) / 0.95047
    Y = (0.2126 * c[..., 0] + 0.7152 * c[..., 1] + 0.0722 * c[..., 2])
    Z = (0.0193 * c[..., 0] + 0.1192 * c[..., 1] + 0.9505 * c[..., 2]) / 1.08883
    f = lambda v: np.where(v > 0.008856, np.cbrt(np.maximum(v, 1e-12)), 7.787 * v + 16 / 116)
    X, Y, Z = f(X), f(Y), f(Z)
    return np.stack([116 * Y - 16, 500 * (X - Y), 200 * (Y - Z)], axis=-1)
def hue(lab): return np.degrees(np.arctan2(lab[..., 2], lab[..., 1]))
def chroma(lab): return np.hypot(lab[..., 1], lab[..., 2])
def dhue(a, b):
    d = a - b
    return (d + 180) % 360 - 180
EMBER_LAB = to_lab(np.array(EMBER)); EMBER_H = float(hue(EMBER_LAB)); print('ember Lab', np.round(EMBER_LAB, 1), 'hue', round(EMBER_H, 1))

# ── 1 · THE BAKED RIM IMAGES vs their base sheets ────────────────────────────────────────────
print('\n== 1 · baked rim copies (alpha vs distance-to-silhouette; centre; hue/chroma bound) ==')
for f in sorted(os.listdir(OUT)):
    if not f.startswith('rim-'): continue
    name = f[4:-4]                              # clip-skin
    clip, skin = name.split('-')
    rim = np.array(Image.open(OUT + f).convert('RGBA')).astype(float)
    base = np.array(Image.open(SHEET + f'{clip}-{skin}.png').convert('RGBA')).astype(float)
    assert rim.shape == base.shape, (rim.shape, base.shape)
    n = base.shape[1] // 60
    worst = []
    for i in range(n):
        b = base[:, i*60:(i+1)*60]; r = rim[:, i*60:(i+1)*60]
        sil = b[..., 3] >= 32
        if not sil.any(): continue
        dist = ndimage.distance_transform_edt(sil)          # px to the outside, inside the silhouette
        ys, xs = np.nonzero(sil); cx, cy = xs.mean(), ys.mean()
        Rm = np.hypot(xs - cx, ys - cy).mean(); Rmax = np.hypot(xs - cx, ys - cy).max()
        band = max(1.2, 0.30 * Rm)
        a = r[..., 3] / 255.0 * sil
        inner40 = sil & (np.hypot(np.arange(60)[None, :] - cx, np.arange(CH)[:, None] - cy) <= 0.40 * Rmax)
        core = sil & (dist > 1.8 * band)                    # where the bake says alpha must be 0
        edge = sil & (dist <= band)
        # the rim's alpha relative to the base alpha in the edge band
        rel = (r[..., 3] / np.maximum(1, b[..., 3]))[edge]
        # hue/chroma bound on rim pixels that carry alpha
        on = sil & (r[..., 3] > 8)
        lb_b = to_lab(b[..., :3][on]); lb_r = to_lab(r[..., :3][on])
        Cb = chroma(lb_b); Cr = chroma(lb_r)
        dh = np.abs(dhue(hue(lb_r), hue(lb_b)))
        hued = Cb >= 6
        worst.append(dict(cell=i, Rm=round(Rm, 1), band=round(band, 2),
            inner40_alpha_max=round(float(a[inner40].max()) if inner40.any() else 0, 4),
            core_alpha_max=round(float(a[core].max()) if core.any() else 0, 4),
            edge_rel_alpha_mean=round(float(rel.mean()), 3), edge_rel_alpha_min=round(float(rel.min()), 3),
            alpha_px=int(on.sum()), alpha_px_frac_of_sil=round(float(on.sum() / sil.sum()), 3),
            max_dist_with_alpha=round(float(dist[on].max()), 2), max_dist_over_band=round(float(dist[on].max() / band), 2),
            hue_rot_max_deg=round(float(dh[hued].max()) if hued.any() else 0, 1), hue_rot_p95=round(float(np.percentile(dh[hued], 95)) if hued.any() else 0, 1),
            chroma_ratio_min=round(float((Cr[hued] / np.maximum(Cb[hued], 1e-6)).min()) if hued.any() else 0, 2),
            chroma_ratio_max=round(float((Cr[hued] / np.maximum(Cb[hued], 1e-6)).max()) if hued.any() else 0, 2),
            dL_max=round(float((lb_r[:, 0] - lb_b[:, 0]).max()), 1), dL_min=round(float((lb_r[:, 0] - lb_b[:, 0]).min()), 1),
            rim_hue_from_ember_min=round(float(np.abs(dhue(hue(lb_r)[hued], EMBER_H)).min()) if hued.any() else 0, 1)))
    w = worst
    print(f"{name}: cells {len(w)} · Rm {w[0]['Rm']} band {w[0]['band']} px · inner40 alpha max {max(x['inner40_alpha_max'] for x in w)} · core(dist>1.8band) alpha max {max(x['core_alpha_max'] for x in w)}"
          f" · edge rel-alpha mean {np.mean([x['edge_rel_alpha_mean'] for x in w]):.3f} · alpha px / silhouette {np.mean([x['alpha_px_frac_of_sil'] for x in w]):.3f}"
          f" · max dist with alpha {max(x['max_dist_with_alpha'] for x in w)} px = {max(x['max_dist_over_band'] for x in w)} band"
          f" · hue rot max {max(x['hue_rot_max_deg'] for x in w)} deg (p95 {max(x['hue_rot_p95'] for x in w)}) · chroma ratio {min(x['chroma_ratio_min'] for x in w)}..{max(x['chroma_ratio_max'] for x in w)}"
          f" · dL {min(x['dL_min'] for x in w)}..{max(x['dL_max'] for x in w)} · rim hue from ember min {min(x['rim_hue_from_ember_min'] for x in w)} deg")

# ── 2 · THE LIVE CROPS: body mask from the sheet cell placed at the drawn rect ────────────────
print('\n== 2 · live crops: pass on vs off (inner 40 % dL*, rim band hue/chroma, direction) ==')
live = json.load(open(OUT + 'live.json'))
def mask_for(meta, w, h):
    clip, skin, fr = meta['clip'], meta['skin'], meta['frame']
    sheet = np.array(Image.open(SHEET + f'{clip}-{skin}.png').convert('RGBA'))
    cell = sheet[:, fr*60:(fr+1)*60, 3]
    if meta['flip']: cell = cell[:, ::-1]
    R = meta['rect']; x0, y0 = meta['x0'], meta['y0']
    k = meta['sq'] / 27.5
    # scale the 60x56 cell to the drawn rect and place it in the crop
    cw, ch = max(1, int(round(60 * k))), max(1, int(round(CH * k)))
    cm = np.array(Image.fromarray(cell).resize((cw, ch), Image.BILINEAR))
    m = np.zeros((h, w), bool)
    ox, oy = int(round(R[0] - x0)), int(round(R[1] - y0))
    m[oy:oy+ch, ox:ox+cw] = cm[:h-oy, :w-ox] >= 128
    return m
def crop_stats(tag):
    on = np.array(Image.open(OUT + f'live-{tag}-on.png').convert('RGB')).astype(float)
    off = np.array(Image.open(OUT + f'live-{tag}-off.png').convert('RGB')).astype(float)
    meta = live['live'][tag + '-on']; h, w = on.shape[:2]
    sil = mask_for(meta, w, h)
    dist = ndimage.distance_transform_edt(sil)
    ys, xs = np.nonzero(sil); cx, cy = xs.mean(), ys.mean()
    rr = np.hypot(np.arange(w)[None, :] - cx, np.arange(h)[:, None] - cy); Rmax = rr[sil].max(); Rm = rr[sil].mean()
    band = max(1.2, 0.30 * Rm)
    inner40 = sil & (rr <= 0.40 * Rmax)
    edge = sil & (dist <= band)
    lon, loff = to_lab(on), to_lab(off)
    dL_inner = float((lon[..., 0] - loff[..., 0])[inner40].mean())
    dL_inner_max = float(np.abs(lon[..., 0] - loff[..., 0])[inner40].max())
    # thirds along x inside the silhouette bbox
    xmin, xmax = xs.min(), xs.max(); u = (np.arange(w)[None, :] - xmin) / max(1, xmax - xmin)
    left = edge & (u <= 1/3); right = edge & (u >= 2/3)
    def d(m, ch): return float((lon[..., ch] - loff[..., ch])[m].mean()) if m.any() else float('nan')
    # plate magma side: outside the silhouette, left vs right of the sprite, in the OFF frame
    plate = ~sil; L = loff; mag = (L[..., 1] >= 40) & (L[..., 2] >= 35) & plate
    magL = int(mag[:, :int(cx)].sum()); magR = int(mag[:, int(cx):].sum())
    # hue of body, rim, ember (on frame)
    body = sil & (dist > 1.8 * band)
    hb = float(hue(to_lab(on[body].mean(axis=0)))); hr_on = float(hue(to_lab(on[edge].mean(axis=0)))); hr_off = float(hue(to_lab(off[edge].mean(axis=0))))
    Cb = float(chroma(to_lab(on[body].mean(axis=0)))); Cr_on = float(chroma(to_lab(on[edge].mean(axis=0)))); Cr_off = float(chroma(to_lab(off[edge].mean(axis=0))))
    # per-pixel: rim pixels that moved (|dRGB|>2), their hue distance from body hue and from ember
    moved = edge & (np.abs(on - off).sum(axis=2) > 2)
    hp = hue(lon[moved]) if moved.any() else np.array([])
    print(f"{tag}: sil {int(sil.sum())} px · Rm {Rm:.1f} band {band:.1f} · lava dir vx {live['squares'][tag]['vx']} · magma px on plate L/R of sprite = {magL}/{magR}")
    print(f"   inner40 dL* (on-off) mean {dL_inner:+.2f} max|.| {dL_inner_max:.2f} ({int(inner40.sum())} px)")
    print(f"   edge band left third: db* {d(left,2):+.2f} dL* {d(left,0):+.2f} ({int(left.sum())} px) · right third: db* {d(right,2):+.2f} dL* {d(right,0):+.2f} ({int(right.sum())} px)")
    print(f"   body hue {hb:.1f} C {Cb:.1f} · rim hue off {hr_off:.1f} -> on {hr_on:.1f} (drift {dhue(hr_on, hr_off):+.1f}, from body {dhue(hr_on, hb):+.1f}) · rim chroma off {Cr_off:.1f} -> on {Cr_on:.1f} · ember hue {EMBER_H:.1f}")
    if moved.any():
        print(f"   moved rim px {int(moved.sum())}: hue-from-body |max| {np.abs(dhue(hp, hb)).max():.1f} deg, p95 {np.percentile(np.abs(dhue(hp, hb)), 95):.1f} · hue-from-ember min {np.abs(dhue(hp, EMBER_H)).min():.1f} deg · chroma min {chroma(lon[moved]).min():.1f} (off: {chroma(loff[moved]).min():.1f})")
    return sil, edge, band, u
for tag in ['right', 'left']:
    if (tag + '-on') in live['live']: crop_stats(tag)

# ── 3 · FLICKER: rim-band b* over the 700 ms sweep, pass on vs flicker-off ───────────────────
print('\n== 3 · flicker sweep (rim band b* per frame; near = lava-facing third, far = opposite third) ==')
for key, rows in live['flicker'].items():
    tag, mode = key.split('-')
    meta = live['live'][tag + '-on']
    vals = []
    for r in rows:
        im = np.array(Image.open(io.BytesIO(base64.b64decode(r['png'].split(',')[1]))).convert('RGB')).astype(float)
        h, w = im.shape[:2]
        m2 = dict(meta); m2['frame'] = r['frame']; m2['rect'] = r['rect']
        sil = mask_for(m2, w, h); dist = ndimage.distance_transform_edt(sil)
        ys, xs = np.nonzero(sil); cx = xs.mean(); Rm = np.hypot(xs - cx, ys - ys.mean()).mean(); band = max(1.2, 0.30 * Rm)
        edge = sil & (dist <= band); xmin, xmax = xs.min(), xs.max(); u = (np.arange(w)[None, :] - xmin) / max(1, xmax - xmin)
        near = edge & ((u <= 1/3) if live['squares'][tag]['vx'] < 0 else (u >= 2/3))
        far = edge & ((u >= 2/3) if live['squares'][tag]['vx'] < 0 else (u <= 1/3))
        lab = to_lab(im)
        vals.append((r['dt'], float(lab[..., 2][near].mean()), float(lab[..., 2][far].mean()), float(lab[..., 0][near].mean())))
    nb = [v[1] for v in vals]; fb = [v[2] for v in vals]; nl = [v[3] for v in vals]
    print(f"{key}: near-rim b* swing {max(nb)-min(nb):.2f} (L* swing {max(nl)-min(nl):.2f}) · far-rim b* swing {max(fb)-min(fb):.2f} · n {len(vals)} · near b* by dt: " + ' '.join(f"{v[0]}:{v[1]:.2f}" for v in vals[::3]))
