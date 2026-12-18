"""gateotty v2 - barrel colour gates (RULING-GUNS R2 residual 2) + edge fringes (task 7). Own sampling."""
import json, os
import numpy as np, cv2
from PIL import Image
from skimage.color import rgb2lab, deltaE_ciede2000
from rast2 import *
R3 = os.path.join(KENO, 'art', 'r3')
rgba = lambda p: np.asarray(Image.open(p).convert('RGBA')).astype(np.float32) / 255
D14 = np.asarray(Image.open(os.path.join(R3, 'backdrop', 'desktop-d14.png')).convert('RGB')).astype(np.float32) / 255
CON = np.asarray(Image.open(os.path.join(KENO, 'art', 'directions', 'd14.jpg')).convert('RGB')).astype(np.float32) / 255
def hsv(x):
    h = cv2.cvtColor((np.clip(x, 0, 1) * 255).astype(np.uint8).reshape(-1, 1, 3), cv2.COLOR_RGB2HSV_FULL).reshape(-1, 3).astype(np.float32)
    return h[:, 0] * 360 / 256, h[:, 1] / 255
def lab(px): return rgb2lab(px.reshape(-1, 1, 3)).reshape(-1, 3)
def de_mean(A, B): return float(deltaE_ciede2000(A.mean(0)[None], B.mean(0)[None])[0])
def de_med(A, B): return float(np.median(deltaE_ciede2000(A, np.repeat(B.mean(0)[None], len(A), 0))))
out = {'colour': {}, 'specks': {}, 'fringe': {}}
CAPS = {'bl': ((165, 1205), (405, 1092)), 'br': ((2585, 1212), (2345, 1092))}   # my own centrelines on d14.jpg (viewed crop)
for g in ('bl', 'br'):
    b = rgba(PLATE_PATHS.get(f'barrel_{g}', os.path.join(RIG, 'images', f'barrel_{g}.png')))
    n, labs, st, _ = cv2.connectedComponentsWithStats((b[..., 3] > 0.5).astype(np.uint8), 8)
    big = 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA]))
    others = [int(st[i, cv2.CC_STAT_AREA]) for i in range(1, n) if i != big]
    out['specks'][g] = {'components_alpha>0.5': n - 1, 'stray_component_areas_px': sorted(others, reverse=True)[:12], 'stray_total_px': int(sum(others))}
    body = (labs == big) & (b[..., 3] >= 0.99)
    B = lab(b[..., :3][body])
    c = rgba(os.path.join(RIG, 'images', f'carriage_{g}.png')); Wd = lab(c[..., :3][c[..., 3] >= 0.99])
    # stone: d14 px 20-70 px outside the rest gun footprint, low saturation, not sea (hue 150-260), not wood
    fr = quads(f'rest_{g}')[0]
    gm = raster(fr['quads'], (1, -1, 0, 0), 2752, 1536, only=lambda s: s in ('carriage', 'barrel'))[..., 3] > 0.5
    ring = (cv2.dilate(gm.astype(np.uint8), np.ones((141, 141), np.uint8)) - cv2.dilate(gm.astype(np.uint8), np.ones((41, 41), np.uint8))) > 0
    px = D14[ring]; H, S = hsv(px); L = lum(px) * 255
    stone = px[(S < 0.22) & (L > 60) & (L < 225) & ~((H > 150) & (H < 260))]
    St = lab(stone)
    (x0, y0), (x1, y1) = CAPS[g]; m = np.zeros(CON.shape[:2], np.uint8); cv2.line(m, (x0, y0), (x1, y1), 1, 40)
    p = CON[m > 0]; H2, S2 = hsv(p)
    dB = lab(p[(S2 > 0.15) & (S2 < 0.65) & (H2 < 45)])
    ref_stone = lab(np.array([[0x74, 0x66, 0x67]], np.float32) / 255)
    out['colour'][g] = {'n': {'barrel': len(B), 'wood': len(Wd), 'stone_d14_ring': len(St), 'd14_barrel_concept': len(dB)},
        'mean_colour_dE00': {'vs_wood': round(de_mean(B, Wd), 2), 'vs_stone_d14_ring': round(de_mean(B, St), 2), 'vs_stone_746667': round(de_mean(B, ref_stone), 2), 'vs_d14_barrel': round(de_mean(B, dB), 2)},
        'median_px_dE00_to_mean': {'vs_wood': round(de_med(B, Wd), 2), 'vs_stone_d14_ring': round(de_med(B, St), 2), 'vs_d14_barrel': round(de_med(B, dB), 2)},
        'd14_concept_barrel_own_relations_mean_dE00': {'vs_wood(our carriage)': round(de_mean(dB, Wd), 2), 'vs_stone_d14_ring': round(de_mean(dB, St), 2)},
        'barrel_mean_rgb': (b[..., :3][body].mean(0) * 255).round(1).tolist(), 'd14_barrel_mean_rgb': (p[(S2 > 0.15) & (S2 < 0.65) & (H2 < 45)].mean(0) * 255).round(1).tolist()}
# ---- fringes: unpremultiplied edge colour vs nearest interior colour, rendered at the in-game transform (recoil peak / impact at dpr2)
def fringe(pm, label):
    a = pm[..., 3]; rgb = np.where(a[..., None] > 1e-4, pm[..., :3] / np.maximum(a[..., None], 1e-4), 0)
    inner = a > 0.98
    if inner.sum() < 10: return None
    _, lbl = cv2.distanceTransformWithLabels((~inner).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    ys, xs = np.nonzero(inner); lut = np.zeros(lbl.max() + 1, np.int64); lut[lbl[ys, xs]] = np.arange(len(ys))
    edge = (a > 0.1) & (a < 0.9)
    ey, ex = np.nonzero(edge); k = lut[lbl[ey, ex]]
    Le = lum(rgb[ey, ex]) * 255; Li = lum(rgb[ys[k], xs[k]]) * 255
    d = Le - Li; vis = a[ey, ex] * d          # the error this edge px shows over a bg equal to the interior colour...
    over_white = (a[ey, ex] * Le + (1 - a[ey, ex]) * 255) - (a[ey, ex] * Li + (1 - a[ey, ex]) * 255)  # == vis
    return {'edge_px': int(edge.sum()), 'dL_edge_minus_interior_p1_p50_p99': [round(float(np.percentile(d, q)), 1) for q in (1, 50, 99)],
            'visible_alpha_x_dL_p1_p99': [round(float(np.percentile(vis, 1)), 1), round(float(np.percentile(vis, 99)), 1)],
            'pct_edge_px_dark_fringe(alpha*dL<-20)': round(float((vis < -20).mean() * 100), 2), 'pct_edge_px_light_fringe(alpha*dL>+20)': round(float((vis > 20).mean() * 100), 2)}
for g in ('bl', 'br', 'phone'):
    f = min(quads(f'normal_{g}'), key=lambda x: abs(x['t'] - 140))
    xs = [v for q in f['quads'] for v in q['verts'][0::2]]; ys = [-v for q in f['quads'] for v in q['verts'][1::2]]
    X0, Y0 = int(min(xs)) - 4, int(min(ys)) - 4; W, H = int(max(xs)) - X0 + 4, int(max(ys)) - Y0 + 4
    for sl in ('barrel', 'carriage', 'shadow'):
        out['fringe'][f'{g}_{sl}_recoilpeak'] = fringe(raster(f['quads'], (1, -1, -X0, -Y0), W, H, only=lambda s, sl=sl: s == sl), sl)
    for tt, nm in ((80, 'muzzle_F1'), (20, 'muzzle_F0'), (180, 'muzzle_F2')):
        f2 = min(quads(f'normal_{g}'), key=lambda x: abs(x['t'] - 60 - tt))
        out['fringe'][f'{g}_{nm}'] = fringe(raster(f2['quads'], (1, -1, -X0, -Y0), W, H, only=lambda s: s.startswith('muzzle')), nm)
for tt, nm in ((20.8, 'hit_F0'), (62.5, 'hit_F1'), (145.8, 'hit_F2')):
    f = min(quads('hit24'), key=lambda x: abs(x['t'] - tt))
    out['fringe'][f'impact_{nm}_dpr2'] = fringe(raster(f['quads'], (1.76, -1.76, 300, 300), 600, 600, only=lambda s: s == 'fire'), nm)
json.dump(out, open(os.path.join(HERE, 'numbers_colour_fringe.json'), 'w'), indent=1)
print(json.dumps(out, indent=1))
