"""t14: soften the baked orange cut-out rim on the F-N1 layers IN PLACE (same names/sizes/positions/pivots; manifest untouched).
Cause: the key alpha = brightest/0.55 made every glow pixel with brightest >= 0.55 OPAQUE and its unpremultiplied colour a saturated
orange -> a hard ring. The shipped PNG still holds the original premultiplied glow (rgb * a), so alpha is re-derived from it:
body (opaque cap/stem) keeps alpha 1 and its exact RGB (L* unchanged); outside the body alpha = (Pmax/0.62)^1.5, capped 0.85,
colour = P / alpha (bright warm light at low alpha = soft bloom). Old PNGs -> assets/env-world/zone1/_prev-fn1-layers/."""
import os, sys, json, shutil, numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi
from skimage import color as skc
sys.path.insert(0, 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/env-world-20261001/zone1/plates')
from cut_zone1_lib import load_plate, disk

OUT = 'C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man/assets/env-world/zone1'
EVI = os.path.dirname(os.path.abspath(__file__))
PREV = f'{OUT}/_prev-fn1-layers'
os.makedirs(PREV, exist_ok=True)
man = json.load(open(f'{OUT}/manifest.json'))
fn1 = [l for l in man['layers'] if l['group'] == 'F-N1']
rgbp = load_plate()
BODY_T = 0.62; GAMMA = 1.0; ACAP = 0.85


def lstar(rgb):
    return skc.rgb2lab(rgb.reshape(-1, 1, 3)).reshape(-1, 3)[:, 0]


def fringe_metrics(im, body):
    a = im[..., 3]; rgb = im[..., :3]; mx = rgb.max(-1); sat = (mx - rgb.min(-1)) / (mx + 1e-6)
    hard = (a > 0.9) & ~body                       # opaque pixels outside the body = the baked rim
    hard_sat = hard & (sat > 0.8)
    # rim width: mean distance of hard pixels from the body edge
    d = ndi.distance_transform_edt(~body)
    width = float(d[hard].mean()) if hard.any() else 0.0
    semi = (a > 0.1) & (a < 0.9) & ~body
    return {"opaque_px_outside_body": int(hard.sum()), "opaque_saturated_px_outside_body": int(hard_sat.sum()),
            "rim_mean_width_px": round(width, 2), "rim_max_width_px": round(float(d[hard].max()), 2) if hard.any() else 0.0,
            "semi_alpha_px_outside_body": int(semi.sum()), "mean_alpha_outside_body": round(float(a[~body & (a > 0)].mean()), 3) if (~body & (a > 0)).any() else 0.0}


report = {"params": {"body_threshold_brightest": BODY_T, "glow_gamma": GAMMA, "glow_alpha_cap": ACAP}, "layers": {}}
before_imgs, after_imgs = {}, {}
for l in fn1:
    path = f"{OUT}/{l['file']}"
    prev = f"{PREV}/{os.path.basename(path)}"
    if not os.path.exists(prev):
        shutil.copy2(path, prev)
    im = np.asarray(Image.open(prev).convert('RGBA')).astype(np.float32) / 255   # source of truth = the original t13 layer
    a = im[..., 3]; rgb = im[..., :3]
    P = rgb * a[..., None]                      # original premultiplied glow (what the generation painted on black)
    pmax = P.max(-1)
    # body = every opaque pixel EXCEPT the baked rim: the outer 3 px band of opaque pixels that are saturated orange
    # glow (sat > 0.8, brightest < 0.62). Dark matte stem bases and interiors stay body.
    opaque = a > 0.98
    sat = (pmax - P.min(-1)) / (pmax + 1e-6)
    dist = ndi.distance_transform_edt(opaque)
    rim = opaque & (dist <= 1.0) & (sat > 0.8) & (pmax < BODY_T)     # the outermost 1 px ring only
    body = ndi.binary_fill_holes(opaque & ~rim)
    # soft inner edge: 1 px feather of the body so the painted cap edge is clean, not stair-stepped
    body_f = np.clip(ndi.gaussian_filter(body.astype(np.float32), 0.6) * 1.15, 0, 1)
    glow_a = np.clip((pmax / BODY_T) ** GAMMA, 0, ACAP)
    new_a = np.maximum(body_f, glow_a * (1 - body_f))
    new_a[body] = 1.0
    # ring + falloff: alpha floor keeps the painted width (stems 0.8, caps 0.6); colour = LIGHT warm amber that is never
    # darker than the cap's own lit edge: the lower the alpha the lighter/more amber (a red-orange at mid alpha over the
    # purple-grey ground goes brown - the t14 r1 halo).
    floor = 0.75 if l['kind'] == 'stem' else 0.55
    new_a[rim] = np.clip(floor + 0.5 * glow_a[rim], floor, 0.95)
    # lit = the body's own lit EDGE colour (median of body px within 1.5 px of the edge; the 95th percentile picked the
    # yellow spots and gave a pale stroke). Falloff colour = lit, lightened up to 35 % as alpha drops: light warm orange,
    # never the dark red that P/alpha gives at low alpha.
    dist_in = ndi.distance_transform_edt(body)
    edge_px = body & (dist_in <= 1.5)
    lit = np.median(rgb[edge_px], axis=0) if edge_px.any() else np.array([0.95, 0.5, 0.18])
    light = lit * 0.65 + np.array([1.0, 0.85, 0.6]) * 0.35
    t = np.clip(1 - new_a, 0, 1)[..., None]
    c_glow = lit * (1 - t) + light * t
    new_rgb = np.where(body[..., None], rgb, c_glow)
    # transparent RGB: bleed from nearest visible pixel (no key colour)
    op = new_a > 0.02
    if (~op).any() and op.any():
        idx = ndi.distance_transform_edt(~op, return_distances=False, return_indices=True)
        new_rgb = new_rgb[idx[0], idx[1]]
    out = np.concatenate([new_rgb, new_a[..., None]], -1)
    Image.fromarray((out * 255 + 0.5).astype(np.uint8), 'RGBA').save(path)
    chk = np.asarray(Image.open(path)); assert chk.shape[:2] == im.shape[:2]
    mb = fringe_metrics(im, body); ma = fringe_metrics(out, body)
    Lb = lstar(rgb[body]) if body.any() else np.array([0]); La = lstar(new_rgb[body]) if body.any() else np.array([0])
    # band metric over the REAL plate: median L* of the composite in the 1-4 px band outside the body, before / after / ground
    dist_out = ndi.distance_transform_edt(~body)
    band = (dist_out >= 1) & (dist_out <= 4)
    g = rgbp[l['y']:l['y'] + im.shape[0], l['x']:l['x'] + im.shape[1]]
    comp1 = lambda layer: g * (1 - layer[..., 3:4]) + layer[..., :3] * layer[..., 3:4]
    Lband_b = float(np.median(lstar(comp1(im)[band]))) if band.any() else 0.0
    Lband_a = float(np.median(lstar(comp1(out)[band]))) if band.any() else 0.0
    Lground = float(np.median(lstar(g[band]))) if band.any() else 0.0
    lab_a = skc.rgb2lab(comp1(out)[band].reshape(-1, 1, 3)).reshape(-1, 3) if band.any() else np.zeros((1, 3))
    report["layers"][l['id']] = {"kind": l['kind'], "size": [l['w'], l['h']], "body_px": int(body.sum()), "opaque_px_before": int(opaque.sum()), "body_over_opaque": round(float(body.sum() / max(1, opaque.sum())), 3),
                                 "body_median_Lstar_before": round(float(np.median(Lb)), 2), "body_median_Lstar_after": round(float(np.median(La)), 2),
                                 "before": mb, "after": ma, "band_Lstar_before": round(Lband_b, 2), "band_Lstar_after": round(Lband_a, 2),
                                 "band_Lstar_ground": round(Lground, 2), "band_after_mean_ab": [round(float(lab_a[:, 1].mean()), 1), round(float(lab_a[:, 2].mean()), 1)],
                                 "band_ok": bool(Lband_a >= Lband_b - 0.01 and Lband_a >= Lground)}
    before_imgs[l['id']] = im; after_imgs[l['id']] = out
    print(l['id'], 'L*', round(float(np.median(Lb)), 2), '->', round(float(np.median(La)), 2), '| band L* before/after/ground', round(Lband_b, 1), round(Lband_a, 1), round(Lground, 1), '| ok', Lband_a >= Lband_b - 0.01 and Lband_a >= Lground)

# ---------- evidence: before/after over the real plate, rest + max sway, at x0.49 / x1.77 / x4 ----------
def over(base, im, x, y):
    h, w = im.shape[:2]; al = im[..., 3:4]
    base[y:y + h, x:x + w] = base[y:y + h, x:x + w] * (1 - al) + im[..., :3] * al


def comp(imgs, sway):
    c = rgbp.copy()
    order = sorted(fn1, key=lambda l: (l['depthRow'], l['kind'] == 'cap'))
    for l in order:
        im = imgs[l['id']]
        if sway:
            pv = (l['pivot'][0] - l['x'], l['pivot'][1] - l['y'])
            pil = Image.fromarray((np.clip(im, 0, 1) * 255).astype(np.uint8), 'RGBA')
            deg = 3.0 if l['kind'] == 'stem' else 1.8
            pil = pil.rotate(deg, resample=Image.BICUBIC, center=pv)
            im = np.asarray(pil).astype(np.float32) / 255
            if l['kind'] == 'cap':
                im = np.roll(im, 3, axis=1)
        over(c, im, l['x'], l['y'])
    return c


X0, Y0, X1, Y1 = 2340, 560, 2500, 720
for sway in (False, True):
    rows = []
    for scale in (0.49, 1.77, 4.0):
        pair = []
        for imgs in (before_imgs, after_imgs):
            sub = comp(imgs, sway)[Y0:Y1, X0:X1]
            pil = Image.fromarray((np.clip(sub, 0, 1) * 255).astype(np.uint8))
            pil = pil.resize((int(pil.width * scale), int(pil.height * scale)), Image.LANCZOS if scale < 1 else Image.BICUBIC)
            if scale < 1:
                pil = pil.resize((pil.width * 4, pil.height * 4), Image.NEAREST)   # shown 4x so the x0.49 pixels are visible
            pair.append(pil)
        rows.append((scale, pair))
    W = max(p[0].width + p[1].width + 12 for _, p in rows); H = sum(p[0].height + 18 for _, p in rows)
    sheet = Image.new('RGB', (W, H), (30, 30, 30)); d = ImageDraw.Draw(sheet); y = 0
    for scale, (b, a_) in rows:
        d.text((2, y), f'x{scale} (x0.49 shown 4x nearest)  BEFORE | AFTER  {"max sway" if sway else "rest"}', fill=(255, 255, 255))
        sheet.paste(b, (0, y + 14)); sheet.paste(a_, (b.width + 12, y + 14)); y += b.height + 18
    sheet.save(f"{EVI}/before-after-{'sway' if sway else 'rest'}.png")
# layer sheet over dark and light at x4
cells = []
for l in fn1:
    for imgs in (before_imgs, after_imgs):
        im = imgs[l['id']]; al = im[..., 3:4]
        cells.append((im[..., :3] * al + 0.08 * (1 - al), im[..., :3] * al + 0.9 * (1 - al)))
mh = max(c[0].shape[0] for c in cells); mw = max(c[0].shape[1] for c in cells)
sheet = Image.new('RGB', (len(fn1) * (mw * 2 + 6) * 2, (mh * 2 + 6) * 4), (40, 40, 40)); d = ImageDraw.Draw(sheet)
for i, l in enumerate(fn1):
    for j, imgs in enumerate((before_imgs, after_imgs)):
        im = imgs[l['id']]; al = im[..., 3:4]
        for k, bg in enumerate((0.08, 0.9)):
            pil = Image.fromarray((np.clip(im[..., :3] * al + bg * (1 - al), 0, 1) * 255).astype(np.uint8)).resize((im.shape[1] * 2, im.shape[0] * 2), Image.NEAREST)
            sheet.paste(pil, (i * (mw * 2 + 6) * 2 + j * (mw * 2 + 6), k * (mh * 2 + 6) + (2 * (mh * 2 + 6) if j else 0)))
    d.text((i * (mw * 2 + 6) * 2, 0), l['id'], fill=(255, 255, 255))
sheet.save(f'{EVI}/layers-before-after-x2.png')
json.dump(report, open(f'{EVI}/metrics.json', 'w'), indent=1)
