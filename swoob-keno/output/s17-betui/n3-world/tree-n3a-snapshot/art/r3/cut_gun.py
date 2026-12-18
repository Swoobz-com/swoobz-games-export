"""Cut each corner's OWN cannon out of the shipped backdrop, inpaint the hole behind it, and prove
the recoil headroom.

Not mirrored: the four emplacements are four different draws in the plate (different barrel angle,
different carriage), so four cuts. A separately GENERATED gun registers to a painted base at
silhouette IoU 0.77 and jumps on the first recoil (measured, round 2); a cut registers at 1.0 by
construction.

The cannon is separated from its stone platform by VALUE, not by hue: in this plate the bastion
stone is a pale warm grey and the bronze barrel plus its timber carriage are both markedly darker.
The threshold inside each ROI is solved by Otsu on the ROI's own luma histogram, so it transfers
between the four corners without a hand-tuned constant. Every cut prints: the solved threshold,
the two Otsu class means (the separation that justifies it), the cut area, and the recoil headroom
along the barrel axis.
"""
import sys, os, json, math
sys.dont_write_bytecode = True
import numpy as np
from PIL import Image, ImageFilter, ImageDraw
import geom as G
import measure_backdrop as MB

# ROI per corner in the 1440x900 CSS view, and the barrel axis (recoil direction, unit vector
# pointing BACKWARD along the barrel, i.e. the way the gun moves when it fires).
CORNERS = {
    "tl": dict(roi=(96, 72, 268, 190), axis=(-0.86, 0.51)),
    "tr": dict(roi=(1186, 62, 1372, 196), axis=(0.86, 0.51)),
    "bl": dict(roi=(0, 636, 186, 760), axis=(-0.90, 0.44)),
    "br": dict(roi=(1286, 638, 1440, 762), axis=(0.90, 0.44)),
}
PHONE_CORNERS = {
    "left": dict(roi=(190, 1940, 430, 2330), axis=(0.0, 1.0)),
    "right": dict(roi=(720, 1930, 940, 2320), axis=(0.0, 1.0)),
}


def otsu(v):
    hist, edges = np.histogram(v, bins=64, range=(0, 255))
    p = hist.astype(np.float64) / max(1, hist.sum())
    centres = (edges[:-1] + edges[1:]) / 2
    best, bt, m0, m1 = -1, 0, 0, 0
    for i in range(1, 63):
        w0, w1 = p[:i].sum(), p[i:].sum()
        if w0 < 1e-6 or w1 < 1e-6:
            continue
        mu0 = (p[:i] * centres[:i]).sum() / w0
        mu1 = (p[i:] * centres[i:]).sum() / w1
        var = w0 * w1 * (mu0 - mu1) ** 2
        if var > best:
            best, bt, m0, m1 = var, centres[i], mu0, mu1
    return float(bt), float(m0), float(m1)


def largest_component(mask):
    h, w = mask.shape
    lab = np.zeros((h, w), np.int32)
    cur, best, bestn = 0, None, 0
    for y in range(h):
        for x in range(w):
            if mask[y, x] and lab[y, x] == 0:
                cur += 1
                stack = [(y, x)]
                lab[y, x] = cur
                n = 0
                while stack:
                    cy, cx = stack.pop()
                    n += 1
                    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                        ny, nx = cy + dy, cx + dx
                        if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and lab[ny, nx] == 0:
                            lab[ny, nx] = cur
                            stack.append((ny, nx))
                if n > bestn:
                    bestn, best = n, cur
    return lab == best if best else mask


def close_open(m, r=3):
    im = Image.fromarray((m * 255).astype(np.uint8), "L")
    im = im.filter(ImageFilter.MaxFilter(2 * r + 1)).filter(ImageFilter.MinFilter(2 * r + 1))
    im = im.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MaxFilter(3))
    return np.asarray(im) > 127


def inpaint(rgb, hole, iters=90):
    """Fill the hole by repeated blur-and-restore from the surrounding stone. Cheap, and correct
    here because the hole's neighbourhood is one flat material."""
    out = rgb.copy()
    keep = ~hole
    for _ in range(iters):
        pil = [Image.fromarray(np.clip(out[..., c], 0, 255).astype(np.uint8), "L")
               .filter(ImageFilter.BoxBlur(3)) for c in range(3)]
        b = np.dstack([np.asarray(p).astype(np.float32) for p in pil])
        out = np.where(keep[..., None], rgb, b)
    return out


def cut(plate, key, corners, outdir, scale):
    os.makedirs(outdir, exist_ok=True)
    full = np.asarray(Image.open(plate).convert("RGB")).astype(np.float32)
    base = full.copy()
    rows = []
    for name, cfg in corners.items():
        x0, y0, x1, y1 = [int(round(v * scale)) for v in cfg["roi"]]
        roi = full[y0:y1, x0:x1]
        L = MB.luma(roi)
        t, m0, m1 = otsu(L.ravel())
        # the ROI at a frame corner also contains DEEP WATER, which is darker than the stone and
        # therefore on the cannon's side of the Otsu threshold. Excluding the water material (the
        # same classifier the band gate uses, control printed there) is what stops a wedge of sea
        # riding into the cut piece.
        m = (L < t) & (~MB.water_mask(roi))
        m = largest_component(m)
        m = close_open(m, 3)
        ys, xs = np.nonzero(m)
        if len(ys) == 0:
            continue
        # feathered alpha
        a = np.asarray(Image.fromarray((m * 255).astype(np.uint8), "L")
                       .filter(ImageFilter.GaussianBlur(1.2))).astype(np.float32)
        piece = np.dstack([roi, a]).astype(np.uint8)
        bx0, by0, bx1, by1 = int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1
        Image.fromarray(piece[by0:by1, bx0:bx1], "RGBA").save(f"{outdir}/gun_{name}.png")

        hole = np.zeros(full.shape[:2], bool)
        hole[y0:y1, x0:x1] = np.asarray(Image.fromarray((m * 255).astype(np.uint8), "L")
                                        .filter(ImageFilter.MaxFilter(25))) > 127
        # 25 = radius 12: the repaired base must extend FURTHER than the recoil travel, or the
        # gun slides off its own patch on the first frame. Radius 2 gave 4-7 px of headroom
        # against a >= 8 px gate; the gate is about the inpaint, not about the cut.
        # inpaint only a padded window around the hole: 90 blur passes over the whole 3.3 MP
        # plate, four times, is minutes of wall clock for no extra fidelity.
        pad = 40
        wx0, wy0 = max(0, x0 - pad), max(0, y0 - pad)
        wx1, wy1 = min(full.shape[1], x1 + pad), min(full.shape[0], y1 + pad)
        base[wy0:wy1, wx0:wx1] = inpaint(base[wy0:wy1, wx0:wx1], hole[wy0:wy1, wx0:wx1])

        # recoil headroom: how far can the cut piece travel backward along the barrel axis and
        # still land on inpainted base, i.e. how much base was repaired behind it
        ax, ay = cfg["axis"]
        head = 0
        for d in range(1, 60):
            sy = int(round(ay * d)); sx = int(round(ax * d))
            sh = np.zeros_like(m)
            src = m
            ysl = slice(max(0, sy), m.shape[0] + min(0, sy))
            xsl = slice(max(0, sx), m.shape[1] + min(0, sx))
            ysl2 = slice(max(0, -sy), m.shape[0] + min(0, -sy))
            xsl2 = slice(max(0, -sx), m.shape[1] + min(0, -sx))
            sh[ysl, xsl] = src[ysl2, xsl2]
            covered = hole[y0:y1, x0:x1]
            if (sh & ~covered).sum() > 0.02 * sh.sum():
                break
            head = d
        rows.append(dict(corner=name, roi=list(cfg["roi"]), otsu_threshold_L=round(t, 1),
                         otsu_class_means_L=[round(m0, 1), round(m1, 1)],
                         separation_L=round(abs(m1 - m0), 1),
                         cut_px=int(m.sum()), cut_bbox_in_roi=[bx0, by0, bx1, by1],
                         cut_bbox_in_view=[round(x0 / scale + bx0 / scale, 1),
                                           round(y0 / scale + by0 / scale, 1),
                                           round(x0 / scale + bx1 / scale, 1),
                                           round(y0 / scale + by1 / scale, 1)],
                         recoil_axis=[ax, ay],
                         recoil_headroom_plate_px=head,
                         headroom_PASS=bool(head >= 8)))
    Image.fromarray(base.astype(np.uint8), "RGB").save(f"{outdir}/base_{key}.png")
    return rows


if __name__ == "__main__":
    rows = cut("backdrop/desktop.png", "desktop", CORNERS, "gun", 2304 / 1440)
    rows += cut("backdrop/phone.png", "phone", PHONE_CORNERS, "gun", 1.0)
    print(json.dumps(rows, indent=1))
    json.dump(rows, open("gun/measure.json", "w"), indent=1)
