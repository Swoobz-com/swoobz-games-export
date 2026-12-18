"""Detect the DS cell faces in a shipped screenshot instead of deriving them from the board rect.

Why: the deck's 40 punched holes lined up with the top two rows of the phone board and drifted a
whole gap by row 8. The cause is that the quoted phone board rect (40,137)-(1042,1714) does not
describe the cell grid: the cell faces measure 163 px tall on a 181.5 px pitch starting at y 136,
so the last row ends at y ~1570, not 1714. A punched hole is a REGISTRATION, and a registration is
solved from the artefact it must line up with, never from a number in a document.

Method: the cell face is one flat colour (phone #1b2028 at 8-bit (27,32,40); desktop the same face
colour over a darker panel). Mask it, project onto each axis, and take the runs. The function
prints the detected pitch and the count so a wrong detection is visible immediately.
"""
import sys, json
sys.dont_write_bytecode = True
import numpy as np
from PIL import Image

FACE = dict(phone=(27, 32, 40), desktop=(27, 32, 40))
EXPECT = dict(phone=(5, 8), desktop=(8, 5))
# the quoted board rects (artotty), used ONLY as the lattice's index origin
QUOTED = dict(desktop=(448, 113), phone=(40, 137))


def runs(v, thresh):
    out, s = [], None
    for i, x in enumerate(v > thresh):
        if x and s is None:
            s = i
        elif not x and s is not None:
            out.append((s, i))
            s = None
    if s is not None:
        out.append((s, len(v)))
    return out


def _complete(spans, n, ref0):
    if len(spans) >= n or len(spans) < 2:
        return spans[:n], 0
    size = int(np.median([b - a for a, b in spans]))
    pitch = float(np.median(np.diff([a for a, b in spans])))
    # the detected spans may be non-adjacent; snap each to a lattice index off the first
    # Index each detected span against the QUOTED rect's origin, not against the first detected
    # span. Anchoring on the first detected span assumes it is index 0; on the desktop shot the
    # first three surviving rows are rows 2-4 (rows 0-1 hold picked/disabled cells that are not
    # the face colour), and that assumption pushed the whole lattice two rows down - a boat ended
    # up floating in open water 40 px below the board.
    idx = [int(round((a - ref0) / pitch)) for a, b in spans]
    a0 = float(np.mean([a - i * pitch for (a, b), i in zip(spans, idx)]))
    out = [(int(round(a0 + i * pitch)), int(round(a0 + i * pitch + size))) for i in range(n)]
    return out, n - len(spans)


def detect(shot, key, tol=10):
    a = np.asarray(Image.open(shot).convert("RGB")).astype(np.float32)
    m = np.abs(a - np.array(FACE[key], np.float32)).max(-1) < tol
    cols, rows = EXPECT[key]
    H, W = m.shape
    rr = [r for r in runs(m.sum(1), 0.18 * W) if r[1] - r[0] > 0.02 * H]
    cc = [c for c in runs(m.sum(0), 0.18 * H) if c[1] - c[0] > 0.02 * W]
    # keep the N largest runs on each axis, in order
    rr = sorted(sorted(rr, key=lambda r: r[0] - r[1])[:rows])
    cc = sorted(sorted(cc, key=lambda c: c[0] - c[1])[:cols])
    # Picked / drawn / disabled cells are NOT the face colour, so on the desktop shot only 3 of 5
    # rows and 4 of 8 columns survive the mask. Rebuild the missing ones from the detected pitch,
    # anchored on the detected spans: a grid is a lattice, and a lattice is fully determined by a
    # pitch and one member. The synthesis is reported so it can be checked.
    ref = QUOTED[key]
    rr, r_syn = _complete(rr, rows, ref[1])
    cc, c_syn = _complete(cc, cols, ref[0])
    cells = []
    for (y0, y1) in rr:
        for (x0, x1) in cc:
            cells.append((x0, y0, x1, y1))
    info = dict(key=key, shot=shot, rows_found=len(rr), cols_found=len(cc),
                expect=[cols, rows],
                row_spans=rr, col_spans=cc,
                synthesised_rows=r_syn, synthesised_cols=c_syn,
                cell_w=int(np.median([c[1] - c[0] for c in cc])) if cc else 0,
                cell_h=int(np.median([r[1] - r[0] for r in rr])) if rr else 0,
                pitch_x=round(float(np.median(np.diff([c[0] for c in cc]))), 1) if len(cc) > 1 else 0,
                pitch_y=round(float(np.median(np.diff([r[0] for r in rr]))), 1) if len(rr) > 1 else 0,
                board_rect_detected=[cc[0][0], rr[0][0], cc[-1][1], rr[-1][1]] if cc and rr else None)
    return cells, info


if __name__ == "__main__":
    out = {}
    for key, shot in [("desktop", "../../output/shots/desktop-settled.png"),
                      ("phone", "../../output/shots/pixel7-settled.png")]:
        cells, info = detect(shot, key)
        out[key] = info
        print(json.dumps(info, indent=1))
    json.dump(out, open("_qa/grid.json", "w"), indent=1)
