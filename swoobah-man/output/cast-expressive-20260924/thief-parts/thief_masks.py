"""Masks for the thief cutout (front / left / back plates; right = pixel-exact mirror of left).

Every boundary was read off 3-4x gridded zooms of the 512 plates, then refined on the luminance
field (a crease = a local L* minimum). Returns boolean masks on the plate canvas.

Naming: L / R = the limb that sits on SCREEN-LEFT / SCREEN-RIGHT in the FRONT view (the s41 cyan
convention, eye-L = screen-left). The same name means the same limb in every view, so:
  front: stub-L screen-left      back: stub-L screen-RIGHT      left plate (faces screen-right): stub-L is the NEAR stub
"""
import numpy as np
from PIL import Image
from scipy import ndimage
from skimage import color
from skimage.draw import polygon as skpoly

ROOT = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/'
VIEWS = ROOT + 'assets/skins/thief/views/'


def load(view):
    P = np.asarray(Image.open(VIEWS + view + '_512.png').convert('RGBA')).astype(np.float64)
    lab = color.rgb2lab(P[..., :3] / 255.0)
    return P, lab


def smooth(ys, win=15):
    ys = np.asarray(ys, float)
    k = np.ones(win) / win
    pad = np.pad(ys, win // 2, mode='edge')
    return np.convolve(pad, k, mode='valid')


def seam_min(Ls, A, x0, x1, y0, y1):
    """per column argmin of L* between y0..y1 over opaque px"""
    ys = []
    for x in range(x0, x1):
        op = A[y0:y1, x] > 250
        seg = np.where(op, Ls[y0:y1, x], 999)
        ys.append(y0 + int(np.argmin(seg)))
    return np.array(ys, float)


def below_curve(shape, xs, ys):
    """mask of pixels with y >= curve(x); the curve is held flat beyond its ends"""
    H, W = shape
    full = np.interp(np.arange(W), xs, ys)
    yy = np.arange(H)[:, None]
    return yy >= full[None, :], full


def crease_line(Ls, A, pts, band=6):
    """refine a hand polyline (x,y) by the L* minimum within +-band px per row -> (rows, x(row))"""
    pts = np.array(pts, float)
    yr = np.arange(int(pts[0, 1]), int(pts[-1, 1]) + 1)
    xh = np.interp(yr, pts[:, 1], pts[:, 0])
    xr = []
    for y, xg in zip(yr, xh):
        xa, xb = int(round(xg)) - band, int(round(xg)) + band + 1
        seg = np.where(A[y, xa:xb] > 250, Ls[y, xa:xb], 999)
        xr.append(xa + int(np.argmin(seg)) if seg.min() < 999 else xg)
    xr = smooth(xr, 11)
    w = np.clip(np.minimum(yr - yr[0], yr[-1] - yr) / 8.0, 0, 1)   # land on the junction and the notch
    return yr, w * xr + (1 - w) * xh


def stub_mask(shape, yr, xline, outer):
    m = np.zeros(shape, bool)
    for y, x in zip(yr, xline):
        xi = int(round(x))
        if outer == 'left':
            m[y, :xi] = True
        else:
            m[y, xi + 1:] = True
    return m


def face_void(lab, A, box, ymax):
    """the dark face = the dark component with most px inside box (x0,y0,x1,y1); holes (eyes) filled"""
    L, a = lab[..., 0], lab[..., 1]
    dark = (L < 50) & (a < 3) & (A > 200)      # teal-black face; the orange hood sits at a* > 10
    dark[ymax:] = False
    lbl, n = ndimage.label(dark)
    x0, y0, x1, y1 = box
    ids, cnt = np.unique(lbl[y0:y1, x0:x1], return_counts=True)
    cnt[ids == 0] = 0
    f = lbl == ids[np.argmax(cnt)]
    f = ndimage.binary_closing(f, iterations=3)
    # a face that touches the silhouette (side view) is closed against the outside inside the box
    outside = np.zeros_like(f); outside[y0:y1, x0:x1] = A[y0:y1, x0:x1] < 200
    return ndimage.binary_fill_holes(f | outside) & (A > 0) & ~outside


def features(lab, face):
    """emissive cyan features inside the face: high L*, negative a* (cyan)"""
    L, a = lab[..., 0], lab[..., 1]
    cyan = (L > 45) & (a < -8)
    lbl, n = ndimage.label(cyan & ndimage.binary_dilation(face, iterations=6))
    keep = np.zeros_like(cyan)
    for i in range(1, n + 1):
        c = lbl == i
        if c.sum() > 40:
            keep |= c
    return ndimage.binary_fill_holes(keep)


def _front_seam(Ls, A, H, x0, x1):
    ys = []
    for x in range(x0, x1):
        col = Ls[:, x]; op = A[:, x] > 250
        dark = np.where((col < 14) & op & (np.arange(H) > 60) & (np.arange(H) < 300))[0]
        w0 = dark.max() + 1 if len(dark) else 225
        pk = w0 + int(np.argmax(np.where(op[w0:w0 + 30], col[w0:w0 + 30], -1)))   # hood rim highlight
        seg = np.where(op[pk + 3:pk + 40], col[pk + 3:pk + 40], 999)              # crease under the rim
        ys.append(pk + 3 + int(np.argmin(seg)))
    return smooth(ys, 9)


def build(view):
    P, lab = load(view)
    A = P[..., 3]
    H, W = A.shape
    Ls = ndimage.gaussian_filter(lab[..., 0], 1.5)
    S = A > 0
    xx = np.arange(W)[None, :]
    yy = np.arange(H)[:, None]
    M = {'view': view}
    if view == 'front':
        xl = np.arange(66, 186); yl = _front_seam(Ls, A, H, 66, 186)
        xr = np.arange(214, 342); yr_ = _front_seam(Ls, A, H, 214, 342)
        xs = np.concatenate([[0], xl, [199], xr, [W - 1]]).astype(float)
        ys = np.concatenate([[yl[0]], yl, [284], yr_, [yr_[-1]]])       # lapel apex (199,284)
        below, seam = below_curve((H, W), xs, ys)
        M['seam'] = seam
        M['hood'] = S & ~below
        M['face'] = face_void(lab, A, (120, 80, 290, 260), 300) & M['hood']
        M['feat'] = features(lab, M['face'])
        yrL, xL = crease_line(Ls, A, [(64, 296), (54, 330), (47, 365), (41, 399)])
        yrR, xR = crease_line(Ls, A, [(349, 296), (360, 330), (372, 365), (388, 399)])
        M['stub-L'] = stub_mask((H, W), yrL, xL, 'left') & S & below
        M['stub-R'] = stub_mask((H, W), yrR, xR, 'right') & S & below
        M['stub_lines'] = {'stub-L': (yrL, xL, 'left'), 'stub-R': (yrR, xR, 'right')}
        L = lab[..., 0]
        core = (L < 18) & below & S          # the flap edge AA (L 18-30) stays with the cloak, never a ghost line on the body
        core[:285] = False
        lbl, _ = ndimage.label(core)
        core = lbl == lbl[420, 205]
        # the opening = every non-cloth px between the hems that connects to the core: core, olive transition, cream base glow.
        # cloth = orange (a* > 12 and b* > 15); the core sits at a* 2-5, the glow at a* < 12.
        cloth = (lab[..., 1] > 12) & (lab[..., 2] > 15)
        notcloth = below & S & ~cloth & (yy > 285) & (xx > 120) & (xx < 290)
        lo, _ = ndimage.label(notcloth)
        opening = lo == lo[420, 205]
        opening = ndimage.binary_opening(opening, iterations=1) | core
        lo2, _ = ndimage.label(opening)
        opening = lo2 == lo2[420, 205]
        M['body_vis'] = ndimage.binary_fill_holes(opening) & ~M['stub-L'] & ~M['stub-R']
        # split line = centre of the dark core per row; above the core 199 (lapel apex), below it held flat
        rows = [y for y in range(H) if core[y].sum() > 2]
        cx = np.full(H, 199.0)
        for y in rows:
            cx[y] = np.nonzero(core[y])[0].mean()
        cx[:rows[0]] = np.linspace(199.0, cx[rows[0]], rows[0]) if rows[0] > 0 else cx[:rows[0]]
        cx[rows[-1]:] = cx[rows[-1]]
        cx = smooth(cx, 9)
        left_side = xx < cx[:, None]
        cl = below & S & ~M['stub-L'] & ~M['stub-R'] & ~M['body_vis']
        M['cloak-L'] = cl & left_side
        M['cloak-R'] = cl & ~left_side
        M['split_x'] = cx
    elif view == 'back':
        xs = np.arange(70, 355).astype(float)
        ys = smooth(seam_min(Ls, A, 70, 355, 225, 262), 15)
        below, seam = below_curve((H, W), xs, ys)
        M['seam'] = seam
        M['hood'] = S & ~below
        M['face'] = np.zeros_like(S); M['feat'] = np.zeros_like(S)
        yrA, xA = crease_line(Ls, A, [(68, 290), (58, 330), (50, 365), (38, 389)])
        yrB, xB = crease_line(Ls, A, [(352, 290), (362, 325), (372, 360), (386, 386)])
        M['stub-R'] = stub_mask((H, W), yrA, xA, 'left') & S & below      # screen-left in the back view
        M['stub-L'] = stub_mask((H, W), yrB, xB, 'right') & S & below     # screen-right in the back view
        M['stub_lines'] = {'stub-R': (yrA, xA, 'left'), 'stub-L': (yrB, xB, 'right')}
        M['body_vis'] = np.zeros_like(S)
        cxv = 212.0
        M['split_x'] = np.full(H, cxv)
        cl = below & S & ~M['stub-L'] & ~M['stub-R']
        M['cloak-R'] = cl & (xx < cxv)
        M['cloak-L'] = cl & (xx >= cxv)
    elif view == 'left':
        xs1 = np.arange(55, 266).astype(float)
        ys1 = smooth(seam_min(Ls, A, 55, 266, 232, 275), 15)
        xs = np.concatenate([xs1, [316.0]]); ys = np.concatenate([ys1, [265.0]])
        below, seam = below_curve((H, W), xs, ys)
        M['seam'] = seam
        M['hood'] = S & ~below
        M['face'] = face_void(lab, A, (262, 80, 320, 260), 262) & M['hood']
        M['feat'] = features(lab, M['face'])
        # near stub: the teardrop inside its AO ring, found as the L* minimum along 360 rays
        cxs, cys = 196.0, 368.0
        Lsm = ndimage.gaussian_filter(lab[..., 0], 1.0)
        ang = np.linspace(0, 2 * np.pi, 360, endpoint=False)
        rs = np.arange(12, 80, 0.5)
        X = cxs + rs[None, :] * np.cos(ang)[:, None]
        Y = cys + rs[None, :] * np.sin(ang)[:, None]
        vals = ndimage.map_coordinates(Lsm, [Y.ravel(), X.ravel()], order=1).reshape(X.shape)
        rr = rs[np.argmin(vals, 1)]
        rp = np.concatenate([rr[-7:], rr, rr[:7]])
        rr = np.array([np.median(rp[i:i + 15]) for i in range(len(rr))])
        px = cxs + rr * np.cos(ang); py = cys + rr * np.sin(ang)
        m = np.zeros((H, W), bool)
        r_, c_ = skpoly(py, px, (H, W)); m[r_, c_] = True
        M['stub-L'] = m & S
        M['stub-R'] = np.zeros_like(S)
        M['stub_ring'] = (px, py)
        M['stub_lines'] = {}
        M['body_vis'] = np.zeros_like(S)
        M['cloak-L'] = below & S & ~M['stub-L']
        M['cloak-R'] = np.zeros_like(S)       # far half: hidden at rest, built as an underlayer
        M['split_x'] = None
    M['below'] = below
    return P, lab, M
