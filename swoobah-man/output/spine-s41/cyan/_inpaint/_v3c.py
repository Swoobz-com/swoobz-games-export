"""v3c: field = per-ROW quadratic in x fitted on that row's UNTOUCHED clean body
   (left rim shoulder + the bridge between the eyes + right shoulder are the anchors),
   clamped to that row's sample range, smoothed vertically; + RAMP-px boundary residual."""
import numpy as np, sys
from PIL import Image, ImageFilter
from scipy import ndimage
from skimage.color import rgb2lab, lab2rgb

RAMP = float(sys.argv[1]) if len(sys.argv) > 1 else 3.0
SMY  = float(sys.argv[2]) if len(sys.argv) > 2 else 8.0
PAD  = float(sys.argv[3]) if len(sys.argv) > 3 else 3.0     # clamp slack, in channel units
OUT  = sys.argv[4] if len(sys.argv) > 4 else 'parts/body-inpaint.png'

ba = np.asarray(Image.open('parts/body.png').convert('RGBA')); H, W = ba.shape[:2]
lab = rgb2lab(ba[..., :3].astype(np.float64)/255.); L, A, B = lab[...,0], lab[...,1], lab[...,2]
Cc = np.hypot(A, B); op = ba[..., 3] > 250
ed = ndimage.distance_transform_edt(op); interior = op & (ed > 30); spec = L > 80
b0 = interior & ~spec; med = np.median(Cc[b0]); mad = np.median(np.abs(Cc[b0]-med))
clean = b0 & (np.abs(Cc-med) < 3.5*max(mad, 1e-6))
yy, xx = np.mgrid[0:H, 0:W].astype(float)
COMP = [('eye-L',302.5,204.,126.,124.), ('eye-R',565.,204.,118.,124.), ('mouth',436.5,377.,62.,66.)]
comps = {n: ((((xx-cx)/rx)**2 + ((yy-cy)/ry)**2) <= 1.) & interior for n,cx,cy,rx,ry in COMP}
mask = np.zeros((H, W), bool)
for m in comps.values(): mask |= m
Image.fromarray((mask*255).astype(np.uint8)).save('_inpaint/mask-v2.png')

rows = np.where(mask.any(1))[0]
# rim shadow that bleeds past the mask: drop pixels darker than the local median by > 6
lm = np.median(L[ndimage.binary_dilation(mask, iterations=80) & clean & ~mask])
src = clean & ~mask & (L > lm - 6.0)

field = np.zeros((H, W, 3)); ok = np.zeros(H, bool)
for y in rows:
    sx = np.where(src[y])[0]
    if len(sx) < 30 or np.ptp(sx) < 120: continue
    t = (sx - 432.)/432.; Xd = np.stack([np.ones_like(t), t, t*t], -1)
    tg = (np.arange(W) - 432.)/432.; Xg = np.stack([np.ones_like(tg), tg, tg*tg], -1)
    for k, ch in enumerate((L, A, B)):
        v = ch[y, sx]
        c, *_ = np.linalg.lstsq(Xd, v, rcond=None)
        field[y, :, k] = np.clip(Xg @ c, v.min()-PAD, v.max()+PAD)   # can never blow up
    ok[y] = True
wv = ok.astype(float)
for k in range(3):
    field[..., k] = (ndimage.gaussian_filter1d(field[..., k]*wv[:, None], SMY, axis=0)
                     / np.maximum(ndimage.gaussian_filter1d(wv, SMY), 1e-9)[:, None])

out = lab.copy()
for n in comps:
    m = comps[n]
    din = ndimage.distance_transform_edt(m)
    _, idx = ndimage.distance_transform_edt(m, return_indices=True)
    w = np.clip(1.0 - din/RAMP, 0, 1); w = w*w*(3-2*w)
    for k, ch in enumerate((L, A, B)):
        r = ch - field[..., k]
        out[..., k] = np.where(m, field[..., k] + r[idx[0], idx[1]]*w, out[..., k])

fill = np.clip(lab2rgb(out), 0, 1)*255.
soft = np.asarray(Image.fromarray((mask*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2.0))).astype(float)/255.*mask
o = ba.astype(float).copy()
for k in range(3): o[..., k] = ba[..., k]*(1-soft) + fill[..., k]*soft
o[..., 3] = ba[..., 3]
Image.fromarray(np.clip(o, 0, 255).astype(np.uint8), 'RGBA').save(OUT)
print('written', OUT, 'ramp', RAMP, 'smoothY', SMY, 'clamp pad', PAD, 'rows fitted', int(ok.sum()), '/', len(rows))
