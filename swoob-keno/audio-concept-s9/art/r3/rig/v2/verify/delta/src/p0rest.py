"""gateotty v2 - P0-SOURCE + rest registration (task 1). Own instrument. Writes verify/numbers_p0rest.json + looks."""
import json, os, hashlib
import numpy as np, cv2
from PIL import Image
from rast3 import *
from rast3 import _A

R3 = os.path.join(KENO, 'art', 'r3')
md5 = lambda p: hashlib.md5(open(p, 'rb').read()).hexdigest()
rgba = lambda p: np.asarray(Image.open(p).convert('RGBA')).astype(np.float32) / 255.0
out = {}
# ---------------- 1. provenance: plate_sources md5 == file on disk == images/ copy == atlas region
ps = json.load(open(os.path.join(RIG, 'plate_sources.json')))
atl = open(os.path.join(RIG, 'swoob_rig_v2.atlas')).read().split('\n')
bounds = {}
for i, l in enumerate(atl):
    if l.strip().startswith('bounds:'):
        bounds[atl[i - 1].strip()] = [int(v) for v in l.split(':')[1].split(',')]
prov = {}
for name, r in ps.items():
    img = os.path.join(RIG, 'images', name + '.png')
    src = os.path.join(KENO, r['source']) if not r['source'].startswith('re-cut') else None
    row = {'recorded': r['md5'], 'images_copy': md5(img) if os.path.exists(img) else None,
           'source_now': md5(src) if src and os.path.exists(src) else ('n/a re-cut' if src is None else 'MISSING')}
    if name in bounds:
        x, y, w, h = bounds[name]
        a = _A[y:y + h, x:x + w]; p = rgba(img)
        m = p[..., 3] > 0
        row['atlas_vs_images_max_abs'] = float(np.abs(a[..., 3] - p[..., 3]).max()) if a.shape == p.shape else 'SHAPE'
        row['atlas_vs_images_rgb_max_on_alpha'] = float(np.abs(a[..., :3] - p[..., :3])[m].max()) if a.shape == p.shape and m.any() else 'SHAPE_or_empty'
    row['ok'] = row['recorded'] == row['images_copy'] and (row['source_now'] in (row['recorded'], 'n/a re-cut'))
    prov[name] = row
out['provenance'] = prov
# ---------------- 2. plates vs SHIPPED desktop-d14 at their rest placement (opaque px), and vs the superseded plate
D14 = np.asarray(Image.open(os.path.join(R3, 'backdrop', 'desktop-d14.png')).convert('RGB')).astype(np.float32) / 255
OLD = os.path.join(R3, 'backdrop', 'revision-20260919', 'previous-desktop.png')
OLDI = np.asarray(Image.open(OLD).convert('RGB').resize((D14.shape[1], D14.shape[0]))).astype(np.float32) / 255 if os.path.exists(OLD) else None
src_match = {}
for g in ('bl', 'br'):
    fr = quads('rest_' + g)[0]
    for q in fr['quads']:
        v = q['verts']; xs = v[0::2]; ys = [-y for y in v[1::2]]
        x0, y0 = int(round(min(xs))), int(round(min(ys)))
        p = rgba(os.path.join(RIG, 'images', f"{q['slot']}_{g}.png"))
        h, w = p.shape[:2]
        m = p[..., 3] >= 0.99
        d = np.abs(p[..., :3] - D14[y0:y0 + h, x0:x0 + w])[m]
        row = {'placement_px': [x0, y0], 'opaque_px': int(m.sum()), 'mean_abs_rgb_255': round(float(d.mean() * 255), 2),
               'pct_px_within_2_255': round(float((d.max(-1) <= 2 / 255).mean() * 100), 1)}
        if OLDI is not None:
            row['vs_superseded_mean_abs_rgb_255'] = round(float(np.abs(p[..., :3] - OLDI[y0:y0 + h, x0:x0 + w])[m].mean() * 255), 2)
        # best integer shift +-4 against d14
        best = None
        for dy in range(-4, 5):
            for dx in range(-4, 5):
                e = np.abs(p[..., :3] - D14[y0 + dy:y0 + dy + h, x0 + dx:x0 + dx + w])[m].mean()
                if best is None or e < best[0]: best = (e, dx, dy)
        row['best_shift'] = [best[1], best[2]]
        src_match[f'{q["slot"]}_{g}'] = row
out['plates_vs_d14'] = src_match
# ---------------- 3. rest composite over d14 vs d14 (window), barrel excluded / included
rest = {}
for g in ('bl', 'br'):
    fr = quads('rest_' + g)[0]
    xs = [v for q in fr['quads'] for v in q['verts'][0::2]]; ys = [-v for q in fr['quads'] for v in q['verts'][1::2]]
    X0, Y0 = int(min(xs)) - 8, int(min(ys)) - 8; X1, Y1 = int(max(xs)) + 8, min(D14.shape[0], int(max(ys)) + 8)
    W, H = X1 - X0, Y1 - Y0
    bg = D14[Y0:Y1, X0:X1]
    for tag, skip in (('no_barrel', lambda s: s == 'barrel'), ('with_barrel', None)):
        pm = raster(fr['quads'], (1, -1, -X0, -Y0), W, H, skip=skip)
        comp = over_rgb(bg, pm)
        drawn = pm[..., 3] > 0.02
        dL = np.abs(lum(comp) - lum(bg)) * 255
        core = cv2.erode(((pm[..., 3] > 0.98)).astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
        r = {'drawn_px': int(drawn.sum()), 'mean_abs_dL': round(float(dL[drawn].mean()), 3), 'p99_abs_dL': round(float(np.percentile(dL[drawn], 99)), 2),
             'max_abs_dL': round(float(dL[drawn].max()), 2), 'px_dL_over_8': int((dL[drawn] > 8).sum()),
             'interior_mean_abs_dL(alpha>.98 eroded 2px)': round(float(dL[core].mean()), 3)}
        if tag == 'no_barrel':
            best = None
            for dy in range(-3, 4):
                for dx in range(-3, 4):
                    sh = np.roll(np.roll(comp, dy, 0), dx, 1)
                    e = np.abs(lum(sh) - lum(bg))[drawn].mean()
                    if best is None or e < best[0]: best = (e, dx, dy)
            r['best_integer_shift'] = [best[1], best[2]]
            save(os.path.join(HERE, f'look_rest_absdiff_x4_{g}.png'), np.repeat(np.clip(dL / 255 * 4, 0, 1)[..., None], 3, -1))
        rest[f'{g}_{tag}'] = r
    save(os.path.join(HERE, f'look_rest_{g}.png'), np.hstack([bg, over_rgb(bg, raster(fr['quads'], (1, -1, -X0, -Y0), W, H))]))
out['rest_desktop'] = rest
# ---------------- 4. phone: bastion vs d14 crop; rig rest vs my own build from phone_layout_r2.json
lay = json.load(open(os.path.join(R3, 'gun-d14', 'r2', 'phone', 'phone_layout_r2.json')))
bast = rgba(os.path.join(RIG, 'images', 'bastion_bl.png'))
x0, y0, x1, y1 = lay['backdrop_rect']
m = bast[..., 3] >= 0.99
dd = np.abs(bast[..., :3] - D14[y0:y1, x0:x1])[m] * 255
out['phone_bastion_vs_d14_crop'] = {'opaque_px': int(m.sum()), 'mean_abs_rgb': round(float(dd.mean()), 2), 'pct_within_2': round(float((dd.max(-1) <= 2).mean() * 100), 1),
                                    'pct_opaque_of_plate': round(float(m.mean() * 100), 1)}
fr = quads('rest_phone')[0]
pm = raster(fr['quads'], (1, -1, 0, 0), 540, 506)
# reference: straight layer pastes at layout offsets, gun group rotated about pivot (image rotation -15 deg = counter-clockwise on screen? derive from rig: +15 spine y-up)
G = lay['gun_group']; piv = G['pivot_bastion_local']
ref = np.zeros((506, 540, 4), np.float32); ref[..., :3] = bast[..., :3] * bast[..., 3:]; ref[..., 3] = bast[..., 3]
def paste(dst, img, off, rot):
    h, w = img.shape[:2]
    pmi = np.concatenate([img[..., :3] * img[..., 3:], img[..., 3:]], -1)
    M = np.float32([[1, 0, off[0]], [0, 1, off[1]]])
    if rot:
        R = cv2.getRotationMatrix2D((piv[0] - 0.5, piv[1] - 0.5), -G['rotation_deg'], 1.0)  # cv2 angle>0 = CCW on screen
        M = (np.vstack([R, [0, 0, 1]]) @ np.vstack([M, [0, 0, 1]]))[:2]
    w2 = cv2.warpAffine(pmi, M.astype(np.float32), (540, 506), flags=cv2.INTER_LINEAR, borderValue=(0, 0, 0, 0))
    dst[..., :3] = w2[..., :3] + dst[..., :3] * (1 - w2[..., 3:]); dst[..., 3] = w2[..., 3] + dst[..., 3] * (1 - w2[..., 3])
LL = G['layers_bastion_local']
for key, nm in (('shadow_bl', 'shadow_bl'), ('carriage_bl', 'carriage_bl'), ('barrel_bl (r2)', 'barrel_bl')):
    paste(ref, rgba(os.path.join(RIG, 'images', nm + '.png')), LL[key], True)
paste(ref, rgba(os.path.join(RIG, 'images', 'occluder_bl.png')), LL['occluder_bl (static, not rotated)'], False)
dm = (pm[..., 3] > 0.02) | (ref[..., 3] > 0.02)
dL = np.abs(lum(pm[..., :3]) - lum(ref[..., :3])) * 255
da = np.abs(pm[..., 3] - ref[..., 3])
best = None
for dy in range(-3, 4):
    for dx in range(-3, 4):
        e = np.abs(lum(np.roll(np.roll(pm[..., :3], dy, 0), dx, 1)) - lum(ref[..., :3]))[dm].mean()
        if best is None or e < best[0]: best = (e, dx, dy)
out['phone_rest_vs_layout_ref'] = {'px': int(dm.sum()), 'mean_abs_dL': round(float(dL[dm].mean()), 3), 'p99_abs_dL': round(float(np.percentile(dL[dm], 99)), 2),
                                   'max_abs_dL': round(float(dL[dm].max()), 2), 'max_abs_dalpha': round(float(da.max()), 3), 'best_integer_shift': [best[1], best[2]]}
save(os.path.join(HERE, 'look_phone_rest_rig_ref_diffx4.png'), np.hstack([pm[..., :3] + (1 - pm[..., 3:]) * 0.1, ref[..., :3] + (1 - ref[..., 3:]) * 0.1, np.repeat(np.clip(dL / 255 * 4, 0, 1)[..., None], 3, -1)]))
json.dump(out, open(os.path.join(HERE, 'numbers_p0rest.json'), 'w'), indent=1)
print(json.dumps(out, indent=1))
