"""S01 round 2 (plateotty, 2026-11-07). Re-runnable, 0 USD. Reads the plate + zone2/plates/_s01_masks.npz (read-only).
Writes ONLY assets/env-world/zone2/{layers/S01.png, clean/S01-under.png} and this folder.
Layer  = stone body + its hot rim + its glow halo: alpha 1 up to distance R_SOLID from the body mask, smoothstep to 0 at FE_END.
Under  = Dirichlet (biharmonic/harmonic, chosen by held-out test) fill of the whole support d<=FE_END, boundary from the pure lava beyond it;
         under alpha == layer alpha (same 8-bit map).
Layer rgb in the feather is solved so that  layer over (under over plate) == plate  exactly:  F = plate - (1-a)/a * a_u*(fill-plate)  (a_u = a).
So at rest the plate is rebuilt to the level; when the stone moves, the halo goes with it and fades smoothly to nothing (no contour)."""

import sys, os, json, hashlib
import numpy as np
from scipy import ndimage as ndi
from PIL import Image
from skimage.color import rgb2lab
from skimage.restoration import inpaint_biharmonic
HERE = os.path.dirname(os.path.abspath(__file__))
Z2 = os.path.normpath(os.path.join(HERE, '..', 'plates'))
sys.path.insert(0, os.path.normpath(os.path.join(HERE, '..', '..', 'zone1', 'plates')))
from cut_zone1_lib import load_plate, lava_stencil, save_rgba, tight_bbox
A = 'C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man/assets/env-world/zone2'
R_SOLID = float(os.environ.get('R_SOLID', 3.5))
FE_END = float(os.environ.get('FE_END', 5.5))
METHOD = os.environ.get('FILL', 'harmonic')   # 'auto' = best held-out mean abs error (biharmonic); harmonic chosen: biharmonic domes +4 L here (boundary carries the stone's own halo skirt), see fill_variants.py

rgb = load_plate(); Hp, Wp = rgb.shape[:2]
npz = np.load(f'{Z2}/_s01_masks.npz'); body = npz['body']; lava_ok = npz['lava_ok']
ys, xs = np.nonzero(body); cx, cy = float(xs.mean()), float(ys.mean())
d = ndi.distance_transform_edt(~body)
solid = d <= R_SOLID
t = np.clip((FE_END - d) / (FE_END - R_SOLID), 0, 1); alpha = t * t * (3 - 2 * t)
alpha[solid] = 1.0
assert (alpha[~(lava_ok | body)] == 0).all(), 'layer support leaves the lava pool'
a8 = np.round(alpha * 255).astype(np.int32); alpha = a8 / 255.0
support = a8 > 0
assert ((a8 == 255) == solid).all()
fillmask = d <= FE_END   # the whole support gets the fill; boundary = pure lava beyond

def fill(img, hole_m, method):
    """img (H,W,3) float 0-1 crop; Dirichlet fill of hole_m from the pixels around it."""
    if method == 'biharmonic':
        return inpaint_biharmonic(img, hole_m, channel_axis=-1)
    # harmonic: iterative Laplace solve with Dirichlet BC
    out = img.copy(); out[hole_m] = img[~hole_m & ndi.binary_dilation(hole_m, iterations=3)].mean(0)
    for _ in range(4000):
        n = 0.25 * (np.roll(out, 1, 0) + np.roll(out, -1, 0) + np.roll(out, 1, 1) + np.roll(out, -1, 1))
        out[hole_m] = n[hole_m]
    return out

# ---- held-out test of the fill: same hole shape moved onto natural lava of the same pool, truth known
Lab = lambda x: rgb2lab(np.clip(x, 0, 1))[..., 0]
sy0, sx0 = int(ys.min() - 20), int(xs.min() - 20)
shape = fillmask[ys.min() - 8:ys.max() + 9, xs.min() - 8:xs.max() + 9]
sh, sw = shape.shape
cands = []
rng = np.random.default_rng(1)
lava_all = lava_stencil(rgb) & (rgb.max(-1) > 0.5)   # every pool, not only P05 (P05 alone holds only 4 clear windows)
lava_ok = lava_ok | lava_all
far = lava_all & ~ndi.binary_dilation(body, iterations=40)
ccs = [(y, x) for y in range(215, 900, 3) for x in range(900, 2100, 3) if far[y, x]]
pick = rng.permutation(len(ccs))
yy = np.array([c[0] for c in ccs]); xx = np.array([c[1] for c in ccs])
cv = {'biharmonic': [], 'harmonic': []}
for k in pick:
    if len(cv['harmonic']) >= int(os.environ.get('NCV', 60)): break
    y, x = yy[k], xx[k]
    y0, x0 = y - sh // 2, x - sw // 2
    win = rgb[y0 - 6:y0 + sh + 6, x0 - 6:x0 + sw + 6]
    if not lava_ok[y0 - 6:y0 + sh + 6, x0 - 6:x0 + sw + 6].all():
        continue
    m = np.zeros(win.shape[:2], bool); m[6:6 + sh, 6:6 + sw] = shape
    # ring just outside the hole carries the BC; the inner part is truth
    for meth in cv:
        f = fill(win, m, meth)
        e = np.abs(Lab(f) - Lab(win))[m]
        cv[meth].append((float(e.mean()), float(Lab(f)[m].mean() - Lab(win)[m].mean())))
cvs = {k: {'n': len(v), 'mean_abs_dL': round(float(np.mean([a for a, b in v])), 3), 'mean_signed_dL': round(float(np.mean([b for a, b in v])), 3),
           'p95_abs_dL': round(float(np.percentile([a for a, b in v], 95)), 3)} for k, v in cv.items()}
method = METHOD if METHOD != 'auto' else min(cvs, key=lambda k: cvs[k]['mean_abs_dL'])

# ---- under + layer
b = tight_bbox(support.astype(np.float32), 0); pad = 12
y0, y1, x0, x1 = b[1] - pad, b[3] + pad, b[0] - pad, b[2] + pad
sub = rgb[y0:y1, x0:x1].copy(); hm = fillmask[y0:y1, x0:x1]
filled = fill(sub, hm, method)
fill8 = np.round(np.clip(filled, 0, 1) * 255)                      # stored under rgb (8 bit)
P = np.round(rgb * 255)                                             # plate, 8 bit
full = np.zeros_like(P); full[y0:y1, x0:x1] = fill8; fill8_orig = full.copy()
sm = support[..., None]
a = alpha[..., None]
# under alpha: the largest au8 <= a8 for which the solved layer rgb stays inside 0..255 (so the rebuild is exact); au8 == a8 almost everywhere
# gamut: with under alpha == layer alpha the solved layer rgb is F = P + (1-a)(P-fill); where that leaves 0..255 nudge the fill channel into the allowed interval
# (<= GAMUT_NUDGE levels), only if more is needed the under alpha is lowered (loop below)
GAMUT_NUDGE = 8
with np.errstate(divide='ignore', invalid='ignore'):
    om = np.maximum(1 - a, 1e-6)
    lo = np.where(a < 1, np.ceil(P - (255.49 - P) / om), 0); hi = np.where(a < 1, np.floor(P + (P + 0.49) / om), 255)
nudged = np.clip(full, lo, hi); nudge_ok = (np.abs(nudged - full).max(-1) <= GAMUT_NUDGE) & support
full = np.where(nudge_ok[..., None], nudged, full)
nudged_px = int((nudge_ok & (np.abs(nudged - fill8_orig).max(-1) > 0)).sum())
au8 = np.zeros_like(a8); sl = (slice(y0, y1), slice(x0, x1))     # (crop: the loop is 256 passes)
Pc, fc, ac, a8c = P[sl], full[sl], a[sl], a8[sl]; todo = support[sl].copy(); au8c = np.zeros_like(a8c)
for k in range(255, -1, -1):
    ok = todo & (k <= a8c)
    if not ok.any(): continue
    au = k / 255.0
    Fk = (Pc - (1 - ac) * (Pc * (1 - au) + fc * au)) / np.maximum(ac, 1e-6)
    good = ok & (Fk.min(-1) >= -0.49) & (Fk.max(-1) <= 255.49)
    au8c[good] = k; todo &= ~good
au8[sl] = au8c
au = (au8 / 255.0)[..., None]
Up = P * (1 - au) + full * au
Fsolve = np.where(sm, (P - (1 - a) * Up) / np.maximum(a, 1e-6), P)  # layer rgb that rebuilds the plate
clip_n = int(((Fsolve < -0.5) | (Fsolve > 255.5)).any(-1).sum())
F8 = np.clip(np.round(Fsolve), 0, 255)
under_rgb = np.where(sm, full, P)
ub = tight_bbox(alpha, 0); lb = ub
under_alpha_loss_px = int(((au8 < a8) & support).sum())
# under: alpha = layer alpha (a8) ; layer: alpha a8 ; both straight RGBA, transparent rgb bleed-filled
def put(path, rgbf, alp8):
    x0_, y0_, x1_, y1_ = lb
    img = np.concatenate([rgbf[y0_:y1_, x0_:x1_], alp8[y0_:y1_, x0_:x1_, None]], -1).astype(np.uint8)
    Image.fromarray(img, 'RGBA').save(path)
# transparent px keep real plate colours (no key colour anywhere); rgb inside the support is the solved value even where alpha is 0
put(f'{A}/clean/S01-under.png', under_rgb, au8)
put(f'{A}/layers/S01.png', F8, a8)
md5 = lambda p: hashlib.md5(open(p, 'rb').read()).hexdigest()
rep = {'method': method, 'heldout_fill_test': cvs, 'R_SOLID': R_SOLID, 'FE_END': FE_END,
       'pivot': [round(cx, 1), round(cy, 1)], 'body_px': int(body.sum()), 'solid_px': int(solid.sum()), 'support_px': int(support.sum()), 'gamut_clipped_px': clip_n, 'under_alpha_below_layer_alpha_px': under_alpha_loss_px, 'fill_nudged_px': nudged_px,
       'layer': {'x': lb[0], 'y': lb[1], 'w': lb[2] - lb[0], 'h': lb[3] - lb[1], 'md5': md5(f'{A}/layers/S01.png')},
       'under': {'x': ub[0], 'y': ub[1], 'w': ub[2] - ub[0], 'h': ub[3] - ub[1], 'md5': md5(f'{A}/clean/S01-under.png')}}
json.dump(rep, open(f'{HERE}/cut_s01_r2_report.json', 'w'), indent=1); print(json.dumps(rep, indent=1))
