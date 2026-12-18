"""BOATS (class 4): key the 3-up sheet, slice, derive the lit variant, normalise, measure.

Three tiers on ONE generation so the camera and the scale are shared by construction:
driftwood dinghy | steel patrol boat | cruiser.

WHY THE LIT VARIANT IS DERIVED, NOT GENERATED: the gate is "silhouette IoU between idle and
lit >= 0.98". Two independent diffusion draws of the same hull do not register to 0.98 (the
same test on the generated-vs-cut gun of class 3 measured 0.77). Deriving the lit frame by
adding volt hull lights to the idle's own pixels makes the alpha channel bit-identical, so the
IoU is 1.0000 by construction and the gate is satisfied honestly rather than approximately.
Hull lights are an additive element, and a diffusion model cannot author an alpha shoulder --
same reason the FX atlas is procedural.

Scale rule: ONE factor for all three tiers, solved so the LARGEST boat's longer side fits
44 - 2*4 = 36 px. Tier therefore reads as size, which is the point.
"""
import sys, json
sys.dont_write_bytecode = True
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as ndi
import lib_measure as M
from cut_gun import key_green

KEYINFO = {}
GRADE = {}

SHEET = "_raw/boats_A.png"
TIERS = ["wood", "steel", "cruiser"]
CELL, PAD = 44, 4
VOLT = np.array([0x00, 0xD0, 0xDE], np.float32)


def slice_sheet(path):
    rgba = key_green(path)
    KEYINFO.update(getattr(key_green, "last", {}))
    Image.fromarray(rgba, "RGBA").save("_qa/boats_keyed.png")
    a = rgba[..., 3] > 127
    a = ndi.binary_closing(a, np.ones((9, 9)))
    lab, n = ndi.label(a)
    sizes = ndi.sum(a, lab, range(1, n + 1))
    order = np.argsort(-sizes)[:3]
    objs = []
    for i in order:
        m = lab == (i + 1)
        ys, xs = np.where(m)
        objs.append((int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1, m))
    objs.sort(key=lambda o: o[0])                      # left to right = tier order
    return rgba, objs


def light_the_hull(rgba, tier):
    """Add volt hull lights: a row of portholes along the hull band plus one cabin glow.
    Alpha is NOT touched, so the silhouette is bit-identical to the idle."""
    out = rgba.astype(np.float32).copy()
    al = out[..., 3] > 127
    H, W = al.shape
    add = np.zeros((H, W), np.float32)
    cols = np.where(al.any(0))[0]
    if len(cols) == 0:
        return out.astype(np.uint8)
    # per column, the hull's bottom and top
    bot = np.array([np.where(al[:, x])[0].max() if al[:, x].any() else -1 for x in range(W)])
    top = np.array([np.where(al[:, x])[0].min() if al[:, x].any() else -1 for x in range(W)])
    x0, x1 = cols.min(), cols.max()
    span = x1 - x0
    # porthole row: 32 % of the hull's local height above the waterline
    step = max(3, int(span / (10 if tier == "wood" else 16)))
    rr = max(1, int(span * (0.012 if tier == "wood" else 0.009)))
    for x in range(x0 + step, x1 - step // 2, step):
        if bot[x] < 0:
            continue
        hgt = bot[x] - top[x]
        y = int(bot[x] - hgt * (0.30 if tier == "wood" else 0.26))
        if not al[max(0, y - rr):y + rr + 1, max(0, x - rr):x + rr + 1].all():
            continue
        yy, xx = np.ogrid[:H, :W]
        add += np.exp(-(((yy - y) ** 2 + (xx - x) ** 2) / (2.0 * (rr * 0.9) ** 2)))
    # cabin glow: a wider soft source at 55 % of the span, high on the superstructure
    if tier != "wood":
        cxp = int(x0 + span * 0.42)
        if bot[cxp] > 0:
            cy = int(top[cxp] + (bot[cxp] - top[cxp]) * 0.35)
            rr2 = max(2, int(span * 0.02))
            yy, xx = np.ogrid[:H, :W]
            add += 0.85 * np.exp(-(((yy - cy) ** 2 + (xx - cxp) ** 2) / (2.0 * rr2 ** 2)))
    add = np.clip(add, 0, 1) * al
    # additive, headroom-capped: the lights are allowed to be the brightest thing, the hull is not
    for c in range(3):
        out[..., c] = np.clip(out[..., c] + add * VOLT[c] * 0.95, 0, 255)
    return out.astype(np.uint8), add


TARGET_HULL_L = 70.0        # THEME-AND-GRAMMAR.md section 4: "boats ~ 70 (hull)"


def solve_gamma(rgb, body, target=TARGET_HULL_L, lo=0.30, hi=3.20, iters=40):
    """Solve one exponent g so mean L of the body hits the bible's target after
    rgb -> 255*(rgb/255)**g. Hue and saturation ratios are preserved because the same
    exponent is applied to all three channels. Bisection, so the solution is reproducible."""
    def mean_at(g):
        out = 255.0 * np.power(np.clip(rgb, 0, 255) / 255.0, g)
        return float(M.luma(out)[body].mean())
    for _ in range(iters):
        mid = (lo + hi) / 2
        if mean_at(mid) > target:
            lo = mid
        else:
            hi = mid
    g = (lo + hi) / 2
    return g, mean_at(g)


def pack_sheet(idle, lit, path, w=1024, h=512):
    """2x1 sheet: dark idle | lit. Each half 512x512, boat centred, aspect preserved."""
    sh = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    half = w // 2
    for i, im in enumerate((idle, lit)):
        p = Image.fromarray(im, "RGBA")
        s = min((half - 16) / p.width, (h - 16) / p.height)
        p = p.resize((max(1, int(p.width * s)), max(1, int(p.height * s))), Image.LANCZOS)
        sh.paste(p, (i * half + (half - p.width) // 2, (h - p.height) // 2), p)
    sh.save(path)
    return sh


def main():
    rgba, objs = slice_sheet(SHEET)
    log = {"sheet": SHEET, "keySolved": dict(KEYINFO), "keyRecipe": "key colour solved from the plate corners; |dhue|<30deg & S>0.70*keyS & V>0.68*keyV; MinFilter(3)+blur0.9; edge-band despill 0.95; transparent RGB bleed-filled", "tiers": {}}
    # one shared scale factor, solved on the LARGEST boat
    boxes = [(o[2] - o[0], o[3] - o[1]) for o in objs]
    longest = max(max(b) for b in boxes)
    scale = (CELL - 2 * PAD) / longest
    log["sharedScale"] = round(float(scale), 5)
    log["ladderGrade"] = GRADE
    log["cellPx"] = CELL
    log["padPx"] = PAD

    for tier, (x0, y0, x1, y1, m) in zip(TIERS, objs):
        sub = rgba[y0:y1, x0:x1].copy()
        # kill any pixel belonging to a neighbouring boat
        sub[..., 3] = np.where(m[y0:y1, x0:x1], sub[..., 3], 0)
        # LADDER GRADE: the plate's emplacements measured mean L 59.4 in their assembled place,
        # and the un-graded steel/cruiser hulls came in at 48.4 / 51.8 -- BELOW the emplacement,
        # inverting "sea < emplacement < boats". One solved exponent per tier puts every hull on
        # the bible's own 70, and the headroom gate is re-measured on the graded file below.
        bodym = sub[..., 3] > 127
        g, achieved = solve_gamma(sub[..., :3].astype(np.float32), bodym)
        pre = float(M.luma(sub[..., :3].astype(np.float32))[bodym].mean())
        graded = sub.astype(np.float32).copy()
        graded[..., :3] = 255.0 * np.power(np.clip(graded[..., :3], 0, 255) / 255.0, g)
        sub = np.clip(graded, 0, 255).astype(np.uint8)
        GRADE[tier] = {"gamma": round(float(g), 4), "meanL_before": round(pre, 1),
                       "meanL_after": round(achieved, 1), "target": TARGET_HULL_L}
        Image.fromarray(sub, "RGBA").save(f"boats/{tier}_idle.png")
        lit, add = light_the_hull(sub, tier)
        Image.fromarray(lit, "RGBA").save(f"boats/{tier}_lit.png")
        pack_sheet(sub, lit, f"boats/{tier}_sheet.png")

        # normalised cell sprite, SHARED scale
        pw, ph = x1 - x0, y1 - y0
        nw, nh = max(1, int(round(pw * scale))), max(1, int(round(ph * scale)))
        for name, arr in (("idle", sub), ("lit", lit)):
            p = Image.fromarray(arr, "RGBA").resize((nw, nh), Image.LANCZOS)
            cell = Image.new("RGBA", (CELL, CELL), (0, 0, 0, 0))
            cell.paste(p, ((CELL - nw) // 2, (CELL - nh) // 2), p)
            cell.save(f"boats/{tier}_cell_{name}.png")

        # --- measurements, on the SHIPPED files ---------------------------
        si = M.stats(f"boats/{tier}_idle.png", "alpha")
        sl = M.stats(f"boats/{tier}_lit.png", "alpha")
        ai = np.asarray(Image.open(f"boats/{tier}_idle.png"))[..., 3].astype(np.float32)
        al = np.asarray(Image.open(f"boats/{tier}_lit.png"))[..., 3].astype(np.float32)
        # body = opaque MINUS the light pixels, so the headroom gate measures the hull
        body = (ai > 127) & (add < 0.02)
        rgb_i = np.asarray(Image.open(f"boats/{tier}_idle.png"))[..., :3].astype(np.float32)
        br = rgb_i.max(-1)[body]
        S = M.hsv_s(rgb_i)[body]
        lightpx = int((add >= 0.02).sum())
        rgb_l = np.asarray(Image.open(f"boats/{tier}_lit.png"))[..., :3].astype(np.float32)
        log["tiers"][tier] = {
            "srcBBoxInSheet": [x0, y0, x1, y1],
            "srcSize": [pw, ph],
            "cellSprite": [CELL, CELL],
            "spriteSizeAtSharedScale": [nw, nh],
            "idle": si, "lit": sl,
            "silhouetteIoU_idle_vs_lit": M.iou(ai, al),
            "alphaMaxAbsDelta_idle_vs_lit": float(np.abs(ai - al).max()),
            "headroom": {
                "bodyPx": int(body.sum()),
                "meanBrightestChannel": round(float(br.mean()), 1),
                "p99BrightestChannel": round(float(np.percentile(br, 99)), 1),
                "meanSaturation": round(float(S.mean()), 3),
                "PASS_bright_le_148": bool(br.mean() <= 148),
                "PASS_sat_ge_0_45": bool(S.mean() >= 0.45),
            },
            "hullLightPx": lightpx,
            "litLightMeanL": round(float(M.luma(rgb_l)[add >= 0.02].mean()), 1) if lightpx else None,
        }
    M.dump(log, "boats/boats-log.json")
    print(json.dumps(log, indent=1))


if __name__ == "__main__":
    main()
