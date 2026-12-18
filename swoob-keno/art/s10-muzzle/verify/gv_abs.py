"""gateotty r2: UNSIGNED pulse curve eAbs = sum |L - L_bg| on the MUZZLE layer (the signed eAdd cancels darkening against brightening
   on phone, where the fireball and the smoke both sit near/below the bright water). Per shot: largest one-frame rise % and second humps.
   python art/s10-muzzle/verify/gv_abs.py <variant> <case>   (cwd = swoob-keno/)"""
import json, sys, numpy as np
V, C = sys.argv[1], sys.argv[2]; A = f"C:/Users/Erstr/swoobz-archive/keno-s10-muzzle-verify/{V}"
r = json.load(open(f"art/s10-muzzle/verify/numbers/{V}__{C}.json")); S = r["series"]; W, H = r["roiViewport"]["w"], r["roiViewport"]["h"]; n = len(S)
lin = np.where(np.arange(256) / 255 <= 0.04045, np.arange(256) / 255 / 12.92, ((np.arange(256) / 255 + 0.055) / 1.055) ** 2.4)
M = np.memmap(f"{A}/{C}.muzzle.frames.bin", np.uint8, "r", shape=(n, H, W, 3)); bg = np.fromfile(f"{A}/{C}.bg.bin", np.uint8).reshape(H, W, 3); Lb = lin[bg] @ [0.2126, 0.7152, 0.0722]
t = np.array([s["t"] for s in S]); fa = [c["fireAt"] for c in r["calls"] if "shot" in c]; step = r["cfg"]["step"]
e = np.array([np.abs(lin[np.asarray(M[i])] @ [0.2126, 0.7152, 0.0722] - Lb).sum() for i in range(n)])
res = []
for k, f in enumerate(fa):
    nx = fa[k + 1] if k + 1 < len(fa) else f + step; idx = np.nonzero((t >= f - 1e-6) & (t < nx - 1e-6))[0]; i0 = idx[0] - 1; ee = e[i0:idx[-1] + 1]
    pk = ee.max(); ip = int(ee.argmax()); d = np.diff(ee); j0 = int(ee[:ip + 1].argmin())
    hump = max([ee[i] - ee[min(i, ip):max(i, ip) + 1].min() for i in range(max(1, j0), len(ee) - 1) if i != ip and ee[i] >= ee[i - 1] and ee[i] > ee[i + 1]] or [0])
    res.append((k, round(100 * d.max() / pk, 1), round(float(t[i0 + 1 + int(d.argmax())] - f), 1), round(100 * hump / pk, 2), round(100 * max([x for x in d[ip:]] + [0]) / pk, 2)))
print(V, C, "(shot, onset %, onset at ms, 2nd-hump prominence %, max rise after peak %):", res[:6])
