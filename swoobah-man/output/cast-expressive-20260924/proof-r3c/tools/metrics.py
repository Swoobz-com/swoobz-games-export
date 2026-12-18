"""PROOF ROUND 3 measuring library (rigotty's own instrument; gateotty re-measures with its own). Reads render_frames.mjs output:
<key>.png (the composite, straight alpha, 12 px per game px), <key>.bits.gz (per-slot coverage from the second rasterizer: texel alpha
>= 128 and >= 64, top slot) and stats.json (bone world transforms, clipping polygons in world units, attachments).
Image frame: x to screen-right (= BACKWARD for the side skin, which faces screen-left), y down; the root (ground line) at (RX, RY).
Every function returns game px (1 game px = 12 hi-res px) unless named otherwise.
Definitions follow KEY-POSES-THIEF-CYAN-v4.md; where the spec names plateotty's or gateotty's instrument, the same construction is used
(tip gates = plates-v4/tools/gate_tip.py; eye = plates-v4/tools/final.py onboard_eye; islands = proof-r2-verify/tools/islands.py).
"""
import gzip, json, math
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

SS = 12
CROSS = np.array([[0, 1, 0], [1, 1, 1], [0, 1, 0]])
EIGHT = np.ones((3, 3), bool)


def disc(r):
    y, x = np.mgrid[-r:r + 1, -r:r + 1]; return x * x + y * y <= r * r


class Batch:
    def __init__(self, d):
        self.d = Path(d)
        s = json.loads((self.d / 'stats.json').read_text())
        self.rep, self.rec = s['report'], s['rec']
        self.W, self.H, self.RX, self.RY = self.rep['W'], self.rep['H'], self.rep['RX'], self.rep['RY']
        self.unit = self.rep['unit_px_per_rig']
        self.sidx = {n: i for i, n in enumerate(self.rep['slots'])}
        self._c = {}

    def rgba(self, key):
        k = ('rgba', key)
        if k not in self._c:
            if len(self._c) > 40: self._c.clear()
            self._c[k] = np.asarray(Image.open(self.d / f'{key}.png').convert('RGBA'))
        return self._c[k]

    def alpha(self, key):
        return self.rgba(key)[..., 3]

    def bits(self, key):
        k = ('bits', key)
        if k not in self._c:
            if len(self._c) > 40: self._c.clear()
            raw = gzip.decompress((self.d / f'{key}.bits.gz').read_bytes()); N = self.W * self.H
            b128 = np.frombuffer(raw[:4 * N], np.uint32).reshape(self.H, self.W)
            b64 = np.frombuffer(raw[4 * N:8 * N], np.uint32).reshape(self.H, self.W)
            top = np.frombuffer(raw[8 * N:9 * N], np.int8).reshape(self.H, self.W)
            flags = np.frombuffer(raw[9 * N:10 * N], np.uint8).reshape(self.H, self.W) if len(raw) >= 10 * N else np.zeros((self.H, self.W), np.uint8)
            self._c[k] = (b128, b64, top, flags)
        return self._c[k]

    def mask(self, key, slots, th=128, exclude=False):
        b = self.bits(key)[0 if th == 128 else 1]
        m = 0
        for s in slots:
            if s in self.sidx: m |= (1 << self.sidx[s])
        if exclude:
            allm = sum(1 << i for n, i in self.sidx.items() if n != 'bounds_anchor')
            m = allm & ~m
        return (b & np.uint32(m)) != 0

    def to_img(self, wx, wy):
        return self.RX + wx * self.unit, self.RY - wy * self.unit

    def bone(self, key, name):
        return self.rec[key]['bones'][name]


# ------------------------------------------------------------------------------------------------ composite (every rig)
def ground(b, key):
    s = b.rec[key]['stats']
    return {'below_a64': s['a64']['below'], 'below_a128': s['a128']['below'], 'below_a64_rows': s['a64']['below_rows']}


def islands(a, th):
    m = a >= th
    lab, n = ndi.label(m, structure=EIGHT)
    if n < 2:
        return 0.0, 0
    sz = ndi.sum(m, lab, range(1, n + 1)); main = int(np.argmax(sz)) + 1
    isl = m & (lab != main)
    return float(isl.sum()) / SS ** 2, n - 1


def holes(a, th=128):
    m = a >= th
    h = ndi.binary_fill_holes(m) & ~m
    lab, n = ndi.label(h)
    if not n:
        return 0.0
    return float(ndi.sum(h, lab, range(1, n + 1)).max()) / SS ** 2


def cell_clip(b, a, box):
    """alpha >= 26 outside the bake cell; box = (x_left, x_right, y_up, y_down) game px relative to the root (x right, y down)."""
    x0, x1 = int(b.RX + box[0] * SS), int(b.RX + box[1] * SS)
    y0, y1 = int(b.RY - box[2] * SS), int(b.RY + box[3] * SS)
    out = a >= 26
    out[max(0, y0):y1, max(0, x0):x1] = False
    return float(out.sum()) / SS ** 2


def height(a, th=128):
    ys = np.nonzero((a >= th).any(1))[0]
    return (ys.max() - ys.min() + 1) / SS if len(ys) else 0.0


# ------------------------------------------------------------------------------------------------ thief side: hood tip (§1.1)
TIP_OTHERS = ['S_stub-R', 'S_body', 'S_cloak-R', 'S_cloak-L', 'S_stub-L', 'S_hood', 'S_visor']


def tip_metrics(b, key):
    tip = b.mask(key, ['S_hood-tip'])
    oth = b.mask(key, ['S_hood-tip', 'bounds_anchor'], exclude=True)
    hood = b.mask(key, ['S_hood'])
    if not tip.any():
        return None
    rows = np.nonzero(tip.any(1))[0]
    P = -99.0
    for r in rows:
        o = np.nonzero(oth[r])[0]
        if len(o):
            P = max(P, (np.nonzero(tip[r])[0].max() - o.max()) / SS)
    bw = b.bone(key, 'S_hood-tip'); px, py = b.to_img(bw[0], bw[1])
    lx, ly = math.cos(math.radians(-20.0)), math.sin(math.radians(-20.0))       # the plate's painted axis in the tip-bone frame (y up)
    wx, wy = bw[2] * lx + bw[3] * ly, bw[4] * lx + bw[5] * ly
    d = np.array([wx, -wy]); d /= np.linalg.norm(d)
    ys, xs = np.nonzero(tip)
    u = ((xs + .5 - px) * d[0] + (ys + .5 - py) * d[1]) / SS
    i = int(np.argmax(u)); pt = (xs[i] + .5, ys[i] + .5)
    # B5 overlap along the axis (gate_tip.py): per axis-parallel line through the tip & hood overlap, the overlap length
    ov = tip & hood; oy, ox = np.nonzero(ov)
    nrm = np.array([-d[1], d[0]])
    vv = np.round((ox + .5 - px) * nrm[0] + (oy + .5 - py) * nrm[1]).astype(int)
    lines = {}
    for vb in vv: lines[vb] = lines.get(vb, 0) + 1
    lens = np.array([lines[k] for k in sorted(lines)], float) / SS
    core = lens[int(len(lens) * 0.15):int(np.ceil(len(lens) * 0.85))] if len(lens) > 6 else lens
    U = ndi.binary_fill_holes(tip | oth)
    win = ndi.binary_dilation(tip, iterations=SS)
    F = ndi.binary_closing(U, structure=disc(SS)) & ~U & win
    notch = float(ndi.distance_transform_edt(F).max()) / SS if F.any() else 0.0
    hys = np.nonzero(hood.any(1))[0]
    return {'P': round(P, 3), 'exposed_px2': round(float((tip & ~oth).sum()) / SS ** 2, 3),
            'overlap_along_axis_min_mid70': round(float(core.min()) if len(core) else 0.0, 3),
            'overlap_along_axis_median': round(float(np.median(lens)) if len(lens) else 0.0, 3),
            'notch_px': round(notch, 3), 'tip_union_hood_components': int(ndi.label(tip | hood, structure=EIGHT)[1]),
            'point_above_hood_top_px': round((hys.min() - pt[1]) / SS, 3), 'point_below_fold_px': round((pt[1] - py) / SS, 3),
            'point_img': [round(pt[0] / SS, 3), round(pt[1] / SS, 3)],
            'rear_edge_behind_hood_px': round(P, 3)}


# ------------------------------------------------------------------------------------------------ thief side: arms (§1.2)
def _front_clear(st, fig):
    best = None
    for r in np.nonzero(st.any(1))[0]:
        f = np.nonzero(fig[r])[0]
        if len(f):
            c = (f.min() - np.nonzero(st[r])[0].min()) / SS
            best = c if best is None else max(best, c)
    return best if best is not None else -99.0


def _rear_clear(st, fig):
    best = None
    for r in np.nonzero(st.any(1))[0]:
        f = np.nonzero(fig[r])[0]
        if len(f):
            c = (np.nonzero(st[r])[0].max() - f.max()) / SS
            best = c if best is None else max(best, c)
    return best if best is not None else -99.0


def arm_metrics(b, key):
    near = b.mask(key, ['S_stub-L']); far = b.mask(key, ['S_stub-R'])
    fig0 = b.mask(key, ['S_stub-L', 'S_stub-R', 'bounds_anchor'], exclude=True)
    oth_n = b.mask(key, ['S_stub-L', 'bounds_anchor'], exclude=True)
    oth_f = b.mask(key, ['S_stub-R', 'bounds_anchor'], exclude=True)
    F0 = ndi.binary_fill_holes(fig0)
    Bd = F0 & ~ndi.binary_erosion(F0, structure=EIGHT)
    out = {}
    if near.any():
        exp = near & ~oth_n
        bw = b.bone(key, 'S_stub-L'); px, py = b.to_img(bw[0], bw[1])
        wx, wy = -bw[3], -bw[5]                                  # the stub hangs along the bone's local -y
        d = np.array([wx, -wy]); d /= np.linalg.norm(d)
        ys, xs = np.nonzero(near)
        u = ((xs + .5 - px) * d[0] + (ys + .5 - py) * d[1]) / SS
        root = u <= 3.0
        cover = b.mask(key, ['S_cloak-L', 'S_body'])
        rc = float(cover[ys[root], xs[root]].mean()) if root.any() else 1.0
        E = near & ~F0
        cross = Bd & near & ndi.binary_dilation(E, iterations=2) if E.any() else np.zeros_like(near)
        lab, nc = ndi.label(cross, structure=EIGHT)
        runs = []
        for i in range(1, nc + 1):
            yy, xx = np.nonzero(lab == i); runs.append(round((max(np.ptp(yy), np.ptp(xx)) + 1) / SS, 3))
        # R3c R12: A7 by gateotty's method (proof-r3b-verify/tools/thief_metrics_r3b.py + a7_variants.py, logic verbatim):
        #   E = near & ~fig (fig NOT hole-filled); neck = (near & fig) & dilate4(E, 1 hi-res px), extent max(ptp)+1;
        #   base = E & dilate4(fig, 1) = the base of the exposed part, extent max(ptp)+1
        Eg = near & ~fig0
        gv_neck, gv_base = [], []
        if Eg.any():
            for msk, dst in (((near & fig0) & ndi.binary_dilation(Eg, structure=CROSS), gv_neck), (Eg & ndi.binary_dilation(fig0, structure=CROSS), gv_base)):
                lab2, n2 = ndi.label(msk, structure=EIGHT)
                for i in range(1, n2 + 1):
                    yy, xx = np.nonzero(lab2 == i); dst.append(round((max(np.ptp(yy), np.ptp(xx)) + 1) / SS, 3))
        out['near'] = {'C': round(_front_clear(near, fig0), 3), 'exposed_px2': round(float(exp.sum()) / SS ** 2, 3),
                       'gv_exposed_px2': round(float(Eg.sum()) / SS ** 2, 4), 'gv_neck_runs_px': gv_neck, 'gv_base_runs_px': gv_base,
                       'covered_share': round(float((near & oth_n).sum()) / near.sum(), 4), 'root_cover_share': round(rc, 4),
                       'neck_runs_px': runs, 'rear_behind_px': round(_rear_clear(near, fig0), 3),
                       'tip_img': [round(float(xs[int(np.argmax(u))] + .5) / SS, 3), round(float(ys[int(np.argmax(u))] + .5) / SS, 3)]}
    if far.any():
        exp = far & ~oth_f
        lab, nc = ndi.label(exp, structure=EIGHT)
        comps = []
        cx = np.nonzero(F0)[1].mean()
        for i in range(1, nc + 1):
            ci = lab == i
            att = ndi.binary_dilation(ci, structure=EIGHT) & oth_f & ~ci
            yy, xx = np.nonzero(att)
            comps.append({'area_px2': round(float(ci.sum()) / SS ** 2, 3),
                          'attach_px': round((max(np.ptp(yy), np.ptp(xx)) + 1) / SS, 3) if len(yy) else 0.0,
                          'rear': bool(np.nonzero(ci)[1].mean() > cx)})
        out['far'] = {'C': round(_front_clear(far, fig0), 3), 'exposed_px2': round(float(exp.sum()) / SS ** 2, 3),
                      'components': comps, 'rear_behind_px': round(_rear_clear(far, fig0), 3)}
    return out


# ------------------------------------------------------------------------------------------------ thief side: eye (§1.3)
def down(img, f=SS):
    img = img.astype(np.float64)
    H, W = img.shape[:2]; H2, W2 = H // f, W // f
    a = img[:H2 * f, :W2 * f, 3:] / 255.0
    pm = np.concatenate([img[:H2 * f, :W2 * f, :3] * a, a], -1).reshape(H2, f, W2, f, 4).mean((1, 3))
    al = pm[..., 3:]
    rgb = np.where(al > 1e-5, pm[..., :3] / np.maximum(al, 1e-5), 0)
    return np.concatenate([rgb, al * 255], -1)


def eye_1x(img):
    """plates-v4 final.py onboard_eye: the FULL composite box-downed to 1x at 5 sub-pixel phases; cyan glow px (G, B >= 150, R <= 110,
    alpha >= 128); the largest component."""
    out = []
    for ph in [(0, 0), (6, 0), (0, 6), (6, 6), (3, 9)]:
        g = down(img[ph[1]:, ph[0]:]); m = (g[..., 3] >= 128) & (g[..., 1] >= 150) & (g[..., 2] >= 150) & (g[..., 0] <= 110)
        lab, n = ndi.label(m)
        if n == 0: out.append({'w': 0, 'h': 0, 'px': 0}); continue
        sz = ndi.sum(m, lab, range(1, n + 1)); i = int(np.argmax(sz)) + 1; ys, xs = np.nonzero(lab == i)
        out.append({'w': int(np.ptp(xs) + 1), 'h': int(np.ptp(ys) + 1), 'px': int(len(ys))})
    return out


def poly_img(b, verts):
    v = np.asarray(verts, float).reshape(-1, 2)
    return np.stack([b.RX + v[:, 0] * b.unit, b.RY - v[:, 1] * b.unit], 1)


def poly_area_centroid(P):
    x, y = P[:, 0], P[:, 1]; x1, y1 = np.roll(x, -1), np.roll(y, -1); cr = x * y1 - x1 * y; A = cr.sum() / 2
    return abs(A), ((x + x1) * cr).sum() / (6 * A), ((y + y1) * cr).sum() / (6 * A)


def eye_metrics(b, key):
    import cv2
    img = b.rgba(key)
    clip = b.rec[key]['clips'].get('S_visor-clip')
    if clip is None:
        return None
    P = poly_img(b, clip['v'])
    area, cxp, cyp = poly_area_centroid(P)
    from matplotlib.path import Path as MPath
    pm = np.zeros((b.H, b.W), np.uint8)
    x0, x1 = int(max(0, P[:, 0].min() - 2)), int(min(b.W, P[:, 0].max() + 3)); y0, y1 = int(max(0, P[:, 1].min() - 2)), int(min(b.H, P[:, 1].max() + 3))
    yy, xx = np.mgrid[y0:y1, x0:x1]
    inside = MPath(P).contains_points(np.stack([xx.ravel() + 0.5, yy.ravel() + 0.5], 1)).reshape(yy.shape)   # pixel CENTRES, as the rasterizer
    pm[y0:y1, x0:x1] = inside * 255
    vis128 = b.mask(key, ['S_visor']); vis64 = b.mask(key, ['S_visor'], 64)
    top = b.bits(key)[2]
    cyan = (img[..., 3] >= 128) & (img[..., 1] >= 150) & (img[..., 2] >= 150) & (img[..., 0] <= 110) & (top == b.sidx['S_visor'])
    lab, n = ndi.label(cyan, structure=EIGHT)
    rec = {'opening_px2': round(area / SS ** 2, 3), 'glow_a64_outside_clip_px': int((vis64 & (pm == 0)).sum()),
           'glow_a64_outside_clip_dilated1_px': int((vis64 & ~ndi.binary_dilation(pm > 0, iterations=1)).sum())}
    if n:
        sz = ndi.sum(cyan, lab, range(1, n + 1)); eye = lab == (int(np.argmax(sz)) + 1)
        ys, xs = np.nonzero(eye)
        rows = (P[:, 1] >= ys.min()) & (P[:, 1] <= ys.max())
        # front of the opening in the eye rows: the polygon's front-most x over those rows (scanline of the filled polygon)
        fr = [np.nonzero(pm[r] > 0)[0].min() for r in range(ys.min(), ys.max() + 1) if (pm[r] > 0).any()]
        rec.update({'eye_centroid_forward_of_opening_px': round((cxp - xs.mean()) / SS, 3),
                    'eye_front_to_opening_front_px': round((xs.min() - min(fr)) / SS, 3) if fr else None,
                    'eye_hi_res_w_h_px': [round((np.ptp(xs) + 1) / SS, 2), round((np.ptp(ys) + 1) / SS, 2)]})
    rec['eye_1x'] = eye_1x(img)
    return rec


# ------------------------------------------------------------------------------------------------ cyan (§2)
def cyan_masks(b, key):
    dome = b.mask(key, ['body', 'bottom-wave', 'body-skirt']); dome64 = b.mask(key, ['body', 'bottom-wave', 'body-skirt'], 64)
    eye = b.mask(key, ['eye-L', 'eye-R']); pup = b.mask(key, ['pupil-L', 'pupil-R'])
    mouth = b.mask(key, ['mouth']); mouth64 = b.mask(key, ['mouth'], 64)
    return dome, dome64, eye, pup, mouth, mouth64


def mouth_1x(mouth):
    """mouth-slot pixels at the 1x frame: hi-res alpha>=128 coverage box-averaged to 1x, a 1x px counts when >= 50 % covered."""
    H, W = mouth.shape[0] // SS * SS, mouth.shape[1] // SS * SS
    g = mouth[:H, :W].reshape(H // SS, SS, W // SS, SS).mean((1, 3)) >= 0.5
    if not g.any():
        return {'px': 0, 'w': 0, 'h': 0}
    ys, xs = np.nonzero(g)
    return {'px': int(g.sum()), 'w': int(np.ptp(xs) + 1), 'h': int(np.ptp(ys) + 1)}
