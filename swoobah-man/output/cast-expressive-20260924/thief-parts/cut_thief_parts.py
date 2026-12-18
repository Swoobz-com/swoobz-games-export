"""S47-A expressive cast - THIEF 2D cutout parts (plateotty, 2026-09-24).

Re-runnable: python cut_thief_parts.py   (reads assets/skins/thief/views/*_512.png + _fal/*; writes only here)

Per view (front, left, back; right = pixel-exact mirror of left) the plate is split into
body, cloak-L, cloak-R, hood, visor, stub-L, stub-R. Every plate pixel has exactly ONE owner at rest
(binary partition, thief_masks.py), so the rest composite is the plate by construction. Hidden pixels
(alpha 255, covered at rest by a part higher in the draw order) are added only where a part will swing:

  cloak top under the hood ....... reflection of the cloak's own rows about the hood seam (D_HOOD px)
  stub socket under the cloak .... reflection of the stub's own columns about its crease (STUB_EXT px)
  body under the front flaps ..... fal nano-banana-pro/edit E1 body, log-RGB gain pinned to the visible core
  cloak under the side stub ...... fal nano-banana-pro/edit E2, log-RGB gain pinned to the ring around it
  face under the visor ........... harmonic fill of the smooth face (no structure to invent under a 3 px shift)
  back: cloak-L under cloak-R .... the plate's own cloak-R pixels (BACK_OVERLAP px past the centre line)
  side: cloak-R (far half) ....... the finished near cloak x FAR_GAIN (hidden at rest)
  side/back body ................. the front body re-projected into the lower-cloak box (hidden at rest)

Silhouette rim: the plates were keyed off pure green (0,250,0); the outer 3 px carry green-yellow spill
(edge hue 51 deg vs interior 23-30 deg). Every part ships the rim with a*,b* taken from the nearest pixel
>= 5 px inside (L* capped at that pixel + 8); alpha untouched. Transparent px are bleed-filled.
"""
import json, os, sys
import numpy as np
import cv2
from PIL import Image
from scipy import ndimage, sparse
from scipy.sparse.linalg import spsolve
from skimage import color

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from thief_masks import build, ROOT  # noqa: E402

OUT = HERE.replace('\\', '/') + '/'
D_HOOD = 40          # px of cloak (and body) continued up under the hood
STUB_EXT = 32        # px of stub continued under the cloak edge (reaches the body edge, ~25 px in)
BACK_OVERLAP = 80    # back view: cloak-L continues this far under cloak-R
BACK_FEATHER = 24    # back view: cloak-R inner edge feathered over the identical pixels of cloak-L
VISOR_R = {'front': 16, 'left': 12}   # near-halo radius carried by the visor; the broad teal face light stays on the face (GATES.md)
FAR_GAIN = 0.85      # side view far cloak half, hidden at rest
SIDE_GRAFT_R = 16    # side stub: cloak repainted this far around the teardrop
SIDE_SHADOW_DROP = 14  # ...and this much further DOWN (its cast shadow)
E2_FILE = OUT + os.environ.get('THIEF_E2', '_fal/E2b_left_reg.png')   # E2b = the re-roll (shallower ghost), see COSTS.md


# ------------------------------------------------------------------ helpers
def lab_of(rgb):
    return color.rgb2lab(np.clip(rgb, 0, 255) / 255.0)


def rgb_of(lab):
    return np.clip(color.lab2rgb(lab) * 255.0, 0, 255)


def despill(P):
    A = P[..., 3]
    opaque = A >= 255
    d_in = ndimage.distance_transform_edt(opaque)
    band = ((A > 0) & ~opaque) | (opaque & (d_in <= 3))
    deep = opaque & (d_in >= 5)
    _, (iy, ix) = ndimage.distance_transform_edt(~deep, return_indices=True)
    lab = lab_of(P[..., :3])
    src = lab[iy, ix]
    out = lab.copy()
    out[..., 1:] = np.where(band[..., None], src[..., 1:], lab[..., 1:])
    out[..., 0] = np.where(band, np.minimum(lab[..., 0], src[..., 0] + 8.0), lab[..., 0])
    rgb = P[..., :3].copy()
    rgb[band] = rgb_of(out)[band]
    return rgb, band


def harmonic(val, hole, known):
    """Laplace fill of val over `hole`: Dirichlet from `known` 4-neighbours, Neumann elsewhere."""
    H, W = hole.shape
    idx = -np.ones((H, W), np.int64)
    ys, xs = np.nonzero(hole)
    n = len(ys)
    if n == 0:
        return val.copy()
    idx[ys, xs] = np.arange(n)
    C = val.shape[2]
    rows, cols, data = [], [], []
    b = np.zeros((n, C))
    diag = np.full(n, 1e-6)
    for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
        y2, x2 = ys + dy, xs + dx
        ok = (y2 >= 0) & (y2 < H) & (x2 >= 0) & (x2 < W)
        y2c, x2c = np.clip(y2, 0, H - 1), np.clip(x2, 0, W - 1)
        inhole = ok & hole[y2c, x2c]
        isknown = ok & ~hole[y2c, x2c] & known[y2c, x2c]
        diag += inhole | isknown
        r = np.nonzero(inhole)[0]
        rows.append(r); cols.append(idx[y2c[r], x2c[r]]); data.append(-np.ones(len(r)))
        k = np.nonzero(isknown)[0]
        b[k] += val[y2c[k], x2c[k]]
    rows.append(np.arange(n)); cols.append(np.arange(n)); data.append(diag)
    Am = sparse.csr_matrix((np.concatenate(data), (np.concatenate(rows), np.concatenate(cols))), shape=(n, n))
    sol = spsolve(Am.tocsc(), b)
    out = val.copy()
    out[ys, xs] = sol.reshape(n, C)
    return out


def gain_graft(src, target, region, anchor):
    """src carries the texture; a smooth log-RGB gain, pinned to target on `anchor`, fixes its tone."""
    g = np.zeros_like(src)
    g[anchor] = np.log1p(target[anchor]) - np.log1p(src[anchor])
    g = harmonic(g, region & ~anchor, anchor)
    return np.clip(np.expm1(np.log1p(src) + g), 0, 255)


def lab_graft(src, target, region, anchor):
    """src carries the texture; an ADDITIVE Lab offset, pinned to target on `anchor` and harmonic elsewhere,
    moves its tone. Additive (not a multiplicative RGB gain) so the edit's neutral speculars stay neutral."""
    ls, lt = lab_of(src), lab_of(target)
    off = np.zeros_like(ls)
    off[anchor] = lt[anchor] - ls[anchor]
    off = harmonic(off, region & ~anchor, anchor)
    return rgb_of(ls + off)


def reflect_rows(rgb, owner, region, seam):
    """fill `region` (above the seam) with the owner's own pixel mirrored about the seam, per column"""
    H, W = owner.shape
    out = rgb.copy()
    ys, xs = np.nonzero(region)
    ysrc = np.clip(np.round(2 * seam[xs] - ys).astype(int), 0, H - 1)
    good = owner[ysrc, xs]
    out[ys[good], xs[good]] = rgb[ysrc[good], xs[good]]
    bad = ~good
    if bad.any():
        _, (iy, ix) = ndimage.distance_transform_edt(~owner, return_indices=True)
        out[ys[bad], xs[bad]] = rgb[iy[ys[bad], xs[bad]], ix[ys[bad], xs[bad]]]
    return out


def reflect_cols(rgb, owner, region, rows, xline):
    H, W = owner.shape
    out = rgb.copy()
    ys, xs = np.nonzero(region)
    line = np.interp(ys, rows, xline)
    xsrc = np.clip(np.round(2 * line - xs).astype(int), 0, W - 1)
    good = owner[ys, xsrc]
    out[ys[good], xs[good]] = rgb[ys[good], xsrc[good]]
    bad = ~good
    if bad.any():
        _, (iy, ix) = ndimage.distance_transform_edt(~owner, return_indices=True)
        out[ys[bad], xs[bad]] = rgb[iy[ys[bad], xs[bad]], ix[ys[bad], xs[bad]]]
    return out


def uncomposite(Pd, F, region, T):
    """solve Pd = a*V + (1-a)*F with the least alpha given a target colour T (exact where solvable)"""
    d = Pd - F
    with np.errstate(divide='ignore', invalid='ignore'):
        up = np.where(d > 0, d / np.maximum(T - F, 1e-3), 0)
        dn = np.where(d < 0, -d / np.maximum(F, 1e-3), 0)
    a = np.clip(np.maximum(up, dn).max(-1), 0, 1)
    a = np.where(region, a, 0)
    with np.errstate(divide='ignore', invalid='ignore'):
        V = np.where(a[..., None] > 1e-4, F + d / a[..., None], T)
    return np.clip(V, 0, 255), a


def bleed(rgb, alpha):
    has = alpha > 0
    if has.all() or not has.any():
        return rgb
    _, (iy, ix) = ndimage.distance_transform_edt(~has, return_indices=True)
    return rgb[iy, ix]


def layer(rgb, alpha):
    return {'rgb': np.clip(rgb, 0, 255), 'a': np.clip(alpha, 0, 255), 'fill': np.zeros(alpha.shape, bool)}


# ------------------------------------------------------------------ per view
def cut_view(view, front_body=None):
    P, lab, M = build(view)
    A = P[..., 3]
    H, W = A.shape
    S = A > 0
    O1 = ndimage.binary_erosion(A >= 255, iterations=1)
    Pd, band = despill(P)
    yy, xx = np.mgrid[:H, :W]
    seam = M['seam']
    L = {}
    notes = {}

    # ---- hood + visor
    hood_rgb = Pd.copy()
    vis = None
    if M['feat'].any():
        R = VISOR_R[view]
        Vr = ndimage.binary_dilation(M['feat'], iterations=R) & M['face'] & (A >= 255)
        F = harmonic(Pd, Vr, M['face'] & ~Vr)
        hood_rgb[Vr] = F[Vr]
        T = np.percentile(Pd[M['feat']], 99.5, axis=0)
        V, av = uncomposite(Pd, F, Vr, T)
        vis = layer(bleed(V, av), av * 255.0)
        notes['visor_T_rgb'] = [round(float(t), 1) for t in T]
        notes['visor_region_px'] = int(Vr.sum()); notes['visor_R_px'] = R
        ring = ndimage.binary_dilation(M['feat'], iterations=R + 3) & ~ndimage.binary_dilation(M['feat'], iterations=R) & M['face']
        ring_far = ndimage.binary_dilation(M['feat'], iterations=R + 12) & ~ndimage.binary_dilation(M['feat'], iterations=R + 9) & M['face']
        la = lab_of(Pd)
        notes['visor_ring_a*_at_R'] = round(float(la[..., 1][ring].mean()), 2)
        notes['visor_ring_a*_at_R+10'] = round(float(la[..., 1][ring_far].mean()), 2) if ring_far.any() else None
        hood = layer(hood_rgb, np.where(M['hood'], A, 0))
        hood['fill'] = Vr.copy()
        L['visor'] = vis
    else:
        hood = layer(hood_rgb, np.where(M['hood'], A, 0))
    L['hood'] = hood

    # ---- cloak halves (+ reflection under the hood)
    under_hood = M['hood'] & O1 & (yy >= seam[None, :] - D_HOOD)
    if view == 'left':
        halves = {'cloak-L': np.ones((H, W), bool)}
    else:
        sx = M['split_x']
        leftside = xx < sx[yy]
        # back view: screen-left half is cloak-R
        halves = {'cloak-L': leftside, 'cloak-R': ~leftside} if view == 'front' else {'cloak-R': leftside, 'cloak-L': ~leftside}
    for name, side in halves.items():
        own = M[name]
        rgb = Pd.copy()
        ext = under_hood & side
        rgb = reflect_rows(rgb, own, ext, seam)
        alpha = np.where(own, A, 0).astype(float)
        alpha[ext] = 255
        lay = layer(rgb, alpha); lay['fill'] = ext.copy()
        L[name] = lay

    # front: cloak-L tucks 3 px under cloak-R where they abut (no hairline under filtering)
    if view == 'front':
        tuck = ndimage.binary_dilation(M['cloak-L'], iterations=3) & M['cloak-R'] & O1
        _, (iy, ix) = ndimage.distance_transform_edt(~M['cloak-L'], return_indices=True)
        L['cloak-L']['rgb'][tuck] = Pd[iy[tuck], ix[tuck]]
        L['cloak-L']['a'][tuck] = 255
        L['cloak-L']['fill'] |= tuck
    # back: cloak-L (screen-right, lower) continues under cloak-R with the plate's own cloak-R pixels
    if view == 'back':
        ov = M['cloak-R'] & O1 & (xx >= 212 - BACK_OVERLAP)
        L['cloak-L']['rgb'][ov] = Pd[ov]
        L['cloak-L']['a'][ov] = 255
        L['cloak-L']['fill'] |= ov
        # and its under-hood band continues over the same span
        ovh = under_hood & (xx >= 212 - BACK_OVERLAP) & (xx < 212)
        L['cloak-L']['rgb'] = np.where(ovh[..., None], L['cloak-R']['rgb'], L['cloak-L']['rgb'])
        L['cloak-L']['a'][ovh] = 255
        L['cloak-L']['fill'] |= ovh
        # cloak-R's inner edge is a cut through continuous cloth: feather it over BACK_FEATHER px where cloak-L carries the
        # identical plate pixels underneath (a*X + (1-a)*X = X, so the rest pose stays exact)
        under = L['cloak-L']['a'] >= 255
        ramp = np.clip((212.0 - xx) / BACK_FEATHER, 0, 1)
        fz = M['cloak-R'] & under & (xx >= 212 - BACK_FEATHER)
        L['cloak-R']['a'] = np.where(fz, L['cloak-R']['a'] * np.maximum(ramp, 0.02), L['cloak-R']['a'])
        notes['back_split_feather_px'] = BACK_FEATHER

    # ---- stubs
    for name in ('stub-L', 'stub-R'):
        own = M[name]
        if not own.any():
            continue
        rgb = Pd.copy()
        alpha = np.where(own, A, 0).astype(float)
        fill = np.zeros((H, W), bool)
        if view in ('front', 'back'):
            rows, xline, outer = M['stub_lines'][name]
            line_full = np.full(H, np.nan); line_full[rows] = xline
            inrows = np.zeros((H, W), bool); inrows[rows[0]:rows[-1] + 1] = True
            lf = np.round(np.nan_to_num(line_full, nan=-1e9 if outer == 'left' else 1e9))   # same rounding as stub_mask
            if outer == 'left':
                ext = inrows & (xx >= lf[:, None]) & (xx < lf[:, None] + STUB_EXT)
            else:
                ext = inrows & (xx <= lf[:, None]) & (xx > lf[:, None] - STUB_EXT)
            ext &= O1 & ~own & ~M['hood']
            rgb = reflect_cols(rgb, own, ext, rows, xline)
            # socket above the joint: the stub's own nearest px, tucked under the hood/cloak (closes the pivot pocket)
            top = ndimage.binary_dilation(own, iterations=10) & O1 & ~own & ~ext & (yy < rows[0] + 12)
            if outer == 'left':
                top &= xx < lf[rows[0]] + STUB_EXT
            else:
                top &= xx > lf[rows[0]] - STUB_EXT
            ext |= top
            # px whose mirror source is not stub (and the joint cap) get a smooth harmonic fill, not a nearest-pixel smear
            ys_, xs_ = np.nonzero(ext)
            src_x = np.clip(np.round(2 * np.interp(ys_, rows, xline) - xs_).astype(int), 0, W - 1)
            good = np.zeros_like(ext); good[ys_, xs_] = own[ys_, src_x] & (ys_ >= rows[0])
            smooth_px = ext & ~good
            rgb = harmonic(rgb, smooth_px, own | good)
            alpha[ext] = 255
            fill = ext
            L[name] = layer(rgb, alpha); L[name]['fill'] = fill
        else:
            L[name] = layer(rgb, alpha)

    # ---- side view: cloak under the near stub (E2) + stub shadow travels with the stub
    if view == 'left':
        E2 = np.asarray(Image.open(E2_FILE).convert('RGB')).astype(np.float64)
        stub = M['stub-L']
        # the nub's cast shadow falls DOWN to ~25 px below it (L* recovers to the clean 49-50 at y ~445): reach past it
        drop = np.zeros_like(stub); drop[SIDE_SHADOW_DROP:] = stub[:-SIDE_SHADOW_DROP]
        reach = stub | drop
        Rs = ndimage.binary_dilation(reach, iterations=SIDE_GRAFT_R) & (M['cloak-L'] | stub) & O1
        anchor = ndimage.binary_dilation(reach, iterations=SIDE_GRAFT_R + 4) & ~Rs & M['cloak-L'] & O1
        C = gain_graft(E2, Pd, Rs | anchor, anchor)
        cl = L['cloak-L']
        cl['rgb'][Rs] = C[Rs]
        cl['a'][Rs] = 255
        cl['fill'] |= stub & Rs
        shadow = Rs & ~stub
        Tdark = np.zeros(3)
        V, a_s = uncomposite(Pd, C, shadow, np.full(3, 255.0))
        st = L['stub-L']
        st['rgb'] = np.where(shadow[..., None], V, st['rgb'])
        st['a'] = np.where(shadow, a_s * 255.0, st['a'])
        notes['side_stub_shadow_alpha_max'] = round(float(a_s.max()), 3)
        notes['side_graft_px'] = int(Rs.sum())
        Lc = lab_of(C)[..., :1]
        Lsm = harmonic(Lc.copy(), Rs, anchor)
        dev = (Lc - Lsm)[..., 0][Rs]
        notes['side_graft_ghost_dL_min_max_p5'] = [round(float(dev.min()), 2), round(float(dev.max()), 2), round(float(np.percentile(dev, 5)), 2)]
        notes['side_graft_source'] = os.path.basename(E2_FILE)
        # the cloak px of the ring that now live on the stub as shadow are "fill" on the cloak
        cl['fill'] |= shadow
        # far half: the finished near cloak, darker, hidden under it at rest
        far_a = np.where((cl['a'] >= 255) & O1, 255.0, 0.0)     # opaque interior only: never stacks on the near rim
        far = layer(cl['rgb'] * FAR_GAIN, far_a)
        far['fill'] = far_a > 0
        L['cloak-R'] = far

    # ---- body
    body_rgb = Pd.copy()
    if view == 'front':
        E1 = np.asarray(Image.open(OUT + '_fal/E1_front_reg.png').convert('RGB')).astype(np.float64)
        labE = lab_of(E1)
        nongrey = np.abs(E1 - 128).max(-1) > 14
        warm = (labE[..., 0] > 55) & (np.hypot(labE[..., 1], labE[..., 2]) < 40) & (yy > 470)
        chroma = np.hypot(labE[..., 1], labE[..., 2])
        eb = (((labE[..., 0] < 40) & (chroma < 18)) | warm) & nongrey & (yy > 290)   # the black body, not the orange rims
        lbl, _ = ndimage.label(eb)
        eb = lbl == lbl[420, 205]
        eb = ndimage.binary_fill_holes(ndimage.binary_closing(eb, iterations=2))
        eb = ndimage.binary_erosion(eb, iterations=2)          # drop the grey-mixed AA rim of the edit
        vis_core = M['body_vis']
        anchor = ndimage.binary_erosion(vis_core, iterations=2) & eb & (lab_of(Pd)[..., 0] < 15)   # true core, not the lapel shadow
        # envelope: the edit's body + the visible core + a neck column up under the hood
        ys_e, xs_e = np.nonzero(eb)
        top = ys_e.min()
        xs_top = xs_e[ys_e < top + 25]
        neck = (xx >= xs_top.min()) & (xx <= xs_top.max()) & (yy >= seam[None, :] - D_HOOD) & (yy < top + 25)
        env = (eb | vis_core | neck)
        env = ndimage.binary_closing(np.pad(env, 8), structure=np.ones((9, 9)))[8:-8, 8:-8]
        env = ndimage.binary_opening(env, structure=np.ones((5, 5)))
        env = ndimage.binary_fill_holes(env)
        # every body column reaches the floor (the plate's last opaque row in that column)
        lastrow = np.where(O1.any(0), H - 1 - np.argmax(O1[::-1], 0), 0)
        cols = env.any(0)
        firstrow = np.where(cols, np.argmax(env, 0), H)
        env |= cols[None, :] & (yy >= firstrow[None, :]) & (yy <= lastrow[None, :])
        env &= (O1 | vis_core)
        tex = lab_graft(E1, Pd, eb, anchor)
        known = eb & env
        base = np.where(known[..., None], tex, 0)
        base[vis_core] = Pd[vis_core]
        body_rgb = harmonic(base, env & ~known & ~vis_core, known | vis_core)
        body_rgb[vis_core] = Pd[vis_core]
        alpha = np.where(env, 255.0, 0.0)
        alpha[vis_core] = A[vis_core]
        body = layer(body_rgb, alpha)
        body['fill'] = env & ~vis_core
        notes['body_edit_px'] = int(known.sum()); notes['body_harmonic_px'] = int((env & ~known & ~vis_core).sum())
        notes['body_anchor_px'] = int(anchor.sum())
        L['body'] = body
    else:
        fb = front_body
        fa = fb['a'] > 0
        ys_f, xs_f = np.nonzero(fa)
        fy0, fy1, fx0, fx1 = ys_f.min(), ys_f.max(), xs_f.min(), xs_f.max()
        lower = (M['cloak-L'] | M['cloak-R'] | M['stub-L'] | M['stub-R']) & (yy > np.nanmean(seam) + 30)
        ys_l, xs_l = np.nonzero(lower)
        # width ratio at mid-height of the lower cloak, front vs this view
        P0, _, M0 = build('front')
        low0 = (M0['cloak-L'] | M0['cloak-R'] | M0['body_vis']) & (np.arange(P0.shape[0])[:, None] > np.nanmean(M0['seam']) + 30)
        def width_at(m):
            ys, xs = np.nonzero(m)
            ymid = int((ys.min() + ys.max()) / 2)
            r = np.nonzero(m[ymid])[0]
            return r.max() - r.min(), (r.max() + r.min()) / 2
        w0, _ = width_at(low0)
        w1, c1 = width_at(lower)
        k = w1 / w0
        ty0 = int(np.nanmin(seam[xs_l.min():xs_l.max()]) - D_HOOD)
        ty1 = int(ys_l.max()) - 3
        tw = int(round((fx1 - fx0 + 1) * k))
        tx0 = int(round(c1 - tw / 2))
        crop_rgb = fb['rgb'][fy0:fy1 + 1, fx0:fx1 + 1]
        crop_a = fb['a'][fy0:fy1 + 1, fx0:fx1 + 1]
        th = ty1 - ty0 + 1
        rs_rgb = cv2.resize(crop_rgb.astype(np.float32), (tw, th), interpolation=cv2.INTER_AREA)
        rs_a = cv2.resize(crop_a.astype(np.float32), (tw, th), interpolation=cv2.INTER_AREA)
        brgb = np.zeros((H, W, 3)); ba = np.zeros((H, W))
        x0c, x1c = max(tx0, 0), min(tx0 + tw, W)
        brgb[ty0:ty1 + 1, x0c:x1c] = rs_rgb[:, x0c - tx0:x1c - tx0]
        ba[ty0:ty1 + 1, x0c:x1c] = rs_a[:, x0c - tx0:x1c - tx0]
        ba = np.where((ba > 127) & O1, 255.0, 0.0)
        # the front's cream base glow belongs to the front opening only; neither the back nor the side plate shows it.
        # Clamp the bottom 40 rows of the re-projected body to the body's own dark tone (L* <= its median + 4).
        lb = lab_of(brgb)
        med = float(np.median(lb[..., 0][ba > 0]))
        bottom = (ba > 0) & (yy > ty1 - 40)
        lb[..., 0] = np.where(bottom, np.minimum(lb[..., 0], med + 4), lb[..., 0])
        lb[..., 1:] = np.where(bottom[..., None] & (lb[..., :1] > med + 4 - 1e-6), lb[..., 1:] * 0.5, lb[..., 1:])
        brgb = np.where(bottom[..., None], rgb_of(lb), brgb)
        body = layer(brgb, ba); body['fill'] = ba > 0
        notes['body_reprojected_from_front'] = {'width_ratio': round(float(k), 3), 'box_plate_px': [tx0, ty0, tw, th]}
        L['body'] = body

    for k_, lay in L.items():
        lay['rgb'] = bleed(lay['rgb'], lay['a'])
    return P, Pd, band, M, L, notes


ORDER = {
    'front': ['body', 'stub-L', 'stub-R', 'cloak-L', 'cloak-R', 'hood', 'visor'],
    'back': ['body', 'stub-L', 'stub-R', 'cloak-L', 'cloak-R', 'hood'],
    'left': ['body', 'cloak-R', 'cloak-L', 'stub-L', 'hood', 'visor'],
}


def pivots(view, M, L):
    seam = M['seam']
    pv = {}
    H, W = M['hood'].shape
    hx = np.nonzero(M['hood'].any(0))[0]
    cx_fig = (hx.min() + hx.max()) / 2
    for name in ('cloak-L', 'cloak-R'):
        own = M[name] if M[name].any() else M['cloak-L']
        ys, xs = np.nonzero(own)
        top = own & (np.arange(H)[:, None] < ys.min() + 30)
        txs = np.nonzero(top)[1]
        if view == 'left':
            x = float(txs.mean())                       # side: one lower cloak, hinge in the middle of the shoulder line
        else:                                           # front/back: the cape half hinges at its OUTER shoulder, 8 px in
            x = float(txs.min() + 8) if txs.mean() < cx_fig else float(txs.max() - 8)
        pv[name] = [round(x, 1), round(float(np.interp(x, np.arange(W), seam)), 1)]
    if view == 'front':
        pv['hood'] = [199.0, 284.0]
    else:
        xs = np.nonzero(M['hood'].any(0))[0]
        x = float((xs.min() + xs.max()) / 2)
        pv['hood'] = [round(x, 1), round(float(np.interp(x, np.arange(W), seam)), 1)]
    for name in ('stub-L', 'stub-R'):
        if M[name].any():
            ys, xs = np.nonzero(M[name])
            y0 = ys.min()
            xr = xs[ys < y0 + 3]
            if view == 'left':
                pv[name] = [round(float(xr.mean()), 1), float(y0)]          # side teardrop: its tip
            else:                                                            # front/back: the joint's outer end, on the silhouette
                cx_fig = (np.nonzero(M['hood'].any(0))[0].min() + np.nonzero(M['hood'].any(0))[0].max()) / 2
                pv[name] = [float(xr.min() if xr.mean() < cx_fig else xr.max()), float(y0)]
    if M['feat'].any():
        ys, xs = np.nonzero(M['feat'])
        pv['visor'] = [round(float(xs.mean()), 1), round(float(ys.mean()), 1)]
    ba = L['body']['a'] > 0
    ys, xs = np.nonzero(ba)
    yb = ys.max()
    pv['body'] = [round(float(xs[ys > yb - 3].mean()), 1), float(yb)]
    return pv


def trim_save(lay, path):
    a = lay['a']
    ys, xs = np.nonzero(a > 0)
    x0, y0, x1, y1 = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
    rgba = np.dstack([lay['rgb'], a])[y0:y1, x0:x1]
    Image.fromarray(np.round(rgba).astype(np.uint8), 'RGBA').save(path)
    return [int(x0), int(y0), int(x1 - x0), int(y1 - y0)]


def main():
    os.makedirs(OUT + 'images', exist_ok=True)
    walk = json.load(open(OUT + '_fal/walk_visor.json')) if os.path.exists(OUT + '_fal/walk_visor.json') else None
    parts_json = {
        'figure': 'thief',
        'made_by': 'plateotty 2026-09-24 (cut_thief_parts.py)',
        'source_plates': 'assets/skins/thief/views/{front,left,back}_512.png (right_512 = pixel-exact mirror of left_512, max diff 0)',
        'naming': 'L/R = the limb on SCREEN-LEFT/RIGHT in the FRONT view (s41 cyan convention). Same name = same limb in every view: '
                  'back view shows stub-L/cloak-L on screen-RIGHT; the left plate (faces screen-right) shows the L limb as the NEAR one; '
                  'the right plate shows the R limb as the near one.',
        'coords': 'bbox_plate_px / pivot_plate_px: x right, y DOWN from the plate top-left. x, y, pivot: root-relative like s41 cyan '
                  '(origin = ground line, mid-figure; x right, y UP; x,y = TOP-LEFT of the image). Plate px; scale_plate_to_rig maps to a 90 px rig.',
        'board_px': 45, 'rig_height_px': 90,
        'blend': 'normal for every part (straight alpha). The visor glow is un-composited over the eyeless face, so it reassembles exactly with normal blend.',
        'visor_level': {
            'baked': 'the plate level, which the rig treats as tint 1.0 = the walk mean. No pulse is baked: the plate is a single painted frame.',
            'live_walk_pulse_energy_rel_mean': ({d: [min(walk[d]['energy_rel_to_mean']), max(walk[d]['energy_rel_to_mean'])] for d in 'DLR'} if walk else None),
            'note': 'drive the pulse as slot alpha/scale 0.90..1.07 around 1.0 on a loop that closes on the walk cycle; the U sheet has ~5 visor px and is not a reference',
        },
        'views': {},
    }
    front_body = None
    gate_data = {}
    for view in ('front', 'left', 'back'):
        P, Pd, band, M, L, notes = cut_view(view, front_body)
        if view == 'front':
            front_body = L['body']
        H, W = M['hood'].shape
        A = P[..., 3]
        ys, xs = np.nonzero(A > 0)
        root = [float((xs.min() + xs.max() + 1) / 2), float(ys.max() + 1)]
        scale = 90.0 / float(ys.max() + 1 - ys.min())
        pv = pivots(view, M, L)
        os.makedirs(OUT + 'images/' + view, exist_ok=True)
        vj = {'plate': 'assets/skins/thief/views/%s_512.png' % view, 'canvas': [W, H], 'root_plate_px': root,
              'scale_plate_to_rig': round(scale, 6), 'draw_order': ORDER[view], 'parts': {}, 'notes': notes}
        for z, name in enumerate(ORDER[view]):
            lay = L[name]
            bb = trim_save(lay, OUT + 'images/%s/%s.png' % (view, name))
            px, py = pv[name]
            vj['parts'][name] = {
                'file': 'output/cast-expressive-20260924/thief-parts/images/%s/%s.png' % (view, name),
                'z': z, 'bbox_plate_px': bb,
                'x': round(bb[0] - root[0], 1), 'y': round(root[1] - bb[1], 1), 'w': bb[2], 'h': bb[3],
                'pivot_plate_px': [px, py], 'pivot': [round(px - root[0], 1), round(root[1] - py, 1)],
                'blend': 'normal', 'visible_in_setup': True,
                'hidden_fill_px': int(lay['fill'].sum()),
            }
        if view == 'left':
            vj['parts']['cloak-R']['note'] = 'far half: fully hidden at rest; the finished near cloak x 0.85'
            vj['parts']['body']['note'] = 'hidden at rest; the front body re-projected into the lower-cloak box'
            vj['parts']['stub-L']['note'] = 'NEAR stub, drawn ABOVE cloak-L; carries its own AO ring + cast shadow as soft alpha'
            vj['absent'] = {'stub-R': 'the far stub is behind the body in the side plate; no pixels exist. Not invented (no new limbs).'}
        if view == 'back':
            vj['parts']['body']['note'] = 'hidden at rest; the front body re-projected into the lower-cloak box'
            vj['absent'] = {'visor': 'not visible from the back'}
            vj['parts']['cloak-L']['note'] = 'screen-RIGHT half; continues %d px under cloak-R with the plate\'s own cloak-R pixels' % BACK_OVERLAP
        if M['feat'].any():
            face = ndimage.binary_dilation(M['face'], iterations=2).astype(np.uint8)   # 2 px slack: the clip never shaves the rest pose
            cs, _ = cv2.findContours(face, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
            c = max(cs, key=cv2.contourArea)
            c = cv2.approxPolyDP(c, 1.5, True)[:, 0, :]
            vj['visor_clip_polygon_plate_px'] = c.tolist()
            vj['visor_clip_note'] = 'the face-void outline: use as a Spine clipping attachment for the visor slot so a shifted visor never draws on the hood fabric'
        parts_json['views'][view] = vj
        gate_data[view] = {'M': M, 'L': L, 'P': P, 'Pd': Pd, 'band': band, 'pv': pv}
        np.savez_compressed(OUT + '_work_%s.npz' % view,
                            **{'%s__rgb' % k: v['rgb'].astype(np.uint8) for k, v in L.items()},
                            **{'%s__a' % k: v['a'].astype(np.uint8) for k, v in L.items()},
                            **{'%s__fill' % k: v['fill'] for k, v in L.items()},
                            Pd=Pd.astype(np.uint8), band=band, seam=M['seam'])
        print(view, 'parts', list(vj['parts']), 'notes', notes)
    # right = mirror of left, names swapped (near limb is R there)
    swap = {'cloak-L': 'cloak-R', 'cloak-R': 'cloak-L', 'stub-L': 'stub-R', 'stub-R': 'stub-L'}
    lv = parts_json['views']['left']
    W, H = lv['canvas']
    rv = {'mirror_of': 'left', 'flipX': True, 'plate': 'assets/skins/thief/views/right_512.png', 'canvas': [W, H],
          'root_plate_px': [W - lv['root_plate_px'][0], lv['root_plate_px'][1]], 'scale_plate_to_rig': lv['scale_plate_to_rig'],
          'draw_order': [swap.get(n, n) for n in lv['draw_order']], 'parts': {},
          'absent': {'stub-L': 'the far stub is behind the body in the side plate; no pixels exist. Not invented.'}}
    os.makedirs(OUT + 'images/right', exist_ok=True)
    for name, pj in lv['parts'].items():
        nn = swap.get(name, name)
        im = Image.open(OUT + 'images/left/%s.png' % name).transpose(Image.FLIP_LEFT_RIGHT)
        im.save(OUT + 'images/right/%s.png' % nn)
        bx, by, bw, bh = pj['bbox_plate_px']
        nb = [W - (bx + bw), by, bw, bh]
        px, py = pj['pivot_plate_px']
        npx = W - px
        rv['parts'][nn] = dict(pj, file=pj['file'].replace('/left/', '/right/').replace('/%s.png' % name, '/%s.png' % nn),
                               bbox_plate_px=nb, pivot_plate_px=[npx, py],
                               x=round(nb[0] - rv['root_plate_px'][0], 1), pivot=[round(npx - rv['root_plate_px'][0], 1), pj['pivot'][1]])
        if 'visor_clip_polygon_plate_px' in lv:
            rv['visor_clip_polygon_plate_px'] = [[W - x, y] for x, y in lv['visor_clip_polygon_plate_px']]
    parts_json['views']['right'] = rv
    json.dump(parts_json, open(OUT + 'parts.json', 'w'), indent=1)
    print('wrote parts.json')


if __name__ == '__main__':
    main()
