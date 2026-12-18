"""gateotty r2: per-pixel monotonicity of the smoke decay (MUZZLE layer). For shots 1 and 2, window [fireAt+60, next fireAt):
   per pixel with |L - L_bg| >= 0.03 at +60, the largest move AWAY from the background (against the decay) between any two frames of the
   window (running extreme), in linear L. >= 0.02 = a visible reversal, >= 0.10 = a counter transition.
   python art/s10-muzzle/verify/gv_mono.py <variant> <case>   (cwd = swoob-keno/)"""
import json, sys, numpy as np
V, C = sys.argv[1], sys.argv[2]; A = f"C:/Users/Erstr/swoobz-archive/keno-s10-muzzle-verify/{V}"
r = json.load(open(f"art/s10-muzzle/verify/numbers/{V}__{C}.json")); S = r["series"]; W, H = r["roiViewport"]["w"], r["roiViewport"]["h"]; n = len(S)
lin = np.where(np.arange(256) / 255 <= 0.04045, np.arange(256) / 255 / 12.92, ((np.arange(256) / 255 + 0.055) / 1.055) ** 2.4)
M = np.memmap(f"{A}/{C}.muzzle.frames.bin", np.uint8, "r", shape=(n, H, W, 3)); bg = np.fromfile(f"{A}/{C}.bg.bin", np.uint8).reshape(H, W, 3); Lb = lin[bg] @ [0.2126, 0.7152, 0.0722]
t = np.array([s["t"] for s in S]); fa = [c["fireAt"] for c in r["calls"] if "shot" in c]
for k in (1, 2):
    idx = np.nonzero((t >= fa[k] + 60) & (t < fa[k + 1] - 1e-6))[0]
    Lt = np.stack([lin[np.asarray(M[i])] @ [0.2126, 0.7152, 0.0722] for i in idx]); dev = Lt - Lb
    sgn = np.sign(dev[0]); act = np.abs(dev[0]) >= 0.03
    a = np.abs(dev) * (np.sign(dev) == sgn)            # distance from bg on the side the smoke started
    runmin = np.minimum.accumulate(a, 0); back = (a - runmin).max(0)
    print(f"{V} {C} shot {k}: px {int(act.sum())}, reversal >= 0.01: {100 * (back[act] >= 0.01).mean():.2f} %, >= 0.02: {100 * (back[act] >= 0.02).mean():.3f} %, >= 0.10: {int((back[act] >= 0.10).sum())} px, max {back[act].max():.4f}")
