# VERIFY-gateotty: SWOOB KENO r3 cannon + impact rigs, round 1 (2026-09-23)

`VERIFY r3-rig, round 1 · md5 of the 16 top-level rig files BEFORE == AFTER (list at the end) · VERDICT FAIL`

Everything below comes from my own instrument in `verify/`. I did not import rigotty's `measure_rig.*` or its numbers.
- Runtime: `@esotericsoftware/spine-core 4.3.13`, installed separately in the session scratchpad.
- Renderer: my own affine region rasteriser on `@napi-rs/canvas`. The camera is fixed (no bounds-centring). I made isolations by skipping slots at draw time, so no JSON copy was written.
- Scripts: `lib_rig.mjs`, `gate_runtime.mjs` (writes `numbers_gateotty_runtime.json`), `render_iso.mjs` (writes `r/`), `measure_gateotty.py` (writes `numbers_gateotty_pixel.json`), `impact_gateotty.py` (writes `numbers_gateotty_impact.json` and the `strip_*` images), `axis_check.py` (writes `numbers_axis.json` and the `axis_overlay_*` images).
- Instrument checks:
  - A composite rebuilt from the isolations matches the full composite within ≤1.8 of 255 on all 6 guns, so the layers are aligned to 0 px.
  - The must-fail controls fail. Shipping `fire` at 150 ms spacing gives 54 truncations (9 per gun). `defaultMix` 0.1 moves the pose by up to 144 plate px.
- Units:
  - L = BT.709 luma, 0-255.
  - Plate px = pixels of the base plate the gun was cut from.
  - CSS px on desktop = plate px / 1.6. CSS px on phone = plate px × 390/1082.
  - %L = percent of the barrel length.

## P0-SOURCE: BLOCKER for all geometry
- No `plate_sources.json` exists, so I rebuilt the comparison myself. The six `images/gun_*.png` are byte-identical to `art/r3/gun/` and match the round-3 manifest md5s. The FX plates are copies of `art/r3/fx` (same bytes).
- The guns were cut from `backdrop/revision-20260919/previous-desktop.png` and `previous-phone.png`. I template-matched them: shift 0 px, mean RGB error 0.4-1.0. `gun/base_*.png` is that same plate with the gun areas inpainted.
- **The game does not ship that plate.** `framework/arcade.css:916,920` loads `backdrop/desktop-d14.png` (2752×1536) on desktop and on portrait. It is a different harbour. Its lower towers have their own painted cannons facing the board, and its upper mounts are empty (see `verify/p0_base_vs_shipped_*.png`).
- So the pivots, the "0 px at rest" registration, the reveal numbers, the fringe numbers and the facing problem all describe a plate that is not in the game. They must be re-taken after a re-cut. The motion findings (V30-V32, beat sheet, turbo, hit, scheduling) do not depend on the plate and still apply.

## REFUTATIONS (my number vs rigotty's claim)
- **R1: "fire_turbo keeps the same flash timing, recoil peak and overshoot"; WIRING: "only the return dwell is compressed".** Partly refuted.
  - The flash timing matches (0 / 33.3 / 66.8 / 100.1 ms from FIRE) and so do the amplitudes (−18.00 %L, +4°, +4.00 %L).
  - The timing does not. The recoil peak comes at FIRE+40 instead of +80, the overshoot at +75 instead of +200, and it settles at +105 instead of +260.
  - So the kick-out is compressed by half as well, not only the return. The pixel isolation agrees: peak at +43.3, overshoot at +76.7, settle at +110, all on a 120 fps grid.
- **R2: "the blurred patch shows for about 100 ms".** Refuted. Revealed area = CSS px that the rest-pose gun covered and the moving gun no longer covers (gun layer, alpha>0.5):
  - Peak: 1259-2938 CSS px, which is 26-38 % of the gun's own area.
  - At ≥25 % of that peak: from FIRE+15 to +207…+223 ms, about 200 ms.
  - At ≥50 CSS px: from −43 to +248 ms.
  - The patch is 1.1-5.3× smoother than the ring around it (mean |Laplacian|). Phone: 0.92 vs 3.99 and 0.98 vs 5.21.
  - By eye on phone it shows as a brown ghost of the old gun plus a slab of deck and stone that slides with the gun.
- **R3: "guns at rest are 0.00 px off their painted position".** Confirmed at integer precision (best shift 0,0 on all 6), but only against the superseded plate (P0). The feather band at rest differs from the painted original by |ΔL| p95 45-67 and max 92-134. That is a 1-2 px halo of the old plate's colour carried in the edge pixels.

## CONFIRMED
- **V30, maximum deviation 6e-13 px.** Mine is ≤1.5e-13 with the WIRING scheduler (tick order: `update(dt)`, then start the clip and set `trackTime = now − T`, then apply). Coverage:
  - All 6 guns.
  - Clocks: 60, 30 and 144 Hz steady, plus a jittered 8-33 ms clock with 5 % dropped 50 ms frames.
  - Normal at 340 ms and turbo at 150 ms spacing, the same gun back-to-back ×10, and 3 rounds with different gun patterns (20 shots each).
  - Result: 0 attachment mismatches and 0 cut-off clips. All six `animations` blocks are byte-identical (md5 b2d1ad24a7d3).
- **Recoil peak −18 %L.** −18.00 %L at FIRE+80 on the runtime. On screen that is 14.1-20.3 CSS px on desktop and 21.3-21.9 on phone.
- **Layer lifetimes** (runtime, alpha>0.5/255):
  - Hit burst 0-149.8 ms, ring 60-179.7 ms, shards 60-229.8 ms (empty from 230).
  - Splash 0-289.8 ms, spray 0-239.7 ms (empty from 290).
- **Axis claim.** measure.json is 104.3 / 105.6 / 175.2 / 178.9 / 10.6 / 10.7° off the barrel axis, the same as WIRING's table.
- **Hit-stop excludes the cannon.** Upheld; see ruling (a).

## GATES
Numbers labelled "runtime" are poses from spine-core 4.3.13; numbers labelled "pixel" come from my isolation renders.

| gate | layer / window / denominator | mine | maker | threshold | verdict |
|---|---|---|---|---|---|
| V30 rig | full pose vs the clip at the ideal local time, every tick | ≤1.5e-13 px, 0 attachment mismatches, 0 cuts | 6e-13 px | ≤1e-6 px, 0, 0 | PASS |
| V30 as the viewer sees it | per shot, sampled at display ticks | jitter clock: a muzzle frame is never shown in 6/120 normal shots and 30/120 turbo shots. Turbo peak shown ranges −12.2…−17.9 %L. On a steady 60 Hz clock turbo always shows −16.36 and never reaches −18 | not measured | residual, not a gate | report |
| V30 with naive wiring | S2: no trackTime fix. S3: fix applied before `update(dt)` | S2 up to 44.7 px deviation, 12 cuts. S3 20-69 px, up to 18 cuts per turbo run | not measured | 0 | FAIL (WIRING.md) |
| V31 | impact pose vs reference: hit #1 fresh, hit #10, hit after splash, a "1×" and a "50×" history; 60 Hz, 30 Hz, jitter | ≤8e-12, 0 mismatches, 0 cuts. The rig has 0 events, 0 constraints and 1 skin, so no input can vary it | PASS | 0 | PASS |
| V32 | all 9 clips: pose at the end vs 0.5 s later; gun vs setup; FX slots | static; gun 0 px off setup; 0 FX visible; last key = duration | PASS | static | PASS |
| §2.1 fire rows | runtime, ms from FIRE | anticipation 60 ms at +2 %L and +1.5°; muzzle 0 / 33.3 / 66.7 / off 100; peak +80 at −18.00 %L and +4°; overshoot +200 at +4.00; settle +260 | same | the beat sheet | PASS |
| puff | pixel | visible +23…431.7 (on the 120 fps grid; runtime spawn +16, gone +436). Drifts 40-57 CSS px along the barrel, ≤0.2 across it | same | spawn +16, 420 ms, along the axis | PASS |
| §2.1 "two animations only" + idle sway | JSON | 7 clips. `idle` is static (no crew or rope plate) | conceded | spec | FAIL (spec text must follow; see rulings) |
| impact ring | pixel at 400 px/cell, added L>20 | outer diameter 85.7 % of the cell at 117 ms, 89.3 % maximum visible. It is transparent by the time its scale reaches 1.0 | 0→100 % | 90 % at 120, 100 % at 180 | minor FAIL |
| impact shards | pixel | 5 components (constant), out to 69 % of the cell. At 67 ms they sit within 18 % of the cell radius, over the numeral: a brown asterisk for 2 frames | 5 | const 5 | PASS, with an eye finding |
| splash | runtime | splash 0/60/120/180 on time. There is no foam-ring layer (the splash plate scales 0.85→1.1) and no water column (`spray` is procedural sparkle). splash_3 is clipped | conceded | the spec rows | FAIL (plates) |
| recoil axis | `axis_check.py` centreline fit + overlays `axis_overlay_*.png` | direction correct on 6/6. Angle within 3.7° on 5 plates; tl 4.9° (my edge detector catches the carriage there). Sideways error at peak ≤2.2 plate px | barrel axis ±2 px | direction correct, ≤5° | PASS |
| muzzle read | muzzle isolation, display size | narrow cone, pale core (247,206,138), alpha max 193, about 30 %L long. Reads as a candle at FIRE and as grey steam at +33…100. The flash stays where it fired while the barrel retreats: the gap to the mouth reaches 14 CSS px (tl) and 19.5 (phone) at +73…82 | not measured | reads as fire, attached at the FIRE frame | FAIL |
| atlas bleed | RGB of alpha-0 texels next to content | gun 144-169 L, no dark fringe. muzzle_0/1 are 80 L grey (slight desaturation at the edges). Shards fine | not measured | no dark halo | PASS |

## Eye-findings as numbers (hit at cell size, over real game frames: desktop cell 13 with a boat, iPhone 14 Pro cell 13)
- **E1, fire at contact.** I scored 0-60 ms after landing, the hit-stop, where "vuur wanneer hij het schip raakt" has to land:
  - Lit area (ΔL>30): 12.0 % of the cell on desktop at 88.5 px, 10.7 % on phone at 60 CSS px.
  - Of those lit pixels, 58-60 % are fire-coloured (hue ≤50°, S ≥0.45).
  - Whiteout (L>235): 10.9-11.9 % of the cell, against 0 % for the bare cell. The numeral washes out.
- **E2, where the peak sits.** The largest lit area (37.8 % desktop, 35.9 % phone) comes at 117 ms, after the hit-stop. It is driven by the ring, and only 33-34 % of it is fire-coloured.
- **E3, splash.** Peak lit 14.7-15 % of the cell at 133-167 ms.
- **What I see.** On the sheet the hit reads as a warm glow that whitens the "13", then a cream ring with brown flecks. It does not read as fire bursting out of the boat. The cannon flash reads as a small lamp flame followed by a puff of steam. On phone the recoil drags a visible slab of deck and a blurred brown ghost.

## RULINGS
- **(a) Hit-stop that excludes the cannon: correct.** The conflict is with T3 (line 70) and cadence row 5a, not with §2.1, which has no cannon hit-stop row.
  - Normal: the shot lands at t0+320. That shot's recoil already settled at t0+260, so there is nothing left to freeze. If the same gun fires next, it is already 40 ms into its next anticipation, and its FIRE falls 20 ms into a 60 ms freeze. The shell leaves on `fireAt` while the flash is frozen, so the two desync and V30 breaks.
  - Turbo: the shot lands at t0+140, the recoil settled at +105, and the next FIRE comes 10 ms after landing.
  - Amend T3 and row 5a to "struck cell only".
- **(b) The hit burst is not big or bright enough, and it is the wrong kind of light.**
  - Additive cream on a tan raft clips to white; it does not read as fire.
  - Proposed gate G-FIRE: during 0-100 ms after landing, at display size, ≥30 % of the cell lit (ΔL>30); ≥60 % of the lit pixels fire-coloured; whiteout (L>235) ≤8 % of the cell. Measured: 12 % / 58 % / 10.9 %, so FAIL.
- **Spec text.** §2.1 should list the clips that are actually needed: `fire`, `fire_turbo`, `fire_reduced`, `puff_a/b/c` and `idle`. §2.2 should state the turbo recoil timing (peak +40, overshoot +75, settle +105).
- **The 150 ms spacing leaves 5 ms of margin** over the 145 ms `fire_turbo`. That is only safe with the WIRING scheduler.

## BACKLOG (ranked by blast radius × visibility)
1. **P0 re-cut (plateotty, then rigotty `POINTS`).** Desktop guns cut from the plate that actually ships, muzzles facing the board, a clean base under each gun, barrel separate from the carriage, no scenery in the cut. Then re-verify all geometry.
2. **Hit burst (rigotty + plateotty).**
   - Burst scale 0.75 → 1.25 at t0, held through the hit-stop, then 1.5 at 140 ms. Lit area scales with the square of the scale, so about 12 % → 33 %.
   - Flame radius 31.5 → 38 units, so the flames ring the numeral instead of covering it.
   - A dedicated burst plate: orange body (hue 20-30°, S ≥0.75), normal blend, ≥50 % of its canvas filled, plus an additive yellow core no bigger than 30 % of its area.
   - Shards spawn at ≥25 % of the cell radius.
   - Expected at 0-60 ms: lit ≥30 %, fire-coloured ≥70 %, whiteout ≤8 %.
3. **WIRING scheduling contract (rigotty doc, codotty wiring).** Start the clip and set `trackTime = rafNow − T` inside the rAF tick, after `update(dt)`. `cannon.js` calls `rig.fire` from a timer, which is the S3 case: 20-69 px of deviation and up to 18 cuts per turbo run. Expected after the fix: 0 / 0.
4. **Muzzle flash plate (plateotty).** A wider blast with a saturated orange body and an alpha-255 core. Parent `muzzle_0` to the barrel so the gap at the FIRE frame is ≤2 px; `_1` and `_2` can stay where they fired.
5. **Reveal.** A clean base, or a designer call to cut the amplitude from 18 to 10 %L. Reveal scales roughly with the amplitude, so about 700-1600 CSS px and a shorter window.
6. **Ring.** Scale 0.95 at 120 ms and alpha ≥0.3 at 170 ms, so the 100 % width actually shows (minor).
7. **Idle sway, foam ring and water-column plates.** These are the conceded plate gaps (plateotty).

## VERDICT
FAIL. The motion core passes independently: V30 (rig), V31, V32 and every §2.1 fire row. The rig still fails on:
- P0: it is registered to a superseded backdrop that the game does not ship.
- The hit burst does not read as fire at contact (12 % of the cell).
- WIRING.md does not pin the scheduling order.

md5 of the 16 top-level files, identical BEFORE and AFTER:

| md5 | file |
|---|---|
| 7d3e162e456355a9f85bff37d7bc0e3b | cannon_bl.json |
| 956fd6aaea0fd4f1cedf7fae6893e19d | cannon_br.json |
| 2ab3192b29e257b83724f12fa227883d | cannon_left.json |
| 3feb7f39b7b942fad750b0d1b5d85734 | cannon_right.json |
| c6ea04220d5f747076819960b36921f7 | cannon_tl.json |
| 2906c2d1fa46dc43c5303486439a5620 | cannon_tr.json |
| 46daccf5e7fa7331658b832a4ba0efdf | geometry.json |
| ad4479c4f07d41369741b8ffc699d1da | impact.json |
| 27f68050bda6db724e6b971094338ba8 | numbers_pixel.json |
| fb8367845e1521cb0a5f46bc8ef811a7 | numbers_runtime.json |
| c485bc2241dca389b77950a780d4c1c5 | swoob_rig.atlas |
| 7a3645d2795e0628663069055727ecda | swoob_rig.png |
| d15037a234d874eb1e995db8e581b6cc | build_rig.py |
| 139d3435495113075c8b987aac7dcbdb | measure_rig.py |
| b711fd0157a92247d7aa62e6def4364b | measure_rig.mjs |
| 001fcc64cb1441e630585c1c35ca7e5d | WIRING.md |

No file outside `verify/` has an mtime later than rigotty's last write. Combined hash of all 3078 files outside `verify/`: `e9c5f9d29ba073939f81d40b6373427b`. The game files I read were not edited.

Structured decisions: every verdict above is a deterministic threshold comparison in code, so I made no Jev/TypeSafe call.
