"""Ship the plates at delivery size, assemble the 8x5 board mock, measure the ladder.

Everything here is measured on the SHIPPED file (after the resample), because resampling
re-creates edge colour and changes every statistic that matters.

Board geometry (desktop): 8 columns x 5 rows, the grid occupying 62 % of the plate width and
70 % of its height, centred -- the same rectangle every gate in this pack uses.
Board geometry (phone):   5 columns x 8 rows, 92 % width, 55 % height, top edge at 14 % of the
plate height. SOLVED, not assumed, against BOTH obstacles: the phone plate's horizon measures
at 14.2 % of the height and the single emplacement rises from the bottom, so the board has a
legal window between them. Sky-behind-the-top-row and rock-behind-the-bottom-row trade off:
12 % -> 2.55 % sky + 1.19 % rock; 14 % -> 0.63 % + 2.22 %; 16 % -> 0.00 % + 3.54 %. 14 % is the
joint minimum. NB the material classifier's "rock" term also catches the grey cloud band, so
the rock figure at low placements is partly cloud.
"""
import sys, json
sys.dont_write_bytecode = True
import numpy as np
from PIL import Image, ImageDraw
import lib_measure as M
from pick_sea import object_mask

SEA_SRC, PHONE_SRC = "_raw/sea_B4.png", "_raw/phone_A.png"
SEA_W, PHONE_W = 2048, 1152
BAND = dict(desktop=(0.62, 0.70, None), phone=(0.92, 0.55, 0.14))
COLS_ROWS = dict(desktop=(8, 5), phone=(5, 8))


def ship(src, dst, width):
    im = Image.open(src).convert("RGB")
    h = int(round(im.height * width / im.width))
    im = im.resize((width, h), Image.LANCZOS)
    im.save(dst)
    return im


def board_rect(W, H, key):
    fw, fh, top = BAND[key]
    x0, x1 = int(W * (1 - fw) / 2), int(W * (1 + fw) / 2)
    if top is None:
        y0, y1 = int(H * (1 - fh) / 2), int(H * (1 + fh) / 2)
    else:
        y0 = int(H * top)
        y1 = y0 + int(H * fh)
    return x0, y0, x1, y1


def cells(rect, cols, rows, gap_frac=0.10):
    x0, y0, x1, y1 = rect
    cw, ch = (x1 - x0) / cols, (y1 - y0) / rows
    g = min(cw, ch) * gap_frac
    out = []
    for r in range(rows):
        for c in range(cols):
            out.append((int(x0 + c * cw + g / 2), int(y0 + r * ch + g / 2),
                        int(x0 + (c + 1) * cw - g / 2), int(y0 + (r + 1) * ch - g / 2)))
    return out


def mock(plate_path, key, out_path, boat_cells=((9, "cruiser", "lit"), (11, "steel", "lit"),
                                                (18, "wood", "idle"), (27, "cruiser", "idle"),
                                                (30, "steel", "lit"))):
    im = Image.open(plate_path).convert("RGBA")
    W, H = im.size
    rect = board_rect(W, H, key)
    cols, rows = COLS_ROWS[key]
    cs = cells(rect, cols, rows)
    d = ImageDraw.Draw(im, "RGBA")
    for i, (cx0, cy0, cx1, cy1) in enumerate(cs):
        d.rounded_rectangle([cx0, cy0, cx1, cy1], radius=int((cy1 - cy0) * 0.16),
                            fill=(15, 19, 26, 205), outline=(46, 58, 70, 230), width=2)
    for idx, tier, state in boat_cells:
        if idx >= len(cs):
            continue
        cx0, cy0, cx1, cy1 = cs[idx]
        b = Image.open(f"boats/{tier}_{state}.png").convert("RGBA")
        s = min((cx1 - cx0) * 0.82 / b.width, (cy1 - cy0) * 0.82 / b.height)
        b = b.resize((max(1, int(b.width * s)), max(1, int(b.height * s))), Image.LANCZOS)
        im.alpha_composite(b, (cx0 + ((cx1 - cx0) - b.width) // 2,
                               cy0 + ((cy1 - cy0) - b.height) // 2))
    im.convert("RGB").save(out_path)
    return rect, cs


def ladder(plate_path, key):
    """mean L per class IN ITS ASSEMBLED PLACE."""
    a = M.load(plate_path)
    H, W = a.shape[:2]
    rgb = a[..., :3]
    rock, surf, obj = object_mask(rgb)
    rect = board_rect(W, H, key)
    x0, y0, x1, y1 = rect
    band = rgb[y0:y1, x0:x1]
    L = M.luma(rgb)
    out = {
        "boardRect": list(rect),
        "sea_playfieldBand": round(float(M.luma(band).mean()), 1),
        "sea_openWaterOnly": round(float(L[(~obj)].mean()), 1),
        "emplacement_rockAndTurret": round(float(L[rock].mean()), 1) if rock.any() else None,
        "surfAndRim": round(float(L[surf].mean()), 1) if surf.any() else None,
    }
    for t in ("wood", "steel", "cruiser"):
        ai = M.load(f"boats/{t}_idle.png")
        al = M.load(f"boats/{t}_lit.png")
        bi = ai[..., 3] > 127
        out[f"boat_{t}_hull"] = round(float(M.luma(ai[..., :3])[bi].mean()), 1)
        d = M.luma(al[..., :3]) - M.luma(ai[..., :3])
        lit = d > 4
        out[f"boat_{t}_litLight"] = round(float(M.luma(al[..., :3])[lit].mean()), 1) if lit.any() else None
    return out


def main():
    manifest = {"generatedBy": "plateotty 2026-09-18", "sourcePlates": {}, "classes": {}}
    sea = ship(SEA_SRC, "sea/sea_landscape.png", SEA_W)
    phone = ship(PHONE_SRC, "phone/sea_portrait.png", PHONE_W)
    manifest["sourcePlates"] = {"sea": SEA_SRC, "phone": PHONE_SRC}

    r1, c1 = mock("sea/sea_landscape.png", "desktop", "_qa/mock_desktop.png")
    r2, c2 = mock("phone/sea_portrait.png", "phone", "_qa/mock_phone.png")

    # per-cell plate brightness BEHIND the board (legibility of the numbers)
    a = M.load("sea/sea_landscape.png")
    L = M.luma(a[..., :3])
    rock, surf, obj = object_mask(a[..., :3])
    per = []
    for i, (x0, y0, x1, y1) in enumerate(c1):
        per.append({"cell": i, "meanL": round(float(L[y0:y1, x0:x1].mean()), 1),
                    "objPct": round(float(obj[y0:y1, x0:x1].mean() * 100), 2)})
    worst = sorted(per, key=lambda p: -p["objPct"])[:6]

    manifest["classes"]["sea"] = {
        "file": "sea/sea_landscape.png", "size": list(sea.size),
        "stats": M.stats("sea/sea_landscape.png", "all"),
        "playfieldBand": M.playfield_band("sea/sea_landscape.png", 0.62, 0.70),
        "boardRect": list(r1), "cellsMeasured": len(c1),
        "worstCellsByObjectCover": worst,
        "ladder": ladder("sea/sea_landscape.png", "desktop"),
    }
    manifest["classes"]["phone"] = {
        "file": "phone/sea_portrait.png", "size": list(phone.size),
        "stats": M.stats("phone/sea_portrait.png", "all"),
        "boardRect": list(r2),
        "bandStats": M.stats("phone/sea_portrait.png", "all",
                             region=(r2[0], r2[1], r2[2], r2[3])),
        "ladder": ladder("phone/sea_portrait.png", "phone"),
    }
    gl = json.load(open("gun/gun-log.json"))
    manifest["classes"]["gun"] = gl
    bl = json.load(open("boats/boats-log.json"))
    manifest["classes"]["boats"] = bl
    M.dump(manifest, "manifest.json")
    print(json.dumps({"sea": manifest["classes"]["sea"]["playfieldBand"],
                      "seaLadder": manifest["classes"]["sea"]["ladder"],
                      "phoneBand": manifest["classes"]["phone"]["bandStats"],
                      "phoneLadder": manifest["classes"]["phone"]["ladder"],
                      "worstCells": worst}, indent=1))


if __name__ == "__main__":
    main()
