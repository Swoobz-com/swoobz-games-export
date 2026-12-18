"""Gates for the thief cutout parts - measured on the SHIPPED PNGs placed by parts.json.

G1 reassembly   rest composite vs the source plate (and vs the rim-despilled plate)
G2 headroom     cloak halves +-15 deg, stubs +-30 deg, hood +-10 deg (visor rides along), visor +-3 px, + one combined pose
                holes = transparent px enclosed by the posed silhouette; cracks = gaps <= 4 px wide that closing fills and the
                rest pose does not have; hairline = px that were opaque at rest, now 0.02..0.98 alpha, >= 3 px inside the silhouette
G2b seams       every hidden fill vs the plate pixels it continues: dL* and dhue across the seam (2 px bands), against the
                plate's own local contrast on the same seam shifted 4 px into the plate (same instrument both sides)
G3 game size    rest pose at 45 px figure height next to the live walk sheet frame at the same height
Writes gates.json, contact-rest.png, contact-headroom.png, contact-45px.png
"""
import json, os, sys
import numpy as np
import cv2
from PIL import Image, ImageDraw
from scipy import ndimage
from skimage import color

HERE = os.path.dirname(os.path.abspath(__file__)).replace('\\', '/') + '/'
ROOT = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/'
PJ = json.load(open(HERE + 'parts.json'))


def plate(view):
    return np.asarray(Image.open(ROOT + PJ['views'][view]['plate']).convert('RGBA')).astype(np.float64)


def load_parts(view):
    vj = PJ['views'][view]
    W, H = vj['canvas']
    out = {}
    for name in vj['draw_order']:
        pj = vj['parts'][name]
        im = np.asarray(Image.open(ROOT + pj['file']).convert('RGBA')).astype(np.float64)
        x, y, w, h = pj['bbox_plate_px']
        can = np.zeros((H, W, 4))
        can[y:y + h, x:x + w] = im
        out[name] = can
    return out


def over(dst, src):
    """straight-alpha src over straight-alpha dst (both float 0..255)"""
    sa = src[..., 3:] / 255.0; da = dst[..., 3:] / 255.0
    oa = sa + da * (1 - sa)
    rgb = np.where(oa > 1e-6, (src[..., :3] * sa + dst[..., :3] * da * (1 - sa)) / np.maximum(oa, 1e-6), 0)
    return np.dstack([rgb, oa * 255.0])


def xform(layer, M):
    """affine-warp a straight-alpha layer (premultiplied resampling)"""
    H, W = layer.shape[:2]
    a = layer[..., 3:] / 255.0
    pm = np.dstack([layer[..., :3] * a, layer[..., 3:]]).astype(np.float32)
    w = cv2.warpAffine(pm, M.astype(np.float32), (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=0)
    wa = w[..., 3:] / 255.0
    rgb = np.where(wa > 1e-6, w[..., :3] / np.maximum(wa, 1e-6), 0)
    return np.dstack([np.clip(rgb, 0, 255), np.clip(w[..., 3:], 0, 255)])


def rot(pivot, deg):
    return cv2.getRotationMatrix2D((float(pivot[0]), float(pivot[1])), float(deg), 1.0)


def shift(dx, dy):
    return np.array([[1, 0, dx], [0, 1, dy]], np.float64)


def compose3(M):
    return np.vstack([M, [0, 0, 1]])


def clip_mask(view):
    vj = PJ['views'][view]
    W, H = vj['canvas']
    if 'visor_clip_polygon_plate_px' not in vj:
        return None
    m = Image.new('L', (W * 4, H * 4), 0)
    ImageDraw.Draw(m).polygon([(x * 4 + 2, y * 4 + 2) for x, y in vj['visor_clip_polygon_plate_px']], fill=255)
    return np.asarray(m.resize((W, H), Image.LANCZOS)).astype(np.float64) / 255.0


def render(view, parts, pose):
    """pose: {name: 2x3 matrix}. hood matrix also carries visor + clip (child); visor matrix is local to the hood."""
    vj = PJ['views'][view]
    W, H = vj['canvas']
    I = np.array([[1, 0, 0], [0, 1, 0]], np.float64)
    Mh = pose.get('hood', I)
    can = np.zeros((H, W, 4))
    clip = clip_mask(view)
    for name in vj['draw_order']:
        lay = parts[name]
        if name == 'visor':
            Mv = (compose3(Mh) @ compose3(pose.get('visor', I)))[:2]
            v = xform(lay, Mv)
            if clip is not None:
                c = xform(np.dstack([np.zeros((H, W, 3)), clip * 255.0]), Mh)[..., 3] / 255.0
                v[..., 3] *= c
            can = over(can, v)
        else:
            can = over(can, xform(lay, pose.get(name, I)))
    return can


def disc(r):
    y, x = np.ogrid[-r:r + 1, -r:r + 1]
    return (x * x + y * y) <= r * r


def defects(comp, rest):
    a = comp[..., 3] / 255.0
    ar = rest[..., 3] / 255.0
    sil = a > 0.5
    filled = ndimage.binary_fill_holes(sil)
    holes = filled & ~sil
    closed = ndimage.binary_closing(np.pad(sil, 4), structure=disc(2))[4:-4, 4:-4]
    rclosed = ndimage.binary_closing(np.pad(ar > 0.5, 4), structure=disc(2))[4:-4, 4:-4]
    rcr = rclosed & ~(ar > 0.5)
    cracks = closed & ~sil & ~ndimage.binary_dilation(rcr, iterations=2) & ~holes
    deep = ndimage.distance_transform_edt(a > 0.02) >= 5          # the plates' own soft rim is up to 4 px wide
    hair = deep & (a > 0.02) & (a < 0.98) & (ar >= 0.98)
    return holes, cracks, hair


def big_components(m, min_px=6):
    lbl, n = ndimage.label(m, structure=np.ones((3, 3)))
    if n == 0:
        return 0, 0
    sz = ndimage.sum(m, lbl, range(1, n + 1))
    return int((sz >= min_px).sum()), int(sz.max())


def checker(H, W, s=8, c0=200, c1=235):
    yy, xx = np.mgrid[:H, :W]
    v = np.where(((yy // s) + (xx // s)) % 2 == 0, c0, c1)
    return np.dstack([v, v, v]).astype(np.float64)


def flat(comp, bg):
    a = comp[..., 3:] / 255.0
    return comp[..., :3] * a + bg * (1 - a)


# ---------------------------------------------------------------- G1
def g1(view):
    vj = PJ['views'][view]
    P = plate(view)
    parts = load_parts(view)
    rest = render(view, parts, {})
    S = P[..., 3] > 0
    d = np.abs(rest[..., :3] - P[..., :3]).max(-1)
    dA = np.abs(rest[..., 3] - P[..., 3])
    # the despilled plate = the rim band recoloured; interior must be exact
    band_path = HERE + '_work_%s.npz' % ('left' if view == 'right' else view)
    wk = np.load(band_path)
    band = wk['band']; Pd = wk['Pd'].astype(np.float64)
    if view == 'right':
        band = band[:, ::-1]; Pd = Pd[:, ::-1]
    inner = S & ~band
    dPd = np.abs(rest[..., :3] - Pd).max(-1)
    iou = lambda t: float(((rest[..., 3] > t) & (P[..., 3] > t)).sum() / max(((rest[..., 3] > t) | (P[..., 3] > t)).sum(), 1))
    dl = np.abs(color.rgb2lab(rest[..., :3] / 255)[..., 0] - color.rgb2lab(P[..., :3] / 255)[..., 0])
    res = {
        'alpha_iou_a>0': iou(0), 'alpha_iou_a>=128': iou(127), 'alpha_max_abs_diff': float(dA.max()),
        'rgb_vs_source_max_abs': float(d[S].max()), 'rgb_vs_source_mean_abs': round(float(d[S].mean()), 4),
        'rgb_vs_source_interior_max_abs': float(d[inner].max()), 'rgb_vs_source_interior_mean_abs': round(float(d[inner].mean()), 4),
        'rgb_vs_source_rimband_mean_abs': round(float(d[S & band].mean()), 3), 'rimband_px': int((S & band).sum()), 'silhouette_px': int(S.sum()),
        'rgb_vs_despilled_plate_max_abs': float(dPd[S].max()), 'rgb_vs_despilled_plate_mean_abs': round(float(dPd[S].mean()), 4),
        'px_dL*>2_vs_source_pct': round(100 * float((dl[S] > 2).mean()), 3),
    }
    return res, rest, P, parts


def rim_hue(P_or_rest, S, band):
    lab = color.rgb2lab(P_or_rest[..., :3] / 255)
    h = np.degrees(np.arctan2(lab[..., 2], lab[..., 1])) % 360
    return float(np.median(h[S & band])), float(np.median(h[S & ~band & (np.hypot(lab[..., 1], lab[..., 2]) > 15)]))


# ---------------------------------------------------------------- G2
def poses(view):
    vj = PJ['views'][view]
    pv = {n: p['pivot_plate_px'] for n, p in vj['parts'].items()}
    out = []
    for n in ('cloak-L', 'cloak-R'):
        if n in pv:
            out += [('%s %+d' % (n, s * 15), {n: rot(pv[n], s * 15)}) for s in (1, -1)]
    for n in ('stub-L', 'stub-R'):
        if n in pv:
            out += [('%s %+d' % (n, s * 30), {n: rot(pv[n], s * 30)}) for s in (1, -1)]
    out += [('hood %+d' % (s * 10), {'hood': rot(pv['hood'], s * 10)}) for s in (1, -1)]
    if 'visor' in pv:
        out += [('visor x%+d' % (s * 3), {'visor': shift(s * 3, 0)}) for s in (1, -1)]
        out += [('visor y%+d' % (s * 3), {'visor': shift(0, s * 3)}) for s in (1, -1)]
    comb = {}
    if 'cloak-L' in pv: comb['cloak-L'] = rot(pv['cloak-L'], 15)
    if 'cloak-R' in pv: comb['cloak-R'] = rot(pv['cloak-R'], 15)
    for n in ('stub-L', 'stub-R'):
        if n in pv: comb[n] = rot(pv[n], 30 if n == 'stub-L' else -30)
    comb['hood'] = rot(pv['hood'], -10)
    if 'visor' in pv: comb['visor'] = shift(3, -3)
    out.append(('COMBINED', comb))
    comb2 = {k: (rot(pv[k], -15) if k.startswith('cloak') else rot(pv[k], -30 if k == 'stub-L' else 30) if k.startswith('stub') else
                 rot(pv[k], 10) if k == 'hood' else shift(-3, 3)) for k in comb}
    out.append(('COMBINED-mirror', comb2))
    return out


# ---------------------------------------------------------------- G2b seams
def seam_stats(view):
    """fill vs plate continuity inside each layer; same instrument on the plate shifted 4 px into the plate side"""
    wk = np.load(HERE + '_work_%s.npz' % view)
    names = sorted({k.split('__')[0] for k in wk.files if '__' in k})
    res = {}
    for n in names:
        fill = wk[n + '__fill']; a = wk[n + '__a'] > 0
        rgb = wk[n + '__rgb'].astype(np.float64)
        plate_px = a & ~fill
        if not fill.any() or not plate_px.any():
            continue
        lab = color.rgb2lab(rgb / 255)
        dF = ndimage.distance_transform_edt(~fill)      # distance into plate side
        dP = ndimage.distance_transform_edt(~plate_px)  # distance into fill side
        fb = fill & (dP <= 2) & a                        # fill band next to the seam
        pb = plate_px & (dF <= 2)                        # plate band next to the seam
        pb2 = plate_px & (dF > 4) & (dF <= 6)            # plate band 4 px further in (control)
        if fb.sum() < 10 or pb.sum() < 10 or pb2.sum() < 10:
            continue
        # match per seam segment: label seam neighbourhoods in 12 px tiles
        H, W = fill.shape
        tiles = (np.arange(H)[:, None] // 12) * 1000 + (np.arange(W)[None, :] // 12)
        dLs, dHs, cLs, cHs = [], [], [], []
        for t in np.unique(tiles[fb]):
            m1 = fb & (tiles == t); m2 = pb & (tiles == t); m3 = pb2 & (tiles == t)
            if m1.sum() < 4 or m2.sum() < 4 or m3.sum() < 4:
                continue
            l1, l2, l3 = lab[m1].mean(0), lab[m2].mean(0), lab[m3].mean(0)
            dLs.append(abs(l1[0] - l2[0])); cLs.append(abs(l2[0] - l3[0]))
            def hue(l): return np.degrees(np.arctan2(l[2], l[1]))
            def dh(x, y):
                d = abs(hue(x) - hue(y)) % 360
                return min(d, 360 - d)
            if np.hypot(l1[1], l1[2]) > 8 and np.hypot(l2[1], l2[2]) > 8:
                dHs.append(dh(l1, l2)); cHs.append(dh(l2, l3))
        if not dLs:
            continue
        r = {'segments': len(dLs), 'seam_dL_p50': round(float(np.median(dLs)), 2), 'seam_dL_p90': round(float(np.percentile(dLs, 90)), 2),
             'plate_dL_p50': round(float(np.median(cLs)), 2), 'plate_dL_p90': round(float(np.percentile(cLs, 90)), 2)}
        if dHs:
            r.update({'seam_dhue_p50': round(float(np.median(dHs)), 2), 'seam_dhue_p90': round(float(np.percentile(dHs, 90)), 2),
                      'plate_dhue_p50': round(float(np.median(cHs)), 2), 'plate_dhue_p90': round(float(np.percentile(cHs, 90)), 2)})
        r['pass_L'] = r['seam_dL_p90'] <= max(r['plate_dL_p90'], 1.0)
        r['pass_hue'] = (r.get('seam_dhue_p90', 0) <= max(r.get('plate_dhue_p90', 0), 2.0))
        # the fill's own colour vs the plate band: the pale-grey / wrong-neighbour check
        fl = lab[fill & a]
        r['fill_mean_Lab'] = [round(float(v), 1) for v in fl.mean(0)]
        r['plate_band_mean_Lab'] = [round(float(v), 1) for v in lab[pb].mean(0)]
        res[n] = r
    return res


def main():
    G = {'G1_reassembly': {}, 'G1_rim': {}, 'G2_headroom': {}, 'G2b_seams': {}, 'G3_game_size': {}}
    rest_tiles = []
    head_rows = []
    for view in ('front', 'left', 'back', 'right'):
        res, rest, P, parts = g1(view)
        G['G1_reassembly'][view] = res
        wk = np.load(HERE + '_work_%s.npz' % ('left' if view == 'right' else view))
        band = wk['band'][:, ::-1] if view == 'right' else wk['band']
        S = P[..., 3] > 0
        hp = rim_hue(P, S, band); hr = rim_hue(rest, S, band)
        G['G1_rim'][view] = {'source_rim_hue_deg': round(hp[0], 1), 'shipped_rim_hue_deg': round(hr[0], 1), 'interior_hue_deg': round(hp[1], 1)}
        print(view, 'G1', res, G['G1_rim'][view])
        H, W = P.shape[:2]
        ck = checker(H, W)
        # rest contact row: plate | rest | diff x10 | layer map | parts on dark | parts on light
        diff = np.abs(rest[..., :3] - P[..., :3]).max(-1)
        diffimg = np.dstack([np.clip(diff * 10, 0, 255)] * 3)
        diffimg[~S] = 30
        vj = PJ['views'][view]
        cols = [(90, 90, 90), (255, 170, 0), (0, 140, 255), (0, 210, 120), (255, 0, 200), (255, 90, 90), (0, 255, 255)]
        cmap = np.full((H, W, 3), 30.0)
        for i, n in enumerate(vj['draw_order']):
            a = parts[n][..., 3:] / 255.0
            cmap = cmap * (1 - a) + np.array(cols[i % len(cols)]) * a
        # exploded parts: each part pushed away from the figure centre so fills show
        cx, cy = vj['root_plate_px'][0], vj['root_plate_px'][1] - 250
        def exploded(bg):
            can = np.dstack([bg, np.zeros((H, W))])
            can[..., 3] = 255
            out = np.dstack([bg.copy(), np.full((H, W), 255.0)])
            for n in vj['draw_order']:
                pj = vj['parts'][n]
                px, py = pj['pivot_plate_px']
                dx, dy = (px - cx) * 0.18, (py - cy) * 0.12
                if n == 'visor': dx, dy = dx, dy - 6
                out = over(out, xform(parts[n], shift(dx, dy)))
            return out[..., :3]
        row = [flat(P, ck), flat(rest, ck), diffimg, cmap, exploded(np.full((H, W, 3), 22.0)), exploded(np.full((H, W, 3), 238.0))]
        rest_tiles.append(np.concatenate([np.pad(r, ((0, 0), (0, 6), (0, 0)), constant_values=255) for r in row], 1))
        # headroom
        G['G2_headroom'][view] = {}
        tiles = []
        for label, pose in poses(view):
            comp = render(view, parts, pose)
            holes, cracks, hair = defects(comp, rest)
            # floor-line holes: within 4 px of the rest silhouette's lowest row in that column (the hem's soft AA floor edge)
            # a hole is FLOOR-LINE when the rest pose is transparent within 10 px straight below it (the hem's soft floor edge)
            empty = rest[..., 3] < 8
            floor = np.zeros((H, W), bool)
            for k in range(1, 11):
                floor[:-k] |= empty[k:]
            holes_floor = holes & floor
            holes_int = holes & ~floor
            # motion edge: dL* across each moved part's edge inside the figure, posed vs rest (rest = the art's own contrast there)
            edge_stats = {}
            for pn in pose:
                if pn == 'visor':
                    continue
                def edge_dl(img, lay):
                    la = color.rgb2lab(np.clip(img[..., :3], 0, 255) / 255)[..., 0]
                    pm = lay[..., 3] > 127
                    inside = ndimage.distance_transform_edt(img[..., 3] > 127) >= 4
                    din = ndimage.distance_transform_edt(pm); dout = ndimage.distance_transform_edt(~pm)
                    bi = pm & (din <= 3) & inside; bo = ~pm & (dout <= 3) & inside
                    tiles = (np.arange(H)[:, None] // 12) * 1000 + (np.arange(W)[None, :] // 12)
                    out = []
                    for t in np.unique(tiles[bi]):
                        m1 = bi & (tiles == t); m2 = bo & (tiles == t)
                        if m1.sum() >= 4 and m2.sum() >= 4:
                            out.append(abs(la[m1].mean() - la[m2].mean()))
                    return out
                I = np.array([[1, 0, 0], [0, 1, 0]], np.float64)
                posed_lay = xform(parts[pn], pose[pn]); rest_lay = parts[pn]
                ep, er = edge_dl(comp, posed_lay), edge_dl(rest, rest_lay)
                if ep and er:
                    # the plate's own local contrast near this part's rest edge: dL* over 4 px, within 16 px of the edge
                    Lp = ndimage.gaussian_filter(color.rgb2lab(P[..., :3] / 255)[..., 0], 1.0)
                    gm = np.hypot(ndimage.sobel(Lp, 0), ndimage.sobel(Lp, 1)) / 8.0 * 4.0
                    pm = rest_lay[..., 3] > 127
                    near = (ndimage.distance_transform_edt(~pm) <= 16) & (ndimage.distance_transform_edt(pm) <= 16)
                    near &= ndimage.distance_transform_edt(P[..., 3] > 127) >= 4
                    lc = float(np.percentile(gm[near], 90))
                    pp = float(np.percentile(ep, 90))
                    edge_stats[pn] = {'posed_edge_dL_p90': round(pp, 2), 'rest_cut_dL_p90': round(float(np.percentile(er, 90)), 2),
                                      'plate_local_contrast_dL_p90': round(lc, 2), 'outline_above_local_contrast': pp > lc}
            nc, mc = big_components(cracks)
            nh, mh = big_components(holes, 1)
            G['G2_headroom'][view][label] = {'holes_px': int(holes.sum()), 'holes_floor_line_px': int(holes_floor.sum()),
                                             'holes_interior_px': int(holes_int.sum()), 'largest_interior_hole_px': big_components(holes_int, 1)[1],
                                             'hole_components': nh, 'largest_hole_px': mh,
                                             'cracks_px': int(cracks.sum()), 'crack_components_ge6px': nc, 'largest_crack_px': mc,
                                             'hairline_px': int(hair.sum()), 'motion_edges': edge_stats}
            bg = np.zeros((H, W, 3)); bg[:] = (255, 0, 255)
            img = flat(comp, bg)
            img[holes] = (0, 255, 0); img[cracks] = (255, 255, 0); img[hair] = (0, 255, 255)
            t = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).resize((W // 2, H // 2), Image.LANCZOS)
            d = ImageDraw.Draw(t)
            d.rectangle([0, 0, W // 2, 12], fill=(0, 0, 0))
            d.text((2, 0), '%s %s h%d c%d l%d' % (view, label, holes.sum(), cracks.sum(), hair.sum()), fill=(255, 255, 255))
            tiles.append(np.asarray(t))
        head_rows.append(tiles)
        if view != 'right':
            G['G2b_seams'][view] = seam_stats(view)
    # contact-rest
    wmax = max(t.shape[1] for t in rest_tiles)
    img = np.concatenate([np.pad(t, ((0, 8), (0, wmax - t.shape[1]), (0, 0)), constant_values=255) for t in rest_tiles], 0)
    Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).save(HERE + 'contact-rest.png')
    # contact-headroom (one block per view, 8 tiles per row)
    blocks = []
    for tiles in head_rows:
        th, tw = max(t.shape[0] for t in tiles), max(t.shape[1] for t in tiles)
        tiles = [np.pad(t, ((0, th - t.shape[0]), (0, tw - t.shape[1] + 4), (0, 0)), constant_values=40) for t in tiles]
        while len(tiles) % 8:
            tiles.append(np.full_like(tiles[0], 40))
        rows = [np.concatenate(tiles[i:i + 8], 1) for i in range(0, len(tiles), 8)]
        blocks.append(np.concatenate([np.pad(r, ((0, 4), (0, 0), (0, 0)), constant_values=40) for r in rows], 0))
    wmax = max(b.shape[1] for b in blocks)
    img = np.concatenate([np.pad(b, ((0, 10), (0, wmax - b.shape[1]), (0, 0)), constant_values=40) for b in blocks], 0)
    Image.fromarray(img.astype(np.uint8)).save(HERE + 'contact-headroom.png')
    # G3 game size
    man = json.load(open(ROOT + 'assets/player/manifest.json'))
    box, ncol = man['box'], man['cols']
    sheet_for = {'front': 'D', 'left': None, 'back': 'U', 'right': None}
    # which walk sheet faces screen-right: decide by the visor side in frame 0
    def frame(d, f=0):
        im = np.asarray(Image.open(ROOT + 'assets/player/walk_%s.png' % d).convert('RGBA')).astype(np.float64)
        r, c = divmod(f, ncol)
        return im[r * box:(r + 1) * box, c * box:(c + 1) * box]
    def visor_x(t):
        lab = color.rgb2lab(t[..., :3] / 255)
        m = (t[..., 3] > 128) & (lab[..., 1] < -15) & (lab[..., 0] > 50)
        ys, xs = np.nonzero(t[..., 3] > 128)
        return (np.nonzero(m)[1].mean() - (xs.min() + xs.max()) / 2) if m.any() else 0
    vxL, vxR = visor_x(frame('L')), visor_x(frame('R'))
    sheet_for['left'] = 'R' if vxR > vxL else 'L'     # the left plate faces screen-right
    sheet_for['right'] = 'L' if sheet_for['left'] == 'R' else 'R'
    G['G3_game_size']['sheet_match'] = sheet_for
    G['G3_game_size']['visor_offset_px_in_sheet'] = {'L': round(float(vxL), 1), 'R': round(float(vxR), 1)}
    cells = []
    FH = 45
    for view in ('front', 'left', 'back', 'right'):
        _, rest, P, _ = g1(view)
        def fit(img):
            a = img[..., 3]
            ys, xs = np.nonzero(a > 8)
            crop = img[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
            h, w = crop.shape[:2]
            s = FH / h
            a_ = crop[..., 3:] / 255.0
            pm = np.dstack([crop[..., :3] * a_, crop[..., 3:]]).astype(np.float32)
            r = cv2.resize(pm, (max(1, int(round(w * s))), FH), interpolation=cv2.INTER_AREA)
            ra = r[..., 3:] / 255.0
            rgb = np.where(ra > 1e-6, r[..., :3] / np.maximum(ra, 1e-6), 0)
            return np.dstack([rgb, r[..., 3:]])
        ours = fit(rest)
        live = fit(frame(sheet_for[view], 0))
        G['G3_game_size'][view] = {'ours_wh': [ours.shape[1], ours.shape[0]], 'live_wh': [live.shape[1], live.shape[0]]}
        for bgc in (34.0, 150.0):
            bg1 = np.full((FH + 6, 60, 3), bgc)
            for k, im in enumerate((ours, live)):
                c = bg1.copy()
                x0 = (60 - im.shape[1]) // 2
                sub = c[3:3 + FH, x0:x0 + im.shape[1]]
                c[3:3 + FH, x0:x0 + im.shape[1]] = flat(im, sub)
                cells.append((view, bgc, k, c))
    # layout: per view a 2x2 (ours|live) x (dark|mid) block at 1x and 4x
    blocks1 = []
    for view in ('front', 'left', 'back', 'right'):
        vc = [c for c in cells if c[0] == view]
        top = np.concatenate([vc[0][3], vc[1][3]], 1)
        bot = np.concatenate([vc[2][3], vc[3][3]], 1)
        blocks1.append(np.concatenate([top, bot], 0))
    one = np.concatenate([np.pad(b, ((0, 0), (0, 4), (0, 0)), constant_values=255) for b in blocks1], 1)
    four = cv2.resize(one.astype(np.uint8), (one.shape[1] * 4, one.shape[0] * 4), interpolation=cv2.INTER_NEAREST)
    lab_strip = Image.new('RGB', (four.shape[1], 20), (255, 255, 255))
    ImageDraw.Draw(lab_strip).text((4, 4), 'per view: [ours rest | live walk frame 0] top = dark bg, bottom = mid bg.  views: front(D) | left(%s) | back(U) | right(%s).  45 px tall, shown 4x nearest; 1x strip below' % (sheet_for['left'], sheet_for['right']), fill=(0, 0, 0))
    onepad = np.pad(one, ((0, 0), (0, four.shape[1] - one.shape[1]), (0, 0)), constant_values=255)
    img = np.concatenate([np.asarray(lab_strip), four, np.full((10, four.shape[1], 3), 255), onepad], 0)
    Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).save(HERE + 'contact-45px.png')
    json.dump(G, open(HERE + 'gates.json', 'w'), indent=1)
    for v, d in G['G2_headroom'].items():
        print(v, ' '.join('%s:%d(%d)/%d(%d)/%d' % (k, x['holes_px'], x['largest_hole_px'], x['cracks_px'], x['largest_crack_px'], x['hairline_px']) for k, x in d.items()))
    print(json.dumps(G['G2b_seams'], indent=0))


if __name__ == '__main__':
    main()
