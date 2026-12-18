"""patch_gun_d14.py - stage 2: base patches under the two d14 carriages + seam gate + rest/recoil composites.

  python patch_gun_d14.py

Input: fill/edit_out_stack_r1.png (fal-ai/nano-banana-pro/edit, seed 2301; see PACK-LOG.md) - the two carriage
crops stacked (bl top, br bottom) with the carriage removed. Only the pixels inside each fill mask are used; they are
ECC-registered and colour-matched to d14 on a floor ring, then delivered as RGBA PATCHES with backdrop offsets.
"""
import json, os
import numpy as np, cv2
from PIL import Image
from cut_gun_d14 import IMG, H_, W_, OUT, bbox

EDIT_STACK = os.path.join(OUT, 'fill', 'edit_out_stack_r1.png')
EDIT_CROPS = {'bl': (51, 1085, 384, 288), 'br': (2318, 1086, 384, 288)}   # bl top half, br bottom half


def lab(rgb):
    # CIE L*a*b*, L 0-100
    return cv2.cvtColor(np.clip(rgb, 0, 255).astype(np.uint8), cv2.COLOR_RGB2LAB).astype(float) * [100 / 255, 1, 1] - [0, 128, 128]


def de2000(a, b):
    from skimage.color import deltaE_ciede2000
    return deltaE_ciede2000(a, b)


def composite(dst, rgba, off, shift=(0.0, 0.0)):
    """alpha-over of an RGBA layer at backdrop offset + sub-pixel shift (bilinear, straight alpha)."""
    rgba = rgba.astype(np.float32)
    M = np.float32([[1, 0, off[0] + shift[0]], [0, 1, off[1] + shift[1]]])
    col = cv2.warpAffine(rgba[..., :3] * (rgba[..., 3:] / 255.0), M, (dst.shape[1], dst.shape[0]), flags=cv2.INTER_LINEAR)
    al = cv2.warpAffine(rgba[..., 3] / 255.0, M, (dst.shape[1], dst.shape[0]), flags=cv2.INTER_LINEAR)[..., None]
    return col + dst * (1 - al)


def seam_stats(Limg, pts, bi, bo):
    dl, de = [], []
    for (x, y) in pts:
        ys, xs = slice(y - 4, y + 5), slice(x - 4, x + 5)
        mi, mo = bi[ys, xs], bo[ys, xs]
        if mi.sum() < 6 or mo.sum() < 6:
            continue
        li = Limg[ys, xs][mi].mean(0); lo = Limg[ys, xs][mo].mean(0)
        dl.append(abs(li[0] - lo[0])); de.append(float(de2000(li[None], lo[None])[0]))
    dl, de = np.array(dl), np.array(de)
    return dict(n=int(len(dl)), dL_mean=round(float(dl.mean()), 2), dL_p90=round(float(np.percentile(dl, 90)), 2),
                dE00_mean=round(float(de.mean()), 2), dE00_p90=round(float(np.percentile(de, 90)), 2))


def harmonic_gain(C, Em, D, occ, iters=4000):
    D = D.astype(bool); occ = occ.astype(bool)
    K = (cv2.dilate(D.astype(np.uint8), np.ones((5, 5), np.uint8)) > 0) & ~D & ~occ
    w = K.astype(np.float32)
    lr = np.log((C + 1) / (Em + 1))
    # smooth the boundary log-ratio along the ring only (normalised convolution) so painted AA noise is not pinned
    num = cv2.GaussianBlur(lr * w[..., None], (0, 0), 2.0); den = cv2.GaussianBlur(w, (0, 0), 2.0)[..., None]
    kv = np.where(den > 1e-3, num / np.maximum(den, 1e-3), 0)
    r = np.zeros_like(lr); r[K] = kv[K]
    valid = (D | K).astype(np.float32)
    for _ in range(iters):
        acc = np.zeros_like(r); cnt = np.zeros(r.shape[:2], np.float32)
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            acc += np.roll(r * valid[..., None], (dy, dx), (0, 1)); cnt += np.roll(valid, (dy, dx), (0, 1))
        upd = acc / np.maximum(cnt, 1)[..., None]
        r[D] = upd[D]
    return np.clip((Em + 1) * np.exp(r) - 1, 0, 255)


def band(m, w=3):
    m = m.astype(np.uint8)
    return (m > 0) & (cv2.distanceTransform(m, cv2.DIST_L2, 5) <= w)


def main():
    geo = json.load(open(os.path.join(OUT, 'geometry_d14.json')))
    stack = np.array(Image.open(EDIT_STACK).convert('RGB'))
    hh = stack.shape[0] // 2
    halves = {'bl': stack[:hh], 'br': stack[hh:]}
    base = IMG.astype(np.float32).copy()
    rep = {}
    for name in ['bl', 'br']:
        g = geo['guns'][name]
        z = np.load(os.path.join(OUT, 'fill', f'masks_{name}.npz'))
        cm, om_band, add, full, fillm, occ = z['m']
        om = z['om_true']          # the true occluder; the 2 px occlusion band is covered by the patch too
        x0, y0, cw, ch = EDIT_CROPS[name]
        C = IMG[y0:y0 + ch, x0:x0 + cw].astype(np.float32)
        E = cv2.resize(halves[name], (cw, ch), interpolation=cv2.INTER_AREA).astype(np.float32)
        fm = fillm[y0:y0 + ch, x0:x0 + cw]
        keep = (cv2.dilate(fm, np.ones((31, 31), np.uint8)) == 0).astype(np.uint8)
        warp = np.eye(2, 3, dtype=np.float32)
        gC = cv2.cvtColor(C, cv2.COLOR_RGB2GRAY); gE = cv2.cvtColor(E, cv2.COLOR_RGB2GRAY)
        _, warp = cv2.findTransformECC(gC, gE, warp, cv2.MOTION_AFFINE,
                                       (cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 200, 1e-6), keep, 5)
        Ew = cv2.warpAffine(E, warp, (cw, ch), flags=cv2.INTER_LINEAR + cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE)
        reg_err = float(np.abs(Ew - C)[keep > 0].mean())
        ring = ((cv2.dilate(fm, np.ones((25, 25), np.uint8)) > 0) & (cv2.dilate(fm, np.ones((5, 5), np.uint8)) == 0)
                & (om[y0:y0 + ch, x0:x0 + cw] == 0) & (cm[y0:y0 + ch, x0:x0 + cw] == 0))
        Em = Ew.copy(); gains = []
        for c in range(3):
            A = np.stack([Ew[..., c][ring], np.ones(ring.sum())], 1)
            k, *_ = np.linalg.lstsq(A, C[..., c][ring], rcond=None)
            Em[..., c] = Ew[..., c] * k[0] + k[1]; gains.append([round(float(k[0]), 3), round(float(k[1]), 1)])
        # the d14 floor around each carriage carries the carriage's own painted contact shadow; the edit removed it.
        # A harmonic (Laplace) gain field in log-RGB, pinned to the floor ring and free (Neumann) at the occluder,
        # carries that shading into the patch while keeping the edit's slab texture (gradient-preserving).
        Em = harmonic_gain(C, Em, fm, om[y0:y0 + ch, x0:x0 + cw])
        core = cv2.dilate(((cm | add | full) & (1 - om)).astype(np.uint8), np.ones((5, 5), np.uint8))[y0:y0 + ch, x0:x0 + cw]
        dist = cv2.distanceTransform((1 - core).astype(np.uint8), cv2.DIST_L2, 5)
        a = np.clip(1 - dist / 3.0, 0, 1) * fm
        a[om[y0:y0 + ch, x0:x0 + cw] > 0] = 0
        px0, py0, px1, py1 = bbox((a > 0).astype(np.uint8), 1)
        patch = np.dstack([np.clip(Em, 0, 255), a * 255])[py0:py1, px0:px1].round().astype(np.uint8)
        Image.fromarray(patch, 'RGBA').save(os.path.join(OUT, f'basepatch_{name}.png'))
        poff = [x0 + px0, y0 + py0]
        base = composite(base, patch, poff)
        # seam gate: 3 px inside (alpha 1) vs 3 px outside (alpha 0, floor, not occluder), 9x9 windows along the contour
        A = np.zeros((H_, W_), np.float32)
        A[poff[1]:poff[1] + patch.shape[0], poff[0]:poff[0] + patch.shape[1]] = patch[..., 3] / 255.0
        inside = (A >= 0.999).astype(np.uint8); outside = ((A <= 0.001) & (om == 0)).astype(np.uint8)
        cnts, _ = cv2.findContours(inside, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
        pts = np.concatenate([c.reshape(-1, 2) for c in cnts])[::3]
        Lb = lab(base); Lo = lab(IMG.astype(np.float32))
        s_patch = seam_stats(Lb, pts, band(inside), band(outside))
        far = cv2.dilate(inside, np.ones((21, 21), np.uint8))
        far_out = ((far == 0) & (om == 0) & (cm == 0)).astype(np.uint8)
        far_in = ((far > 0) & (cv2.dilate(inside, np.ones((9, 9), np.uint8)) == 0) & (om == 0)).astype(np.uint8)
        cf, _ = cv2.findContours(far, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
        pf = np.concatenate([c.reshape(-1, 2) for c in cf])[::3]
        s_ctrl = seam_stats(Lo, pf, band(far_in), band(far_out))
        lapl = np.abs(cv2.Laplacian(cv2.cvtColor(np.clip(base, 0, 255).astype(np.uint8), cv2.COLOR_RGB2GRAY), cv2.CV_32F))
        tex_in = float(lapl[inside > 0].mean())
        tex_ring = float(lapl[(cv2.dilate(inside, np.ones((31, 31), np.uint8)) > 0) & (inside == 0) & (om == 0) & (cm == 0)].mean())
        rep[name] = dict(basepatch_png=f'basepatch_{name}.png', basepatch_offset=poff, basepatch_size=[patch.shape[1], patch.shape[0]],
                         edit_registration=dict(affine=np.round(warp, 4).tolist(), mean_abs_err_on_kept_px=round(reg_err, 2)),
                         colour_match_gain_offset_rgb=gains, seam=s_patch, seam_control_original=s_ctrl,
                         texture_laplacian_patch_vs_ring=[round(tex_in, 2), round(tex_ring, 2)],
                         seam_gate=('PASS' if s_patch['dL_mean'] <= 6 and s_patch['dE00_mean'] <= 8 else 'FAIL'))
        g.update(rep[name])
    geo['patch_note'] = 'basepatch_* are PATCHES drawn over desktop-d14.png at basepatch_offset (backdrop px); the backdrop is not replaced.'
    json.dump(geo, open(os.path.join(OUT, 'geometry_d14.json'), 'w'), indent=1)
    Image.fromarray(np.clip(base, 0, 255).round().astype(np.uint8)).save(os.path.join(OUT, 'qa', 'base_patched_preview_QA_ONLY.png'))
    print(json.dumps(rep, indent=1))


if __name__ == '__main__':
    main()
