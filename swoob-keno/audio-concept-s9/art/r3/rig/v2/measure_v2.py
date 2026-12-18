"""rigotty's pixel self-check for the SWOOB KENO cannon/impact rigs v2 (NOT a verification; gateotty verifies).

1. 2x renders -> delivered frames by a 2x2 box average in PREMULTIPLIED space:
     cannons desktop: 1 px = 1 backdrop px of desktop-d14.png (on a 1440x900 screen that is 0.596 CSS px, ~1.68x CSS)
     cannon phone:    1 px = 1 Pixel-7 device px (dpr 2.6262; bastion at scale 0.30 CSS px per plate px)
     impact:          2x CSS (desktop cell 88 CSS = 176 px, phone cell 60 CSS = 120 px)
2. In-situ composites -> sheets + gifs:
     desktop over d14 (outside the 1440x900 viewport dimmed 55 %), phone over plateotty's cleaned Pixel-7 capture,
     impact over the REAL settled board captures (desktop-picked cell 13, iphone14pro-picked cell 13), resampled so the
     struck cell is exactly 88 / 60 CSS; the neighbour numerals are the game's own glyphs from those captures.
3. Gates, each labelled by layer / window / denominator -> numbers_v2_pixel.json.
"""
import hashlib
import json
import math
import os
import sys

import cv2
import numpy as np
from PIL import Image, ImageDraw

sys.dont_write_bytecode = True
ROOT = os.path.dirname(os.path.abspath(__file__)).replace("\\", "/")
sys.path.insert(0, ROOT)
import build_v2 as B  # noqa: E402

sys.path.insert(0, B.R2)
import gfire_v2_selfcheck as GF  # noqa: E402  (plateotty's G-FIRE-v2 metric, imported unchanged)

RENDER = B.RENDER
GEO = json.load(open(ROOT + "/geometry_v2.json"))
D14 = np.asarray(Image.open(B.R3 + "/backdrop/desktop-d14.png").convert("RGB")).astype(np.float64) / 255.0
VIEW = {"scale": 0.59635, "off": (-100.58, -8.0)}          # desktop 1440x900 cover mapping (MANIFEST 1)
SHOTS = B.KENO + "/output/shots-s7r2"
P7_CLEAN = B.R2 + "/qa/_p7_cleaned.png"
DPR_P7 = 2.6262
OUT = {}


def md5b(a):
    return hashlib.md5(np.ascontiguousarray(a).tobytes()).hexdigest()


def down2(path):
    a = np.asarray(Image.open(path).convert("RGBA")).astype(np.float64) / 255.0
    pm = np.concatenate([a[..., :3] * a[..., 3:4], a[..., 3:4]], -1)
    h, w = pm.shape[0] // 2 * 2, pm.shape[1] // 2 * 2
    pm = pm[:h, :w].reshape(h // 2, 2, w // 2, 2, 4).mean((1, 3))
    al = pm[..., 3:4]
    rgb = np.where(al > 1e-6, pm[..., :3] / np.maximum(al, 1e-6), 0)
    return np.concatenate([rgb, al], -1)


def over(bg, fg):
    a = fg[..., 3:4]
    out = bg.copy()
    out[..., :3] = fg[..., :3] * a + bg[..., :3] * (1 - a)
    return out


def to_img(x):
    return Image.fromarray(np.clip(x * 255 + 0.5, 0, 255).astype(np.uint8), "RGBA" if x.shape[-1] == 4 else "RGB")


def sheet(frames, path, cols=10, cell=190, fps=30, marks=None):
    h, w = frames[0].shape[:2]
    sc = cell / max(h, w)
    cw, ch = max(1, round(w * sc)), max(1, round(h * sc))
    rows = (len(frames) + cols - 1) // cols
    out = Image.new("RGB", (cols * cw, rows * ch), (16, 16, 24))
    d = ImageDraw.Draw(out)
    for i, f in enumerate(frames):
        im = to_img(f[..., :3]).resize((cw, ch), Image.LANCZOS)
        x, y = (i % cols) * cw, (i // cols) * ch
        out.paste(im, (x, y))
        lab = f"f{i} {i * 1000 / fps:.0f}ms" + ((" " + marks[i]) if marks and marks.get(i) else "")
        d.rectangle([x, y, x + 7 * len(lab), y + 12], fill=(0, 0, 0))
        d.text((x + 2, y), lab, fill=(255, 255, 255))
    out.save(path)


def gif(frames, path, size=420, fps=30):
    h, w = frames[0].shape[:2]
    sc = min(1.0, size / max(h, w))
    ims = [to_img(f[..., :3]).resize((max(1, round(w * sc)), max(1, round(h * sc))), Image.LANCZOS)
           .convert("P", palette=Image.ADAPTIVE, colors=255) for f in frames]
    ims[0].save(path, save_all=True, append_images=ims[1:], duration=round(1000 / fps), loop=0, disposal=1)


def frames_of(tag):
    src = f"{RENDER}/_2x/{tag}"
    return [down2(f"{src}/{f}") for f in sorted(os.listdir(src)) if f.endswith(".png")]


def save_seq(frames, name):
    od = f"{RENDER}/{name}"
    os.makedirs(od, exist_ok=True)
    for i, f in enumerate(frames):
        to_img(f).save(f"{od}/f_{i:04d}.png")


L709 = np.array([0.2126, 0.7152, 0.0722])


# --------------------------------------------------------------------------------------------- #
# cannons
# --------------------------------------------------------------------------------------------- #
def desk_bg(kind, half):
    cx, cy = [int(v) for v in np.round(GEO[kind]["anchor_centre"])]
    cy = -cy
    out = np.zeros((2 * half, 2 * half, 4))
    out[..., 3] = 1
    x0, y0 = cx - half, cy - half
    sx0, sy0, sx1, sy1 = max(0, x0), max(0, y0), min(D14.shape[1], x0 + 2 * half), min(D14.shape[0], y0 + 2 * half)
    out[sy0 - y0:sy1 - y0, sx0 - x0:sx1 - x0, :3] = D14[sy0:sy1, sx0:sx1]
    # viewport visibility at 1440x900 (cover): backdrop x in [168.66, 2583.3], y in [13.4, 1522.6]
    s, (ox, oy) = VIEW["scale"], VIEW["off"]
    xs = np.arange(2 * half) + x0 + 0.5
    ys = np.arange(2 * half) + y0 + 0.5
    vis = ((xs * s + ox >= 0) & (xs * s + ox <= 1440))[None, :] & ((ys * s + oy >= 0) & (ys * s + oy <= 900))[:, None]
    return out, vis, (x0, y0)


def dim(comp, vis):
    c = comp.copy()
    c[~vis, :3] *= 0.45
    return c


def phone_bg(frame_px):
    """Pixel-7 capture (old cannon removed by plateotty) window matching the phone frame grid."""
    cap = np.asarray(Image.open(P7_CLEAN).convert("RGB")).astype(np.float64) / 255.0
    lay = B.PHONE["variants"]["bastion030"]
    k = 0.30 * DPR_P7                                       # device px per bastion px
    left, top = lay["css_left"] * DPR_P7, lay["css_top"] * DPR_P7
    ac = GEO["phone"]["anchor_centre"]
    half = B.CANNON_HALF["phone"]
    # frame pixel (0,0) = bastion-local (ac.x - half, -ac.y - half)
    fx0 = left + (ac[0] - half) * k
    fy0 = top + (-ac[1] - half) * k
    M = np.array([[1, 0, -fx0], [0, 1, -fy0]], np.float32)
    bg = cv2.warpAffine(cap.astype(np.float32), M, (frame_px, frame_px), flags=cv2.INTER_LINEAR, borderValue=(0.1, 0.1, 0.1))
    out = np.concatenate([bg, np.ones(bg.shape[:2] + (1,))], -1).astype(np.float64)
    return out, (fx0, fy0)


def cannons():
    res = {}
    for kind in ("bl", "br", "phone"):
        r = {}
        want = ["round_normal", "round_turbo", "fire_single"] + (["fire_reduced_x2", "idle"] if kind == "bl" else [])
        comp_first = None
        for a in want:
            fr = frames_of(f"{a}_{kind}")
            save_seq(fr, f"{a}_{kind}")
            if kind == "phone":
                bg, _ = phone_bg(fr[0].shape[0])
                vis = None
            else:
                bg, vis, _ = desk_bg(kind, fr[0].shape[0] // 2)
            comp = [over(bg, f) for f in fr]
            if vis is not None:
                comp = [dim(c, vis) for c in comp]
            sheet(comp, f"{RENDER}/sheet_{a}_{kind}.png")
            gif(comp, f"{RENDER}/{a}_{kind}.gif")
            if a == "round_normal":
                comp_first = (fr, bg)
            r[a] = {"frames": len(fr), "unique_md5_after_last_shot_end": None}
        # terminal static: fire_single ends at 0.060 + 0.2917 = 0.352 s (frame 11); everything after identical
        fr = frames_of(f"fire_single_{kind}")
        r["fire_single"]["unique_md5_from_f11"] = len({md5b(np.round(f * 255)) for f in fr[11:]})
        r["fire_single"]["f11_equals_f0_rest"] = bool(np.abs(fr[11] - fr[0]).max() < 1 / 255)
        # ---- muzzle gap: min distance between muzzle-isolation alpha>0.5 and barrel-isolation alpha>0.5 ----
        pxu = 1.0 if kind != "phone" else 0.30 * DPR_P7            # frame px per plate px
        css = B_VIEW_CSS(kind)
        for a in ("round_normal", "round_turbo"):
            mz, br = frames_of(f"iso_muzzle_{a}_{kind}"), frames_of(f"iso_barrel_{a}_{kind}")
            gaps = []
            for i, (m, b) in enumerate(zip(mz, br)):
                # plate-alpha 0.5: threshold relative to the frame's own peak so the F2 slot fade (1 -> 0) does
                # not read as a detachment; the absolute alpha>0.5 reading is kept beside it
                mm, bb = m[..., 3] > 0.5 * m[..., 3].max(), b[..., 3] > 0.5
                mabs = m[..., 3] > 0.5
                if mm.sum() < 20 or bb.sum() < 20:
                    continue
                dt = cv2.distanceTransform((~bb).astype(np.uint8), cv2.DIST_L2, 5)
                gaps.append((i, float(dt[mm].min()), float(dt[mabs].min()) if mabs.sum() >= 20 else None))
            ax = axial_gaps(mz, br, kind, pxu, css)
            r[f"muzzle_axial_gap_{a}"] = ax
            g = max(v for _, v, _a in gaps) if gaps else None
            gabs = max((a for _, _v, a in gaps if a is not None), default=None)
            r[f"muzzle_gap_{a}"] = {"frames_with_muzzle": len(gaps), "max_gap_frame_px": round(g, 2) if g is not None else None,
                                    "max_gap_plate_px": round(g / pxu, 2) if g is not None else None,
                                    "max_gap_css_px": round(g / pxu * css, 2) if g is not None else None,
                                    "max_gap_abs_alpha05_css_px": None if gabs is None else round(gabs / pxu * css, 2),
                                    "per_frame": [(i, round(v, 2)) for i, v, _a in gaps]}
            # recoil read in pixels: alpha centroid of the barrel isolation along the carriage axis (plate px)
            th = math.radians(GEO[kind]["theta_c"] + (GEO[kind].get("group_rotation_spine_deg") or 0.0))
            ux, uy = math.cos(th), -math.sin(th)        # image y-down
            yy, xx = np.mgrid[0:br[0].shape[0], 0:br[0].shape[1]]
            cen = [((f[..., 3] * xx).sum() / f[..., 3].sum(), (f[..., 3] * yy).sum() / f[..., 3].sum()) for f in br]
            along = [((c[0] - cen[0][0]) * ux + (c[1] - cen[0][1]) * uy) / pxu for c in cen]
            r[f"barrel_centroid_along_axis_plate_px_{a}"] = [round(v, 1) for v in along[:22]]
        # ---- rest pose registration ----
        if kind != "phone":
            fr0 = frames_of(f"iso_nobarrel_round_normal_{kind}")[0]
            bg, vis, (x0, y0) = desk_bg(kind, fr0.shape[0] // 2)
            rest = over(bg, fr0)[..., :3]
            ref = bg[..., :3]
            cov = fr0[..., 3] > 0.02                        # every pixel the rig draws at rest
            r["rest_vs_d14"] = rest_stats(rest, ref, cov, "rig rest (basepatch+shadow+carriage+occluder, no barrel) over d14 vs d14 itself; 1 px = 1 backdrop px")
            # barrel: rig-drawn barrel (isolation f0) vs the plate pasted at its handoff offset
            bi = frames_of(f"iso_barrel_round_normal_{kind}")[0]
            pl = np.asarray(Image.open(B.IMAGES + f"/barrel_{kind}.png").convert("RGBA")).astype(np.float64) / 255.0
            o = B.layer(kind, "barrel")["offset"]
            refb = np.zeros_like(bi)
            refb[o[1] - y0:o[1] - y0 + pl.shape[0], o[0] - x0:o[0] - x0 + pl.shape[1]] = pl
            r["rest_barrel_vs_plate_at_offset"] = shift_search(bi[..., 3], refb[..., 3], "barrel isolation alpha vs barrel plate alpha at its handoff offset (1 px = 1 backdrop px)")
        else:
            r["rest_phone"] = phone_rest()
        res[kind] = r
        print(kind, json.dumps({k: v for k, v in r.items() if "per_frame" not in str(k)}, default=str)[:900])
    return res


def axial_gaps(mz, br, kind, pxu, css):
    """v2fix (gateotty VERIFY-gateotty-v2 R3): gap ALONG the barrel axis between the barrel's last solid px and the
    muzzle layer's first solid px ahead of it, per 1-px perpendicular bin, max over bins |perp| <= band.
    Axis per frame = PCA of the barrel-isolation mask (so the recoil and the kick are followed), sign toward the mouth.
    Solid: barrel alpha > 0.5; muzzle alpha > 0.5 x the frame's own peak ("rel", the F2 slot fade is not a detachment)
    and the absolute alpha > 0.5 ("abs"). Units reported in plate px (= backdrop px) and CSS px."""
    G = GEO[kind]
    th = math.radians(G["theta_b"] + (G.get("group_rotation_spine_deg") or 0.0))
    want = np.array([math.cos(th), -math.sin(th)])            # image y-down, cascabel -> mouth
    out = {}
    for mode in ("rel", "abs"):
        per = []
        for i, (m, b) in enumerate(zip(mz, br)):
            bb = b[..., 3] > 0.5
            mm = m[..., 3] > (0.5 * m[..., 3].max() if mode == "rel" else 0.5)
            if mm.sum() < 20 or bb.sum() < 20:
                continue
            ys, xs = np.nonzero(bb)
            P = np.stack([xs, ys], 1).astype(np.float64)
            mu = P.mean(0)
            w_, v_ = np.linalg.eigh(np.cov((P - mu).T))
            u = v_[:, np.argmax(w_)]
            u = u if u @ want > 0 else -u
            nrm = np.array([-u[1], u[0]])
            alb, peb = (P - mu) @ u, (P - mu) @ nrm
            ym, xm = np.nonzero(mm)
            Q = np.stack([xm, ym], 1).astype(np.float64)
            alm, pem = (Q - mu) @ u, (Q - mu) @ nrm
            end_tip = alb.max()
            worst = {3: 0.0, 12: 0.0}
            for band in worst:
                band_px = band * pxu
                for c in np.arange(-band_px, band_px + 1e-9, 1.0):
                    sb = np.abs(peb - c) <= 0.5
                    if not sb.any():
                        continue
                    e = alb[sb].max()
                    if e < end_tip - 6 * pxu:        # bin runs off the barrel's side, not across the mouth face
                        continue
                    sm = (np.abs(pem - c) <= 0.5) & (alm >= e - 1.0)
                    gap = 99.0 if not sm.any() else max(0.0, alm[sm].min() - e - 1.0)
                    worst[band] = max(worst[band], gap)
            per.append((i, round(worst[3] / pxu, 2), round(worst[12] / pxu, 2)))
        mx3 = max((v for _, v, _w in per), default=None)
        mx12 = max((w for _, _v, w in per), default=None)
        out[mode] = {"frames": len(per), "max_axis_pm3_plate_px": mx3, "max_mouth_pm12_plate_px": mx12,
                     "max_mouth_pm12_css_px": None if mx12 is None else round(mx12 * css, 2),
                     "per_frame_(i,pm3,pm12)": per}
    return out


def B_VIEW_CSS(kind):
    return VIEW["scale"] if kind != "phone" else 0.30


def lum(x):
    return (x[..., :3] * L709).sum(-1) * 255


def rest_stats(a, b, mask, label):
    d = np.abs(lum(a) - lum(b))[mask]
    s = shift_search(lum(a) * mask, lum(b) * mask, "luma, masked")
    return {"label": label, "px": int(mask.sum()), "mean_abs_dL": round(float(d.mean()), 3),
            "p99_abs_dL": round(float(np.percentile(d, 99)), 3), "max_abs_dL": round(float(d.max()), 2),
            "px_over_dL8": int((d > 8).sum()), "best_integer_shift": s["best_integer_shift"],
            "subpixel_shift": s["subpixel_shift"]}


def shift_search(a, b, label):
    best, arg = None, None
    for dy in range(-3, 4):
        for dx in range(-3, 4):
            e = np.abs(np.roll(np.roll(a, dy, 0), dx, 1) - b).mean()
            if best is None or e < best:
                best, arg = e, (dx, dy)
    (sx, sy), _ = cv2.phaseCorrelate(b.astype(np.float64), a.astype(np.float64))
    return {"label": label, "best_integer_shift": arg, "subpixel_shift": [round(-sx, 3), round(-sy, 3)],
            "mean_abs_diff_at_0": round(float(np.abs(a - b).mean()), 5)}


def phone_rest():
    """Rig rest at 1 px per bastion px (render_frame probe) vs a PIL reference built from the layout numbers:
    bastion + [shadow, carriage, barrel] rotated -15 deg (image) about the group pivot + static occluder."""
    half = B.CANNON_HALF["phone"]
    ac = GEO["phone"]["anchor_centre"]
    x0, y0 = ac[0] - half, -ac[1] - half                # bastion-local px of frame pixel (0,0)
    n = 2 * half
    rig = down2(f"{RENDER}/_2x/rest/cannon_phone_preview.png")
    iso_nb = down2(f"{RENDER}/_2x/rest/cannon_phone_iso_nobarrel.png")

    def paste(canvas, name, off, rot=False):
        pl = np.asarray(Image.open(B.IMAGES + f"/{name}.png").convert("RGBA")).astype(np.float32) / 255.0
        pm = np.concatenate([pl[..., :3] * pl[..., 3:4], pl[..., 3:4]], -1)
        P = B.PHONE["gun_group"]["pivot_bastion_local"]
        A = np.eye(3)
        A[:2, 2] = [off[0] - x0, off[1] - y0]              # plate px -> frame px (unrotated)
        if rot:
            t = math.radians(-B.PHONE["gun_group"]["rotation_deg"])   # screen CCW 15 deg in y-down image coords
            Rm = np.array([[math.cos(t), math.sin(t)], [-math.sin(t), math.cos(t)]])
            c = np.array([P[0] - x0, P[1] - y0])
            Rt = np.eye(3)
            Rt[:2, :2] = Rm
            Rt[:2, 2] = c - Rm @ c
            A = Rt @ A
        # pixel-centre convention: dst(x+.5) = A (src(x+.5))
        C = np.array([[1, 0, 0.5], [0, 1, 0.5], [0, 0, 1]])
        Mx = (np.linalg.inv(C) @ A @ C)[:2]
        w = cv2.warpAffine(pm, Mx.astype(np.float32), (n, n), flags=cv2.INTER_LINEAR, borderValue=0)
        a = w[..., 3:4]
        canvas[..., :3] = w[..., :3] + canvas[..., :3] * (1 - a)
        canvas[..., 3:4] = a + canvas[..., 3:4] * (1 - a)

    def build(with_barrel):
        cv = np.zeros((n, n, 4), np.float32)
        paste(cv, "bastion_bl", (0, 0))
        lay = B.PHONE["gun_group"]["layers_bastion_local"]
        paste(cv, "shadow_bl", lay["shadow_bl"], True)
        paste(cv, "carriage_bl", lay["carriage_bl"], True)
        if with_barrel:
            paste(cv, "barrel_bl", lay["barrel_bl (r2)"], True)
        paste(cv, "occluder_phone", lay[B.PHONE_OCCLUDER_KEY])     # v2fix: phone occluder
        a = cv[..., 3:4]
        return np.concatenate([np.where(a > 1e-6, cv[..., :3] / np.maximum(a, 1e-6), 0), a], -1).astype(np.float64)

    ref = build(True)
    ref_nb = build(False)
    bgc = np.zeros((n, n, 3)) + 0.5
    m = rig[..., 3] > 0.02
    out = {"with_barrel": rest_stats(over(np.dstack([bgc, np.ones((n, n))]), rig)[..., :3],
                                     over(np.dstack([bgc, np.ones((n, n))]), ref)[..., :3], m,
                                     "phone rig rest (bastion+gun group+occluder) vs PIL reference from phone_layout_r2.json; 1 px = 1 bastion px"),
           "no_barrel": rest_stats(over(np.dstack([bgc, np.ones((n, n))]), iso_nb)[..., :3],
                                   over(np.dstack([bgc, np.ones((n, n))]), ref_nb)[..., :3], iso_nb[..., 3] > 0.02,
                                   "same without the barrel (the layers plateotty cut from d14)")}
    # static layers only must be byte-exact to the bastion plate: the bastion slot is the plate at offset 0
    st = down2(f"{RENDER}/_2x/rest/cannon_phone_iso_static.png")
    b = np.asarray(Image.open(B.IMAGES + "/bastion_bl.png").convert("RGBA")).astype(np.float64) / 255.0
    region = st[int(-y0):int(-y0) + b.shape[0], int(-x0):int(-x0) + b.shape[1]]
    only_b = b[..., 3] > 0.99
    occl = np.zeros(b.shape[:2], bool)
    oo = B.PHONE["gun_group"]["layers_bastion_local"][B.PHONE_OCCLUDER_KEY]
    op = np.asarray(Image.open(B.IMAGES + "/occluder_phone.png"))[..., 3] > 0
    occl[oo[1]:oo[1] + op.shape[0], oo[0]:oo[0] + op.shape[1]] = op
    mm = only_b & ~occl
    d = np.abs(lum(region) - lum(b))[mm]
    out["static_bastion_vs_plate"] = {"label": "phone static isolation (bastion slot) vs bastion_bl_r2.png, opaque px outside the occluder",
                                      "px": int(mm.sum()), "mean_abs_dL": round(float(d.mean()), 3),
                                      "p99_abs_dL": round(float(np.percentile(d, 99)), 3),
                                      "shift": shift_search(lum(region) * mm, lum(b) * mm, "luma")["best_integer_shift"]}
    Image.fromarray(np.clip(np.hstack([over(np.dstack([bgc, np.ones((n, n))]), rig), over(np.dstack([bgc, np.ones((n, n))]), ref)])[..., :3] * 255, 0, 255).astype(np.uint8)).resize((900, 450)).save(RENDER + "/_look_phone_rest_rig_vs_ref.png")
    return out


# --------------------------------------------------------------------------------------------- #
# impact on real cells
# --------------------------------------------------------------------------------------------- #
HOSTS = {  # capture, dpr, board grid (cols), approx cell-13 box in CSS px (x0, y0, w), target CSS cell
    "desk88": dict(cap=SHOTS + "/desktop-picked.png", dpr=1.0, cols=8, gap=8.0, approx=(724.5, 321.5, 89.875), cell_css=88.0,
                   neighbours={"left": 12, "right": 14, "up": 5, "down": 21}),
    "phone60": dict(cap=SHOTS + "/iphone14pro-picked.png", dpr=3.0, cols=5, gap=4.0, approx=None, cell_css=60.0,
                    neighbours={"left": 12, "right": 14, "up": 8, "down": 18}),
}


def find_cell(cap, x0, y0, w, dpr):
    """refine the cell-13 box on the capture by matching the raft sprite (the cell box == raft_cell.png box)."""
    raft = Image.open(B.R3 + "/deck/raft_cell.png").convert("RGBA")
    best = None
    capf = cap.astype(np.float32)
    for sw in np.arange(w * 0.96, w * 1.04, w * 0.005):
        sh = sw * 320 / 352
        t = np.asarray(raft.resize((int(round(sw)), int(round(sh))), Image.LANCZOS)).astype(np.float32)
        m = (t[..., 3] > 250).astype(np.float32)
        # blank the numeral / boat centre so the raft rim decides
        hh, ww = m.shape
        m[int(hh * .12):int(hh * .88), int(ww * .2):int(ww * .8)] = 0
        for dy in range(-10, 11):
            for dx in range(-10, 11):
                xx, yy = int(round(x0)) + dx, int(round(y0)) + dy
                if xx < 0 or yy < 0:
                    continue
                patch = capf[yy:yy + hh, xx:xx + ww]
                if patch.shape[:2] != m.shape:
                    continue
                e = (np.abs(patch - t[..., :3]).sum(-1) * m).sum() / m.sum()
                if best is None or e < best[0]:
                    best = (e, xx, yy, int(round(sw)), int(round(sh)))
    return best


def host_frame(host, n):
    H = HOSTS[host]
    cap = np.asarray(Image.open(H["cap"]).convert("RGB")).astype(np.float64)
    dpr = H["dpr"]
    if H["approx"] is None:      # phone: 5 columns spanning the raft run of the cell-13 row
        W = cap.shape[1] / dpr
        w = 64.8
        x0 = (W - (5 * w + 4 * H["gap"])) / 2 + 2 * (w + H["gap"])
        approx = (x0 * dpr, 190 * dpr, w * dpr)
    else:
        approx = tuple(v * dpr for v in H["approx"])
    e, bx, by, bw, bh = find_cell(cap, approx[0], approx[1], approx[2], dpr)
    f = (2 * H["cell_css"]) / bw          # host resample: struck cell -> exactly 2x of the target CSS width
    cx, cy = bx + bw / 2.0, by + bh / 2.0
    c = n / 2.0
    M = np.array([[f, 0, f * (0.5 - cx) + c - 0.5], [0, f, f * (0.5 - cy) + c - 0.5]], np.float32)
    img = cv2.warpAffine(cap.astype(np.float32), M, (n, n), flags=cv2.INTER_AREA if f < 1 else cv2.INTER_CUBIC,
                         borderMode=cv2.BORDER_REPLICATE)
    img = np.clip(img, 0, 255)
    cw, ch = bw * f, bh * f
    pitch_x = (bw / dpr + H["gap"]) * dpr * f
    pitch_y = (bh / dpr + H["gap"]) * dpr * f
    box = np.zeros((n, n), bool)
    X0, Y0 = int(round(c - cw / 2)), int(round(c - ch / 2))
    box[Y0:Y0 + int(round(ch)), X0:X0 + int(round(cw))] = True
    ring = int(round(0.15 * cw))
    roi = np.zeros((n, n), bool)
    roi[Y0 - ring:Y0 + int(round(ch)) + ring, X0 - ring:X0 + int(round(cw)) + ring] = True
    # neighbour numeral ink: cream glyph fill (the game's #F6E5BC) inside each neighbour's cell box, dilated 2 px
    # at 2x to take the glyph's dark outline with it
    hsv = cv2.cvtColor(img.astype(np.uint8), cv2.COLOR_RGB2HSV_FULL).astype(np.float32)
    Lm = (img * L709).sum(-1)
    cream = (Lm > 185) & (hsv[..., 1] / 255 < 0.42)
    ink = {}
    for side, (dx, dy) in {"left": (-1, 0), "right": (1, 0), "up": (0, -1), "down": (0, 1)}.items():
        nb = np.zeros((n, n), bool)
        nx0, ny0 = int(round(c - cw / 2 + dx * pitch_x)), int(round(c - ch / 2 + dy * pitch_y))
        nb[max(0, ny0):max(0, ny0 + int(round(ch))), max(0, nx0):max(0, nx0 + int(round(cw)))] = True
        # glyph components only: centroid in the inner 60 % x 70 % of the neighbour box (the numeral is centred;
        # the pale raft-rim highlights and the sand behind the top row are not ink), area >= 30 px
        ncomp, lab, stt, cen = cv2.connectedComponentsWithStats((cream & nb).astype(np.uint8), 8)
        keep = np.zeros((n, n), bool)
        for q in range(1, ncomp):
            qx, qy = cen[q]
            if stt[q, cv2.CC_STAT_AREA] >= 30 and nx0 + 0.2 * cw <= qx <= nx0 + 0.8 * cw and ny0 + 0.15 * ch <= qy <= ny0 + 0.85 * ch:
                keep |= lab == q
        m = cv2.dilate(keep.astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
        m &= nb
        ys, xs = np.nonzero(m)
        inset = None
        if len(xs):
            if side == "left":
                inset = (nx0 + cw - xs.max()) / cw
            elif side == "right":
                inset = (xs.min() - nx0) / cw
            elif side == "up":
                inset = (ny0 + ch - ys.max()) / ch
            else:
                inset = (ys.min() - ny0) / ch
        ink[side] = dict(mask=m, px=int(m.sum()), inset_from_shared_edge_cells=None if inset is None else round(float(inset), 3))
    meta = dict(capture=os.path.relpath(H["cap"], B.KENO).replace("\\", "/"), capture_dpr=dpr,
                cell13_box_capture_px=[int(bx), int(by), int(bw), int(bh)], cell13_width_css=round(bw / dpr, 2),
                match_err=round(float(e), 2), resample=round(float(f), 4), cell_px_2x=[round(cw, 2), round(ch, 2)],
                pitch_px_2x=[round(pitch_x, 2), round(pitch_y, 2)], box=(X0, Y0, int(round(cw)), int(round(ch))))
    return img / 255.0, box, roi, ink, meta


def impact():
    res = {}
    for host in ("desk88", "phone60"):
        hit = frames_of(f"hit_pad_{host}")
        spl = frames_of(f"splash_pad_{host}")
        n = hit[0].shape[0]
        base, box, roi, ink, meta = host_frame(host, n)
        bgA = np.concatenate([base, np.ones((n, n, 1))], -1)
        X0, Y0, cw, ch = meta["box"]
        vis_box = bgA.copy()
        cv2.rectangle(vis_box, (X0, Y0), (X0 + cw, Y0 + ch), (0.2, 1.0, 0.4, 1), 1)
        for name, fr in (("hit", hit), ("splash", spl)):
            save_seq(fr, f"{name}_{host}")
            comp = [over(bgA, f) for f in fr]
            sheet(comp, f"{RENDER}/sheet_{name}_{host}.png", cols=10, cell=170)
            gif(comp, f"{RENDER}/{name}_{host}.gif", size=360)
        r = {"host": {k: v for k, v in meta.items() if k != "box"},
             "neighbour_ink_px": {k: v["px"] for k, v in ink.items()},
             "neighbour_ink_inset_from_shared_edge_cells": {k: v["inset_from_shared_edge_cells"] for k, v in ink.items()}}
        # ---- 0 px overlap + spill (hit and splash, every 30 fps frame, FX isolation alpha) ----
        for name, fr in (("hit", hit), ("splash", spl)):
            ov = {}
            for thr in (0.02, 1 / 255):
                ov[f"alpha>{thr:.4f}"] = {s: int(max(((f[..., 3] > thr) & v["mask"]).sum() for f in fr)) for s, v in ink.items()}
            sp = {"left": 0.0, "right": 0.0, "up": 0.0, "down": 0.0}
            for f in fr:
                ys, xs = np.nonzero(f[..., 3] > 0.02)
                if not len(xs):
                    continue
                sp["left"] = max(sp["left"], (X0 - xs.min()) / cw)
                sp["right"] = max(sp["right"], (xs.max() + 1 - (X0 + cw)) / cw)
                sp["up"] = max(sp["up"], (Y0 - ys.min()) / ch)
                sp["down"] = max(sp["down"], (ys.max() + 1 - (Y0 + ch)) / ch)
            r[f"{name}_neighbour_numeral_overlap_px_max_over_frames"] = ov
            r[f"{name}_spill_into_neighbour_cells_max"] = {k: round(float(v), 3) for k, v in sp.items()}
        # ---- G-FIRE-v2 on the real cell, 24 fps frame midpoints (plateotty's metric imported unchanged) ----
        s24 = [down2(f"{RENDER}/_2x/hit24_{host}/f_{k:04d}.png") for k in range(8)]
        rows = []
        b255 = base * 255
        for k, f in enumerate(s24):
            img = over(bgA, f)[..., :3] * 255
            m = GF.measure(img, b255, box, roi)
            m.update(frame24=k, t_ms=round((k + 0.5) * 1000 / 24, 1) if k < 7 else 292.5)
            rows.append(m)
        # ---- Fire gate v2 (RULING-GUNS, FINAL): (c) -> c_flat = the FIRE LAYER alone (fire + additive core, rig scale
        # and blend = the hit24 isolation render) over flat rgb(162,131,91); cell px (ROI, denominator = cell box) at
        # |dL*| >= 25; >= 20 % on the same >= 2 consecutive frames that pass (a) (and (b)). Must-fail SET on the same flat.
        flat = np.zeros((n, n, 3)) + np.array([162, 131, 91]) / 255.0
        flatA = np.concatenate([flat, np.ones((n, n, 1))], -1)
        Lflat = GF.lab(flat * 255)[..., 0]

        def cflat(img255):
            return round(float(((np.abs(GF.lab(img255)[..., 0] - Lflat) >= 25) & roi).sum() / box.sum() * 100), 1)
        for k, f in enumerate(s24):
            rows[k]["c_flat_pct_of_cell"] = cflat(over(flatA, f)[..., :3] * 255)
        pairs = [k for k in range(6) if all(rows[g]["a_changed_pct_of_cell"] >= 45 and rows[g]["b_fire_pct_of_changed"] >= 50
                                               and rows[g]["c_flat_pct_of_cell"] >= 20 for g in (k, k + 1))]
        pairs_old_c = [k for k in range(6) if all(rows[g]["a_changed_pct_of_cell"] >= 45 and rows[g]["b_fire_pct_of_changed"] >= 50
                                                   for g in (k, k + 1))
                       and max(rows[k]["c_value_pct_of_cell"], rows[k + 1]["c_value_pct_of_cell"]) >= 12]
        ctlset = {}
        cc = (n // 2, n // 2)
        for d in (0.8, 1.0, 1.2, 1.4):
            im = flat * 255
            im = cv2.circle(im.copy(), cc, int(round(d / 2 * cw)), (0xF5, 0x82, 0x20), -1, lineType=cv2.LINE_AA)
            ctlset[f"flat_F58220_disc_{d}cell"] = cflat(im)
        im = cv2.circle((flat * 255).copy(), cc, int(round(0.5 * cw)), (0xF5, 0x82, 0x20), -1, lineType=cv2.LINE_AA)
        im = cv2.circle(im, cc, int(round(0.2 * cw)), (0xFE, 0xFE, 0xA9), -1, lineType=cv2.LINE_AA)
        ctlset["twotone_1.0cell_pale40pct_core_FEFEA9"] = cflat(im)
        ctl_all_fail = all(v < 20 for v in ctlset.values())
        verdict = dict(a_b_c_consecutive_pairs=pairs, d_all_frames=all(x["d_white_pct_of_cell"] <= 2 for x in rows[:7]),
                       e_clear_at_292ms=rows[7]["e_clear_pct_roi"] >= 97)
        verdict["PASS"] = bool(pairs) and verdict["d_all_frames"] and verdict["e_clear_at_292ms"] and ctl_all_fail
        verdict["must_fail_set_all_fail_c_flat"] = ctl_all_fail
        verdict["pairs_with_retired_c_host_ge12"] = pairs_old_c
        # must-fail control: flat #F58220 disc, 60 % of the cell diameter, same host
        ctl = b255.copy()
        cv2.circle(ctl, (n // 2, n // 2), int(round(0.3 * cw)), (0xF5, 0x82, 0x20), -1, lineType=cv2.LINE_AA)
        mc = GF.measure(ctl, b255, box, roi)
        r["G_FIRE_v2"] = {"label": "hit composite over the real settled board (boat in cell 13), ROI = cell box + 15 % ring, "
                                   "denominator = cell box area, before-contact = the host; 24 fps frame midpoints",
                          "frames": rows, "verdict": verdict,
                          "control_F58220_disc_60pct": dict(mc, c_FAILS=mc["c_value_pct_of_cell"] < 12),
                          "c_flat_must_fail_set_pct_of_cell": ctlset}
        # clear at 292 ms from the 30 fps sequence too: first frame with no FX alpha
        empty = [i for i, f in enumerate(hit) if f[..., 3].max() < 1 / 255]
        r["hit_first_empty_30fps_frame"] = {"frame": empty[0] if empty else None,
                                            "ms": round(empty[0] * 1000 / 30, 1) if empty else None}
        empty = [i for i, f in enumerate(spl) if f[..., 3].max() < 1 / 255]
        r["splash_first_empty_30fps_frame"] = {"frame": empty[0] if empty else None,
                                               "ms": round(empty[0] * 1000 / 30, 1) if empty else None}
        # strip of the 24 fps samples on the host, for the eye
        strip = np.hstack([over(bgA, f)[..., :3] for f in s24] + [ctl / 255])
        Image.fromarray(np.clip(strip * 255, 0, 255).astype(np.uint8)).save(f"{RENDER}/strip_gfire24_{host}.png")
        inkvis = base.copy()
        for v in ink.values():
            inkvis[v["mask"]] = [1, 0, 1]
        cv2.rectangle(inkvis, (X0, Y0), (X0 + cw, Y0 + ch), (0, 1, 0), 1)
        Image.fromarray(np.clip(inkvis * 255, 0, 255).astype(np.uint8)).save(f"{RENDER}/_look_ink_mask_{host}.png")
        res[host] = r
        print(host, json.dumps(r["G_FIRE_v2"]["verdict"]), json.dumps(r["hit_neighbour_numeral_overlap_px_max_over_frames"]),
              json.dumps(r["hit_spill_into_neighbour_cells_max"]), json.dumps(r["host"]))
    return res


def main():
    stage = sys.argv[1] if len(sys.argv) > 1 else "all"
    out = {"_labels": {
        "units": "desktop cannon frames: 1 px = 1 backdrop px (desktop-d14.png); phone cannon: 1 px = 1 Pixel-7 device px "
                 "(0.788 px per bastion px); impact: 2x CSS (cell 176 / 120 px)",
        "muzzle_gap": "per frame, min Euclidean distance from any muzzle-isolation px (alpha>0.5) to the nearest "
                      "barrel-isolation px (alpha>0.5); 0 = touching/overlapping; frames with no muzzle skipped",
        "rest_vs_d14": "|dL| (BT.709 luma 0-255) between the rig's rest composite and d14 on every px the rig draws "
                       "(alpha>0.02), barrel excluded (d14 paints no barrel); best integer shift searched +-3 px",
        "G_FIRE_v2": "RULING-GUNS 3 criteria (a)-(e), plateotty's measure() imported unchanged, on real board captures"}}
    if stage in ("all", "cannons"):
        out["cannons"] = cannons()
    if stage in ("all", "impact"):
        out["impact"] = impact()
    prev = {}
    if os.path.exists(ROOT + "/numbers_v2_pixel.json"):
        prev = json.load(open(ROOT + "/numbers_v2_pixel.json"))
    prev.update(out)
    json.dump(prev, open(ROOT + "/numbers_v2_pixel.json", "w"), indent=1, default=lambda o: o.tolist() if hasattr(o, "tolist") else str(o))


if __name__ == "__main__":
    main()
