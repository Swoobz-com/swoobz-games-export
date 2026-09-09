"""v3: fill = ring-fit quadratic FIELD only; the harmonic/boundary residual is confined to a
   3 px ramp at the mask edge, so the socket rim shadow can no longer bleed inward."""
import numpy as np, sys
from PIL import Image, ImageFilter
from scipy import ndimage
from skimage.color import rgb2lab, lab2rgb

RAMP = float(sys.argv[1]) if len(sys.argv) > 1 else 3.0
RING = int(sys.argv[2]) if len(sys.argv) > 2 else 80
DEG  = int(sys.argv[3]) if len(sys.argv) > 3 else 2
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

def design(x, y, d):
    T = [np.ones_like(x)]
    for dd in range(1, d+1):
        for i in range(dd+1): T.append(x**(dd-i) * y**i)
    return np.stack(T, -1)

out = lab.copy(); dropped = {}
for n, cx, cy, rx, ry in COMP:
    m = comps[n]
    ring = ndimage.binary_dilation(m, iterations=RING) & ~mask & clean & interior
    lm = np.median(L[ring])
    ring2 = ring & (L > lm - 6.0)             # drop the rim shadow that bleeds past the mask
    dropped[n] = (int(ring.sum()), int(ring2.sum()), round(float(lm), 2))
    sx, sy = (xx-cx)/rx, (yy-cy)/ry
    i = np.where(ring2); Xr = design(sx[i], sy[i], DEG); Xa = design(sx, sy, DEG)
    # boundary residual, confined to a RAMP-px band inside the edge
    din = ndimage.distance_transform_edt(m)
    _, idx = ndimage.distance_transform_edt(m, return_indices=True)
    w = np.clip(1.0 - din/RAMP, 0, 1); w = w*w*(3-2*w)
    for k, ch in enumerate((L, A, B)):
        c, *_ = np.linalg.lstsq(Xr, ch[i], rcond=None)
        field = Xa @ c
        r = ch - field
        rnn = r[idx[0], idx[1]]               # nearest untouched-side residual
        out[..., k] = np.where(m, field + rnn*w, out[..., k])
print('ring px kept/total, ring median L*:', dropped)

fill = np.clip(lab2rgb(out), 0, 1)*255.
soft = np.asarray(Image.fromarray((mask*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2.0))).astype(float)/255.*mask
o = ba.astype(float).copy()
for k in range(3): o[..., k] = ba[..., k]*(1-soft) + fill[..., k]*soft
o[..., 3] = ba[..., 3]
Image.fromarray(np.clip(o, 0, 255).astype(np.uint8), 'RGBA').save(OUT)
print('written', OUT, 'ramp', RAMP, 'ring', RING, 'deg', DEG)
