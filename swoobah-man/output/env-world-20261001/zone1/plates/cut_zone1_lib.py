"""Shared helpers for the zone-1 cut (plateotty, 2026-10-01). Pure numpy/scipy/PIL.
Plate space = characterpacman/board-plate-XL.png (2752x1536)."""
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
from skimage import color as skcolor

PLATE = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/characterpacman/board-plate-XL.png'
ZONE = (1790, 56, 2440, 950)


def load_plate():
    return np.asarray(Image.open(PLATE).convert('RGB')).astype(np.float32) / 255.0


def hsl(rgb):
    """rgb float 0-1 (H,W,3) -> H in degrees, S, L (HSL as in tools/map-grade.py)."""
    mx = rgb.max(-1); mn = rgb.min(-1); L = (mx + mn) / 2
    d = mx - mn
    S = np.where(d < 1e-6, 0, d / (1 - np.abs(2 * L - 1) + 1e-6))
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    H = np.zeros_like(mx)
    m = d > 1e-6
    hr = ((g - b) / (d + 1e-9)) % 6; hg = (b - r) / (d + 1e-9) + 2; hb = (r - g) / (d + 1e-9) + 4
    H = np.where(mx == r, hr, np.where(mx == g, hg, hb)) * 60
    H = np.where(m, H % 360, 0)
    return H, S, L


def lava_stencil(rgb):
    H, S, L = hsl(rgb)
    st = ((H <= 45) | (H >= 340)) & (S >= 0.45) & (L >= 0.20)
    st = ndi.binary_opening(st, iterations=2)
    return st


def disk(r):
    y, x = np.ogrid[-r:r + 1, -r:r + 1]
    return (x * x + y * y) <= r * r


def feather(mask_bool, px):
    """binary -> float alpha with a ~px soft edge (gaussian on the binary, centred at 0.5)."""
    a = ndi.gaussian_filter(mask_bool.astype(np.float32), px * 0.6)
    return np.clip(a, 0, 1)


def largest_cc(m):
    lab, n = ndi.label(m)
    if n == 0:
        return m
    sz = ndi.sum(m, lab, range(1, n + 1))
    return lab == (1 + int(np.argmax(sz)))


# --------------------------------------------------------------------------------------
# Exemplar-based inpainting (Criminisi 2004, greedy): continues structure (veins, cobble joints,
# wall ridges) from the surrounding texture instead of blurring. Source pixels are restricted
# to `source` (same material) so lava never fills stone and stone never fills wall.
# --------------------------------------------------------------------------------------
def inpaint_exemplar(img, hole, source, patch=11, search=60, rng=None):
    """img (H,W,3) float, hole bool (to fill), source bool (allowed source material, known).
    Returns filled image. Works on the full array given (pass a crop)."""
    img = img.copy()
    H, W = hole.shape
    hp = patch // 2
    filled = ~hole
    conf = filled.astype(np.float32)
    src_ok = source & ~hole
    # patches fully inside valid source
    src_full = ndi.minimum_filter(src_ok.astype(np.uint8), size=patch, mode='constant', cval=0).astype(bool)
    src_full[:hp, :] = False; src_full[-hp:, :] = False; src_full[:, :hp] = False; src_full[:, -hp:] = False
    sy, sx = np.nonzero(src_full)
    if len(sy) == 0:
        raise RuntimeError('no source patches')
    # precompute source patches (N, patch, patch, 3)
    win = np.lib.stride_tricks.sliding_window_view(img, (patch, patch), axis=(0, 1))  # (H-p+1, W-p+1, 3, p, p)
    src_patches = win[sy - hp, sx - hp]  # (N,3,p,p)
    src_patches = np.transpose(src_patches, (0, 2, 3, 1)).reshape(len(sy), -1, 3)
    gray = img.mean(-1)
    steps = 0
    while True:
        front = hole & ndi.binary_dilation(filled, structure=disk(1))
        fy, fx = np.nonzero(front)
        if len(fy) == 0:
            break
        # priority = confidence * data (isophote strength)
        gy = ndi.sobel(gray * filled, axis=0); gx = ndi.sobel(gray * filled, axis=1)
        ny = ndi.sobel(hole.astype(np.float32), axis=0); nx = ndi.sobel(hole.astype(np.float32), axis=1)
        nn = np.hypot(nx, ny) + 1e-6
        data = np.abs(-gy * nx / nn + gx * ny / nn) + 1e-3
        cf = ndi.uniform_filter(conf, patch, mode='constant')
        pr = cf[fy, fx] * data[fy, fx]
        # restrict to pixels whose patch fits in the image
        okb = (fy >= hp) & (fy < H - hp) & (fx >= hp) & (fx < W - hp)
        pr = np.where(okb, pr, -1)
        k = int(np.argmax(pr)); py, px = fy[k], fx[k]
        tp = img[py - hp:py + hp + 1, px - hp:px + hp + 1].reshape(-1, 3)
        tm = filled[py - hp:py + hp + 1, px - hp:px + hp + 1].reshape(-1)
        # candidates within search radius
        sel = (np.abs(sy - py) <= search) & (np.abs(sx - px) <= search)
        if sel.sum() < 20:
            sel = np.ones_like(sel)
        cand = src_patches[sel]
        diff = (cand[:, tm, :] - tp[tm][None]) ** 2
        ssd = diff.sum((1, 2)) / max(1, tm.sum())
        j = int(np.argmin(ssd))
        best = cand[j].reshape(patch, patch, 3)
        blk = img[py - hp:py + hp + 1, px - hp:px + hp + 1]
        bm = ~filled[py - hp:py + hp + 1, px - hp:px + hp + 1]
        blk[bm] = best[bm]
        conf_val = cf[py, px]
        conf[py - hp:py + hp + 1, px - hp:px + hp + 1][bm] = conf_val
        filled[py - hp:py + hp + 1, px - hp:px + hp + 1] = True
        hole[py - hp:py + hp + 1, px - hp:px + hp + 1] = False
        gray[py - hp:py + hp + 1, px - hp:px + hp + 1] = blk.mean(-1)
        steps += 1
        if steps > 100000:
            raise RuntimeError('runaway')
    return img


def save_rgba(path, rgb, a, bbox):
    """rgb float (H,W,3) full-plate crop + alpha float; bbox (x0,y0,x1,y1) in plate px. Straight alpha;
    RGB under alpha==0 is bleed-filled from the nearest opaque pixel (no key colour in transparent RGB)."""
    x0, y0, x1, y1 = bbox
    sub = rgb[y0:y1, x0:x1]; al = a[y0:y1, x0:x1]
    # bleed: nearest-opaque fill of RGB where alpha<0.02
    opaque = al > 0.02
    if (~opaque).any() and opaque.any():
        idx = ndi.distance_transform_edt(~opaque, return_distances=False, return_indices=True)
        sub = sub[idx[0], idx[1]]
    out = np.concatenate([np.clip(sub, 0, 1), al[..., None]], -1)
    Image.fromarray((out * 255 + 0.5).astype(np.uint8), 'RGBA').save(path)


def tight_bbox(a, pad, thr=1 / 255):
    ys, xs = np.nonzero(a > thr)
    return (int(xs.min()) - pad, int(ys.min()) - pad, int(xs.max()) + 1 + pad, int(ys.max()) + 1 + pad)


# --------------------------------------------------------------------------------------
# Structure-continuing fills (replace the patch synthesis, which went blocky on long strokes)
# --------------------------------------------------------------------------------------
def _nconv(v, w, sigma):
    num = ndi.gaussian_filter(v * w, sigma); den = ndi.gaussian_filter(w, sigma) + 1e-6
    return num / den


def lowfreq_correct(img, clone, hole, ring, sigma=10):
    """add the smoothed (plate - clone) difference measured on the ring into the hole: removes a
    hidden-fill hue/level error while keeping the clone's structure."""
    w = ring.astype(np.float32)
    corr = np.stack([_nconv(img[..., c] - clone[..., c], w, sigma) for c in range(3)], -1)
    out = clone.copy(); out[hole] = np.clip(clone[hole] + corr[hole], 0, 1)
    return out


def shift_clone(img, hole, source, ring_w=6, max_shift=70, step=2, exclude=None, min_valid=0.85):
    """fill `hole` by copying img shifted by the (dx,dy) whose ring (band around the hole) matches
    best; at least `min_valid` of the shifted hole must lie in `source` (same material, known); the
    few invalid pixels are filled from the nearest valid filled pixel. Returns (filled, (dx,dy), ring_rms, residual_px)."""
    H, W = hole.shape
    ring = ndi.binary_dilation(hole, structure=disk(ring_w)) & ~hole & source
    hy, hx = np.nonzero(hole); ry, rx = np.nonzero(ring)
    src_ok = source & ~ndi.binary_dilation(hole, structure=disk(2))
    if exclude is not None:
        src_ok &= ~exclude
    pad = max_shift + 2
    src_pad = np.pad(src_ok, pad, constant_values=False)
    img_pad = np.pad(img, ((pad, pad), (pad, pad), (0, 0)), mode='edge')

    def score(dx, dy):
        v = src_pad[hy + dy + pad, hx + dx + pad].mean()
        if v < min_valid:
            return None
        ty, tx = ry + dy + pad, rx + dx + pad
        valid = src_pad[ty, tx]
        if valid.sum() < 0.6 * len(ry):
            return None
        d = img[ry, rx] - img_pad[ty, tx]
        e = float((d[valid] ** 2).mean())
        return e + 0.02 * (1 - v), v
    best = None
    for dy in range(-max_shift, max_shift + 1, step):
        for dx in range(-max_shift, max_shift + 1, step):
            if dx == 0 and dy == 0:
                continue
            r = score(dx, dy)
            if r and (best is None or r[0] < best[0]):
                best = (r[0], dx, dy, r[1])
    if best is None:
        raise RuntimeError('no valid shift')
    e0, bx, by, _ = best
    for dy in range(by - step + 1, by + step):
        for dx in range(bx - step + 1, bx + step):
            r = score(dx, dy)
            if r and r[0] < best[0]:
                best = (r[0], dx, dy, r[1])
    e, dx, dy, v = best
    out = img.copy()
    srcv = src_pad[hy + dy + pad, hx + dx + pad]
    out[hy, hx] = img_pad[hy + dy + pad, hx + dx + pad]
    residual = np.zeros_like(hole); residual[hy[~srcv], hx[~srcv]] = True
    if residual.any():
        good = ~hole | (hole & ~residual)
        good &= source | (hole & ~residual)
        idx = ndi.distance_transform_edt(~good, return_distances=False, return_indices=True)
        out[residual] = out[idx[0], idx[1]][residual]
    out = lowfreq_correct(img, out, hole, ring)
    return out, (dx, dy), float(np.sqrt(max(e, 0))), int(residual.sum())


def stroke_fill(img, hole, known, sigma=6, prop_sigma=18, max_t=260):
    """fill `hole` by sampling the plate on both sides along the local stroke direction (structure
    tensor of the known wall), blended by distance: long painted ridges continue straight through."""
    H, W = hole.shape
    g = img.mean(-1)
    kw = (known & ~hole).astype(np.float32)
    gx = ndi.sobel(g, axis=1); gy = ndi.sobel(g, axis=0)
    Jxx = _nconv(gx * gx, kw, sigma); Jyy = _nconv(gy * gy, kw, sigma); Jxy = _nconv(gx * gy, kw, sigma)
    # gradient orientation (double angle); stroke direction is perpendicular
    c2 = Jxx - Jyy; s2 = 2 * Jxy
    coh = np.sqrt(c2 ** 2 + s2 ** 2) + 1e-9
    c2n, s2n = c2 / coh, s2 / coh
    w = kw * np.minimum(1.0, coh / (np.percentile(coh[known & ~hole], 60) + 1e-9))
    c2p = _nconv(c2n, w, prop_sigma); s2p = _nconv(s2n, w, prop_sigma)
    c2f = _nconv(c2n, w, prop_sigma * 3); s2f = _nconv(s2n, w, prop_sigma * 3)
    m = np.hypot(c2p, s2p) < 0.15
    c2p = np.where(m, c2f, c2p); s2p = np.where(m, s2f, s2p)
    theta = 0.5 * np.arctan2(s2p, c2p) + np.pi / 2  # stroke direction
    dxv, dyv = np.cos(theta), np.sin(theta)
    out = img.copy()
    hy, hx = np.nonzero(hole)
    ok_known = known & ~hole
    for py, px in zip(hy, hx):
        dx, dy = dxv[py, px], dyv[py, px]
        acc = []; 
        for sgn in (1, -1):
            for t in range(1, max_t):
                x = px + sgn * dx * t; y = py + sgn * dy * t
                xi, yi = int(round(x)), int(round(y))
                if xi < 0 or yi < 0 or xi >= W or yi >= H:
                    break
                if ok_known[yi, xi]:
                    # average 3 px further along to avoid sampling the exact edge pixel
                    x2, y2 = int(round(x + sgn * dx * 2)), int(round(y + sgn * dy * 2))
                    if 0 <= x2 < W and 0 <= y2 < H and ok_known[y2, x2]:
                        v = 0.5 * (img[yi, xi] + img[y2, x2])
                    else:
                        v = img[yi, xi]
                    acc.append((t, v)); break
        if len(acc) == 2:
            (t1, v1), (t2, v2) = acc
            out[py, px] = (v1 * t2 + v2 * t1) / (t1 + t2)
        elif len(acc) == 1:
            out[py, px] = acc[0][1]
    return out


def wall_fill(rgb, st, orange, box_plate=(2285, 40, 2425, 262), crop=(2050, 0, 2500, 330), bloom_px=8,
              haze_thr=0.055, min_valid=0.97, halo_cap=0.3):
    """ST2: remove the baked plume + the F-B footprint from the wall. hole = dense haze (min-channel excess
    over the local wall baseline, thin ridge highlights rejected) + mushrooms dilated bloom_px; filled by a
    shift clone of the same wall band (ridges continue), then a mild de-haze (alpha <= halo_cap) in a halo
    outside the hole for the faint residual wash. Returns (clean_full_plate, hole_full, info)."""
    x0, y0, x1, y1 = crop
    sub = rgb[y0:y1, x0:x1]
    stl = (st & ~ndi.binary_dilation(orange, structure=disk(3)))[y0:y1, x0:x1]
    orl = orange[y0:y1, x0:x1]
    yy, xx = np.mgrid[0:sub.shape[0], 0:sub.shape[1]]
    wall = (~stl) & (yy + y0 < 262)
    bl = ndi.binary_dilation(orl, structure=disk(bloom_px))
    mn = sub.min(-1)
    w = (wall & ~ndi.binary_dilation(bl, structure=disk(6))).astype(np.float32)
    base = ndi.gaussian_filter(mn * w, 30) / (ndi.gaussian_filter(w, 30) + 1e-6)
    excess = ndi.gaussian_filter(mn, 4) - base
    box = np.zeros_like(wall); box[box_plate[1] - y0:box_plate[3] - y0, box_plate[0] - x0:box_plate[2] - x0] = True
    haze = (excess > haze_thr) & box & wall
    haze = ndi.binary_opening(haze, structure=disk(4))
    lab2, n2 = ndi.label(haze | (bl & box))
    sz = ndi.sum(haze | (bl & box), lab2, range(1, n2 + 1))
    haze = np.isin(lab2, [i + 1 for i, v in enumerate(sz) if v > 300])
    haze = ndi.binary_closing(haze, structure=disk(8))
    haze = ndi.binary_dilation(haze, structure=disk(3)) & wall
    hole = (haze | bl) & wall
    src = wall & ~ndi.binary_dilation(hole, structure=disk(4))
    try:
        out, shift, rms, res = shift_clone(sub, hole, src, ring_w=8, max_shift=230, step=4, min_valid=min_valid)
    except RuntimeError:
        out, shift, rms, res = shift_clone(sub, hole, src, ring_w=8, max_shift=230, step=4, min_valid=0.93)
    c = np.array([0.85, 0.55, 0.46])
    a_est = np.clip(excess / (c.min() - base + 1e-6), 0, 1)
    halo = ndi.gaussian_filter((ndi.binary_dilation(hole, structure=disk(25)) & ~hole & box).astype(np.float32), 6)
    a = np.minimum(a_est, halo_cap) * halo * (~hole) * (~stl)
    out = np.clip((out - a[..., None] * c) / (1 - a[..., None]), 0, 1)
    clean = rgb.copy(); clean[y0:y1, x0:x1] = out
    hole_full = np.zeros(st.shape, bool); hole_full[y0:y1, x0:x1] = hole
    alpha_full = np.zeros(st.shape, np.float32); alpha_full[y0:y1, x0:x1] = np.maximum(hole.astype(np.float32), np.clip(a / max(halo_cap, 1e-6), 0, 1) * 0.999)
    return clean, hole_full, alpha_full, {"shift": list(shift), "ring_rms": round(float(rms), 4), "residual_px": int(res), "hole_px": int(hole.sum())}
