"""Layer attribution of the WCAG counts (rigotty, INT-C3). Needs measure_muzzle.mjs runs of V, V_body and V_still for a case.
   python art/s10-muzzle/score_muzzle.py <V> <case> [<case> ...]      (run from swoob-keno/)
Per case, all per-pixel maxima are over every half-open 1000 ms window of the run (the shared FlashCounter):
  FINAL           V as it ships: gun canvas (carriage + barrel + muzzle) on the page background = the final rig frames.
  RECOIL FLOOR    V_body: the same run with the muzzle slots at alpha 0 (body + recoil only; recoil is untouched by INT-C3).
  MUZZLE ZONE     FINAL restricted to pixels >= 3 px from any pixel where RECOIL FLOOR has a general transition (every count there is caused by
                  the muzzle slots: flame + smoke, moving with the recoil as they do in play).
  MUZZLE STILL    V_still: muzzle slots with the fire / fire_turbo bone keys flattened (measure-only; no recoil motion).
Pixels are compared in VIEWPORT device px (the gun canvas is sized from each variant's own clip bounds)."""
import json, sys, os
import numpy as np

ROOT = os.getcwd()
ARCH = "C:/Users/Erstr/swoobz-archive/keno-s10-muzzle"


def load(v, cid):
    c = json.load(open(f"{ROOT}/art/s10-muzzle/numbers/{v}-{cid}.json"))["cases"][0]
    W, H, ox, oy = c["canvas"]["W"], c["canvas"]["H"], c["canvas"]["ox"], c["canvas"]["oy"]
    vw = round(c["viewport"]["width"] * c["canvas"]["dpr"]); vh = round(c["viewport"]["height"] * c["canvas"]["dpr"])
    out = {}
    for k in ("gmax", "rmax"):
        m = np.fromfile(f"{ARCH}/{v}/{cid}.{k}.bin", dtype=np.uint8).reshape(H, W)
        full = np.zeros((vh, vw), np.uint8)
        x0, y0 = max(0, ox), max(0, oy)
        x1, y1 = min(vw, ox + W), min(vh, oy + H)
        full[y0:y1, x0:x1] = m[y0 - oy:y1 - oy, x0 - ox:x1 - ox]
        out[k] = full
    out["case"] = c
    return out


DILATE = 2   # px: the gun canvas top rounds from a fractional CSS rect (ground swell phase at load), so two runs can sit 1 px
             # apart; the zone therefore excludes every pixel within 2 px of a recoil-floor transition


def zone(final, body):
    m = body["gmax"] > 0
    d = m.copy()
    for dy in range(-DILATE, DILATE + 1):
        for dx in range(-DILATE, DILATE + 1):
            d |= np.roll(np.roll(m, dy, 0), dx, 1)
    z = ~d
    return {"max_general": int(final["gmax"][z].max()), "max_red": int(final["rmax"][z].max()),
            "px_general_ge7": int((final["gmax"][z] >= 7).sum()), "px_red_ge7": int((final["rmax"][z] >= 7).sum()),
            "px_any": int((final["gmax"][z] > 0).sum())}


def main():
    V = sys.argv[1]
    res = {}
    for cid in sys.argv[2:]:
        f, b = load(V, cid), load(V + "_body", cid)
        row = {"final": {k: f["case"]["stats"][k] for k in ("maxTrans", "maxRedTrans", "pxFail", "pxRedFail")},
               "final_area_pct": f["case"]["area"], "sc232_final": f["case"]["sc232_perPixel"], "sc231_final": f["case"]["sc231"],
               "recoil_floor": {k: b["case"]["stats"][k] for k in ("maxTrans", "maxRedTrans", "pxFail", "pxRedFail")},
               "muzzle_zone": zone(f, b)}
        try:
            s = load(V + "_still", cid)
            row["muzzle_still"] = {k: s["case"]["stats"][k] for k in ("maxTrans", "maxRedTrans", "pxFail", "pxRedFail")}
        except FileNotFoundError:
            pass
        res[cid] = row
        mz, fl = row["muzzle_zone"], row["final"]
        print(f"{V} {cid}: FINAL gen {fl['maxTrans']} red {fl['maxRedTrans']} (area {row['final_area_pct']['generalWorst']} % / {row['final_area_pct']['redWorst']} %) | "
              f"RECOIL FLOOR gen {row['recoil_floor']['maxTrans']} | MUZZLE ZONE gen {mz['max_general']} red {mz['max_red']} px>=7 {mz['px_general_ge7']}/{mz['px_red_ge7']} of {mz['px_any']} | "
              f"MUZZLE STILL {row.get('muzzle_still', {}).get('maxTrans', '-')} / red {row.get('muzzle_still', {}).get('maxRedTrans', '-')}")
    json.dump(res, open(f"{ROOT}/art/s10-muzzle/numbers/score_{V}.json", "w"), indent=1)


if __name__ == "__main__":
    main()
