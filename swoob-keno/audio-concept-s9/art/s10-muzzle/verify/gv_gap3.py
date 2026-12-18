"""gateotty r3: the fireball's gap to the barrel IN THE FINAL COMPOSITE. Two runs at the same phase (deterministic clock):
   new3 and new3_nofb (fireball attachments keyed null, measure-only). The fireball's visible footprint = pixels where the two FINAL
   composites differ by > 8 levels (so smoke under or over it is accounted for as the player sees it). Barrel = BODY-layer coverage
   within 40 px of the mouth bone. gap = min distance (device px) footprint -> barrel. Also the fireball-only isolation gap (new3_fbiso).
   python art/s10-muzzle/verify/gv_gap3.py <case_tag>   (cwd = swoob-keno/)"""
import json, sys, numpy as np
from scipy import ndimage as ndi
CT = sys.argv[1]; A = "C:/Users/Erstr/swoobz-archive/keno-s10-muzzle-verify"
def load(V):
    r = json.load(open(f"art/s10-muzzle/verify/numbers/{V}__{CT}.json")); W, H = r["roiViewport"]["w"], r["roiViewport"]["h"]; n = len(r["series"])
    fr = lambda k: np.memmap(f"{A}/{V}/{CT}.{k}.frames.bin", np.uint8, "r", shape=(n, H, W, 3))
    return r, fr, W, H, n
r, fr, W, H, n = load("new3"); r0, fr0, W0, H0, _ = load("new3_nofb")
try: ri, fri, Wi, Hi, _ = load("new3_fbiso")
except Exception: ri = None
# the ROI is sized from each variant's clip bounds -> align all runs on their VIEWPORT rects (intersection)
rv = [x["roiViewport"] for x in (r, r0) + ((ri,) if ri else ())]
X0, Y0 = max(v["x"] for v in rv), max(v["y"] for v in rv); X1, Y1 = min(v["x"] + v["w"] for v in rv), min(v["y"] + v["h"] for v in rv)
cut = lambda a, v: a[..., Y0 - v["y"]:Y1 - v["y"], X0 - v["x"]:X1 - v["x"], :]
F3, B3 = cut(fr("final"), r["roiViewport"]), cut(fr("body"), r["roiViewport"])
bg = cut(np.fromfile(f"{A}/new3/{CT}.bg.bin", np.uint8).reshape(H, W, 3)[None], r["roiViewport"])[0].astype(int)
F0 = cut(fr0("final"), r0["roiViewport"]); Mi = cut(fri("muzzle"), ri["roiViewport"]) if ri else None
H, W = Y1 - Y0, X1 - X0
roi = {"x": r["geo"]["roi"]["x"] + (X0 - r["roiViewport"]["x"]), "y": r["geo"]["roi"]["y"] + (Y0 - r["roiViewport"]["y"])}
t = np.array([s["t"] for s in r["series"]]); t0 = np.array([s["t"] for s in r0["series"]]); assert np.allclose(t, t0)
fa = [c["fireAt"] for c in r["calls"] if "shot" in c]; yy, xx = np.mgrid[0:H, 0:W]; out = []
for k in (1, 2):
    for i in np.nonzero((t >= fa[k] - 1) & (t <= fa[k] + 40))[0]:
        s = r["series"][i]; mx, my = s["pose"]["mouth"][0] - roi["x"], s["pose"]["mouth"][1] - roi["y"]
        bar = (np.abs(B3[i].astype(int) - bg).max(-1) > 8) & (np.hypot(xx - mx, yy - my) < 40); d = ndi.distance_transform_edt(~bar)
        ip = int(np.nonzero(t < fa[k] - 1)[0][-1])   # last frame before this shot: the two runs differ there only by the load-time ground-swell sub-pixel (edges, max ~25 levels)
        base = ndi.binary_dilation(np.abs(F3[ip].astype(int) - F0[ip].astype(int)).max(-1) > 8, iterations=1)
        vis = (np.abs(F3[i].astype(int) - F0[i].astype(int)).max(-1) > 8) & ~base
        g_final = round(float(d[vis].min()), 1) if vis.any() else None
        g_iso = None
        if Mi is not None:
            iso = np.abs(Mi[i].astype(int) - bg).max(-1) > 8; g_iso = round(float(d[iso].min()), 1) if iso.any() else None
        out.append((k, round(float(t[i] - fa[k]), 1), int(vis.sum()), g_final, g_iso))
print(CT, "(shot, dt, fireball-visible px in FINAL, gap FINAL px, gap fireball-only px):"); [print("  ", o) for o in out]
vals = [o[3] for o in out if o[3] is not None]; iso = [o[4] for o in out if o[4] is not None]
print("  MAX gap FINAL", max(vals) if vals else None, "| MAX gap fireball-only", max(iso) if iso else None)
