"""v2 fill: low-order Lab polynomial shading field + harmonic residual, tight per-defect masks."""
import numpy as np, json
from PIL import Image
from scipy import ndimage
from skimage.color import rgb2lab, lab2rgb

body = Image.open('parts/body.png').convert('RGBA')
W, H = body.size
ba = np.asarray(body)
rgb = ba[..., :3].astype(np.float64) / 255.0
al = ba[..., 3]
lab = rgb2lab(rgb)
L, A, B = lab[..., 0], lab[..., 1], lab[..., 2]
C = np.hypot(A, B)

opaque = al > 250
edge_d = ndimage.distance_transform_edt(opaque)          # distance from the silhouette edge
interior = opaque & (edge_d > 30)                        # drops outline band + rim light
spec = L > 80
med, mad = np.median(C[interior & ~spec]), np.median(np.abs(C[interior & ~spec] - np.median(C[interior & ~spec])))
chroma_ok = np.abs(C - med) < 3.5 * max(mad, 1e-6)
clean_base = interior & ~spec & chroma_ok
print(f'clean base px {clean_base.sum()}  chroma median {med:.2f} mad {mad:.2f}')

yy, xx = np.mgrid[0:H, 0:W].astype(np.float64)
nx, ny = (xx - 432.0) / 432.0, (yy - 330.0) / 330.0

def design(x, y):
    return np.stack([np.ones_like(x), x, y, x*x, x*y, y*y,
                     x**3, x*x*y, x*y*y, y**3], -1)

def fit_eval(fitmask, target, wcen, sigma=260.0):
    """weighted cubic LS on `fitmask`, evaluated everywhere."""
    w = np.exp(-(((xx - wcen[0])**2 + (yy - wcen[1])**2) / (2 * sigma**2)))
    idx = np.where(fitmask)
    Xd = design(nx[idx], ny[idx])
    ww = np.sqrt(w[idx])
    coef, *_ = np.linalg.lstsq(Xd * ww[:, None], target[idx] * ww, rcond=None)
    return design(nx, ny) @ coef

# ---------- pass 1: provisional generous exclusion, to LOCATE the defect objectively
prov = np.zeros((H, W), bool)
prov |= (np.abs((xx-432)/320.)**3 + np.abs((yy-200)/190.)**3) <= 1.0
prov |= (((xx-436)/95.)**2 + ((yy-382)/100.)**2) <= 1.0
fit1 = clean_base & ~prov
pred = np.stack([fit_eval(fit1, ch, (432, 260)) for ch in (L, A, B)], -1)
dE1 = np.sqrt(((lab - pred)**2).sum(-1))
np.save('_inpaint/_dE1.npy', dE1)

# defect = where the observed body departs from its own smooth shading field
cand = (dE1 > 6.0) & interior & ~spec
cand = ndimage.binary_opening(cand, iterations=2)
lb, n = ndimage.label(cand)
sizes = ndimage.sum(cand, lb, range(1, n + 1))
keep = np.zeros((H, W), bool)
for i in np.argsort(sizes)[::-1][:6]:
    sl = ndimage.find_objects(lb)[i]
    if sizes[i] < 1500: continue
    cy = (sl[0].start + sl[0].stop) / 2; cx = (sl[1].start + sl[1].stop) / 2
    if not (60 < cy < 480 and 120 < cx < 750): continue
    keep |= (lb == i + 1)
    print(f'defect blob {int(sizes[i])} px  y {sl[0].start}-{sl[0].stop}  x {sl[1].start}-{sl[1].stop}')
keep = ndimage.binary_closing(keep, iterations=12)
keep = ndimage.binary_fill_holes(keep)
mask = ndimage.binary_dilation(keep, iterations=6) & interior      # never into rim/outline
Image.fromarray((mask * 255).astype(np.uint8)).save('_inpaint/mask-v2.png')
print('mask v2 px', int(mask.sum()), '  (v1 band was 160568)')

# ---------- pass 2: refit excluding the TIGHT mask, then fill = field + harmonic residual
def solve_res(field, m, iters=2500):
    u = field.copy(); u[m] = 0.0
    lv, c, mm = [], field.copy(), m.copy()
    for _ in range(4):
        c = c[::2, ::2].copy(); mm = mm[::2, ::2].copy(); lv.append((c, mm))
    prev = None
    for c, mm in reversed(lv):
        if prev is not None:
            up = np.repeat(np.repeat(prev, 2, 0), 2, 1)[:c.shape[0], :c.shape[1]]
            c = np.where(mm, up, c)
        for _ in range(300):
            s = np.zeros_like(c)
            s[1:-1, 1:-1] = (c[:-2, 1:-1] + c[2:, 1:-1] + c[1:-1, :-2] + c[1:-1, 2:]) / 4.0
            c = np.where(mm, s, c)
        prev = c
    up = np.repeat(np.repeat(prev, 2, 0), 2, 1)[:H, :W]
    u = np.where(m, up, field)
    for _ in range(iters):
        s = np.zeros_like(u)
        s[1:-1, 1:-1] = (u[:-2, 1:-1] + u[2:, 1:-1] + u[1:-1, :-2] + u[1:-1, 2:]) / 4.0
        u = np.where(m, s, u)
    return u

fit2 = clean_base & ~mask
out_lab = lab.copy()
for k, ch in enumerate((L, A, B)):
    field = fit_eval(fit2, ch, (432, 260))
    resid = ch - field
    resid[mask] = 0.0
    resid = solve_res(resid, mask)          # ~0 at the boundary -> only closes the seam
    out_lab[..., k] = np.where(mask, field + resid, ch)

out_rgb = np.clip(lab2rgb(out_lab), 0, 1)
np.save('_inpaint/_fill_v2.npy', out_rgb)
Image.fromarray((out_rgb * 255 + 0.5).astype(np.uint8)).save('_inpaint/fill-v2.png')
print('fill-v2 written')
