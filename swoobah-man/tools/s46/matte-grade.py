#!/usr/bin/env python3
"""Roll S46 cyan body-material highlights into a matte soft sheen.

Only body material attachments are graded: body.png, bottom-wave.png, and
highlight.png. Face features are copied byte-for-byte. Alpha bytes are never
changed. The optional lava pass is auto-skipped when the lower rim is already
warm.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import shutil
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt, gaussian_filter, label

M_RGB_XYZ = np.array([
    [0.4124564, 0.3575761, 0.1804375],
    [0.2126729, 0.7151522, 0.0721750],
    [0.0193339, 0.1191920, 0.9503041],
], dtype=np.float64)
M_XYZ_RGB = np.linalg.inv(M_RGB_XYZ)
WHITE = np.array([0.95047, 1.0, 1.08883], dtype=np.float64)
DELTA = 6.0 / 29.0
MATERIAL_LAYERS = ("body.png", "bottom-wave.png", "highlight.png")


def srgb_to_lab(rgb_u8: np.ndarray) -> np.ndarray:
    rgb = rgb_u8.astype(np.float64) / 255.0
    linear = np.where(rgb <= 0.04045, rgb / 12.92, ((rgb + 0.055) / 1.055) ** 2.4)
    xyz = linear @ M_RGB_XYZ.T / WHITE
    f = np.where(xyz > DELTA**3, np.cbrt(xyz), xyz / (3.0 * DELTA**2) + 4.0 / 29.0)
    return np.stack((116.0 * f[..., 1] - 16.0,
                     500.0 * (f[..., 0] - f[..., 1]),
                     200.0 * (f[..., 1] - f[..., 2])), axis=-1)


def lab_to_linear_rgb(lab: np.ndarray) -> np.ndarray:
    fy = (lab[..., 0] + 16.0) / 116.0
    fxyz = np.stack((fy + lab[..., 1] / 500.0,
                     fy,
                     fy - lab[..., 2] / 200.0), axis=-1)
    xyz = np.where(fxyz > DELTA, fxyz**3, 3.0 * DELTA**2 * (fxyz - 4.0 / 29.0)) * WHITE
    return xyz @ M_XYZ_RGB.T


def linear_to_srgb_u8(linear: np.ndarray) -> np.ndarray:
    clipped = np.clip(linear, 0.0, 1.0)
    srgb = np.where(clipped <= 0.0031308,
                    12.92 * clipped,
                    1.055 * np.power(clipped, 1.0 / 2.4) - 0.055)
    return np.clip(np.rint(srgb * 255.0), 0, 255).astype(np.uint8)


def gamut_map_same_hue(lab: np.ndarray, active: np.ndarray) -> np.ndarray:
    """Preserve target L* and hue; reduce chroma continuously only if required."""
    result = lab.copy()
    linear = lab_to_linear_rgb(result)
    bad = active & np.any((linear < 0.0) | (linear > 1.0), axis=-1)
    if not np.any(bad):
        return linear_to_srgb_u8(linear)
    lo = np.zeros_like(result[..., 0])
    hi = np.ones_like(result[..., 0])
    original_ab = result[..., 1:3].copy()
    for _ in range(18):
        mid = (lo + hi) * 0.5
        trial = result.copy()
        trial[..., 1:3] = original_ab * mid[..., None]
        trial_linear = lab_to_linear_rgb(trial)
        valid = np.all((trial_linear >= 0.0) & (trial_linear <= 1.0), axis=-1)
        lo = np.where(bad & valid, mid, lo)
        hi = np.where(bad & ~valid, mid, hi)
    result[..., 1:3] = np.where(bad[..., None], original_ab * lo[..., None], original_ab)
    return linear_to_srgb_u8(lab_to_linear_rgb(result))


def alpha_md5(rgba: np.ndarray) -> str:
    return hashlib.md5(rgba[..., 3].tobytes()).hexdigest()


def stats(lab: np.ndarray, mask: np.ndarray) -> dict[str, float]:
    values = lab[..., 0][mask]
    return {
        "Lstar_max": float(values.max()),
        "Lstar_p99_9": float(np.percentile(values, 99.9)),
        "Lstar_median": float(np.median(values)),
    }


def global_ssim(x: np.ndarray, y: np.ndarray) -> float:
    if not len(x):
        return 1.0
    x = x.astype(np.float64)
    y = y.astype(np.float64)
    ux, uy = x.mean(), y.mean()
    vx, vy = x.var(), y.var()
    cov = np.mean((x - ux) * (y - uy))
    c1, c2 = (0.01 * 100.0)**2, (0.03 * 100.0)**2
    return float(((2 * ux * uy + c1) * (2 * cov + c2)) /
                 ((ux * ux + uy * uy + c1) * (vx + vy + c2)))


def measure_existing_lava_rim(input_dir: Path) -> dict[str, float | bool]:
    b_offsets, l_offsets = [], []
    for name in ("body.png", "bottom-wave.png"):
        rgba = np.asarray(Image.open(input_dir / name).convert("RGBA"))
        mask = rgba[..., 3] >= 128
        lab = srgb_to_lab(rgba[..., :3])
        yy, xx = np.indices(mask.shape)
        distance = distance_transform_edt(mask)
        lower_edge = mask & (distance <= 35) & (lab[..., 0] > 70) & (
            (yy > mask.shape[0] * 0.45) |
            (xx < mask.shape[1] * 0.18) |
            (xx > mask.shape[1] * 0.82)
        )
        interior = mask & (distance > 60) & (lab[..., 0] >= 40) & (lab[..., 0] <= 70)
        if np.any(lower_edge) and np.any(interior):
            b_offsets.append(float(np.median(lab[..., 2][lower_edge]) - np.median(lab[..., 2][interior])))
            l_offsets.append(float(np.median(lab[..., 0][lower_edge]) - np.median(lab[..., 0][interior])))
    b_offset = float(np.mean(b_offsets))
    l_offset = float(np.mean(l_offsets))
    return {
        "existing_warm_rim": bool(b_offset >= 2.0 and l_offset >= 1.0),
        "lower_rim_minus_interior_bstar": b_offset,
        "lower_rim_minus_interior_Lstar": l_offset,
    }


def add_warm_lava_side(lab: np.ndarray, mask: np.ndarray, b_add: float, l_add: float) -> np.ndarray:
    yy, xx = np.indices(mask.shape)
    distance = distance_transform_edt(mask)
    lower = np.clip((yy / max(1, mask.shape[0] - 1) - 0.45) / 0.55, 0.0, 1.0)
    sides = np.maximum(np.clip((0.20 - xx / max(1, mask.shape[1] - 1)) / 0.20, 0.0, 1.0),
                       np.clip((xx / max(1, mask.shape[1] - 1) - 0.80) / 0.20, 0.0, 1.0))
    edge = np.clip((45.0 - distance) / 45.0, 0.0, 1.0)
    weight = np.maximum(lower, sides) * edge * mask
    out = lab.copy()
    out[..., 0] += l_add * weight
    out[..., 2] += b_add * weight
    return out


def matte_body_target(
    before_lab: np.ndarray,
    content: np.ndarray,
    opaque: np.ndarray,
    knee: float,
    cap: float,
    blur_sigma: float,
    global_body_ab: np.ndarray,
) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Compress highlights, then replace neutral specular spots with a broad cyan sheen."""
    luminance = before_lab[..., 0]
    chroma = np.linalg.norm(before_lab[..., 1:3], axis=-1)
    high = content & (luminance > knee)
    target = before_lab.copy()
    target[..., 0] = np.where(
        high,
        knee + (cap - knee) * np.tanh((luminance - knee) / (cap - knee)),
        luminance,
    )

    distance = distance_transform_edt(content)
    yy, xx = np.indices(content.shape)
    neutral_core = content & (distance > 30.0) & (yy < content.shape[0] * 0.82) & (luminance > 88.0) & (chroma < 18.0)
    components, count = label(neutral_core)
    neutral_core = np.isin(components, [index for index in range(1, count + 1) if np.count_nonzero(components == index) >= 20])
    if not np.any(neutral_core):
        return target, high, high

    blurred = gaussian_filter(neutral_core.astype(np.float64), blur_sigma, mode="constant")
    blurred /= max(float(blurred.max()), 1e-12)
    blur_margin = content & (blurred > 0.16)
    blend = np.sqrt(np.clip((blurred - 0.16) / 0.84, 0.0, 1.0))

    base_weight = (content & (luminance >= 25.0) & (luminance <= knee) & (chroma > 10.0)).astype(np.float64)
    denominator = gaussian_filter(base_weight, blur_sigma, mode="nearest")
    local = np.stack([
        gaussian_filter(before_lab[..., channel] * base_weight, blur_sigma, mode="nearest") / np.maximum(denominator, 1e-8)
        for channel in range(3)
    ], axis=-1)
    body_mid = opaque & (luminance >= 35.0) & (luminance <= 70.0)
    fallback_l = float(np.median(luminance[body_mid]))
    local[denominator < 0.01, 0] = fallback_l
    local[denominator < 0.01, 1:3] = global_body_ab

    central_crown = (yy < content.shape[0] * 0.25) & (xx > content.shape[1] * 0.20) & (xx < content.shape[1] * 0.80)
    neutral_recolor = high & (chroma < 18.0) & ((distance > 30.0) | central_crown)
    target[..., 1:3] = np.where(neutral_recolor[..., None], local[..., 1:3] * 0.70, target[..., 1:3])

    broad_l = np.minimum(cap - 1.5, local[..., 0] + 10.0 * blurred)
    target[..., 0] = np.where(blur_margin, (1.0 - blend) * target[..., 0] + blend * broad_l, target[..., 0])
    body_chroma_fraction = 0.65 + 0.10 * (1.0 - blurred)
    broad_ab = local[..., 1:3] * body_chroma_fraction[..., None]
    target[..., 1:3] = np.where(
        blur_margin[..., None],
        (1.0 - blend[..., None]) * target[..., 1:3] + blend[..., None] * broad_ab,
        target[..., 1:3],
    )
    active = high | blur_margin
    return target, active, active


def recolor_detached_sheen(target: np.ndarray, content: np.ndarray, global_body_ab: np.ndarray) -> np.ndarray:
    """Use the measured body cyan for the detached crown sheen."""
    out = target.copy()
    out[..., 1:3] = np.where(content[..., None], global_body_ab * 0.70, out[..., 1:3])
    return out


def hottest_interior_crop(before: np.ndarray, v1: np.ndarray, after: np.ndarray, out_path: Path) -> None:
    mask = before[..., 3] >= 128
    lab = srgb_to_lab(before[..., :3])
    distance = distance_transform_edt(mask)
    candidates = mask & (distance > 30) & (lab[..., 0] > 90)
    labels, count = label(candidates)
    if count:
        hottest = np.unravel_index(np.argmax(np.where(candidates, lab[..., 0], -1.0)), mask.shape)
        component = labels == labels[hottest]
        ys, xs = np.nonzero(component)
    else:
        y, x = np.unravel_index(np.argmax(np.where(mask, lab[..., 0], -1.0)), mask.shape)
        ys, xs = np.array([y]), np.array([x])
    x0, x1 = max(0, int(xs.min()) - 70), min(mask.shape[1], int(xs.max()) + 71)
    y0, y1 = max(0, int(ys.min()) - 70), min(mask.shape[0], int(ys.max()) + 71)

    def checker_composite(array: np.ndarray) -> Image.Image:
        crop = array[y0:y1, x0:x1]
        h, w = crop.shape[:2]
        yy, xx = np.indices((h, w))
        checker = np.where(((xx // 8 + yy // 8) % 2)[..., None], 72, 112).astype(np.uint8)
        alpha = crop[..., 3:4].astype(np.float64) / 255.0
        rgb = np.rint(crop[..., :3] * alpha + checker * (1.0 - alpha)).astype(np.uint8)
        return Image.fromarray(rgb, "RGB").resize((w * 4, h * 4), Image.Resampling.NEAREST)

    columns = [checker_composite(array) for array in (before, v1, after)]
    header = 24
    strip = Image.new("RGB", (sum(column.width for column in columns), columns[0].height + header), (28, 25, 31))
    draw = ImageDraw.Draw(strip)
    x = 0
    for text, column in zip(("BEFORE 4x", "V1 4x", "V2 4x"), columns):
        strip.paste(column, (x, header))
        draw.text((x + 6, 6), text, fill=(245, 245, 240))
        x += column.width
    strip.save(out_path)

def main() -> int:
    project = Path(__file__).resolve().parents[2]
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", type=Path, default=project / "output/spine-s46/cyan/images")
    parser.add_argument("--output", type=Path, default=project / "output/spine-s46/cyan/images-matte-v2")
    parser.add_argument("--v1", type=Path, default=project / "output/spine-s46/cyan/images-matte")
    parser.add_argument("--knee", type=float, default=74.0)
    parser.add_argument("--cap", type=float, default=80.5)
    parser.add_argument("--blur-fraction", type=float, default=0.06)
    parser.add_argument("--warm-lava", choices=("auto", "on", "off"), default="auto")
    parser.add_argument("--warm-b", type=float, default=3.0)
    parser.add_argument("--warm-l", type=float, default=1.5)
    args = parser.parse_args()
    input_dir, output_dir = args.input.resolve(), args.output.resolve()
    if not args.knee < args.cap < 82.0:
        raise ValueError("require knee < cap < 82")
    output_dir.mkdir(parents=True, exist_ok=True)
    for source in input_dir.iterdir():
        if source.is_file():
            shutil.copy2(source, output_dir / source.name)

    warm_measure = measure_existing_lava_rim(input_dir)
    apply_warm = args.warm_lava == "on" or (
        args.warm_lava == "auto" and not warm_measure["existing_warm_rim"]
    )
    body_rgba = np.asarray(Image.open(input_dir / "body.png").convert("RGBA"))
    body_lab = srgb_to_lab(body_rgba[..., :3])
    body_mid = (body_rgba[..., 3] >= 128) & (body_lab[..., 0] >= 35.0) & (body_lab[..., 0] <= 70.0)
    global_body_ab = np.median(body_lab[..., 1:3][body_mid], axis=0)
    blur_sigma = args.blur_fraction * body_rgba.shape[1]
    records = {}
    all_opaque = all_changed = all_outside = 0
    body_before = body_after = body_v1 = None
    for name in MATERIAL_LAYERS:
        source = input_dir / name
        before = np.asarray(Image.open(source).convert("RGBA")).copy()
        alpha = before[..., 3].copy()
        opaque = alpha >= 128
        content = alpha > 0
        before_lab = srgb_to_lab(before[..., :3])
        if name == "body.png":
            target, active, allowed_region = matte_body_target(before_lab, content, opaque, args.knee, args.cap, blur_sigma, global_body_ab)
        else:
            target = before_lab.copy()
            high = content & (before_lab[..., 0] > args.knee)
            target[..., 0] = np.where(high, args.knee + (args.cap - args.knee) * np.tanh((before_lab[..., 0] - args.knee) / (args.cap - args.knee)), before_lab[..., 0])
            active = high
            allowed_region = high
            if name == "highlight.png":
                target = recolor_detached_sheen(target, content, global_body_ab)
                active = content
                allowed_region = content
        if apply_warm and name in ("body.png", "bottom-wave.png"):
            target = add_warm_lava_side(target, content, args.warm_b, args.warm_l)
            active |= content & (np.abs(target[..., 0] - before_lab[..., 0]) > 0.0)
            allowed_region |= active
        result_rgb = gamut_map_same_hue(target, active)
        after = before.copy()
        after[..., :3][active] = result_rgb[active]
        after[..., 3] = alpha
        Image.fromarray(after, "RGBA").save(output_dir / name)
        after_lab = srgb_to_lab(after[..., :3])
        delta_l = np.abs(after_lab[..., 0] - before_lab[..., 0])
        changed = opaque & (delta_l > 2.0)
        allowed_region = opaque & allowed_region
        outside = changed & ~allowed_region
        midtones = opaque & (before_lab[..., 0] >= 25.0) & (before_lab[..., 0] <= args.knee) & ~allowed_region
        ab_shift = np.linalg.norm(after_lab[..., 1:3] - before_lab[..., 1:3], axis=-1)
        outside_region = opaque & ~allowed_region
        records[name] = {
            "before": stats(before_lab, opaque),
            "after": stats(after_lab, opaque),
            "alpha_md5_before": alpha_md5(before),
            "alpha_md5_after": alpha_md5(after),
            "alpha_identical": bool(np.array_equal(before[..., 3], after[..., 3])),
            "midtone_outside_highlight_mean_ab_shift": float(ab_shift[midtones].mean()) if np.any(midtones) else 0.0,
            "midtone_outside_highlight_max_ab_shift": float(ab_shift[midtones].max()) if np.any(midtones) else 0.0,
            "changed_dL_gt_2_area_percent": float(changed.sum() / opaque.sum() * 100.0),
            "changed_pixels_outside_highlight_plus_blur_margin": int(outside.sum()),
            "ssim_Lstar_global": global_ssim(before_lab[..., 0][opaque], after_lab[..., 0][opaque]),
            "ssim_Lstar_outside_highlight": global_ssim(before_lab[..., 0][outside_region], after_lab[..., 0][outside_region]),
        }
        all_opaque += int(opaque.sum())
        all_changed += int(changed.sum())
        all_outside += int(outside.sum())
        if name == "body.png":
            body_before, body_after = before, after
            body_v1 = np.asarray(Image.open(args.v1.resolve() / "body.png").convert("RGBA"))

    unchanged = {}
    for source in sorted(input_dir.glob("*.png")):
        if source.name in MATERIAL_LAYERS:
            continue
        destination = output_dir / source.name
        unchanged[source.name] = hashlib.md5(source.read_bytes()).hexdigest() == hashlib.md5(destination.read_bytes()).hexdigest()
    if body_before is not None and body_v1 is not None and body_after is not None:
        hottest_interior_crop(body_before, body_v1, body_after, output_dir / "highlight-before-v1-v2-4x.png")
    report = {
        "input": str(input_dir),
        "output": str(output_dir),
        "method": "CIELAB L* tanh soft knee; neutral specular cores recoloured to 65-75% of local body cyan chroma and spread with a Gaussian matte sheen; alpha untouched",
        "knee_Lstar": args.knee,
        "cap_Lstar": args.cap,
        "blur_sigma_px": blur_sigma,
        "blur_fraction_of_body_width": args.blur_fraction,
        "measured_body_mid_ab": global_body_ab.tolist(),
        "neutral_sheen_body_chroma_fraction": [0.65, 0.75],
        "graded_layers": list(MATERIAL_LAYERS),
        "face_layers": "copied byte-for-byte; eyes, pupils, eyelids and mouth are not graded",
        "warm_lava_pass": {
            **warm_measure,
            "mode": args.warm_lava,
            "applied": apply_warm,
            "requested_bstar_add": args.warm_b if apply_warm else 0.0,
            "requested_Lstar_add": args.warm_l if apply_warm else 0.0,
        },
        "layers": records,
        "structural_check": {
            "changed_dL_gt_2_area_percent_all_material": 100.0 * all_changed / all_opaque,
            "changed_pixels_outside_highlight_plus_blur_margin": all_outside,
            "allowed_region_definition": f"original alpha>=128 and (original L*>{args.knee} or neutral-specular Gaussian margin > 0.16), sigma={blur_sigma:.2f}px",
            "pass_structure_area_le_15_percent": bool(100.0 * all_changed / all_opaque <= 15.0),
        },
        "unchanged_pngs_byte_identical": unchanged,
    }
    with (output_dir / "matte-grade-report.json").open("w", encoding="utf-8", newline="\n") as handle:
        json.dump(report, handle, indent=2)
        handle.write("\n")
    print(json.dumps(report, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
