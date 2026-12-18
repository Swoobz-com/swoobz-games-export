# BAKE-LOG · S49 sheets for the thief + cyan from proof-r3c (rigotty, claude-opus-5-5, 2026-09-26)

Self-check only; awaiting gateotty. This is an offline deliverable: no engine code was changed. Nothing was written outside `output/cast-s49-sheets/`. $0 (no fal, no Higgsfield). The QUIET-BOX file was absent at every stage check. Scratch was in `%TEMP%/s49_bake_*` and deleted in a finally (`build/rebuild-run.json`: `tmp_deleted: true`).

## Inputs (asserted by md5 on every run)
- thief `proof-r3c/export/thief/thief-proof.json` `06d90288ce0cf7aad10ff69a35c83571`
- cyan `proof-r3c/export/cyan/cyan-proof.json` `59a8409b4edd5381ed200c85be523181`
- renderer `proof-r3c/tools/render_frames.mjs` `e80352dd…` + core `renderer-r4-thief.mjs` `da31b342…`, run in place in `render` mode (no bone write, no post-pass). The renderer carries its own QUIET-BOX exit 3.

## Output
- `sheets.json` md5 **`71af500f50a27b05d62185041460db99`**. Schema = `assets/cast-s41/manifest.json` (`tile_board_px`, `figures.<fig>.{board_px_tall, cell, cell_board, root, root_board, scale 2.0, uniform_cell, walk_cycle_tiles, clips.<clip>.<skin>.{anim, cell, cell_board, file, fps, frames, loop, loop_seconds, root, root_board, scale}}`).
  - Every record adds an `s49` block: the rule, the pose id per cell, and the turn `grid`.
  - `partial` and `s49.gaps` sit outside `figures`, so the s41 loader never fetches them.
- 36 playable strips:
  - `thief/`: 25 = idle ×3, move ×3, move_in ×3, turn ×2, move_out ×2, move_out_w1..w4 ×10, look_s_cam, celebrate
  - `cyan/`: 11 = idle, blink, perk, move ×2, move_in ×2, move_out, taunt ×2, turn_0839
  - `partial/`: 11 strips (the gaps' existing cells + the REST references)
- `MAPPING.md`: clips × skins, board scale, and what a sheet cannot express. `ENGINE-DELTAS.md`: E1-E10 for codotty.
- `COMPARE.html` + `compare/`: per record every cell PROOF | SHEET | |d| at 1x and 3x (lossless PNG); per lane a 60 fps WebP PROOF | SHEET (bake) | SHEET (S45 path), 1x for all 15 lanes and 3x for 10 focus windows (lossy q90, for looking only).
- `board/board-composite-1x.png`, `-3x.png`: the sheets on the real plate through the emulated S45 display path, including cyan's grin over bright lava.
- `build/`: `coverage.json` (every export pose labelled), `plan.json`, `lanes.json` (per frame: cell, pose id, |d|), `gates-cells.json` (588 cells), `selfcheck.json`, `compare-stats.json`, `rebuild-run.json`.

## Mapping summary (details: MAPPING.md)
Board scale: tile = 27.5 board px = 55 sheet px (2x, as s41) = 22.5 proof game px, so 1 game px = 2.4444 sheet px.
- thief: 1.000 board px per rig unit, rest 55.0 board px = 2.00 tiles.
- cyan: 0.6111 board px per rig unit, rest 55.0 board px = 2.00 tiles. That is **1.22× the s41 cyan's 45 board px**: the approved size, flagged for G8.
- Cells: thief 128×124 sheet px, root (64,120); cyan 128×140, root (64,138).
- All 282 thief and 197 cyan export poses are explained by the generator (0 unexplained).

## HARD self-check (on the sheet PNGs re-read from disk)

| id | check | value | bound | |
|---|---|---|---|---|
| A1 | pose identity: the engine-rule emulator picks the sheet cell for every frame of every R3c lane; cell pose id == proof pose id | 2064 / 2064 frames (0 mismatch, 0 gap) | all | PASS |
| A2 | look-ahead on sheet playback | 6 LA rows: lead 8 f (133 ms) ×4, 7 f ×2 (I-15); LA frames == proof la-plan in every lane | 2..8 f, never before the want | PASS |
| A3 | input = first changed frame | 36 proof control rows PASS, and the sheet shows the same pose on every frame (A1) | all | PASS |
| A4 | walk cycle from the sheet (16 cells / 4.0 tiles at 7.2 c/s) | 555.6 ms | 556 ms | PASS |
| A5 | equal steps, side move sheet, wf k vs k+8 (sub-pixel coverage edge) | top 0.000, lowest 0.013 game px | ≤ 0.25 | PASS |
| A6 | stop follow-through kept (every stop record moves on ≥ 5 of its first 6 steps; the cells are the proof sequence) | e.g. move_out/front 3.8 → 86 → 33 game px² per step | not frozen | PASS |
| A7 | cyan front REST height on the sheet (α ≥ 128) | 44.97 sub-pixel / 45.0 on whole rows | 45.0 ± 0.41 (1 sheet row) | PASS |
| A8 | cyan-main heights re-assembled from the sheets | 41.29 … 50.44 game px | min ≤ 43.5, max ≥ 46.5 (proof 41.3-50.4) | PASS |
| A9 | perk grin hold on re-assembled cyan-main | 20 f = 333 ms, one run | 333 ms | PASS |
| B1 | islands on every cell (α ≥ 64 / ≥ 128), 588 cells incl. partial | 0 / 0 | 0 | PASS |
| B2 | holes (tears), α ≥ 128 | max 0.167 game px² | ≤ 0.5 | PASS |
| B3 | ground, every thief cell: α coverage below the root, worst column | 0.311 game px | ≤ 0.40 | PASS |
| B4 | cell clip (α > 0 on a cell's outer row or column) | 0 px | 0 | PASS |
| D | decoded RGBA of the playable sheets (2x board) | thief **20.83 MiB** (344 cells), cyan **14.01 MiB** (205 cells); partial 2.18 / 0.21 MiB | S45 12 MiB/figure is a DISPLAY-cache budget, not this number | reported |

Pixels (DIAG; |d| in 0-255 display RGB over the character footprint, 1x game frame on the real plate):
- **Bake fidelity** (sheet cell area-resampled, root on the proof's sub-pixel point) vs the proof's own compose of the same export:
  - lanes: max 35.9, frame-mean ≤ 2.15 (worst lane I-15 cancelled)
  - per cell strips: max 32.5, mean 1.41
  - Cause: a 2.444 px/game px sheet resampled to 1x is a different filter from the proof's 12→1 box. Edge pixels only.
- **S45 display path emulated** (integer display cell = round(cell_board × cellPx/27.5), integer blit, area filter as a stand-in for Chrome "high"):
  - max 183.9, mean ≤ 17.2
  - Against the proof sprite placed where the integer blit put the root: max 126.9, mean ≤ 13.7
  - The rest comes from cell-size rounding (≈ 0.5-0.7 % scale) on high-contrast outlines. The s41 set has the same engine path. This is G9/G10 and needs the running game; it is not a bake defect. Checked by eye on the worst frame (thief-main k193): identical at 1x, and the diff sits on the outline.

Legibility on the sheets (the proof's metric definitions re-run on sheet-resolution isolation renders; proof value in brackets):
- hood tip P: walk mean 3.78 (3.917), walk min 2.86 (3.0; T2 ≥ 2.5), max 4.50 (4.667; B1 ≤ 5.0)
- near-arm clearance C in the A1 window: 2.045 game px (2.083; ≥ 2.0). One sheet row = 0.41 game px, so the 0.083 margin is below this bake's resolution.
- profile eye E1 at 1x (5 phases): w 3, h 3, area 8 (identical to the proof; still the TARGET miss h ≥ 4); E3 max width 4, area 14 (≤ 4 / ≤ 18)
- cyan perk teeth strip: 1.23-1.64 game px high (1-2 target); grin mouth width 8.6-9.0 game px
- board composites 1x / 3x: arm, eye, tip and teeth read; the grin reads over lava.

## What did NOT survive the bake: demonstrable problems (none are art defects in the cells)

The bake itself introduced no defect: 0 islands, 0 new cuts, 0 cell clips, and ground ≤ 0.311 on the cells. The problems are **coverage**: the r3c export holds only the poses the proof lanes played (+ step twins + full idle cycles + cyan side taunt). It does not hold every cell the engine can reach.

| # | gap (reachable cells not in the export) | effect in game | owner |
|---|---|---|---|
| G1 | thief **turn back** 0/11; turn side 10/11 (f4+wf6, kept playable with the declared f4+wf5 substitute) | a turn into U shows no turn clip; `pick()` would fall back to the FRONT turn (wrong view) unless E3-7 is coded | rigotty (export completion, same generator, no new keys) |
| G2 | thief **look-ahead**: only LA-S-cam complete. LA-F-L 8/16, LA-F-R/U 4/16, LA-S-up 0/16, LA-B-L/R 0/16 | no look-ahead in the front / back views or side → up. **Proof lane I-15 (want L → R while walking D) needs LA-F-L/R and can only be rebuilt from the partial strips (11 frames)** | rigotty |
| G3 | thief stop back: (a) n0-1, (c) W2/W4 n0-1 missing (6 cells) | declared fallbacks W1/W3 (E4-9) | rigotty |
| G4 | **cyan idle** plain f8-f11 (the export has only the post-stop blink versions) | shipped with the 4 blink cells substituted, **so every idle loop blinks** until fixed | rigotty (4 poses) |
| G5 | cyan back: float 12, start 5, stop 6, taunt 38; cyan side stop 6 | these views fall back to front, a view pop | rigotty |
| G6 | cyan turn: entry phases 0.172 / 0.506 (front) and all three in side / back (56 cells); only 0.839 front exists | other entries / views play the float (T11 fallback a) | rigotty |
| G7 | thief idle-break A / B (0/30 each, v2 design, not exported) | the idle has no break | animotty (in scope?) → rigotty |
| G8 | **no r3c pose at all** for thief hit and cyan strike / spook (`power`) | `pick()` would fall back to idle and silently remove gameplay feedback | animotty (design) + orchestrator (keep those figures on their old set?) |

Two more facts from the bake:
- The thief is not on the s41 loader today (S38 player path), so moving it there is itself a delta (E1).
- The r3c blink is whole cells, not an s41 eyelid overlay: the overlay must stay off (no `blink_clip` in this manifest).

## Deviations
- MAPPING.md was written after a first development bake (coverage + plan, to find the gaps) and before the final one-script run. The mapping did not change between the two.
- 60 fps duplicate cells in the thief `move_in` (13 cells for 9 poses) keep the stock `onceFrameAt` exact. Cost: 4 extra cells per view.
- Uniform cell per figure (as s41) rather than per-clip tight cells: larger bytes, same engine assumptions.
- Straight hard-edge runs are DIAG only (max 6 per cell, 390 cells with any; the top is thief stop f7 side). R9/R11's slot-level cut classification needs slot bits, which a flat cell does not carry. The bake can only create a cut at a cell or canvas border, and both are 0.

## Rebuild recipe (one script)
```
python output/cast-s49-sheets/tools/rebuild.py          # label -> plan -> render -> sheets -> self-check -> COMPARE (16 min)
```
Tools:
- `s49_label.py`: coverage from the proof generator
- `s49_plan.py`: reachable sets → playable / partial / gaps
- `s49_bake.py`: render + strips + sheets.json
- `s49_check.py`: emulator, gates, legibility, bytes, composites
- `s49_compare.py`: COMPARE.html
- `s49_lib.py`: constants, guards, renderer runner

Exit 3 = PAUSED (QUIET-BOX).
