"""QA montage + the per-class measurement table.

REGISTER CHECK, and the frame it is measured in: edge density (variance of a 3x3 Laplacian of
L) is NOT comparable across assets held at different pixel scales, so every register number
here is taken IN ONE PIXEL FRAME -- the assembled 2048 px desktop mock -- on the region each
class actually occupies there. Comparing a 1119 px boat file against a 2048 px plate would
have made the boats look like a different render register purely because they are bigger.
"""
import sys, json
sys.dont_write_bytecode = True
import numpy as np
from PIL import Image, ImageDraw
import lib_measure as M
from pick_sea import object_mask
from assemble import board_rect, cells, COLS_ROWS

PLATE = "sea/sea_landscape.png"
TIERS = ["wood", "steel", "cruiser"]


def checker(size, c=20):
    xs = (np.arange(size[0]) // c)[None, :]
    ys = (np.arange(size[1]) // c)[:, None]
    m = (xs + ys) % 2 == 0
    return Image.fromarray(np.where(m[..., None], [208, 208, 208], [128, 128, 128]).astype("uint8")).convert("RGBA")


def register_table():
    a = M.load(PLATE)
    H, W = a.shape[:2]
    rgb = a[..., :3]
    rock, surf, obj = object_mask(rgb)
    rect = board_rect(W, H, "desktop")
    x0, y0, x1, y1 = rect
    water = np.zeros((H, W), bool)
    water[y0:y1, x0:x1] = True
    water &= ~obj
    out = {"frame": "assembled desktop mock, 2048 px wide",
           "sea_openWater": round(M.edgevar(rgb, water), 1),
           "emplacement_rock": round(M.edgevar(rgb, rock), 1)}
    # boats at their ASSEMBLED size inside a cell
    cs = cells(rect, *COLS_ROWS["desktop"])
    cw, ch = cs[0][2] - cs[0][0], cs[0][3] - cs[0][1]
    for t in TIERS:
        b = Image.open(f"boats/{t}_idle.png").convert("RGBA")
        s = min(cw * 0.82 / b.width, ch * 0.82 / b.height)
        b = b.resize((max(1, int(b.width * s)), max(1, int(b.height * s))), Image.LANCZOS)
        arr = np.asarray(b).astype(np.float32)
        out[f"boat_{t}"] = round(M.edgevar(arr[..., :3], arr[..., 3] > 127), 1)
        out[f"boat_{t}_displayPx"] = [b.width, b.height]
    g = Image.open("gun/gun_cut.png").convert("RGBA")
    s = W / M.load("_raw/sea_B4.png").shape[1]
    g = g.resize((max(1, int(g.width * s)), max(1, int(g.height * s))), Image.LANCZOS)
    ga = np.asarray(g).astype(np.float32)
    out["gun_cut"] = round(M.edgevar(ga[..., :3], ga[..., 3] > 127), 1)
    out["gun_displayPx"] = [g.width, g.height]
    return out


def montage(path="qa_montage.png"):
    tiles = []

    def label(im, text):
        im = im.convert("RGB")
        d = ImageDraw.Draw(im)
        d.rectangle([0, 0, im.width, 26], fill=(10, 12, 16))
        d.text((8, 7), text, fill=(240, 240, 240))
        return im

    desk = Image.open("_qa/mock_desktop.png").convert("RGB")
    W = 1600
    desk = desk.resize((W, int(desk.height * W / desk.width)), Image.LANCZOS)
    tiles.append(label(desk, "ASSEMBLED DESKTOP  sea_landscape.png 2048x1143 + 8x5 board + boats"))

    ph = Image.open("_qa/mock_phone.png").convert("RGB")
    ph = ph.resize((int(ph.width * 700 / ph.height), 700), Image.LANCZOS)
    intr = Image.open("_qa/intrusion_B4.png").convert("RGB")
    intr = intr.resize((W - ph.width - 8, int(intr.height * (W - ph.width - 8) / intr.width)), Image.LANCZOS)
    row = Image.new("RGB", (W, max(ph.height, intr.height)), (18, 18, 18))
    row.paste(label(ph, "PHONE 1152x2064 + 5x8 board"), (0, 0))
    row.paste(label(intr, "INTRUSION CENSUS (red = emplacement material inside the board rect)"), (ph.width + 8, 0))
    tiles.append(row)

    bs = Image.open("_qa/boats_sheets.png").convert("RGBA")
    bg = checker(bs.size)
    bg.alpha_composite(bs)
    bs = bg.resize((W // 2, int(bs.height * (W // 2) / bs.width)), Image.LANCZOS)
    gs = Image.open("_qa/gun_recoil_strip.png").convert("RGB")
    gs = gs.resize((W - bs.width - 8, int(gs.height * (W - bs.width - 8) / gs.width)), Image.LANCZOS)
    gc = Image.open("gun/gun_cut.png").convert("RGBA")
    gcb = checker(gc.size)
    gcb.alpha_composite(gc)
    gcb = gcb.resize((W - bs.width - 8, int(gc.height * (W - bs.width - 8) / gc.width)), Image.LANCZOS)
    right = Image.new("RGB", (W - bs.width - 8, gs.height + gcb.height + 8), (18, 18, 18))
    right.paste(label(gs, "GUN RECOIL 0 / -16 / -28 px over base_patch (inpainted rock, no hole)"), (0, 0))
    right.paste(label(gcb.convert("RGB"), "gun_cut.png over checkerboard"), (0, gs.height + 8))
    row2 = Image.new("RGB", (W, max(bs.height, right.height)), (18, 18, 18))
    row2.paste(label(bs.convert("RGB"), "BOATS 2x1 sheets  idle | lit  (over checkerboard)"), (0, 0))
    row2.paste(right, (bs.width + 8, 0))
    tiles.append(row2)

    H = sum(t.height + 8 for t in tiles)
    out = Image.new("RGB", (W, H), (18, 18, 18))
    y = 0
    for t in tiles:
        out.paste(t, (0, y))
        y += t.height + 8
    out.save(path)
    return out.size


def main():
    man = json.load(open("manifest.json"))
    man["register_edgeDensity"] = register_table()
    M.dump(man, "manifest.json")
    print(json.dumps(man["register_edgeDensity"], indent=1))
    print("montage", montage())


if __name__ == "__main__":
    main()
