"""Geometry of record for round 3. Every rect here is artotty's measured rect
(art/gen/REVIEW-artotty.md §1), expressed as a fraction of the shipped screenshot so it can be
applied to a backdrop at any resolution. L = BT.709 luma 0..255 on the composited-over-black RGB,
same convention as round 2 and as THEME-AND-GRAMMAR.md.
"""

# CSS pixel frames of the shipped screenshots
DESKTOP_VIEW = (1440, 900)
PHONE_VIEW = (1082, 2402)          # device px, DPR 2.625 -> 412.2 x 915.0 CSS

# board rects, in the frames above
DESKTOP_BOARD = (448, 113, 969, 403)        # 8 cols x 5 rows, cell 58x51 CSS
PHONE_BOARD = (40, 137, 1042, 1714)         # 5 cols x 8 rows, cell 188x162 device

DESKTOP_CELL = (58, 51)
PHONE_CELL = (188, 162)
DESKTOP_GRID = (8, 5)
PHONE_GRID = (5, 8)


def dilate(rect, dx, dy, view):
    x0, y0, x1, y1 = rect
    W, H = view
    return (max(0, x0 - dx), max(0, y0 - dy), min(W, x1 + dx), min(H, y1 + dy))


# the playfield band = board rect dilated by ONE cell (THEME-AND-GRAMMAR §4)
DESKTOP_BAND = dilate(DESKTOP_BOARD, DESKTOP_CELL[0], DESKTOP_CELL[1], DESKTOP_VIEW)
PHONE_BAND = dilate(PHONE_BOARD, PHONE_CELL[0], PHONE_CELL[1], PHONE_VIEW)


def frac(rect, view):
    W, H = view
    x0, y0, x1, y1 = rect
    return (x0 / W, y0 / H, x1 / W, y1 / H)


def to_px(fr, size):
    W, H = size
    return (int(round(fr[0] * W)), int(round(fr[1] * H)),
            int(round(fr[2] * W)), int(round(fr[3] * H)))


DESKTOP_BAND_F = frac(DESKTOP_BAND, DESKTOP_VIEW)
DESKTOP_BOARD_F = frac(DESKTOP_BOARD, DESKTOP_VIEW)
PHONE_BAND_F = frac(PHONE_BAND, PHONE_VIEW)
PHONE_BOARD_F = frac(PHONE_BOARD, PHONE_VIEW)


def cells(rect, grid, cell):
    """The real cell faces: grid slots of the measured rect, each holding a cell of the measured
    CSS size, centred in its slot. Returns list of (x0,y0,x1,y1) in the rect's own frame."""
    x0, y0, x1, y1 = rect
    cols, rows = grid
    sw, sh = (x1 - x0) / cols, (y1 - y0) / rows
    cw, ch = cell
    out = []
    for r in range(rows):
        for c in range(cols):
            cx = x0 + (c + 0.5) * sw
            cy = y0 + (r + 0.5) * sh
            out.append((cx - cw / 2, cy - ch / 2, cx + cw / 2, cy + ch / 2))
    return out


if __name__ == "__main__":
    print("desktop band px", DESKTOP_BAND, "frac", [round(v, 4) for v in DESKTOP_BAND_F])
    print("phone   band px", PHONE_BAND, "frac", [round(v, 4) for v in PHONE_BAND_F])


def detected_cells(key, grid_json="_qa/grid.json"):
    """The cell rects the DS actually paints: the QUOTED rect's top-left as the origin, the
    MEASURED pitch from the screenshot, and the quoted CSS cell size.

    Why a hybrid and not one or the other:
      - The quoted PHONE rect is wrong about the pitch. (40,137)-(1042,1714) over 8 rows implies
        197.1 px per row; the screenshot's own cell faces sit on a 181.0 px pitch and the last row
        ends near y 1569. Holes punched on the quoted pitch drifted a whole gap by row 8.
      - The detected spans alone are not a reliable ORIGIN: on the desktop shot only 3 of 5 rows
        and 4 of 8 columns are the face colour (the rest are picked / drawn / disabled), and
        anchoring the lattice on the first surviving run put it two rows low.
    Desktop check: origin 113 + 4 x 59.5 + 51 = 402 against the quoted bottom 403.
    Phone check:   origin 137 + 7 x 181.0 + 162 = 1566 against the quoted bottom 1714 (147 off).
    """
    import json
    info = json.load(open(grid_json))[key]
    cols, rows = (DESKTOP_GRID if key == "desktop" else PHONE_GRID)
    cw, ch = (DESKTOP_CELL if key == "desktop" else PHONE_CELL)
    bx, by = (DESKTOP_BOARD if key == "desktop" else PHONE_BOARD)[:2]
    px, py = info["pitch_x"], info["pitch_y"]
    out = []
    for r in range(rows):
        for c in range(cols):
            x0 = bx + c * px
            y0 = by + r * py
            out.append((x0, y0, x0 + cw, y0 + ch))
    return out
