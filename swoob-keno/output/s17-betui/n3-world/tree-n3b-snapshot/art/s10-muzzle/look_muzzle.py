"""Sheets, gifs and count heatmaps from measure_muzzle.mjs output (rigotty, INT-C3).
   python art/s10-muzzle/look_muzzle.py <variant> [case ...]      (run from swoob-keno/)
Reads numbers/<variant>*.json for canvas sizes, frames from the archive; writes sheets/gifs/heatmaps to
art/s10-muzzle/render/<variant>/ (small files) - the raw frames stay in C:/Users/Erstr/swoobz-archive/keno-s10-muzzle/."""
import json, sys, glob, os
import numpy as np
from PIL import Image, ImageDraw

ROOT = os.getcwd()
V = sys.argv[1]
ONLY = sys.argv[2:]
ARCH = f"C:/Users/Erstr/swoobz-archive/keno-s10-muzzle/{V}"
OUT = f"{ROOT}/art/s10-muzzle/render/{V}"
os.makedirs(OUT, exist_ok=True)
cases = {}
for f in sorted(glob.glob(f"{ROOT}/art/s10-muzzle/numbers/{V}*.json")):
    for c in json.load(open(f))["cases"]:
        cases[c["id"]] = c


def crop_box(c, fr):
    """tight box around everything that ever differs from frame 0 (+pad), so the muzzle is big in the sheet"""
    d = np.abs(fr.astype(int) - fr[0:1].astype(int)).max(axis=(0, 3)) > 6
    ys, xs = np.nonzero(d)
    if not len(xs):
        return 0, 0, fr.shape[2], fr.shape[1]
    p = 12
    return max(0, xs.min() - p), max(0, ys.min() - p), min(fr.shape[2], xs.max() + p), min(fr.shape[1], ys.max() + p)


for cid, c in cases.items():
    if ONLY and cid not in ONLY:
        continue
    W, H = c["canvas"]["W"], c["canvas"]["H"]
    raw = np.fromfile(f"{ARCH}/{cid}.frames.bin", dtype=np.uint8)
    n = raw.size // (W * H * 4)
    fr = raw[: n * W * H * 4].reshape(n, H, W, 4)[..., :3]
    x0, y0, x1, y1 = crop_box(c, fr)
    cw, ch = x1 - x0, y1 - y0
    sc = max(1, int(220 / max(cw, ch))) if max(cw, ch) < 220 else 1
    tiles = [Image.fromarray(fr[i, y0:y1, x0:x1]).resize((cw * sc, ch * sc), Image.NEAREST) for i in range(n)]
    cols = 10
    rows = (n + cols - 1) // cols
    tw, th = tiles[0].size
    sheet = Image.new("RGB", (cols * tw, rows * (th + 14)), (20, 20, 20))
    dr = ImageDraw.Draw(sheet)
    for i, t in enumerate(tiles):
        X, Y = (i % cols) * tw, (i // cols) * (th + 14)
        sheet.paste(t, (X, Y + 14))
        dr.text((X + 2, Y + 1), f"f{i} {i * 1000 / 60:.0f}ms", fill=(230, 230, 230))
    sheet.save(f"{OUT}/sheet_{cid}.png")
    tiles[0].save(f"{OUT}/{cid}.gif", save_all=True, append_images=tiles[1:], duration=int(1000 / 60 + 0.5), loop=0)
    # heatmaps: per-pixel max transitions in any 1 s window (general, red) over the whole run; >= 7 = fail
    for kind in ("gmax", "rmax"):
        m = np.fromfile(f"{ARCH}/{cid}.{kind}.bin", dtype=np.uint8).reshape(H, W)[y0:y1, x0:x1]
        bgi = fr[0, y0:y1, x0:x1].astype(float) * 0.35
        col = np.zeros((ch, cw, 3))
        col[(m >= 1) & (m <= 6)] = (40, 200, 60)
        col[(m >= 7) & (m <= 12)] = (255, 200, 0)
        col[m >= 13] = (255, 30, 30)
        a = (m > 0)[..., None]
        img = np.where(a, 0.25 * bgi + 0.75 * col, bgi).astype(np.uint8)
        Image.fromarray(img).resize((cw * sc, ch * sc), Image.NEAREST).save(f"{OUT}/heat_{kind}_{cid}.png")
    print(cid, "frames", n, "crop", (x0, y0, x1, y1), "scale", sc)
