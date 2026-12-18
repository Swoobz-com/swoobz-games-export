"""gateotty INT-C3 Q2: who owns the >= 7 pixels. Per case: FINAL / BODY (recoil layer) / MUZZLE layer maps from gv_run.mjs (same run,
   same pose, 0-level aligned). Denominator for shares = the WCAG field (341 x 256 CSS px or 1/3 viewport, in device px).
   Moving-edge test: BODY >= 7 pixels vs the rest-pose body coverage edge (from the BODY frame 0 vs the background) and the recoil
   excursion (max barrel-mouth travel); spatial-pooling test is in the gv_run pool figures.
   python art/s10-muzzle/verify/gv_layers.py <variant> <case>   (cwd = swoob-keno/)"""
import json, sys, numpy as np
from scipy import ndimage as ndi
V, CASE = sys.argv[1], sys.argv[2]
A = f"C:/Users/Erstr/swoobz-archive/keno-s10-muzzle-verify/{V}"
r = json.load(open(f"art/s10-muzzle/verify/numbers/{V}__{CASE}.json")); W, H = r["roiViewport"]["w"], r["roiViewport"]["h"]
fld = r["field"]["dev"]; FA = fld[0] * fld[1]
g = {k: np.fromfile(f"{A}/{CASE}.{k}.gmax.bin", np.uint8).reshape(H, W) for k in ("final", "body", "muzzle")}
F7, B7, M7 = g["final"] >= 7, g["body"] >= 7, g["muzzle"] >= 7
out = {"case": CASE, "variant": V, "field_dev": fld,
       "final_ge7": int(F7.sum()), "final_ge7_and_body_ge7": int((F7 & B7).sum()), "final_ge7_body_lt7": int((F7 & ~B7).sum()),
       "final_ge7_body_lt7_muzzle_ge7": int((F7 & ~B7 & M7).sum()), "final_ge7_neither_layer_ge7": int((F7 & ~B7 & ~M7).sum()),
       "body_ge7": int(B7.sum()), "muzzle_ge7": int(M7.sum()),
       "share_of_field_pct": {"final_ge7": round(100 * F7.sum() / FA, 2), "body_ge7": round(100 * B7.sum() / FA, 2), "muzzle_ge7": round(100 * M7.sum() / FA, 2)},
       "areaEscape_pct (concurrent, per layer)": {k: r["layer"][k]["areaGenPct"] for k in ("final", "body", "muzzle")},
       "max": {k: r["layer"][k]["maxGen"] for k in ("final", "body", "muzzle")}, "pool": r["pool"]}
try:
    n = len(r["series"]); Bf = np.fromfile(f"{A}/{CASE}.body.frames.bin", np.uint8).reshape(n, H, W, 3).astype(int)
    bg = np.fromfile(f"{A}/{CASE}.bg.bin", np.uint8).reshape(H, W, 3).astype(int)
    cov = np.abs(Bf[0] - bg).max(-1) > 8                     # rest-pose body coverage (frame before the first shot)
    edge = cov ^ ndi.binary_erosion(cov)
    dist_edge = ndi.distance_transform_edt(~edge)
    mo = np.array([s["pose"]["mouth"] for s in r["series"]]); exc = float(np.hypot(*(mo - mo[0]).T).max())
    d = dist_edge[B7]
    # texture gradient at rest (|grad L| of the rest body) where BODY >= 7
    lin = lambda c: np.where(c / 255 <= 0.04045, c / 255 / 12.92, ((c / 255 + 0.055) / 1.055) ** 2.4)
    L0 = (lin(Bf[0]) * [0.2126, 0.7152, 0.0722]).sum(-1); gy, gx = np.gradient(L0); gm = np.hypot(gx, gy)
    # local max of the rest gradient within the recoil excursion (a pixel can only change if some gradient passes over it)
    gmax_exc = ndi.maximum_filter(gm, size=int(2 * exc + 1))
    out["moving_edge"] = {"recoil_excursion_px": round(exc, 2), "body_ge7_within_exc_of_rest_edge_pct": round(100 * float((d <= exc + 1).mean()), 2),
                          "body_ge7_inside_rest_coverage_pct": round(100 * float(cov[B7].mean()), 2),
                          "body_ge7_median_dist_to_rest_edge_px": round(float(np.median(d)), 1),
                          "body_ge7_with_rest_gradient_ge_0.05_within_excursion_pct": round(100 * float((gmax_exc[B7] >= 0.05).mean()), 2),
                          "static_px_ge7 (outside coverage dilated by excursion)": int((B7 & ~ndi.binary_dilation(cov, iterations=int(exc + 2))).sum())}
    # coherent vs incoherent: per BODY >= 7 pixel, the mean correlation of its L(t) with its 8 neighbours (moving texture -> phase-shifted,
    # a coherent flash -> in phase). Same for MUZZLE >= 7.
    def coh(Fr, mask):
        Lt = (lin(Fr) * [0.2126, 0.7152, 0.0722]).sum(-1)       # n x H x W
        Z = (Lt - Lt.mean(0)) / (Lt.std(0) + 1e-9); cs = []
        ys, xs = np.nonzero(mask); sel = np.random.default_rng(1).choice(len(ys), min(3000, len(ys)), replace=False)
        for y, x in zip(ys[sel], xs[sel]):
            nb = [(y + dy, x + dx) for dy in (-2, 0, 2) for dx in (-2, 0, 2) if (dy or dx) and 0 <= y + dy < H and 0 <= x + dx < W]
            cs.append(np.mean([np.mean(Z[:, y, x] * Z[:, a, b]) for a, b in nb]))
        return round(float(np.median(cs)), 3)
    Mf = np.fromfile(f"{A}/{CASE}.muzzle.frames.bin", np.uint8).reshape(n, H, W, 3).astype(float)
    out["coherence_median_corr_with_2px_neighbours"] = {"body_ge7": coh(Bf.astype(float), B7), "muzzle_ge7": coh(Mf, M7)}
except FileNotFoundError as e:
    out["moving_edge"] = f"no body frames ({e})"
json.dump(out, open(f"art/s10-muzzle/verify/numbers/layers_{V}__{CASE}.json", "w"), indent=1)
print(json.dumps({k: v for k, v in out.items() if k != "pool"}, indent=1))
