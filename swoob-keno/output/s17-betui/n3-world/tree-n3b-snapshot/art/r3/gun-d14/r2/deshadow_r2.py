"""deshadow_r2.py - RULING-GUNS §5 condition: the stale painted contact shadow. BOTH remedies, as one pair:
  (1) basepatch_r2_<g>.png : a static floor patch WITHOUT the carriage's painted shadow (from the registered
      nano-banana edit #3, colour-matched on a FAR ring beyond the shadow, harmonic gain pinned to the patch's outer
      boundary so the seam matches d14) - covers the carriage footprint plus the shadow's reach on the floor;
  (2) shadow_<g>.png : the painted shadow itself as a NORMAL-blend sprite (solved shadow colour, alpha = 1 - d14/clean)
      that is parented to the carriage and recoils with it. Under the carriage (not visible in d14) the alpha is
      filled harmonically from the visible part, so the contact shadow stays continuous when the cart rolls back.
At rest: d14 + basepatch_r2 + shadow + carriage + (barrel) + occluder ~= d14. At recoil the shadow travels with the cart
and the floor it leaves is clean.
  python r2/deshadow_r2.py -> r2/patch/basepatch_r2_{bl,br}.png, r2/patch/shadow_{bl,br}.png, r2/patch/deshadow_numbers.json,
                             r2/qa/deshadow_{bl,br}.png (d14 | r1 recoil | r2 recoil | r2 rest | shadow alpha)
"""
import json, os, sys
import numpy as np, cv2
from PIL import Image
from skimage.color import rgb2lab, deltaE_ciede2000

R2 = os.path.dirname(os.path.abspath(__file__)); PK = os.path.dirname(R2)
sys.path.insert(0, PK); os.chdir(PK)
from cut_gun_d14 import IMG, H_, W_
from patch_gun_d14 import composite, seam_stats, band, EDIT_CROPS, EDIT_STACK

OUT = os.path.join(R2, 'patch'); QA = os.path.join(R2, 'qa')
REACH = 22   # px beyond the fill mask the painted shadow is allowed to reach (measured: ratio < 0.97 dies out by ~18 px)
RECOIL_PX = 34.0  # ruling / MANIFEST §4.7: -18 % L = 34 backdrop px


def lab(x):
    return rgb2lab(np.clip(x, 0, 255) / 255.0)


def harmonic(val, known, region, iters=3000):
    """fill val inside region (not known) harmonically from known pixels (Dirichlet), Neumann elsewhere."""
    v = np.where(known, val, 0).astype(np.float32)
    valid = (known | region).astype(np.float32)
    free = region & ~known
    if free.any():
        v[free] = val[known].mean() if known.any() else 0
    for _ in range(iters):
        acc = np.zeros_like(v); cnt = np.zeros_like(v)
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            acc += np.roll(v * valid, (dy, dx), (0, 1)); cnt += np.roll(valid, (dy, dx), (0, 1))
        v[free] = (acc / np.maximum(cnt, 1))[free]
    return v


def main():
    os.makedirs(OUT, exist_ok=True)
    geo = json.load(open('geometry_d14.json'))
    stack = np.array(Image.open(EDIT_STACK).convert('RGB')); hh = stack.shape[0] // 2
    halves = {'bl': stack[:hh], 'br': stack[hh:]}
    rep = {}
    for g in ('bl', 'br'):
        G = geo['guns'][g]
        z = np.load(os.path.join('fill', f'masks_{g}.npz'))
        cm, om_band, add, full, fillm, occ = z['m']; om = z['om_true']
        x0, y0, cw, ch = EDIT_CROPS[g]
        sl = (slice(y0, y0 + ch), slice(x0, x0 + cw))
        C = IMG[sl].astype(np.float32)
        E = cv2.resize(halves[g], (cw, ch), interpolation=cv2.INTER_AREA).astype(np.float32)
        fm = fillm[sl].astype(np.uint8); o_ = om[sl] > 0; car = (full[sl] > 0) | (cm[sl] > 0)
        keep = (cv2.dilate(fm, np.ones((31, 31), np.uint8)) == 0).astype(np.uint8)
        warp = np.eye(2, 3, dtype=np.float32)
        _, warp = cv2.findTransformECC(cv2.cvtColor(C, cv2.COLOR_RGB2GRAY), cv2.cvtColor(E, cv2.COLOR_RGB2GRAY), warp, cv2.MOTION_AFFINE,
                                       (cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 200, 1e-6), keep, 5)
        Ew = cv2.warpAffine(E, warp, (cw, ch), flags=cv2.INTER_LINEAR + cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE)
        # colour match on a FAR ring (beyond the shadow's reach), floor and stone, not occluder-adjacent carriage
        far = (cv2.dilate(fm, np.ones((2 * REACH + 41, 2 * REACH + 41), np.uint8)) > 0) & (cv2.dilate(fm, np.ones((2 * REACH + 11, 2 * REACH + 11), np.uint8)) == 0)
        Em = Ew.copy()
        for c in range(3):
            A = np.stack([Ew[..., c][far], np.ones(far.sum())], 1)
            k, *_ = np.linalg.lstsq(A, C[..., c][far], rcond=None); Em[..., c] = Ew[..., c] * k[0] + k[1]
        # patch region R = fill mask + REACH, minus the true occluder; low-frequency log gain pinned at R's outer ring
        R = (cv2.dilate(fm, np.ones((2 * REACH + 1, 2 * REACH + 1), np.uint8)) > 0) & ~o_
        ring = (cv2.dilate(R.astype(np.uint8), np.ones((5, 5), np.uint8)) > 0) & ~R & ~o_
        lr = np.log((C + 1) / (Em + 1))
        lr_s = np.stack([cv2.GaussianBlur(lr[..., c] * ring, (0, 0), 2) / np.maximum(cv2.GaussianBlur(ring.astype(np.float32), (0, 0), 2), 1e-3) for c in range(3)], -1)
        gain = np.stack([harmonic(np.where(ring, lr_s[..., c], 0), ring, R) for c in range(3)], -1)
        U = np.clip((Em + 1) * np.exp(gain) - 1, 0, 255)   # clean (shadow-free) floor inside R
        # shadow: where d14 floor is VISIBLE in R (not carriage, not occluder): a = 1 - L(d14)/L(U), clipped
        Y = lambda x: x @ np.array([0.2126, 0.7152, 0.0722], np.float32)
        vis = R & ~car
        ratio = np.clip((Y(C) + 1) / (Y(U) + 1), 0, 1.2)
        a_vis = np.clip(1 - ratio, 0, 0.85)
        a_vis = cv2.GaussianBlur(a_vis, (0, 0), 1.0)
        a_vis[a_vis < 0.03] = 0
        # under the carriage: harmonic fill from the visible shadow boundary (continuous contact shadow)
        a_full = harmonic(np.where(vis, a_vis, 0), vis, R & car)
        a_full = np.where(R, a_full, 0).astype(np.float32)
        a_full = cv2.GaussianBlur(a_full, (0, 0), 1.2) * R
        # solve the shadow colour s: d14 ~= U (1-a) + s a  on visible px with a > 0.12
        m = vis & (a_full > 0.12)
        s_col = np.array([np.clip(np.sum(a_full[m] * (C[..., c][m] - U[..., c][m] * (1 - a_full[m]))) / np.sum(a_full[m] ** 2), 0, 255) for c in range(3)])
        # patch alpha: 1 in R, 3 px ramp at the outer edge, 0 on the occluder
        dist = cv2.distanceTransform(R.astype(np.uint8), cv2.DIST_L2, 5)
        pa = np.clip(dist / 3.0, 0, 1) * R
        ys, xs = np.nonzero(pa > 0); px0, py0, px1, py1 = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
        patch = np.dstack([U, pa * 255])[py0:py1, px0:px1].round().clip(0, 255).astype(np.uint8)
        Image.fromarray(patch, 'RGBA').save(os.path.join(OUT, f'basepatch_r2_{g}.png'))
        poff = [x0 + int(px0), y0 + int(py0)]
        ys, xs = np.nonzero(a_full > 0.01); sx0, sy0, sx1, sy1 = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
        sh = np.dstack([np.broadcast_to(s_col, a_full.shape + (3,)), a_full[..., None] * 255])[sy0:sy1, sx0:sx1].round().clip(0, 255).astype(np.uint8)
        Image.fromarray(sh, 'RGBA').save(os.path.join(OUT, f'shadow_{g}.png'))
        soff = [x0 + int(sx0), y0 + int(sy0)]
        # ---------------- composites (backdrop frame)
        Lf = lambda f: np.array(Image.open(f).convert('RGBA')).astype(np.float32)
        carr, occl, bp1 = Lf(G['carriage_png']), Lf(G['occluder_png']), Lf(G['basepatch_png'])
        barrel = Lf(os.path.join(R2, 'barrel', f'barrel_{g}.png'))
        bm = json.load(open('barrel/barrel_meta.json'))[g]
        rdir = np.array(G['recoil_dir_image']) * RECOIL_PX
        def scene(bp, bpoff, shadow, shift):
            img = composite(IMG.astype(np.float32), bp, bpoff)
            if shadow is not None:
                img = composite(img, shadow, soff, shift)
            img = composite(img, carr, G['carriage_offset'], shift)
            img = composite(img, barrel, bm['barrel_offset'], shift)
            return composite(img, occl, G['occluder_offset'])
        rest2 = scene(patch.astype(np.float32), poff, sh.astype(np.float32), (0, 0))
        rec1 = scene(bp1, G['basepatch_offset'], None, tuple(rdir))
        rec2 = scene(patch.astype(np.float32), poff, sh.astype(np.float32), tuple(rdir))
        rest1 = scene(bp1, G['basepatch_offset'], None, (0, 0))
        # rest fidelity: r2 rest vs r1 rest (which is d14-exact outside layer edges) over R outside the carriage
        Rb = np.zeros((H_, W_), bool); Rb[sl] = R & ~car
        de_rest = deltaE_ciede2000(lab(rest2[Rb]), lab(rest1[Rb]))
        # seam gate on the r2 patch outer boundary (3 px in vs 3 px out, 9x9 windows)
        A = np.zeros((H_, W_), np.float32); A[poff[1]:poff[1] + patch.shape[0], poff[0]:poff[0] + patch.shape[1]] = patch[..., 3] / 255.0
        base_only = composite(IMG.astype(np.float32), patch.astype(np.float32), poff)
        inside = (A >= 0.999).astype(np.uint8); outside = ((A <= 0.001) & (om == 0)).astype(np.uint8)
        cnts, _ = cv2.findContours(inside, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
        pts = np.concatenate([c.reshape(-1, 2) for c in cnts])[::3]
        Lb = cv2.cvtColor(np.clip(base_only, 0, 255).astype(np.uint8), cv2.COLOR_RGB2LAB).astype(float) * [100 / 255, 1, 1] - [0, 128, 128]
        seam = seam_stats(Lb, pts, band(inside), band(outside))
        # stale-shadow term (ruling: floor dL* <= 3 vs its neighbours): at peak recoil, the floor the cart LEFT
        # (inside the rest footprint, not covered by the recoiled cart/shadow>0.05, not occluder) vs the floor ring
        # just outside R; r1 and r2 measured the same way
        fp = np.zeros((H_, W_), np.uint8); fp[sl] = car.astype(np.uint8)
        M_ = np.float32([[1, 0, rdir[0]], [0, 1, rdir[1]]])
        car_sh = cv2.warpAffine(fp, M_, (W_, H_), flags=cv2.INTER_NEAREST) > 0
        Sfull = np.zeros((H_, W_), np.float32); Sfull[soff[1]:soff[1] + sh.shape[0], soff[0]:soff[0] + sh.shape[1]] = sh[..., 3] / 255.0
        S_sh = cv2.warpAffine(Sfull, M_, (W_, H_)) > 0.05
        left = (fp > 0) & ~car_sh & ~S_sh & (om == 0)
        Rfull = np.zeros((H_, W_), np.uint8); Rfull[sl] = R.astype(np.uint8)
        nb = (cv2.dilate(Rfull, np.ones((25, 25), np.uint8)) > 0) & (Rfull == 0) & (om == 0)
        nbh = cv2.cvtColor(np.clip(IMG, 0, 255).astype(np.uint8), cv2.COLOR_RGB2HSV)[..., 1] < 60  # floor/stone, not water/wood
        nb &= nbh
        L = lambda img, msk: float(lab(img[msk])[..., 0].mean())
        dl1 = L(rec1, left) - L(IMG.astype(np.float32), nb); dl2 = L(rec2, left) - L(IMG.astype(np.float32), nb)
        # local neighbour: 12-px band around the revealed area, excluding carriage/shadow at recoil
        lb = (cv2.dilate(left.astype(np.uint8), np.ones((25, 25), np.uint8)) > 0) & ~left & ~car_sh & ~S_sh & (om == 0) & ~(fp > 0)
        dl1_loc = L(rec1, left) - L(rec1, lb); dl2_loc = L(rec2, left) - L(rec2, lb)
        rep[g] = dict(basepatch_r2=f'r2/patch/basepatch_r2_{g}.png', basepatch_r2_offset=poff, basepatch_r2_size=[patch.shape[1], patch.shape[0]],
                      shadow=f'r2/patch/shadow_{g}.png', shadow_offset=soff, shadow_size=[sh.shape[1], sh.shape[0]],
                      shadow_colour_rgb=[int(v) for v in s_col], shadow_alpha_max=round(float(a_full.max()), 3),
                      shadow_parent='carriage bone (recoils with the cart); draw ABOVE basepatch_r2, BELOW carriage',
                      seam_outer=seam, seam_gate=('PASS' if seam['dL_mean'] <= 6 and seam['dE00_mean'] <= 8 else 'FAIL'),
                      rest_vs_r1_rest_dE00_mean_p95=[round(float(de_rest.mean()), 2), round(float(np.percentile(de_rest, 95)), 2)],
                      stale_floor_dL_vs_far_neighbours_r1_r2=[round(dl1, 2), round(dl2, 2)],
                      stale_floor_dL_vs_local_band_r1_r2=[round(dl1_loc, 2), round(dl2_loc, 2)],
                      stale_gate_r2=('PASS' if abs(dl2_loc) <= 3 else 'FAIL'), revealed_px=int(left.sum()))
        x0q, y0q = x0, y0
        crop = lambda img: img[y0q:y0q + ch, x0q:x0q + cw]
        av = np.zeros((ch, cw, 3), np.float32); av[:] = (a_full * 255)[..., None]
        Image.fromarray(np.hstack([crop(IMG.astype(np.float32)), crop(rec1), crop(rec2), crop(rest2), av]).clip(0, 255).astype(np.uint8)).save(os.path.join(QA, f'deshadow_{g}.png'))
    json.dump(rep, open(os.path.join(OUT, 'deshadow_numbers.json'), 'w'), indent=1)
    print(json.dumps(rep, indent=1))


if __name__ == '__main__':
    main()
