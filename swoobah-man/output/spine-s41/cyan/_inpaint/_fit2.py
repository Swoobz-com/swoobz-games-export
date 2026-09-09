import numpy as np, itertools, sys
from PIL import Image
from scipy import ndimage
from skimage.color import rgb2lab, lab2rgb, deltaE_ciede2000

ba = np.asarray(Image.open('parts/body.png').convert('RGBA'))
H, W = ba.shape[:2]
lab = rgb2lab(ba[..., :3].astype(np.float64) / 255.0)
L, A, B = lab[..., 0], lab[..., 1], lab[..., 2]
Cc = np.hypot(A, B)
op = ba[..., 3] > 250
edge_d = ndimage.distance_transform_edt(op)
interior = op & (edge_d > 30)
spec = L > 80
base = interior & ~spec
med = np.median(Cc[base]); mad = np.median(np.abs(Cc[base] - med))
clean = base & (np.abs(Cc - med) < 3.5 * max(mad, 1e-6))

# --- tight, measured masks: socket + its dark rim (+8 px), mouth + its shadow lobe (+8 px)
yy, xx = np.mgrid[0:H, 0:W].astype(np.float64)
COMP = [('eye-L', 302.5, 204.0, 126.0, 124.0),
        ('eye-R', 565.0, 204.0, 118.0, 124.0),
        ('mouth', 436.5, 377.0,  62.0,  66.0)]
comps = {n: ((((xx-cx)/rx)**2 + ((yy-cy)/ry)**2) <= 1.0) & interior for n, cx, cy, rx, ry in COMP}
mask = np.zeros((H, W), bool)
for m in comps.values(): mask |= m
print('mask v2 px', int(mask.sum()), ' vs v1 band 160568')

def design(x, y, deg):
    T = [np.ones_like(x)]
    for d in range(1, deg + 1):
        for i in range(d + 1): T.append(x**(d - i) * y**i)
    return np.stack(T, -1)

nx, ny = (xx - 432.0) / 432.0, (yy - 330.0) / 330.0
def field(ch, fitmask, cen, sigma, deg):
    w = np.exp(-(((xx-cen[0])**2 + (yy-cen[1])**2) / (2*sigma**2)))
    i = np.where(fitmask)
    Xd = design(nx[i], ny[i], deg); ww = np.sqrt(w[i])
    c, *_ = np.linalg.lstsq(Xd*ww[:, None], ch[i]*ww, rcond=None)
    return design(nx, ny, deg) @ c

fitm = clean & ~mask
# --- validation: fit residual on the CLEAN RING around each socket (never on the fill itself)
for deg, sigma in itertools.product((2, 3), (140.0, 200.0, 280.0)):
    rows = []
    for n, cx, cy, rx, ry in COMP:
        ring = ndimage.binary_dilation(comps[n], iterations=26) & ~comps[n] & fitm
        pred = np.stack([field(ch, fitm, (cx, cy), sigma, deg) for ch in (L, A, B)], -1)
        de = deltaE_ciede2000(lab[ring], pred[ring])
        rows.append(f'{n} dE00 mean {de.mean():5.2f} p95 {np.percentile(de,95):5.2f}')
    print(f'deg{deg} sigma{sigma:5.0f} | ' + ' | '.join(rows))
