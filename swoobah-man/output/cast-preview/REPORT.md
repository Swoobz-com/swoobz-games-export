# CAST OPTIONS - optB (sheet-derived) / optC (individual gens)

## 1. KEYING - `python tools/keygreen.py <raw> <out>`, defaults, each raw keyed once
| raw | screen_rgb sampled | alpha bbox | **green_dominant_band_px** |
|---|---|---|---|
| sheet-main.png 2048sq | 7,213,34 | 136,119 - 1920,1923 | **0** |
| sheet-chaser.png 2048sq | 5,213,16 | 188,143 - 1873,1899 | **0** |
| main-U.png 1536sq | 0,216,27 | 360,344 - 1087,1178 | **0** |
| main-D.png 1536sq | 1,210,40 | 392,273 - 1148,1244 | **0** |
| main-L.png 1536sq | 1,220,33 | 389,348 - 1167,1173 | **0** |
| main-R.png 1536sq | 0,215,47 | 271,217 - 1326,1298 | **0** |

The band count is 0 on sheet-chaser and the matte was still wrong. keygreen kills every pixel with
`g > max(r,b)*1.35 + 18`; the hunter IS that green, so the rule punched his knitted beanie, both eye
sockets and the lens fills out of the matte - 2415 alpha components instead of 4 - and the despill
then ran around those phantom holes and drained the green out of 512,356 surviving body pixels (mean
dRGB 39). Repaired in the build from the tool's own two published numbers: inside the filled
silhouette any pixel further than tol (60) from the sampled screen colour is character, so its alpha
goes back opaque, and the despill band is recomputed against the repaired matte. Restored 468,228 px
on sheet-chaser (165/401/14/255/440 on the others), kept 7,586 px transparent as real see-through
gaps, band count after repair 0, components after repair 4 per sheet - one per quadrant, both sheets.

## 2. SPRITE DIAMETERS - `optB-measure.json`, CSS px at each anchor cell
desktop 1600x900 DPR 1 (canvas 1568x746) - pixel7 412x915 DPR 2.626 (canvas 998x1428)

| position | who | cell | desktop | pixel7 | | position | who | cell | desktop | pixel7 |
|---|---|---|---|---|---|---|---|---|---|---|
| spawn | main | 28,23 | 26.86 | 7.64 | | c-far | chaser | 33,1 | 22.23 | 6.32 |
| far | main | 13,1 | 20.18 | 5.74 | | c-mid | chaser | 5,20 | 29.08 | 8.27 |
| ghosthouse | main | 13,13 | 23.47 | 6.67 | | c-tunnel | chaser | 56,13 | 25.42 | 7.23 |
| tunnel | main | 0,13 | 23.68 | 6.73 | | c-near | chaser | 33,27 | 31.79 | 9.04 |
| near | main | 13,27 | 29.00 | 8.24 | | c-spawnrow | chaser | 36,23 | 29.75 | 8.46 |

## 3. IDENTITY DRIFTS OBSERVED (facts)
- sheet-main D: beanie roll pulled UP over the lower face with the glasses on the brow above it; in Tim's plate the order is inverted - glasses low over the eyes, beanie roll above.
- sheet-main D: lenses semi-transparent, both eyes read through them; Tim's plate lenses are opaque dark.
- sheet-main L and R: the cream label is absent. Present in Tim's plate in all 4 directions (one plate, rotated) and in sheet-main U and D.
- sheet-chaser: sunglasses pushed up onto the dome with white sclera + green iris showing below them; in Tim's plate the hunter's lenses are opaque WHITE slit shapes and ARE the eyes.
- sheet-chaser U: glasses folded flat across the back of the head, lenses not visible.
- main-D: arms and feet present, full standing body with a ground shadow - absent in Tim's plate and in sheet-main, both of which are head-only.
- main-U and main-L: feet present; a knot/nub on the beanie crown that sheet-main does not have; sunglasses pushed up off the face onto the beanie.
- main-L: the cream label sits on the SIDE of the beanie, not on the front roll.
- main-R: head only, no body, no feet, framed much closer than its three siblings - raw alpha bbox 1055x1081 px vs 731x838 (U), 760x975 (D), 782x829 (L) on the same 1536sq canvas; after the square fit the R head is ~1.4x the U/D/L head.
- optC main U/D/L: the fit is on the whole body, so the head is roughly half the sprite; in optA0/optA/optB the head IS the sprite.

## 4. FILES WRITTEN (all under `output/cast-preview/`)
- `optB/` - main_U/D/L/R + chaser_U/D/L/R at 256px and `_96` (16 PNG) + `optB-sheet.png`
- `optC/` - the same 16 PNG (main from the individual gens, chaser copied from optB) + `optC-sheet.png`
- `optB-desktop.png` `optB-pixel7.png` `optB-pixel7-crop.png` `optB-measure.json`, plus `optB-crop-<pos>.png` and `optB-quad-<pos>.png` for spawn far ghosthouse tunnel near c-far c-mid c-tunnel c-near c-spawnrow
- `optC-*` - the same 24 files
- `CAST-OPTIONS.png` 2816x2178 - rows optA0/optA/optB/optC x cols quad-near, quad-far, pixel7-crop; every tile pasted at native size, nothing resampled
- `CAST-OPTIONS-1x.png` 460x732 - the desktop crop-near at true 1:1, 124x124 px per row (the camera's 4x nearest zoom undone with an exact BOX/4 reduction)
- `REPORT.md`

Sprite contract matched to optA (measured off it): 256x256 RGBA, alpha bbox fitted so max(w,h)=221 px
and centred (17-18 px gutter = 8% of the content), `_96` a premultiplied LANCZOS downscale of the 256.
