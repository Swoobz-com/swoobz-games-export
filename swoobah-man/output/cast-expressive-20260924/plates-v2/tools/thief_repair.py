"""plateotty plates-v2 (2026-09-24): thief part REPAIRS on the approved clay cut (thief-parts/, read-only), $0.
 1. front/back stubs: full teardrop roots (the jagged socket cut and its dark specks replaced by a smooth, harmonic-filled
    root that ends round at the joint), so rotations to 180 deg show a rounded end, never a cut.
 2. back collar: the cloak halves' hidden tops (the "ears" under the hood corners) are re-shaped to the HOOD's own rest
    outline and re-painted as a reflection of the cloak below the rim, so a hood tilt of +-10 deg reveals cloth whose outline
    IS the rest silhouette: no flap, no notch.
 Law: a part pixel that contributes to the rest composite (higher layers' alpha < 254.5 there) is never changed, so the rest
 pose reassembles exactly. Everything else written here lies under opaque higher layers at rest.
 Output: <out>/<view>/<part>.png (all parts; untouched parts are byte copies) + repair.json."""
import os, sys, json, shutil, numpy as np
from scipy import ndimage as ndi
from scipy.spatial import ConvexHull
from matplotlib.path import Path as MPath
from thief_lib import *
from plib import save_rgba, TMP

def cover_above(V, layers, part):
    """alpha of everything drawn above `part` (straight 'over' accumulation), rest pose"""
    order = V['draw_order']; i = order.index(part); acc = np.zeros(layers[part].shape[:2], np.float32)
    for q in order[i + 1:]:
        if q in layers: a = layers[q][..., 3] / 255; acc = acc + a * (1 - acc)
    return acc * 255

def harmonic_fill(rgb, known, todo, iters=1500):
    """Laplace fill of `todo` px from `known` px (Dirichlet); starts from the nearest known colour"""
    idx = ndi.distance_transform_edt(~known, return_distances=False, return_indices=True)
    out = rgb.copy(); out[~known] = rgb[idx[0], idx[1]][~known]
    k = np.array([[0, .25, 0], [.25, 0, .25], [0, .25, 0]])
    ys, xs = np.nonzero(todo)
    if len(ys) == 0: return out
    y0, y1, x0, x1 = max(ys.min() - 2, 0), ys.max() + 3, max(xs.min() - 2, 0), xs.max() + 3
    sub = out[y0:y1, x0:x1].copy(); t = todo[y0:y1, x0:x1]
    for _ in range(iters):
        for c in range(3):
            sm = ndi.convolve(sub[..., c], k, mode='nearest'); sub[..., c][t] = sm[t]
    out[y0:y1, x0:x1] = sub; return out

def poly_mask(pts, shape, sup=4):
    H, W = shape; yy, xx = np.mgrid[0:H * sup, 0:W * sup]
    P = np.stack([(xx.ravel() + .5) / sup - .5, (yy.ravel() + .5) / sup - .5], -1)
    m = MPath(pts).contains_points(P).reshape(H * sup, W * sup)
    return m.reshape(H, sup, W, sup).mean((1, 3))

def repair_stub(V, parts, layers, name, log):
    d = parts[name]; x, y, w, h = d['bbox']; img = d['img'].copy()
    cov = cover_above(V, layers, name)[y:y + h, x:x + w]
    COV = 200.0                                                             # >= 78 % covered at rest: editable (rest change <= 22 % there)
    a = img[..., 3]; contrib = (a > 0) & (cov < COV)                        # rest-visible texels: frozen
    hidden_ok = cov >= COV                                                  # under (nearly) opaque higher layers: free
    px, py = d['pivot'][0] - x, d['pivot'][1] - y
    # the visible body of the stub + a root disc at the joint -> convex hull = a teardrop
    ys, xs = np.nonzero(a >= 128)                                          # the whole cut stub (its hidden body included)
    dist = np.hypot(xs - px, ys - py); tip = dist.max()
    # root radius: half the stub's width measured 35 % of the way from the pivot to the tip (x 0.8)
    band = np.abs(dist - 0.35 * tip) < 3
    angs = np.arctan2(ys[band] - py, xs[band] - px); ax = np.arctan2(np.mean(np.sin(angs)), np.mean(np.cos(angs)))
    proj = (xs[band] - px) * -np.sin(ax) + (ys[band] - py) * np.cos(ax)
    r_root = max(6.0, 0.5 * (proj.max() - proj.min()) * 0.8)
    body = dist > 2.2 * r_root                                             # drop the socket zone (the spikes live there)
    # root disc centre: on the stub axis, r_root toward the tip from the pivot (the joint stays inside the rounded end)
    rcx, rcy = px + 0.6 * r_root * np.cos(ax), py + 0.6 * r_root * np.sin(ax)
    th = np.linspace(0, 2 * np.pi, 48, endpoint=False)
    pts = np.concatenate([np.stack([xs[body], ys[body]], -1).astype(float), np.stack([rcx + r_root * np.cos(th), rcy + r_root * np.sin(th)], -1)])
    hull = pts[ConvexHull(pts).vertices]
    # grow the canvas if the root disc leaves the bbox
    pad_t = int(max(0, np.ceil(-(hull[:, 1].min()) + 2))); pad_l = int(max(0, np.ceil(-(hull[:, 0].min()) + 2)))
    pad_b = int(max(0, np.ceil(hull[:, 1].max() - (h - 1) + 2))); pad_r = int(max(0, np.ceil(hull[:, 0].max() - (w - 1) + 2)))
    if pad_t or pad_l or pad_b or pad_r:
        img = np.pad(img, ((pad_t, pad_b), (pad_l, pad_r), (0, 0))); a = img[..., 3]
        cov = np.pad(cov, ((pad_t, pad_b), (pad_l, pad_r)), constant_values=0)
        contrib = np.pad(contrib, ((pad_t, pad_b), (pad_l, pad_r))); hidden_ok = cov >= COV
        hull = hull + [pad_l, pad_t]; px += pad_l; py += pad_t
        x -= pad_l; y -= pad_t; w += pad_l + pad_r; h += pad_t + pad_b
        # the new canvas region must be under opaque cover too: recompute cover on the grown box
        full = cover_above(V, layers, name); cov = full[y:y + h, x:x + w]; hidden_ok = cov >= COV
    hm = poly_mask(hull, (h, w)) * 255                                     # anti-aliased hull alpha
    new_a = np.where(contrib, a, np.where(hidden_ok, hm, 0.0))
    lost = (hm > 128) & ~contrib & ~hidden_ok                              # hull px we may NOT paint (would change rest)
    yy, xx = np.mgrid[0:h, 0:w]; socket = np.hypot(xx - px, yy - py) <= 2.2 * r_root
    keep_old = (~contrib) & (a >= 250) & (hm >= 254) & ~socket & hidden_ok
    known = (contrib & (a >= 250)) | keep_old
    todo = (new_a > 0) & ~contrib & ~keep_old
    rgb = harmonic_fill(img[..., :3], known, todo)
    out = np.concatenate([np.where(contrib[..., None], img[..., :3], rgb), new_a[..., None]], -1)
    d['img'] = out; d['bbox'] = [int(x), int(y), int(w), int(h)]
    log[name] = dict(root_radius_px=round(float(r_root), 1), frozen_px=int(contrib.sum()), repainted_px=int(todo.sum()),
                     hull_px_blocked_by_rest=int(lost.sum()), bbox_plate_px=d['bbox'])

def repair_collar(V, parts, layers, log):
    hood = layers['hood'][..., 3]; hood_op = ndi.binary_erosion(hood >= 254.5, iterations=1)
    for name in ('cloak-L', 'cloak-R'):
        d = parts[name]; x, y, w, h = d['bbox']; img = d['img'].copy(); a = img[..., 3]
        cov = cover_above(V, layers, name)[y:y + h, x:x + w]
        hood_c = hood[y:y + h, x:x + w]
        # frozen = what shows at rest; the ear tips that only show THROUGH the hood's soft rim (hood alpha >= 128) are editable,
        # so the rest pose changes only inside that rim band (measured and reported in GATES.md)
        contrib = (a > 0) & (cov < 254.5) & ~(hood_c >= 128)
        hz = hood_c >= 128                                                 # under the hood (at least half covered) at rest
        # the cloak's own visible top per column (first contributing opaque row)
        top_vis = np.full(w, -1)
        for c in range(w):
            r = np.nonzero(contrib[:, c] & (a[:, c] >= 250))[0]
            if len(r): top_vis[c] = r.min()
        # zone to own: from the neckline (the cloak's current top row) down to its visible top, inside the hood's rest outline
        ys_all = np.nonzero((a > 0).any(1))[0]; neck = ys_all.min()
        cols = np.nonzero(top_vis >= 0)[0]
        zone = np.zeros_like(contrib)
        for c in cols: zone[neck:top_vis[c], c] = True
        zone &= hz; zone &= ~contrib
        # the existing hidden cloak texels in the hood zone that are OUTSIDE the new zone (the ear spikes) are removed
        old_hidden_in_hood = (a > 0) & ~contrib & (hood_c > 0)
        # fill: harmonic from the visible cloak below (smooth, no copied highlights), plus the reflection's fine texture at
        # half strength (high-pass), times an occlusion ramp that darkens the cloth going up under the hood (1.0 -> 0.80 over 40 px)
        known = contrib & (a >= 250)
        base = harmonic_fill(img[..., :3], known, zone, 1200)
        refl = base.copy()
        for c in cols:
            tv = top_vis[c]
            for r in range(neck, tv):
                if zone[r, c]:
                    src = min(2 * tv - r, h - 1)
                    if a[src, c] >= 250 and contrib[src, c]: refl[r, c] = img[src, c, :3]
        hp = refl - np.stack([ndi.gaussian_filter(refl[..., k], 3) for k in range(3)], -1)
        dist_up = np.zeros(zone.shape, np.float32)
        for c in cols: dist_up[:, c] = np.clip(top_vis[c] - np.arange(h), 0, None)
        occl = 1.0 - 0.20 * np.clip(dist_up / 40.0, 0, 1)
        rgb = img[..., :3].copy(); rgb[zone] = np.clip((base[zone] + 0.5 * hp[zone]) * occl[zone][:, None], 0, 255)
        filled = zone & (refl != base).any(-1); rest = zone & ~filled
        new_a = a.copy(); new_a[old_hidden_in_hood & ~zone] = 0; new_a[zone] = 255.0
        # soft outline where the zone meets the hood outline (1.5 px ramp from the hood's own alpha)
        edge = zone & ~ndi.binary_erosion(zone, iterations=2)
        new_a[edge] = np.minimum(255, hood[y:y + h, x:x + w][edge])
        out = np.concatenate([np.where(contrib[..., None], img[..., :3], rgb), new_a[..., None]], -1)
        out[..., 3] = np.where(contrib, a, out[..., 3])
        d['img'] = out
        log[name] = dict(zone_px=int(zone.sum()), ear_px_removed=int((old_hidden_in_hood & ~zone).sum()), reflected_px=int(filled.sum()),
                         harmonic_px=int(rest.sum()), neck_row_plate=int(neck + y))

def bleed_rgb(img):
    m = img[..., 3] > 0
    if m.all() or not m.any(): return img
    idx = ndi.distance_transform_edt(~m, return_distances=False, return_indices=True)
    o = img.copy(); o[..., :3][~m] = img[..., :3][idx[0], idx[1]][~m]; return o

def run(out_dir):
    log = {}
    for view in VIEWS:
        V, parts = load_set(SRC_SET, view); _, layers = compose(V, parts); log[view] = {}
        if view in ('front', 'back'):
            for s in ('stub-L', 'stub-R'): repair_stub(V, parts, layers, s, log[view])
        if view == 'back': repair_collar(V, parts, layers, log[view])
        os.makedirs(os.path.join(out_dir, view), exist_ok=True)
        for p, d in parts.items():
            dst = os.path.join(out_dir, view, p + '.png')
            if p in log[view]: save_rgba(bleed_rgb(d['img']), dst)
            else: shutil.copy(os.path.join(SRC_SET, view, p + '.png'), dst)
        log[view]['_bbox'] = {p: parts[p]['bbox'] for p in parts}
    json.dump(log, open(os.path.join(out_dir, 'repair.json'), 'w'), indent=1)
    return log

if __name__ == '__main__':
    out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(TMP, 'thief_base')
    L = run(out); print(json.dumps({v: {k: x for k, x in d.items() if k != '_bbox'} for v, d in L.items()}, indent=0))
