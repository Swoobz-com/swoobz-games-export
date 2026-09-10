# `cast-config.json` — the one file all six S41 rigs read

Written 2026-09-09 (S42), the day Tim approved **cyan** as the rig and chose the ORIGINAL body.
**Revised 2026-09-10 (S44) — the smoothness round**: 30 fps / 2× bake, the `curves` block (wave lag,
eye drag, bob-reversal squash, ease-out, `move_in` / `move_out`), the `contrast` gate, Tim's hover 3 /
bob ±2 for the full ghosts, violet's +12 L*.
Law of record: `docs/RIG-S41-BRIEF.md` (Tim, verbatim) + HANDOFF 🟪 SESSION 44. Recipe: `docs/SPINE-S40-RECIPE.md`.

**The rule.** Every number that shapes a rig lives here, once. No number defined here may also
appear as a literal in a `_build.py`. Building a ghost is one line — `FIGURE = '<name>'` — plus its
own `parts.json`; the brows, the darts and the jerk switch on from the figure block (`has_brows`,
`dart`, `jerk`). Since S44 cyan's and violet's `_build.py` / `_deliver.py` / `_gates.py` /
`_contrast.py` are byte-identical apart from that line.

---

## Shape

```
{
  "defaults": { ...every field below... },
  "figures": {
    "cyan":   { ...overrides + character... },
    "violet": ..., "pink": ..., "white": ..., "thief": ..., "warden": ...
  }
}
```

Resolution is `defaults` merged with `figures[FIGURE]`, **one level deep per block**: a figure that
overrides `lids` or `curves` supplies a dict that is merged key-by-key onto the default block, so
violet can change `wave_lag_ms` without restating the squash. Anything deeper is replaced wholesale.

```python
F = _merge(CFG['defaults'], CFG['figures'][FIGURE])
```

Keys that start with `_` are notes for humans; the scripts never read them.

---

## Fields

### scale

| field | meaning |
|---|---|
| `rig_archetype` | `ghost` (hover + bottom-wave, no feet), `biped` (thief), `biped-heavy` (warden). The four ghosts share `_build.py`; the other two do not. |
| `board_px` | the figure's height on the board. Ghosts and thief 45, warden 58. |
| `rig_px` | the same height in rig units = `2 × board_px`. **1 rig px = 0.5 board px, everywhere.** |
| `tile_board_px` | 27.5. One tile. `move` is defined as exactly 2 tiles per loop. |

### the hover and the bob (brief §3, Tim S44)

| field | meaning |
|---|---|
| `hover_mean_rig_px` | the `hover` bone's setup y. **A MEAN, not a floor** — "ze zweven 3 px daarboven" with t=0 at the mean pose. **6.0 rig = 3.0 board for every ghost** (S44: violet's S42 override of 9.0 is gone). |
| `bob_amp_rig_px` | the vertical bob AMPLITUDE in rig px. **S44: a full ghost is 4.0 (= ±2 board px)**; **cyan keeps its approved half-bob 3.0** (±1.5 board). |
| `bob_cycles_per_idle` | 1 for everyone, **2 for violet** ("bob dubbel zo snel"). |
| `bob_cycles_per_move` | cycles per 0.8 s move loop; falls back to `2 × bob_cycles_per_idle`. Violet sets it to 2 so its move does not run 4. |

The hard rule the bob must respect is the OTHER one in §1: **nothing below the ground line**, gated
on the rendered alpha (`_gates.py` on the 8× frames, `_deliver.py` on the shipped sheets), not on
the keys. With hover 6 and bob 4 the hem trough of a full ghost is bob 4 + wave 2 = 6 = ON the
line before the mesh skirt — see `figures.violet.wave_amp_rig_px` for what the render actually says.

### the bottom-wave

| field | meaning |
|---|---|
| `wave_amp_rig_px` | hem amplitude of the three control bones. 2.0 = 1 board px. The brief gives the wave no number. **Violet: measured on the render at 2.0 — the lowest alpha ≥ 1 row of the 30 idle cells sits +0.153 rig ABOVE the lane (cell 26), move-front +0.278 (cell 9), ground row empty on every sheet — so 2.0 stays** (the 1.4 written earlier in S44 was a predictor-based cut, reverted). |
| `wave_amp_power_rig_px` | the smaller amplitude `power` uses (1.5). |
| `wave_cycles` | cycles per clip: `idle` 1, `move` 3, `power` 1. |
| `wave_phases_deg` | `[120, 0, -120]`. They sum to zero at every t, so the hem's MEAN sits on the bob whatever the lag. |
| `wave_control_x_rig_px` | **per figure**: the x of `wave-1/2/3`, measured off that figure's own hem. |

### the body squash — read the warning

| field | meaning |
|---|---|
| `squash.x` | body `scaleX` amplitude of the idle BREATH. 0.02. |
| `squash.y` | body `scaleY` amplitude of the breath. **0.0, and it must stay 0.** |

`body` sits ON the hem (S40 recipe §2) so scaleY can never lift the hem off the floor. The price:
**any scaleY multiplies the whole `rig_px` and moves the CROWN by `rig_px × (scale − 1)`**. The
S44 reversal squash (`curves.bob_reversal_squash`) is the ONE deliberate scaleY, on two cells per
reversal, and its crown dip (3.6 rig) is measured and reported separately from the head-top law.

### the lean (brief §3: "een lean van 6° in de bewegingsrichting")

| field | meaning |
|---|---|
| `lean.side` | −6.0. Spine + is CCW and the side skin faces +x, so leaning forward is negative. |
| `lean.front` / `lean.back` | 0.0 — `move-front` / `move-back` are lean-free. |
| `lean.comp_ty` | 3.6 rig px of lift applied WHILE leaning at 6°. `move_in` / `move_out` scale it with the angle (3° → 1.8, 8° → 4.8). |
| `lean.pivot_rig_px` | 45.0 — the `lean` bone at MID-figure. |

### the lids

| field | meaning |
|---|---|
| `lids.idle` | `[0.40, 0.60]` — the droop RANGE of lid `scaleY`, mean 0.50 at t=0. |
| `lids.move` | `[0.45, 0.55]`. |
| `lids.power` / `lids.spot` | `"hidden"` — eyes OPEN in the bang, attachments keyed to `null`. |
| `lids.blink` | `[0.70, 1.00, 0.85]` — the three RENDERED cells. |
| `lids.blink_return` | 0.50. `lids.blink_ms` 120 (warden 300). |

Lids hang off `face`, or off the EYE bones when the figure has `dart` (violet): a lid left on `face`
would slide off a darting eye.

### clip lengths and sampling

| field | meaning |
|---|---|
| `idle_loop_s` | 1.000, exactly. |
| `move_loop_s` | 0.800 — **defined as 2 tiles of travel**. |
| `keys_per_second` | **60 (S44; replaces `keys_per_loop 24`).** Keys per loop = `round(D × 60)`: idle 60, move 48, power 24 — exactly 2 keys per 30 fps cell on every loop, so the eased shapes are sampled ON the cells. Sparse timelines (darts, jerk, brow lift, move_in/out) carry real Bezier control points instead. |
| `power` | `hz` 10, `loop_s` 0.4, `pupil` 0.6, `mouth` `[1.35, 1.45]`, tremble 1.5 / 0.8 rig, y phase 1.9 rad. Unchanged by S44 (no lag, no drag, no squash). |
| `turn` | `s` 0.12, `squash` `[0.92, 1.06]`. Unchanged. |
| `mouth_sigh` | mouth `scaleX ±0.06`, `scaleY ±0.18`. Unchanged. |

### `curves` — the S44 block (Tim's smoothness round, constants)

| field | default | cyan | violet | meaning |
|---|---|---|---|---|
| `wave_lag_ms` | 90 | **100** | **80** | the three wave bones run `sin(2π·cycles·(t − lag)/D + phase)`: the whole hem ripple runs `lag` behind the bob. Their sum at t=0 is still 0 (individually they never were: ±0.866·amp before, `[1.99, −1.18, −0.81]` cyan / `[2.0, −0.96, −1.04]` violet after). Measured on the 8× pixels: cyan 101.7 ms, violet 80.5 ms. |
| `eye_drag_ms` | 50 | **60** | **40** | `face.translateY = bob(t − d) − bob(t)` with its t=0 value subtracted, so t=0 stays the mean pose. Price: the face rides a constant `−bob(−d) = A·sin(2π·c·d/D)` above its setup y over the loop — cyan 1.10 rig, violet 1.93 (the measured loop-means are 0.74 / 1.61 because the squash cells pull the face down by 0.04 × its height, and violet's hop lifts it). `bob` is the pure sinusoid; violet's jerk hop moves the face rigidly (a dragged hop would cancel the brow lift for one cell). Measured: cyan 60.1 ms, violet 39.9 ms. |
| `bob_reversal_squash` | `{scale_x 1.04, scale_y 0.96, frames 2}` | — | — | at every bob direction change (peaks AND troughs) the body is 1.04 / 0.96 on the `frames` rendered cells nearest the reversal (`k0 = floor(t_rev × fps)`, cells k0..k0+1), with a one-cell smoothstep ramp either side; pivot = the body bone at the hem; it multiplies the breath. Cells: cyan idle 7-8 / 22-23, violet idle 3-4 / 11-12 / 18-19 / 26-27, move (both) 3-4 / 9-10 / 15-16 / 21-22. **Crown dip = `rig_px × 0.04` = 3.6 rig = 1.8 board** on those cells — measured 3.61-3.64 cyan, 3.55-3.65 violet — reported separately from the head-top law, which is checked as the per-cell residual `crown − (setup + bob(t))` on the other cells (0.030 / 0.036 rig). Idle width goes 46 → 48 board px (1.745 tiles) on those cells. |
| `ease_out` / `ease_out_bezier` | true / `[0, 0.7, 0.3, 1]` | | | the normalised ease-out `(x1,y1,x2,y2)` every discrete action is keyed with — violet's darts, jerk hop, brow lift, `move_in` / `move_out`. Written to the JSON as Spine 4.x ABSOLUTE control points (`cx` = time, `cy` = value); holds are flat linear segments; **nothing is `stepped` any more**. |
| `move_in` | `{cells 3, lean_back_deg 3, scale_x 1.03, scale_y 0.97}` | | | 3 cells @ 30 fps = 0.100 s, NOT a loop, one per skin. Cell 0 = the idle pose (the handoff), cell 1 = the anticipation (side: lean +3° AWAY from travel, comp 1.8; every skin: body 1.03/0.97 about the hem), cell 2 = eased toward the move pose; the key at 0.100 s IS the move pose (lean −6, comp 3.6, wave bones at move's t=0 values). The wave bones blend from idle's t=0 values to move's inside the clip so the lagged hem never pops at the handoff; lids stay on at 0.50. front/back: no lean, the squash only. |
| `move_out` | `{cells 3, overshoot_deg 2, scale_x_frontback 1.03, scale_y_frontback 0.97}` | | | move pose → braking overshoot at cell 1 (side: lean −8°, comp 4.8) → eased toward the idle pose (key at 0.100 s). **Deviation, flagged:** front/back cannot show a Z-lean, so their braking is the anticipation squash reused as a settle — otherwise those two clips would be three identical cells. |

### `contrast` — Tim S44: "every figure ≥ 2,0 against lane stone, ghosts included"

| field | meaning |
|---|---|
| `min_ratio_vs_lane_stone` | 2.0. |
| `lane_stone_reference` | `rgb [107.3, 63.2, 79.5]`, L* 32.5 — the posed plate under CYAN in `output/verify-s42/r4-violet-visibility.txt` / VERDICT-4 §4. **This is the LIGHTER of the verifier's two posed plates, deliberately** (the S44 brief said "the darker"): every ghost is lighter than both stones, so the darker stone gives the HIGHER ratio and the easier test (violet +0 L* read 1.77 on it, 1.36 on cyan's); a floor that must hold on any lane stone is gated on the lighter one, which is also the plate the verifier calibrated the +12 L* against. |
| `lane_stone_reference_darker` | `rgb [91.4, 44.3, 65.0]`, L* 25.1 — the plate under violet. Reported by `_contrast.py`, not gated. |
| `formula` / `measured_on` | WCAG 2.1 relative-luminance ratio (the 6a formula of `_qa-player-art.mjs`) of the mean ink of the alpha-255 pixels of idle-front cell 0 **of the shipped 2× sheet** (`cell_px`, not the board-px `cell` — the first S44 run cropped half a ghost and read 1.94). |
| `gate_script` | `_contrast.py` per figure, exit 1 on FAIL, writes `_contrast.json`. **Cyan 2.279 (2.964 on the darker), violet 2.042 (2.657; 2.117 on the BOX 1× cell).** |

### render / sheet policy

| field | meaning |
|---|---|
| `fps` | the TRUE fps per clip, recorded per sheet. **S44 bake rule: `idle` 30 (30 cells), `move` 30 (24 cells), `power` 30 (12), `move_in` / `move_out` 30 (3 = 100 ms); `turn` / `blink` 25 (3 cells over 120 ms).** Violet's S42 `idle: 16` sampling fix is subsumed (30 fps puts its 2 Hz peaks between cells 3-4 with sin 0.9945). **Tim wrote "move 40 cellen": 40 cells over the 0.8 s loop is 50 fps, not 30 — shipped at 30 fps = 24 cells; the 50 fps / 40-cell bake of the three move clips sits beside it in `sheets-move50/` (see `sheet.move50_variant`), same cell, same root, so Tim can pick.** |
| `sheet.scale` | **2 (S44)**: sheets bake at 2× board px, 1 sheet px = 1 rig px. `cell` / `root_in_cell` stay in BOARD px; the shipped cell is `cell × scale`. |
| `sheet.cell` / `sheet.root_in_cell` | `[60, 56]` / `[30, 52]` board px (cyan) → **120 × 112, root (60, 104)** at 2×; violet `[60, 62]` / `[30, 58]` → **120 × 124, root (60, 116)**. One camera for every clip and skin. |
| `sheet.ground_row` | the root row IS the lane ground line (row 104 / 116 at 2×). Rows below it stay in the cell so a violation is visible, not cropped away. |
| `sheet.render_scale` / `sheet.canvas` | 8 and `[960, 960]` (violet `[960, 1024]`), with `fitSetupPose`. |
| `sheet.resample` | `BOX`. Never LANCZOS (its negative lobes throw an alpha skirt ~1.8 board px past the silhouette). |
| `sheet.sheet_name_overrides` | `"anim\|skin": "sheetname"`; S44 adds the six `move_in-*` / `move_out-*` names. |
| `sheet.move50_variant` | `{fps 50, folder "sheets-move50"}` — the optional 40-cell move bake. |

`sheets/sheets.json` per sheet (S44 fields): `scale`, `cell_px`, `root_in_cell_px`, `ground_row_px`
(sheet px) AND `cell`, `root_in_cell`, `ground_line_row` (board px); `cells`, `sheet_fps`, `loop`,
`loop_seconds`; `max_width_px` / `max_width_board_px` / `max_width_tiles`; `rows_below_ground_alpha1`
(must be 0), `ground_row_empty_alpha1` (must be true), `clearance_board_px_alpha1/32` (= rows from the
ground row to the lowest inked row ÷ scale — it counts the inked row, so it is the 8× number rounded UP
to the next half board px), and `at_1x` (the same on the BOX 1× cell). **The engine must read the
cell from `sheets.json`, divide by `scale`, blit with imageSmoothing on and cache the sprite at base size.**

### skins and the body layer

| field | meaning |
|---|---|
| `body.attachment_path` / `body.inpainted` | as S42. |
| `skin_side.*` | as S42 (cyan slide 3.5 + leads 2.5 / 6; violet slide 3.8, leads 0). |
| `mesh` | 12 × 6 grid, triangles independent and grown 0.25 rig px (gotcha G). |

### clips and the render matrix

`clips` is the animation list — **13 since S44**: `idle blink move move-front move-back turn power
move_in move_in-front move_in-back move_out move_out-front move_out-back`; `render_matrix` the
`[anim, skin]` pairs that become sheets — **20** for a ghost. `_deliver.py` aborts unless `_seq/`
holds exactly that many sequences.

---

## Per-figure blocks (brief §3)

| figure | status | S44 |
|---|---|---|
| **cyan** | **APPROVED, re-baked S44** | bob 3.0 stays; `curves` 100 / 60 ms; all 13 gates green (`cyan/_gates.json`). |
| **violet** | **built S42, Tim's S44 rulings applied** | hover 6.0, bob 4.0, wave 2.0 (measured), darts eased (`dart.ramp_cells` 2, `stepped` false), jerk on the `lean` bone (`jerk.rise_cells` 1, `settle_cells` 2, `frames` 2, `bone`), `curves` 80 / 40 ms, `fps.idle` 30, **`levels`: +12 L* on body AND hem** (the hem is the same body cut on its own layer; without it a 14 L* seam). Contrast 2.042. All 13 gates green. |
| pink / white / thief / warden | not built | inherit the S44 defaults; every `TODO` still `null`. Pink's brow pop and white's squash are eased actions — key them with `curves.ease_out_bezier`. |

Everything not in the brief is a `TODO` field with `null`, deliberately. **Do not invent numbers** —
measure them on the figure's own plate, or ask Tim.

---

## The gates (`_gates.py` per figure — the maker's own instrument, `_gates.json`)

idle exactly 1.000 s · t=0 mean pose (every t=0 key 0 / scale 1, frame-0 crown row == the setup
render) · hover bone 6.000 · nothing below the lane on the 8× frames (alpha ≥ 1, sub-pixel) AND on
every shipped sheet (0 rows below, ground row empty) · 32 px silhouette on every idle cell (one
component, no holes, bbox-aligned IoU vs cell 0 ≥ 0.85) · IoU setup-vs-tile ≥ 0.98 · every bone
timeline of every loop ends on its first value (`spine_close_loop` adds 0 bone keys; the 2 it reports
are the eyelid attachment duplicates) · blink 3 distinct cells · head-top = bob (per-cell residual
≤ 0.3 rig; squash dip and jerk hop reported separately) · wave lag and eye drag within 10 ms of the
config, measured on the pixels (hem-centre − crown, and the pupils' centroid from an isolation render
`_iso-pupils.json` → `_iso/`) · contrast ≥ 2.0.

## Two standing laws that are not numbers

1. **No colour, alpha or tint keys anywhere in a rig.** Tint, lava bounce and rim dimming are ENGINE layers.
2. **t = 0 is the mean pose on every loop.** The reduced-motion frame, the pin frame, the frame the
   sheet root is measured from. `spine_close_loop` must report **0 bone keys added** (its 2 are the
   eyelid `attachment` duplicates). The S44 curves keep it: the wave sum, the face drag, the hop,
   the darts, the brow lift and the squash are all 0 / scale 1 at t = 0.
