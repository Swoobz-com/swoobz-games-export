"""gateotty Q3: visible gap between the barrel (BODY layer) and the fireball/smoke (MUZZLE layer) per frame of one shot.
   gap = min Euclidean distance (device px) between muzzle-covered px (|muzzle comp - bg| > 8 levels) and barrel-covered px near the mouth
   (|body comp - bg| > 8, within 40 px of the mouth bone); 0/1 = touching. Also the mouth-to-muzzle-origin bone offset.
   python art/s10-muzzle/verify/gv_gap.py <variant> <case> <shot>   (cwd = swoob-keno/)"""
import json, sys, numpy as np
from scipy import ndimage as ndi
V, C, K = sys.argv[1], sys.argv[2], int(sys.argv[3]); A = f"C:/Users/Erstr/swoobz-archive/keno-s10-muzzle-verify/{V}"
r = json.load(open(f"art/s10-muzzle/verify/numbers/{V}__{C}.json")); S = r["series"]; W, H = r["roiViewport"]["w"], r["roiViewport"]["h"]; n = len(S)
M = np.fromfile(f"{A}/{C}.muzzle.frames.bin", np.uint8).reshape(n, H, W, 3).astype(int); B = np.fromfile(f"{A}/{C}.body.frames.bin", np.uint8).reshape(n, H, W, 3).astype(int)
bg = np.fromfile(f"{A}/{C}.bg.bin", np.uint8).reshape(H, W, 3).astype(int); roi = r["geo"]["roi"]
fa = [c["fireAt"] for c in r["calls"] if "shot" in c][K]; act = "ma" if K % 2 == 0 else "mb"
yy, xx = np.mgrid[0:H, 0:W]; rows = []
for i, s in enumerate(S):
    dt = s["t"] - fa
    if not (-1 <= dt <= 200): continue
    mx, my = s["pose"]["mouth"][0] - roi["x"], s["pose"]["mouth"][1] - roi["y"]
    mcov = np.abs(M[i] - bg).max(-1) > 8; bcov = (np.abs(B[i] - bg).max(-1) > 8) & (np.hypot(xx - mx, yy - my) < 40)
    d = ndi.distance_transform_edt(~bcov)
    gap = float(d[mcov].min()) if mcov.any() else None
    off = float(np.hypot(*(np.array(s["pose"]["mouth"]) - np.array(s["pose"][act]))))
    rows.append((round(dt, 1), s["pose"]["sa" if act == "ma" else "sb"]["att"], round(off, 1), None if gap is None else round(gap, 1)))
print(V, C, "shot", K, "(dt, attachment, mouth-to-muzzle-origin px, barrel-to-muzzle-layer gap px)")
for rw in rows: print("  ", rw)
