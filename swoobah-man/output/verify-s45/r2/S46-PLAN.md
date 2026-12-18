# S46 PLAN — cast-idle naar reference-kwaliteit

Delivery target:

`C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man\output\verify-s45\r2\S46-PLAN.md`

## 0. Scope and non-negotiable gates

S45 must be closed before S46 starts. S46 is an animation-quality pass, not a cast redesign. Do not change the S38 cast, character identities, roster, approved silhouettes, or approved skin artwork. The only permitted changes are:

- new S41-compatible motion authoring;
- new rendered PNG sheets;
- the source scale change from the current 2× source to the required 2.5× source;
- the presentation-layer transition crossfade;
- measurement and comparison artifacts.

Source: `C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man\HANDOFF.md:233-250`.

Tim’s reference-quality target is:

- idle period approximately 1.7 seconds;
- hips or lower-body weight shift sideways by 2.7% of figure height;
- torso follows the hips;
- head moves 1.5% of figure height and lags by 100–150 ms;
- secondary motion is a chain of at least six segments with follow-through and damping;
- approximately ±3–5° axis rotation;
- for 2D, axis rotation is faked with face `scaleX` and rim asymmetry;
- maximum per-frame movement below 0.5% of figure height;
- matte material with no specular peak above L* 85;
- idle rendered at 30 fps;
- move and short actions rendered at 60 fps;
- source scale 2.5×;
- cyan is built first, compared beside the reference in the same GIF format at 4×, and accompanied by a 60 fps browser recording;
- the remaining figures wait for Tim’s approval.

Source: `C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man\HANDOFF.md:233-250`.

The fox reference video remains unverified. The file at:

`C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man\input\motion and art\motion and art-1.mp4`

must not be treated as the fox reference until its identity and frames are confirmed.

## 1. Exact S41 idle sheet contract

### 1.1 Authoring and installation locations

The builder writes source sheets under:

`C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man\output\spine-s41\<figure>\sheets\`

The installer copies the PNG sheets into:

`C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man\assets\cast-s41\<figure>\`

and writes the normalized manifest to:

`C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man\assets\cast-s41\manifest.json`

Sources:

- `C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man\tools\s41\cast-s41-install.py:4-8`
- `C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man\tools\s41\cast-s41-install.py:176-238`

The shipping engine does not run a Spine runtime. Spine or Blender is an authoring source; the runtime consumes rendered PNG strips and the manifest.

Source: `C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man\js\castset-s41.js:39-42,77-153`.

### 1.2 Required idle files

For cyan, the idle must provide three horizontal strips:

```text
idle-front.png
idle-side.png
idle-back.png
```

The manifest records them as:

```text
anim: "idle"
skin: "front" | "side" | "back"
```

Left-facing movement continues to use the side sheet with a horizontal flip; it does not require a fourth idle sheet.

Source: `C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man\js\castset-s41.js:217-225`.

### 1.3 Cyan target geometry at 2.5×

The current cyan board-space contract is:

```text
board cell:       60 × 56
board root:       30 × 52
```

The current source is 2×:

```text
source cell:      120 × 112
source root:      60 × 104
scale:            2
```

Sources:

- `C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man\output\spine-s41\cyan\sheets\sheets.json:1-35`
- `C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man\output\spine-s41\cyan\sheets\sheets.json:153-190,199-244,245-284`

The S46 cyan source must use:

```text
scale:            2.5
source cell:      150 × 140
source root:      75 × 130
board cell:       60 × 56
board root:       30 × 52
ground row:       130 source pixels / 52 board pixels
```

The 2.5× source geometry follows directly from preserving the current 60×56 board cell and 30×52 board root while changing the source scale. The 2.5× source requirement and one-source-for-both-platforms ruling are in:

`C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man\HANDOFF.md:242-247`.

### 1.4 Required timing and cell count

The reference-quality default should be:

```text
cells:            51
fps:              30
loop:             true
loop_seconds:     1.7
```

Reason:

```text
51 cells ÷ 30 fps = 1.7 seconds
```

The PNG dimensions for each cyan idle strip are therefore:

```text
width:            51 × 150 = 7650 source pixels
height:           140 source pixels
```

The existing cyan sheet is:

```text
30 cells
30 fps
1.0 second
```

Source: `C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man\assets\cast-s41\manifest.json`, confirmed in the source sheet description at `C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man\output\spine-s41\cyan\sheets\sheets.json:153-284`.

The 51-cell value is the S46 execution default derived from Tim’s approximately 1.7-second target. If Tim approves a measured period other than exactly 1.7 seconds, the builder must change both fields coherently:

```text
cells = round(period_seconds × 30)
loop_seconds = cells ÷ 30
```

The builder must not ship a 51-cell sheet with a false duration, or a 30-cell sheet while claiming a 1.7-second baked loop.

Frame 0 is the phase-zero pose. Do not append a duplicate closing frame. The loop must wrap from the last sampled phase back to frame 0 without a visible position jump.

The current S41 close-loop gate reports that no additional bone keys were required for the existing cyan loop:

`C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man\output\spine-s41\cyan\_gates.json:366-388`.

### 1.5 Required authored and normalized fields

The source `sheets.json` record must contain the equivalent of:

```json
{
  "anim": "idle",
  "skin": "front",
  "cells": 51,
  "sheet_fps": 30,
  "loop": true,
  "loop_seconds": 1.7,
  "scale": 2.5,
  "cell_px": [150, 140],
  "root_in_cell_px": [75, 130],
  "cell": [60, 56],
  "root_in_cell": [30, 52],
  "ground_row_px": 130,
  "ground_line_row": 52
}
```

The same record is required for `side` and `back`.

The installer validates the PNG dimensions against:

```text
PNG width  = cells × cell_px[0]
PNG height = cell_px[1]
```

It derives or normalizes:

```text
file
anim
scale
cell / cell_board
root / root_board
frames
loop
loop_seconds
fps
source cell dimensions
source root position
```

Sources:

- `C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man\tools\s41\cast-s41-install.py:57-109`
- `C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man\tools\s41\cast-s41-install.py:110-134`
- `C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man\output\spine-s41\README-CAST-CONFIG.md:142-161`

The installer-generated checks must remain true:

- no pixels below the ground line;
- correct sheet width;
- correct source and board cell dimensions;
- correct root position;
- all cells have the declared dimensions;
- loop and duration agree;
- source scale is 2.5.

### 1.6 How the engine selects the idle

`castset-s41.js`:

1. fetches `assets/cast-s41/manifest.json`;
2. creates a loaded sheet record for every declared figure, clip, and skin;
3. resolves the requested figure and skin through `C.pick(fig, clip, skin)`;
4. maps facing:
   - down to `front`;
   - up to `back`;
   - right to `side`;
   - left to `side` plus horizontal flip;
5. calculates the frame from the manifest’s `fps`, `frames`, `loop`, and duration fields.

Sources:

- `C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man\js\castset-s41.js:77-153`
- `C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man\js\castset-s41.js:192-225`
- `C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man\js\castset-s41.js:229-277`

A new cyan idle should therefore preserve the existing semantic keys. No new hard-coded idle filename is required if the manifest continues to expose the standard `idle-front`, `idle-side`, and `idle-back` records.

## 2. Current cyan S41 rig

### 2.1 Current hierarchy

The current cyan JSON exposes this hierarchy:

```text
root
└── hover
    └── lean
        └── body
            └── wave-root
                ├── wave-1
                ├── wave-2
                └── wave-3
                    [face and facial controls are separate]
```

Facial and detail bones include:

```text
face
eye-L
pupil-L
lid-L
eye-R
pupil-R
lid-R
mouth
highlight
```

The cyan JSON bone declarations are at:

`C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man\output\spine-s41\cyan\cyan.json:13-116`.

### 2.2 Current wave-hem construction

The current hem is not a six-segment physics chain. It consists of:

- one `wave-root`;
- three wave controls: `wave-1`, `wave-2`, and `wave-3`;
- a weighted 12×6 bottom-wave mesh;
- the top mesh row fully weighted to `wave-root` to prevent a seam at the body;
- left, center, and right wave-control placement;
- phase offsets of approximately +120°, 0°, and −120°;
- one wave cycle per current idle loop;
- a measured delay behind the bob.

The current wave-bone declarations and animation timelines are in:

- `C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man\output\spine-s41\cyan\cyan.json:36-61`
- `C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man\output\spine-s41\cyan\cyan.json:18276-19270`

The current rig is therefore a three-control wave, not the six-or-more independently measured secondary-motion segments required by Tim.

### 2.3 Current cyan idle values

Current cyan idle:

```text
source scale:          2×
cells:                 30
fps:                   30
loop duration:         1.0 second
board cell:            60 × 56
board root:            30 × 52
hover setup:           6 rig pixels
bob amplitude:         3 rig pixels
wave amplitude:        2 rig pixels
wave lag:              100 ms configured
eye drag:              60 ms configured
```

Sources:

- `C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man\output\spine-s41\cyan\sheets\sheets.json:1-35`
- `C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man\output\spine-s41\cyan\sheets\sheets.json:153-284`

The existing gate measured:

```text
wave lag:              101.7 ms
eye drag:              60.1 ms
crown bob amplitude:   approximately 3.023 rig pixels
hem-centre amplitude:  approximately 1.838 rig pixels
```

Source: `C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man\output\spine-s41\cyan\_gates.json:476-495`.

The current contrast gate records cyan ink L* 55.09, but that is an ink-color measurement, not a proof that the maximum rendered body-material L* is below 85.

Source: `C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man\output\spine-s41\cyan\_gates.json:496-519`.

### 2.4 Delta against Tim’s reference

| Requirement | Current cyan | S46 requirement | Status |
|---|---:|---:|---|
| Idle period | 1.0 s | approximately 1.7 s | Fails reference target |
| Idle sampling | 30 fps | 30 fps | Passes |
| Source scale | 2× | 2.5× | Must change |
| Lower-body sideways amplitude | Not measured in current gate | 2.7% of figure height | Unverified |
| Head sideways amplitude | Not measured in current gate | 1.5% of figure height | Unverified |
| Head lag | Existing 60.1 ms pupil/crown drag | 100–150 ms lateral head lag | Current metric is not the required metric |
| Secondary chain | Three wave controls | At least six segments | Fails structural target |
| Follow-through/damping | Three phased controls with measured wave lag | Six-plus segment chain with measurable decay | Must be rebuilt and measured |
| Axis rotation | Existing lean/transition values; no verified idle ±3–5° axis treatment | Approximately ±3–5° | Unverified for idle |
| Maximum per-frame step | Not measured | Below 0.5% of figure height | Unverified |
| Material L* | Ink L* 55.09 | Maximum matte material below L* 85 | Unverified |
| Crossfade | One selected clip and one blit | Two cells with alpha for 100–150 ms | Missing |

The current rig is a valid S41 base, but it is not yet the S46 reference-quality idle.

## 3. Per-figure tool recommendation

### 3.1 Cyan ghost

Recommended tool: Spine 4.2, extending the existing cyan rig.

Reason:

- cyan already has an approved rig, weighted hem mesh, facial controls, skins, render path, gates, and manifest contract;
- preserving that rig minimizes the risk of changing the approved identity;
- the existing three-control hem can be replaced or extended by a six-plus-segment secondary chain while retaining the existing body, face, ground line, and sheet output;
- Spine is the shortest path to a controlled 30 fps idle bake and a repeatable PNG export;
- the runtime still receives PNG sheets, so this does not introduce a Spine runtime dependency.

Supporting sources:

- existing cyan hierarchy: `C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man\output\spine-s41\cyan\cyan.json:13-116`
- existing sheet pipeline: `C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man\tools\s41\cast-s41-install.py:4-8,73-134`
- rendered-sheet architecture: `C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man\js\castset-s41.js:105-153`
- motion and secondary-motion rationale: `C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man\docs\ALIVENESS-MARIO-PARTY.md:22-63`

Cyan build order:

1. Branch from the approved cyan S41 source.
2. Preserve the existing body, face, palette, root, ground line, and skin geometry.
3. Add or remodel the hem secondary motion into at least six measurable segments.
4. Author the approximately 1.7-second whole-body lateral weight shift.
5. Add the delayed head motion and 2D axis illusion.
6. Bake front, side, and back at 30 fps and 2.5×.
7. Run the PNG measurement instrument.
8. Correct the bake until the measured table is complete.
9. Produce the 4× comparison GIF and 60 fps browser capture.
10. Stop and obtain Tim’s approval before starting thief or warden.

### 3.2 Thief

Recommended tool: Blender for authoring, followed by the same rendered PNG-sheet contract.

Reason:

- thief is a biped-style character rather than the existing ghost-style deformable body;
- the current thief block is an unfinished `biped` archetype and must not inherit ghost motion defaults;
- a biped benefits from explicit hip, torso, head, cloak, and accessory hierarchy;
- Blender provides genuine 3D axis rotation and coherent secondary drag for a cloak, hood, or carried accessories;
- the existing Blender brief already describes bipedal character construction and Blender-to-sheet rendering;
- the approved thief skin and identity remain the source art; Blender is only the motion authoring route.

Supporting sources:

- Blender authoring rationale: `C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man\docs\BLENDER-3D-BRIEF.md:14-47`
- biped and model guidance: `C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man\docs\BLENDER-3D-BRIEF.md:148-206`
- Blender-to-sheet render path: `C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man\docs\BLENDER-3D-BRIEF.md:311-330`
- style and acceptance rules: `C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man\docs\BLENDER-3D-BRIEF.md:337-349`
- approved skin-material constraints: `C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man\assets\skins\README-SKINS.md:7-52`

Thief build order:

1. Wait for cyan approval.
2. Lock the existing thief identity and skin.
3. Build or clean the Blender biped rig without altering the cast design.
4. Author the same measurement targets: hip shift, head amplitude, head lag, chain count, step limit, and L*.
5. Render the S41-compatible front, side, and back idle strips.
6. Run the same measurement instrument.
7. Install only after the sheets pass the shared contract.

### 3.3 Warden

Recommended tool: Blender for authoring, followed by the same rendered PNG-sheet contract.

Reason:

- warden is the unfinished `biped-heavy` archetype;
- a heavy body and large cloak or trailing mass benefit from real 3D rotation, mass-aware drag, and physically coherent settling;
- forcing the warden into the cyan ghost’s three-control wave would reproduce the wrong motion family;
- Blender makes it possible to keep the approved warden silhouette while authoring a separate heavy-body motion profile;
- the final runtime contract remains identical: rendered PNG strips plus manifest.

Supporting sources:

- Blender model and rig concepts: `C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man\docs\BLENDER-3D-BRIEF.md:148-206`
- Blender render output: `C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man\docs\BLENDER-3D-BRIEF.md:311-330`
- material and style restrictions: `C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man\assets\skins\README-SKINS.md:24-52`
- current unfinished per-figure configuration: `C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man\output\spine-s41\cast-config.json` in the `warden` / `biped-heavy` block

Warden build order:

1. Wait for cyan approval; thief may be built first as the biped validation.
2. Lock the approved warden identity and skin.
3. Build the heavy biped rig in Blender.
4. Add the whole-body shift, delayed head, axis treatment, and heavy secondary chain.
5. Render and measure against the shared table.
6. Install only after contract and visual gates pass.

### 3.4 Overall estimated dispatch order

```text
1. Cyan ghost: Spine 4.2 extension and reference comparison
2. Tim approval gate
3. Thief: Blender biped idle
4. Warden: Blender heavy-biped idle
5. Shared engine crossfade verification
6. Full cast performance and cache verification
```

No pink or white build is added to this S46 dispatch plan, and no S38 cast change is proposed.

## 4. Measurement plan from rendered PNG sequences

### 4.1 Input

For each figure and each idle skin, the measurement job receives:

```text
idle-front frame 000..050 PNGs
idle-side  frame 000..050 PNGs
idle-back  frame 000..050 PNGs
```

For the cyan reference bake, the expected sequence is 51 frames at 30 fps if the 1.7-second default is retained.

The instrument must measure the rendered result, not only rig values. This is important because the current S41 gates prove render properties such as silhouette, ground clearance, and measured lag from output pixels rather than trusting configuration values.

Source: `C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man\output\spine-s41\cyan\_gates.json:341-388,476-535`.

### 4.2 Figure height

For every skin:

1. Build an alpha silhouette mask.
2. Exclude transparent fringe according to a declared alpha threshold.
3. Compute the stable figure-height baseline from the full loop, preferably the maximum stable opaque silhouette height.
4. Record the exact pixel height used as `H`.
5. Use the same `H` for all normalized motion percentages for that skin.

The report must distinguish:

```text
source-pixel measurements
board-pixel measurements
normalized percentage of figure height
```

Do not use the 140-pixel cell height as figure height. The figure height is the rendered character silhouette inside the cell.

### 4.3 Period

Measure the period from a repeatable whole-body signal, such as:

- hip or lower-body horizontal centroid;
- head horizontal centroid;
- crown or torso vertical centroid.

Procedure:

1. Extract the signal over all frames.
2. Remove its mean.
3. Estimate the fundamental period using autocorrelation or a sinusoidal fit.
4. Report both:
   - declared period from manifest;
   - measured period from rendered frames.
5. Fail the comparison if those disagree beyond the selected tolerance.

Output:

```text
declared_period_seconds
measured_period_seconds
period_error_ms
```

### 4.4 Hip amplitude

Use a hip or lower-body landmark mask. The preferred implementation is an auxiliary diagnostic render with a flat ID color for the lower-body region, because the cyan body material and hem may share similar colors.

For horizontal displacement:

```text
hip_amplitude_percent =
    100 × ((max(hip_x) - min(hip_x)) / 2) / H
```

Target:

```text
2.7% of figure height sideways
```

The report must include the front, side, and back values separately. The side view is the primary visual check; front and back ensure the motion is not accidentally becoming a camera or lane translation.

### 4.5 Head amplitude

Use the head or face landmark mask and measure its horizontal centroid.

```text
head_amplitude_percent =
    100 × ((max(head_x) - min(head_x)) / 2) / H
```

Target:

```text
1.5% of figure height
```

The existing 60.1 ms eye-drag measurement is not sufficient because it measures the current pupil/crown relationship and is not the required lateral head lag.

Source for the existing metric: `C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man\output\spine-s41\cyan\_gates.json:486-495`.

### 4.6 Head/hip lag

Let:

```text
h(t) = hip horizontal displacement
d(t) = head horizontal displacement
```

After removing means and fitting the same fundamental frequency, estimate the phase offset using either:

- cross-correlation; or
- the phase difference between sinusoidal fits.

Convert the frame offset to time:

```text
lag_ms = frame_offset × 1000 / fps
```

The sign convention must be explicit:

```text
positive lag = head follows hip
```

Target:

```text
100–150 ms
```

Report:

```text
lag_ms
correlation_quality
fit_error
```

### 4.7 Chain segment count

The measurement input must expose at least six independently trackable secondary-motion points or bands. For the cyan hem, the preferred route is an auxiliary per-segment ID render or six-plus landmark masks.

For each segment `i`, record:

```text
segment_index
centroid_x(t)
centroid_y(t)
amplitude
phase
phase_delay_from_parent
```

A chain passes the structural count only when at least six segments are independently measurable. Three control bones with a subdivided mesh do not automatically count as six independently controlled segments.

### 4.8 Follow-through and damping

For each chain segment:

1. Fit the fundamental motion.
2. Measure phase delay relative to its parent.
3. Measure amplitude.
4. Compare child amplitude to parent amplitude.

The report should show a sequence like:

```text
segment 1: phase 0 ms, amplitude A1
segment 2: phase +N ms, amplitude A2
segment 3: phase +N ms, amplitude A3
...
segment 6: phase +N ms, amplitude A6
```

The desired pattern is:

- positive phase delay down the chain;
- no instantaneous rigid lock across every segment;
- a visibly and numerically damped amplitude envelope;
- no explosive amplitude growth.

Tim supplied the requirement for follow-through and damping but not a numeric decay ratio. The instrument must report the ratios; Tim must approve the visual and measured envelope.

### 4.9 Maximum per-frame displacement

Use tracked landmarks and, separately, the opaque silhouette boundary.

For each tracked point:

```text
step_percent =
    100 × distance(point[t], point[t-1]) / H
```

Report:

```text
max_landmark_step_percent
max_silhouette_step_percent
frame_number_of_maximum
```

Target:

```text
maximum per-frame movement < 0.5% of figure height
```

Boundary-only measurements should be reported separately because anti-aliasing and mesh edges can create apparent single-pixel movement that is not equivalent to rigid landmark displacement.

### 4.10 L* maximum

Convert rendered RGB pixels to CIELAB. Use two masks:

1. matte-material mask excluding transparent fringe and emissive eye or accent pixels;
2. full opaque-pixel mask for diagnostic visibility.

Report:

```text
matte_material_Lstar_max
matte_material_Lstar_p99_9
full_opaque_Lstar_max
pixel_coordinates_of_maximum
```

Target:

```text
matte-material maximum L* < 85
```

The report must state whether eyes, rim accents, and emissive details were included or excluded. The existing ink L* value of 55.09 is not a substitute for this measurement.

Source for the existing, narrower ink measurement: `C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man\output\spine-s41\cyan\_gates.json:496-519`.

### 4.11 Measurement output

The instrument should write a machine-readable row and a human-readable table:

```text
figure
skin
frames
fps
declared_period_s
measured_period_s
figure_height_px
hip_amplitude_percent
head_amplitude_percent
head_lag_ms
chain_segment_count
chain_phase_delays_ms
chain_amplitude_ratios
max_landmark_step_percent
max_silhouette_step_percent
matte_Lstar_max
matte_Lstar_p99_9
verdict
```

The rendered PNG sequence is the evidence of record. Rig configuration values are supporting evidence only.

## 5. Engine crossfade requirement

### 5.1 Required behavior

Idle, move, and power transitions must crossfade over:

```text
100–150 ms
```

The implementation must draw two cells during the transition:

```text
outgoing cell alpha = 1 - u
incoming cell alpha = u
```

where `u` progresses from 0 to 1 over the selected transition duration.

A 125 ms default is a reasonable center value for implementation, but the accepted range remains 100–150 ms until Tim chooses the final value.

The crossfade belongs in the presentation layer. It must not alter round state, movement timing, action selection, S38 logic, or payout behavior.

### 5.2 Current hard-cut selection

`drawGhostS41` begins with idle and then selects exactly one clip by priority:

```text
if strike: power
else if sprint: move
else if spook: power
else if taunt: idle
else if turn: turn
else if leaving: move_out
else if entering: move_in
else if moving: move
```

Current selection location:

`C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man\js\xlplay.js:5493-5526`.

The selected clip then produces one frame:

`C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man\js\xlplay.js:5528-5559`.

The final render currently performs one base blit:

`C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man\js\xlplay.js:5588`.

The low-level blitter performs a single `drawImage` path and has no general two-cell alpha blend:

`C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man\js\xlplay.js:2063-2103`.

Existing movement timestamps are already recorded at:

- `C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man\js\xlplay.js:5030-5036`
- `C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man\js\xlplay.js:5100-5107`
- `C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man\js\xlplay.js:5117-5122`

Those timestamps currently drive one-shot clip selection, not a general alpha crossfade.

### 5.3 Important distinction

The existing `move_in` and `move_out` clips are three-frame, 30 fps, 0.1-second one-shots. They are animation clips, not equivalent to compositing the outgoing and incoming state with alpha.

The current transition metadata is documented in:

`C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man\output\spine-s41\cyan\sheets\sheets.json:44-56,429-450`.

The engine change must therefore add a presentation blend rather than merely relying on the existing one-shot clips.

## 6. Cyan-first dispatch plan

### Phase A: freeze and inspect

1. Confirm S45 is closed.
2. Snapshot the approved cyan S41 source.
3. Confirm the actual fox reference video with Tim or place the verified file in `input\reference\`.
4. Record the exact source and output dimensions before authoring.

### Phase B: author cyan

1. Extend the existing cyan Spine rig.
2. Preserve the approved body and face.
3. Add the six-plus-segment secondary chain.
4. Author the 1.7-second whole-body cycle.
5. Add lateral hip shift and delayed head response.
6. Add the 2D axis illusion through scaleX and rim asymmetry.
7. Bake 51 cells at 30 fps and 2.5×.
8. Export front, side, and back strips.

### Phase C: verify cyan

1. Run installer geometry checks.
2. Run the PNG measurement instrument.
3. Inspect all three skins.
4. Produce the same-format 4× comparison GIF beside Tim’s reference.
5. Produce a 60 fps browser recording.
6. Record every unverified or failed measurement explicitly.

### Phase D: approval gate

Stop after cyan. Do not start thief or warden until Tim approves the comparison.

### Phase E: remaining figures

After approval:

1. build thief in Blender;
2. measure and install thief;
3. build warden in Blender;
4. measure and install warden;
5. verify cache and desktop/phone behavior with the 2.5× source.

## 7. Open questions for Tim

1. Is the approximately 1.7-second target intended to be the baked sheet period, the engine playback period, or both? The proposed default is a 51-cell, 30 fps, 1.7-second baked loop.
2. What exact landmark definition should be used for “hip” and “head” when judging the 2.7% and 1.5% amplitudes?
3. Should figure height be the maximum opaque silhouette height, the stable body height excluding the hem, or another reference?
4. Does “at least six segments” mean six independently weighted/control segments, six measurable visual bands, or both?
5. Should the cyan face/rim treatment be judged only from the side view, or must front and back also show a measurable axis illusion?
6. Should emissive eyes or accent pixels be excluded from the L* 85 matte-material gate?
7. Should the crossfade use 100 ms, 125 ms, or 150 ms as the final production value?
8. When power interrupts move, should the power transition always crossfade from the currently visible move cell, or from the logical idle state?
9. Does Tim want the existing `move_in` and `move_out` one-shots retained underneath the new alpha crossfade?
10. Is the missing MP4 in `input\motion and art\motion and art-1.mp4` the fox reference, or should Tim provide the actual video in `input\reference\`?
11. Should move and short-action sheets be upgraded to 60 fps in this S46 pass, or should S46 deliver only the 30 fps idle while preserving the later 60 fps action work as a separate bake?
12. Does Tim approve the 2.5× cyan cell geometry of 150×140 with root 75×130, or should the figure be re-centered inside a different board-space root contract?

## 8. Definition of done

S46 cyan is ready for Tim review only when all of the following are true:

- S45 is closed.
- S38 cast and identities are unchanged.
- cyan uses 2.5× source sheets;
- idle is 30 fps;
- the declared cell count and duration agree;
- the default bake is 51 cells over approximately 1.7 seconds;
- front, side, and back strips install through the existing S41 installer;
- the manifest contains correct source and board geometry;
- hip amplitude is measured;
- head amplitude is measured;
- head lag is measured;
- at least six secondary-motion segments are measured;
- follow-through and damping are visible and reported;
- maximum per-frame movement is measured against the 0.5% limit;
- matte-material L* is measured against the 85 ceiling;
- the 100–150 ms two-cell alpha crossfade is implemented in the presentation layer;
- idle, move, and power no longer hard-cut visually;
- the same-format 4× comparison GIF exists;
- the 60 fps browser recording exists;
- all open questions and unverified items are clearly marked;
- Tim has approved cyan before thief or warden work begins.
