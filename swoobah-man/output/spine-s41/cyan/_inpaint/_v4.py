"""v4: take v2's fill and FLATTEN it — every row of the fill is re-levelled onto the untouched
   body's own row mean, and the fill's internal contrast (the dome) is damped by LAM.
   Seam re-closed with a RAMP-px boundary residual. Level and chroma come from real body."""
import numpy as np, sys
from PIL import Image, ImageFilter
from scipy import ndimage
from skimage.color import rgb2lab, lab2rgb

LAM  = float(sys.argv[1]) if len(sys.argv) > 1 else 0.35
RAMP = float(sys.argv[2]) if len(sys.argv) > 2 else 3.0
OUT  = sys.argv[3] if len(sys.argv) > 3 else 'parts/body-inpaint.png'

ba = np.asarray(Image.open('parts/body.png').convert('RGBA')); H, W = ba.shape[:2]
v2 = np.asarray(Image.open('_inpaint/body-inpaint-v2.png').convert('RGBA'))
lab0 = rgb2lab(ba[..., :3].astype(np.float64)/255.)
labv = rgb2lab(v2[..., :3].astype(np.float64)/255.)
L0 = lab0[..., 0]; Cc = np.hypot(lab0[...,1], lab0[...,2])
op = ba[..., 3] > 250; ed = ndimage.distance_transform_edt(op)
interior = op & (ed > 30); spec = L0 > 80
b0 = interior & ~spec; med = np.median(Cc[b0]); mad = np.median(np.abs(Cc[b0]-med))
clean = b0 & (np.abs(Cc-med) < 3.5*max(mad, 1e-6))
yy, xx = np.mgrid[0:H, 0:W].astype(float)
COMP = [('eye-L',302.5,204.,126.,124.), ('eye-R',565.,204.,118.,124.), ('mouth',436.5,377.,62.,66.)]
comps = {n: ((((xx-cx)/rx)**2 + ((yy-cy)/ry)**2) <= 1.) & interior for n,cx,cy,rx,ry in COMP}
mask = np.zeros((H, W), bool)
for m in comps.values(): mask |= m
Image.fromarray((mask*255).astype(np.uint8)).save('_inpaint/mask-v2.png')

lm = np.median(L0[ndimage.binary_dilation(mask, iterations=80) & clean & ~mask])
src = clean & ~mask & (L0 > lm - 6.0)          # untouched body, rim shadow dropped

out = labv.copy()
for k in range(3):
    ch0, chv = lab0[..., k], labv[..., k]
    n_row = src.sum(1).astype(float)
    s_row = np.where(src, ch0, 0).sum(1)
    good = n_row >= 30
    raw = np.divide(s_row, np.maximum(n_row, 1e-9))
    ref = (ndimage.gaussian_filter1d(np.where(good, raw, 0)*good, 10.0)
           / np.maximum(ndimage.gaussian_filter1d(good.astype(float), 10.0), 1e-9))
    nm = mask.sum(1).astype(float)
    fm = np.divide(np.where(mask, chv, 0).sum(1), np.maximum(nm, 1e-9))
    newf = ref[:, None] + LAM*(chv - fm[:, None])
    out[..., k] = np.where(mask, newf, ch0)

# re-close the seam: nearest untouched-side residual, decayed over RAMP px
for n in comps:
    m = comps[n]
    din = ndimage.distance_transform_edt(m)
    _, idx = ndimage.distance_transform_edt(m, return_indices=True)
    w = np.clip(1.0 - din/RAMP, 0, 1); w = w*w*(3-2*w)
    for k in range(3):
        r = lab0[..., k] - out[..., k]
        out[..., k] = np.where(m, out[..., k] + r[idx[0], idx[1]]*w, out[..., k])

fill = np.clip(lab2rgb(out), 0, 1)*255.
soft = np.asarray(Image.fromarray((mask*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2.0))).astype(float)/255.*mask
o = ba.astype(float).copy()
for k in range(3): o[..., k] = ba[..., k]*(1-soft) + fill[..., k]*soft
o[..., 3] = ba[..., 3]
Image.fromarray(np.clip(o, 0, 255).astype(np.uint8), 'RGBA').save(OUT)
print('written', OUT, 'lambda', LAM, 'ramp', RAMP)
