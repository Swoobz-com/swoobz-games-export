# BAKE-LOG · S49 sheets ROUND 2: completed export (G1-G6) + re-bake (rigotty, claude-opus-5-5, 2026-09-26)

This is a self-check only; gateotty has not verified it yet. It is an offline deliverable: no engine code was changed. Writes went only to `output/cast-s49-sheets-r2/`. It cost $0 (no fal).

Checks on the read-only inputs:
- The QUIET-BOX file was absent at every stage check.
- Scratch was `%TEMP%/s49r2_*`, deleted in a finally (`build/rebuild-run.json`: `tmp_deleted: true`).
- proof-r3c/export, proof-r3c/tools (+ `__pycache__`), proof-r3c/gvtools and output/cast-s49-sheets are unchanged: md5s asserted, and no file is newer than the run start.

## What changed vs the r1 bake

**The export.** The completed export is in `export/`:
- thief `e717e87e0c2b1d7299579f2c31c6d02a`: 282 + 86 = 368 poses
- cyan `1c47967f6c21d63ee5b2ecae9e4ee253`: 197 + 126 = 323 poses
- `export/MANIFEST.md` lists the json and image md5s and the new poses per gap.

**How the new poses were made.** Every one is the round-3c generator's own output for a cell the engine can reach:
- The same code paths as the proof: `script_r3.tpose` / `cpose` over `anim.py` / `anim_r3.py`, written by `write_rigs.anim_entry`.
- The ground lift comes from the proof's solver (`rebuild.py st_ground (b)`), re-run on the new poses only: 17 lifted 1-5 rows, 0 needed the cloak reduction.
- No keys, tables or rules were changed.

**Controls, proving it is the same generator:**
- All 282 + 197 source entries, regenerated, are JSON-text-identical to the exported ones.
- The solver's raw ground render reproduces `proof-r3c/build/ground-raw.json` on all 282 thief poses.
- The proof's ASSERT render passes on all 86 new thief poses (ground at most 0.333 game px).

**Coverage** (reachable cells in the export / reachable; G7 and G8 excluded):

| figure | r1 bake (r3c export) | r2 | closed |
|---|---|---|---|
| thief | 376 / 462 | **462 / 462** | G1 back turn 11 + side (4,6) · G2 LA-S-up 16, LA-F-L 8, LA-F-R 12, LA-B-L 16, LA-B-R 16 · G3 back stop 6 |
| cyan | 201 / 328 | **328 / 328** | G4 plain idle f8-11 · G5 back float 12 / start 5 / stop 6 / taunt 38, side stop 6 · G6 turns 0172 F S B, 0506 F S B, 0839 S B (56) |

Records that changed:
- r1 declared two substitutes; both are gone.
  - The side turn (4,6) is now a real cell.
  - Cyan idle f8-11 are the plain cells. They no longer blink every loop.
- All partial strips became playable. `partial/` now holds only the REST gate references.
- Every stop / turn / look record now exists in every view it can be reached in.

**Left for animotty (not generated; reserved in `sheets.json` `s49.reserved`):**
- G7: thief `idle_break_a` / `idle_break_b` (30 + 30 cells, v2 design, not exported).
- G8: thief `hit`, cyan `power` (strike / spook). No r3c pose exists.

No G1-G6 cell needed new motion design: every one had a generator path in the approved code.

## Identity proof: every r3c pose unchanged (`build/identity.json`)

| check | thief | cyan |
|---|---|---|
| I1 JSON: completed json minus the added animations re-serialises to the r3c json byte for byte. Non-animation keys identical; entries text-identical; order kept; images identical | 283 / 283 entries (incl. setup) | 198 / 198 |
| I2 render: r3c json vs completed json, every r3c pose, proof renderer, at sheet res (SS 4) and proof res (SS 12) | 282 poses: 0 px differ at both resolutions, PNG bytes identical | 197 poses: 0 / 0, bytes identical |
| I3 sheets: every r1 sheet cell vs the r2 cell of the same pose + flip, root-aligned | 588 / 588 cells, max abs RGBA diff **0** (the uniform cells did not change: thief 128×124, cyan 128×140) | |

## HARD self-check on the sheets (`build/selfcheck.json`, `build/gates-cells.json`, 796 cells)

| id | check | value | bound | |
|---|---|---|---|---|
| A1 | pose identity, every frame of every R3c lane (engine-rule emulator on the sheets) | 2064 / 2064 | all | PASS |
| A1b | R3c lane frames served by a partial strip (r1: I-15 needed them) | 0 (I-15 now from real look_f_l / look_f_r cells) | 0 | PASS |
| A10 | NEW-CELL lanes: 18 lanes the proof never played, built with the proof's own simulators (`s49_newlanes.py`); sheet cell == simulator pose | 2155 / 2155. 0 gaps, 0 partial. 64 cyan turn frames carry the T11 (c) variant pose (0.172 / 0.506 / 0.839) instead of the simulator's exact entry phase (e.g. 0.20, 0.52); all 64 equal the generator's variant pose | all | PASS |
| A2 | look-ahead lead 2..8 f, never before the want; LA frames == proof la-plan / simulator | R3c rows as r1, plus the new lanes (lead 3-8 f) | ≤ 8 f | PASS |
| A3 | input = first changed frame (36 proof control rows) | 36 | all | PASS |
| A4 | walk cycle | 555.6 ms | 556 | PASS |
| A5 | equal steps (side move) | top 0.000, low 0.013 game px | ≤ 0.25 | PASS |
| A6 | stop follow-through, every stop record incl. the new back ones | ≥ 5 of 6 steps move | not frozen | PASS |
| A7 / A8 / A9 | cyan rest 44.97 / 45.0 · cyan-main 41.29-50.44 · perk grin 20 f = 333 ms | | as r1 | PASS |
| B1 | islands α ≥ 64 / ≥ 128, every cell | 0 / 0 | 0 | PASS |
| B2 | holes α ≥ 128 | max 0.167 game px² | ≤ 0.5 | PASS |
| B3 | ground, every thief cell (α coverage below the root) | 0.311 game px | ≤ 0.40 | PASS |
| B4 | cell clip | 0 px | 0 | PASS |

**R9 / R11 cut edges on the new poses.** Run with gateotty's own r3b instrument (`proof-r3c/gvtools`, run in place, read-only; `build/gv-new.json`) on all 86 new thief poses:
- A7: 3 exposed-stub side poses, 0 fails.
- L1 islands: 0.
- Ground: max 0.333 px.
- L3 holes: max 0.299 px². Clip 0, canvas edge 0.
- **L2 COMP + R11: 1 CUT.** `look_f_l` front wf4 (pose `6d483fad14cf`) shows a 2.83 game px straight F_cloak-L run at the right edge where the 3/4-left hood meets the cloak (x +11.8..13, y −26.9..−24.3 game px from the root).
  - Rim median 76 vs 22 on the rest of that slot's outline: delta 54, bound 10.
  - Picture: `newcells/l2-run-6d483fad14cf.png` and NEW-CELLS.html part C.
  - The cell is shipped as generated, because a fix would be a new key. It goes to gateotty / animotty to rule.
  - The r3c LA-F-L cells (wf 0-3, 8-11) and its wf12 twin do not show it.
  - The flat sheet cell cannot carry slot bits, so the sheet gates cannot see it (as in r1).

**Legibility** (sheet resolution; now also on the new side cells: turn (4,6) and look_s_up; values unchanged from r1):
- tip P: walk mean 3.78, min 2.86, max 4.50
- arm C in the A1 window: 2.045
- eye E1: 3 × 3, area 8; E3: width ≤ 4, area ≤ 14
- teeth: 1.23-1.64 game px

**Pixel diagnostics** (DIAG, as r1):
- R3c lanes: bake max 35.9, unchanged.
- New lanes: bake max 32.8, frame-mean ≤ 1.9. The S45-path emulation max is 191.6, the same display-path rounding as r1 (G9 / G10: this needs the running game, not the bake).

**Bytes** (decoded RGBA of the playable sheets at 2x board):

| figure | r2 | r1 |
|---|---|---|
| thief | **27.97 MiB, 462 cells** | 20.83 MiB, 344 cells |
| cyan | **22.42 MiB, 328 cells** | 14.01 MiB, 205 cells |

Partial (REST refs): 0.18 / 0.21 MiB. The S45 12 MiB/figure is a display-cache budget measured in game. The added one-shots are lazy-load candidates (E9).

## Output
- `sheets.json` md5 **`670d266a67a7616a4edb936aae2899bc`**
  - Same schema as assets/cast-s41 and r1.
  - Adds `s49.reserved` (G7 / G8) and `s49.source_export_md5`.
  - Two full runs gave the same md5.
- `thief/` 34 strips, `cyan/` 24 strips, `partial/` 6 REST references.
- `NEW-CELLS.html` + `newcells/`: every new cell sequence on the board plate at 1x and 3x.
  - A: 18 new-cell lanes, 60 fps. WebP lossy q92, for size: 49 MB lossless.
  - B: 24 records with new cells, played in place at their own rate. Lossless WebP, plus a 3x contact strip with the new cells framed.
  - C: the L2 finding.
- `COMPARE.html` + `compare/`: every record PROOF | SHEET | |d| and the R3c lanes, as r1, now incl. the new records.
- `MAPPING.md` (r2 coverage tables, reserved slots) and `ENGINE-DELTAS.md` (r2: E3-7 / E3-8 / E4-9 / E4-10 / E5-11 / E6-15 / E8 / E9 rewritten; the rest is r1).
- `build/`:
  - `complete.json`, `identity.json`, `gv-new.json`
  - `coverage(-r3c).json`, `plan(-r3c).json`, `poses-*.json`
  - `lanes.json`, `lanes-new.json`, `selfcheck.json`, `gates-cells.json`, `compare-stats.json`, `rebuild-run.json`

## Facts found on the way (for animotty / the orchestrator, not repaired)
1. The proof simulator (`script_r3.cyan_sim`) calls `cyan_idle(n % 51, blink_at=8)` after a stop, so in the proof's own model the blink repeats every idle cycle after a stop. No proof lane reached a second cycle. This bake keeps the s41 rule: blink is its own clip, first cycle after a stop.
2. The cyan back skin has no eyelid attachments, but every cyan pose keys `eyelid-L/R`: the r3c back REST already does this. At runtime these resolve to null (hidden). The new back poses inherit it; no other unresolved reference exists.
3. In-game cyan turn entry phases are not the three baked values (the new lanes give 0.20, 0.52, 0.84). T11 (c) quantises them to the nearest variant by design. The hover then differs from the exact-phase simulator on about 10 frames per turn.

## Deviations
- The in-place record loops in NEW-CELLS part B run distance clips (walk / float / look) on the spot at the proof speed. The lanes in part A show them moving.
- Lanes in NEW-CELLS are lossy q92 (size). The cells themselves (part B, contact strips, the sheets) are lossless.

## Rebuild recipe (one script)
```
python output/cast-s49-sheets-r2/tools/rebuild.py      # complete -> label -> plan -> render -> sheets -> identity -> gv -> check -> NEW-CELLS -> COMPARE (24 min)
```
Tools:
- `s49_complete.py`: export completion + controls + ground solver
- `s49_identity.py`: I1-I3
- `s49_gv.py`: gateotty instrument on the new poses
- `s49_newlanes.py`: new-cell lanes from the proof's simulators
- `s49_newcells.py`: NEW-CELLS.html
- the r1 tools `s49_label` / `s49_plan` / `s49_bake` / `s49_check` / `s49_compare` / `s49_lib`, adapted: source vs completed export, pose ids kept in the gaps, reserved slots, A1b / A10

Exit 3 = PAUSED (QUIET-BOX).
