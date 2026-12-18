"""Band gate for a round-3 backdrop candidate (THEME-AND-GRAMMAR.md §4).

Definitions, one per quantity, quoted in every table:
  L        BT.709 luma 0..255 of the RGB (plates here are opaque, no alpha term).
  band     the board rect dilated by ONE cell, in the SHIPPED screenshot frame, mapped onto the
           candidate by COVER-FIT (the way the engine will paint it), never by stretching.
  water    S >= 0.18 and hue in [150,240] deg  -- the lagoon's own material.
  object   a band pixel that is NOT water. This is the "painted object" term of §4.
  control  the same object classifier run on a 40x40 patch of open water the candidate paints
           OUTSIDE the band; a classifier whose control is not ~0 is not evidence.
Gate: band mean L <= 58, max L <= 120, std-dev <= 22, and object coverage <= 10 % of any one cell.
"""
import sys, json, math
sys.dont_write_bytecode = True
import numpy as np
from PIL import Image
import geom as G


def load_rgb(path):
    return np.asarray(Image.open(path).convert("RGB")).astype(np.float32)


def luma(rgb):
    return 0.2126 * rgb[..., 0] + 0.7152 * rgb[..., 1] + 0.0722 * rgb[..., 2]


def hsv(rgb):
    mx = rgb.max(-1); mn = rgb.min(-1); d = mx - mn
    s = np.where(mx > 0, d / np.maximum(mx, 1e-6), 0.0)
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    h = np.zeros_like(mx)
    nz = d > 1e-6
    h = np.where(nz & (mx == r), ((g - b) / np.maximum(d, 1e-6)) % 6, h)
    h = np.where(nz & (mx == g), (b - r) / np.maximum(d, 1e-6) + 2, h)
    h = np.where(nz & (mx == b), (r - g) / np.maximum(d, 1e-6) + 4, h)
    return (h * 60.0) % 360.0, s, mx


def water_mask(rgb):
    h, s, _ = hsv(rgb)
    return (s >= 0.18) & (h >= 150) & (h <= 240)


def cover_fit(path, view):
    """Return the candidate resampled + centre-cropped to the screenshot frame, plus the
    scale/crop it used (so nothing is measured on a stretch)."""
    im = Image.open(path).convert("RGB")
    W, H = view
    s = max(W / im.width, H / im.height)
    nw, nh = int(math.ceil(im.width * s)), int(math.ceil(im.height * s))
    im = im.resize((nw, nh), Image.LANCZOS)
    ox, oy = (nw - W) // 2, (nh - H) // 2
    return im.crop((ox, oy, ox + W, oy + H)), dict(scale=round(s, 4), crop_x=ox, crop_y=oy,
                                                   src=f"{Image.open(path).size}")


def band_report(path, key="desktop", verbose=True):
    view = G.DESKTOP_VIEW if key == "desktop" else G.PHONE_VIEW
    band = G.DESKTOP_BAND if key == "desktop" else G.PHONE_BAND
    board = G.DESKTOP_BOARD if key == "desktop" else G.PHONE_BOARD
    grid = G.DESKTOP_GRID if key == "desktop" else G.PHONE_GRID
    cell = G.DESKTOP_CELL if key == "desktop" else G.PHONE_CELL

    im, fit = cover_fit(path, view)
    rgb = np.asarray(im).astype(np.float32)
    L = luma(rgb)
    x0, y0, x1, y1 = band
    bL = L[y0:y1, x0:x1]
    obj = ~water_mask(rgb)

    # outer frame = everything outside the band
    outer = np.ones(L.shape, bool)
    outer[y0:y1, x0:x1] = False

    # control patch: open water outside the band. Desktop: a strip under the band, centred.
    if key == "desktop":
        cy = min(view[1] - 60, y1 + 20)
        cpatch = (view[0] // 2 - 20, cy, view[0] // 2 + 20, cy + 40)
    else:
        # phone: the band is the whole top 78 % of the frame, so open water is at its MIDDLE,
        # not at its foot (the foot is where the gun deck lives). A control taken at the foot
        # read 80-100 % object and was therefore not a control at all.
        my = (y0 + y1) // 2
        cpatch = (view[0] // 2 - 20, my - 20, view[0] // 2 + 20, my + 20)
    cx0, cy0, cx1, cy1 = cpatch
    ctrl = float(obj[cy0:cy1, cx0:cx1].mean())

    worst = 0.0; worst_i = -1
    per_cell = []
    for i, (a, b, c, d) in enumerate(G.cells(board, grid, cell)):
        a, b, c, d = int(a), int(b), int(math.ceil(c)), int(math.ceil(d))
        cov = float(obj[b:d, a:c].mean())
        per_cell.append(round(cov * 100, 2))
        if cov > worst:
            worst, worst_i = cov, i

    r = dict(file=path, key=key, fit=fit,
             band_rect=band,
             band_mean_L=round(float(bL.mean()), 1),
             band_max_L=round(float(bL.max()), 1),
             band_p999_L=round(float(np.percentile(bL, 99.9)), 1),
             band_std_L=round(float(bL.std()), 1),
             band_object_pct=round(float(obj[y0:y1, x0:x1].mean()) * 100, 2),
             worst_cell_object_pct=round(worst * 100, 2),
             worst_cell_index=worst_i,
             control_open_water_object_pct=round(ctrl * 100, 4),
             outer_mean_L=round(float(L[outer].mean()), 1),
             outer_max_L=round(float(L[outer].max()), 1),
             per_cell_object_pct=per_cell)
    r["PASS"] = (r["band_mean_L"] <= 58 and r["band_max_L"] <= 120
                 and r["band_std_L"] <= 22 and r["worst_cell_object_pct"] <= 10)
    if verbose:
        print(json.dumps({k: v for k, v in r.items() if k != "per_cell_object_pct"}, indent=1))
    return r


if __name__ == "__main__":
    key = sys.argv[1] if len(sys.argv) > 1 else "desktop"
    out = [band_report(p, key) for p in sys.argv[2:]]
    json.dump(out, open(f"_qa/band_{key}.json", "w"), indent=1)
