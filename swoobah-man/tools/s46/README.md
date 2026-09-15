# S46 idle measurement

`measure-idle.py` measures the rendered PNG result against Tim's S46 cast-idle targets. It uses Python, NumPy, and Pillow. It does not inspect a rig or run the game.

## Input

Use either:

1. A horizontal PNG strip plus its `sheets.json` record.
2. A directory containing one same-size PNG per frame. Filenames sort into playback order.

The alpha silhouette uses `alpha > 0.5`. For a strip, the tool validates the declared cell height, cell width, and frame count before measuring it.

### Horizontal strip

```bash
python tools/s46/measure-idle.py \
  output/spine-s41/cyan/sheets/idle-side.png \
  --manifest output/spine-s41/cyan/sheets/sheets.json \
  --record idle-side \
  --output-json output/idle-side.measurement.json \
  --output-md output/idle-side.measurement.md
```

### Frame directory

```bash
python tools/s46/measure-idle.py output/idle-side-frames \
  --fps 30 \
  --scale 2.5 \
  --ground-row 130 \
  --figure cyan \
  --skin side
```

Without explicit output paths, the tool writes `<input>.measurement.json` and `<input>.measurement.md`. Exit code 0 means PASS, 1 means a measured target failed, and 2 means the input or command was invalid.

## Optional masks and chain tracks

`--eye-mask <path>` accepts a matching strip or frame directory. Every mask pixel with alpha above 0.5 is excluded from the matte L* result. Without a mask, the tool reports and uses this heuristic: exclude pixels only when L* is above 90 and sRGB saturation is above 0.20. A neutral white specular peak remains measurable.

`--chain-mask <path>` accepts a flat-color ID render. Give each segment one exact RGB color throughout the loop. The tool sorts segments from top to bottom, measures each centroid, and reports phase delay and amplitude ratio against the segment above. The first segment uses the hip signal as its parent.

If no ID render exists, `--chain-bands 6` divides the bottom 0–35% H, measured upward from one stable silhouette ground, into six horizontal bands. A supplied track counts as independently moving only when its fundamental fit is usable and its phase or amplitude differs from its parent. Six rigid bands therefore do not pass as a six-segment chain. The body-hip landmark defaults to `--hip-band 38,58`; the output states the selected band.

## Measurements

| Field | Meaning |
|---|---|
| `figure_height_px` | Maximum stable opaque silhouette height after rejecting upper height outliers. This is H, not the cell height. |
| `figure_height_board_px` | H divided by the declared source scale. |
| `declared_period_s` | `loop_seconds` from the sheet record, or cells divided by FPS. |
| `measured_period_s` | First strong repeat in the mean-removed lower-body horizontal-centroid autocorrelation. |
| `period_error_ms` | Absolute difference between declared and measured periods. |
| `hip_amplitude_source_px`, `hip_amplitude_board_px`, `hip_amplitude_percent` | Alpha-weighted horizontal-centroid half-range in the body band (default 38–58% H upward from ground), in source pixels, board pixels, and percent H. |
| `head_amplitude_source_px`, `head_amplitude_board_px`, `head_amplitude_percent` | Upper 30% horizontal-centroid half-range in source pixels, board pixels, and percent H. |
| `head_lag_ms` | Fundamental phase offset. Positive means the head follows the hips. |
| `head_lag_correlation_quality` | Fundamental-fit quality from 0 to 1. |
| `head_lag_fit_error` | Normalized RMS residual of the hip and head fundamental fits. Lower is better. |
| `chain_segment_count` | Number of supplied tracks with measurable motion distinct from the track above. |
| `chain_phase_delays_ms` | Per-segment fundamental delay against the segment above. |
| `chain_amplitude_ratios` | Per-segment amplitude divided by the amplitude above. Values below 1 show damping. |
| `max_landmark_step_source_px`, `max_landmark_step_board_px`, `max_landmark_step_percent` | Largest adjacent-frame centroid displacement among hip, head, and supplied chain tracks in all three units. |
| `max_silhouette_step_source_px`, `max_silhouette_step_board_px`, `max_silhouette_step_percent` | Separate pixel-quantized diagnostic: largest symmetric Hausdorff distance between adjacent binary alpha>0.5 boundary pixels. It is not used for the verdict because one source pixel is already about 0.89% H on this delivery. |
| `matte_Lstar_max` | Highest CIELAB L* after the stated eye/emissive exclusion. |
| `matte_Lstar_p99_9` | 99.9th percentile of the same matte pixels. |
| `full_opaque_Lstar_max` | Diagnostic maximum before eye/emissive exclusion. |
| `pixels_below_ground_row` | Opaque pixels strictly below the declared source-pixel ground row across all frames. |
| `loop_seam_error_percent` | Frame 0 versus last-frame silhouette-centroid distance divided by H. A loop must not append a duplicate closing frame. |

The verdict checks period 1.70 +/- 0.15 s, declared/measured error at most 150 ms, body-hip 2.7 +/- 0.5% H, head 1.5 +/- 0.4% H, positive head lag 100 to 150 ms, at least six independent chain segments, the subpixel alpha-centroid landmark step below 0.5% H, matte L* below 85, zero pixels below ground, and seam error below 0.5% H. Hem-band-1 lag versus the body hip is reported separately as information (expected roughly 50–110 ms).

## Reproduce the proof fixtures

```bash
python tools/s46/measure-idle.py \
  --make-synthetic-fixtures tools/s46/fixtures

python tools/s46/measure-idle.py tools/s46/fixtures/known-pass.png \
  --manifest tools/s46/fixtures/fixtures.json --record known-pass \
  --chain-mask tools/s46/fixtures/known-pass-chain.png
```

The fixture set contains a measured 1.7 s pass, the same motion with an injected 0.8% H one-frame translation, and the same pass with a neutral bright spot. The latter two controls must fail the step and matte-L* checks, respectively.
