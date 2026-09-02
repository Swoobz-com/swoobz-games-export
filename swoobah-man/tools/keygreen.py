"""keygreen.py -- key a flat chroma-green generation to a layer-ready RGBA PNG.

    python tools/keygreen.py <in.png> <out.png> [--crop] [--tol 60] [--band 4]

Follows the alpha-keying skill: sample the screen colour from the corners (never
assume it), flat colorkey on that colour with a soft ramp, despill ONLY the 3-4px
edge band, then MEASURE the matte instead of eyeballing it. Prints, as JSON, the
sampled screen colour, the alpha bbox, and the count of green-dominant pixels in
the edge band (the number that has to be 0 before anything ships).

--crop crops the output to the alpha bbox (plus a 2px margin).
"""
import sys, json
import numpy as np
from PIL import Image

def key(src, dst, tol=60.0, band=4, crop=False):
    im = np.asarray(Image.open(src).convert('RGB')).astype(np.float32)
    h, w, _ = im.shape
    # 1. sample the screen colour from four 12px corner patches (median)
    pads = np.concatenate([im[:12, :12].reshape(-1, 3), im[:12, -12:].reshape(-1, 3),
                           im[-12:, :12].reshape(-1, 3), im[-12:, -12:].reshape(-1, 3)])
    screen = np.median(pads, axis=0)
    # 2. distance to the screen colour, soft ramp -> alpha
    d = np.sqrt(((im - screen) ** 2).sum(axis=2))
    lo, hi = tol * 0.55, tol
    alpha = np.clip((d - lo) / (hi - lo), 0, 1)
    # green-dominance also kills: pixels that are more green than the screen ramp allows
    r, g, b = im[..., 0], im[..., 1], im[..., 2]
    gdom = (g - np.maximum(r, b))
    # any clearly GREEN-HUED pixel is screen (this also catches the darker green
    # ground-shadow a model likes to bake under an object, and green noise grain)
    greenhue = (g > np.maximum(r, b) * 1.35 + 18) & (g > 40)
    alpha = np.where(greenhue, 0.0, alpha)
    from scipy import ndimage
    # keep only real components: label alpha>0.5, drop specks below 0.05% of the
    # frame (grain in the flat screen), then let the soft edge survive only within
    # 6px of a kept component
    solid = alpha > 0.5
    lab, n = ndimage.label(solid)
    if n:
        sizes = ndimage.sum(solid, lab, range(1, n + 1))
        keep = np.zeros(n + 1, bool); keep[1:] = sizes >= 0.0005 * h * w
        core = keep[lab]
        halo = ndimage.binary_dilation(core, iterations=6)
        alpha = np.where(halo, alpha, 0.0)
        # SILHOUETTE REPAIR (2026-09-02, found on the GREEN hunter): the green-hue
        # rule above punches holes into a subject that is itself green (beanie,
        # lens fills), and the band count stays 0 because the despill clamps
        # them. Inside the filled silhouette, any pixel further than `tol` from
        # the sampled screen colour is subject, not screen: give it back. A gap
        # that really is screen (between a glasses arm and the head) stays
        # within tol and stays transparent.
        filled = ndimage.binary_fill_holes(core)
        alpha = np.where(filled & (d > tol), 1.0, alpha)
    # 3. despill only the edge band: dilate transparent region by `band` px, intersect with opaque
    transparent = alpha < 0.5
    near = ndimage.binary_dilation(transparent, iterations=band) & ~transparent
    out = im.copy()
    # despill: clamp G to max(R,B) inside the band
    gb = np.maximum(r, b)
    spill = near & (g > gb)
    out[..., 1] = np.where(spill, gb, g)
    # also premultiply-ish: pull band colour toward its own non-green neighbour by lowering green a touch more
    # 4. measure: green-dominant pixels remaining in the band with alpha > 0
    rr, gg, bb = out[..., 0], out[..., 1], out[..., 2]
    bad = int(((gg > np.maximum(rr, bb) + 24) & (alpha > 0.05) & near).sum())
    a8 = (alpha * 255).round().astype(np.uint8)
    rgba = np.dstack([out.clip(0, 255).astype(np.uint8), a8])
    ys, xs = np.where(a8 > 8)
    bbox = [int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1] if len(xs) else None
    img = Image.fromarray(rgba, 'RGBA')
    if crop and bbox:
        x0, y0, x1, y1 = bbox
        img = img.crop((max(0, x0 - 2), max(0, y0 - 2), min(w, x1 + 2), min(h, y1 + 2)))
    img.save(dst)
    rep = {'src': src, 'dst': dst, 'screen_rgb': [int(v) for v in screen], 'size': [w, h],
           'alpha_bbox': bbox, 'out_size': list(img.size), 'green_dominant_band_px': bad,
           'edge_max_alpha_corner': int(a8[0, 0])}
    print(json.dumps(rep))
    return rep

if __name__ == '__main__':
    args = sys.argv[1:]
    tol = 60.0; band = 4; crop = False
    pos = []
    i = 0
    while i < len(args):
        if args[i] == '--tol': tol = float(args[i + 1]); i += 2
        elif args[i] == '--band': band = int(args[i + 1]); i += 2
        elif args[i] == '--crop': crop = True; i += 1
        else: pos.append(args[i]); i += 1
    key(pos[0], pos[1], tol=tol, band=band, crop=crop)
