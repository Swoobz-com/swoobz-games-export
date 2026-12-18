# MAPPING · completed export → engine sheets (thief + cyan, S49 round 2)

rigotty, 2026-09-26. r2 = the r1 mapping (`output/cast-s49-sheets/MAPPING.md`) with the export gaps G1-G6 closed. Board scale, cells, clocks and every engine rule are unchanged from r1. Only the coverage columns changed. Machine form: `build/plan.json` and the `s49` block of every record in `sheets.json`.

Source of truth:
- the COMPLETED export `export/` (thief `e717e87e0c2b1d7299579f2c31c6d02a`, 368 poses; cyan `1c47967f6c21d63ee5b2ecae9e4ee253`, 323 poses)
- built from proof-r3c/export (thief `06d90288…`, 282 poses; cyan `59a8409b…`, 197 poses) plus 86 thief and 126 cyan poses from the same generator
- the labeller explains every pose of the completed export: 0 unexplained

## 1 · Board scale and cells: unchanged from r1
- tile = 27.5 board px = 55 sheet px (2x)
- thief 1.000 and cyan 0.6111 board px per rig unit, rest 2.00 tiles
- cells: thief 128 × 124, root (64, 120); cyan 128 × 140, root (64, 138)

The new poses fit inside the r1 uniform cells. The cyan stays 1.22× the s41 cyan (flagged for G8, as in r1).

## 2 · Thief: engine clip × skin → cells (✓ = every reachable cell exists)

| engine state | record | front | side | back | r1 |
|---|---|---|---|---|---|
| standing | `idle` 27 @24 | ✓ | ✓ | ✓ | same |
| walking | `move` 16 wf | ✓ | ✓ | ✓ | same |
| departing | `move_in` 13 @60 | ✓ | ✓ | ✓ | same |
| turn | `turn` 11-cell (n, wf) grid | ✓ | ✓ **(4,6) real cell** | ✓ **new 11/11** | side had a substitute; back 0/11 |
| stop (a) | `move_out` 9 @24 | ✓ | ✓ | ✓ **new n0-1** | back partial 7/9 |
| stop (c) | `move_out_w1..w4` 9 @24 | ✓ | ✓ | ✓ **W2/W4 new n0-1** | back W2/W4 partial |
| look-ahead, side → camera | `look_s_cam` | | ✓ | | same |
| look-ahead, side → up | `look_s_up` | | ✓ **new 16/16** | | 0/16 |
| look-ahead, front → L / R (U = R) | `look_f_l`, `look_f_r` | ✓ **new 8 + 12** | | | 8/16, 4/16 |
| look-ahead, back → L / R | `look_b_l`, `look_b_r` | | | ✓ **new 16 + 16** | 0/16 each |
| cash-out | `celebrate` 30 @24, one clip | ✓ | | | same |
| idle break | `idle_break_a/_b` | **RESERVED (G7)** | | | gap |
| hit | `hit` | **RESERVED (G8)** | | | gap |

## 3 · Cyan: engine clip × skin → cells

| engine state | record | front | side | back | r1 |
|---|---|---|---|---|---|
| standing | `idle` 51 @30 | ✓ **plain f8-f11 (no blink)** | (front only by design) | | f8-f11 were blink substitutes |
| blink | `blink` 5 @30, whole cells | ✓ | | | same |
| perk | `perk` 26 @30 | ✓ | | | same |
| moving | `move` 12 ff / 1.5 tiles | ✓ | ✓ | ✓ **new 12** | back 0/12 |
| departing | `move_in` 5 @30 | ✓ | ✓ | ✓ **new 5** | back gap |
| stopping | `move_out` 6 @30 | ✓ | ✓ **new 6** | ✓ **new 6** | front only |
| turn | `turn_0172 / _0506 / _0839` 7 @30 each | ✓ **0172, 0506 new** | ✓ **all 3 new** | ✓ **all 3 new** | 0839 front only |
| taunt | `taunt` 38 / 1250 ms | ✓ | ✓ | ✓ **new 38** | back gap |
| strike / spook | `power` | **RESERVED (G8)** | | | gap |

## 4 · Reserved slots (G7 / G8)
`sheets.json` → `s49.reserved`:
- thief `idle_break_a`, `idle_break_b` (G7)
- thief `hit` (G8)
- cyan `power` (G8)

Each slot has the status "awaiting animotty spec" and no cells. `plan.json` still lists the idle-break A/B cells as gaps, with `reserved_for`. r2 generated none of them.

## 5 · What a plain clip sheet cannot express
Unchanged from r1 §5. See `ENGINE-DELTAS.md` (r2), where the fallback items are rewritten.
