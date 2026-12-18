"""gateotty r2: pulse compactness on the MUZZLE layer (fireball_* + muzzle_* slots over the page background), from stored frames.
   Per shot k (window [fireAt_k, fireAt_k+1)):
     eAdd(t) = sum over ROI of (L - L_bg), linear luminance (includes the previous shot's smoke tail: the real composite)
     onset%   = largest one-frame RISE of eAdd / shot peak (the "pop" metric; the first lit frame counts)
     peaks    = local maxima with prominence >= 3 % of the peak;  rerise = rises after the peak > 1 % of the peak (flicker at area level)
   Per pixel (pixels whose L rises >= 0.10 above the background in that shot):
     px_rerise03 / px_rerise10 = share whose L climbs >= 0.03 / >= 0.10 above its running minimum AFTER its own peak inside the shot.
   python art/s10-muzzle/verify/gv_r2shape.py <variant> <case>   (cwd = swoob-keno/)"""
import json, sys, numpy as np
V, C = sys.argv[1], sys.argv[2]; A = f"C:/Users/Erstr/swoobz-archive/keno-s10-muzzle-verify/{V}"
r = json.load(open(f"art/s10-muzzle/verify/numbers/{V}__{C}.json")); S = r["series"]; W, H = r["roiViewport"]["w"], r["roiViewport"]["h"]; n = len(S)
lin = np.where(np.arange(256) / 255 <= 0.04045, np.arange(256) / 255 / 12.92, ((np.arange(256) / 255 + 0.055) / 1.055) ** 2.4)
Mf = np.memmap(f"{A}/{C}.muzzle.frames.bin", np.uint8, "r", shape=(n, H, W, 3))
bg = np.fromfile(f"{A}/{C}.bg.bin", np.uint8).reshape(H, W, 3); Lbg = lin[bg] @ [0.2126, 0.7152, 0.0722]
t = np.array([s["t"] for s in S]); e = np.array([s["eAdd"] for s in S]); fa = [c["fireAt"] for c in r["calls"] if "shot" in c]; modes = [c["mode"] for c in r["calls"] if "shot" in c]
step = r["cfg"]["step"]; out = []
for k, f in enumerate(fa):
    nx = fa[k + 1] if k + 1 < len(fa) else f + step
    idx = np.nonzero((t >= f - 1e-6) & (t < nx - 1e-6))[0]
    if len(idx) < 3 or modes[k] == "reduced": continue
    i0 = idx[0] - 1; ee = e[i0:idx[-1] + 1]; pk = ee.max(); ip = int(ee.argmax())
    d = np.diff(ee); onset = float(d.max() / pk) if pk > 0 else 0
    j0 = int(ee[:ip + 1].argmin())   # count peaks from this shot's own trough on (the previous shot's tail is not this shot's peak)
    def _sep(i):   # a second peak = a local max separated from the main peak by a dip >= 3 % of the peak (plateaus do not count)
        a, b = sorted((i, ip)); return ee[i] - ee[a:b + 1].min() >= 0.03 * pk
    peaks = 1 + sum(1 for i in range(max(1, j0), len(ee) - 1) if i != ip and ee[i] >= ee[i - 1] and ee[i] > ee[i + 1] and _sep(i))
    rer = [(round(float(t[i0 + i] - f), 1), round(100 * float(d[i - 1] / pk), 2)) for i in range(ip + 1, len(ee)) if d[i - 1] > 0.01 * pk]
    rec = {"shot": k, "mode": modes[k], "peak": round(float(pk), 1), "peak_at": round(float(t[i0 + ip] - f), 1), "onset_pct": round(100 * onset, 1),
           "onset_at": round(float(t[i0 + 1 + int(d.argmax())] - f), 1), "peaks": peaks, "rerise_gt1pct": rer, "left_at_next_pct": round(100 * float(ee[-1] / pk), 1),
           "curve_pct": [round(float(100 * x / pk), 1) for x in ee]}
    if k in (1, 2, 5):   # per-pixel check on three shots (memory)
        Lt = np.stack([lin[np.asarray(Mf[i])] @ [0.2126, 0.7152, 0.0722] for i in range(i0, idx[-1] + 1)])
        lit = (Lt - Lbg).max(0) >= 0.10
        ipk = Lt.argmax(0); after = np.arange(len(Lt))[:, None, None] >= ipk[None]
        Lm = np.where(after, Lt, np.inf); runmin = np.minimum.accumulate(Lm, 0); rise = np.where(after, Lt - runmin, 0).max(0)
        rec["px_lit"] = int(lit.sum()); rec["px_rerise03_pct"] = round(100 * float((rise[lit] >= 0.03).mean()), 2); rec["px_rerise10_pct"] = round(100 * float((rise[lit] >= 0.10).mean()), 3)
        rec["px_rerise_max"] = round(float(rise[lit].max()), 3)
    out.append(rec)
json.dump(out, open(f"art/s10-muzzle/verify/numbers/shape_{V}__{C}.json", "w"), indent=1)
agg = {"onset_pct_max": max(o["onset_pct"] for o in out), "onset_pct_min": min(o["onset_pct"] for o in out), "peaks_max": max(o["peaks"] for o in out),
       "rerise_max_pct": max([x[1] for o in out for x in o["rerise_gt1pct"]] or [0]), "left_at_next_max": max(o["left_at_next_pct"] for o in out[:-1]) if len(out) > 1 else None}
print(V, C, json.dumps(agg))
for o in out[:3]: print("  ", {k2: o[k2] for k2 in o if k2 != "curve_pct"}, "\n     curve%", o["curve_pct"])
