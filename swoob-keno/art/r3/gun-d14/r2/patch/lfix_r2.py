"""lfix_r2.py - artotty R2 residual (4): the floor revealed under the recoiling cart is +7.3 (bl) / +4.8 (br) L* lighter
than its local band. $0 fix: a smooth low-frequency tone (log-RGB gain) field on basepatch_r2_<g>.png, applied ONLY inside the carriage
footprint (opaque carriage above it at rest, so the rest composite does not change), ramped from 0 at the footprint edge
(2 px) to full over 3 px more; the field is anchored on the local band at peak recoil (see v3 note in main). A scalar log offset k <= 0 is solved by bisection: the least darkening that puts the worst revealed-floor reading at
+2 L* vs the local band (the deshadow_r2.py metric of record, at 34 and 38.9 px, with and without barrel px). Same filenames, sizes, offsets; alpha untouched.
Reads the untouched originals from r2/patch/pre-l-fix/ (so it is re-runnable), writes r2/patch/basepatch_r2_<g>.png
and r2/patch/lfix_numbers.json.   python r2/patch/lfix_r2.py
"""
import json, os, sys, hashlib
import numpy as np, cv2
from PIL import Image
from skimage.color import rgb2lab, deltaE_ciede2000

PATCH = os.path.dirname(os.path.abspath(__file__)); R2 = os.path.dirname(PATCH); PK = os.path.dirname(R2)
sys.path.insert(0, PK); os.chdir(PK)
from cut_gun_d14 import IMG, H_, W_
from patch_gun_d14 import composite, seam_stats, band, EDIT_CROPS

REACH = 22
RECOILS = (34.0, 38.9)   # deshadow_r2 metric of record (34 px) + geometry recoil_peak_px (38.9) as a robustness check
EDGE0, RAMP = 2.0, 3.0   # 2 px untouched at the footprint edge keeps the rest composite exact (1.0 changed 77 px)
TARGET = 2.0   # worst revealed-floor dL* vs local band after the fix (gate: <= +3, >= -3)


def lab(x):
    return rgb2lab(np.clip(x, 0, 255) / 255.0)


def harmonic(val, known, region, iters=3000):
    """fill val inside region (not known) harmonically from known pixels (Dirichlet), Neumann elsewhere (as deshadow_r2)."""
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


def measure(g, patch, ctx):
    G, sh, soff, poff, sl, car, R, om, carr, occl, barrel, bm = ctx
    IMGf = IMG.astype(np.float32)
    out = {}
    base_only = composite(IMGf, patch, poff)
    # seam (same as deshadow_r2)
    A = np.zeros((H_, W_), np.float32); A[poff[1]:poff[1] + patch.shape[0], poff[0]:poff[0] + patch.shape[1]] = patch[..., 3] / 255.0
    inside = (A >= 0.999).astype(np.uint8); outside = ((A <= 0.001) & (om == 0)).astype(np.uint8)
    cnts, _ = cv2.findContours(inside, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    pts = np.concatenate([c.reshape(-1, 2) for c in cnts])[::3]
    Lb = cv2.cvtColor(np.clip(base_only, 0, 255).astype(np.uint8), cv2.COLOR_RGB2LAB).astype(float) * [100 / 255, 1, 1] - [0, 128, 128]
    out['seam_outer'] = seam_stats(Lb, pts, band(inside), band(outside))
    fp = np.zeros((H_, W_), np.uint8); fp[sl] = car.astype(np.uint8)
    Rfull = np.zeros((H_, W_), np.uint8); Rfull[sl] = R.astype(np.uint8)

    def scene(shift):
        img = composite(IMGf, patch, poff)
        img = composite(img, sh, soff, shift)
        img = composite(img, carr, G['carriage_offset'], shift)
        img = composite(img, barrel, bm['barrel_offset'], shift)
        return composite(img, occl, G['occluder_offset'])
    out['rest'] = scene((0, 0))
    for rp in RECOILS:
        rdir = np.array(G['recoil_dir_image']) * rp
        rec = scene(tuple(rdir))
        M_ = np.float32([[1, 0, rdir[0]], [0, 1, rdir[1]]])
        car_sh = cv2.warpAffine(fp, M_, (W_, H_), flags=cv2.INTER_NEAREST) > 0
        Sfull = np.zeros((H_, W_), np.float32); Sfull[soff[1]:soff[1] + sh.shape[0], soff[0]:soff[0] + sh.shape[1]] = sh[..., 3] / 255.0
        S_sh = cv2.warpAffine(Sfull, M_, (W_, H_)) > 0.05
        left = (fp > 0) & ~car_sh & ~S_sh & (om == 0)
        lb = (cv2.dilate(left.astype(np.uint8), np.ones((25, 25), np.uint8)) > 0) & ~left & ~car_sh & ~S_sh & (om == 0) & ~(fp > 0)
        nb = (cv2.dilate(Rfull, np.ones((25, 25), np.uint8)) > 0) & (Rfull == 0) & (om == 0)
        nb &= cv2.cvtColor(np.clip(IMG, 0, 255).astype(np.uint8), cv2.COLOR_RGB2HSV)[..., 1] < 60
        Ll, Lband = lab(rec[left]), lab(rec[lb])
        Bf = np.zeros((H_, W_), np.float32); bo = bm['barrel_offset']; Bf[bo[1]:bo[1] + barrel.shape[0], bo[0]:bo[0] + barrel.shape[1]] = barrel[..., 3] / 255.0
        B_sh = cv2.warpAffine(Bf, M_, (W_, H_)) > 0.02
        dl_nb = float(lab(rec[left & ~B_sh])[:, 0].mean() - lab(rec[lb & ~B_sh])[:, 0].mean())
        out[f'recoil_{rp}'] = dict(
            revealed_px=int(left.sum()),
            dL_vs_local_band=round(float(Ll[:, 0].mean() - Lband[:, 0].mean()), 2),
            dE00_mean_colour_vs_local_band=round(float(deltaE_ciede2000(Ll.mean(0)[None], Lband.mean(0)[None])[0]), 2),
            dL_vs_local_band_barrel_px_excluded=round(dl_nb, 2), revealed_px_under_barrel=int((left & B_sh).sum()),
            dL_vs_far_neighbours=round(float(Ll[:, 0].mean() - lab(IMGf[nb])[:, 0].mean()), 2))
    return out


def main():
    geo = json.load(open('geometry_d14.json')); dn = json.load(open(os.path.join(PATCH, 'deshadow_numbers.json')))
    Lf = lambda f: np.array(Image.open(f).convert('RGBA')).astype(np.float32)
    rep = {}
    for g in ('bl', 'br'):
        G = geo['guns'][g]; D = dn[g]
        z = np.load(os.path.join('fill', f'masks_{g}.npz'))
        cm, om_band, add, full, fillm, occ = z['m']; om = z['om_true']
        x0, y0, cw, ch = EDIT_CROPS[g]; sl = (slice(y0, y0 + ch), slice(x0, x0 + cw))
        fm = fillm[sl].astype(np.uint8); o_ = om[sl] > 0; car = (full[sl] > 0) | (cm[sl] > 0)
        R = (cv2.dilate(fm, np.ones((2 * REACH + 1, 2 * REACH + 1), np.uint8)) > 0) & ~o_
        src = Lf(os.path.join(PATCH, 'pre-l-fix', f'basepatch_r2_{g}.png'))
        poff = D['basepatch_r2_offset']; assert [src.shape[1], src.shape[0]] == D['basepatch_r2_size']
        sh = Lf(os.path.join(PATCH, f'shadow_{g}.png')); soff = D['shadow_offset']
        ctx = (G, sh, soff, poff, sl, car, R, om, Lf(G['carriage_png']), Lf(G['occluder_png']),
               Lf(os.path.join(R2, 'barrel', f'barrel_{g}.png')), json.load(open(os.path.join('barrel', 'barrel_meta.json')))[g])
        # gain weight in patch-local coords: carriage footprint, 0 at its edge (+2 px), full after 6 px more
        fpf = np.zeros((H_, W_), np.uint8); fpf[sl] = car.astype(np.uint8)
        fpl = fpf[poff[1]:poff[1] + src.shape[0], poff[0]:poff[0] + src.shape[1]]
        dist = cv2.distanceTransform(np.pad(fpl, 1, constant_values=1), cv2.DIST_L2, 5)[1:-1, 1:-1]
        w = np.clip((dist - EDGE0) / RAMP, 0, 1) * (fpl > 0)

        # low-frequency tone field. v1 (uniform gain) and v2 (field anchored on the REST ring + a big uniform offset) both
        # passed the numbers but, viewed, left a darker footprint-shaped ghost: the floor the cart leaves sits between the
        # shaded parapet foot and the lit floor below it, so one level cannot match both sides. v3 (shipped): anchor the
        # field on what actually surrounds the revealed floor at PEAK recoil (the local band at 34 AND 38.9 px minus carriage,
        # shadow, barrel, occluder): harmonic fill of its low-passed log-RGB into the footprint, minus the low-passed
        # log-RGB of the patch there. The AO gradient carries in; a small scalar offset k then closes the gate.
        IMGf = IMG.astype(np.float32)
        P = (slice(poff[1], poff[1] + src.shape[0]), slice(poff[0], poff[0] + src.shape[1]))
        Fm = fpl > 0
        carr_, occl_, bar_, bm_ = ctx[8], ctx[9], ctx[10], ctx[11]
        Sf = np.zeros((H_, W_), np.float32); Sf[soff[1]:soff[1] + sh.shape[0], soff[0]:soff[0] + sh.shape[1]] = sh[..., 3] / 255.0
        Bf = np.zeros((H_, W_), np.float32); bo = bm_['barrel_offset']; Bf[bo[1]:bo[1] + bar_.shape[0], bo[0]:bo[0] + bar_.shape[1]] = bar_[..., 3] / 255.0
        ring = np.zeros(Fm.shape, bool); refv = np.zeros(src.shape[:2] + (3,), np.float32)
        for rp in RECOILS[::-1]:   # 38.9 first, then 34 px overwrites (metric of record wins where both see a band px)
            rd = np.array(G['recoil_dir_image']) * rp; M_ = np.float32([[1, 0, rd[0]], [0, 1, rd[1]]])
            rec = composite(IMGf, src, poff); rec = composite(rec, sh, soff, tuple(rd)); rec = composite(rec, carr_, G['carriage_offset'], tuple(rd))
            rec = composite(rec, bar_, bm_['barrel_offset'], tuple(rd)); rec = composite(rec, occl_, G['occluder_offset'])
            car_sh = cv2.warpAffine(fpf, M_, (W_, H_), flags=cv2.INTER_NEAREST) > 0
            S_sh = cv2.warpAffine(Sf, M_, (W_, H_)) > 0.05
            B_sh = cv2.warpAffine(Bf, M_, (W_, H_)) > 0.02
            left = (fpf > 0) & ~car_sh & ~S_sh & (om == 0)
            rg = ((cv2.dilate(left.astype(np.uint8), np.ones((25, 25), np.uint8)) > 0) & ~left & ~car_sh & ~S_sh & ~B_sh & (om == 0) & ~(fpf > 0))[P]
            refv[rg] = rec[P][rg]; ring |= rg

        def lowpass(img, m, sig):
            return np.stack([cv2.GaussianBlur(img[..., c] * m, (0, 0), sig) / np.maximum(cv2.GaussianBlur(m.astype(np.float32), (0, 0), sig), 1e-3) for c in range(3)], -1)
        lref = lowpass(np.log(refv + 1), ring, 4.0)
        lin = lowpass(np.log(src[..., :3] + 1), Fm, 10.0)
        tgt = np.stack([harmonic(np.where(ring, lref[..., c], 0), ring, Fm, 4000) for c in range(3)], -1)
        field = np.where(Fm[..., None], tgt - lin, 0)
        field = lowpass(field, Fm, 6.0) * Fm[..., None]

        def apply(k):
            p = src.copy(); p[..., :3] = np.clip((src[..., :3] + 1) * np.exp(w[..., None] * (field + k)) - 1, 0, 255)
            return p.round()
        before = measure(g, src, ctx)
        # Take the LEAST darkening that
        # puts the WORST of the four readings (34 / 38.9 px recoil, with and without barrel px) at TARGET (1 L* margin
        # under the +3 gate); k = 0 is the ring-continuous field alone.
        def worst(k):
            m = measure(g, apply(k), ctx)
            return max(m[f'recoil_{r}'][q] for r in RECOILS for q in ('dL_vs_local_band', 'dL_vs_local_band_barrel_px_excluded'))
        sweep = {round(kk, 2): round(worst(kk), 2) for kk in (0.0, -0.05, -0.1)}
        lo, hi = -0.4, 0.0
        for _ in range(16):
            k = 0.5 * (lo + hi)
            lo, hi = (k, hi) if worst(k) < TARGET else (lo, k)
        k = lo if worst(0.0) > TARGET else 0.0; new = apply(k)
        after = measure(g, new, ctx)
        rest_diff = np.abs(after['rest'] - before['rest']).max(-1)
        fn = os.path.join(PATCH, f'basepatch_r2_{g}.png')
        Image.fromarray(new.clip(0, 255).astype(np.uint8), 'RGBA').save(fn)
        chk = np.array(Image.open(fn).convert('RGBA'))
        assert chk.shape == src.shape and (chk[..., 3] == src[..., 3]).all()
        strip = lambda m: {kk: vv for kk, vv in m.items() if kk != 'rest'}
        rep[g] = dict(log_offset_k=round(k, 4), sweep_k_to_worst_dL=sweep, weight='carriage footprint, 0 at edge+2 px, 1 after +3 px more', model='rgb = (src+1)*exp(w*(field+k))-1; field = harmonic fill of the peak-recoil local band log-RGB (lp 4, no carriage/shadow/barrel/occluder) - footprint log-RGB (lp 10), smoothed 6', field_log_range=[round(float(field[Fm].min()), 3), round(float(field[Fm].max()), 3)], px_changed=int((np.abs(chk[..., :3].astype(int) - src[..., :3]).max(-1) > 0).sum()),
                      size=[int(src.shape[1]), int(src.shape[0])], offset=poff, alpha_identical=True,
                      rest_composite_max_abs_change_0_255=round(float(rest_diff.max()), 2), rest_px_changed_gt1=int((rest_diff > 1).sum()),
                      before=strip(before), after=strip(after),
                      seam_gate=('PASS' if after['seam_outer']['dL_mean'] <= 6 and after['seam_outer']['dE00_mean'] <= 8 else 'FAIL'),
                      lighter_floor_gate=('PASS' if all(abs(after[f'recoil_{r}'][q]) <= 3 for r in RECOILS for q in ('dL_vs_local_band', 'dL_vs_local_band_barrel_px_excluded')) else 'FAIL'),
                      md5_before=hashlib.md5(open(os.path.join(PATCH, 'pre-l-fix', f'basepatch_r2_{g}.png'), 'rb').read()).hexdigest(),
                      md5_after=hashlib.md5(open(fn, 'rb').read()).hexdigest())
    json.dump(rep, open(os.path.join(PATCH, 'lfix_numbers.json'), 'w'), indent=1)
    print(json.dumps(rep, indent=1))


if __name__ == '__main__':
    main()
