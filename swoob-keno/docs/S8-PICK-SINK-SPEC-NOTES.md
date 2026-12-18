# S8 pick-sink spec — scratch notes (game-designer, 2026-09-24)

Working notes behind `HIT-RULES-D14.md` § S8. The rules live there; this file only keeps the evidence and the
reasoning that did not fit.

## Evidence I measured (not guessed)

- **Badge contrast:** `.cell-badge` text `#F4E6C4` on plate `#3A2416` (framework/arcade.css, badge block) = **11.75:1**.
  The plate is opaque, so the ratio does not depend on what is behind the tile.
- **Centred numeral over bare lagoon:** numeral `#F6E5BC` against four lagoon samples of
  `tripo-brief/ref/game-now-desktop.png` (1440x900): (250,560) 1.36:1 · (290,700) 1.57:1 · (1180,560) 1.39:1 ·
  (700,690) 1.77:1. The darker water in front of the top-row ships (420,320)/(1000,320) = 4.29 / 4.13:1, which also
  fails 4.5:1. **Conclusion:** a numeral may never sit on a tile without a raft, not even for one frame. That rule
  drives the timing of UNPICK (numeral waits until the raft is back) and PICK (numeral leaves in 60 ms, before the
  planks open).
- **Top row sits over the ships, not over water** (same screenshot: tiles 1-2 over the white ship, 7-8 over the black
  ship). So if the raft vanished and the backdrop showed through, four tiles would show a ship hull. Hence a mandatory
  `water_cell` patch, identical on all 40 tiles.
- **Picks persist across rounds:** `js/round.js` `next()` only flips phase and clears the outcome; `state.picks` stays.
  RESET therefore returns picked tiles to water + boat, not to rafts.
- **Quick pick / same numbers replace the set in one call** (`round.quickPick`, `setPicks`), so a quick pick is a set
  diff: up to 10 tiles leave and up to 10 enter in the same frame.
- **Strip frame budget:** decoded RGBA for the whole S8 list = 22.17 MiB (python, frames x w x h x 4). Slowest strip
  step in any mode = 18.0 ms/frame (boat_wreck in turbo), above one 60 Hz frame (16.7 ms), so no frame is skipped.

## Jev (TypeSafe, one batched call, `jev-1.13.0`, 1065 in / 225 out tokens)

Request and raw response are in this session's scratchpad (`s8-rules.req.json`, `s8-rules.json`); I was told not to
write to `output/`. Jev advises, I decide; below 0.50 confidence the policy default (my own read) applies.

| question | Jev choice | probabilities | conf | ruling |
|---|---|---|---|---|
| chest_base | water | water .87 / raft_returns .13 | 0.74 | **followed**: the chest floats in the water hole |
| numeral_on_chest | covered | covered .48 / badge .44 / centred .08 | **0.21** | below 0.50, policy default: **badge kept** (reasons in § S8.5) |
| quick_pick_timing | stagger_index | stagger_index .61 / simultaneous .34 / random .05 | **0.41** | below 0.50, policy default; my read is the same: **30 ms index stagger** |
| unpick_ms | ms120 | 120 1.00 / 200 0.00 / 300 0.00 | 1.00 | **followed**: 120 ms, overriding the orchestrator's ~200 ms suggestion (reasons in § S8.3) |
| turbo_pick_beats | no | no .90 / yes .10 | 0.80 | **followed**: pick-phase beats are not in the turbo set |
| judgement (noul) | 0.68 | — | — | a human call is needed on the style choices: they go to Tim as § S8.14 |

## Alternatives I rejected (short)

- **Boat pops onto the raft, then the raft gives way** (the literal reading of Tim's sentence). The raft is only
  ~8 % S thick, so the boat falls ~8 % S, which is 4-6 px on a 44-78 px phone tile. It reads as a settle, not a fall,
  and costs ~120 ms more. Chosen instead: the planks open and the boat drops 28 % S from above into the gap. Asked as
  Tim Q2.
- **Raft returns under the chest.** A raft means "not claimed", so a raft under a chest would mix two states. Tim also
  said the chest replaces the tile.
- **Reverse-playing the whole 8-frame break for unpick.** 8 frames in 100 ms is 12.5 ms per frame, below one 60 Hz
  frame, so the displayed frame set would depend on the refresh rate. A 5-frame subset [6,4,2,1,0] at 20 ms per frame
  is deterministic on 60 Hz and up.
- **Rendering the boat drop, sink and resurface in Blender.** One idle frame plus CSS translate and a waterline clip
  costs 0.8 MiB instead of about 12 MiB. Known artefact: the clip is a straight line while the true waterline on a 3/4
  hull is an ellipse, so for about 50 ms the stern can show "under" water. Fallback if artotty rejects it: a baked
  `boat_sink` strip (6 f, 432x488, +4.8 MiB).
- **Chest scale overshoot 1.06 on arrival.** A tile-filling chest (88 % W) at 1.06 grows to 93 % W and leaves no gap.
  The overshoot moves to position instead (it breaks the surface at -4 % S).
- **Compressing pick beats in turbo.** Picks happen at the player's pace and never block anything, so there is no
  speed to gain. It would also add a third const set to verify.
