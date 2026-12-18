"""Register the raft deck under the board and punch the 40 cells out of it.

The deck exists to make the board part of the harbour: after the punch the ONLY deck pixels that
survive are the DS gutters between the cells and a 4 px inset inside each cell face. So the gate is
on the gutter, not on the whole plate: gutter mean L in 60-90, max 130 (THEME-AND-GRAMMAR sec.4).

The raft region is found by a TIMBER classifier (warm hue, not water) with its control printed on
a known-water patch, not by eye, and the crop is taken at the board's own aspect so the planks are
never stretched.
"""
import sys, os, json, math
sys.dont_write_bytecode = True
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
import geom as G
import measure_backdrop as MB

INSET = 4          # px of deck that shows inside each cell face, at view scale
MARGIN = 14        # px of deck that shows outside the board rect, at view scale


def timber_mask(rgb):
    h, s, v = MB.hsv(rgb)
    return (s > 0.20) & (h > 8) & (h < 55) & (v > 70)


def raft_rect(src):
    rgb = np.asarray(Image.open(src).convert("RGB")).astype(np.float32)
    m = timber_mask(rgb)
    rows = m.sum(1); cols = m.sum(0)
    # 0.10 let the fort in the plate's top-right corner extend the rect to the top edge; the raft
    # is the only thing that is timber across a THIRD of a row, so that is the threshold.
    ry = np.nonzero(rows > 0.35 * m.shape[1])[0]
    rx = np.nonzero(cols > 0.35 * m.shape[0])[0]
    ctrl_water = float(m[20:60, 20:60].mean())     # the plate's top-left corner is open water
    ctrl_deck = float(m[m.shape[0] // 2 - 20:m.shape[0] // 2 + 20,
                        m.shape[1] // 2 - 20:m.shape[1] // 2 + 20].mean())
    return (int(rx[0]), int(ry[0]), int(rx[-1]) + 1, int(ry[-1]) + 1), dict(
        control_timber_pct_on_open_water=round(ctrl_water * 100, 3),
        control_timber_pct_on_deck_centre=round(ctrl_deck * 100, 3))


def _gutter_mask(view, board, grid, cell, key):
    m = Image.new("L", view, 255)
    d = ImageDraw.Draw(m)
    for (a, b, c, e) in G.detected_cells(key):
        d.rounded_rectangle([a + INSET, b + INSET, c - INSET, e - INSET],
                            radius=int((e - b - 2 * INSET) * 0.16), fill=0)
    arr = np.asarray(m) > 127
    keep = np.zeros(arr.shape, bool)
    keep[board[1]:board[3], board[0]:board[2]] = True
    return arr & keep


def _solve_deck_scale(rgb, mask, target=75.0):
    """A per-channel GAMMA was the first attempt and it turned the tan plank ORANGE-RED: gamma
    compresses the low channels harder than the high one, so hue and saturation both move. A flat
    RGB MULTIPLY moves luma and leaves the channel ratios, i.e. hue and saturation, untouched.
    Solved, not guessed, against the gutter mean."""
    if not mask.any():
        return 1.0
    L = MB.luma(rgb)
    cur = float(L[mask].mean())
    return round(min(1.0, target / max(cur, 1e-3)), 4)


def _solve_deck_knee(rgb, mask, cap=126.0):
    L = MB.luma(rgb)
    if not mask.any() or L[mask].max() <= cap:
        return 1.0
    lo, hi = 0.0, 1.0
    for _ in range(26):
        k = (lo + hi) / 2
        t = np.where(L > 100.0, 100.0 + (L - 100.0) * k, L)
        if t[mask].max() > cap:
            hi = k
        else:
            lo = k
    return round(lo, 4)


def build(src, key, out_png, out_qa=None):
    view = G.DESKTOP_VIEW if key == "desktop" else G.PHONE_VIEW
    board = G.DESKTOP_BOARD if key == "desktop" else G.PHONE_BOARD
    grid = G.DESKTOP_GRID if key == "desktop" else G.PHONE_GRID
    cell = G.DESKTOP_CELL if key == "desktop" else G.PHONE_CELL

    # the deck's own rect comes from the DETECTED lattice, not from the quoted board rect: the
    # quoted phone bottom (1714) is 148 px below the last row the DS actually paints, and a deck
    # sized to it left an empty plank apron under the board.
    cs = G.detected_cells(key)
    x0 = int(min(c[0] for c in cs)); y0 = int(min(c[1] for c in cs))
    x1 = int(max(c[2] for c in cs)); y1 = int(max(c[3] for c in cs))
    dx0, dy0 = x0 - MARGIN, y0 - MARGIN
    dw, dh = (x1 - x0) + 2 * MARGIN, (y1 - y0) + 2 * MARGIN
    ar = dw / dh

    rr, ctrl = raft_rect(src)
    im = Image.open(src).convert("RGB").crop(rr)
    # take the largest sub-rect of the raft at the destination aspect, centred
    W, H = im.size
    if W / H > ar:
        ww, hh = int(round(H * ar)), H
    else:
        ww, hh = W, int(round(W / ar))
    im = im.crop(((W - ww) // 2, (H - hh) // 2, (W - ww) // 2 + ww, (H - hh) // 2 + hh))
    im = im.resize((dw, dh), Image.LANCZOS).convert("RGBA")

    # SOLVED exposure, not a re-roll: the raw plank is a midday sun-bleached surface at gutter
    # mean L 141.5 / max 220, and the deck lives INSIDE the playfield band where sec.4 caps it at
    # 60-90 mean / 130 max. One RGB scale, solved from the gutter mean, gets there without
    # touching the plank's geometry, hue or saturation.
    arr0 = np.asarray(im).astype(np.float32)
    probe = _gutter_mask(view, board, grid, cell, key)
    g = _solve_deck_scale(arr0[..., :3], probe[dy0:dy0 + dh, dx0:dx0 + dw], target=75.0)
    arr0[..., :3] = np.clip(arr0[..., :3] * g, 0, 255)

    # The gamma fixes the MEAN but not the MAX: the foam waterline and the rope highlight are a
    # few hundred pixels at L 165 and sec.4 caps the band at 130. A second gamma would crush the
    # whole deck, so the highlight gets its own knee: everything under L 100 is untouched, above
    # it the luma is compressed by a solved factor, applied as a per-pixel RGB scale so hue and
    # saturation are unchanged.
    knee = _solve_deck_knee(arr0[..., :3], probe[dy0:dy0 + dh, dx0:dx0 + dw], cap=126.0)
    L0 = MB.luma(arr0[..., :3])
    tgt = np.where(L0 > 100.0, 100.0 + (L0 - 100.0) * knee, L0)
    arr0[..., :3] *= (tgt / np.maximum(L0, 1e-3))[..., None]
    arr0[..., :3] = np.clip(arr0[..., :3], 0, 255)
    im = Image.fromarray(arr0.astype(np.uint8), "RGBA")

    # punch the cells: each cell face minus a 4 px inset stays DECK-FREE (the DS paints it opaque)
    layer = Image.new("RGBA", view, (0, 0, 0, 0))
    layer.paste(im, (dx0, dy0))
    mask = Image.new("L", view, 255)
    d = ImageDraw.Draw(mask)
    holes = []
    for (a, b, c, e) in G.detected_cells(key):
        hx0, hy0, hx1, hy1 = a + INSET, b + INSET, c - INSET, e - INSET
        d.rounded_rectangle([hx0, hy0, hx1, hy1], radius=int((hy1 - hy0) * 0.16), fill=0)
        holes.append((hx0, hy0, hx1, hy1))
    arr = np.asarray(layer).astype(np.float32)
    arr[..., 3] = arr[..., 3] * (np.asarray(mask).astype(np.float32) / 255.0)
    out = Image.fromarray(arr.astype(np.uint8), "RGBA")
    out.save(out_png)

    # measure the gutter: deck pixels that survived, inside the board rect
    a = np.asarray(out).astype(np.float32)
    L = MB.luma(a[..., :3])
    vis = a[..., 3] > 127
    inb = np.zeros(vis.shape, bool)
    inb[y0:y1, x0:x1] = True
    gut = vis & inb
    rep = dict(file=out_png, key=key, raft_rect_in_plate=list(rr), deck_rect_in_view=[dx0, dy0, dx0 + dw, dy0 + dh],
               inset_px=INSET, margin_px=MARGIN, cells_punched=len(holes),
               gutter_px=int(gut.sum()),
               gutter_share_of_board_rect=round(float(gut.sum()) / ((x1 - x0) * (y1 - y0)), 4),
               gutter_mean_L=round(float(L[gut].mean()), 1) if gut.any() else None,
               gutter_max_L=round(float(L[gut].max()), 1) if gut.any() else None,
               deck_rgb_scale=g, highlight_knee=knee,
               gutter_PASS=bool(gut.any() and 60 <= L[gut].mean() <= 90 and L[gut].max() <= 130),
               **ctrl)
    return rep


if __name__ == "__main__":
    os.makedirs("deck", exist_ok=True)
    reps = [build("_raw/deck.png", "desktop", "deck/raft_deck.png"),
            build("_raw/deck.png", "phone", "deck/raft_deck_phone.png")]
    print(json.dumps(reps, indent=1))
    json.dump(reps, open("deck/measure.json", "w"), indent=1)
