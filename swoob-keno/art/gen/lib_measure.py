"""Shared instruments for the swoob-keno sea/boat pack (plateotty, 2026-09-18).

Every number the tables quote is computed here, on the SHIPPED file. One definition per
quantity, used on both sides of every comparison.
"""
import json
import numpy as np
from PIL import Image

# --- definitions (fixed, quoted in every table) -----------------------------
# L        : BT.709 luma on 0..255 of the *composited-over-black* RGB (alpha premultiplied)
# bright   : per-pixel max(R,G,B) on 0..255
# S        : HSV saturation 0..1
# body     : alpha > 0.5 for keyed plates; all pixels for full-bleed plates
# residue  : share of body pixels where (G - max(R,B))/255 > 0.12  (the key colour's signature)
# edgevar  : variance of a 3x3 Laplacian of L  (register / edge-density ruler)

LAP = np.array([[0, 1, 0], [1, -4, 1], [0, 1, 0]], dtype=np.float32)


def load(path):
    im = Image.open(path)
    if im.mode not in ("RGB", "RGBA"):
        im = im.convert("RGBA")
    a = np.asarray(im).astype(np.float32)
    if a.shape[2] == 3:
        a = np.dstack([a, np.full(a.shape[:2], 255.0, np.float32)])
    return a


def luma(rgb):
    return 0.2126 * rgb[..., 0] + 0.7152 * rgb[..., 1] + 0.0722 * rgb[..., 2]


def hsv_s(rgb):
    mx = rgb.max(-1)
    mn = rgb.min(-1)
    return np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0.0)


def conv(img, k):
    h, w = img.shape
    p = np.pad(img, 1, mode="edge")
    out = np.zeros_like(img)
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            c = k[dy + 1, dx + 1]
            if c:
                out += c * p[1 + dy:1 + dy + h, 1 + dx:1 + dx + w]
    return out


def edgevar(rgb, mask=None):
    L = luma(rgb)
    lap = conv(L, LAP)
    if mask is None:
        return float(lap.var())
    return float(lap[mask].var())


def stats(path, mask_mode="alpha", region=None):
    """Return the standard row for one file.

    mask_mode 'alpha' -> body = alpha > 127 (keyed plate)
              'all'   -> body = every pixel (full-bleed plate)
    region: (x0, y0, x1, y1) to restrict to a band.
    """
    a = load(path)
    if region:
        x0, y0, x1, y1 = region
        a = a[y0:y1, x0:x1]
    rgb, al = a[..., :3], a[..., 3]
    body = al > 127 if mask_mode == "alpha" else np.ones(al.shape, bool)
    n = int(body.sum())
    if n == 0:
        return {"px": 0}
    L = luma(rgb)[body]
    br = rgb.max(-1)[body]
    S = hsv_s(rgb)[body]
    g = rgb[..., 1][body] - np.maximum(rgb[..., 0][body], rgb[..., 2][body])
    return {
        "px": n,
        "size": [int(a.shape[1]), int(a.shape[0])],
        "meanL": round(float(L.mean()), 1),
        "p90L": round(float(np.percentile(L, 90)), 1),
        "maxL": round(float(L.max()), 1),
        "meanBright": round(float(br.mean()), 1),
        "p99Bright": round(float(np.percentile(br, 99)), 1),
        "meanS": round(float(S.mean()), 3),
        "residuePct": round(float((g / 255 > 0.12).mean() * 100), 3),
        "edgevar": round(edgevar(rgb, body if mask_mode == "alpha" else None), 1),
    }


def playfield_band(path, fw=0.62, fh=0.70):
    """Mean L inside the centred board rectangle, plus the corner-intrusion census."""
    a = load(path)
    H, W = a.shape[:2]
    x0, x1 = int(W * (1 - fw) / 2), int(W * (1 + fw) / 2)
    y0, y1 = int(H * (1 - fh) / 2), int(H * (1 + fh) / 2)
    band = a[y0:y1, x0:x1, :3]
    L = luma(band)
    return {
        "rect": [x0, y0, x1, y1],
        "meanL": round(float(L.mean()), 1),
        "p90L": round(float(np.percentile(L, 90)), 1),
        "maxL": round(float(L.max()), 1),
        "meanS": round(float(hsv_s(band).mean()), 3),
        "pxOver60L": int((L > 60).sum()),
        "pctOver60L": round(float((L > 60).mean() * 100), 2),
        "edgevar": round(edgevar(band), 1),
    }


def iou(a_alpha, b_alpha, t=127):
    A, B = a_alpha > t, b_alpha > t
    u = (A | B).sum()
    return round(float((A & B).sum() / u), 4) if u else 0.0


def bbox(alpha, t=127):
    ys, xs = np.where(alpha > t)
    if len(xs) == 0:
        return None
    return [int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1]


def dump(obj, path):
    json.dump(obj, open(path, "w"), indent=1)
