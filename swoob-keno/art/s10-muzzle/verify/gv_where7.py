"""gateotty: where are the MUZZLE-layer >= 7 pixels? fireball footprint vs smoke-only; smoke luminance vs water there.
   python art/s10-muzzle/verify/gv_where7.py <variant> <case>   (cwd = swoob-keno/)"""
import json, sys, numpy as np
V, C = sys.argv[1], sys.argv[2]; A = f"C:/Users/Erstr/swoobz-archive/keno-s10-muzzle-verify/{V}"
r = json.load(open(f"art/s10-muzzle/verify/numbers/{V}__{C}.json")); S = r["series"]; W, H = r["roiViewport"]["w"], r["roiViewport"]["h"]; n = len(S)
M = np.fromfile(f"{A}/{C}.muzzle.frames.bin", np.uint8).reshape(n, H, W, 3).astype(float); bg = np.fromfile(f"{A}/{C}.bg.bin", np.uint8).reshape(H, W, 3).astype(float)
lin = lambda c: np.where(c / 255 <= 0.04045, c / 255 / 12.92, ((c / 255 + 0.055) / 1.055) ** 2.4); L = lambda im: (lin(im) * [0.2126, 0.7152, 0.0722]).sum(-1)
g = np.fromfile(f"{A}/{C}.muzzle.gmax.bin", np.uint8).reshape(H, W); t = np.array([s["t"] for s in S]); fa = [c["fireAt"] for c in r["calls"] if "shot" in c]
fi = lambda d: int(np.argmin(np.abs(t - fa[1] - d)))
Lb = L(bg); dF = L(M[fi(10)]) - Lb; dS = L(M[fi(60)]) - Lb; dS2 = L(M[fi(250)]) - Lb
fb = dF >= 0.10; sm = (np.abs(dS) >= 0.02) & ~fb; m7 = g >= 7
print(f"{V} {C}: muzzle>=7 {m7.sum()} | in fireball footprint {int((m7 & fb).sum())} of {int(fb.sum())} | smoke-only {int((m7 & ~fb).sum())} of {int(sm.sum())}")
print(f"  smoke dL at +60 over the fireball footprint: median {np.median(dS[fb]):.3f} p5 {np.percentile(dS[fb],5):.3f} p95 {np.percentile(dS[fb],95):.3f}; over smoke-only: median {np.median(dS[sm]):.3f} p5 {np.percentile(dS[sm],5):.3f} p95 {np.percentile(dS[sm],95):.3f}")
print(f"  >=7 & fireball: smoke dL at +60 median {np.median(dS[m7 & fb]) if (m7&fb).any() else float('nan'):.3f}; share with dS(+60) > dS(+250) (still falling after the swap) {np.mean(dS[m7&fb] > dS2[m7&fb]) if (m7&fb).any() else float('nan'):.2f}")
print(f"  water L under smoke: median {np.median(Lb[sm|fb]):.3f} p5 {np.percentile(Lb[sm|fb],5):.3f} p95 {np.percentile(Lb[sm|fb],95):.3f}")
