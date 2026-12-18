# S11 harbour — layers that must move separately later

Coordinates are backdrop px of `art/s11/backdrop/desktop-s11.png` (2752x1536, same frame as d14). The phone plate
`art/s11/backdrop/phone-s11.png` is the window x 1000-1752, y 199-1536 at 2.043 px per backdrop px, so a layer cut for
desktop is cut again from the phone plate at (x-1000)·2.043, (y-199)·2.043 when it falls inside that window.
Round 1 delivers both plates FLAT. Nothing below is cut yet.

## A. Must be separate before the plate can ship (they already move or are already overlaid in the game)

| # | layer | where | why it must be its own layer | how |
|---|---|---|---|---|
| A1 | Water mask for the water light (`WATER_MASK`) | whole harbour | The mask was kept byte-identical on purpose (it drives the board layout). The old hull strip y ≈ 454-526 under both ships (x 742-1168 and 1597-1980) is now water in the picture but land in the mask, so the water-light shimmer skips it. | Either accept it (soft-light, subtle), or give ambient.js its own light mask while the layout keeps reading the old one (2 lines, needs a decision: it is a code change beyond "lines that point at the backdrop"). |
| A2 | Cannon rig plates (basepatch, carriage, barrel, occluder bl/br/phone, phone bastion) | bl x 120-410 y 1100-1380, br x 2372-2675 y 1100-1380; phone sprite = d14 rect (0,1030)-(540,1536) | They are d14 pixels drawn over the plate. Regraded in this preview (`art/s11/rig/swoob_rig_v2_s11.png`, per-channel gain, `art/s11/rig/REGRADE.json`); geometry and alpha untouched. | A proper re-cut from the new plate (rigotty/plateotty) + gateotty's 0 px plate match, before shipping. The regrade is a preview stop-gap. |
| A3 | Ambient flag + crab sprites (`art/s8/v4/out/ambient_{flag,crab}_strip.png`) | flag feet (372,240) and (1545,325); crab paths y 505 (x 205-420) and y 352 (x 1160-1560) | d14-graded sprites over a warmer plate. Their anchors (tower top, beach) did not move (ECC ≤ 1 px). | Regrade like A2, or re-cut from the new plate. |
| A4 | Shadow plates `shadow_bl/br` in the rig atlas | under the guns | Left untouched (constant dark RGB + alpha); check they still read on the darker bastion floor. | Look at a recoil frame; adjust alpha only if needed. |

## A5. Already separate (round 3 supersedes round 2)
- `art/s11/layers/ships_r3_sheet_rgba.png` + `ships_r3_placement.json` (colour-corrected ships, pennants removed; skull flags placed in plate px: L 769-829 x 134-185, R 1906-1966 x 130-181). Env under them: `art/s11/work/r3_env_graded.png` (ship-free).
- `art/s11/layers/ships_r2_sheet_rgba.png` (both big ships keyed, sheet px) + `ships_placement.json` (plate bbox L 780,33-1145,447 / R 1621,64-1949,447, scale 0.346). The env take R2-D1 b is ship-free (`art/s11/work/r2d1_b_reg_noflag.png`), so hull bob / sail billow can be layered without re-cutting.
- Phone ship bows are baked into phone-s11.png (top corners only).

## B. Environment layers for the living plate (next rounds)

| # | layer | region (backdrop px) | motion it enables |
|---|---|---|---|
| B1 | Left big ship: hull | x 714-1140, y 330-454 | slow bob (≤ 1.5 px), roll ≤ 0.5° |
| B2 | Left ship: each sail + the jib (3-4 pieces) | x 740-1060, y 20-400 | billow / breathe, independent of the hull |
| B3 | Left ship: flags / pennant | top of the mast, x 770-860, y -20-70 (partly off-canvas) | flutter |
| B4 | Right big ship: hull | x 1623-2008, y 330-450 | bob / roll |
| B5 | Right ship: sails (skull sail separate) + jib | x 1650-2008, y 16-400 | billow |
| B6 | Right ship: flags / pennants | x 1830-1935, y 16-120 | flutter |
| B7 | Cabin window lights, both ships | stern windows (left ≈ x 745-790 y 320-360; right ≈ x 1940-1990 y 300-350) | warm flicker (additive) |
| B8 | Ship reflections on the water | under each ship, y 454-650 | wobble / break up with the water; also lets the reflection be toned down above the top row |
| B9 | Water surface | the mask's water area | ripple drift (today's water light), sun glints |
| B10 | Foam lines | along the beach (y ≈ 400-430), walls, jetties, bastion feet | slow lap in / out |
| B11 | Campfire flame + its glow on the sand | x 1380-1470, y 250-340 | flame loop + light breathing |
| B12 | Tower / wall torches and lanterns (if the final plate keeps them) | per torch | flicker |
| B13 | Palms: top-left group, top-right group, beach palms, bastion foreground leaves (bl x 0-300 y 1380-1536, br x 2450-2752 y 1350-1536) | per palm | sway (foreground leaves slower, larger) |
| B14 | Parrot on the back wall | x 1250-1300, y 10-90 | idle hop / head turn |
| B15 | Beach treasure chest + coins | x 1200-1340, y 190-320 | glint (this is the HERO band board-fx reads: x 1200-1510, y 190-355; do not move it) |
| B16 | Sun haze / light shafts, top-left | x 0-900, y 0-500 | slow breathing; can be dimmed for readability |
| B17 | Vignette | frame edges | code (CSS), not art |

## C. Not in round 1 (next round, per Tim)
Small play boats, rafts (a/b/c + break/return strips), chests (+ lid strip, coins), foam/ripple/shadow per cell: they are
the board, drawn by board-fx.js over the plate, and get re-rendered to match this plate in the next round.
