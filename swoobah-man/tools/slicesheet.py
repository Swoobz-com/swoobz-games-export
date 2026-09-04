"""slicesheet.py -- key a chroma-green character sheet and cut it into sprites.

    python tools/slicesheet.py <sheet.png> <outdir> <who> --grid 2x2 --names U,D,L,R
    python tools/slicesheet.py <row.png>   <outdir> ghost --grid 4x1 --names 1,2,3,4

Keys the sheet with tools/keygreen.py (same rules, same numbers), then finds the
connected alpha components, assigns each to a grid cell by its centroid, and
writes one sprite per cell to the SPRITE CONTRACT measured off optA
(HANDOFF S29 §0b): 256x256 RGBA, alpha bbox fitted so max(w,h) = 221 px and
centred, plus a `_96` premultiplied LANCZOS copy.

Prints, as JSON, what it found: components, which cell each went to, the fitted
scale per cell, and the green_dominant_band_px from the key (must be 0).
The names map onto grid cells reading left-to-right, top-to-bottom.
"""
import sys, os, json
import numpy as np
from PIL import Image
from scipy import ndimage

sys.path.insert(0, os.path.dirname(__file__))
from keygreen import key

FIT = 221
BOX = 256


def fit_sprite(rgba):
    """rgba: HxWx4 uint8 crop of ONE component. -> 256x256 fitted sprite."""
    a = rgba[..., 3]
    ys, xs = np.where(a > 8)
    x0, y0, x1, y1 = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
    crop = Image.fromarray(rgba[y0:y1, x0:x1], 'RGBA')
    w, h = crop.size
    s = FIT / max(w, h)
    # premultiply before resampling so the edge does not drag green/black fringe
    arr = np.asarray(crop).astype(np.float32)
    al = arr[..., 3:4] / 255.0
    pre = np.dstack([arr[..., :3] * al, arr[..., 3:4]])
    pre_img = Image.fromarray(pre.clip(0, 255).astype(np.uint8), 'RGBA')
    nw, nh = max(1, round(w * s)), max(1, round(h * s))
    small = np.asarray(pre_img.resize((nw, nh), Image.LANCZOS)).astype(np.float32)
    al2 = small[..., 3:4] / 255.0
    un = np.where(al2 > 0, small[..., :3] / np.maximum(al2, 1e-6), 0)
    out = np.dstack([un.clip(0, 255), small[..., 3:4]]).astype(np.uint8)
    canvas = np.zeros((BOX, BOX, 4), np.uint8)
    ox, oy = (BOX - nw) // 2, (BOX - nh) // 2
    canvas[oy:oy + nh, ox:ox + nw] = out
    return Image.fromarray(canvas, 'RGBA'), s, (w, h)


def down96(img):
    arr = np.asarray(img).astype(np.float32)
    al = arr[..., 3:4] / 255.0
    pre = Image.fromarray(np.dstack([arr[..., :3] * al, arr[..., 3:4]]).clip(0, 255).astype(np.uint8), 'RGBA')
    sm = np.asarray(pre.resize((96, 96), Image.LANCZOS)).astype(np.float32)
    al2 = sm[..., 3:4] / 255.0
    un = np.where(al2 > 0, sm[..., :3] / np.maximum(al2, 1e-6), 0)
    return Image.fromarray(np.dstack([un.clip(0, 255), sm[..., 3:4]]).astype(np.uint8), 'RGBA')


def slice_sheet(src, outdir, who, cols, rows, names, min_frac=0.002):
    os.makedirs(outdir, exist_ok=True)
    keyed = os.path.join(outdir, f'_{who}-keyed.png')
    rep = key(src, keyed)
    im = np.asarray(Image.open(keyed).convert('RGBA')).copy()
    H, W = im.shape[:2]
    # SILHOUETTE REPAIR, sheet edition (2026-09-02, found on the GREEN hunter's
    # front view): keygreen's green-hue rule punches a hole in a green subject,
    # and its own fill_holes cannot close a hole that reaches the outside
    # between the feet. Here one cell = one character, so close the silhouette
    # HARD (30 px), fill it, and inside it give back every pixel that is not
    # near the sampled screen colour. A real see-through gap stays transparent
    # because its pixels ARE the screen colour.
    raw = np.asarray(Image.open(src).convert('RGB')).astype(np.float32)
    screen = np.array(rep['screen_rgb'], np.float32)
    dist = np.sqrt(((raw - screen) ** 2).sum(axis=2))
    core0 = im[..., 3] > 128
    closed = ndimage.binary_closing(core0, iterations=30)
    filled = ndimage.binary_fill_holes(closed)
    # ...but NOT the screen's own shadow: a pixel whose hue is the screen hue
    # (within 15 deg) at high saturation is shadowed screen between the feet,
    # not subject, whatever its distance. Hue/sat from the raw pixel.
    mx = raw.max(axis=2); mn = raw.min(axis=2)
    sat = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0)
    def hue(rgb):
        r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
        m = rgb.max(axis=-1); d = m - rgb.min(axis=-1) + 1e-6
        h = np.where(m == r, ((g - b) / d) % 6, np.where(m == g, (b - r) / d + 2, (r - g) / d + 4))
        return (h * 60.0) % 360.0
    hraw = hue(raw); hscr = float(hue(screen[None, None, :])[0, 0])
    dh = np.abs(((hraw - hscr) + 180) % 360 - 180)
    screen_shade = (dh < 15) & (sat > 0.8)
    give_back = filled & ~core0 & (dist > 0.5 * 60.0) & ~screen_shade
    im[..., 3] = np.where(give_back, 255, im[..., 3])
    back = raw.copy()
    # despill what came back: a green-hued pixel in the restored region gets G clamped
    gb = np.maximum(back[..., 0], back[..., 2])
    spill = give_back & (back[..., 1] > gb * 1.35 + 18)
    back[..., 1] = np.where(spill, gb, back[..., 1])
    im[..., :3] = np.where(give_back[..., None], back.clip(0, 255).astype(np.uint8), im[..., :3])
    repaired_px = int(give_back.sum())
    solid = im[..., 3] > 128
    # close small gaps (glasses arm off the head) so one character = one component
    solid = ndimage.binary_closing(solid, iterations=6)
    lab, n = ndimage.label(solid)
    sizes = ndimage.sum(solid, lab, range(1, n + 1))
    comps = []
    for i, sz in enumerate(sizes, 1):
        if sz < min_frac * H * W:
            continue
        ys, xs = np.where(lab == i)
        comps.append({'id': i, 'px': int(sz), 'bbox': [int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1],
                      'cx': float(xs.mean()), 'cy': float(ys.mean())})
    # assign to grid cells by centroid -- or, with --byorder, by x-order (a row that was
    # drawn on a diagonal puts two figures in one grid cell; found on the S31 monster row)
    cells = {}
    if '--byorder' in sys.argv:
        for k, c in enumerate(sorted(comps, key=lambda c: c['cx'])[:cols * rows]):
            cells.setdefault(k, []).append(c)
        comps = [c for cs in cells.values() for c in cs]
    for c in ([] if '--byorder' in sys.argv else comps):
        col = min(cols - 1, int(c['cx'] / (W / cols)))
        row = min(rows - 1, int(c['cy'] / (H / rows)))
        k = row * cols + col
        cells.setdefault(k, []).append(c)
    out = {'src': src, 'who': who, 'green_dominant_band_px': rep['green_dominant_band_px'],
           'components': len(comps), 'silhouette_repaired_px': repaired_px, 'cells': []}
    for k, name in enumerate(names):
        cs = cells.get(k, [])
        if not cs:
            out['cells'].append({'cell': k, 'name': name, 'MISSING': True})
            continue
        # union of everything that landed in this cell (a detached pompom counts)
        x0 = min(c['bbox'][0] for c in cs); y0 = min(c['bbox'][1] for c in cs)
        x1 = max(c['bbox'][2] for c in cs); y1 = max(c['bbox'][3] for c in cs)
        mask = np.zeros((H, W), bool)
        for c in cs:
            mask |= (lab == c['id'])
        mask = ndimage.binary_dilation(mask, iterations=8)
        crop = im[y0:y1, x0:x1].copy()
        crop[..., 3] = np.where(mask[y0:y1, x0:x1], crop[..., 3], 0)
        spr, s, wh = fit_sprite(crop)
        p = os.path.join(outdir, f'{who}_{name}.png')
        spr.save(p)
        down96(spr).save(os.path.join(outdir, f'{who}_{name}_96.png'))
        out['cells'].append({'cell': k, 'name': name, 'parts': len(cs), 'raw_wh': wh, 'scale': round(s, 4), 'file': p})
    print(json.dumps(out))
    return out


if __name__ == '__main__':
    a = sys.argv[1:]
    grid = '2x2'; names = None; pos = []
    i = 0
    while i < len(a):
        if a[i] == '--grid': grid = a[i + 1]; i += 2
        elif a[i] == '--names': names = a[i + 1].split(','); i += 2
        else: pos.append(a[i]); i += 1
    cols, rows = [int(v) for v in grid.split('x')]
    if names is None:
        names = ['U', 'D', 'L', 'R'] if cols * rows == 4 else [str(k + 1) for k in range(cols * rows)]
    slice_sheet(pos[0], pos[1], pos[2], cols, rows, names)
