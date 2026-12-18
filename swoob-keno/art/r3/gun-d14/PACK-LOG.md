# PACK-LOG: art/r3/gun-d14 (plateotty, 2026-09-23)

Cap: $1.20 (Tim, 2026-09-23). Prices were checked with `get_pricing` before any call: flux-pro/v1/fill costs $0.05/MP, and nano-banana-pro and /edit cost $0.15/image.

| # | model | input | seed | cost (running) | result | verdict |
|---|---|---|---|---|---|---|
| 1 | fal-ai/flux-pro/v1/fill | `fill/fill_bl_in.png` (md5 a2ae55e8), 384² crop of d14 at x2 = 768², mask `fill_bl_mask.png` (4f027670) = carriage + 5 px, minus the occluder | 1401 | at most $0.05 (0.59 MP) ($0.05) | `fill/fill_bl_out_r1_rejected.png` | REJECT. It filled the mask silhouette with a miniature brick fort, a person and a plank. |
| 2 | fal-ai/flux-pro/v1/fill | `fill_br_in.png` (47c2457e), mask `fill_br_mask.png` (f4ab15c3), same prompt | 1402 | at most $0.05 ($0.10) | `fill/fill_br_out_r1_rejected.png` | REJECT. Same failure: a brick ring plus a wooden block in the carriage's shape. |
| - | opencv-contrib xphoto SHIFTMAP / FSR (local, $0) | same crops | - | $0 | scratch only | REJECT. Shiftmap copied parapet blocks into the floor, and FSR left a colour-bled blur. |
| 3 | fal-ai/nano-banana-pro/edit, 1K, 2:3 | `fill/edit_in_stack.png` (66704403): bl crop (51,1085,384,288) on top and br crop (2318,1086,384,288) below, x2 Lanczos | 2301 | $0.15 ($0.25) | `fill/edit_out_stack_r1.png` 848x1264 | ACCEPT for the base patches. Both carriages are removed and the flagstones continue. Only fill-mask pixels are used, after ECC affine registration (kept-area error 4.32 / 3.12 of 255) and a per-channel gain/offset match plus a harmonic log-RGB gain field pinned to the floor ring. Seam: PASS. |
| 4 | fal-ai/nano-banana-pro/edit, 1K, 2:3 | the same stack (same fal URL, no re-upload) | 2302 | $0.15 ($0.40) | `barrel/barrel_edit_out_r1.png` | ACCEPT as OPTION B only. The edit adds a stubby iron barrel in the trunnion notches, but it also re-drew the carriages 3.9-6.2° off axis. Only the barrel is cut (capsule-guided GrabCut on the registered edit, kept-area error 2.78 / 2.61) and laid over the ORIGINAL carriage. |

Prompts (verbatim):
- #1 and #2: "Empty stone tower platform floor: large worn grey-lavender flagstone paving slabs with thin dark joints, continuing the surrounding stone floor seamlessly, soft ambient shadow, stylized painterly 3D cartoon game art. The floor is bare: no cannon, no carriage, no wood, no wheels, no objects."
- #3: "This image contains two separate views stacked vertically (top half and bottom half). Each view shows the stone floor of a round castle tower with a small wooden cannon carriage on four wooden wheels standing on it. EDIT: remove the wooden carriage completely (the wooden body, the two round trunnion caps and all wheels) from BOTH views, and show the bare stone floor that was underneath it: continue the surrounding grey-lavender flagstone paving slabs and their thin joint lines naturally, with the same soft lighting and the same soft contact shadows at the foot of the parapet. Put nothing else in its place. KEEP EVERYTHING ELSE PIXEL-IDENTICAL: every parapet block, stone, plank, leaf, the water, all colours, the lighting direction, the camera angle, the framing and the scale must not change. Same soft painterly 3D cartoon game-art style. No new objects, no text."
- #4: "This image contains two separate views stacked vertically (top half and bottom half). Each view shows a small wooden cannon carriage on four wheels standing on the stone floor of a castle tower. The carriage has two round trunnion notches on top of its stepped side cheeks, but NO gun barrel. EDIT: add ONE short, stubby cast-iron cannon barrel to each carriage, lying in the two trunnion notches, aligned with the long axis of the carriage. TOP view: the barrel's muzzle points to the UPPER RIGHT, the round cascabel knob at the lower-left rear end. BOTTOM view: the muzzle points to the UPPER LEFT, the knob at the lower-right rear end. The barrel is dark charcoal-grey iron with a soft blue-grey rim highlight on its upper edge, a slightly flared muzzle ring, and it sticks out past the front of the carriage by about one third of the carriage length. Same soft painterly 3D cartoon game-art style and the same lighting from the upper right. KEEP EVERYTHING ELSE PIXEL-IDENTICAL: the carriage, wheels, floor, parapet stones, water, colours, camera angle, framing and scale must not change. No other new objects, no text."

Procedural (all $0): the carriage and occluder cuts, the wheel completion, the edge unmix, the fire burst, the additive core, the muzzle flash frames and the phone bastion crops.

Total spend: at most $0.40 of the $1.20 cap. That is 4 fal calls: 2 rejected, 2 accepted. The two flux calls are logged at their $0.05 upper bound; they are 0.59 MP each.

## Round 2 (plateotty, 2026-09-23, spec = output/artotty-s7/RULING-GUNS.md) - all r2 files under `r2/`

Price checked with `get_pricing` before the calls: fal-ai/nano-banana-pro $0.15/image (1K). Round-1 total carried: $0.40.

| # | model | input | seed | cost (running) | result | verdict |
|---|---|---|---|---|---|---|
| 5 | fal-ai/nano-banana-pro, 1K, 16:9 | text only, prompt `r2/gen/prompts_r2.md` #M | 1401 | $0.15 ($0.55) | `r2/gen/sheet_M_r1_seed1401.png` 1376x768 | see r2 verdict below |
| 6 | fal-ai/nano-banana-pro, 1K, 16:9 | text only, prompt `r2/gen/prompts_r2.md` #H | 1402 | $0.15 ($0.70) | `r2/gen/sheet_H_r1_seed1402.png` 1376x768 (2 rows x 3 frames, black dividers) | see r2 verdict below |

Round-2 verdicts (viewed full-res; numbers in r2/qa/numbers_fx_r2.json):
- #5 sheet M: ACCEPT. F1 (flame out of a forming puff) and F2 (smoke only) as asked. Two faults fixed at $0, not re-rolled: the sheet draws the frames on a -22 deg axis (rotated onto +x when slicing), and F0 is painted as a comet with the core LEADING, so F0 is mirrored (core at the mouth, tongues forward; its rim light flips to upper-left for 42 ms). F0 is scaled x0.58 so F1's tongue = 2.0x F0 (ruling); the painted ratio was 1.16.
- #6 sheet H: ACCEPT (top row; bottom row = unused alternate). F0 soot rim lower-left, F1 splinters + smoke, F2 smoke ring with an open centre + embers. F1 as painted also has an open centre: the shipped F1 tucks F0 (x0.59, 1.8x the hole radius) under the ring so the core still burns (fire_hit_1_open_* = the untouched frame).
- Keying: green-excess key, then known-foreground unmix (partial px take the nearest interior colour; alpha = projection onto F_in - K), then bleed-fill. The first pass left a 1 px olive rim on the soot (alpha model assumed G-max(R,B) = 18; soot is -38) - fixed. Shipped files: green spill 0.0 % on every frame, 0 green px over black and white.
- Barrel remap ($0): pass 1 = the ruling ramp (#5E3426/#955A47/#CE9577, bands #6E3F2E) + solved Lab trim - REJECTED on sight (flat salmon clay, rust patch from edit wood fragments). Pass 2 (shipped) = L* quantile transfer to d14's own barrels + d14's conditional a*b* x1.45 chroma; edit wood fragments (96-99 % over the original carriage) removed from the barrel layer. Darkening instead of chroma was tried (grid dl 0..-18): stone distance stays 11-15 while the d14 match degrades to 10-14, so not used.

Spend: round 2 = $0.30 (2 x nano-banana-pro 1K). Running total $0.70 of the $1.20 cap. No retries used; $0.50 unspent.

## Round 2, residual 4 (plateotty, 2026-09-23): revealed-floor L* fix, $0, no generation
- Spec: artotty RULING-GUNS.md, R2 residuals item 4. Script r2/patch/lfix_r2.py (re-runnable from r2/patch/pre-l-fix/); numbers in r2/patch/lfix_numbers.json.
- basepatch_r2_bl.png fb0e418be065c747fe19827d78340848 -> f855988ba4f3ebee8ffe74320e8f970b: revealed floor dL* vs local band +7.32 -> +0.15 (34 px), +8.83 -> +0.97 (38.9 px); seam 4.81/4.89 unchanged; rest composite unchanged (0 px).
- basepatch_r2_br.png 673a832cba9e33af95acdf6f6327c90f -> 2bc54278eacb59c646af86d38f532ea8: +4.79 -> -0.03 (34 px), +4.37 -> -1.03 (38.9 px); seam 4.18/3.99 unchanged; rest composite unchanged (0 px).
- Same names, sizes, offsets and alpha, so this is an in-place swap for rigotty. Spend this step: $0. Running total unchanged at $0.70 of $1.20.


## Round 2, v2fix (plateotty, 2026-09-23): gateotty VERIFY-gateotty-v2 items 1/3/4, $0, no generation
- Originals copied to r2/pre-v2fix/ first. Scripts and numbers are in r2/v2fix/; the detail and every number are in r2/QA-art-r2.md § v2fix.
- basepatch_r2_bl f855988b… -> f3116b8476c5f7806cd6b18799a5599a. basepatch_r2_br 2bc54278… -> 8a9b870142b88c5304f571fb0019a1fd.
  - Both are rebuilt from r2/patch/pre-l-fix; lfix's ragged footprint darkening is removed. Then -5 L*, footprint-only, 6 px ramp.
- bastion_bl_r2 6b9e2f55… -> 3f46bd8077c9ed3f23dedf50e19cf653: same -5 L* footprint grade.
- shadow_bl 9e169472… -> 3ab7dddd4c6e39d3e78fd6e7ebea221b. shadow_br 94e1ed74… -> fa29a92882f0ebb153dfdfc31eeeaca3. Top edge feathered.
- barrel_bl_alt_d14exact 45625db6… -> d66a0a415799e2d944df5e2bb70dd7d7: 4 flecks deleted.
- Rejected on sight:
  - Harmonic Lab tone-fill of the footprint: hook-shaped dark blob.
  - Shadow feather on the whole contour: lifted the wheels' contact shadow at rest by up to 112/255.
- Open: gateotty's floor reading C stays +6..+17. It cannot reach ±3 without a footprint-edge step (probe numbers in QA). The band needs a gate-owner ruling.
- rigotty must re-pack: plate_sources.json md5s changed for these 6 files.
- Spend: $0. Running total unchanged at $0.70 of $1.20.


## Round 2, v2fix2 (plateotty, 2026-09-23): RULING-GUNS "Floor gate v2", $0, no generation
- Originals were copied to r2/pre-v2fix2/ first: basepatch_r2_bl/br, bastion_bl_r2, phone_layout_r2.json. Detail and every number are in r2/QA-art-r2.md § v2fix2; montage r2/qa_montage_v2fix2.png.
- NEW r2/phone/occluder_phone.png 52f51379d2d9f8748001f97aed8c8f47
  - Bastion-local (114, 201), static. Replaces occluder_bl on phone only.
  - At rest: 0 px over the wheel (was 297). Edge RMS 0.13 px. At recoil the rear wheel is hidden outside the rest scoop.
- phone_layout_r2.json 1106ccd2... -> db79439ed0f41dfc5135e937116b2c17: new layer added, old entries kept.
- Plates changed by a least-change L* lift (<= 5 L*) inside the alpha-255 footprint core; rest composite unchanged at 1:1:
  - basepatch_r2_bl f3116b84... -> e4a7a833ec6c32982b479b45117345a6
  - basepatch_r2_br 8a9b8701... -> 19b53cfd267ea195237b5c70b6d824dc
  - bastion_bl_r2 3f46bd80... -> d89c453b6b7c8276425b5340355b1125
- Floor gate v2:
  - PASS on every frame with >= 300 revealed-floor px.
  - FAIL on the thin rim frames: 4 (bl) / 2 (br) / 3 (phone). Ruling needed.
- Rejected on sight:
  - The literal footprint notch: it made a new sawtooth.
  - An uncapped lift: 10 L* peak, and a pale fleck at the parapet foot.
  - A 1.5 px feather: a visible lift edge.
- rigotty must re-pack: occluder_phone (new region, phone rig), basepatch_r2_bl, basepatch_r2_br, bastion_bl_r2.
- Spend: $0. Running total unchanged at $0.70 of $1.20.
