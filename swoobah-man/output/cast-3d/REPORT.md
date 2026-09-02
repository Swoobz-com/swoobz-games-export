# CAST 3D PASS - five variants, one camera

`node _preview-cast3d.mjs <srcdir> <tag> [--shadow] [--lift <cells>] [--relit]`, then `--compose`.
Pass constants: shadow rx 0.62 / ry 0.26 cell, `rgba(0,0,0,0.55)` solid to 0.62 of the radius then run
out to 0; lift 0.22 cell (board grammar: `js/boardxl.js` pellet lifts 0.235); relight ramp smoothstep
1.18 (alpha-bbox top-left) to 0.50 (bottom-right) on RGB, plus a 1 px inner rim on the bottom-right
facing alpha edge blended 0.70 toward basalt `#2B2329` (`js/game.js` `PAL.floor`).

## 1. WCAG CONTRAST - sprite vs the stone it stands on
Sprite colour = alpha-weighted mean RGB of `main_U.png` in the dir that run photographed. Stone colour
= mean RGB of the annulus from the sprite radius out to +1 cell, read on `<tag>-plate.png`, the board
shot taken BEFORE any sprite is drawn, so neither the sprite nor its own contact shadow contaminates
the number it is compared against. Desktop 1600x900, DPR 1.

| variant | position | sprite mean | stone ring mean | ring px | contrast |
|---|---|---|---|---|---|
| B-flat | near (13,27) | `#995A61` | `#402632` | 3238 | **2.600:1** |
| B-flat | far (13,1) | `#995A61` | `#502F33` | 1567 | **2.229:1** |
| B-shadow-lift-relit | near (13,27) | `#7B474E` | `#402632` | 3238 | **1.858:1** |
| B-shadow-lift-relit | far (13,1) | `#7B474E` | `#502F33` | 1567 | **1.594:1** |

Project reference numbers (`docs/REF-MOTION-AND-ART.md` §A1): Mario Party 2.78:1, old cast 1.36:1. The
relight lowers the sprite mean from `#995A61` to `#7B474E`, moving the ratio down by 0.742 near and
0.635 far. The ramp darkens more area than it lightens: the gain crosses 1.00 where the smoothstep
reaches 0.265, 34 percent along the alpha-bbox diagonal, so 1.18 lands on the corner only.

## 2. SHADOW VISIBILITY - pixels darker than `B-flat-desktop.png` by >8/255 mean RGB, 2.4 x 2.4 cell window

| variant | near window (2450 px) | far window (1190 px) |
|---|---|---|
| B-shadow | 29 | 22 |
| B-shadow-lift | 205 | 123 |
| B-shadow-lift-relit | 359 | 172 |

At lift 0 the ellipse sits under an opaque sprite of radius 0.70 cell against a shadow of rx 0.62 cell,
so almost none of it reaches the plate; 29 and 22 are at the noise floor of the animated lava. The
relit row also counts the sprite body darkening, so only the first two rows are a clean measurement.

## 3. SPRITE DIAMETERS - CSS px at each anchor cell, identical in all five runs
Desktop 1600x900 DPR 1 (canvas 1568x746) - pixel7 412x915 DPR 2.626 (canvas 998x1428).

| position | who | cell | desktop | pixel7 | | position | who | cell | desktop | pixel7 |
|---|---|---|---|---|---|---|---|---|---|---|
| spawn | main | 28,23 | 26.86 | 7.64 | | c-far | chaser | 33,1 | 22.23 | 6.32 |
| far | main | 13,1 | 20.18 | 5.74 | | c-mid | chaser | 5,20 | 29.08 | 8.27 |
| ghosthouse | main | 13,13 | 23.47 | 6.67 | | c-tunnel | chaser | 56,13 | 25.42 | 7.23 |
| tunnel | main | 0,13 | 23.68 | 6.73 | | c-near | chaser | 33,27 | 31.79 | 9.04 |
| near | main | 13,27 | 29.00 | 8.24 | | c-spawnrow | chaser | 36,23 | 29.75 | 8.46 |

Lift at near = 0.22 x 20.71 = 4.56 CSS px; at far = 0.22 x 14.41 = 3.17 CSS px. B-flat reproduces the
optB row of `output/cast-preview/CAST-OPTIONS.png`: same tile sizes, same diameters, mean absolute
pixel difference 0.61/255 with 1.7 percent of pixels off by more than 3, which is the lava and the
pellet drift at a different animation phase, not the sprites.

## 4. FILES (all under `output/cast-3d/`)
- `CAST-3D.png` 3932x2744 - rows B-flat / B-shadow / B-shadow-lift / B-shadow-lift-relit /
  A-shadow-lift-relit x cols quad-near, quad-far, c-near, pixel7-crop; every tile at native size.
- `CAST-3D-1x.png` 370x736 - the desktop `crop-near` per row at true 1:1, 124x124 px, the camera's 4x
  nearest zoom undone with an exact BOX/4 reduction.
- `optB-relit/` and `optA-relit/` - 16 PNG each: `main_U/D/L/R` + `chaser_U/D/L/R` at 256 RGBA plus
  `_96` premultiplied LANCZOS, the same file contract optA and optB ship.
- Per tag (5 tags): `-plate.png` `-desktop.png` `-pixel7.png` `-pixel7-crop.png` `-measure.json`, plus
  `-crop-<pos>.png` and `-quad-<pos>.png` for spawn far ghosthouse tunnel near c-far c-mid c-tunnel
  c-near c-spawnrow. Helpers: `_relit.py` `_compose.py` `_rows.json` `_contrast.json`.
