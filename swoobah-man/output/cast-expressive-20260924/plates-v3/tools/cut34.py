"""plateotty plates-v3 (2026-09-24): cut a 3/4-turned hood + eye layer + clip polygon out of a registered nano-banana-pro edit.
Method (thief-parts / plates-v2 recipe):
 1. key the edit off its flat grey (fg colour = nearest interior px >= 3 px in, alpha by projection onto F - B);
 2. register edit -> plate canvas: multi-scale template search of the lower body (plate rows >= Y_ANCHOR, which the edit was
    told to keep), then ECC affine on the same rows (grey composites);
 3. hood-34 = the edit's head ABOVE a collar band, the CURRENT grade-C hood BELOW it (smoothstep crossfade in premultiplied
    RGBA over rows [ya, yb]), so the neck/collar is the current hood's own pixels: same pivot, no jump at the swap;
    orange tone: an additive Lab offset (median over the band where both are opaque orange) on orange-weighted px only;
 4. eye/smile glow -> its own layer (visor-34): glow core = cyan px (hue 150-240, C > 14, L > 35) dilated R px; the face under
    it = harmonic fill of the surrounding dark face; the glow = least-alpha un-composite toward the core colour (exact);
 5. visor-clip-34 = the dark face opening of hood-34 (largest component, closed, dilated 1 px), simplified polygon.
usage: python cut34.py <tag> <view right|front> <mirror 0|1> <out_name> <ya> <yb> [flip_out 0|1]"""
import sys, json, numpy as np, cv2
from PIL import Image
from scipy import ndimage as ndi
from p3lib import *
from plib import rgb2lab, lab2rgb
from thief_lib import load_set
from thief_grade import weights

sys.path.insert(0, os.path.join(CE, 'thief-parts'))
import importlib.util
_spec = importlib.util.spec_from_file_location('ctp', os.path.join(CE, 'thief-parts', 'cut_thief_parts.py'))

Y_ANCHOR = 330
GLOW_R = {'right': 12, 'front': 16}


def harmonic(val, hole, known):
    from scipy import sparse
    from scipy.sparse.linalg import spsolve
    H, W = hole.shape; idx = -np.ones((H, W), np.int64); ys, xs = np.nonzero(hole); n = len(ys)
    if n == 0: return val.copy()
    idx[ys, xs] = np.arange(n); C = val.shape[2]; rows, cols, data = [], [], []; b = np.zeros((n, C)); diag = np.full(n, 1e-6)
    for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
        y2, x2 = ys + dy, xs + dx; ok = (y2 >= 0) & (y2 < H) & (x2 >= 0) & (x2 < W)
        y2c, x2c = np.clip(y2, 0, H - 1), np.clip(x2, 0, W - 1)
        inh = ok & hole[y2c, x2c]; isk = ok & ~hole[y2c, x2c] & known[y2c, x2c]
        diag += inh | isk; r = np.nonzero(inh)[0]; rows.append(r); cols.append(idx[y2c[r], x2c[r]]); data.append(-np.ones(len(r)))
        k = np.nonzero(isk)[0]; b[k] += val[y2c[k], x2c[k]]
    rows.append(np.arange(n)); cols.append(np.arange(n)); data.append(diag)
    A = sparse.csr_matrix((np.concatenate(data), (np.concatenate(rows), np.concatenate(cols))), shape=(n, n))
    out = val.copy(); out[ys, xs] = spsolve(A.tocsc(), b).reshape(n, C); return out


def key_grey(E):
    B = np.median(np.concatenate([E[:12].reshape(-1, 3), E[-12:].reshape(-1, 3), E[:, :12].reshape(-1, 3), E[:, -12:].reshape(-1, 3)]), 0)
    d = np.linalg.norm(E - B, axis=-1)
    fg = d > 40
    lab, n = ndi.label(fg); sizes = ndi.sum(fg, lab, range(1, n + 1)); fg = lab == (1 + int(np.argmax(sizes)))
    fg = ndi.binary_fill_holes(fg)
    inner = ndi.binary_erosion(fg, iterations=3)
    _, (iy, ix) = ndi.distance_transform_edt(~inner, return_indices=True)
    F = E[iy, ix]
    FB = F - B
    a = np.clip(((E - B) * FB).sum(-1) / np.maximum((FB ** 2).sum(-1), 1e-3), 0, 1)
    a[inner] = 1.0
    near = ndi.binary_dilation(fg, iterations=4)
    a[~near] = 0.0
    a[d < 6] = 0.0
    with np.errstate(invalid='ignore', divide='ignore'):
        rgb = np.where(a[..., None] > 0.02, B + (E - B) / np.maximum(a[..., None], 1e-3), F)
    rgb = np.where(a[..., None] < 0.5, F, np.clip(rgb, 0, 255))   # low-alpha rim takes the interior colour (no grey spill)
    return rgb, a, B


def register(Pg, Eg_grey, H, W):
    tmpl = cv2.cvtColor(Pg[Y_ANCHOR:505].astype(np.uint8), cv2.COLOR_RGB2GRAY)
    Egr = cv2.cvtColor(Eg_grey.astype(np.uint8), cv2.COLOR_RGB2GRAY)
    best = None
    for s in np.arange(1.60, 2.30, 0.005):
        t = cv2.resize(tmpl, None, fx=s, fy=s, interpolation=cv2.INTER_AREA)
        if t.shape[0] >= Egr.shape[0] or t.shape[1] >= Egr.shape[1]: continue
        r = cv2.matchTemplate(Egr, t, cv2.TM_CCOEFF_NORMED); _, mx, _, loc = cv2.minMaxLoc(r)
        if best is None or mx > best[0]: best = (mx, s, loc)
    mx, s, (u, v) = best
    M = np.array([[s, 0, u], [0, s, v - s * Y_ANCHOR]], np.float32)
    E = Eg_grey.astype(np.float32)
    yy = np.arange(H)[:, None] * np.ones((1, W))
    anchor = (yy >= Y_ANCHOR).astype(np.uint8)
    g0 = cv2.cvtColor(Pg.astype(np.uint8), cv2.COLOR_RGB2GRAY).astype(np.float32)
    def warp(M, img):
        return cv2.warpAffine(img, M, (W, H), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE)
    for blur in (4, 2, 1):
        g = cv2.GaussianBlur(g0, (0, 0), blur)
        Ew = cv2.GaussianBlur(cv2.cvtColor(warp(M, E).astype(np.uint8), cv2.COLOR_RGB2GRAY).astype(np.float32), (0, 0), blur)
        C = np.eye(2, 3, dtype=np.float32)
        try:
            _, C = cv2.findTransformECC(g, Ew, C, cv2.MOTION_AFFINE, (cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 300, 1e-6), anchor, 5)
        except cv2.error as e:
            print('ECC stop at blur', blur); break
        M = (np.vstack([M, [0, 0, 1]]) @ np.vstack([C, [0, 0, 1]]))[:2].astype(np.float32)
    return M, float(mx), float(s), warp


def register_mask(aP, aE_edit, H, W, y0, s_rng=(1.70, 2.20)):
    """similarity (scale + translation) that maximises the silhouette IoU on plate rows >= y0 (the collar + body)"""
    best = None
    tP = (aP >= 128).astype(np.float32); yy = np.arange(H)[:, None] * np.ones((1, W)); roi = yy >= y0
    ys, xs = np.nonzero(aE_edit >= 0.5)
    for s in np.arange(s_rng[0], s_rng[1], 0.01):
        # coarse translation from the bottom-centre of the silhouettes
        pr = np.nonzero(tP.any(1))[0][-1]; pc = np.nonzero(tP[roi].reshape(-1, W).any(0))[0]
        ex0 = xs.min(); ey1 = ys.max()
        for dx in np.arange(-12, 13, 2):
            for dy in np.arange(-8, 9, 2):
                tx = ex0 - s * pc.min() + dx; ty = ey1 - s * pr + dy
                M = np.array([[s, 0, tx], [0, s, ty]], np.float32)
                w = cv2.warpAffine(aE_edit.astype(np.float32), M, (W, H), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP) >= 0.5
                inter = (w & (tP > 0) & roi).sum(); uni = ((w | (tP > 0)) & roi).sum()
                iou = inter / max(uni, 1)
                if best is None or iou > best[0]: best = (iou, M)
    iou, M = best
    # fine: +-1 px, +-0.004 scale
    s0, tx0, ty0 = M[0, 0], M[0, 2], M[1, 2]
    for s in s0 + np.arange(-0.008, 0.0081, 0.002):
        for tx in tx0 + np.arange(-2, 2.01, 0.5):
            for ty in ty0 + np.arange(-2, 2.01, 0.5):
                Mm = np.array([[s, 0, tx], [0, s, ty]], np.float32)
                w = cv2.warpAffine(aE_edit.astype(np.float32), Mm, (W, H), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP) >= 0.5
                i2 = (w & (tP > 0) & roi).sum() / max(((w | (tP > 0)) & roi).sum(), 1)
                if i2 > iou: iou, M = i2, Mm
    return M, float(iou)


def smooth_step(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)


def main(tag, view, mirror, out_name, ya, yb, flip_out=False):
    V, parts = load_set(os.path.join(V2, 'thief', 'C-sunlit-form'), view)
    Wc, Hc = V['canvas']
    comp = load(os.path.join(V3, '_fal', f'comp_{view}.png'))
    Pg = on_grey(comp, 126.5)
    E = np.asarray(Image.open(os.path.join(V3, '_fal', f'{tag}_nbpro.png')).convert('RGB')).astype(np.float64)
    if mirror: E = E[:, ::-1].copy()
    rgb_e, a_e, B = key_grey(E)
    Eg = rgb_e * a_e[..., None] + B * (1 - a_e[..., None])
    M, ncc, s0, warp = register(Pg, Eg, Hc, Wc)
    if os.environ.get('REG', 'ecc') == 'mask':
        M, miou = register_mask(comp[..., 3], a_e, Hc, Wc, int(ya) - 30)
        print('mask registration IoU', round(miou, 4))
    # warp premultiplied layers into the plate canvas
    pm = np.concatenate([rgb_e * a_e[..., None], a_e[..., None]], -1).astype(np.float32)
    W4 = np.stack([cv2.warpAffine(pm[..., k], M, (Wc, Hc), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_CONSTANT, borderValue=0) for k in range(4)], -1)
    aE = np.clip(W4[..., 3], 0, 1)
    rgbE = np.where(aE[..., None] > 1e-4, W4[..., :3] / np.maximum(aE[..., None], 1e-4), 0)
    # registration residual on the anchor rows (both opaque)
    yy = np.arange(Hc)[:, None] * np.ones((1, Wc))
    both = (aE > 0.99) & (comp[..., 3] > 250) & (yy >= Y_ANCHOR)
    both = ndi.binary_erosion(both, iterations=3)
    resid = np.abs(rgbE - comp[..., :3]).mean(-1)[both]
    sil_iou = float(((aE >= .5) & (comp[..., 3] >= 128) & (yy >= Y_ANCHOR)).sum() / max(1, (((aE >= .5) | (comp[..., 3] >= 128)) & (yy >= Y_ANCHOR)).sum()))
    # current hood on the canvas
    hb = parts['hood']['bbox']; x, y, w, h = hb
    old = np.zeros((Hc, Wc, 4), np.float32); old[y:y + h, x:x + w] = parts['hood']['img'][:h, :w]
    aO = old[..., 3] / 255.0
    # head region of the edit: everything of the edit above yb (the body below is the rig's own)
    wgt = 1 - smooth_step(yy, ya, yb)            # 1 = edit, 0 = current hood
    # orange tone: additive Lab offset from the band where both are opaque orange
    labE = rgb2lab(rgbE); labO = rgb2lab(old[..., :3])
    w_orE = weights(labE)[0]; w_orO = weights(labO)[0]
    band = (yy >= ya - 10) & (yy <= yb) & (aE > 0.98) & (aO > 0.98) & (w_orE > 0.9) & (w_orO > 0.9)
    off_band = np.median(labO[band] - labE[band], 0) if band.sum() > 50 else np.zeros(3)
    # TONE=head (default): same material under the same key light -> match the median orange of the whole head (rows < ya)
    hO = (yy < ya) & (aO > 0.98) & (w_orO > 0.9); hE = (yy < ya) & (aE > 0.98) & (w_orE > 0.9)
    off_head = np.median(labO[hO], 0) - np.median(labE[hE], 0)
    off = off_band if os.environ.get('TONE', 'head') == 'band' else off_head
    # L* spread: the edit smooths grade C's folds; match the head's orange L* p10-p90 spread about the median (a, b: offset only)
    qO = np.percentile(labO[hO][:, 0], [10, 50, 90]); qE = np.percentile(labE[hE][:, 0], [10, 50, 90])
    k_L = float(np.clip((qO[2] - qO[0]) / max(qE[2] - qE[0], 1e-3), 0.8, 1.6)) if os.environ.get('TONE', 'head') == 'head' else 1.0
    labT = labE + off
    if k_L != 1.0: labT[..., 0] = qO[1] + (labE[..., 0] - qE[1]) * k_L
    labE2 = labE + w_orE[..., None] * (labT - labE)
    rgbE2 = np.clip(lab2rgb(labE2), 0, 255)
    # glow split on the edit head
    L, A_, Bb = labE[..., 0], labE[..., 1], labE[..., 2]
    C = np.hypot(A_, Bb); hue = np.degrees(np.arctan2(Bb, A_)) % 360
    head = (aE > 0.5) & (yy < yb)
    core = head & (hue > 150) & (hue < 240) & (C > 14) & (L > 35)
    lab_c, n = ndi.label(core); sizes = ndi.sum(core, lab_c, range(1, n + 1))
    core = np.isin(lab_c, 1 + np.nonzero(sizes >= 12)[0])
    face = head & (L < 45) & (w_orE < 0.3)
    face = ndi.binary_closing(face | core, iterations=3) & head
    lf, n = ndi.label(face); sizes = ndi.sum(face, lf, range(1, n + 1)); face = lf == (1 + int(np.argmax(sizes)))
    face = ndi.binary_fill_holes(face)
    G = ndi.binary_dilation(core, iterations=GLOW_R[view]) & face
    known = face & ~G
    Ffill = harmonic(rgbE2, G, known)
    T = np.percentile(rgbE2[core], 95, axis=0) if core.any() else np.array([80, 230, 240.])
    Vrgb, Va = ctp.uncomposite(rgbE2, Ffill, G, T)
    hood_rgb_head = np.where(G[..., None], Ffill, rgbE2)
    # assemble hood-34: crossfade premultiplied (edit head over current hood)
    pmH = hood_rgb_head * aE[..., None]; pmO = old[..., :3] * aO[..., None]
    FACEKEEP = int(os.environ.get('FACEKEEP', '0'))
    if FACEKEEP:
        # the turned face can dip into the collar band: keep the edit's face + its rim (dilated FACEKEEP px, feathered 4 px)
        oface = (aO > 0.5) & (labO[..., 0] < 45) & (w_orO < 0.3) & (yy < yb + 30)
        lo, n = ndi.label(oface); sz = ndi.sum(oface, lo, range(1, n + 1)); oface = lo == (1 + int(np.argmax(sz)))
        fk = ndi.gaussian_filter(ndi.binary_dilation(face | oface, iterations=FACEKEEP).astype(np.float32), 2.0)
        wgt = np.maximum(wgt, np.clip(fk * 1.25, 0, 1))
        aN = wgt * aE + (1 - wgt) * aO
        pmN = wgt[..., None] * pmH + (1 - wgt[..., None]) * pmO
    elif os.environ.get('COLLAR', 'band') == 'union':
        # the edit's own lapels over exactly the current hood's footprint below the head (no crossfade: the turned head drags
        # the lapel split, so two different lapel sets must never be mixed); above ya the edit's head silhouette
        aN = np.where(yy < ya, aE, np.where(yy < yb, np.maximum(aE * wgt, aO), aO))
        rgbU = np.where(aE[..., None] > 0.02, hood_rgb_head, old[..., :3])
        pmN = rgbU * aN[..., None]
    else:
        aN = wgt * aE + (1 - wgt) * aO
        pmN = wgt[..., None] * pmH + (1 - wgt[..., None]) * pmO
    rgbN = np.where(aN[..., None] > 1e-4, pmN / np.maximum(aN[..., None], 1e-4), 0)
    hood34 = np.concatenate([rgbN, aN[..., None] * 255], -1)
    vis34 = np.concatenate([Vrgb, Va[..., None] * 255], -1)
    # clip polygon: the dark face opening of hood-34 (+1 px)
    fo = ndi.binary_dilation(face, iterations=1)
    cs, _ = cv2.findContours(fo.astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    cnt = max(cs, key=cv2.contourArea)
    poly = cv2.approxPolyDP(cnt, 1.2, True)[:, 0, :].astype(float)
    if flip_out:
        rx = V['root_plate_px'][0]
        hood34 = hood34[:, ::-1].copy(); vis34 = vis34[:, ::-1].copy()
        # the canvas mirrors about the root column: x' = 2 rx - x (canvas width W: pixel centre x+0.5)
        shift = 2 * rx - Wc
        hood34 = np.roll(hood34, int(round(shift)), axis=1) if abs(shift) > 0.01 else hood34
        vis34 = np.roll(vis34, int(round(shift)), axis=1) if abs(shift) > 0.01 else vis34
        poly[:, 0] = 2 * rx - poly[:, 0]
        poly = poly[::-1]
    stats = {'tag': tag, 'view': view, 'mirror_in': bool(mirror), 'flip_out': bool(flip_out), 'template_ncc': ncc, 'scale0': s0,
             'M_plate_to_edit': M.tolist(), 'anchor_resid_mean': float(resid.mean()), 'anchor_resid_p90': float(np.percentile(resid, 90)),
             'lower_body_sil_iou': sil_iou, 'band': [ya, yb], 'orange_lab_offset': np.round(off, 3).tolist(), 'offset_band_alt': np.round(off_band, 3).tolist(), 'tone_mode': os.environ.get('TONE', 'head'), 'L_spread_gain': k_L, 'head_orange_L_p10_50_90_old': np.round(qO, 2).tolist(), 'head_orange_L_p10_50_90_edit_raw': np.round(qE, 2).tolist(), 'collar_mode': os.environ.get('COLLAR', 'band'), 'facekeep_px': int(os.environ.get('FACEKEEP', '0')), 'band_px': int(band.sum()),
             'glow_core_px': int(core.sum()), 'glow_region_px': int(G.sum()), 'face_px': int(face.sum()), 'T_core': np.round(T, 1).tolist(),
             'clip_vertices': len(poly)}
    return hood34, vis34, poly, stats, face, core


if __name__ == '__main__':
    ctp = importlib.util.module_from_spec(_spec)
    os.environ.setdefault('THIEF_E2', '_fal/E2b_left_reg.png')
    try:
        _spec.loader.exec_module(ctp)
    except SystemExit:
        pass
    tag, view, mirror, out_name, ya, yb = sys.argv[1], sys.argv[2], int(sys.argv[3]), sys.argv[4], float(sys.argv[5]), float(sys.argv[6])
    flip_out = len(sys.argv) > 7 and sys.argv[7] == '1'
    hood34, vis34, poly, st, face, core = main(tag, view, mirror, out_name, ya, yb, flip_out)
    d = os.path.join(TMP, 'cut34'); os.makedirs(d, exist_ok=True)
    save(hood34, os.path.join(d, f'{out_name}_hood_canvas.png')); save(vis34, os.path.join(d, f'{out_name}_visor_canvas.png'))
    np.save(os.path.join(d, f'{out_name}_poly.npy'), poly); np.save(os.path.join(d, f'{out_name}_face.npy'), face); np.save(os.path.join(d, f'{out_name}_core.npy'), core)
    json.dump(st, open(os.path.join(d, f'{out_name}_stats.json'), 'w'), indent=1)
    print(json.dumps(st))
