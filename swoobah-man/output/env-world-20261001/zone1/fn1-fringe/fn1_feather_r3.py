"""t14 r3 (conservative): from _prev originals; body + everything > 3 px outside byte-identical; in the 0-3 px band outside
the body only alpha is scaled by smoothstep(3,0,d) on a distance transform of the CLEANED body mask; RGB never touched."""
import os, sys, json, shutil, numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi
from skimage import color as skc
sys.path.insert(0, 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/env-world-20261001/zone1/plates')
from cut_zone1_lib import load_plate, disk
OUT = 'C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man/assets/env-world/zone1'
EVI = os.path.dirname(os.path.abspath(__file__)); PREV = f'{OUT}/_prev-fn1-layers'
man = json.load(open(f'{OUT}/manifest.json')); fn1 = [l for l in man['layers'] if l['group'] == 'F-N1']
rgbp = load_plate()
lstar = lambda rgb: skc.rgb2lab(rgb.reshape(-1, 1, 3)).reshape(-1, 3)[:, 0]
def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t)
rep = {}; B = {}; A = {}
for l in fn1:
    src = f"{PREV}/{os.path.basename(l['file'])}"
    im8 = np.asarray(Image.open(src).convert('RGBA')); im = im8.astype(np.float32) / 255
    a = im[..., 3]
    opaque = a > 0.98
    body = ndi.binary_erosion(opaque, structure=disk(1))                 # drop the outermost opaque ring (the baked rim)
    body = ndi.binary_fill_holes(ndi.binary_closing(body, structure=disk(1))) & opaque
    if body.sum() < 0.3 * opaque.sum():                                  # 2 px stems: erosion would empty them
        body = opaque
    d = ndi.distance_transform_edt(~body)
    band = (d > 0) & (d <= 3)
    fac = np.where(band, 1 - smoothstep(0, 3, d), 1.0)                    # 1 at the body edge -> 0 at 3 px
    out8 = im8.copy()
    out8[..., 3] = np.where(band, np.round(im8[..., 3] * fac), im8[..., 3]).astype(np.uint8)
    out = out8.astype(np.float32) / 255
    # metrics
    g = rgbp[l['y']:l['y'] + a.shape[0], l['x']:l['x'] + a.shape[1]]
    comp = lambda L_: g * (1 - L_[..., 3:4]) + L_[..., :3] * L_[..., 3:4]
    cb, ca = comp(im), comp(out)
    Lb = float(np.median(lstar(cb[band]))); La = float(np.median(lstar(ca[band]))); Lg = float(np.median(lstar(g[band])))
    darker = int((lstar(ca[band]) < lstar(g[band]) - 0.5).sum())
    body_same = bool((out8[body] == im8[body]).all()); far_same = bool((out8[d > 3] == im8[d > 3]).all())
    rgb_same = bool((out8[..., :3] == im8[..., :3]).all())
    Lmap = skc.rgb2lab(ca)[..., 0]; med = ndi.median_filter(Lmap, 3)
    speckle = int(((np.abs(Lmap - med) > 15) & band).sum())
    rep[l['id']] = {"band_px": int(band.sum()), "band_Lstar_before": round(Lb, 2), "band_Lstar_after": round(La, 2), "band_Lstar_ground": round(Lg, 2),
                    "band_ok_L": bool(La >= Lb - 1), "band_px_darker_than_ground": darker, "speckle_px": speckle,
                    "body_byte_identical": body_same, "beyond_3px_byte_identical": far_same, "rgb_byte_identical": rgb_same}
    B[l['id']] = im; A[l['id']] = out
    Image.fromarray(out8, 'RGBA').save(f"{EVI}/_r3_{os.path.basename(l['file'])}")
    print(l['id'], 'band L*', round(Lb, 1), '->', round(La, 1), 'ground', round(Lg, 1), '| okL', La >= Lb - 1, '| darker', darker, '| speckle', speckle, '| body/far/rgb same', body_same, far_same, rgb_same)
json.dump(rep, open(f'{EVI}/metrics_r3.json', 'w'), indent=1)
# renders
def over(base, im, x, y):
    h, w = im.shape[:2]; al = im[..., 3:4]; base[y:y + h, x:x + w] = base[y:y + h, x:x + w] * (1 - al) + im[..., :3] * al
def compz(imgs, sway):
    c = rgbp.copy()
    for l in sorted(fn1, key=lambda l: (l['depthRow'], l['kind'] == 'cap')):
        im = imgs[l['id']]
        if sway:
            pv = (l['pivot'][0] - l['x'], l['pivot'][1] - l['y'])
            pil = Image.fromarray((np.clip(im, 0, 1) * 255).astype(np.uint8), 'RGBA').rotate(3.0 if l['kind'] == 'stem' else 1.8, resample=Image.BICUBIC, center=pv)
            im = np.asarray(pil).astype(np.float32) / 255
            if l['kind'] == 'cap': im = np.roll(im, 3, axis=1)
        over(c, im, l['x'], l['y'])
    return c
X0, Y0, X1, Y1 = 2340, 560, 2500, 720
for sway in (False, True):
    rows = []
    for scale in (0.49, 1.77, 4.0):
        pair = []
        for imgs in (B, A):
            sub = compz(imgs, sway)[Y0:Y1, X0:X1]
            pil = Image.fromarray((np.clip(sub, 0, 1) * 255).astype(np.uint8))
            pil = pil.resize((int(pil.width * scale), int(pil.height * scale)), Image.LANCZOS if scale < 1 else Image.BICUBIC)
            if scale < 1: pil = pil.resize((pil.width * 4, pil.height * 4), Image.NEAREST)
            pair.append(pil)
        rows.append((scale, pair))
    W = max(p[0].width + p[1].width + 12 for _, p in rows); H = sum(p[0].height + 18 for _, p in rows)
    sheet = Image.new('RGB', (W, H), (30, 30, 30)); dr = ImageDraw.Draw(sheet); y = 0
    for scale, (b, a_) in rows:
        dr.text((2, y), f'r3 x{scale} (x0.49 shown 4x nearest) BEFORE(original) | AFTER(feather) {"max sway" if sway else "rest"}', fill=(255, 255, 255))
        sheet.paste(b, (0, y + 14)); sheet.paste(a_, (b.width + 12, y + 14)); y += b.height + 18
    sheet.save(f"{EVI}/r3-before-after-{'sway' if sway else 'rest'}.png")
