"""Rest-pose diff, v2fix pack vs the previous export (prev-v2fix/), rigotty 2026-09-23. Self-check, not a verification.

Layer / window / denominator:
  desktop bl, br: the delivered 1x rest frame (round_normal f0, full rig stack incl. barrel; 1 px = 1 backdrop px)
                  composited over d14 (the game's backdrop); compared prev vs new on every px of the 640x640 window.
  phone:          the delivered 1x rest frame (1 px = 1 Pixel-7 device px) over plateotty's cleaned Pixel-7 capture.
Counts: px whose 8-bit composite changed at all (any channel), and px with |dL709| > 8. Changed px are attributed to the
plate(s) that changed under them (desktop only; the plates sit at their handoff offsets at rest, 1 px = 1 backdrop px).
Also: rest registration of the NEW rest vs d14 (rig without barrel, best integer shift +-3 px), from measure_v2.py.
"""
import json
import os
import sys

import numpy as np
from PIL import Image

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__))).replace("\\", "/")
sys.path.insert(0, HERE)
import measure_v2 as M  # noqa: E402
B = M.B
PREV = HERE + "/prev-v2fix"


def load(p):
    return np.asarray(Image.open(p).convert("RGBA")).astype(np.float64) / 255.0


def plate_alpha_at(name_new, name_prev, off, x0, y0, n):
    """|alpha_new - alpha_prev| > 0 of a plate pasted at its backdrop offset, in window px."""
    out = np.zeros((n, n), bool)
    an = np.asarray(Image.open(f"{B.IMAGES}/{name_new}.png").convert("RGBA")).astype(int)
    ap = np.asarray(Image.open(f"{PREV}/images/{name_prev}.png").convert("RGBA")).astype(int)
    ch = (np.abs(an - ap).max(-1) > 0)
    h, w = ch.shape
    ys, xs = off[1] - y0, off[0] - x0
    out[max(0, ys):ys + h, max(0, xs):xs + w] = ch[max(0, -ys):n - ys, max(0, -xs):n - xs]
    return out


def main():
    res = {}
    looks = []
    for kind in ("bl", "br", "phone"):
        new = load(f"{B.RENDER}/round_normal_{kind}/f_0000.png")
        prev = load(f"{PREV}/render/rest/round_normal_{kind}_f0000.png")
        n = new.shape[0]
        if kind == "phone":
            bg, _ = M.phone_bg(n)
        else:
            bg, _vis, (x0, y0) = M.desk_bg(kind, n // 2)
        cn = np.round(M.over(bg, new)[..., :3] * 255)
        cp = np.round(M.over(bg, prev)[..., :3] * 255)
        ch = np.abs(cn - cp).max(-1) > 0
        dL = np.abs((cn * M.L709).sum(-1) - (cp * M.L709).sum(-1))
        r = {"window_px": [n, n], "px_changed_8bit": int(ch.sum()), "px_dL_gt8": int((dL > 8).sum()),
             "max_abs_dL": round(float(dL.max()), 1)}
        if kind != "phone":
            attr = {}
            for slot in ("shadow", "barrel", "basepatch", "carriage", "occluder"):
                off = B.layer(kind, slot)["offset"]
                m = plate_alpha_at(f"{slot}_{kind}", f"{slot}_{kind}", off, x0, y0, n)
                # RGB-only change under full alpha (basepatch re-grade) counts too
                pn = np.asarray(Image.open(f"{B.IMAGES}/{slot}_{kind}.png").convert("RGBA")).astype(int)
                pp = np.asarray(Image.open(f"{PREV}/images/{slot}_{kind}.png").convert("RGBA")).astype(int)
                attr[slot] = {"plate_px_changed": int((np.abs(pn - pp).max(-1) > 0).sum()),
                              "rest_px_changed_inside_alpha_change": int((ch & m).sum())}
            r["attribution"] = attr
            # exclusive: what changed OUTSIDE the shadow / barrel alpha edits (dilated 2 px for the bilinear footprint)
            import cv2
            k5 = np.ones((5, 5), np.uint8)
            ex = ch.copy()
            for slot in ("shadow", "barrel"):
                m = plate_alpha_at(f"{slot}_{kind}", f"{slot}_{kind}", B.layer(kind, slot)["offset"], x0, y0, n)
                ex &= ~(cv2.dilate(m.astype(np.uint8), k5) > 0)
            dd = np.abs(cn - cp).max(-1)
            r["changed_outside_shadow_and_barrel_edits"] = {"px": int(ex.sum()), "max_8bit": float(dd[ex].max()) if ex.any() else 0.0}
        else:
            r["note"] = ("phone: occluder_bl -> occluder_phone (plateotty v2fix2: rest composite 999 px changed = 443 wedge "
                         "+ 556 floor shadow no longer painted on the parapet top), shadow top edge, barrel flecks, bastion re-grade")
        res[kind] = r
        # look: prev | new | |diff| x4, cropped to the changed bbox + 40 px
        ys, xs = np.nonzero(ch) if ch.any() else (np.array([n // 2]), np.array([n // 2]))
        a0, a1 = max(0, ys.min() - 40), min(n, ys.max() + 41)
        b0, b1 = max(0, xs.min() - 40), min(n, xs.max() + 41)
        d4 = np.clip(np.abs(cn - cp) * 4, 0, 255)
        tri = np.hstack([cp[a0:a1, b0:b1], np.zeros((a1 - a0, 6, 3)) + 255, cn[a0:a1, b0:b1],
                         np.zeros((a1 - a0, 6, 3)) + 255, d4[a0:a1, b0:b1]]).astype(np.uint8)
        im = Image.fromarray(tri)
        sc = 1500 / im.width
        im = im.resize((1500, max(1, int(im.height * sc))), Image.LANCZOS)
        im.save(f"{B.RENDER}/_look_rest_diff_v2fix_{kind}.png")
        looks.append(im)
        print(kind, json.dumps(r))
    json.dump(res, open(HERE + "/numbers_v2fix_restdiff.json", "w"), indent=1)


if __name__ == "__main__":
    main()
