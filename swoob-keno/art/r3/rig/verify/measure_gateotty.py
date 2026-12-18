"""gateotty pixel instrument on OWN isolation renders (verify/r/*), own masks, own denominators.
Luma L = BT.709 on 0-255. Every number is labelled with its layer / window / denominator in the JSON.
Never reads rigotty's numbers files; reads the rig's plates/atlas read-only."""
import json, math, os, glob
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

H = os.path.dirname(os.path.abspath(__file__)); RIG = os.path.dirname(H); R3 = os.path.dirname(RIG)
R = os.path.join(H, 'r'); GEO = json.load(open(os.path.join(R, 'geo.json')))
FPS = 120.0
def luma(rgb): return 0.2126 * rgb[..., 0] + 0.7152 * rgb[..., 1] + 0.0722 * rgb[..., 2]
def load(p): return np.asarray(Image.open(p).convert('RGBA')).astype(np.float64)
def frames(seq, layer):
    fs = sorted(glob.glob(os.path.join(R, seq, f'{layer}_*.png')))
    return [(int(os.path.basename(f).split('_')[-1][:-4]) / 10.0, f) for f in fs]
P = {"tl": ((24, 6), (126, 108)), "tr": ((172, 28), (78, 118)), "bl": ((3, 103), (157, 11)), "br": ((213, 126), (43, 47)),
     "left": ((72, 10), (132, 331)), "right": ((102, 11), (42, 329))}
PIVOT = {"tl": (268, 213), "tr": (2009, 219), "bl": (103, 1099), "br": (2184, 1096), "left": (301, 2173), "right": (783, 2172)}
DISP = {"tl": 1 / 1.6, "tr": 1 / 1.6, "bl": 1 / 1.6, "br": 1 / 1.6, "left": 390 / 1082, "right": 390 / 1082}  # plate px -> CSS px
BASE = {"tl": "desktop", "tr": "desktop", "bl": "desktop", "br": "desktop", "left": "phone", "right": "phone"}
out = {'conventions': {'L': 'BT.709 luma 0-255', 'fps': FPS, 'desktop_css_per_plate_px': 1 / 1.6, 'phone_css_per_plate_px': 390 / 1082}}

# ------------------------------------------------------------------ cannons
out['cannon'] = {}
for c in P:
    Rr = GEO[c]['R']; L = GEO[c]['L']; px, py = PIVOT[c]
    (mx, my), (kx, ky) = P[c]; Lm = math.hypot(mx - kx, my - ky); u = np.array([(mx - kx) / Lm, (my - ky) / Lm])  # image, breech->muzzle
    gunF = frames(f'fire_{c}', 'gun'); muzF = frames(f'fire_{c}', 'muzzle'); pufF = frames(f'fire_{c}', 'puff'); allF = frames(f'fire_{c}', 'all')
    g0 = load(gunF[0][1]); a0 = g0[..., 3] / 255
    yy, xx = np.mgrid[0:g0.shape[0], 0:g0.shape[1]]
    def cen(a): w = a.sum(); return np.array([(xx * a).sum() / w, (yy * a).sum() / w])
    c0 = cen(a0)
    rows = []; reveal = []; maxAlignErr = 0
    for (t, fg), (_, fm), (_, fp), (_, fa) in zip(gunF, muzF, pufF, allF):
        g = load(fg); m = load(fm); p = load(fp); A = load(fa)
        a = g[..., 3] / 255
        d = (cen(a) - c0) @ u / L * 100.0                       # gun-layer centroid shift along barrel axis, %L (+ = forward)
        me = (luma(m[..., :3]) * m[..., 3] / 255).sum()          # muzzle-layer added light energy (sum L*alpha)
        pe = (p[..., 3] / 255).sum()                             # puff-layer alpha coverage (px)
        # reconstruct composite from isolations (gun normal, puff normal over, muzzle additive) -> alignment check
        pa = p[..., 3:4] / 255; ga = g[..., 3:4] / 255
        rgb = p[..., :3] * pa + g[..., :3] * ga * (1 - pa); al = pa + ga * (1 - pa)
        rgb = rgb + m[..., :3] * (m[..., 3:4] / 255); al = np.clip(al + m[..., 3:4] / 255, 0, 1)
        Ap = A[..., :3] * (A[..., 3:4] / 255)
        maxAlignErr = max(maxAlignErr, float(np.abs(np.clip(rgb, 0, 255) - Ap).max()))
        rev = ((a0 > 0.5) & (a < 0.5)).sum()                     # plate px uncovered that the rest gun covered
        # mouth-to-flash air gap: front-most gun pixel along +u vs rear-most lit muzzle pixel along +u
        gap = None
        mm = (luma(m[..., :3]) * m[..., 3] / 255) > 20
        if mm.any():
            proj = (xx - Rr) * u[0] + (yy - Rr) * u[1]
            gun_front = proj[a > 0.5].max(); flash_rear = proj[mm].min()
            gap = float(flash_rear - gun_front)
        rows.append(dict(t=t, d=d, me=me, pe=pe, rev=int(rev), gap=gap))
    ts = np.array([r['t'] for r in rows]); ds = np.array([r['d'] for r in rows]); me = np.array([r['me'] for r in rows]); pe = np.array([r['pe'] for r in rows])
    FIRE = 60.0
    on = ts[me > 0.02 * me.max()]; ip = int(np.argmin(ds)); io = ip + int(np.argmax(ds[ip:]))
    settle = next((ts[i] for i in range(io, len(ts)) if np.all(np.abs(ds[i:]) < 0.05)), None)
    revpx = np.array([r['rev'] for r in rows]); dsc = DISP[c] ** 2
    revT = ts[revpx * dsc > 1.0]
    gaps = [(r['t'] - FIRE, r['gap'] * DISP[c]) for r in rows if r['gap'] is not None]
    puff_on = ts[pe > 1.0]
    # puff drift direction: puff-layer centroid displacement projected on the barrel axis
    pc = []
    for (t, fp) in pufF:
        p = load(fp); a = p[..., 3] / 255
        if a.sum() > 5: pc.append((t, cen(a)))
    drift = (pc[-1][1] - pc[0][1]) if len(pc) > 1 else np.zeros(2)
    out['cannon'][c] = {
        'layer': 'gun-only / muzzle-only / puff-only isolations, plate px, 120 fps, fire@t=0 + puff_a@60',
        'composite_vs_isolations_max_abs_8bit': round(maxAlignErr, 2),
        'pixel_beats_ms_from_FIRE': {
            'muzzle_on': round(float(on.min() - FIRE), 1), 'muzzle_off_last_lit': round(float(on.max() - FIRE), 1),
            'recoil_peak': [round(float(ts[ip] - FIRE), 1), round(float(ds[ip]), 2)],
            'overshoot': [round(float(ts[io] - FIRE), 1), round(float(ds[io]), 2)],
            'settle_lt_0.05pctL': None if settle is None else round(float(settle - FIRE), 1),
            'anticipation_at_FIRE_pctL': round(float(np.interp(FIRE, ts, ds)), 2)},
        'recoil_peak_css_px': round(float(-ds[ip] / 100 * L * DISP[c]), 1),
        'reveal': {'denominator': 'CSS px uncovered that the rest-pose gun covered (gun layer alpha>0.5)',
                   'max_css_px': round(float(revpx.max() * dsc), 1),
                   'window_ms_from_FIRE_gt1px': [round(float(revT.min() - FIRE), 1), round(float(revT.max() - FIRE), 1)] if len(revT) else None,
                   'duration_ms': round(float(revT.max() - revT.min() + 1000 / FPS), 1) if len(revT) else 0},
        'mouth_to_flash_gap_css_px': {'per_frame_ms_from_FIRE': [(round(a, 1), round(b, 1)) for a, b in gaps]},
        'puff': {'visible_ms_from_FIRE': [round(float(puff_on.min() - FIRE), 1), round(float(puff_on.max() - FIRE), 1)] if len(puff_on) else None,
                 'drift_along_barrel_css_px': round(float(drift @ u * DISP[c]), 1), 'drift_perp_css_px': round(float((drift @ np.array([-u[1], u[0]])) * DISP[c]), 1)},
    }
    # turbo pixel beats (gun layer)
    tg = frames(f'turbo_{c}', 'gun'); tg0 = load(tg[0][1])[..., 3] / 255; tc0 = cen(tg0); tds = []
    for t, f in tg:
        a = load(f)[..., 3] / 255; tds.append(((cen(a) - tc0) @ u / L * 100.0))
    tts = np.array([t for t, _ in tg]); tds = np.array(tds); ip = int(np.argmin(tds)); io = ip + int(np.argmax(tds[ip:]))
    st = next((tts[i] for i in range(io, len(tts)) if np.all(np.abs(tds[i:]) < 0.05)), None)
    out['cannon'][c]['turbo_pixel_beats_ms_from_FIRE'] = {'recoil_peak': [round(float(tts[ip] - 40), 1), round(float(tds[ip]), 2)], 'overshoot': [round(float(tts[io] - 40), 1), round(float(tds[io]), 2)], 'settle': None if st is None else round(float(st - 40), 1)}
    # registration vs the painted plate the gun was cut from, and fringe at rest
    prev = np.asarray(Image.open(os.path.join(R3, 'backdrop', 'revision-20260919', f'previous-{BASE[c]}.png')).convert('RGB')).astype(np.float64)
    base = np.asarray(Image.open(os.path.join(R3, 'gun', f'base_{BASE[c]}.png')).convert('RGB')).astype(np.float64)
    x0, y0 = px - Rr, py - Rr
    def crop(img, dx=0, dy=0):
        h, w = img.shape[:2]; outc = np.zeros((2 * Rr, 2 * Rr, 3)); X0, Y0 = x0 + dx, y0 + dy
        sx0, sy0 = max(0, X0), max(0, Y0); sx1, sy1 = min(w, X0 + 2 * Rr), min(h, Y0 + 2 * Rr)
        outc[sy0 - Y0:sy1 - Y0, sx0 - X0:sx1 - X0] = img[sy0:sy1, sx0:sx1]; return outc
    inside = a0 > 0.98; best = None
    for dy in range(-3, 4):
        for dx in range(-3, 4):
            e = np.abs(crop(prev, dx, dy)[inside] - g0[..., :3][inside]).mean()
            if best is None or e < best[0]: best = (e, dx, dy)
    comp = g0[..., :3] * a0[..., None] + crop(base) * (1 - a0[..., None])
    band = (a0 > 0.02) & (a0 < 0.98)
    dL = np.abs(luma(comp) - luma(crop(prev)))
    out['cannon'][c]['rest_registration'] = {'reference': f'backdrop/revision-20260919/previous-{BASE[c]}.png (the plate the gun was cut from)',
        'best_integer_shift_px': [best[1], best[2]], 'mean_abs_rgb_err_at_best': round(float(best[0]), 3),
        'edge_band_px': int(band.sum()), 'edge_band_absdL_p95': round(float(np.percentile(dL[band], 95)), 1), 'edge_band_absdL_max': round(float(dL[band].max()), 1)}
    # blur patch: Laplacian std inside the inpainted hole vs a 6-px ring outside it, on the shipped base plate
    hole = a0 > 0.5; ring = ndi.binary_dilation(hole, iterations=8) & ~ndi.binary_dilation(hole, iterations=2)
    lap = np.abs(ndi.laplace(luma(crop(base))))
    revmask = np.zeros_like(hole)
    for (t, fg) in gunF:
        revmask |= (a0 > 0.5) & (load(fg)[..., 3] / 255 < 0.5)
    out['cannon'][c]['blur_patch'] = {'layer': f'gun/base_{BASE[c]}.png under the rest gun',
        'laplacian_mean_revealed_region': round(float(lap[revmask].mean()), 2) if revmask.any() else None,
        'laplacian_mean_ring_outside': round(float(lap[ring].mean()), 2),
        'revealed_union_css_px': round(float(revmask.sum() * dsc), 1)}
    print(c, json.dumps(out['cannon'][c]['pixel_beats_ms_from_FIRE']), out['cannon'][c]['reveal'], out['cannon'][c]['rest_registration'], out['cannon'][c]['blur_patch'])

# ------------------------------------------------------------------ atlas bleed (RGB under alpha 0 next to content)
atl = load(os.path.join(RIG, 'swoob_rig.png'))
regions = {}
cur = None
for line in open(os.path.join(RIG, 'swoob_rig.atlas')):
    line = line.strip()
    if line and ':' not in line and not line.endswith('.png'): cur = line
    elif line.startswith('bounds:') and cur:
        regions[cur] = [int(v) for v in line.split(':')[1].split(',')]
bleed = {}
for n, (x, y, w, h) in regions.items():
    sub = atl[y:y + h, x:x + w]; a = sub[..., 3]
    nb = ndi.binary_dilation(a > 0, iterations=2) & (a == 0)
    edge = (a > 0) & (a < 128)
    bleed[n] = {'L_rgb_under_a0_next_to_content': round(float(luma(sub[..., :3])[nb].mean()), 1) if nb.any() else None,
                'L_rgb_of_opaque_neighbours': round(float(luma(sub[..., :3])[ndi.binary_dilation(nb, iterations=2) & (a > 200)].mean()), 1) if (ndi.binary_dilation(nb, iterations=2) & (a > 200)).any() else None,
                'edge_px_alpha_1_127': int(edge.sum())}
out['atlas_bleed'] = bleed
print('bleed', json.dumps(bleed))
json.dump(out, open(os.path.join(H, 'numbers_gateotty_pixel.json'), 'w'), indent=1, default=float)
