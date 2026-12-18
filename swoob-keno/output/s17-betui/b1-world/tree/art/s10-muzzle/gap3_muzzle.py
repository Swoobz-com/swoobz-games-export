"""Round-3 fireball metrics per frame (rigotty), from measure_muzzle2.mjs runs made with 4 gap layers (body, fireball, smoke, final).
   python art/s10-muzzle/gap3_muzzle.py <variant> <case+TAG> [...]      (cwd = swoob-keno/)
Per shot (the first two of the run), per fireball frame (the fireball layer differs from the background anywhere):
  gap_fb      = min distance, CSS px, from a FIREBALL px (|fb comp - bg| > 8) to a BARREL px (|body comp - bg| > 8, inside the fireball
                bbox grown by 40 CSS px) - gateotty's fireball-only isolation definition.
  gap_visible = the same distance to the BRIDGE = barrel px + every SMOKE px (|smoke comp - bg| > 8) in a smoke region connected
                (8-neighbour, through smoke or barrel px) to the barrel. If the smoke visibly joins barrel and fireball, the gap reads 0.
  sat_first   = mean HSV saturation of the FINAL composite over the fireball CORE (|fb comp - bg| > 40 in any channel) in the FIRST
                fireball frame of the shot (artotty's "first lit frame" reading; theirs came off the downscaled sheets).
Output: numbers/r3/gap3_<variant>__<case>.json"""
import json, sys, os
import numpy as np
from scipy import ndimage as ndi

V = sys.argv[1]
os.makedirs("art/s10-muzzle/numbers/r3", exist_ok=True)
for CID in sys.argv[2:]:
    r = json.load(open(f"art/s10-muzzle/numbers/r2/{V}__{CID}.json"))
    assert r.get("gapLayers") == ["body", "fireball", "smoke", "final"], "run made before the r3 instrument"
    W, H, dpr = r["canvas"]["W"], r["canvas"]["H"], r["canvas"]["dpr"]
    A = f"C:/Users/Erstr/swoobz-archive/keno-s10-muzzle/r2/{V}"
    raw = np.fromfile(f"{A}/{CID}.gap.bin", np.uint8).reshape(-1, 4, H, W, 4)[..., :3].astype(int)
    bg = np.fromfile(f"{A}/{CID}.bg.bin", np.uint8).reshape(H, W, 3).astype(int)
    pad = int(round(40 * dpr))
    rows, first = [], {}
    for (body, fb, smoke, fin), g in zip(raw, r["gapFrames"]):
        t = g["t"]
        k = 0 if t < r["pre"] + r["step"] - 5 else 1
        dt = round(t - (r["pre"] + k * r["step"]), 1)
        fm = np.abs(fb - bg).max(-1) > 8
        if not fm.any() or dt < -1:
            continue
        ys, xs = np.nonzero(fm)
        y0, y1, x0, x1 = max(0, ys.min() - pad), min(H, ys.max() + pad + 1), max(0, xs.min() - pad), min(W, xs.max() + pad + 1)
        win = np.zeros((H, W), bool); win[y0:y1, x0:x1] = True
        bm = (np.abs(body - bg).max(-1) > 8) & win
        sm = (np.abs(smoke - bg).max(-1) > 8) & win
        d_fb = float(ndi.distance_transform_edt(~bm)[fm].min()) / dpr if bm.any() else None
        lab, _ = ndi.label(bm | sm, structure=np.ones((3, 3)))
        keep = np.isin(lab, np.unique(lab[bm])) & (lab > 0)
        d_vis = float(ndi.distance_transform_edt(~keep)[fm].min()) / dpr if keep.any() else None
        core = np.abs(fb - bg).max(-1) > 40
        f = fin[core].astype(float) / 255
        mx, mn = f.max(-1), f.min(-1)
        sat = float(np.mean(np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-9), 0))) if core.any() else None
        rows.append({"shot": k, "dt": dt, "gap_fb": None if d_fb is None else round(d_fb, 1), "gap_visible": None if d_vis is None else round(d_vis, 1),
                     "sat_core": None if sat is None else round(sat, 3), "core_px": int(core.sum())})
        if k not in first:
            first[k] = rows[-1]
    out = {"variant": V, "case": CID, "rows": rows,
           "max_gap_fb": max([x["gap_fb"] or 0 for x in rows] or [0]), "max_gap_visible": max([x["gap_visible"] or 0 for x in rows] or [0]),
           "sat_first": [first[k]["sat_core"] for k in sorted(first)]}
    json.dump(out, open(f"art/s10-muzzle/numbers/r3/gap3_{V}__{CID}.json", "w"), indent=1)
    print(f"{V} {CID}: gap fireball-only max {out['max_gap_fb']} px | VISIBLE gap max {out['max_gap_visible']} px | first-frame saturation {out['sat_first']} | frames {[(x['shot'], x['dt'], x['gap_fb'], x['gap_visible'], x['sat_core']) for x in rows]}")
