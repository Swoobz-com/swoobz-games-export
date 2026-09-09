"""v3b: field = per-column linear interpolation in y between the UNTOUCHED body directly
   above and directly below each hole (interpolation, level-anchored on both sides),
   horizontally smoothed; boundary residual confined to a RAMP px band at the mask edge."""
import numpy as np, sys
from PIL import Image, ImageFilter
from scipy import ndimage
from skimage.color import rgb2lab, lab2rgb

RAMP = float(sys.argv[1]) if len(sys.argv) > 1 else 3.0
ANCH = int(sys.argv[2]) if len(sys.argv) > 2 else 45      # rows of anchor above / below
SMX  = float(sys.argv[3]) if len(sys.argv) > 3 else 14.0  # horizontal smoothing of the field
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

out = lab.copy()
for n, cx, cy, rx, ry in COMP:
    m = comps[n]
    src = clean & ~mask & interior
    # drop the rim shadow that bleeds past the mask: darker than the local median by > 6
    ring = ndimage.binary_dilation(m, iterations=80) & src
    lm = np.median(L[ring]); src = src & (L > lm - 6.0)
    cols = np.where(m.any(0))[0]
    fields = [np.zeros((H, W)) for _ in range(3)]
    valid = np.zeros(W, bool)
    ya = np.zeros(W); yb = np.zeros(W)
    va = np.zeros((W, 3)); vb = np.zeros((W, 3))
    for x in cols:
        rows = np.where(m[:, x])[0]
        if len(rows) == 0: continue
        t, b = rows.min(), rows.max()
        up = np.where(src[max(0, t-ANCH):t, x])[0] + max(0, t-ANCH)
        dn = np.where(src[b+1:b+1+ANCH, x])[0] + b + 1
        if len(up) < 5 and len(dn) < 5: continue
        if len(up) < 5: up = dn
        if len(dn) < 5: dn = up
        ya[x], yb[x] = up.mean(), dn.mean()
        for k, ch in enumerate((L, A, B)):
            va[x, k], vb[x, k] = ch[up, x].mean(), ch[dn, x].mean()
        valid[x] = True
    # smooth the four per-column anchor arrays horizontally (validity-weighted)
    wv = valid.astype(float)
    sm = lambda a: ndimage.gaussian_filter1d(a*wv, SMX)/np.maximum(ndimage.gaussian_filter1d(wv, SMX), 1e-9)
    yas, ybs = sm(ya), sm(yb)
    vas = np.stack([sm(va[:, k]) for k in range(3)], -1)
    vbs = np.stack([sm(vb[:, k]) for k in range(3)], -1)
    den = np.maximum(ybs - yas, 1e-6)
    for k in range(3):
        f = vas[None, :, k] + (vbs[None, :, k] - vas[None, :, k]) * ((yy - yas[None, :]) / den[None, :])
        fields[k] = f
    din = ndimage.distance_transform_edt(m)
    _, idx = ndimage.distance_transform_edt(m, return_indices=True)
    w = np.clip(1.0 - din/RAMP, 0, 1); w = w*w*(3-2*w)
    for k, ch in enumerate((L, A, B)):
        r = ch - fields[k]
        out[..., k] = np.where(m, fields[k] + r[idx[0], idx[1]]*w, out[..., k])

fill = np.clip(lab2rgb(out), 0, 1)*255.
soft = np.asarray(Image.fromarray((mask*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2.0))).astype(float)/255.*mask
o = ba.astype(float).copy()
for k in range(3): o[..., k] = ba[..., k]*(1-soft) + fill[..., k]*soft
o[..., 3] = ba[..., 3]
Image.fromarray(np.clip(o, 0, 255).astype(np.uint8), 'RGBA').save(OUT)
print('written', OUT, 'ramp', RAMP, 'anchor', ANCH, 'smoothX', SMX)
