"""S41 - the INPAINT for violet's body layer. Method of record = cyan v3, reproduced.

stage 1 (the "v2 fill"): per hole, a QUADRATIC in Lab fitted by least squares on the untouched
        ANNULUS around it (interpolation, not extrapolation), plus a full harmonic solve of the
        residual so the seam is exact.
stage 2 (the v3 damping): a REFERENCE = 2D normalised convolution of untouched body only; the
        shipped fill is ref + LAM*(stage1 - ref), and the boundary residual is confined to a
        RAMP px ramp so a rim shadow cannot be carried inward.

Violet-specific vs cyan: its own measured ellipses (below), and a HUE guard in the clean-body
test - violet carries warm ORANGE rim light, which a chroma-magnitude test alone does not reject.
"""
import numpy as np, sys, json
from PIL import Image, ImageFilter
from scipy import ndimage
from skimage.color import rgb2lab, lab2rgb

FIGURE = 'violet'
# lambda is PER HOLE: the eyes and the mouth sit on different parts of violet's gradient and the
# shipped-cell test solves to different points (eyes ~0.90, mouth ~0.62). One global lambda cannot
# satisfy both - at 1.00 the mouth reads +3.06 L*, at 0.55 the eyes read +4.65 L*.
LAM_EYE = float(sys.argv[1]) if len(sys.argv) > 1 else 0.90
LAM_MOU = float(sys.argv[2]) if len(sys.argv) > 2 else 0.62
OUT   = sys.argv[3] if len(sys.argv) > 3 else 'parts/body-inpaint.png'
SIGMA, RAMP, RING, DEG, ERODE = 45.0, 3.0, 80, 2, 30
# measured off _view-detail.png (lightness minus a sigma-60 normalised blur), then checked with
# the mask edge drawn back over that view (_view-maskchk.png)
COMP = [('eye-L',      288.5, 196.0, 103.0, 152.0),
        ('eye-R',      527.5, 196.0, 103.0, 152.0),
        ('mouth',      420.0, 428.0,  84.0, 105.0)]
# NO brow-tip component. Two were tried and removed: a small ellipse over each brow's inner wisp
# CUTS THROUGH the ink, and the 3 px ramp then stamps that ink back as a hard dark crescent inside
# the ellipse (worse than the wisp). A data-driven mask (|local contrast| > 5 above the eyes,
# dilated 14) does not work either: it swallows the inter-eye BRIDGE shading, which is real art.
# The faint bright brow speculars therefore stay in the body - see inpaint-notes.md.

ba = np.asarray(Image.open('parts/body.png').convert('RGBA')); H, W = ba.shape[:2]
lab = rgb2lab(ba[..., :3].astype(np.float64)/255.)
L, A, B = lab[..., 0], lab[..., 1], lab[..., 2]
Cc = np.hypot(A, B); Hu = np.arctan2(B, A)
op = ba[..., 3] > 250
ed = ndimage.distance_transform_edt(op)
interior = op & (ed > ERODE)
spec = L > 80
b0 = interior & ~spec
med = np.median(Cc[b0]); mad = np.median(np.abs(Cc[b0]-med))
hmed = np.arctan2(np.median(np.sin(Hu[b0])), np.median(np.cos(Hu[b0])))
dh = np.abs(np.angle(np.exp(1j*(Hu - hmed))))
clean = b0 & (np.abs(Cc-med) < 3.5*max(mad, 1e-6)) & (dh < np.deg2rad(40))

yy, xx = np.mgrid[0:H, 0:W].astype(float)
comps = {n: ((((xx-cx)/rx)**2 + ((yy-cy)/ry)**2) <= 1.) & interior for n, cx, cy, rx, ry in COMP}
mask = np.zeros((H, W), bool)
for m in comps.values(): mask |= m
Image.fromarray((mask*255).astype(np.uint8)).save('_inpaint/mask.png')
print(f'clean {int(clean.sum())} px  (hue guard dropped '
      f'{int((b0 & (np.abs(Cc-med) < 3.5*max(mad,1e-6)) & ~(dh < np.deg2rad(40))).sum())} warm-rim px)  '
      f'mask {int(mask.sum())} px')

def design(x, y, d):
    T = [np.ones_like(x)]
    for dd in range(1, d+1):
        for i in range(dd+1): T.append(x**(dd-i) * y**i)
    return np.stack(T, -1)

# ---------------------------------------------------------------- stage 1
stage1 = lab.copy()
for n, cx, cy, rx, ry in COMP:
    m = comps[n]
    ring = ndimage.binary_dilation(m, iterations=RING) & ~mask & clean
    lm = np.median(L[ring])
    ring = ring & (L > lm - 6.0)                       # the rim shadow bleeds past the mask
    sx, sy = (xx-cx)/rx, (yy-cy)/ry
    i = np.where(ring); Xr = design(sx[i], sy[i], DEG); Xa = design(sx, sy, DEG)
    ys, xs = np.where(m)
    y0, y1, x0, x1 = max(0, ys.min()-25), min(H, ys.max()+26), max(0, xs.min()-25), min(W, xs.max()+26)
    mm = m[y0:y1, x0:x1]
    for k, ch in enumerate((L, A, B)):
        c, *_ = np.linalg.lstsq(Xr, ch[i], rcond=None)
        field = Xa @ c
        r = ch - field; r[m] = 0.0
        u = r[y0:y1, x0:x1].copy()
        for _ in range(3000):
            s = np.zeros_like(u); s[1:-1,1:-1] = (u[:-2,1:-1]+u[2:,1:-1]+u[1:-1,:-2]+u[1:-1,2:])/4.
            u = np.where(mm, s, u)
        rr = r.copy(); rr[y0:y1, x0:x1] = u
        stage1[..., k] = np.where(m, field + rr, stage1[..., k])

# ---------------------------------------------------------------- stage 2
lmm = np.median(L[ndimage.binary_dilation(mask, iterations=RING) & clean & ~mask])
src = (clean & ~mask & (L > lmm - 6.0)).astype(float)
den = ndimage.gaussian_filter(src, SIGMA)
assert den[mask].min() > 1e-6, 'reference undefined inside the mask'
lam_of = {n: (LAM_MOU if n == 'mouth' else LAM_EYE) for n, *_ in COMP}
out = lab.copy()
for k in range(3):
    ref = ndimage.gaussian_filter(lab[..., k]*src, SIGMA)/np.maximum(den, 1e-12)
    for n, m in comps.items():
        out[..., k] = np.where(m, ref + lam_of[n]*(stage1[..., k] - ref), out[..., k])
for n in comps:
    m = comps[n]
    din = ndimage.distance_transform_edt(m)
    _, idx = ndimage.distance_transform_edt(m, return_indices=True)
    w = np.clip(1.0 - din/RAMP, 0, 1); w = w*w*(3-2*w)
    for k in range(3):
        r = lab[..., k] - out[..., k]
        out[..., k] = np.where(m, out[..., k] + r[idx[0], idx[1]]*w, out[..., k])

fill = np.clip(lab2rgb(out), 0, 1)*255.
soft = np.asarray(Image.fromarray((mask*255).astype(np.uint8))
                  .filter(ImageFilter.GaussianBlur(2.0))).astype(float)/255.*mask
o = ba.astype(float).copy()
for k in range(3): o[..., k] = ba[..., k]*(1-soft) + fill[..., k]*soft
o[..., 3] = ba[..., 3]
Image.fromarray(np.clip(o, 0, 255).astype(np.uint8), 'RGBA').save(OUT)
print('written', OUT, 'lambda eye', LAM_EYE, 'mouth', LAM_MOU, 'sigma', SIGMA, 'ramp', RAMP)
