"""Post-render + pixel self-check for the SWOOB KENO r3 rigs (rigotty's instrument, not a verification).

1. 2x renders -> 1x by a 2x2 box average in PREMULTIPLIED space (kills AA seams), written as
   render/<anim>_<corner>/f_%04d.png (transparent, 1 px = 1 base-plate px for cannons; 160 px = 1 cell for impact).
2. In-situ composite over the matching base plate (cannons) / water + pick boat (impact) -> sheet + gif.
3. Pixel gates, every number labelled with its layer / window / denominator -> numbers_pixel.json.
"""
import hashlib
import json
import os
import sys

import numpy as np
from PIL import Image, ImageDraw

sys.dont_write_bytecode = True
ROOT = os.path.dirname(os.path.abspath(__file__)).replace("\\", "/")
R3 = os.path.dirname(ROOT)
RENDER = ROOT + "/render"
sys.path.insert(0, ROOT)
import build_rig as B  # noqa: E402

GEO = json.load(open(ROOT + "/geometry.json"))
BASES = {"desktop": R3 + "/gun/base_desktop.png", "phone": R3 + "/gun/base_phone.png"}
WATER = (22, 52, 62)


def down2(path):
    a = np.asarray(Image.open(path).convert("RGBA")).astype(np.float64) / 255.0
    rgb, al = a[..., :3] * a[..., 3:4], a[..., 3:4]
    h, w = al.shape[0] // 2 * 2, al.shape[1] // 2 * 2
    pm = np.concatenate([rgb, al], -1)[:h, :w]
    pm = pm.reshape(h // 2, 2, w // 2, 2, 4).mean((1, 3))
    al = pm[..., 3:4]
    rgb = np.where(al > 1e-6, pm[..., :3] / np.maximum(al, 1e-6), 0)
    return np.concatenate([rgb, al], -1)          # straight, float 0..1


def over(bg, fg):
    a = fg[..., 3:4]
    out = bg.copy()
    out[..., :3] = fg[..., :3] * a + bg[..., :3] * (1 - a)
    return out


def to_img(x):
    return Image.fromarray(np.clip(x * 255 + 0.5, 0, 255).astype(np.uint8), "RGBA" if x.shape[-1] == 4 else "RGB")


def base_crop(c, half):
    g = GEO[c]
    base = np.asarray(Image.open(BASES[g["base"]]).convert("RGB")).astype(np.float64) / 255.0
    P = g["pivot_plate"]
    out = np.zeros((2 * half, 2 * half, 4))
    out[..., 3] = 1.0
    x0, y0 = P[0] - half, P[1] - half
    sx0, sy0 = max(0, x0), max(0, y0)
    sx1, sy1 = min(base.shape[1], x0 + 2 * half), min(base.shape[0], y0 + 2 * half)
    out[sy0 - y0:sy1 - y0, sx0 - x0:sx1 - x0, :3] = base[sy0:sy1, sx0:sx1]
    # the OTHER guns of the same base at rest, so the preview never shows a neighbour's inpaint hole
    for o, go in GEO.items():
        if o == c or go["base"] != g["base"]:
            continue
        gun = np.asarray(Image.open(R3 + f"/gun/gun_{o}.png").convert("RGBA")).astype(np.float64) / 255.0
        gx, gy = go["plate_origin"][0] - x0, go["plate_origin"][1] - y0
        h, w = gun.shape[:2]
        ax0, ay0, ax1, ay1 = max(0, gx), max(0, gy), min(2 * half, gx + w), min(2 * half, gy + h)
        if ax1 > ax0 and ay1 > ay0:
            out[ay0:ay1, ax0:ax1] = over(out[ay0:ay1, ax0:ax1], gun[ay0 - gy:ay1 - gy, ax0 - gx:ax1 - gx])
    return out


def reference(c, half):
    """base + the cut gun at its cut origin = what the rest pose must reproduce"""
    g = GEO[c]
    ref = base_crop(c, half)
    gun = np.asarray(Image.open(R3 + f"/gun/gun_{c}.png").convert("RGBA")).astype(np.float64) / 255.0
    ox = g["plate_origin"][0] - (g["pivot_plate"][0] - half)
    oy = g["plate_origin"][1] - (g["pivot_plate"][1] - half)
    h, w = gun.shape[:2]
    ref[oy:oy + h, ox:ox + w] = over(ref[oy:oy + h, ox:ox + w], gun)
    return ref, (ox, oy, w, h)


def impact_bg():
    n = 480
    bg = np.zeros((n, n, 4))
    bg[..., :3] = np.array(WATER) / 255.0
    bg[..., 3] = 1
    boat = Image.open(R3 + "/boats/pick_boat.png").convert("RGBA")
    bw = 107
    boat = boat.resize((bw, round(boat.height * bw / boat.width)), Image.LANCZOS)
    b = np.asarray(boat).astype(np.float64) / 255.0
    y0, x0 = (n - b.shape[0]) // 2, (n - b.shape[1]) // 2
    bg[y0:y0 + b.shape[0], x0:x0 + b.shape[1]] = over(bg[y0:y0 + b.shape[0], x0:x0 + b.shape[1]], b)
    # faint cell outline, 160 px = one cell
    im = to_img(bg)
    ImageDraw.Draw(im).rectangle([160, 160, 320, 320], outline=(90, 120, 130, 255))
    return np.asarray(im).astype(np.float64) / 255.0


def sheet(frames, path, cols=12, cell=160, label_every=1, fps=30):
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
        d.rectangle([x, y, x + 58, y + 12], fill=(0, 0, 0))
        d.text((x + 2, y), f"f{i} {i * 1000 / fps:.0f}ms", fill=(255, 255, 255))
    out.save(path)


def gif(frames, path, size=400, fps=30):
    h, w = frames[0].shape[:2]
    sc = min(1.0, size / max(h, w))
    ims = [to_img(f[..., :3]).resize((max(1, round(w * sc)), max(1, round(h * sc))), Image.LANCZOS)
           .convert("P", palette=Image.ADAPTIVE, colors=255) for f in frames]
    ims[0].save(path, save_all=True, append_images=ims[1:], duration=round(1000 / fps), loop=0, disposal=1)


def md5(a):
    return hashlib.md5(np.round(a * 255).astype(np.uint8).tobytes()).hexdigest()


def process(anim, corner=None):
    tag = f"{anim}_{corner}" if corner else anim
    src = f"{RENDER}/_2x/{tag}"
    files = sorted(os.listdir(src))
    frames = [down2(f"{src}/{f}") for f in files]
    out_name = tag.replace("_pad", "")
    od = f"{RENDER}/{out_name}"
    os.makedirs(od, exist_ok=True)
    for i, f in enumerate(frames):
        to_img(f).save(f"{od}/f_{i:04d}.png")
    if corner:
        half = frames[0].shape[0] // 2
        bg = base_crop(corner, half)
    else:
        bg = impact_bg()
    comp = [over(bg, f) for f in frames]
    sheet(comp, f"{RENDER}/sheet_{out_name}.png")
    gif(comp, f"{RENDER}/{out_name}.gif")
    return frames, comp


def main():
    nums = {"_labels": {
        "registration_rest": "cannon: in-situ composite of the rig at clip time 0 (rest pose) vs base + cut gun at its cut origin; "
                             "mean |dL| and p99 |dL| (0-255 luma) over the gun plate's own bbox; 1 px = 1 base-plate px",
        "recoil_px": "cannon fire_pad: alpha-weighted centroid shift of the GUN-ONLY pixels (muzzle frames excluded) "
                     "projected on the measured barrel axis, base-plate px; negative = toward the breech",
        "terminal_static": "frames from the clip end to f59 all byte-identical (md5 of the 1x frame)",
        "impact_alpha": "impact isolation (transparent render): sum of alpha over the whole window per frame, in "
                        "'full-opacity pixel' units at 1x (160 px = 1 cell)"}}
    for c in B.CORNERS:
        want = B.FULL_SET + (B.LEFT_EXTRA if c == "left" else [])
        res = {}
        for a in want:
            frames, comp = process(a, c)
            end_f = {"fire_pad": 10, "round_normal": 26, "round_turbo": 28, "fire_turbo_pad": 5,
                     "fire_reduced_pad": 10, "idle_pad": 0, "puff_pad": 14}[a]
            hs = {md5(f) for f in frames[end_f:]}
            res[a] = {"terminal_static_from_frame": end_f, "unique_frames_after_end": len(hs)}
            if a == "fire_pad":
                half = frames[0].shape[0] // 2
                ref, (ox, oy, w, h) = reference(c, half)
                L = lambda x: 0.299 * x[..., 0] + 0.587 * x[..., 1] + 0.114 * x[..., 2]
                d = np.abs(L(comp[0][oy:oy + h, ox:ox + w]) - L(ref[oy:oy + h, ox:ox + w])) * 255
                res[a]["registration_rest_mean_dL"] = round(float(d.mean()), 3)
                res[a]["registration_rest_p99_dL"] = round(float(np.percentile(d, 99)), 3)
                ux, uy = GEO[c]["axis_img"]
                yy, xx = np.mgrid[0:frames[0].shape[0], 0:frames[0].shape[1]]

                def cen(f):
                    al = f[..., 3]
                    return (al * xx).sum() / al.sum(), (al * yy).sum() / al.sum()
                c0 = cen(frames[0])
                shifts = {}
                for i in (1, 5, 6, 7, 8, 9):      # f2-f4 carry the muzzle flash; not gun-only
                    ci = cen(frames[i])
                    shifts[f"f{i}"] = round((ci[0] - c0[0]) * ux + (ci[1] - c0[1]) * uy, 2)
                res[a]["recoil_px_along_axis"] = shifts
                res[a]["L_plate_px"] = GEO[c]["L"]
        nums[c] = res
        print(c, json.dumps(res))
    for a in ("hit_pad", "splash_pad"):
        frames, comp = process(a)
        asum = [round(float(f[..., 3].sum()), 1) for f in frames]
        first_zero = next((i for i, v in enumerate(asum) if v < 0.5 and i > 0), None)
        nums[a] = {"alpha_sum_f0_f12": asum[:13], "first_empty_frame": first_zero,
                   "first_empty_ms": None if first_zero is None else round(first_zero * 1000 / 30, 1),
                   "unique_frames_after_first_empty": len({md5(f) for f in frames[first_zero:]}) if first_zero else None}
        print(a, json.dumps(nums[a]))
    json.dump(nums, open(ROOT + "/numbers_pixel.json", "w"), indent=1)


if __name__ == "__main__":
    main()
