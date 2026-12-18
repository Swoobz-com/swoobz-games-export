# ENGINE DELTAS · S49 thief + cyan sheets, ROUND 2 (completed export; spec for codotty; no code in this round)

rigotty, 2026-09-26. r2 = r1 with the export gaps G1-G6 closed: the items that described a missing cell or a fallback are rewritten (E3-7, E3-8, E4-9, E4-10, E5-11, E6-15, E8, E9); everything else is unchanged from r1. Presentation only, behind `?cast=s49`. The s38/s41 default paths stay byte-identical with the flag off. Rules come from KEY-POSES v2 §5 (T1-T13) + deltas 1-5, v3 deltas 8-10, v4 §1.4 / §7 (7′, 11-13), rulings R1-R13. Each rule below was checked OFFLINE by the emulator in `tools/s49_check.py` (`emulate_thief` / `emulate_cyan`). That emulator reproduces every proof-r3c lane from the sheets frame for frame (2064/2064 pose ids, `build/lanes.json`, none from a partial strip) and every new-cell lane built with the proof's own simulator (`build/lanes-new.json`, HARD A10). Use it as the reference implementation.

## E1 · Load the set
- A new manifest (`sheets.json`, s41 schema; BASE = the folder it is installed in). Two figures: `thief` and `cyan`. Every record keeps the s41 fields. The extra `s49` block carries `drive` (the rule), `cells` (the pose per cell) and, for the thief turn, `grid`.
- `partial` and `s49.gaps` are NOT for the loader. `load()` iterates `figures` only, so no change is needed for that.
- **The thief moves onto this loader.** Today the thief is drawn by `drawPlayer` from the S38 sheets. Under the flag, `drawPlayer` needs an s49 branch like `drawGhostS41`: root on the lane point, `cellBoard × cellPx / 27.5`, and the same display cache.
- **Mirroring:** `thief.s49.side_faces = 'left'`. For the thief, facing R mirrors the side skin and facing L does not. `SKIN_OF_FACING` is the other way round for the ghosts, so it must become per-figure.
- `celebrate` is never mirrored. Its cells carry their own views.

## E2 · Clocks and walk phase
1. **Thief idle** (`idle`, 27 @24, loop): n = floor(24·t) mod 27, with t from the idle entry. **Reset the origin at the end of the stop and the end of the celebrate** (v2 delta 1 / T1), so stop f8 hands over to idle f0 with no pop. The engine's `play.clockMs` idle (0.9 Hz breath) does not apply to this set.
2. **Thief walk** (`move`, 16 wf): wf = floor(16 · frac((s − phase0) / 4)). phase0 = 0 at the input and = the corner at every turn (the view swap hides the reset, T5). Today's `play.walkCells` runs on and never resets. That breaks the start and turn grids below.
3. **Cyan idle** (`idle`, 51 @30 loop): n from the idle entry, reset after the stop. Not the s41 `loopFrame(0.9 Hz)`: the sheet's own 30 fps.
4. **Cyan float** (`move`, 12 ff): ff = floor(12 · frac(s / 1.5)), with s = the ghost's odometer from its move start. `S41_WALK_TILES_PER_CYCLE.cyan` goes 2 → **1.5** for this set (`walk_cycle_tiles`). It is continuous through turns and taunts and resets only at a move edge (v2 delta 2).
5. **Refresh rate:** every time-driven pick is quantised to the 60 fps timeline since its event: k = floor(t · 60 / 1000). 90/120 Hz then shows the same pose sequence as the proof. The look-ahead cap stays in TIME (≤ 133 ms) (G4).

## E3 · Start and turn (two-axis cells)
6. **Thief start** (`move_in`, 13 cells @60, one-shot): cell = min(12, k) from the input frame. The stock `onceFrameAt` does exactly this. The walk takes over at k = 13 (start f5). This is exact only for a start from standstill at 7.2 cells/s, which is the only start the game has.
7. **Thief turn** (`turn`): n = floor(24·t) from the turn frame, wf from item 2. Look up `s49.grid["n,wf"]`; n = 5 → the `move` cell. At 60 fps the reachable pairs are exactly the 11 in the grid (f0 wf0-1 … f4 wf4-6), for any sub-frame corner offset.
   - r2: the grid is complete in all three views (front, side, back: 11 cells each). The side (4, 6) substitute is gone.
   - `pick()`'s skin fallback is never needed for the turn any more.
8. **Cyan start / turn**:
   - `move_in` 5 @30 from the input.
   - `turn_*`: 7 @30 from the turn frame (67 ms before the cell), with the variant picked by the float phase at entry (T11: nearest of 0.172 / 0.506 / 0.839).
   - r2: all nine records exist (`turn_0172`, `turn_0506`, `turn_0839` × front / side / back). Nearest phase on the circle (0.95 is nearest 0.172 via the wrap).

## E4 · Stop (T6 / T7)
9. Release from a PLAIN walk frame → `move_out_w{b}`, with b = W1..W4 = round(last wf / 4) mod 4 (the nearest walk key).
   - Release during start or turn → `move_out` (a).
   - 9 @24 = 375 ms (v3 delta 8), interruptible by input.
   - The body cut is on the release frame (input law). The soft bones settle over the cells.
   - r2: every stop record exists in all three views (W1-W4 and (a)); no fallback.
10. Cyan stop `move_out` 6 @30 in the travel view (r2: front, side and back exist). Then idle f0 front with the clock reset.

## E5 · Look-ahead (v4 §1.4, the distance form)
11. On plain-walk frames only: k_LA = max(k_want, k_turn − 8, k_free). It plays only if k_turn − k_LA ≥ 2.
    - It shows the look record at the **same wf** as `move` and ends on the turn frame.
    - Distance form: it starts when the remaining distance to the turn cell is ≤ 0.96 cell.
    - A want change inside the window swaps the record on its own frame. A cancel swaps back on its own frame.
    - The LA reads want / prog / walk index / dir and writes none of them. The body is identical with the LA on or off (checked: `I-15 | R3c LA OFF`).
    - Variant: side → `look_s_cam` (want U → `look_s_up`); front → `look_f_l` / `look_f_r` (want U → `look_f_r`); back → `look_b_l` / `look_b_r`.
    - r2: all six records are complete (16 wf each): `look_s_cam`, `look_s_up`, `look_f_l`, `look_f_r` (also LA-F-U), `look_b_l`, `look_b_r`.
    - One open gate reading on a new cell: `look_f_l` front wf4 (pose 6d483fad14cf) shows a 2.83 game px straight F_cloak-L run under gateotty's
      L2 COMP + R11 instrument (rim delta 54 > 10 = CUT). It is shipped as generated; gateotty / animotty rule (BAKE-LOG, NEW-CELLS.html C).

## E6 · Celebrate, perk, taunt, blink
12. Cash-out → `celebrate` 30 @24 = 1250 ms from the cash-out frame, whatever the facing (RG-C5: one clip). Then idle front, clock reset, facing D (v3 delta 9).
13. **Cyan perk** 26 @30, unbroken (the grin is held f15-f24 = 333 ms, baked). v3 delta 10: start it only if the ghost is not released within 867 ms.
14. **Cyan taunt** 38 cells / 1250 ms from the taunt frame. A junction during the taunt swaps the view at the same n (T12). Aim by screen side only.
15. **Cyan blink:** whole cells `blink` 0-4 replace idle n 8-12 in the FIRST idle cycle after a stop. There is no `blink_clip`, so `blinkRect()` returns null and the s41 eyelid overlay must stay off for this set. It would lay the old lid over the new art.
    - r2: the `idle` record holds the plain f8-f11 (no substitute). The blink plays only where the engine puts the `blink` cells.
    - Fact from the generator: the proof simulator (`script_r3.cyan_sim`) passes `n % 51` with `blink_at = 8` after a stop, so in the proof's
      own model the blink would repeat every idle cycle after a stop; no proof lane reached a second cycle. The s41 rule (blink its own clip,
      first cycle after a stop) is the one this bake emulates. Which one the game wants is animotty's / the orchestrator's call.

## E7 · Switch-offs (v1 Part D, G5, delta 13)
16. No engine bob, breath scale, squash, stretch, lean or tilt, and no ground, hover or lift offset on either figure. The json carries all of them.
    - The thief's `PLAYER_ART_LIFT_CELLS` hover, `PLAYER_BOB_FRAC` and `playerAlive()` rot/scale stand down on this set.
    - The contact shadow stays: the proof composes it at the root (0.62 × 0.26 tile ellipse whose top edge touches the root).
    - The thief spotlight ring is not in the proof. Codotty and the user decide.
17. Lava rim (`WARM_CLIPS` idle/move): not part of the proof. If kept, it must be re-baked for the new cells (E1 rim path) and judged in game.

## E8 · States with no r3c cells (need a decision, not code) · RESERVED slots in `sheets.json` `s49.reserved`
18. **Thief hit** (72 f today) and **cyan strike / spook** (`power`): r3c has no pose for them.
    - `pick()` would fall back to idle, which silently removes gameplay feedback.
    - Options: keep the figure on its old set until they exist (the cast set is per figure), or design them (animotty) + export (rigotty).
19. **Thief idle-break A/B**: in the v2 design, not in the export (0/30 each). G7: animotty is writing the spec; r2 does NOT generate them.
20. The manifest carries `s49.reserved` = {thief: idle_break_a, idle_break_b, hit; cyan: power} with status "awaiting animotty spec". The
    loader iterates `figures` only, so these slots cost nothing until they are filled.

## E9 · Budget facts for the S45 measurement (sheet numbers only)
Decoded RGBA of the playable sheets at 2x board:
- thief 27.97 MiB (462 cells) (r1: 20.83 MiB, 344 cells)
- cyan 22.42 MiB (328 cells) (r1: 14.01 MiB, 205 cells)
- for scale, the s41 cyan today is ≈ 11.8 MiB

The S45 12 MiB/figure budget is a display-cache budget and is measured in game (G2). The one-shots (move_in duplicates, turn grid, stop variants) are candidates for the lazy one-shot path (lever b).

## E10 · Reduced motion (G6)
The spec leaves this to the running game. What the sheets allow without new art:
- LA off → plain `move`
- stop (c) → (a)
- perk skipped → idle
- taunt kept (it is gameplay information)
- walk kept

Decision for codotty + animotty.
