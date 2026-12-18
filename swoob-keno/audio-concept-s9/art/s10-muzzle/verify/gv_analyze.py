"""gateotty INT-C3: per-shot analysis of a gv_run.mjs numbers file (cwd = swoob-keno/).
   python art/s10-muzzle/verify/gv_analyze.py <variant> <case>[tag]
 A. muzzle-origin vs barrel-mouth offset per frame (device px; bones from the page skeleton, same base transform as the draw)
 B. pulse shape on the MUZZLE layer alone: eAdd = sum over ROI of (L_composite - L_background) (linear luminance), per frame;
    per shot: peaks (local maxima with prominence >= 3 % of the shot peak), rises after the peak (> 1 % of peak), step at the swap
 C. per-pixel L(t) at the pixel with the highest MUZZLE count (from frames), transitions via the shared counter in track mode."""
import json, sys, numpy as np
V, CASE = sys.argv[1], sys.argv[2]
r = json.load(open(f"art/s10-muzzle/verify/numbers/{V}__{CASE}.json"))
S = r["series"]; t = np.array([s["t"] for s in S]); step = r["cfg"]["step"]
fire = [c["fireAt"] for c in r["calls"] if "shot" in c]
modes = [c["mode"] for c in r["calls"] if "shot" in c]
out = {"variant": V, "case": CASE, "fireAt": fire, "modes": modes}
# A. offsets
mo = np.array([s["pose"]["mouth"] for s in S]); ma = np.array([s["pose"]["ma"] for s in S]); mb = np.array([s["pose"]["mb"] for s in S])
dA = np.hypot(*(mo - ma).T); dB = np.hypot(*(mo - mb).T)
rest = mo[0]
out["offset_px"] = {"max_mouth_vs_muzzle_a": round(float(dA.max()), 2), "max_mouth_vs_muzzle_b": round(float(dB.max()), 2),
                    "max_mouth_travel_from_rest": round(float(np.hypot(*(mo - rest).T).max()), 2),
                    "muzzle_a_travel": round(float(np.hypot(*(ma - ma[0]).T).max()), 2)}
# per-frame offset table for shot 1 (the first shot with a clean pre-state is shot 0; take shot 1 to include overlap)
k = 1 if len(fire) > 1 else 0; fa = fire[k]
act = "ma" if k % 2 == 0 else "mb"
rows = []
for i, s in enumerate(S):
    dt = s["t"] - fa
    if -20 <= dt <= step + 1:
        slot = s["pose"]["sa"] if act == "ma" else s["pose"]["sb"]
        m = np.array(s["pose"][act]); rows.append({"dt": round(dt, 1), "mouth_minus_muzzle_px": [round(float(x), 2) for x in (np.array(s["pose"]["mouth"]) - m)],
                                                   "dist": round(float(np.hypot(*(np.array(s["pose"]["mouth"]) - m))), 2), "att": slot["att"], "alpha": slot["a"], "eAdd": s.get("eAdd")})
out["shot_table"] = rows
# B. pulse shape per shot
e = np.array([s.get("eAdd", 0.0) for s in S])
shots = []
for j, f in enumerate(fire):
    nxt = fire[j + 1] if j + 1 < len(fire) else f + step
    sel = (t >= f - 1) & (t < nxt - 1e-6)
    tt, ee = t[sel], e[sel]
    if not len(ee): continue
    pk = ee.max(); ip = int(ee.argmax())
    peaks = [i for i in range(1, len(ee) - 1) if ee[i] >= ee[i - 1] and ee[i] > ee[i + 1] and ee[i] - min(ee[:i].min() if i else ee[i], ee[i + 1:].min()) >= 0.03 * pk]
    rises = [(round(float(tt[i] - f), 1), round(float((ee[i] - ee[i - 1]) / pk), 4)) for i in range(ip + 1, len(ee)) if ee[i] - ee[i - 1] > 0.01 * pk]
    swap = [(round(float(tt[i] - f), 1), round(float((ee[i - 1] - ee[i]) / pk), 3)) for i in range(ip + 1, len(ee)) if (ee[i - 1] - ee[i]) > 0.15 * pk]
    shots.append({"shot": j, "mode": modes[j], "peak_eAdd": round(float(pk), 1), "peak_at_ms": round(float(tt[ip] - f), 1), "n_peaks": len(peaks) or 1,
                  "rises_after_peak_gt1pct": rises, "big_drops_gt15pct": swap, "e_at_next_shot_pct": round(float(100 * ee[-1] / pk), 1),
                  "curve_pct": [round(float(100 * x / pk), 1) for x in ee]})
out["pulse"] = shots
json.dump(out, open(f"art/s10-muzzle/verify/numbers/an_{V}__{CASE}.json", "w"), indent=1)
print(json.dumps({k2: out[k2] for k2 in ("offset_px",)}), "\n shot table (shot", k, act, "):")
for rw in rows[:25]: print("  ", rw)
for s in shots[:3]: print(" pulse", {k2: s[k2] for k2 in s if k2 != "curve_pct"}, "\n   curve%", s["curve_pct"])
