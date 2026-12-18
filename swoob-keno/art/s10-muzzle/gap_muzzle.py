"""Barrel-to-fireball gap per frame (rigotty round 2), from measure_muzzle2.mjs gap frames.
gap = min Euclidean distance (device px) from a FIREBALL-layer pixel (|comp - bg| > 8 in any channel) to a BODY-layer pixel
(|comp - bg| > 8) inside the fireball's bbox grown by 40 CSS px (the barrel mouth; keeps far stones out). 0 or 1 = touching.
FIREBALL layer = slots /^fireball_/ (two-slot designs) or the muzzle slots while their attachment is muzzle_flash_0 (single-slot).
Same definition as gateotty's gv_gap.py (threshold 8, 40 px mouth radius), so round-1 'new' must read 0 / 2.8 / 5.8.
   python art/s10-muzzle/gap_muzzle.py <variant> <case>      (cwd = swoob-keno/)"""
import json, sys, os
import numpy as np
from scipy import ndimage as ndi

V, CID = sys.argv[1], sys.argv[2] + (sys.argv[3] if len(sys.argv) > 3 else "")   # optional TAG
r = json.load(open(f"art/s10-muzzle/numbers/r2/{V}__{CID}.json"))
W, H, dpr = r["canvas"]["W"], r["canvas"]["H"], r["canvas"]["dpr"]
N = W * H
raw = np.fromfile(f"C:/Users/Erstr/swoobz-archive/keno-s10-muzzle/r2/{V}/{CID}.gap.bin", np.uint8).reshape(-1, 2, H, W, 4)[..., :3].astype(int)
bg = np.fromfile(f"C:/Users/Erstr/swoobz-archive/keno-s10-muzzle/r2/{V}/{CID}.bg.bin", np.uint8).reshape(H, W, 3).astype(int)
two = bool(r["layers"]["FBS"])
rows = []
for (body, fb), g in zip(raw, r["gapFrames"]):
    t = g["t"]
    k = 0 if t < r["pre"] + r["step"] - 5 else 1
    dt = round(t - (r["pre"] + k * r["step"]), 1)
    fm = np.abs(fb - bg).max(-1) > 8
    if not two and not g["fbSingleSlotFireballShowing"]:
        fm[:] = False
    if not fm.any():
        rows.append((k, dt, None)); continue
    ys, xs = np.nonzero(fm)
    pad = int(round(40 * dpr))
    y0, y1, x0, x1 = max(0, ys.min() - pad), min(H, ys.max() + pad + 1), max(0, xs.min() - pad), min(W, xs.max() + pad + 1)
    bm = np.zeros((H, W), bool)
    bm[y0:y1, x0:x1] = (np.abs(body - bg).max(-1) > 8)[y0:y1, x0:x1]
    d = ndi.distance_transform_edt(~bm)
    rows.append((k, dt, round(float(d[fm].min()) / dpr, 1)))
out = {"variant": V, "case": CID, "unit": "CSS px (device px / dpr)", "rows": rows,
       "maxGapWhileFireballShows": max([x[2] for x in rows if x[2] is not None and x[1] >= 0] or [0])}
json.dump(out, open(f"art/s10-muzzle/numbers/r2/gap_{V}__{CID}.json", "w"), indent=1)
print(V, CID, "gap (shot, dt ms, CSS px):", [x for x in rows if x[1] >= -1], "max", out["maxGapWhileFireballShows"])
