# VERIFY cast-s49-sheets-r3 (thief + cyan game sheets), gateotty, 2026-09-27

**VERDICT: FAIL** on 2 HARD rows (X1, X3). Every other row was re-measured and holds. Jev: FAIL, confidence 1.0. On x3_player_visible it returned noul 0.78 (`data/jev-verdict.json`).

md5: all 294 files are unchanged before and after the run (`data/md5-before.txt` == `md5-after.txt`). sheets.json is `0931aa9cd6023cc81288226baf6c33f3`. QUIET-BOX was absent. My scratch lived in %TEMP% and has been deleted.

## Refutations (maker claim → my number, and the cause)
- **R1 H-6 "move_hit channels == move" (side view).** The json does not match. On 14 of 16 wf, the side cloak and hem shear, rotate and scale differ from `move`. The largest difference is 0.60° shear on S_cloak-L at wf3. Front and back match exactly. A counterfactual that copies the move cloak channels into move_hit changes the step band by up to 63.5/255 at 1×. That is about a 0.25 px hem-edge shift, so it is sub-visible (`data/h6_b6_effect.txt`, `data/h6_cf.json`).
- **R2 B-6 "move_in_from_b == move_in on body" (side view).** On k0–k4, `S_body` translate y differs by −0.33, −0.33, −0.67, −0.17 and −0.17 game px. The cause is the per-pose ground lift. X4 requires that lift in the pose's own keys, so the two rows conflict as written. Front, hood and visor are exact.
- **R3 X3 set.** The maker lists 24 defects. I count 39 at k5 on my instrument, because the rim reference differs. All 23 of the maker's F_stub-L root defects reproduce, and I add hit f13. I also flag 15 more that are literal defects but gate artefacts:
  - 8 runs on the swapped 3/4 hood (idle_break_a F and look_f_l[4]). Their drop is 10.1–14.5. They are painted outline, and G5-2 has no rest reference for swapped attachments.
  - 4 F_body runs in break B front f5–f8. The F_body plate is two-toned (dark slit and cream base), and at sheet size these cells look the same as idle f0.
  - 3 S_cloak-R hem-bottom runs in break B side f7, f9 and f10. At 1× the luma difference is at most 11.

## Confirmed (my number)
- **Schema.** The r3 fields are a superset of the fields in `assets/cast-s41/manifest.json` that `js/castset-s41.js` reads. Each cell sits at `[i*cell_w, 0, cell_w, cell_h]`, and all 76 sheets are exactly frames × cell. Root is thief (64,120) and cyan (64,138), at scale 2.
- **Cells.** Thief has 728 cells and cyan 460, with no empty cell.
- **Lineage.**
  - r1 → r3: all 549 r1 cells are pixel-identical by pid.
  - r2 → r3: 789 of 790 cells are identical, and the only removed pid is the D4 cell.
  - JSON: 368 of 368 r2 animations are text-identical, the images are identical, and the order is kept.
  - D4 fix: the F_cloak-L run is gone in r3. On the r2 control it measured drop −80, so it was already a non-defect under v5.
- **Gates on my raw renders (224 new thief poses, 122 cyan).**
  - Islands: 0. The one α129 speck (1 hi-res px) is joined at α≥64 and does not count.
  - Holes on the raw render: 0.31. Clip: 0.
  - Ground: 0.333 thief. The cyan hem stays at least 1.75 px above the ground.
  - X6 containment: 0 on 187 thief poses with a visor clip and 83 cyan poses.
  - X7 and X9: 0. X8 tip P: 4.75. A7: 7 poses, 0 fails, minimum main run 6.75.
- **Sheets.** Islands 0, clip 0, ground 0.318.
- **Timing.**
  - Walk: 555.6 ms. Equal steps: 0.016 on the coverage edge. The 0.363 on the any-α reading comes from a single α 1/255 row.
  - Breaks and hit run 1250 ms, caught 500 ms, strike 500 ms, spook 966.7 ms.
  - Strike contact: the o-mouth starts on f2 (66.7 ms). The lowest hover comes at f5 (167 ms). Both are within 180 ms.
- **Hand-offs.**
  - Break and hit f29 vs idle f0: 0.409.
  - Strike f14 vs float ff9: 0.818.
  - Spook f28 is the same pid as float ff4.
  - move_hit wf0 and wf8 outlines equal move.
- **Keys and attachments.**
  - A-3 head sequence is `-----RRRRRRRR---LLLLLLLL------`.
  - B-2 draw order holds on f4–f25.
  - Hit: recoil minimum on f3, shake extremes on f12, f16, f21 and f25 (375 ms apart), visor 0.40 → 0.30 → 1.0.
  - One squint dip per record.
- **Cyan.**
  - Mouth: strike runs smile 2, o 3, smile 10. Spook runs smile 3, o 3, grin at 1.10 for 19 frames, then smile 4. No scale change happens without a swap.
  - Heights: rest front 45.0 on whole rows (44.98 sub-px). Strike runs 40.5–49.9 and spook 42.1–51.5 (sheet).
- **RG-C5.** The grep of all drive strings finds 0 hits.
- **D1.** In the PR-4b V5 panel, the cyan float plays during the hit window (k45 and k60), while LIVE draws the spook (`ev-D1-PR4b-captions.png`).
- **LA lead ≤ 8 f** is an engine rule and is not in the sheets. The look_* records are unchanged from r2, apart from the D4 cell.

## Rulings at 1× (`ev-X1-hit-pocket.png`, `ev-X3-runs.png`, `data/x1_pocket.json`, `data/x3_1x.json`)
- **X1, as it stands:**
  - The pocket is 5–9 sheet px (0.84–1.51 game px²) and sits in the crease where the raised left stub meets the hood, on hit f3–f10.
  - At game size, one pixel carries α 105–112, so about 56–59 % of the floor shows through.
  - The striker covers the thief for the first 180 ms and overlaps it until about 320–740 ms, which covers f3–f10 (125–417 ms) at least partly.
  - It reads as an armpit notch, not as a tear.
  - Ruling: a real defect, but one a player will very likely never notice.
- **X3, as it stands:**
  - The left stub root shows as a straight edge 2–4.6 px long with no dark rim, whenever the raised stub is drawn above the cloak.
  - The worst case is idle-break B front f2–f23. It plays unoccluded for up to 900 ms on every odd break.
  - Hit and caught are mostly covered by the striker or the warden.
  - Ruling: a real, faintly visible defect (Jev noul 0.78), to be fixed on the plate as the §8 contingency (plateotty, running now).

## Bytes (decoded RGBA of the playable sheets)
- Thief: 44.08 MiB over 728 cells (43.35 without the optional caught). The new records account for 16.11 MiB. The PNGs take 9.36 MiB on disk.
- Cyan: 31.45 MiB over 460 cells (new records 9.02 MiB).
- The widest new sheet is 3840 px. cyan idle is 6528 px and is unchanged from r2.
- The S45 12 MiB/figure display-cache budget is measured in game only. These numbers are not that measurement.

## Backlog (ranked)
1. F_stub-L root rim paint (plateotty, §8, $0). After the paint, re-bake hit, break B front, move_in_from_b front and caught, then re-run `tools/raw_gates.py` + `x1_pocket.py`. Expect 24 → 0 X3 defects, and the hit pocket at or below 0.5.
2. Gate text:
   - G5-3 must say what "hidden at rest and idle" means for swapped attachments (the 3/4 heads). My suggestion is rim test only, with a floor of 15.
   - G5-3 must take the rim reference per tone region when a plate has two tones (F_body).
3. B-6 must exclude the ground-lift channel (body translate y), or the lift must be shared between move_in_from_b and move_in.
4. H-6: either declare the side cloak shear as derived from the body squash, or copy the move cloak channels (sub-visible, ≤ 0.25 px).
5. Cyan tallest cells: 55.42 on the raw render vs 55.23 on the sheet (bound 55.4). The sheet has 2 empty top rows, so nothing clips. Report it and do not act on it.
