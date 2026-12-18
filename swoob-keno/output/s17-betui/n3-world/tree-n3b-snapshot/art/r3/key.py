"""Chroma key with the key colour SOLVED from the plate's own corners, not hardcoded.

Round 2's scar: I guessed hue 130 / V > 0.22 and the plate measured hue 146.5 / V 0.675, so a
hull's own dark shadow sat on the threshold and shipped a speckled fringe. And `residue %` read
0.000 straight through that fringe, because the defect was PARTIAL ALPHA, not key colour in the
RGB. So this tool prints BOTH, always, and every cut is rendered over a checkerboard and looked at.

Numbers printed per plate (denominators named):
  key_hsv          the solved key, median of four 64x64 corner patches
  alpha>0 px       the matte's support
  partial px       0 < alpha < 255, and its share of the alpha>0 support   <- the fringe detector
  residue %        share of alpha>127 px with (G - max(R,B))/255 > 0.12    <- the spill detector
  spill_edge %     the same statistic restricted to a 3 px ring inside the matte edge
"""
import sys, json
sys.dont_write_bytecode = True
import numpy as np
from PIL import Image, ImageFilter


def solve_key(rgb, patch=64):
    h, w = rgb.shape[:2]
    ps = [rgb[:patch, :patch], rgb[:patch, -patch:], rgb[-patch:, :patch], rgb[-patch:, -patch:]]
    allp = np.concatenate([p.reshape(-1, 3) for p in ps], 0)
    return np.median(allp, 0)


def key_plate(src, dst, soft=2.0, tol_lo=28.0, tol_hi=74.0, despill=True):
    im = Image.open(src).convert("RGB")
    rgb = np.asarray(im).astype(np.float32)
    key = solve_key(rgb)
    d = np.linalg.norm(rgb - key[None, None, :], axis=-1)
    a = np.clip((d - tol_lo) / (tol_hi - tol_lo), 0, 1)
    am = Image.fromarray((a * 255).astype(np.uint8), "L")
    if soft:
        am = am.filter(ImageFilter.GaussianBlur(soft * 0.5))
    a = np.asarray(am).astype(np.float32) / 255.0
    # hard-clamp: anything far from the key is fully opaque, anything at the key fully clear
    a = np.where(d > tol_hi * 1.25, 1.0, a)
    a = np.where(d < tol_lo * 0.6, 0.0, a)

    out = rgb.copy()
    if despill:
        # despill only where the matte is not solid interior: a blanket despill greyed an
        # emerald stone twice in round 2.
        edge = (a > 0.02) & (a < 0.999)
        inner = a >= 0.999
        ring = edge | (inner & (np.asarray(Image.fromarray((a * 255).astype(np.uint8), "L")
                                           .filter(ImageFilter.MinFilter(7))).astype(np.float32) / 255.0 < 0.999))
        g = out[..., 1]
        cap = np.maximum(out[..., 0], out[..., 2])
        over = np.maximum(g - cap, 0)
        out[..., 1] = np.where(ring, g - over, g)
    # bleed-fill the RGB of transparent pixels so a renderer cannot resample green in
    solid = a > 0.02
    filled = out.copy()
    for _ in range(6):
        pil = [Image.fromarray(filled[..., c].astype(np.uint8), "L").filter(ImageFilter.BoxBlur(3))
               for c in range(3)]
        blur = np.dstack([np.asarray(p).astype(np.float32) for p in pil])
        filled = np.where(solid[..., None], out, blur)
    out = filled

    rgba = np.dstack([np.clip(out, 0, 255), a * 255]).astype(np.uint8)
    Image.fromarray(rgba, "RGBA").save(dst)
    return report(dst, key)


def report(path, key=None):
    a4 = np.asarray(Image.open(path).convert("RGBA")).astype(np.float32)
    rgb, al = a4[..., :3], a4[..., 3]
    sup = al > 0
    body = al > 127
    part = (al > 0) & (al < 255)
    g = rgb[..., 1] - np.maximum(rgb[..., 0], rgb[..., 2])
    res = float(((g / 255.0 > 0.12) & body).sum()) / max(1, int(body.sum()))
    # 3 px ring inside the matte edge
    am = Image.fromarray((al > 127).astype(np.uint8) * 255, "L")
    er = np.asarray(am.filter(ImageFilter.MinFilter(7))) > 127
    ring = body & ~er
    res_edge = float(((g / 255.0 > 0.12) & ring).sum()) / max(1, int(ring.sum()))
    return dict(file=path, key_rgb=None if key is None else [round(float(v), 1) for v in key],
                support_px=int(sup.sum()), body_px=int(body.sum()),
                partial_px=int(part.sum()),
                partial_share_of_support=round(float(part.sum()) / max(1, int(sup.sum())), 4),
                residue_pct=round(res * 100, 4), residue_edge_ring_pct=round(res_edge * 100, 4))


def checkerboard(size, sq=16):
    w, h = size
    a = np.indices((h, w)).sum(0) // sq % 2
    c = np.where(a[..., None] == 0, np.array([70, 70, 74]), np.array([110, 110, 116]))
    return Image.fromarray(c.astype(np.uint8), "RGB")


if __name__ == "__main__":
    print(json.dumps(key_plate(sys.argv[1], sys.argv[2]), indent=1))
