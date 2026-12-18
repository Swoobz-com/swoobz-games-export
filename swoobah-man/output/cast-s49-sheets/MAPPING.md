# MAPPING · proof-r3c export → engine sheets (thief + cyan, S49)

rigotty, 2026-09-26. Written from `build/coverage.json` (every export pose labelled by re-running the proof's own generator, read-only) before the final bake run. Machine form: `build/plan.json` and the `s49` block of every record in `sheets.json`.

Source of truth: `proof-r3c/export`, thief json `06d90288ce0cf7aad10ff69a35c83571` (282 poses), cyan json `59a8409b4edd5381ed200c85be523181` (197 poses). The labeller explains **every** export pose: 0 unexplained on either rig.

## 1 · Board scale (one value, written once)

| | proof | engine (castset-s41) | reconciled by |
|---|---|---|---|
| tile | 22.5 game px | 27.5 board px; sheets are baked at 2x = 55 sheet px | the TILE: 1 game px = 1.2222 board px = 2.4444 sheet px |
| thief | 45/55 game px per rig unit, rest 2.00 tiles | **1.000 board px per rig unit** | rig units were already board px (`skeleton.note`: "rig units = spec board px (H 55)") |
| cyan | cyan_px_per_rig 0.5 game px, rest 45.0 game px = 2.00 tiles | **0.6111 board px per rig unit**, rest 55 board px | 45.0 / 22.5 × 27.5 |

Measured on the sheets: `board_px_tall` thief 55.0, cyan 55.0 (front REST, alpha ≥ 128). Cyan rest on the sheet: 44.97 game px sub-pixel, 45.0 on whole sheet rows (spec 45.0).

**Size change vs today's game:** the s41 cyan is `board_px_tall 45` = 1.64 tiles. The approved r3c cyan is 2.00 tiles (v3 C-1: "cyan 2.00 tiles = 45 px"). On the board it draws **1.22× taller than the s41 cyan**, and taller than the S38 ghosts. The bake keeps the approved 2.00 tiles. G8 (size against the other ghosts) is a check for the running game.

Cells (one uniform cell per figure, root = rig origin = lane ground line, cell symmetric about the root x):
- thief 128 × 124 sheet px (64 × 62 board), root (64, 120)
- cyan 128 × 140 sheet px (64 × 70 board), root (64, 138)

## 2 · What the engine plays today

- **The thief** is NOT on the s41 loader. xlplay draws it through the S38 PLAYER path: `assets/player/walk_{U,D,L,R}.png` (128 box, 6 × 2, 12 walk frames, `WALK_CELLS_PER_CYCLE` 4) and `assets/player-clips/{idle_break,hit,celebrate}` (30 / 72 / 30 frames over `CLIP_MS` 1250), all four facings as separate sheets, with a hover lift and a spotlight.
- **Cyan** is on the s41 loader (`S41_GHOST_FIGURES = {0: 'cyan', 1: 'violet'}`). Clips: idle 30 @30 (loop, engine-paced at 0.9 Hz), move 24 (2 tiles per cycle), move_in 3 @30, move_out 3 @30, turn 3 @25, power 12 @30 (loop), blink 3 @25 (an eyelid overlay clipped to `blink_clip`).

## 3 · Thief: engine clip × skin → r3c cells

| engine state | today (S38) | s49 record | cells · rate | front | side | back |
|---|---|---|---|---|---|---|
| standing | walk f0 + idle_break | `idle` | 27 @24, loop 1.125 s, clock from the idle entry | ✓ | ✓ | ✓ |
| walking | walk 12 f / 4 cells | `move` | 16 wf, distance, 4 tiles per cycle (556 ms at 7.2 c/s) | ✓ | ✓ | ✓ |
| departing (input) | — | `move_in` | the proof's 60 fps sequence: 13 cells (start f0-f4 × walk wf0-6, duplicates kept) | ✓ | ✓ | ✓ |
| turn cell | facing swap | `turn` | 11 cells on an (n, wf) grid: n = 24 fps time, wf = distance since the corner; n 5 = the move cell | ✓ | ✓ with 1 declared substitute (f4+wf6 → f4+wf5) | **GAP 0/11** |
| release from plain walk (T6 c) | — | `move_out_w1` … `_w4` | 9 @24 (375 ms), variant by the last walk bucket | ✓ ×4 | ✓ ×4 | W1, W3 ✓; W2, W4 partial 7/9 |
| release during start / turn (T7 a) | — | `move_out` | 9 @24 | ✓ | ✓ | partial 7/9 |
| look-ahead, side → camera | — | `look_s_cam` | 16 wf, same wf as move | — | ✓ | — |
| look-ahead, side → up | — | `look_s_up` | 16 wf | — | **GAP 0/16** | — |
| look-ahead, front → L / R (U = R) | — | `look_f_l`, `look_f_r` | 16 wf | partial 8/16, 4/16 | — | — |
| look-ahead, back → L / R | — | `look_b_l`, `look_b_r` | 16 wf | — | — | **GAP 0/16 each** |
| cash-out | celebrate 30 / 1250 ms per facing | `celebrate` (skin front) | 30 @24 = 1.25 s, ONE clip for every facing; the cells carry their own views (F F F S S B B S-R F…), f7 pre-mirrored | ✓ | | |
| idle break | idle_break 30 | `idle_break_a/_b` | 30 @24 | **GAP 0/30 each** (not in the export) | | |
| hit | hit 72 | — | — | **no r3c pose exists** (not in the r3c design) | | |

## 4 · Cyan: engine clip × skin → r3c cells

| engine state | today (s41) | s49 record | cells · rate | front | side | back |
|---|---|---|---|---|---|---|
| standing | idle 30 @30 | `idle` | 51 @30, loop 1.7 s | ✓ with **4 substituted cells** (f8-f11: the export has only the blink versions) | front only by design (`cyan_sim` idles in view F) | same |
| blink | overlay 3 @25 on `blink_clip` | `blink` | 5 @30, whole cells for idle n 8-12 of the first cycle after a stop; **no `blink_clip`, so the s41 overlay switches off** | ✓ | — | — |
| perk insert | — | `perk` | 26 @30 (867 ms), grin held f15-f24 = 333 ms | ✓ | — | — |
| moving | move 24 / 2 tiles | `move` | 12 ff, distance, **1.5 tiles per cycle**, continuous (reset only at a move edge) | ✓ | ✓ | **GAP 0/12** |
| departing | move_in 3 @30 | `move_in` | 5 @30 | ✓ | ✓ | **GAP** |
| stopping | move_out 3 @30 | `move_out` | 6 @30, then idle f0 front (clock reset) | ✓ | **GAP** | **GAP** |
| turn (67 ms before the cell) | turn 3 @25 | `turn_0839` (+ `turn_0172`, `turn_0506`) | 7 @30 per entry phase (T11 c) | 0.839 ✓; 0.172, 0.506 **GAP** | **GAP ×3** | **GAP ×3** |
| taunt | idle (declared fallback) | `taunt` | 38 cells over 1250 ms | ✓ | ✓ | **GAP** |
| strike / spook | power 12 @30 loop | — | — | **no r3c pose exists** | | |
| sprint (tik) | move, capped | `move` | as move, capped as today | | | |

## 5 · What a plain clip sheet CANNOT express (→ ENGINE-DELTAS.md)

1. **The thief on the s41-schema loader at all** (today it is on the S38 player path), with `side_faces: left`: the thief's side art faces screen-LEFT and is mirrored for R. The s41 ghosts are the opposite.
2. **Look-ahead 3/4 head on the want**: `k_LA = max(k_want, k_turn − 8, k_free)`, lead 2-8 frames (≤ 133 ms, ≤ 0.96 cell), the look record at the SAME walk index as `move`. A want change or cancel swaps on its own frame. Never during start, turn or stop.
3. **(c) mixes**: I-8 / T6 (thief stop, variant by walk bucket, baked), I-2 / T4 (start from idle-break B: not in the export, so the fallback is (a)), I-11 / T11 (cyan turn by entry phase: only 0.839 front is baked).
4. **Event-frame input response**: start, release and cash-out change the cell ON the input frame. Cell selection runs from event stamps, not from a sheet cadence.
5. **Two-axis cells**: the thief turn is (time n × distance wf). The start is one fixed 60 fps sequence from the input frame.
6. **Perk and taunt mouth holds**: baked into the cells. The engine must play perk unbroken and must not lay a blink over it.
7. **Clock origins and walk phase**: thief idle clock reset at the stop end. Thief walk phase reset at the input and at every turn corner. Cyan float phase continuous on distance at 1.5 tiles per cycle.
8. **Walk variants**: move / look_* / move_out_w* are sibling records keyed by the same walk index.
9. **No engine deformation or offset**: the json carries lift, drape and squash (G5, delta 13).
