"""plateotty v2fix QA montage: row 1 = rest | fire+80 | fire+200 (muzzle off), pre-v2fix vs shipped, rows bl/br/phone;
row 2 = rest composite pre | shipped | |diff|x4; row 3 = shadow exposed-top contour (green<2, yellow 2-4, red>4 px dev) pre | shipped,
and barrel_bl pre | shipped over light and dark."""
import os
import numpy as np
from PIL import Image
H = os.path.dirname(os.path.abspath(__file__)); I = os.path.join(H, 'instr')
ld = lambda p: np.asarray(Image.open(p).convert('RGB'))
def col0(img, n=3):   # iso_look: first of 3 panels per row -> take left third
    return img[:, : img.shape[1] // n * 1]
def lab(img, t):
    from PIL import ImageDraw
    im = Image.fromarray(img.copy()); d = ImageDraw.Draw(im); d.rectangle([0, 0, 7 * len(t) + 8, 14], fill=(0, 0, 0)); d.text((4, 1), t, fill=(255, 255, 0)); return np.asarray(im)
def fit(imgs, w):
    out = []
    for im in imgs:
        s = w / im.shape[1]; out.append(np.asarray(Image.fromarray(im).resize((w, int(im.shape[0] * s)), Image.LANCZOS)))
    return out
W = 1400
a, b = fit([lab(ld(os.path.join(I, 'out_pre', 'look_crop_pre.png')), 'PRE-v2fix  rows bl/br/phone; cols rest | fire+80 | fire+200'), lab(ld(os.path.join(I, 'out_cur', 'look_crop_cur.png')), 'SHIPPED v2fix  same')], W // 2)
r1 = np.hstack([a, b])
r2 = fit([lab(ld(os.path.join(I, 'out_cur', 'look_rest_pre_vs_shipped.png')), 'REST: pre | shipped | |diff| x4 (floor 0 px)')], W)[0]
s1, s2 = fit([lab(ld(os.path.join(I, 'out_pre', 'look_shadow_dev.png')), 'shadow top contour PRE (bl|br, fire+80)'), lab(ld(os.path.join(I, 'out_cur', 'look_shadow_dev.png')), 'SHIPPED')], W // 2)
r3 = np.hstack([s1, np.pad(s2, ((0, max(0, s1.shape[0] - s2.shape[0])), (0, 0), (0, 0)), constant_values=255)[:s1.shape[0]]])
r4 = fit([lab(ld(os.path.join(I, 'out_cur', 'barrel_flecks.png')), 'barrel_bl_alt_d14exact: pre | shipped, over light / dark')], W // 2)[0]
r4 = np.hstack([r4, np.full((r4.shape[0], W - r4.shape[1], 3), 255, np.uint8)])
rows = [r1, r2, r3, r4]
Image.fromarray(np.vstack([np.pad(r, ((0, 6), (0, W - r.shape[1]), (0, 0)), constant_values=255) for r in rows])).save(os.path.join(H, 'qa_montage_v2fix.png'))
