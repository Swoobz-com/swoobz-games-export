"""Solve the registration of a generated plate onto a view, instead of assuming a centre crop.

The engine will paint the backdrop with background-size: cover. Cover from a 16:9 plate onto a
16:10 view throws away 10.7 % of the width, and WHERE that width is thrown away is a free variable
that the band gate cares about: on candidate A the only pixels above L 120 inside the band were
249 px in the band's leftmost 8 columns, i.e. a framing offset, not a painting defect.

So: ship the backdrop ALREADY cropped to the view aspect, with the crop solved against the band
gate. The solver scans the legal crop offsets at one or more zooms and returns the offset that
minimises, in priority order, (band max L, band mean L, band std) while keeping the plate's four
corner cannons inside the frame (checked by the caller, by eye, on the montage).
"""
import sys, json
sys.dont_write_bytecode = True
import numpy as np
from PIL import Image
import geom as G
import measure_backdrop as MB


def crop_to_view(src, view_aspect, zoom=1.0, ox=None, oy=None, out_h=None):
    """zoom 1.0 = the smallest crop window that still covers the view aspect (max content).
    ox/oy = top-left of the window in plate px; None = centred."""
    im = Image.open(src).convert("RGB")
    W, H = im.size
    # window of the plate, of the view's aspect, as large as fits, then shrunk by zoom
    if W / H > view_aspect:
        wh = H
        ww = int(round(H * view_aspect))
    else:
        ww = W
        wh = int(round(W / view_aspect))
    ww, wh = int(round(ww / zoom)), int(round(wh / zoom))
    ww, wh = min(ww, W), min(wh, H)
    if ox is None:
        ox = (W - ww) // 2
    if oy is None:
        oy = (H - wh) // 2
    ox = max(0, min(W - ww, int(ox)))
    oy = max(0, min(H - wh, int(oy)))
    im = im.crop((ox, oy, ox + ww, oy + wh))
    if out_h:
        im = im.resize((int(round(out_h * view_aspect)), out_h), Image.LANCZOS)
    return im, dict(zoom=zoom, ox=ox, oy=oy, win=(ww, wh), plate=(W, H))


def band_of(im, key):
    view = G.DESKTOP_VIEW if key == "desktop" else G.PHONE_VIEW
    band = G.DESKTOP_BAND if key == "desktop" else G.PHONE_BAND
    s = im.resize(view, Image.LANCZOS)
    rgb = np.asarray(s).astype(np.float32)
    L = MB.luma(rgb)
    x0, y0, x1, y1 = band
    b = L[y0:y1, x0:x1]
    return dict(mean=float(b.mean()), max=float(b.max()), std=float(b.std()),
                over120=int((b > 120).sum()), n=int(b.size))


def solve(src, key="desktop", zooms=(1.0, 1.06, 1.12), step=16, out_h=1440):
    view = G.DESKTOP_VIEW if key == "desktop" else G.PHONE_VIEW
    va = view[0] / view[1]
    best = None
    im0 = Image.open(src)
    W, H = im0.size
    for z in zooms:
        _, meta = crop_to_view(src, va, z)
        ww, wh = meta["win"]
        for ox in range(0, max(1, W - ww + 1), step):
            for oy in range(0, max(1, H - wh + 1), step):
                im, m = crop_to_view(src, va, z, ox, oy)
                r = band_of(im, key)
                score = (r["over120"], round(r["mean"], 2), round(r["std"], 2))
                if best is None or score < best[0]:
                    best = (score, m, r)
    return best


if __name__ == "__main__":
    src, key = sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else "desktop"
    score, meta, r = solve(src, key)
    print(json.dumps(dict(src=src, key=key, meta=meta, band=r), indent=1))
