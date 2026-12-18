"""gateotty r3: classify pixels that re-rise >= 0.10 after their own in-shot peak (MUZZLE layer, shots 1-2):
   'return' = the re-rise ends at or below the background (+0.03): smoke darker than the water fading back (merges into the next rise);
   'rebright' = the re-rise ends above the background + 0.03: a real bright -> dip -> bright sequence (a 2nd light hump per pixel).
   Prints the share, the timing of the dip and a few L(t) traces.   python art/s10-muzzle/verify/gv_rerise.py <variant> <case>"""
import json, sys, numpy as np
V, C = sys.argv[1], sys.argv[2]; A = f"C:/Users/Erstr/swoobz-archive/keno-s10-muzzle-verify/{V}"
r = json.load(open(f"art/s10-muzzle/verify/numbers/{V}__{C}.json")); S = r["series"]; W, H = r["roiViewport"]["w"], r["roiViewport"]["h"]; n = len(S)
lin = np.where(np.arange(256) / 255 <= 0.04045, np.arange(256) / 255 / 12.92, ((np.arange(256) / 255 + 0.055) / 1.055) ** 2.4)
M = np.memmap(f"{A}/{C}.muzzle.frames.bin", np.uint8, "r", shape=(n, H, W, 3)); bg = np.fromfile(f"{A}/{C}.bg.bin", np.uint8).reshape(H, W, 3); Lb = lin[bg] @ [0.2126, 0.7152, 0.0722]
t = np.array([s["t"] for s in S]); fa = [c["fireAt"] for c in r["calls"] if "shot" in c]
for k in (1, 2):
    idx = np.nonzero((t >= fa[k] - 1e-6) & (t < fa[k + 1] - 1e-6))[0]; i0 = idx[0] - 1
    Lt = np.stack([lin[np.asarray(M[i])] @ [0.2126, 0.7152, 0.0722] for i in range(i0, idx[-1] + 1)]); tt = t[i0:idx[-1] + 1] - fa[k]
    lit = (Lt - Lb).max(0) >= 0.10; ipk = Lt.argmax(0); after = np.arange(len(Lt))[:, None, None] >= ipk[None]
    rm = np.minimum.accumulate(np.where(after, Lt, np.inf), 0); rise = np.where(after, Lt - rm, -1)
    j = rise.argmax(0); top = np.take_along_axis(Lt, j[None], 0)[0]; m = lit & (rise.max(0) >= 0.10)
    reb = m & (top > Lb + 0.03); ret = m & ~reb
    print(f"{V} {C} shot {k}: lit {int(lit.sum())} | re-rise>=0.10 {int(m.sum())} = rebright {int(reb.sum())} ({100*reb.sum()/lit.sum():.2f} % of lit) + return-to-bg {int(ret.sum())}")
    for y, x in np.argwhere(reb)[::max(1, int(reb.sum()) // 2)][:2]:
        print(f"   rebright px ({x},{y}) bg {Lb[y,x]:.3f}:", " ".join(f"{a:+.0f}:{b:.3f}" for a, b in zip(tt, Lt[:, y, x])))
