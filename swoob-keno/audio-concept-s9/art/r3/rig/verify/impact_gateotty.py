"""gateotty impact instrument: hit/splash isolations at 400 px/cell (verify/r/hit_400, splash_400) and in situ over
real game cells (desktop 1440x900 cell 13 with boat; iPhone 14 Pro cell 13 with boat) at display size.
Layer composite order = the rig's draw order: splash, spray (normal) -> burst x6 (additive) -> ring (additive) -> shards (normal)."""
import json, os, glob, colorsys
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

H = os.path.dirname(os.path.abspath(__file__)); GAME = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(H))))
R = os.path.join(H, 'r')
def luma(rgb): return 0.2126 * rgb[..., 0] + 0.7152 * rgb[..., 1] + 0.0722 * rgb[..., 2]
def frames(seq, layer):
    return [(int(os.path.basename(f).split('_')[-1][:-4]) / 10.0, f) for f in sorted(glob.glob(os.path.join(R, seq, f'{layer}_*.png')))]
def load(p, size=None):
    im = Image.open(p).convert('RGBA')
    if size: # resample in premultiplied space
        a = np.asarray(im).astype(np.float64); pm = a.copy(); pm[..., :3] *= a[..., 3:4] / 255
        chans = [np.asarray(Image.fromarray(pm[..., i].astype(np.float32), 'F').resize((size, size), Image.BOX)) for i in range(4)]
        pm = np.dstack(chans); out = pm.copy(); al = np.maximum(pm[..., 3:4], 1e-6); out[..., :3] = np.where(pm[..., 3:4] > 0, pm[..., :3] / al * 255, 0)
        return np.clip(out, 0, 255)
    return np.asarray(im).astype(np.float64)
out = {}
# ---------------------------------------------------------------- geometry at 400 px / cell (canvas = 2 cells, centre = 400,400)
Wc = 400.0; C = 400
geo = {}
for t, f in frames('hit_400', 'burst'):
    a = load(f); add = luma(a[..., :3]) * a[..., 3] / 255
    m = add > 10
    if m.any():
        ys, xs = np.nonzero(m); r = np.hypot(xs - C, ys - C)
        rgbm = (a[..., :3] * (a[..., 3:4] / 255))[m].mean(0)
        hh, ss, vv = colorsys.rgb_to_hsv(*(rgbm / 255))
        geo.setdefault('burst', []).append(dict(t=t, extent_pct_cell=round(float(2 * r.max() / Wc * 100), 1), lit_area_pct_cell=round(float(m.sum() / Wc ** 2 * 100), 1),
            added_L_sum_per_cell_px=round(float(add.sum() / Wc ** 2), 2), peak_added_L=round(float(add.max()), 1), hue=round(hh * 360, 1), sat=round(ss, 2)))
for t, f in frames('hit_400', 'ring'):
    a = load(f); add = luma(a[..., :3]) * a[..., 3] / 255
    if (add > 20).any():
        ys, xs = np.nonzero(add > 20); r = np.hypot(xs - C, ys - C)
        geo.setdefault('ring', []).append(dict(t=t, outer_diam_pct_cell=round(float(2 * r.max() / Wc * 100), 1), peak_added_L=round(float(add.max()), 1)))
for t, f in frames('hit_400', 'shards'):
    a = load(f)[..., 3] > 127
    if a.any():
        lab, n = ndi.label(a); ys, xs = np.nonzero(a); r = np.hypot(xs - C, ys - C)
        geo.setdefault('shards', []).append(dict(t=t, components=int(n), max_radius_pct_cell=round(float(r.max() / Wc * 100), 1), px_each_at_400=int(a.sum() / max(n, 1))))
for t, f in frames('splash_400', 'all'):
    a = load(f)
    if (a[..., 3] > 20).any():
        ys, xs = np.nonzero(a[..., 3] > 20)
        geo.setdefault('splash_all', []).append(dict(t=t, extent_w_pct_cell=round(float((xs.max() - xs.min()) / Wc * 100), 1), extent_h_pct_cell=round(float((ys.max() - ys.min()) / Wc * 100), 1)))
out['geometry_400'] = geo

# ---------------------------------------------------------------- hosts (real game frames)
desk = np.asarray(Image.open(os.path.join(GAME, 'output', 'shots-s7-fix', 'desktop-picked.png')).convert('RGB')).astype(np.float64)
phone = np.asarray(Image.open(os.path.join(GAME, 'output', 'shots-s7-fix', 'iphone14pro-picked.png')).convert('RGB')).astype(np.float64)
def host_crop(img, cx, cy, cellw_src, cellw_dst):
    half = cellw_src  # 2 cells wide canvas
    x0, y0 = int(round(cx - half)), int(round(cy - half)); cr = img[y0:y0 + int(2 * half), x0:x0 + int(2 * half)]
    return np.asarray(Image.fromarray(cr.astype(np.uint8)).resize((int(round(2 * cellw_dst)),) * 2, Image.LANCZOS)).astype(np.float64)
HOSTS = {
    'desktop_live_88.5css': (desk, 769.25, 366.0, 88.5, 88.5),
    'desktop_82css': (desk, 769.25, 366.0, 88.5, 82.0),
    'phone_60css_at_dpr3': (phone, 585.0, 651.0, 195.0, 180.0),
    'phone_60css_at_dpr1': (phone, 585.0, 651.0, 195.0, 60.0),
}
def composite(host, layers, n):
    comp = host.copy()
    for kind, a in layers:
        if kind == 'normal':
            al = a[..., 3:4] / 255; comp = a[..., :3] * al + comp * (1 - al)
        else:
            comp = np.clip(comp + a[..., :3] * (a[..., 3:4] / 255), 0, 255)
    return comp
out['in_situ'] = {}
strips = {}
for hn, (img, cx, cy, ws, wd) in HOSTS.items():
    host = host_crop(img, cx, cy, ws, wd); n = host.shape[0]; cw = wd
    c0 = int(round(n / 2 - cw / 2)); cell = (slice(c0, c0 + int(round(cw))), slice(c0, c0 + int(round(cw))))
    hL = luma(host)
    res = {}
    for anim, lays in (('hit', [('burst', 'add'), ('ring', 'add'), ('shards', 'normal')]), ('splash', [('splash', 'normal'), ('spray', 'normal')])):
        rows = []; strip = []
        seq = f'{anim}_400'
        fl = {ln: frames(seq, ln) for ln, _ in lays}
        for i, (t, _) in enumerate(fl[lays[0][0]]):
            L = [(k if k == 'normal' else 'add', load(fl[ln][i][1], n)) for ln, k in lays]
            comp = composite(host, L, n); cL = luma(comp); dL = cL - hL
            lit = np.abs(dL[cell]) > 30
            hsv = None
            if lit.any():
                px = comp[cell][lit] / 255
                hs = np.array([colorsys.rgb_to_hsv(*p) for p in px[:: max(1, len(px) // 400)]])
                fire = ((hs[:, 0] * 360 < 50) | (hs[:, 0] * 360 > 350)) & (hs[:, 1] >= 0.45) & (hs[:, 2] >= 0.6)
                hsv = dict(hue_med=round(float(np.median(hs[:, 0]) * 360), 1), sat_med=round(float(np.median(hs[:, 1])), 2), fire_coloured_frac_of_lit=round(float(fire.mean()), 2))
            spill = (np.abs(dL) > 30).sum() - lit.sum()
            rows.append(dict(t=t, lit_frac_cell=round(float(lit.mean()), 3), mean_dL_cell=round(float(dL[cell].mean()), 1),
                             p95_dL_cell=round(float(np.percentile(dL[cell], 95)), 1), whiteout_frac_cell_L235=round(float((cL[cell] > 235).mean()), 3),
                             host_whiteout_frac_L235=round(float((hL[cell] > 235).mean()), 3), spill_px_outside_cell=int(spill), colour=hsv))
            if abs(t - round(t / (1000 / 60)) * (1000 / 60)) < 0.1:
                strip.append((t, comp))
        res[anim] = rows; strips[(hn, anim)] = strip
        vis = [r['t'] for r in rows if r['lit_frac_cell'] >= 0.05]
        res[anim + '_summary'] = dict(peak_lit_frac=max(r['lit_frac_cell'] for r in rows), peak_mean_dL=max(r['mean_dL_cell'] for r in rows),
                                      window_ms_lit_ge5pct=[min(vis), max(vis)] if vis else None,
                                      frames_at_60Hz_lit_ge5pct=len([v for v in vis if abs(v / (1000 / 60) - round(v / (1000 / 60))) < 0.01]))
    out['in_situ'][hn] = res
    print(hn, json.dumps(res['hit_summary']), json.dumps(res['splash_summary']))
json.dump(out, open(os.path.join(H, 'numbers_gateotty_impact.json'), 'w'), indent=1)
# strips for the eye: 60 Hz frames 0..250 ms
for (hn, anim), st in strips.items():
    if hn.endswith('dpr1'): continue
    st = [s for s in st if s[0] <= 300]
    n = st[0][1].shape[0]; sc = max(1, int(round(200 / n)))
    W = Image.new('RGB', (len(st) * n * sc, n * sc))
    for i, (t, comp) in enumerate(st):
        W.paste(Image.fromarray(comp.astype(np.uint8)).resize((n * sc, n * sc), Image.NEAREST), (i * n * sc, 0))
    W.save(os.path.join(H, f'strip_{anim}_{hn}.png'))
