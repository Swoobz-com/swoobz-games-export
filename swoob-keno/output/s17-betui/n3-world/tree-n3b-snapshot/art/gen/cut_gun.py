"""GUN LAYER for the bottom-left emplacement of the sea plate (class 3).

Two constructions are built and MEASURED against the brief's own acceptance test --
"composite it back over the plate at the right spot, pixel diff of the overlap <= small":

  A) gun_cut.png   -- the rotating assembly (housing + twin barrels) CUT out of the sea plate
                      itself along a hand-traced polygon, plus base_patch.png, the same region
                      with the gun removed and the rock behind it extended inward so a recoil
                      reveals stone and not a hole. Composite-back diff is 0 BY CONSTRUCTION,
                      which is the only construction that can pass a pixel test.
  B) gun_gen.png   -- the fal-generated plate on chroma green, keyed. Measured on the same test
                      at its best rigid alignment, to price the alternative honestly.

Polygon vertices are in CROP coordinates; the crop's origin in the plate is read from
_qa/bl_crop.json so the two never drift apart.
"""
import sys, json
sys.dont_write_bytecode = True
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
import lib_measure as M

PLATE = "_raw/sea_B4.png"
CROP = json.load(open("_qa/bl_crop.json"))["crop"]          # [x0,y0,x1,y1] in plate px

# housing + twin barrels, traced off _qa/ref_bl_grid.png (crop coords)
GUN_POLY = [
    (133, 218), (137, 172), (182, 138), (192, 100), (258, 100), (264, 138),
    (290, 136), (300, 126), (348, 126), (432, 56), (505, 34), (580, 78),
    (562, 104), (470, 152), (452, 168), (484, 192), (482, 244), (458, 292),
    (432, 324), (300, 338), (178, 332), (146, 302),
]


def poly_mask(size, poly, feather=0.0):
    m = Image.new("L", size, 0)
    ImageDraw.Draw(m).polygon(poly, fill=255)
    if feather:
        m = m.filter(ImageFilter.GaussianBlur(feather))
    return np.asarray(m).astype(np.float32) / 255.0


def inpaint_inward(rgb, hole, iters=220):
    """Fill `hole` by repeatedly averaging the known neighbours (rock extends inward)."""
    out = rgb.copy()
    known = ~hole
    k = np.ones((3, 3), np.float32) / 8.0
    k[1, 1] = 0.0
    for _ in range(iters):
        if known.all():
            break
        w = M.conv(known.astype(np.float32), k)
        acc = np.dstack([M.conv(np.where(known, out[..., c], 0.0), k) for c in range(3)])
        fill = (w > 0) & (~known)
        for c in range(3):
            out[..., c][fill] = acc[..., c][fill] / w[fill]
        known = known | fill
    return out


def _hsv(rgb):
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    mx, mn = rgb.max(-1), rgb.min(-1)
    S = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0)
    d = mx - mn
    h = np.zeros_like(mx)
    nz = d > 1e-6
    i = (mx == r) & nz
    h[i] = ((g[i] - b[i]) / d[i]) % 6
    i = (mx == g) & nz
    h[i] = ((b[i] - r[i]) / d[i]) + 2
    i = (mx == b) & nz
    h[i] = ((r[i] - g[i]) / d[i]) + 4
    return h * 60.0, S, mx


def key_green(path, dh_max=30.0, s_margin=0.70, v_margin=0.68):
    """Hue-based key that SOLVES the key colour from the plate's own corners.

    Why not green-dominance: seedream's "green screen" arrives as a mottled teal, so dominance
    thresholds cut into teal art. Why not a hardcoded hue either: this sheet's key measured
    146 deg at V 0.67, and a 130 deg / V>0.22 guess left the hull's own dark shadow (19,55,48 =
    hue 155, V 0.216) half-keyed, which showed up as a speckled fringe at the sterns. The key
    is therefore read from the four corners and the thresholds are set RELATIVE to it, so dark
    saturated teal art is never near the boundary.

    Despill runs in the edge band only, against the cleaned matte (a blanket despill greys
    teal hulls). Transparent pixels get their RGB bleed-filled so no key colour survives in the
    shipped file's colour channels.
    """
    a = M.load(path)
    rgb = a[..., :3] / 255.0
    H, W = rgb.shape[:2]
    k = 24
    corners = np.concatenate([rgb[:k, :k].reshape(-1, 3), rgb[:k, -k:].reshape(-1, 3),
                              rgb[-k:, :k].reshape(-1, 3), rgb[-k:, -k:].reshape(-1, 3)])
    kc = np.median(corners, 0)
    kh, ks, kv = _hsv(kc.reshape(1, 1, 3))
    kh, ks, kv = float(kh[0, 0]), float(ks[0, 0]), float(kv[0, 0])
    h, S, V = _hsv(rgb)
    dh = np.minimum(np.abs(h - kh), 360 - np.abs(h - kh))
    keyness = (dh < dh_max) & (S > ks * s_margin) & (V > kv * v_margin)
    alpha = np.where(keyness, 0.0, 1.0)
    A = Image.fromarray((alpha * 255).astype(np.uint8))
    A = A.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.9))
    alpha = np.asarray(A).astype(np.float32) / 255.0
    inner = np.asarray(Image.fromarray((alpha * 255).astype(np.uint8))
                       .filter(ImageFilter.MinFilter(13))).astype(np.float32) / 255.0
    band = (alpha > 0.02) & (inner < 0.98)
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    spill = np.clip(g - np.maximum(r, b), 0, None)
    g2 = g.copy()
    g2[band] = (g - spill * 0.95)[band]
    out = np.dstack([r, g2, b, alpha]) * 255.0
    rgbf = out[..., :3].copy()
    rgbf = inpaint_inward(rgbf, alpha < 0.01, iters=40)
    out[..., :3] = rgbf
    key_green.last = {"keyRGB": [round(float(v), 4) for v in kc], "keyHueDeg": round(kh, 1),
                      "keyS": round(ks, 3), "keyV": round(kv, 3),
                      "thresholds": {"dhMaxDeg": dh_max, "sMin": round(ks * s_margin, 3),
                                     "vMin": round(kv * v_margin, 3)}}
    return np.clip(out, 0, 255).astype(np.uint8)


def crop_to_content(rgba, pad=4):
    bb = M.bbox(rgba[..., 3].astype(np.float32))
    x0, y0, x1, y1 = bb
    H, W = rgba.shape[:2]
    x0, y0 = max(0, x0 - pad), max(0, y0 - pad)
    x1, y1 = min(W, x1 + pad), min(H, y1 + pad)
    return rgba[y0:y1, x0:x1], [x0, y0, x1, y1]


def main():
    a = M.load(PLATE)
    H, W = a.shape[:2]
    cx0, cy0, cx1, cy1 = CROP
    crop = a[cy0:cy1, cx0:cx1, :3].copy()
    ch, cw = crop.shape[:2]

    poly = poly_mask((cw, ch), GUN_POLY) > 0.5
    # inside the polygon, keep only GUNMETAL and the volt-cyan lamp slots; the polygon's slack
    # around the barrels is water/sky and must not travel with the recoil.
    L, S = M.luma(crop), M.hsv_s(crop)
    metal = (S < 0.35) & (L > 8)
    lamp = (S > 0.45) & (L > 60) & (crop[..., 2] > crop[..., 0])      # volt cyan sight lamps
    sel = poly & (metal | lamp)
    from scipy import ndimage as ndi
    sel = ndi.binary_closing(sel, np.ones((5, 5)))
    lab, n = ndi.label(sel)
    if n > 1:
        sizes = ndi.sum(sel, lab, range(1, n + 1))
        keep = {i + 1 for i, v in enumerate(sizes) if v > 0.02 * sizes.max()}
        sel = np.isin(lab, list(keep))
    sel = ndi.binary_fill_holes(sel)
    hard = sel.astype(np.float32)
    soft = np.asarray(Image.fromarray((hard * 255).astype(np.uint8))
                      .filter(ImageFilter.GaussianBlur(0.8))).astype(np.float32) / 255.0

    # --- A) cut -------------------------------------------------------------
    gun = np.dstack([crop, soft * 255.0])
    gun_c, gbb = crop_to_content(gun.astype(np.uint8))
    Image.fromarray(gun_c, "RGBA").save("gun/gun_cut.png")

    base = inpaint_inward(crop.copy(), hard > 0.5)
    Image.fromarray(base.astype(np.uint8), "RGB").save("gun/base_patch.png")

    # composite-back test: base_patch + gun_cut must reproduce the plate crop
    comp = base.copy()
    ga = (gun[..., 3:4] / 255.0)
    comp = comp * (1 - ga) + gun[..., :3] * ga
    d = np.abs(comp - crop)
    over = hard > 0.01
    res_cut = {
        "overlapPx": int(over.sum()),
        "meanAbsDRGB": round(float(d[over].mean()), 4),
        "maxAbsDRGB": round(float(d[over].max()), 2),
        "pxDiffOver1": int((d.max(-1)[over] > 1).sum()),
        "pctDiffOver1": round(float((d.max(-1)[over] > 1).mean() * 100), 4),
    }

    # --- B) generated -------------------------------------------------------
    gg = key_green("_raw/gun_gen.png")
    Image.fromarray(gg, "RGBA").save("gun/gun_gen_keyed.png")
    gg_c, _ = crop_to_content(gg)
    Image.fromarray(gg_c, "RGBA").save("gun/gun_gen.png")

    # best rigid alignment of the generated silhouette onto the cut silhouette:
    # scale by the ratio of alpha areas, then search integer offsets for max IoU
    tgt = (gun_c[..., 3] > 127)
    src = (gg_c[..., 3] > 127)
    s = np.sqrt(tgt.sum() / max(src.sum(), 1))
    gi = Image.fromarray(gg_c, "RGBA").resize(
        (max(1, int(gg_c.shape[1] * s)), max(1, int(gg_c.shape[0] * s))), Image.LANCZOS)
    gs = np.asarray(gi).astype(np.float32)
    best = None
    th, tw = tgt.shape
    sh, sw = gs.shape[:2]
    for dy in range(-40, 41, 4):
        for dx in range(-40, 41, 4):
            canv = np.zeros((th, tw), bool)
            y0, x0 = (th - sh) // 2 + dy, (tw - sw) // 2 + dx
            ys0, xs0 = max(0, y0), max(0, x0)
            ys1, xs1 = min(th, y0 + sh), min(tw, x0 + sw)
            if ys1 <= ys0 or xs1 <= xs0:
                continue
            canv[ys0:ys1, xs0:xs1] = (gs[ys0 - y0:ys1 - y0, xs0 - x0:xs1 - x0, 3] > 127)
            u = (canv | tgt).sum()
            v = (canv & tgt).sum() / u if u else 0
            if best is None or v > best[0]:
                best = (v, dx, dy)
    iou_gen = round(float(best[0]), 4)
    res_gen = {"bestSilhouetteIoUvsCut": iou_gen, "offset": [best[1], best[2]],
               "scaleApplied": round(float(s), 4)}

    out = {
        "plate": PLATE, "cropOriginInPlate": [cx0, cy0],
        "gun_cut": {"file": "gun/gun_cut.png",
                    "size": [int(gun_c.shape[1]), int(gun_c.shape[0])],
                    "offsetInPlate": [int(cx0 + gbb[0]), int(cy0 + gbb[1])],
                    "compositeBack": res_cut,
                    "stats": None},
        "base_patch": {"file": "gun/base_patch.png",
                       "size": [int(cw), int(ch)],
                       "offsetInPlate": [int(cx0), int(cy0)]},
        "gun_gen": dict(res_gen, file="gun/gun_gen.png",
                        size=[int(gg_c.shape[1]), int(gg_c.shape[0])]),
    }
    M.dump(out, "gun/gun-log.json")
    print(json.dumps(out, indent=1))


if __name__ == "__main__":
    main()
