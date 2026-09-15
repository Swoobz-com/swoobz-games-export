#!/usr/bin/env python3
"""Measure an S46 cast idle from rendered PNG pixels.

Dependencies: numpy and Pillow only. The rendered sequence is evidence; manifest
values are used only for declared timing, geometry, and labels.
"""
from __future__ import annotations

import argparse
import json
import math
import sys
from pathlib import Path
from typing import Any, Iterable

import numpy as np
from PIL import Image, ImageDraw

ALPHA_THRESHOLD = 0.5
PERIOD_TARGET_S = (1.55, 1.85)
PERIOD_AGREEMENT_S = 0.15
HIP_TARGET_PERCENT = (2.2, 3.2)
HEAD_TARGET_PERCENT = (1.1, 1.9)
LAG_TARGET_MS = (100.0, 150.0)
MIN_CHAIN_SEGMENTS = 6
MAX_STEP_PERCENT = 0.5
MAX_MATTE_LSTAR = 85.0
DEFAULT_HIP_BAND_PERCENT = (38.0, 58.0)
HEM_HEIGHT_PERCENT = 35.0


def _finite(value: float | None, digits: int = 6) -> float | None:
    if value is None or not math.isfinite(value):
        return None
    return round(float(value), digits)


def _load_json(path: Path) -> dict[str, Any]:
    with path.open("r", encoding="utf-8") as handle:
        value = json.load(handle)
    if not isinstance(value, dict):
        raise ValueError(f"JSON root must be an object: {path}")
    return value


def _record_from_manifest(manifest: dict[str, Any], key: str | None, input_path: Path) -> tuple[dict[str, Any], str | None]:
    sheets = manifest.get("sheets")
    if isinstance(sheets, dict):
        selected = key or input_path.stem
        record = sheets.get(selected)
        if not isinstance(record, dict):
            choices = ", ".join(sorted(str(name) for name in sheets))
            raise ValueError(f"sheet record {selected!r} not found; choices: {choices}")
        merged = {name: value for name, value in manifest.items() if name != "sheets"}
        merged.update(record)
        return merged, selected
    selected = key or input_path.stem
    record = manifest.get(selected)
    if isinstance(record, dict):
        return record, selected
    if key is not None:
        choices = ", ".join(sorted(str(name) for name, value in manifest.items() if isinstance(value, dict)))
        raise ValueError(f"sheet record {selected!r} not found; choices: {choices}")
    return manifest, key


def _cell_dimensions(record: dict[str, Any]) -> tuple[int | None, int | None]:
    cell = record.get("cell_px") or record.get("source_cell_px")
    if isinstance(cell, (list, tuple)) and len(cell) == 2:
        return int(cell[0]), int(cell[1])
    return None, None


def _pngs(directory: Path) -> list[Path]:
    files = sorted(path for path in directory.iterdir() if path.is_file() and path.suffix.lower() == ".png")
    if not files:
        raise ValueError(f"no PNG frames found in {directory}")
    return files


def _load_frames(path: Path, record: dict[str, Any], expected_frames: int | None = None) -> list[np.ndarray]:
    if path.is_dir():
        frames = [np.asarray(Image.open(frame).convert("RGBA"), dtype=np.uint8) for frame in _pngs(path)]
    else:
        strip = np.asarray(Image.open(path).convert("RGBA"), dtype=np.uint8)
        cell_w, cell_h = _cell_dimensions(record)
        count = expected_frames or int(record.get("cells") or record.get("frames") or 0)
        if cell_h is not None and strip.shape[0] != cell_h:
            raise ValueError(f"strip height {strip.shape[0]} != declared cell height {cell_h}")
        if cell_w is None:
            if count <= 0 or strip.shape[1] % count:
                raise ValueError("strip input needs cell_px or a frame count that divides its width")
            cell_w = strip.shape[1] // count
        if strip.shape[1] % cell_w:
            raise ValueError(f"strip width {strip.shape[1]} is not divisible by cell width {cell_w}")
        actual = strip.shape[1] // cell_w
        if count and actual != count:
            raise ValueError(f"strip has {actual} cells, manifest declares {count}")
        frames = [strip[:, index * cell_w:(index + 1) * cell_w].copy() for index in range(actual)]
    shape = frames[0].shape
    if any(frame.shape != shape for frame in frames):
        raise ValueError("all frames must have identical RGBA dimensions")
    return frames


def _opaque(frame: np.ndarray) -> np.ndarray:
    return frame[..., 3].astype(np.float64) / 255.0 > ALPHA_THRESHOLD


def _bbox(mask: np.ndarray) -> tuple[int, int, int, int] | None:
    ys, xs = np.nonzero(mask)
    if not len(xs):
        return None
    return int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())


def _stable_height(masks: list[np.ndarray]) -> tuple[int, list[int]]:
    heights = []
    for mask in masks:
        box = _bbox(mask)
        if box is None:
            raise ValueError("every frame must contain an alpha>0.5 silhouette")
        heights.append(box[3] - box[1] + 1)
    values = np.asarray(heights, dtype=np.float64)
    q1, q3 = np.percentile(values, [25.0, 75.0])
    spread = q3 - q1
    upper = q3 + max(1.0, 1.5 * spread)
    stable = values[values <= upper]
    return int(np.max(stable)), heights


def _weighted_centroid(mask: np.ndarray, weights: np.ndarray | None = None) -> np.ndarray:
    ys, xs = np.nonzero(mask)
    if not len(xs):
        return np.array([np.nan, np.nan], dtype=np.float64)
    if weights is None:
        return np.array([xs.mean(), ys.mean()], dtype=np.float64)
    sample = weights[ys, xs].astype(np.float64)
    total = float(sample.sum())
    if total <= 0:
        return np.array([xs.mean(), ys.mean()], dtype=np.float64)
    return np.array([np.dot(xs, sample) / total, np.dot(ys, sample) / total], dtype=np.float64)


def _fractional_row_weights(rows: int, start: float, stop: float) -> np.ndarray:
    """Coverage of each pixel row by the continuous interval [start, stop)."""
    row_start = np.arange(rows, dtype=np.float64)
    return np.clip(np.minimum(row_start + 1.0, stop) - np.maximum(row_start, start), 0.0, 1.0)


def _ground_band_centroid(
    frame: np.ndarray,
    ground_row: float,
    height: float,
    low_percent: float,
    high_percent: float,
) -> np.ndarray:
    """Alpha-weighted float centroid in a band measured upward from ground."""
    alpha = frame[..., 3].astype(np.float64) / 255.0
    start = ground_row - high_percent * height / 100.0
    stop = ground_row - low_percent * height / 100.0
    weights = alpha * _fractional_row_weights(alpha.shape[0], start, stop)[:, None]
    total = float(weights.sum())
    if total <= 0:
        return np.array([np.nan, np.nan], dtype=np.float64)
    ys, xs = np.indices(alpha.shape, dtype=np.float64)
    return np.array([float((xs * weights).sum() / total), float((ys * weights).sum() / total)])


def _directed_hausdorff(source: np.ndarray, target: np.ndarray) -> float:
    largest = 0.0
    for start in range(0, len(source), 128):
        batch = source[start:start + 128]
        squared = np.sum((batch[:, None, :] - target[None, :, :]) ** 2, axis=2)
        largest = max(largest, float(np.max(np.min(squared, axis=1))))
    return math.sqrt(largest)


def _binary_boundary_points(mask: np.ndarray) -> np.ndarray:
    padded = np.pad(mask, 1, mode="constant", constant_values=False)
    interior = (
        padded[1:-1, 1:-1]
        & padded[:-2, 1:-1]
        & padded[2:, 1:-1]
        & padded[1:-1, :-2]
        & padded[1:-1, 2:]
    )
    ys, xs = np.nonzero(mask & ~interior)
    return np.column_stack((xs, ys)).astype(np.float64)


def _max_boundary_step(masks: list[np.ndarray], height: float) -> tuple[float | None, int | None, str | None]:
    boundaries = [_binary_boundary_points(mask) for mask in masks]
    best = -1.0
    best_frame = None
    for frame_index in range(1, len(boundaries)):
        before, after = boundaries[frame_index - 1], boundaries[frame_index]
        if not len(before) or not len(after):
            continue
        value = max(_directed_hausdorff(before, after), _directed_hausdorff(after, before))
        if value > best:
            best = value
            best_frame = frame_index
    if best < 0:
        return None, None, None
    return 100.0 * best / height, best_frame, "binary-pixel symmetric Hausdorff"


def _amplitude_px(points: np.ndarray) -> float | None:
    xs = points[:, 0]
    if not np.all(np.isfinite(xs)):
        return None
    return float(0.5 * (xs.max() - xs.min()))


def _amplitude_percent(points: np.ndarray, height: float) -> float | None:
    amplitude = _amplitude_px(points)
    return None if amplitude is None else 100.0 * amplitude / height


def _autocorrelation_period(signal: np.ndarray, fps: float) -> tuple[float | None, float | None, list[float]]:
    x = np.asarray(signal, dtype=np.float64)
    x = x - x.mean()
    energy = float(np.dot(x, x))
    if len(x) < 4 or energy <= 1e-10:
        return None, None, []
    tiled = np.tile(x, 3)
    correlations = []
    for lag in range(1, len(x) + 1):
        left = tiled[:-lag]
        right = tiled[lag:]
        left = left - left.mean()
        right = right - right.mean()
        denom = math.sqrt(float(np.dot(left, left) * np.dot(right, right)))
        correlations.append(float(np.dot(left, right) / denom) if denom else -1.0)
    minimum_lag = max(2, int(round(0.25 * fps)))
    candidates = []
    for lag in range(minimum_lag, len(x) + 1):
        value = correlations[lag - 1]
        before = correlations[lag - 2] if lag > 1 else -1.0
        after = correlations[lag] if lag < len(x) else -1.0
        if value >= before and value >= after and value >= 0.35:
            candidates.append((lag, value))
    if not candidates:
        lag = int(np.argmax(correlations[minimum_lag - 1:]) + minimum_lag)
        quality = correlations[lag - 1]
    else:
        best_quality = max(value for _, value in candidates)
        eligible = [(lag, value) for lag, value in candidates if value >= max(0.60, best_quality - 0.08)]
        lag, quality = min(eligible or candidates, key=lambda item: item[0])
    return lag / fps, quality, correlations


def _fundamental(signal: np.ndarray, period_frames: float) -> tuple[float, float, float, np.ndarray]:
    values = np.asarray(signal, dtype=np.float64)
    centered = values - values.mean()
    t = np.arange(len(values), dtype=np.float64)
    omega = 2.0 * math.pi / period_frames
    design = np.column_stack((np.cos(omega * t), np.sin(omega * t)))
    coeff, _, _, _ = np.linalg.lstsq(design, centered, rcond=None)
    fit = design @ coeff
    amplitude = float(np.linalg.norm(coeff))
    phase = math.atan2(-float(coeff[1]), float(coeff[0]))
    rms = math.sqrt(float(np.mean(centered * centered)))
    error = math.sqrt(float(np.mean((centered - fit) ** 2))) / rms if rms > 1e-12 else float("inf")
    quality = float(np.corrcoef(centered, fit)[0, 1]) if rms > 1e-12 and np.std(fit) > 1e-12 else 0.0
    return amplitude, phase, error, fit


def _phase_delay_ms(parent: np.ndarray, child: np.ndarray, period_frames: float, fps: float) -> tuple[float | None, float, float]:
    parent_amp, parent_phase, parent_error, _ = _fundamental(parent, period_frames)
    child_amp, child_phase, child_error, _ = _fundamental(child, period_frames)
    if parent_amp <= 1e-8 or child_amp <= 1e-8:
        return None, 0.0, max(parent_error, child_error)
    phase = (parent_phase - child_phase + math.pi) % (2.0 * math.pi) - math.pi
    lag_frames = phase * period_frames / (2.0 * math.pi)
    quality = max(0.0, 1.0 - 0.5 * (parent_error + child_error))
    return 1000.0 * lag_frames / fps, quality, 0.5 * (parent_error + child_error)


def _max_step(series: Iterable[tuple[str, np.ndarray]], height: float) -> tuple[float | None, int | None, str | None]:
    best = -1.0
    best_frame = None
    best_name = None
    for name, points in series:
        array = np.asarray(points, dtype=np.float64)
        if len(array) < 2 or not np.all(np.isfinite(array)):
            continue
        distances = np.linalg.norm(np.diff(array, axis=0), axis=1)
        if not len(distances):
            continue
        index = int(np.argmax(distances))
        value = float(distances[index])
        if value > best:
            best = value
            best_frame = index + 1
            best_name = name
    if best < 0:
        return None, None, None
    return 100.0 * best / height, best_frame, best_name


def _srgb_lstar(rgb_u8: np.ndarray) -> np.ndarray:
    rgb = rgb_u8.astype(np.float64) / 255.0
    linear = np.where(rgb <= 0.04045, rgb / 12.92, ((rgb + 0.055) / 1.055) ** 2.4)
    y = 0.2126 * linear[..., 0] + 0.7152 * linear[..., 1] + 0.0722 * linear[..., 2]
    epsilon = 216.0 / 24389.0
    kappa = 24389.0 / 27.0
    return np.where(y > epsilon, 116.0 * np.cbrt(y) - 16.0, kappa * y)


def _connected_components(mask: np.ndarray) -> list[np.ndarray]:
    """Return 8-connected components as arrays of (row, column) pixels."""
    seen = np.zeros(mask.shape, dtype=bool)
    components: list[np.ndarray] = []
    for row, column in zip(*np.nonzero(mask)):
        if seen[row, column]:
            continue
        pending = [(int(row), int(column))]
        seen[row, column] = True
        pixels: list[tuple[int, int]] = []
        while pending:
            current_row, current_column = pending.pop()
            pixels.append((current_row, current_column))
            for row_delta in (-1, 0, 1):
                for column_delta in (-1, 0, 1):
                    neighbor_row = current_row + row_delta
                    neighbor_column = current_column + column_delta
                    if (
                        0 <= neighbor_row < mask.shape[0]
                        and 0 <= neighbor_column < mask.shape[1]
                        and mask[neighbor_row, neighbor_column]
                        and not seen[neighbor_row, neighbor_column]
                    ):
                        seen[neighbor_row, neighbor_column] = True
                        pending.append((neighbor_row, neighbor_column))
        components.append(np.asarray(pixels, dtype=np.int32))
    return components


def _dilate(mask: np.ndarray, radius: int) -> np.ndarray:
    if radius <= 0:
        return mask.copy()
    padded = np.pad(mask, radius, mode="constant", constant_values=False)
    result = np.zeros(mask.shape, dtype=bool)
    for row_offset in range(2 * radius + 1):
        for column_offset in range(2 * radius + 1):
            result |= padded[
                row_offset:row_offset + mask.shape[0],
                column_offset:column_offset + mask.shape[1],
            ]
    return result


def _derived_eye_exclusion(
    opaque: np.ndarray,
    lstar: np.ndarray,
) -> tuple[np.ndarray, list[dict[str, Any]]]:
    """Find a small, aligned pair of bright upper-figure components.

    Pairing is load-bearing: a lone neutral bright spot is the adverse control,
    while the delivered cyan eye whites form two similarly sized components.
    """
    box = _bbox(opaque)
    if box is None:
        return np.zeros(opaque.shape, dtype=bool), []
    left, top, right, bottom = box
    silhouette_area = int(np.count_nonzero(opaque))
    figure_height = bottom - top + 1
    figure_width = right - left + 1
    top_limit = top + 0.45 * figure_height
    candidates: list[dict[str, Any]] = []
    for pixels in _connected_components(opaque & (lstar > 88.0)):
        rows = pixels[:, 0]
        columns = pixels[:, 1]
        area = int(len(pixels))
        centroid_row = float(rows.mean())
        centroid_column = float(columns.mean())
        if area >= 0.03 * silhouette_area or centroid_row > top_limit:
            continue
        candidates.append({
            "pixels": pixels,
            "area": area,
            "centroid_row": centroid_row,
            "centroid_column": centroid_column,
            "bbox": [int(columns.min()), int(rows.min()), int(columns.max()), int(rows.max())],
            "max_lstar": float(np.max(lstar[rows, columns])),
        })

    pairs: list[tuple[float, int, int]] = []
    for first_index, first in enumerate(candidates):
        for second_index in range(first_index + 1, len(candidates)):
            second = candidates[second_index]
            area_ratio = min(first["area"], second["area"]) / max(first["area"], second["area"])
            row_delta = abs(first["centroid_row"] - second["centroid_row"])
            column_delta = abs(first["centroid_column"] - second["centroid_column"])
            if (
                area_ratio >= 0.60
                and row_delta <= max(3.0, 0.04 * figure_height)
                and 0.08 * figure_width <= column_delta <= 0.55 * figure_width
            ):
                score = first["area"] + second["area"] - row_delta
                pairs.append((float(score), first_index, second_index))
    if not pairs:
        return np.zeros(opaque.shape, dtype=bool), []

    _, first_index, second_index = max(pairs)
    selected = [candidates[first_index], candidates[second_index]]
    raw = np.zeros(opaque.shape, dtype=bool)
    report: list[dict[str, Any]] = []
    for component in selected:
        pixels = component.pop("pixels")
        raw[pixels[:, 0], pixels[:, 1]] = True
        report.append(component)
    dilated = _dilate(raw, 2) & opaque
    for component in report:
        component["area_percent_silhouette"] = 100.0 * component["area"] / silhouette_area
        component["bbox_rows"] = [component["bbox"][1], component["bbox"][3]]
    return dilated, report


def _load_auxiliary(
    path: Path | None,
    record: dict[str, Any],
    frame_count: int,
    expected_shape: tuple[int, ...],
) -> list[np.ndarray] | None:
    if path is None:
        return None
    frames = _load_frames(path, record, expected_frames=frame_count)
    if len(frames) != frame_count:
        raise ValueError(f"auxiliary input has {len(frames)} frames; expected {frame_count}")
    if any(frame.shape != expected_shape for frame in frames):
        raise ValueError(f"auxiliary frame dimensions must match {expected_shape[1]}x{expected_shape[0]}")
    return frames


def _chain_from_id(frames: list[np.ndarray]) -> tuple[list[str], list[np.ndarray]]:
    per_color: dict[tuple[int, int, int], list[np.ndarray]] = {}
    counts: dict[tuple[int, int, int], int] = {}
    for frame in frames:
        alpha = frame[..., 3] > 127
        colors, frequency = np.unique(frame[..., :3][alpha], axis=0, return_counts=True)
        for color, count in zip(colors, frequency):
            key = tuple(int(channel) for channel in color)
            if key == (0, 0, 0) or int(count) < 3:
                continue
            counts[key] = counts.get(key, 0) + 1
    valid = [color for color, seen in counts.items() if seen == len(frames)]
    for color in valid:
        points = []
        target = np.asarray(color, dtype=np.uint8)
        for frame in frames:
            mask = (frame[..., 3] > 127) & np.all(frame[..., :3] == target, axis=-1)
            points.append(_weighted_centroid(mask))
        per_color[color] = points
    ordered = sorted(valid, key=lambda color: float(np.nanmean(np.asarray(per_color[color])[:, 1])))
    labels = ["#%02x%02x%02x" % color for color in ordered]
    return labels, [np.asarray(per_color[color], dtype=np.float64) for color in ordered]


def _chain_from_bands(
    frames: list[np.ndarray],
    count: int,
    ground_row: float,
    height: float,
) -> tuple[list[str], list[np.ndarray]]:
    if count < 1:
        return [], []
    all_points = [[] for _ in range(count)]
    edges = np.linspace(HEM_HEIGHT_PERCENT, 0.0, count + 1)
    for frame in frames:
        for index in range(count):
            high_percent = float(edges[index])
            low_percent = float(edges[index + 1])
            all_points[index].append(
                _ground_band_centroid(frame, ground_row, height, low_percent, high_percent)
            )
    return [f"band-{index + 1}" for index in range(count)], [np.asarray(points) for points in all_points]


def _chain_metrics(
    labels: list[str],
    points: list[np.ndarray],
    hip: np.ndarray,
    period_frames: float,
    fps: float,
    height: float,
    scale: float,
) -> tuple[list[dict[str, Any]], int]:
    rows = []
    independent = 0
    parent_signal = hip[:, 0]
    parent_amplitude, _, _, _ = _fundamental(parent_signal, period_frames)
    for index, (label, track) in enumerate(zip(labels, points)):
        signal = track[:, 0]
        amplitude, _, fit_error, _ = _fundamental(signal, period_frames)
        delay, quality, _ = _phase_delay_ms(parent_signal, signal, period_frames, fps)
        ratio = amplitude / parent_amplitude if parent_amplitude > 1e-8 else None
        distinguishable = bool(
            amplitude > 0.02
            and fit_error < 0.75
            and (
                index == 0
                or (delay is not None and abs(delay) >= 0.25 * 1000.0 / fps)
                or (ratio is not None and abs(ratio - 1.0) >= 0.02)
            )
        )
        if distinguishable:
            independent += 1
        rows.append({
            "segment_index": index + 1,
            "label": label,
            "amplitude_source_px": _finite(amplitude),
            "amplitude_board_px": _finite(amplitude / scale),
            "amplitude_percent_H": _finite(100.0 * amplitude / height),
            "phase_delay_from_above_ms": _finite(delay),
            "amplitude_ratio_to_above": _finite(ratio),
            "fit_error": _finite(fit_error),
            "correlation_quality": _finite(quality),
            "independently_moving": distinguishable,
        })
        parent_signal = signal
        parent_amplitude = amplitude
    return rows, independent


def _status(value: bool, actual: Any, target: str) -> dict[str, Any]:
    return {"verdict": "PASS" if value else "FAIL", "actual": actual, "target": target}


def _parse_band(value: str) -> tuple[float, float]:
    try:
        lo_text, hi_text = value.split(",", 1)
        lo, hi = float(lo_text), float(hi_text)
    except (TypeError, ValueError) as error:
        raise argparse.ArgumentTypeError("band must be lo,hi percentages, for example 38,58") from error
    if not (0.0 <= lo < hi <= 100.0):
        raise argparse.ArgumentTypeError("band must satisfy 0 <= lo < hi <= 100")
    return lo, hi


def measure(args: argparse.Namespace) -> dict[str, Any]:
    input_path = Path(args.input).resolve()
    manifest: dict[str, Any] = {}
    record_key = args.record
    if args.manifest:
        manifest, record_key = _record_from_manifest(_load_json(Path(args.manifest)), args.record, input_path)
    frames = _load_frames(input_path, manifest)
    frame_count = len(frames)
    fps = float(args.fps or manifest.get("sheet_fps") or manifest.get("fps") or 30.0)
    if fps <= 0:
        raise ValueError("fps must be positive")
    masks = [_opaque(frame) for frame in frames]
    height, frame_heights = _stable_height(masks)
    scale = float(args.scale or manifest.get("scale") or 1.0)
    if scale <= 0:
        raise ValueError("scale must be positive")

    ground_row = args.ground_row
    if ground_row is None:
        ground_row = manifest.get("ground_row_px")
    if ground_row is None:
        root = manifest.get("root_in_cell_px")
        ground_row = root[1] if isinstance(root, (list, tuple)) and len(root) == 2 else frames[0].shape[0] - 1
    ground_row = int(ground_row)
    if not 0 <= ground_row < frames[0].shape[0]:
        raise ValueError(f"ground row {ground_row} lies outside 0..{frames[0].shape[0] - 1}")

    # Anchor landmark bands to one silhouette ground, not each frame's rounded bbox.
    # The manifest ground row remains the contact/overflow gate below.
    silhouette_ground_row = float(max(_bbox(mask)[3] for mask in masks if _bbox(mask) is not None) + 1)
    hip_band = tuple(float(value) for value in args.hip_band)
    hip = np.asarray([
        _ground_band_centroid(frame, silhouette_ground_row, height, hip_band[0], hip_band[1])
        for frame in frames
    ])
    head = np.asarray([
        _ground_band_centroid(frame, silhouette_ground_row, height, 70.0, 100.0)
        for frame in frames
    ])
    silhouette = np.asarray([_weighted_centroid(mask, frame[..., 3] / 255.0) for frame, mask in zip(frames, masks)])

    measured_period, autocorrelation_peak, _ = _autocorrelation_period(hip[:, 0], fps)
    declared_period = manifest.get("loop_seconds")
    if declared_period is None:
        declared_cells = manifest.get("cells") or manifest.get("frames") or frame_count
        declared_period = float(declared_cells) / fps
    else:
        declared_period = float(declared_period)
    period_frames = (measured_period or declared_period) * fps

    hip_amplitude_source_px = _amplitude_px(hip)
    head_amplitude_source_px = _amplitude_px(head)
    hip_amplitude = _amplitude_percent(hip, height)
    head_amplitude = _amplitude_percent(head, height)
    lag_ms, lag_quality, lag_fit_error = _phase_delay_ms(hip[:, 0], head[:, 0], period_frames, fps)

    chain_frames = _load_auxiliary(Path(args.chain_mask).resolve() if args.chain_mask else None, manifest, frame_count, frames[0].shape)
    if chain_frames is not None:
        labels, chain_points = _chain_from_id(chain_frames)
        chain_method = "flat-color ID render"
    elif args.chain_bands:
        labels, chain_points = _chain_from_bands(frames, int(args.chain_bands), silhouette_ground_row, height)
        chain_method = f"{int(args.chain_bands)} horizontal bands over bottom 0-{HEM_HEIGHT_PERCENT:g}% H from ground"
    else:
        labels, chain_points = [], []
        chain_method = "not supplied"
    chain_rows, independent_chain_count = _chain_metrics(labels, chain_points, hip, period_frames, fps, height, scale)

    landmark_series = [("hip", hip), ("head", head)] + [(row["label"], track) for row, track in zip(chain_rows, chain_points)]
    landmark_step, landmark_frame, landmark_name = _max_step(landmark_series, height)
    boundary_step, boundary_frame, boundary_edge = _max_boundary_step(masks, height)
    hem_band_1_lag_ms = chain_rows[0]["phase_delay_from_above_ms"] if chain_rows else None
    seam_source_px = float(np.linalg.norm(silhouette[-1] - silhouette[0]))
    seam_percent = 100.0 * seam_source_px / height

    eye_frames = _load_auxiliary(Path(args.eye_mask).resolve() if args.eye_mask else None, manifest, frame_count, frames[0].shape)
    matte_values = []
    full_values = []
    matte_max = (-1.0, None)
    full_max = (-1.0, None)
    excluded_component_reports: list[dict[str, Any]] = []
    largest_excluded = (-1, -1.0, None)
    if eye_frames is not None:
        exclusion_method = f"explicit eye/emissive mask: {Path(args.eye_mask).resolve()}"
    else:
        exclusion_method = "derived paired components: L*>88, each <3% silhouette, centroid in top 45% H, dilated 2 px"
    for index, (frame, opaque) in enumerate(zip(frames, masks)):
        lstar = _srgb_lstar(frame[..., :3])
        if eye_frames is not None:
            excluded = (eye_frames[index][..., 3] > 127) & opaque
            reports: list[dict[str, Any]] = []
            for component in _connected_components(excluded):
                rows = component[:, 0]
                columns = component[:, 1]
                reports.append({
                    "area": int(len(component)),
                    "area_percent_silhouette": 100.0 * len(component) / np.count_nonzero(opaque),
                    "bbox": [int(columns.min()), int(rows.min()), int(columns.max()), int(rows.max())],
                    "bbox_rows": [int(rows.min()), int(rows.max())],
                    "centroid_row": float(rows.mean()),
                    "centroid_column": float(columns.mean()),
                    "max_lstar": float(np.max(lstar[rows, columns])),
                })
        else:
            excluded, reports = _derived_eye_exclusion(opaque, lstar)
        for report in reports:
            report = {"frame": index, **report}
            excluded_component_reports.append(report)
            if (report["area"], report["max_lstar"]) > largest_excluded[:2]:
                largest_excluded = (report["area"], report["max_lstar"], report)
        matte = opaque & ~excluded
        matte_sample = lstar[matte]
        full_sample = lstar[opaque]
        if not len(matte_sample):
            raise ValueError(f"matte mask is empty in frame {index}")
        matte_values.append(matte_sample)
        full_values.append(full_sample)
        local = np.where(matte, lstar, -1.0)
        y, x = np.unravel_index(int(np.argmax(local)), local.shape)
        if float(local[y, x]) > matte_max[0]:
            matte_max = (float(local[y, x]), [index, int(x), int(y)])
        local_full = np.where(opaque, lstar, -1.0)
        y, x = np.unravel_index(int(np.argmax(local_full)), local_full.shape)
        if float(local_full[y, x]) > full_max[0]:
            full_max = (float(local_full[y, x]), [index, int(x), int(y)])
    matte_all = np.concatenate(matte_values)
    full_all = np.concatenate(full_values)

    pixels_on_ground = int(sum(np.count_nonzero(mask[ground_row]) for mask in masks if 0 <= ground_row < mask.shape[0]))
    pixels_below_ground = int(sum(np.count_nonzero(mask[ground_row + 1:]) for mask in masks if ground_row + 1 < mask.shape[0]))

    period_error_ms = abs(declared_period - measured_period) * 1000.0 if measured_period is not None else None
    checks = {
        "period_target": _status(measured_period is not None and PERIOD_TARGET_S[0] <= measured_period <= PERIOD_TARGET_S[1], _finite(measured_period), "1.70 s +/- 0.15 s"),
        "declared_vs_measured_period": _status(period_error_ms is not None and period_error_ms <= PERIOD_AGREEMENT_S * 1000.0, _finite(period_error_ms), "absolute error <= 150 ms"),
        "hip_amplitude": _status(hip_amplitude is not None and HIP_TARGET_PERCENT[0] <= hip_amplitude <= HIP_TARGET_PERCENT[1], _finite(hip_amplitude), "2.7% +/- 0.5% H"),
        "head_amplitude": _status(head_amplitude is not None and HEAD_TARGET_PERCENT[0] <= head_amplitude <= HEAD_TARGET_PERCENT[1], _finite(head_amplitude), "1.5% +/- 0.4% H"),
        "head_follows_hip": _status(lag_ms is not None and LAG_TARGET_MS[0] <= lag_ms <= LAG_TARGET_MS[1], _finite(lag_ms), "positive 100-150 ms"),
        "independent_chain_segments": _status(independent_chain_count >= MIN_CHAIN_SEGMENTS, independent_chain_count, ">= 6"),
        "landmark_step": _status(landmark_step is not None and landmark_step < MAX_STEP_PERCENT, _finite(landmark_step), "< 0.5% H"),
        "silhouette_boundary_step": {"verdict": "INFO", "actual": _finite(boundary_step), "target": "pixel-quantized diagnostic; not used for verdict"},
        "matte_lstar": _status(matte_max[0] < MAX_MATTE_LSTAR, _finite(matte_max[0]), "< 85"),
        "pixels_below_ground": _status(pixels_below_ground == 0, pixels_below_ground, "0"),
        "loop_seam": _status(seam_percent < MAX_STEP_PERCENT, _finite(seam_percent), "frame 0 vs last silhouette-centroid delta < 0.5% H"),
    }

    figure = args.figure or manifest.get("figure") or "unknown"
    skin = args.skin or manifest.get("skin") or (record_key.split("-")[-1] if record_key else input_path.stem)
    result = {
        "schema": "s46-idle-measurement-v2",
        "input": str(input_path),
        "manifest": str(Path(args.manifest).resolve()) if args.manifest else None,
        "record": record_key,
        "figure": str(figure),
        "skin": str(skin),
        "frames": frame_count,
        "fps": _finite(fps),
        "alpha_threshold": ALPHA_THRESHOLD,
        "figure_height_px": height,
        "figure_height_board_px": _finite(height / scale),
        "source_scale": _finite(scale),
        "frame_silhouette_heights_px": frame_heights,
        "figure_height_method": "maximum frame height after Tukey upper-outlier rejection, alpha>0.5",
        "declared_period_s": _finite(declared_period),
        "measured_period_s": _finite(measured_period),
        "period_error_ms": _finite(period_error_ms),
        "period_autocorrelation_peak": _finite(autocorrelation_peak),
        "period_method": "mean-removed body-hip horizontal-centroid circular autocorrelation",
        "hip_band_percent_from_ground": [_finite(hip_band[0]), _finite(hip_band[1])],
        "hip_method": "float centroid of alpha weights in a silhouette-ground-anchored horizontal band",
        "landmark_ground_row_px": _finite(silhouette_ground_row),
        "landmark_ground_method": "maximum alpha>0.5 silhouette bottom across frames plus one pixel row",
        "head_band_percent_from_ground": [70.0, 100.0],
        "hip_amplitude_source_px": _finite(hip_amplitude_source_px),
        "hip_amplitude_board_px": _finite(hip_amplitude_source_px / scale if hip_amplitude_source_px is not None else None),
        "hip_amplitude_percent": _finite(hip_amplitude),
        "head_amplitude_source_px": _finite(head_amplitude_source_px),
        "head_amplitude_board_px": _finite(head_amplitude_source_px / scale if head_amplitude_source_px is not None else None),
        "head_amplitude_percent": _finite(head_amplitude),
        "head_lag_ms": _finite(lag_ms),
        "head_lag_sign_convention": "positive = head follows hip",
        "head_lag_correlation_quality": _finite(lag_quality),
        "head_lag_fit_error": _finite(lag_fit_error),
        "hem_band_1_lag_vs_body_hip_ms": _finite(hem_band_1_lag_ms),
        "hem_band_1_lag_target": "informational; expected approximately 50-110 ms",
        "chain_method": chain_method,
        "chain_segment_count": independent_chain_count,
        "chain_tracks_supplied": len(chain_points),
        "chain_segments": chain_rows,
        "chain_phase_delays_ms": [row["phase_delay_from_above_ms"] for row in chain_rows],
        "chain_amplitude_ratios": [row["amplitude_ratio_to_above"] for row in chain_rows],
        "max_landmark_step_source_px": _finite(landmark_step * height / 100.0 if landmark_step is not None else None),
        "max_landmark_step_board_px": _finite(landmark_step * height / (100.0 * scale) if landmark_step is not None else None),
        "max_landmark_step_percent": _finite(landmark_step),
        "max_landmark_step_frame": landmark_frame,
        "max_landmark_step_track": landmark_name,
        "max_landmark_step_method": "largest adjacent-frame displacement of float alpha-weighted landmark centroids; verdict-bearing",
        "max_silhouette_step_source_px": _finite(boundary_step * height / 100.0 if boundary_step is not None else None),
        "max_silhouette_step_board_px": _finite(boundary_step * height / (100.0 * scale) if boundary_step is not None else None),
        "max_silhouette_step_percent": _finite(boundary_step),
        "max_silhouette_step_frame": boundary_frame,
        "max_silhouette_step_edge": boundary_edge,
        "silhouette_step_method": "symmetric Hausdorff distance between binary alpha>0.5 boundary pixels; pixel-quantized diagnostic",
        "silhouette_step_quantum_source_px": 1.0,
        "silhouette_step_quantum_board_px": _finite(1.0 / scale),
        "silhouette_step_quantum_percent_H": _finite(100.0 / height),
        "matte_Lstar_max": _finite(matte_max[0]),
        "matte_Lstar_p99_9": _finite(float(np.percentile(matte_all, 99.9))),
        "full_opaque_Lstar_max": _finite(full_max[0]),
        "full_opaque_Lstar_p99_9": _finite(float(np.percentile(full_all, 99.9))),
        "matte_Lstar_max_frame_x_y": matte_max[1],
        "full_opaque_Lstar_max_frame_x_y": full_max[1],
        "emissive_exclusion_method": exclusion_method,
        "excluded_component_count": len(excluded_component_reports),
        "excluded_component_count_per_frame": [
            sum(report["frame"] == frame_index for report in excluded_component_reports)
            for frame_index in range(frame_count)
        ],
        "excluded_components": [{
            **report,
            "area_percent_silhouette": _finite(report["area_percent_silhouette"]),
            "centroid_row": _finite(report["centroid_row"]),
            "centroid_column": _finite(report["centroid_column"]),
            "max_lstar": _finite(report["max_lstar"]),
        } for report in excluded_component_reports],
        "largest_excluded_component": largest_excluded[2],
        "largest_excluded_component_Lstar_max": _finite(largest_excluded[1] if largest_excluded[2] is not None else None),
        "Lstar_max_outside_exclusion": _finite(matte_max[0]),
        "ground_row_px": ground_row,
        "pixels_on_ground_row": pixels_on_ground,
        "pixels_below_ground_row": pixels_below_ground,
        "loop_seam_centroid_delta_source_px": _finite(seam_source_px),
        "loop_seam_centroid_delta_board_px": _finite(seam_source_px / scale),
        "loop_seam_error_percent": _finite(seam_percent),
        "checks": checks,
        "verdict": "PASS" if all(check["verdict"] != "FAIL" for check in checks.values()) else "FAIL",
    }
    return result


def _fmt(value: Any, suffix: str = "") -> str:
    if value is None:
        return "n/a"
    if isinstance(value, float):
        return f"{value:.3f}{suffix}"
    return f"{value}{suffix}"


def markdown(result: dict[str, Any]) -> str:
    rows = [
        ("Declared period", result["declared_period_s"], "s", result["checks"]["declared_vs_measured_period"]),
        ("Measured period", result["measured_period_s"], "s", result["checks"]["period_target"]),
        ("Hip amplitude, source", result["hip_amplitude_source_px"], " px", {"target": "diagnostic", "verdict": "INFO"}),
        ("Hip amplitude, board", result["hip_amplitude_board_px"], " px", {"target": "diagnostic", "verdict": "INFO"}),
        ("Hip amplitude, normalized", result["hip_amplitude_percent"], "% H", result["checks"]["hip_amplitude"]),
        ("Head amplitude, source", result["head_amplitude_source_px"], " px", {"target": "diagnostic", "verdict": "INFO"}),
        ("Head amplitude, board", result["head_amplitude_board_px"], " px", {"target": "diagnostic", "verdict": "INFO"}),
        ("Head amplitude, normalized", result["head_amplitude_percent"], "% H", result["checks"]["head_amplitude"]),
        ("Head lag vs body hip", result["head_lag_ms"], "ms", result["checks"]["head_follows_hip"]),
        ("Hem band 1 lag vs body hip", result["hem_band_1_lag_vs_body_hip_ms"], "ms", {"target": result["hem_band_1_lag_target"], "verdict": "INFO"}),
        ("Independent chain segments", result["chain_segment_count"], "", result["checks"]["independent_chain_segments"]),
        ("Max landmark step, subpixel alpha centroid", result["max_landmark_step_percent"], "% H", result["checks"]["landmark_step"]),
        ("Max silhouette-boundary step, binary pixels", result["max_silhouette_step_percent"], "% H", result["checks"]["silhouette_boundary_step"]),
        ("Matte L* max", result["matte_Lstar_max"], "", result["checks"]["matte_lstar"]),
        ("Matte L* p99.9", result["matte_Lstar_p99_9"], "", {"target": "diagnostic", "verdict": "INFO"}),
        ("Pixels below ground", result["pixels_below_ground_row"], " px", result["checks"]["pixels_below_ground"]),
        ("Loop seam centroid delta", result["loop_seam_error_percent"], "% H", result["checks"]["loop_seam"]),
    ]
    lines = [
        f"# S46 idle measurement: {result['figure']} / {result['skin']}",
        "",
        f"Overall verdict: **{result['verdict']}**",
        "",
        f"Evidence: `{result['input']}`",
        "",
        f"Figure height H: **{result['figure_height_px']} source px** / **{_fmt(result['figure_height_board_px'])} board px** (alpha > 0.5).",
        "",
        "| Metric | Measured | Target | Verdict |",
        "|---|---:|---:|:---:|",
    ]
    for name, value, suffix, check in rows:
        lines.append(f"| {name} | {_fmt(value, suffix)} | {check['target']} | {check['verdict']} |")
    lines.extend([
        "",
        f"Hip band: {result['hip_band_percent_from_ground'][0]:g}-{result['hip_band_percent_from_ground'][1]:g}% H measured upward from ground; {result['hip_method']}.",
        f"Head band: top 30% H ({result['head_band_percent_from_ground'][0]:g}-{result['head_band_percent_from_ground'][1]:g}% from ground).",
        f"Period method: {result['period_method']}.",
        f"Lag sign: {result['head_lag_sign_convention']}; correlation quality {_fmt(result['head_lag_correlation_quality'])}, fit error {_fmt(result['head_lag_fit_error'])}.",
        f"Binary boundary quantum: 1 source px = {_fmt(result['silhouette_step_quantum_board_px'])} board px = {_fmt(result['silhouette_step_quantum_percent_H'])}% H; diagnostic only.",
        f"Matte exclusion: {result['emissive_exclusion_method']}.",
        f"Chain input: {result['chain_method']}.",
        "",
        "## Chain segments",
        "",
        "| Segment | Track | Amplitude source px | Amplitude board px | Amplitude % H | Delay from above ms | Ratio to above | Independent |",
        "|---:|---|---:|---:|---:|---:|---:|:---:|",
    ])
    if result["chain_segments"]:
        for row in result["chain_segments"]:
            lines.append(
                f"| {row['segment_index']} | {row['label']} | {_fmt(row['amplitude_source_px'])} | "
                f"{_fmt(row['amplitude_board_px'])} | {_fmt(row['amplitude_percent_H'])} | "
                f"{_fmt(row['phase_delay_from_above_ms'])} | {_fmt(row['amplitude_ratio_to_above'])} | "
                f"{'yes' if row['independently_moving'] else 'no'} |"
            )
    else:
        lines.append("| - | no chain mask or bands supplied | - | - | - | - | - | no |")
    lines.append("")
    return "\n".join(lines)


def _draw_synthetic_frame(frame_index: int, count: int, jump: bool, bright: bool) -> Image.Image:
    width, height, supersample = 180, 220, 4
    phase = 2.0 * math.pi * frame_index / count
    nominal_h = 180.0
    hip_shift = 0.027 * nominal_h * math.sin(phase)
    lag_phase = 2.0 * math.pi * 0.120 / 1.7
    head_shift = 0.015 * nominal_h * math.sin(phase - lag_phase)
    jump_shift = 0.008 * nominal_h if jump and frame_index == 19 else 0.0
    image = Image.new("RGBA", (width * supersample, height * supersample), (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)

    def ellipse(box: tuple[float, float, float, float], fill: tuple[int, int, int, int]) -> None:
        draw.ellipse(tuple(int(round(value * supersample)) for value in box), fill=fill)

    matte = (48, 128, 132, 255)
    cx = 90.0
    ellipse((cx - 43 + hip_shift + jump_shift, 59, cx + 43 + hip_shift + jump_shift, 199), matte)
    ellipse((cx - 35 + head_shift + jump_shift, 20, cx + 35 + head_shift + jump_shift, 94), matte)
    ellipse((cx - 16 + head_shift + jump_shift, 49, cx - 10 + head_shift + jump_shift, 55), (28, 54, 62, 255))
    ellipse((cx + 10 + head_shift + jump_shift, 49, cx + 16 + head_shift + jump_shift, 55), (28, 54, 62, 255))
    if bright:
        ellipse((cx + 18 + head_shift + jump_shift, 31, cx + 25 + head_shift + jump_shift, 38), (222, 222, 222, 255))
    return image.resize((width, height), Image.Resampling.LANCZOS)


def _draw_chain_frame(frame_index: int, count: int, jump: bool) -> Image.Image:
    width, height = 180, 220
    phase = 2.0 * math.pi * frame_index / count
    nominal_h = 180.0
    jump_shift = 0.008 * nominal_h if jump and frame_index == 19 else 0.0
    colors = [(230, 70, 70), (235, 145, 45), (220, 205, 55), (80, 190, 90), (65, 130, 230), (165, 85, 220)]
    image = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)
    for index, color in enumerate(colors):
        delay_s = 0.030 + index * 0.025
        damping = 0.88 ** (index + 1)
        shift = 0.027 * nominal_h * damping * math.sin(phase - 2.0 * math.pi * delay_s / 1.7)
        x = 90.0 + shift + jump_shift
        y = 164 + index * 6
        # Area-weight the two edge columns so the flat-color centroid retains
        # subpixel motion while each ID remains exact and independently trackable.
        left_float = x - 15.0
        left = int(math.floor(left_float))
        fraction = left_float - left
        draw.rectangle((left, y, left + 29, y + 3), fill=(*color, 255))
        swapped_rows = int(round(4.0 * fraction))
        if swapped_rows:
            draw.rectangle((left, y, left, y + swapped_rows - 1), fill=(0, 0, 0, 0))
            draw.rectangle((left + 30, y, left + 30, y + swapped_rows - 1), fill=(*color, 255))
    return image


def make_fixtures(directory: Path) -> None:
    directory.mkdir(parents=True, exist_ok=True)
    count = 51
    records: dict[str, Any] = {"figure": "synthetic-blob", "scale": 1, "sheets": {}}
    definitions = [
        ("known-pass", False, False),
        ("jump-fail", True, False),
        ("bright-fail", False, True),
    ]
    for name, jump, bright in definitions:
        frames = [_draw_synthetic_frame(index, count, jump, bright) for index in range(count)]
        chain = [_draw_chain_frame(index, count, jump) for index in range(count)]
        strip = Image.new("RGBA", (180 * count, 220), (0, 0, 0, 0))
        chain_strip = Image.new("RGBA", strip.size, (0, 0, 0, 0))
        for index, (frame, chain_frame) in enumerate(zip(frames, chain)):
            strip.paste(frame, (index * 180, 0))
            chain_strip.paste(chain_frame, (index * 180, 0))
        strip.save(directory / f"{name}.png")
        chain_strip.save(directory / f"{name}-chain.png")
        records["sheets"][name] = {
            "anim": "idle",
            "skin": name,
            "cells": count,
            "sheet_fps": 30,
            "loop": True,
            "loop_seconds": 1.7,
            "scale": 1,
            "cell_px": [180, 220],
            "root_in_cell_px": [90, 205],
            "ground_row_px": 205,
        }
    with (directory / "fixtures.json").open("w", encoding="utf-8", newline="\n") as handle:
        json.dump(records, handle, indent=2)
        handle.write("\n")
    print(f"wrote 3 synthetic strips, chain ID strips, and fixtures.json to {directory}")


def parser() -> argparse.ArgumentParser:
    value = argparse.ArgumentParser(description="Measure S46 idle motion from a PNG strip or frame directory.")
    value.add_argument("input", nargs="?", help="horizontal PNG strip or directory of ordered PNG frames")
    value.add_argument("--manifest", help="sheets.json or a single sheet-record JSON")
    value.add_argument("--record", help="record key under manifest.sheets; defaults to input stem")
    value.add_argument("--fps", type=float, help="override FPS (otherwise manifest, then 30)")
    value.add_argument("--scale", type=float, help="source-to-board scale override")
    value.add_argument("--ground-row", type=int, help="source-pixel ground row override")
    value.add_argument("--figure", help="figure label override")
    value.add_argument("--skin", help="skin label override")
    value.add_argument("--chain-mask", help="flat-color chain ID strip or frame directory")
    value.add_argument("--chain-bands", type=int, help="track N horizontal bands over bottom 0-35%% H when no ID render exists")
    value.add_argument("--hip-band", type=_parse_band, default=DEFAULT_HIP_BAND_PERCENT, metavar="LO,HI", help="body-hip band in %% H upward from ground (default: 38,58)")
    value.add_argument("--eye-mask", help="eye/emissive exclusion-mask strip or frame directory")
    value.add_argument("--output-json", help="JSON output path")
    value.add_argument("--output-md", help="Markdown output path")
    value.add_argument("--make-synthetic-fixtures", help="write the three proof fixtures to this directory")
    return value


def main() -> int:
    args = parser().parse_args()
    try:
        if args.make_synthetic_fixtures:
            make_fixtures(Path(args.make_synthetic_fixtures).resolve())
            if not args.input:
                return 0
        if not args.input:
            raise ValueError("input is required unless only --make-synthetic-fixtures is used")
        result = measure(args)
        input_path = Path(args.input).resolve()
        default_base = input_path / "idle-measurement" if input_path.is_dir() else input_path.with_suffix("")
        json_path = Path(args.output_json).resolve() if args.output_json else Path(str(default_base) + ".measurement.json")
        md_path = Path(args.output_md).resolve() if args.output_md else Path(str(default_base) + ".measurement.md")
        json_path.parent.mkdir(parents=True, exist_ok=True)
        md_path.parent.mkdir(parents=True, exist_ok=True)
        with json_path.open("w", encoding="utf-8", newline="\n") as handle:
            json.dump(result, handle, indent=2, ensure_ascii=False)
            handle.write("\n")
        with md_path.open("w", encoding="utf-8", newline="\n") as handle:
            handle.write(markdown(result))
        print(json.dumps({
            "verdict": result["verdict"],
            "figure": result["figure"],
            "skin": result["skin"],
            "period_s": result["measured_period_s"],
            "hip_band_percent_from_ground": result["hip_band_percent_from_ground"],
            "hip_percent": result["hip_amplitude_percent"],
            "head_percent": result["head_amplitude_percent"],
            "head_lag_ms": result["head_lag_ms"],
            "hem_band_1_lag_ms": result["hem_band_1_lag_vs_body_hip_ms"],
            "chain_segments": result["chain_segment_count"],
            "landmark_step_subpixel_percent": result["max_landmark_step_percent"],
            "silhouette_step_binary_percent": result["max_silhouette_step_percent"],
            "matte_Lstar_max": result["matte_Lstar_max"],
            "excluded_components": result["excluded_component_count"],
            "excluded_components_per_frame_range": [
                min(result["excluded_component_count_per_frame"]),
                max(result["excluded_component_count_per_frame"]),
            ],
            "excluded_area_percent_range": [
                _finite(min((item["area_percent_silhouette"] for item in result["excluded_components"]), default=None)),
                _finite(max((item["area_percent_silhouette"] for item in result["excluded_components"]), default=None)),
            ],
            "excluded_bbox_rows": sorted({tuple(item["bbox_rows"]) for item in result["excluded_components"]}),
            "largest_excluded_component_Lstar_max": result["largest_excluded_component_Lstar_max"],
            "Lstar_max_outside_exclusion": result["Lstar_max_outside_exclusion"],
            "json": str(json_path),
            "markdown": str(md_path),
        }, ensure_ascii=False))
        return 0 if result["verdict"] == "PASS" else 1
    except (OSError, ValueError, json.JSONDecodeError) as error:
        print(f"measure-idle: {error}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
