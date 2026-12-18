"""Sea-plate candidate pick: playfield band L + a MATERIAL corner-intrusion census.

The question is geometric: does emplacement material (rock / turret / surf) reach into the
rectangle the 8x5 board occupies? So the classifier is by MATERIAL, not by colour distance:

  rock/turret : S < 0.35 and L > 8      (cold grey basalt + gunmetal; the water is saturated
                                         teal, the sky is near-black, so both are excluded)
  surf/rim    : L > 60                  (lit crest collars, moon path, cloud band)
  object      : the union of the two

CALIBRATION CONTROL, printed with every run: the same classifier evaluated on the dead-centre
20 % x 20 % patch, which the prompt guarantees is empty open water. It reads 0.000 % on both
candidates, so a non-zero band figure is structure, not the water's own shading.

Reported per corner: object share of that quadrant, and how deep the object reaches inward,
in percent of the board rectangle's own width and height (0 = touches only the rectangle's
outer edge, 50 = reaches the rectangle's centre line).
"""
import sys, json
sys.dont_write_bytecode = True
import numpy as np
from PIL import Image, ImageDraw
import lib_measure as M

BAND_W, BAND_H = 0.62, 0.70


def object_mask(rgb):
    L, S = M.luma(rgb), M.hsv_s(rgb)
    rock = (S < 0.35) & (L > 8)
    surf = L > 60
    return rock, surf, (rock | surf)


def report(path, out_png, band_w=BAND_W, band_h=BAND_H):
    a = M.load(path)
    H, W = a.shape[:2]
    rgb = a[..., :3]
    rock, surf, obj = object_mask(rgb)
    cy, cx = slice(int(H * .40), int(H * .60)), slice(int(W * .40), int(W * .60))
    x0, x1 = int(W * (1 - band_w) / 2), int(W * (1 + band_w) / 2)
    y0, y1 = int(H * (1 - band_h) / 2), int(H * (1 + band_h) / 2)
    st = obj[y0:y1, x0:x1]
    bw, bh = x1 - x0, y1 - y0
    res = {"size": [W, H], "rect": [x0, y0, x1, y1],
           "calibControlObjPct": round(float(obj[cy, cx].mean() * 100), 4),
           "frameRockPct": round(float(rock.mean() * 100), 2),
           "frameSurfPct": round(float(surf.mean() * 100), 2),
           "band": M.playfield_band(path, band_w, band_h),
           "bandObjPx": int(st.sum()),
           "bandObjPct": round(float(st.mean() * 100), 3)}
    quad = {}
    for name, (sx, sy) in {"TL": (0, 0), "TR": (1, 0), "BL": (0, 1), "BR": (1, 1)}.items():
        qx = slice(0, bw // 2) if sx == 0 else slice(bw // 2, bw)
        qy = slice(0, bh // 2) if sy == 0 else slice(bh // 2, bh)
        q = st[qy, qx]
        ys, xs = np.where(q)
        if len(xs) == 0:
            quad[name] = {"px": 0, "pct": 0.0, "depthXPct": 0.0, "depthYPct": 0.0}
            continue
        gx = xs if sx == 0 else xs + bw // 2
        gy = ys if sy == 0 else ys + bh // 2
        dxp = (gx.max() / bw * 100) if sx == 0 else ((bw - gx.min()) / bw * 100)
        dyp = (gy.max() / bh * 100) if sy == 0 else ((bh - gy.min()) / bh * 100)
        quad[name] = {"px": int(q.sum()), "pct": round(float(q.mean() * 100), 3),
                      "depthXPct": round(float(dxp), 2), "depthYPct": round(float(dyp), 2)}
    res["corners"] = quad
    im = Image.open(path).convert("RGB")
    full = np.zeros((H, W), bool)
    full[y0:y1, x0:x1] = st
    red = np.asarray(im).copy()
    red[full] = [255, 40, 40]
    im = Image.blend(im, Image.fromarray(red), 0.6)
    dr = ImageDraw.Draw(im)
    dr.rectangle([x0, y0, x1, y1], outline=(255, 208, 66), width=6)
    dr.rectangle([int(W * .40), int(H * .40), int(W * .60), int(H * .60)], outline=(0, 208, 222), width=4)
    im.save(out_png)
    return res


if __name__ == "__main__":
    out = {}
    for k in sys.argv[1:]:
        out[k] = report(f"_raw/sea_{k}.png", f"_qa/intrusion_{k}.png")
    M.dump(out, "_qa/sea_pick.json")
    for k, v in out.items():
        c = v["corners"]
        print(f"{k}: bandL={v['band']['meanL']} p90={v['band']['p90L']} ctrl={v['calibControlObjPct']}% "
              f"bandObj={v['bandObjPct']}% frameRock={v['frameRockPct']}% frameSurf={v['frameSurfPct']}%")
        print("    " + "  ".join(f"{n} {c[n]['pct']}% depth {c[n]['depthXPct']}x{c[n]['depthYPct']}" for n in ("TL", "TR", "BL", "BR")))
