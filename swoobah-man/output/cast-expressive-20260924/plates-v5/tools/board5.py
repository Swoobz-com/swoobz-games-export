# -*- coding: utf-8 -*-
"""plateotty v5 board: BEFORE (r3 export) | AFTER (only front/stub-L swapped) for hit f5 and idle-break B peak (f7, stub-L +120 deg),
at 1x (game px = the 12x render box-downsampled by 12), 3x (box by 4) and 12x (the render itself, cropped on the stub-L root and, for the hit,
on the stub-R pocket with the sheet's enclosed-hole pixels outlined magenta). Background = the gateotty dark plate (0.16, 0.15, 0.24)."""
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi
import v5lib as V

BG = np.array([0.16, 0.15, 0.24]) * 255
RX, RY, U = V.GW['rx'] * 12, V.GW['ry'] * 12, 12 * 45 / 55


def load(p):
    return np.asarray(Image.open(p).convert('RGBA')).astype(np.float64)


def flat(a):
    al = a[..., 3:4] / 255
    return a[..., :3] * al + BG * (1 - al)


def down(a, f):
    al = a[..., 3:4] / 255
    pm = np.concatenate([a[..., :3] * al, al], -1)
    H, W = a.shape[0] // f * f, a.shape[1] // f * f
    g = pm[:H, :W].reshape(H // f, f, W // f, f, 4).mean((1, 3))
    return g[..., :3] + BG * (1 - g[..., 3:4])


def label(im, txt):
    c = Image.new('RGB', (im.width, im.height + 16), (18, 18, 26))
    c.paste(im, (0, 16)); ImageDraw.Draw(c).text((3, 2), txt, fill=(235, 235, 235))
    return c


def pair(a, b, name, scale=1):
    A = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)); B = Image.fromarray(np.clip(b, 0, 255).astype(np.uint8))
    if scale != 1:
        A = A.resize((A.width * scale, A.height * scale), Image.NEAREST); B = B.resize((B.width * scale, B.height * scale), Image.NEAREST)
    c = Image.new('RGB', (A.width * 2 + 6, A.height), (255, 255, 255)); c.paste(A, (0, 0)); c.paste(B, (A.width + 6, 0))
    return label(c, f'{name}  BEFORE | AFTER')


def sheet_hole_boxes(cell):
    g = V.sheet_geo(); al = cell[..., 3]
    bg, nb = ndi.label(al < 128)
    border = set(np.unique(np.concatenate([bg[0], bg[-1], bg[:, 0], bg[:, -1]]))) - {0}
    out = []
    for k in range(1, nb + 1):
        if k in border:
            continue
        for y, x in np.argwhere(bg == k):
            cx, cy = x + g['x0'], y + g['y0']                      # sheet canvas px; 2 sheet px per rig unit
            X0, X1 = (cx - V.L.CANVAS['thief']['rx']) / 2, (cx + 1 - V.L.CANVAS['thief']['rx']) / 2
            Y0, Y1 = (V.L.CANVAS['thief']['ry'] - cy) / 2, (V.L.CANVAS['thief']['ry'] - cy - 1) / 2
            out.append((RX + X0 * U, RY - Y0 * U, RX + X1 * U, RY - Y1 * U, int((bg == k).sum())))
    return out


def board(sc, old, new, rec, skins, out_png, cells0, cells1):
    rows = []
    for name, clip, i in (('hit f5', 'hit', 5), ('idle-break B peak f7', 'idle_break_b', 7)):
        p = rec[clip][i]
        a, b = load(sc / 'id_hi_old' / f'{p}.png'), load(sc / 'id_hi_new' / f'{p}.png')
        m = a[..., 3] > 0
        ys, xs = np.nonzero(m)
        y0, y1 = (ys.min() // 12) * 12 - 24, (ys.max() // 12 + 1) * 12 + 24
        x0, x1 = (xs.min() // 12) * 12 - 24, (xs.max() // 12 + 1) * 12 + 24
        fa, fb = a[y0:y1, x0:x1], b[y0:y1, x0:x1]
        tiles = [pair(down(fa, 12), down(fb, 12), '1x'), pair(down(fa, 12), down(fb, 12), '1x shown x4 nearest', 4), pair(down(fa, 4), down(fb, 4), '3x')]
        diff = np.abs(a - b).max(-1) > 0
        if diff.any():
            dy, dx = np.nonzero(diff)
            cy, cx = int(dy.mean()), int(dx.mean())
        else:
            cy, cx = RY - 22 * 12, RX + 18 * 12
        c0, c1 = max(0, cy - 110), max(0, cx - 110)
        ca, cb = flat(a)[c0:c0 + 220, c1:c1 + 220], flat(b)[c0:c0 + 220, c1:c1 + 220]
        tiles.append(pair(ca, cb, '12x  stub-L root (F_stub-L straight cut)'))
        if clip == 'hit':
            boxes = sheet_hole_boxes(cells0[p])
            big = [bx for bx in boxes if bx[4] >= 2]
            if big:
                hy = int(np.mean([(bx[1] + bx[3]) / 2 for bx in big])); hx = int(np.mean([(bx[0] + bx[2]) / 2 for bx in big]))
                r0, r1 = max(0, hy - 110), max(0, hx - 110)
                pa, pb = flat(a)[r0:r0 + 220, r1:r1 + 220].copy(), flat(b)[r0:r0 + 220, r1:r1 + 220].copy()
                for arr, cl in ((pa, cells0[p]), (pb, cells1[p])):
                    for bx in [q for q in sheet_hole_boxes(cl) if q[4] >= 2]:
                        X0, Y0, X1, Y1 = int(bx[0]) - r1, int(bx[1]) - r0, int(bx[2]) - r1, int(bx[3]) - r0
                        for yy in (Y0, Y1 - 1):
                            if 0 <= yy < 220:
                                arr[yy, max(0, X0):max(0, min(220, X1))] = [255, 0, 255]
                        for xx in (X0, X1 - 1):
                            if 0 <= xx < 220:
                                arr[max(0, Y0):max(0, min(220, Y1)), xx] = [255, 0, 255]
                tiles.append(pair(pa, pb, '12x  stub-R pocket (X1: sheet holes outlined magenta)'))
        W = sum(t.width for t in tiles) + 10 * (len(tiles) + 1); H = max(t.height for t in tiles) + 20
        row = Image.new('RGB', (W, H + 18), (30, 30, 40))
        ImageDraw.Draw(row).text((8, 4), f'{name}  ({p})', fill=(255, 220, 120))
        x = 10
        for t in tiles:
            row.paste(t, (x, 22)); x += t.width + 10
        rows.append(row)
    W = max(r.width for r in rows); H = sum(r.height for r in rows)
    out = Image.new('RGB', (W, H), (30, 30, 40)); y = 0
    for r in rows:
        out.paste(r, (0, y)); y += r.height
    out_png.parent.mkdir(parents=True, exist_ok=True)
    out.save(out_png)
    return out_png
