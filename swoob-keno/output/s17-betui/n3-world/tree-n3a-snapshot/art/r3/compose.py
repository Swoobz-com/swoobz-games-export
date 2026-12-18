"""Composite: backdrop -> raft deck -> chassis screenshot -> boats in cells -> fx.
Everything is placed in the SHIPPED SCREENSHOT frame (1440x900 / 1082x2402), because that is the
only frame in which artotty's rects are true.
"""
import sys, json, math
sys.dont_write_bytecode = True
import numpy as np
from PIL import Image, ImageDraw
import geom as G
import chassis

SHOT = dict(desktop="../../output/shots/desktop-settled.png",
            phone="../../output/shots/pixel7-settled.png")


def base(key, backdrop, deck=None):
    view = G.DESKTOP_VIEW if key == "desktop" else G.PHONE_VIEW
    bg = Image.open(backdrop).convert("RGBA").resize(view, Image.LANCZOS)
    if deck:
        d = Image.open(deck).convert("RGBA")
        if d.size != view:
            d = d.resize(view, Image.LANCZOS)
        bg.alpha_composite(d)
    return bg


def with_chassis(key, backdrop, deck=None, boats=None, fx=None, deck_over=None):
    view = G.DESKTOP_VIEW if key == "desktop" else G.PHONE_VIEW
    im = base(key, backdrop, deck)
    ov = chassis.overlay(SHOT[key])
    im.alpha_composite(ov)
    if deck_over:
        dv = Image.open(deck_over).convert("RGBA")
        if dv.size != view:
            dv = dv.resize(view, Image.LANCZOS)
        im.alpha_composite(dv)
    board = G.DESKTOP_BOARD if key == "desktop" else G.PHONE_BOARD
    grid = G.DESKTOP_GRID if key == "desktop" else G.PHONE_GRID
    cell = G.DESKTOP_CELL if key == "desktop" else G.PHONE_CELL
    cs = G.detected_cells(key)
    if boats:
        for idx, path, scale in boats:
            x0, y0, x1, y1 = cs[idx]
            b = Image.open(path).convert("RGBA")
            s = min((x1 - x0) * scale / b.width, (y1 - y0) * scale / b.height)
            b = b.resize((max(1, int(b.width * s)), max(1, int(b.height * s))), Image.LANCZOS)
            im.alpha_composite(b, (int(x0 + ((x1 - x0) - b.width) / 2),
                                   int(y0 + ((y1 - y0) - b.height) / 2)))
    if fx:
        for path, cx, cy, scale in fx:
            f = Image.open(path).convert("RGBA")
            f = f.resize((max(1, int(f.width * scale)), max(1, int(f.height * scale))), Image.LANCZOS)
            arr = np.asarray(im).astype(np.float32)
            fa = np.asarray(f).astype(np.float32)
            x, y = int(cx - f.width / 2), int(cy - f.height / 2)
            x0, y0 = max(0, x), max(0, y)
            x1, y1 = min(view[0], x + f.width), min(view[1], y + f.height)
            if x1 <= x0 or y1 <= y0:
                continue
            sub = fa[y0 - y:y1 - y, x0 - x:x1 - x]
            a = (sub[..., 3:4] / 255.0)
            arr[y0:y1, x0:x1, :3] = np.clip(arr[y0:y1, x0:x1, :3] + sub[..., :3] * a, 0, 255)
            im = Image.fromarray(arr.astype(np.uint8), "RGBA")
    return im


if __name__ == "__main__":
    key = sys.argv[1]
    im = with_chassis(key, sys.argv[2])
    im.convert("RGB").save(sys.argv[3])
    print("wrote", sys.argv[3], im.size)
