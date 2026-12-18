"""ROUND 2 variant of compare_muzzle.py (reads measure_muzzle2.mjs output). Old vs new side by side (rigotty, INT-C3): per case a 60-frame sheet + gif (orig left, new right, same viewport crop),
plus the rest-frame identity check (the frame before the first shot must be byte-equal between orig and new).
   python art/s10-muzzle/compare_muzzle.py [A=orig] [B=new] [case ...]      (run from swoob-keno/)"""
import json, sys, os
import numpy as np
from PIL import Image, ImageDraw

ROOT = os.getcwd()
A = sys.argv[1] if len(sys.argv) > 1 else "new"
B = sys.argv[2] if len(sys.argv) > 2 else "new2"
CASES = sys.argv[3:] or ["desktop-normal", "desktop-turbo", "desktop-br-normal", "phone-normal", "phone-turbo"]
ARCH = "C:/Users/Erstr/swoobz-archive/keno-s10-muzzle/r2"
OUT = f"{ROOT}/art/s10-muzzle/render/compare_{A}_vs_{B}"
os.makedirs(OUT, exist_ok=True)


def frames_vp(v, cid):
    """kept frames placed into viewport device px (so two variants with different canvas bounds line up)."""
    c = json.load(open(f"{ROOT}/art/s10-muzzle/numbers/r2/{v}__{cid}.json"))
    W, H, ox, oy = c["canvas"]["W"], c["canvas"]["H"], c["canvas"]["ox"], c["canvas"]["oy"]
    raw = np.fromfile(f"{ARCH}/{v}/{cid}.frames.bin", dtype=np.uint8)
    n = raw.size // (W * H * 4)
    return raw[: n * W * H * 4].reshape(n, H, W, 4)[..., :3], ox, oy


res = {}
for cid in CASES:
    try:
        fa, oxa, oya = frames_vp(A, cid)
        fb, oxb, oyb = frames_vp(B, cid)
    except FileNotFoundError as e:
        print("skip", cid, e)
        continue
    n = min(len(fa), len(fb))
    # common viewport rect of the two canvases
    X0, Y0 = max(oxa, oxb), max(oya, oyb)
    X1, Y1 = min(oxa + fa.shape[2], oxb + fb.shape[2]), min(oya + fa.shape[1], oyb + fb.shape[1])
    ca = fa[:n, Y0 - oya:Y1 - oya, X0 - oxa:X1 - oxa]
    cb = fb[:n, Y0 - oyb:Y1 - oyb, X0 - oxb:X1 - oxb]
    rest_equal = bool(np.array_equal(ca[0], cb[0]))
    rest_maxdiff = int(np.abs(ca[0].astype(int) - cb[0].astype(int)).max())
    d = (np.abs(ca.astype(int) - ca[0:1].astype(int)).max(axis=(0, 3)) > 6) | (np.abs(cb.astype(int) - cb[0:1].astype(int)).max(axis=(0, 3)) > 6)
    ys, xs = np.nonzero(d)
    p = 10
    x0, y0, x1, y1 = max(0, xs.min() - p), max(0, ys.min() - p), min(d.shape[1], xs.max() + p), min(d.shape[0], ys.max() + p)
    w, h = x1 - x0, y1 - y0
    sc = 0.5 if max(w, h) > 400 else 1.0   # phone dpr 3: halve
    tw, th = int(w * sc), int(h * sc)
    pairs = []
    for i in range(n):
        im = Image.new("RGB", (2 * tw + 6, th + 14), (15, 15, 15))
        im.paste(Image.fromarray(ca[i, y0:y1, x0:x1]).resize((tw, th), Image.LANCZOS), (0, 14))
        im.paste(Image.fromarray(cb[i, y0:y1, x0:x1]).resize((tw, th), Image.LANCZOS), (tw + 6, 14))
        dr = ImageDraw.Draw(im)
        dr.text((2, 1), f"{A}  f{i} {i * 1000 / 60:.0f}ms", fill=(230, 230, 230))
        dr.text((tw + 8, 1), B, fill=(230, 230, 230))
        pairs.append(im)
    pairs[0].save(f"{OUT}/{cid}.gif", save_all=True, append_images=pairs[1:], duration=17, loop=0)
    cols = 6
    rows = (n + cols - 1) // cols
    pw, ph = pairs[0].size
    sheet = Image.new("RGB", (cols * pw, rows * ph), (0, 0, 0))
    for i, im in enumerate(pairs):
        sheet.paste(im, ((i % cols) * pw, (i // cols) * ph))
    sheet.save(f"{OUT}/sheet_{cid}.png")
    res[cid] = {"frames": n, "rest_frame_equal": rest_equal, "rest_frame_maxdiff": rest_maxdiff, "crop_vp": [int(X0 + x0), int(Y0 + y0), int(w), int(h)]}
    print(cid, res[cid])
json.dump(res, open(f"{OUT}/compare.json", "w"), indent=1)
