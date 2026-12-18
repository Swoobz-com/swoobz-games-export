# VERIFY zone 2 art (masks P02/P04/P05, S01 + S01-under, ST1-wall) vs PLAN 2.1/2.3 + brief acceptance 1-6 (round 1)
Verifier: verotty (Opus 5.5), 2026-11-07. Jev decision d-20261107T005214-730840. Read and run only; every number comes from my own scripts in this folder.
Files measured (md5 checked): S01 f919c0c0, S01-under ea3521f5, ST1-wall aebbb51c, P04 c4d2c854, P02 6233c37c, P05 52abcaca; plate board-plate-XL.png.

VERDICT: FAIL (1 BLOCKER, 1 MAJOR, 4 MINOR)

| # | Line | Verdict | Evidence (this folder) |
|---|---|---|---|
| 1 | Rebuild plate from S01-under + S01: mean < 0.001, max <= 1 | PASS | v_s01.py -> v_s01_numbers.json A1: 1 px differs in the whole plate, max 1 level, mean 0.00027 (layer box) / 0.00047 (under box), 0 px > 1 |
| 2 | No halo at 4x on light and dark | PASS | A2_S01_light_dark_4x_pair.png; v_s01_numbers.json A2: 448 fringe px, 0 pale, 0 dark, 0 non-lava colour, min max-channel 0.659. The fringe is clean, but it sits on a lava apron (see line 3) |
| 3 | No visible ghost at the motion extremes | FAIL | A3_ghost_poses_1x_nn3.png, A3_ghost_poses_3x.png, A3_phone042_poses_view3x.png; v_disc_numbers.json; v_s01_oval_numbers.json; v_ringbox_numbers.json |
| 4 | ST1: no plume residue, seam at ring values, joints read naturally | PASS (2 MINOR) | A4_ST1_before_after_1x.png, A4_ST1_before_after_3x.png, A4_ST1_joint_5x.png, A4_ST1_desktop055.png, A4_ST1_phone042.png; v_st1_seam2_numbers.json; v_st1_residue2_numbers.json; v_st1_numbers.json; v_st1_texture_numbers.json |
| 5 | Masks follow the P03 recipe | PASS | v_masks_numbers.json, A5_masks_plate_overlay_alpha_1x.png |
| 6 | S01 is at 1703-1731 x 292-313 | PASS | A6_location_plate_4x.png; v_s01_numbers.json A6 |

## Line 3, why it fails
- The S01 matte carries a lava apron: 1107 opaque px, of which only 246 are stone body (body box 1707-1728 x 295-310). That is 3.5x the body area in lava. Zone-1 S15 carries 0.76x (v_disc_numbers.json `carried_lava_px_ratio`).
- When the stone moves up, the apron's edge shows as a disc outline. Step dL across the moved layer edge (outside the body), mean / p95:
  - rest: 2.41 / 12.4
  - dy -4, tilt ±6 deg (the brief's pose): 5.19-5.68 / 21.2-21.5
  - dy -7.44 (the engine's real peak, see below): 8.46-9.20 / 27.0
  - dy +4: 1.16-1.22 (clean)
  - Zone-1 S15 at its own extremes moves at most +1.01 over its rest value.
  - The outline is plainly visible in the 1x, 3x and phone sheets at dy -4 r+6 and at dy -7.44.
- The engine's bob is larger than the brief's ±4 px. `stonePose` computes amp_px 4 x STONE_AMP_GAIN 1.6 x the waveform (sin + 0.18 sin2), which gives -7.44 / +5.67 px (envworld.js:110, 1075-1077). The ghost test has to use those values.
- The faint lighter oval the orchestrator saw is real but small. The fill is +2.53 L* against the lava-only ring, the core is +1.68 L* against the fill's edge, and the 15 px block-mean peaks at 54.82, just above the far-lava p95 of 54.16. The oval and its lower arc show in A3_underfill_Lstretch4_4x.png.

## Line 4, details
- Residue: pale or beige non-emissive px went from 2427 to 131. The largest remaining cluster (46 px at 905-925, 186-188) is the ledge's top-edge highlight at the patch's left edge, which is the plate's own lighting. No plume is visible in the 3x, 1x or phone sheets.
- Seam (measured at the boundary of the changed region, because the patch's alpha edge is plate-identical): dL 1.31 / dHue 3.13 against the plate ring's 1.22 / 3.53, ratio 1.07 / 0.89. p95 3.69 against 3.74. The plate had 1.83 / 4.60 across that same line before. With the same method, zone-1 ST2 gives 1.46 / 3.38 against 2.14 / 3.97. The dL excess of 0.09 L* is under one JND, so I rule it AT the ring.
- Joint ruling: the drawn arc (x 936-992) is ACCEPTABLE. It is continuous over 54 of 56 columns, 2 px wide (median), and 9.27 L* deep. The real joints next to it are 9.67-10.1 deep and 2-4 px wide. The arc joins the left fragment to the real vertical joint at x 992 and reads as a cobble outline at 5x, desktop 0.55 and phone 0.42.

## Line 5, details
- The alpha profile by signed distance from the 0.5 contour (-2 / -1 / +1 / +2 px) matches the recipe:
  - P03: .095 / .315 / .677 / .894
  - P04: .095 / .317 / .680 / .902
  - P02: .091 / .312 / .673 / .894
  - P05: .097 / .319 / .677 / .896
- Edge width (10-90): P04 2.93, P02 3.27, P05 4.22 px, against P03 3.61 and P10 4.02.
- Stencil precision: 0.945 / 0.959 / 0.924, against 0.938 / 0.950.
- Recall: 0.892 / 0.804 / 0.960, against 0.915 / 0.914.

## Findings (ranked)
- [BLOCKER] layers/S01.png + clean/S01-under.png (A3): the matte carries a 7-11 px lava apron, so a disc outline rides with the stone on every upward bob (step dL 2.41 -> 5.68 at -4 px, 9.20 at the engine's -7.44). FIX: recut S01 to the body plus its hot rim (2-3 px past the 246 px body, ~25x19), with a 2-3 px feather. Regenerate S01-under for the smaller hole with a gradient-matched fill. Re-run v_disc.py: the excess over rest must be <= ~1 L*, like S15.
- [MAJOR] Same root cause. drawStoneRing sizes the contact ring from opaqueBox(alpha > 60) (envworld.js:540-545, 1092-1094). That box is 43 px wide for S01 against a 21 px body, so the ring comes out 2.38x the body width (S15: 1.41x), a dish around a small stone. FIX: the recut above fixes it. Otherwise the code cut needs a per-layer ring box.
- [MINOR] Test envelope: the brief's ±4 px understates the engine bob of -7.44 / +5.67. FIX: judge every stone at the engine amplitude (amp x 1.6 x waveform).
- [MINOR] S01-under: faint lighter oval, +2.53 L* against the lava ring. FIX: fold into the BLOCKER recut, with the fill matched to the basin gradient.
- [MINOR] ST1 wall fill is softer than its surroundings: Laplacian fill/ring 0.66, against 0.79 for the accepted ST2. A faint dark smear shows left of the pillar at phone size (A4_ST1_phone042.png). FIX: optional regrain of the wall part only.
- [MINOR] st1-inpaint/numbers.json names `ST1-wall.new.png` and carries no md5, so the maker's numbers are not tied to the shipped aebbb51c. My numbers are on the shipped file. FIX: record the md5 in the evidence.
- [INFO, code cut] P04 bump over the lane, B07 slab inside P02 (recall 0.804), P05 hole at S01: the lava flow will hold still where the stone was (zone 1 P10/S15 has the same pattern).

## Maker numbers refuted or confirmed
- plateotty A1 (mean 0.00009-0.00016, max 1): confirmed within the bound. My means differ slightly, both are < 0.001.
- plateotty's S01 seam and halo were measured at rest only, so they missed the moving-disc ghost.
- inpaintotty's seam (2.81 / 5.96 against ring 3.25 / 7.39) uses a different metric but points the same way as mine.
