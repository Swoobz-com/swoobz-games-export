"""field = per-row cubic profile in x (interpolates across the hole, anchored by the
   bridge between the eyes and both rim shoulders), smoothed in y; + harmonic residual."""
import numpy as np, sys
from PIL import Image, ImageFilter
from scipy import ndimage
from skimage.color import rgb2lab, lab2rgb

SMY = float(sys.argv[1]) if len(sys.argv) > 1 else 9.0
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
src = clean & ~mask
out_lab = lab.copy()
for k, ch in enumerate((L, A, B)):
    prof = np.zeros((H, W))
    for y in rows:
        sx = np.where(src[y])[0]
        if len(sx) < 40: prof[y] = np.nan; continue
        t = (sx - 432.0)/432.0
        Xd = np.stack([np.ones_like(t), t, t*t, t**3], -1)
        c, *_ = np.linalg.lstsq(Xd, ch[y, sx], rcond=None)
        tg = (np.arange(W) - 432.0)/432.0
        prof[y] = np.stack([np.ones_like(tg), tg, tg*tg, tg**3], -1) @ c
    good = ~np.isnan(prof).any(1)
    P = prof.copy(); P[~good] = 0
    num = ndimage.gaussian_filter1d(P*good[:,None], SMY, axis=0)
    den = ndimage.gaussian_filter1d(good.astype(float), SMY)[:, None]
    field = num/np.maximum(den, 1e-9)

    r = ch - field; r[mask] = 0.0
    ys, xs = np.where(mask)
    y0,y1,x0,x1 = ys.min()-30, ys.max()+31, xs.min()-30, xs.max()+31
    u = r[y0:y1, x0:x1].copy(); mm = mask[y0:y1, x0:x1]
    for _ in range(4000):
        s = np.zeros_like(u); s[1:-1,1:-1] = (u[:-2,1:-1]+u[2:,1:-1]+u[1:-1,:-2]+u[1:-1,2:])/4.
        u = np.where(mm, s, u)
    r2 = r.copy(); r2[y0:y1, x0:x1] = u
    out_lab[..., k] = np.where(mask, field + r2, ch)

fill = np.clip(lab2rgb(out_lab), 0, 1)*255.
soft = np.asarray(Image.fromarray((mask*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2.0))).astype(float)/255.
soft *= mask
out = ba.astype(float).copy()
for k in range(3): out[...,k] = ba[...,k]*(1-soft) + fill[...,k]*soft
out[...,3] = ba[...,3]
Image.fromarray(np.clip(out,0,255).astype(np.uint8), 'RGBA').save('parts/body-inpaint.png')
im = Image.open('parts/body-inpaint.png').convert('RGBA')
bg = Image.new('RGBA', im.size, (128,128,128,255)); bg.alpha_composite(im)
bg.convert('RGB').crop((100,20,780,520)).save('_inpaint/_view-v2c.png')
print('v2c done, smooth-y', SMY)
