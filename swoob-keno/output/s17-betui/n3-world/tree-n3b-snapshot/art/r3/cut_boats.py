"""Cut the three tiers out of a keyed boat sheet, derive the LIT state from the idle pixels, and
measure everything the brief asks for on the SHIPPED files.

Why the lit state is derived and not generated: two independent diffusion draws of one object
register at silhouette IoU ~0.77 (measured, round 2). Adding a volt lantern/hull light to the idle
plate leaves alpha bit-identical, so idle-vs-lit IoU is 1.0000 by construction and the rig can
cross-fade them without a single pixel of jitter.

Tier legibility is MAST COUNT, so the deciding number is: at the shipped display size, how many
separate sail/mast clusters survive? Measured as connected components of the sail mask
(brightest-channel high, saturation low = cream canvas; or very dark = the galleon's charcoal
canvas) after downsampling to the real cell, with a minimum component area of 4 px.
"""
import sys, os, json
sys.dont_write_bytecode = True
import numpy as np
from PIL import Image, ImageFilter
import key as K

TIERS = ["t1_dinghy", "t2_sloop", "t3_galleon"]
VOLT = np.array([0, 240, 255], np.float32)


def components(mask, min_area=1):
    """4-connected labelling, no scipy."""
    h, w = mask.shape
    lab = np.zeros((h, w), np.int32)
    cur = 0
    out = []
    for y in range(h):
        for x in range(w):
            if mask[y, x] and lab[y, x] == 0:
                cur += 1
                stack = [(y, x)]
                lab[y, x] = cur
                n = 0
                while stack:
                    cy, cx = stack.pop()
                    n += 1
                    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                        ny, nx = cy + dy, cx + dx
                        if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and lab[ny, nx] == 0:
                            lab[ny, nx] = cur
                            stack.append((ny, nx))
                if n >= min_area:
                    out.append(n)
    return lab, out


def split_three(keyed_path):
    """Two cuts, each at the ARGMIN of the body-per-column profile inside its own search window.
    A fixed "empty column" threshold does not transfer between sheets: sheet A's gutters were
    clear at 20 body px per column, sheet B's bowsprits overlap so nothing under 45 exists.
    An argmin inside a window always returns a cut and says how deep it was."""
    a = np.asarray(Image.open(keyed_path).convert("RGBA"))
    col = (a[..., 3] > 127).sum(0)
    w = a.shape[1]
    cuts, depth = [], []
    for lo, hi in ((int(0.24 * w), int(0.46 * w)), (int(0.54 * w), int(0.80 * w))):
        i = lo + int(np.argmin(col[lo:hi]))
        cuts.append(i)
        depth.append(int(col[i]))
    bounds = [0] + sorted(cuts) + [w]
    out = []
    for i in range(3):
        sub = a[:, bounds[i]:bounds[i + 1]]
        ys, xs = np.nonzero(sub[..., 3] > 16)
        out.append(Image.fromarray(sub[ys.min():ys.max() + 1, xs.min():xs.max() + 1], "RGBA"))
    return out, dict(cuts=sorted(cuts), body_px_at_cut=depth, plate_height=int(a.shape[0]))


def mast_groups(small_rgba):
    """Count MAST GROUPS at display size: in the top 60 % of the plate, the sail mask's
    column profile, smoothed over 3 px, counted as runs above 40 % of its own max.
    This is the tier signal; the raw connected-component count measures texture, not masts."""
    sa = np.asarray(small_rgba).astype(np.float32)
    sm = sail_mask(sa[..., :3], sa[..., 3])
    top = sm[:max(1, int(sm.shape[0] * 0.60))]
    prof = top.sum(0).astype(np.float32)
    if prof.max() <= 0:
        return 0, []
    k = np.ones(3) / 3.0
    prof = np.convolve(prof, k, mode="same")
    on = prof > 0.40 * prof.max()
    runs, s = 0, False
    for v in on:
        if v and not s:
            runs += 1
        s = v
    return runs, [round(float(v), 1) for v in prof]


def light(im, tier):
    """Derive the LIT state. Alpha is copied verbatim; only RGB changes, and only inside the hull
    band (the lower 45 % of the plate) plus the stern lantern spot, so the volt light reads as
    coming from the boat and never repaints the sails."""
    a = np.asarray(im).astype(np.float32).copy()
    h, w = a.shape[:2]
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    band = np.clip((y - h * 0.55) / (h * 0.18), 0, 1)
    lant = np.exp(-(((x - w * [0.30, 0.78, 0.86][tier]) ** 2) / (2 * (w * 0.10) ** 2) +
                    ((y - h * [0.82, 0.80, 0.72][tier]) ** 2) / (2 * (h * 0.10) ** 2)))
    glow = np.clip(band * 0.42 + lant * 0.85, 0, 1)
    body = (a[..., 3] > 16).astype(np.float32)
    glow = glow * body
    a[..., :3] = np.clip(a[..., :3] * (1 - 0.34 * glow[..., None]) +
                         VOLT[None, None, :] * (0.55 * glow[..., None]), 0, 255)
    return Image.fromarray(a.astype(np.uint8), "RGBA")


def sail_mask(rgb, al):
    br = rgb.max(-1)
    mx, mn = rgb.max(-1), rgb.min(-1)
    s = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0)
    cream = (br > 150) & (s < 0.34)
    dark = (br < 95)
    return (al > 90) & (cream | dark)


def measure(path, cell):
    im = Image.open(path).convert("RGBA")
    a = np.asarray(im).astype(np.float32)
    rgb, al = a[..., :3], a[..., 3]
    body = al > 127
    L = 0.2126 * rgb[..., 0] + 0.7152 * rgb[..., 1] + 0.0722 * rgb[..., 2]
    mx, mn = rgb.max(-1), rgb.min(-1)
    S = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0)
    # hull band = lower 45 % of the opaque support
    ys = np.nonzero(body.any(1))[0]
    hull = np.zeros_like(body)
    if len(ys):
        hull[ys[0] + int(0.55 * (ys[-1] - ys[0])):ys[-1] + 1] = True
    hull &= body
    # display-size legibility
    sc = min(cell[0] / im.width, cell[1] / im.height)
    small = im.resize((max(1, int(im.width * sc)), max(1, int(im.height * sc))), Image.LANCZOS)
    sa = np.asarray(small).astype(np.float32)
    sm = sail_mask(sa[..., :3], sa[..., 3])
    _, comps = components(sm, min_area=3)
    groups, prof = mast_groups(small)
    return dict(file=path, size=[im.width, im.height], body_px=int(body.sum()),
                mast_groups_at_cell=groups,
                mean_L_body=round(float(L[body].mean()), 1),
                mean_L_hull=round(float(L[hull].mean()), 1) if hull.any() else None,
                bright_mean_hull=round(float(mx[hull].mean()), 1) if hull.any() else None,
                sat_mean_hull=round(float(S[hull].mean()), 3) if hull.any() else None,
                display_cell=list(cell), display_size=[small.width, small.height],
                sail_clusters_at_cell=len(comps), cluster_px=sorted(comps, reverse=True)[:6])


def iou(p, q):
    A = np.asarray(Image.open(p).convert("RGBA"))[..., 3] > 127
    B = np.asarray(Image.open(q).convert("RGBA"))[..., 3] > 127
    h = max(A.shape[0], B.shape[0]); w = max(A.shape[1], B.shape[1])
    a = np.zeros((h, w), bool); b = np.zeros((h, w), bool)
    a[:A.shape[0], :A.shape[1]] = A; b[:B.shape[0], :B.shape[1]] = B
    return round(float((a & b).sum()) / max(1, int((a | b).sum())), 4)


if __name__ == "__main__":
    keyed, outdir = sys.argv[1], sys.argv[2]
    os.makedirs(outdir, exist_ok=True)
    rows = []
    plates, cutinfo = split_three(keyed)
    for i, im in enumerate(plates):
        pi = f"{outdir}/{TIERS[i]}_idle.png"
        pl = f"{outdir}/{TIERS[i]}_lit.png"
        im.save(pi)
        light(im, i).save(pl)
        r = dict(tier=TIERS[i], idle=measure(pi, (58, 51)), lit=measure(pl, (58, 51)),
                 lit_vs_idle_silhouette_IoU=iou(pi, pl),
                 phone_cell=measure(pi, (72, 62))["sail_clusters_at_cell"])
        rows.append(r)
    for i in range(3):
        for j in range(i + 1, 3):
            rows[0].setdefault("cross_tier_IoU", {})[f"{TIERS[i]}|{TIERS[j]}"] = iou(
                f"{outdir}/{TIERS[i]}_idle.png", f"{outdir}/{TIERS[j]}_idle.png")
    print(json.dumps(rows, indent=1))
    rows[0]["split"] = cutinfo
    json.dump(rows, open(f"{outdir}/measure.json", "w"), indent=1)
