# SN1 rim r2 (t15): local hot contact edge instead of an even orange outline. game-asset-generator, claude-opus-5-5, 2026-10-02

Ruling: soften the even orange outline. The hot edge should only be where the stone meets the lava: hotter on the
lava-facing/lower side and where the stone dips, broken and irregular, absent where it rises. Keep the dark form.
No paid generation, no js/html, no commit, manifest untouched (md5 3c79f074... before and after the swap).

## What changed
1. **Blender re-render** (scene `env_world_zone1`, rebuilt from `blender-stone/build_sn1.py`). All 24 frames x 4 passes.
   The three r1 passes came back bit-identical: f00/f13 key, f00 fill, every waterline, max |diff| 0.0; copies kept in
   `r1-passes-ref/`.
   The new 4th pass `zprox` = exp(-z_world / 2.5 px), an emission from Geometry Position. It marks the stone surface that is
   close to the lava.
2. **Stone layer** (`post_sn1_r2.py`). r1's uniform silhouette-edge warm rim (`edge_w`) is removed. Warmth now comes only from
   `zprox` and the existing lava-fill pass: the low/dipping band warms, the rising top edge keeps the dark stone colour.
   Body median L* is unchanged in all 24 frames (max |change| 0.00, range 20.0-20.8).
3. **Ring layer**: the dark contact core is kept (south-weighted, north minimum 0.10). The hot meniscus is now a LOCAL edge.
   Its strength, width (sigma 0.55-1.0 px) and colour (#fe7204 -> #ff980c core only above I 0.45) follow
   I(angle, frame) = 1.5 x south^1.2 x (0.72 + 0.50 x dip) x (0.85 + 0.30 x sunk) x broken(angle).
   - south: the lava-facing side; the north waterline is hidden behind the body.
   - dip: this frame's tilt pressing that side into the lava (Euler XYZ, small angle, r 16 px).
   - sunk: this frame's bob depth.
   - broken: a smoothstep of a fixed 3/5/11-lobe pattern in the stone's own angle. The stone has no yaw, so it rides with
     the stone.
   I depends only on frame f's own pose, so every index stands alone and needs no blending between frames.

## Numbers (`NUMBERS_r2.json`, shipped worktree files over the untouched plate)
- **Perimeter contact edge**: max dL* vs lava in a 0.5-3.5 px band, 36 bins of 10 deg, quartiles q0/q25/q50/q75/q100.
  - BEFORE f00: -9.4 / +5.9 / +11.2 / +15.3 / +17.6, with 81 % of bins more than 3 L* above the lava. That is the even outline.
  - AFTER f00: -11.4 / -2.8 / -0.4 / 0.0 / +4.7, 6 % of bins above +3.
  - AFTER f03 (max tilt): -11.4 / -3.3 / -0.4 / 0.0 / +3.9.
  - AFTER f18 (lowest bob): -11.0 / -5.5 / -0.4 / 0.0 / +4.7.
  - Hot-channel G quartiles: BEFORE 104 / 135 / 145 (q25 / q50 / q75), AFTER 49 / 63 / 81, max 116-121.
  - The lowest quartile is now lava-coloured or darker (the contact core); the hot spots sit on the south / south-west.
    Chart: `PERIMETER_PROFILE.png`. Per-bin L*, G and hue are in the JSON.
- **Wrap 23 -> 0** (mean |diff|, premultiplied RGB / alpha):
  - stone 0.718 / 1.98 vs interior steps mean 0.362 / 0.93, max 0.702 / 1.86;
  - ring 0.554 / 1.41 vs mean 0.226 / 0.62, max 0.501 / 1.28.
  The motion is periodic (frame 24 = frame 0). 23 -> 0 is one ordinary step on the steepest part of the bob curve,
  1.02-1.10x the largest interior step. No pop.
- **Body opaque**: the minimum alpha 2 px inside the edge is 255 in all 24 frames.
- **Ring matches stone**: the bottom row of the ring's dark core sits 3.0 px below the stone's bottom edge in ALL 24 frames
  (range 0.0). The control pairs ring(f) with stone(f+12): 5.0 / 1.0 / 5.0 / 1.0 px, so the metric does detect a mismatch.
  The alpha-centroid offset now moves 1.1 / 2.0 px, by design, because the rim strength follows the pose; it is info only.
- **Halo**: no bright halo. The 4-6 px band mean is -0.46 L*. Beyond 6 px the max |dL*| is 3.5, from the tail of the dark
  south contact fade (r1: 2.75).

## Files
- Worktree `assets/env-world/zone1/`:
  - `layers/SN1-frames/frame_00..23.png` and `layers/SN1-ring-frames/ring_00..23.png` replaced in place, same names, 72x64 RGBA.
  - `_prev-sn1/` holds the r1 SN1-frames, SN1-ring-frames and zone1-stones.blend.
  - `blender/zone1-stones.blend` is a new copy (save_as_mainfile copy=True) with the SN1_zprox material; the live user
    session is unsaved and unchanged.
- Evidence (here): `BEFORE_AFTER_x0.49.png`, `BEFORE_AFTER_x1.77.png`, `BEFORE_AFTER_x3.png` (rest f00, max tilt f03,
  lowest bob f18), `PERIMETER_PROFILE.png`, `QUICK_strip_x3_before-top_after-bottom.png` (f0/3/9/15/18), `NUMBERS_r2.json`,
  `frames_r2/` (byte-identical to the worktree files), `post_sn1_r2.py`, `qa_r2.py`.
- Re-run: in Blender exec `../blender-stone/build_sn1.py` + `render_sn1.py`, then `python post_sn1_r2.py`, copy `frames_r2/*`
  into the worktree, then `python qa_r2.py`.

## Open risks
- Taste: the hot edge is now subtle. At x0.49 SN1 reads as a dark stone with a warm foot, no ring. If artotty or the user
  wants a bit more contact glow, raise I_gain (1.5 -> 1.8); it only scales the local edge.
- The painted neighbours in P03 (e.g. the NW stone) still carry fuller rims. SN1 is now deliberately quieter than them.
- Nobody has watched it moving in-engine.
