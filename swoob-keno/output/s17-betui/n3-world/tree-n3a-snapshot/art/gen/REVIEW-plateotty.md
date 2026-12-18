# REVIEW — swoob-keno landscape sea pack (plateotty, 2026-09-18)

Scope: four classes into `art/gen/`. Nothing dispatched. No game file, no source file touched.
Spend **$1.35** of $5 (9 generations x $0.15, `fal-ai/nano-banana-pro` + `/edit`). Full generation
history, prompt blocks and constraint deltas: `art/PACK-LOG.md`.

Every number below is measured on the **shipped** file, after the resample, by
`gen/lib_measure.py`. Re-runnable: `pick_sea.py` -> `cut_gun.py` -> `cut_boats.py` ->
`assemble.py` -> `make_qa.py`. Machine-readable: `gen/manifest.json`.

---

## 1. Measurement table

### 1a. Plates (full frame, and the board band)

| file | size | mean L | p90 L | mean bright | mean S | residue % | edgevar | **band mean L** | gate |
|---|---|---|---|---|---|---|---|---|---|
| `sea/sea_landscape.png` | 2048x1143 | 35.3 | 79.8 | 41.8 | 0.547 | 0.000 | 87.4 | **29.0** | **PASS** <=30 |
| `phone/sea_portrait.png` | 1152x2064 | 29.1 | 53.6 | 36.5 | 0.634 | 0.000 | 65.0 | **25.1** | **PASS** <=30 |

Band = the board rectangle: desktop 62 % x 70 % centred; phone 92 % x 55 %, top at 14 %.
**No post-darkening was applied to either plate.** Both reached the gate in the generation.

### 1b. Board-band intrusion (material classifier, control = 0.0000 % on known-empty water)

| candidate | band L | band rock % | band surf % | frame rock % | max vertical L step (panel seam) | verdict |
|---|---|---|---|---|---|---|
| A2 | 28.7 | 4.465 | 6.518 | 13.73 | 0.74 | reject |
| B2 | 23.5 | **0.159** | 2.579 | 1.85 | 0.91 | reject |
| B3 | 25.9 | 4.609 | 4.564 | 28.60 | **7.68** | reject |
| **B4 (shipped)** | **29.0** | 5.089 | 5.453 | **29.69** | **0.64** | **accept** |

### 1c. Boats (all three from ONE generation, one camera, one scale)

| tier | source px | cell sprite @ shared scale 0.03211 | mean L | **mean brightest** | **mean S** | residue % | IoU idle-vs-lit | alpha max delta | edgevar (at display size) | lit light mean L |
|---|---|---|---|---|---|---|---|---|---|---|
| wood (dinghy) | 605x396 | 19x13 in 44 | 69.5 | **90.1** | **0.633** | 0.000 | **1.0000** | 0 | 4368.7 | 108.8 |
| steel (patrol) | 861x710 | 28x23 in 44 | 69.5 | **88.6** | **0.612** | 0.000 | **1.0000** | 0 | 1889.6 | 95.8 |
| cruiser | 1121x897 | 36x29 in 44 | 69.6 | **88.8** | **0.618** | 0.000 | **1.0000** | 0 | 2605.2 | 95.9 |

Headroom law (brightest <= 148, S >= 0.45): **PASS on all three, with 57–59 points of headroom.**
Tier reads as size because ONE scale factor is applied to all three (19 -> 28 -> 36 px long side).

### 1d. Gun layer

| construction | size | composite-back mean abs dRGB | px differing > 1 | silhouette IoU vs the plate's own gun | verdict |
|---|---|---|---|---|---|
| `gun/gun_cut.png` (cut from the plate) | 428x287 | **0.2587 / 255** | 1 803 (2.76 % of 65 274) | 1.0000 by construction | **ship** |
| `gun/gun_gen.png` (generated, keyed) | 1575x1362 | not alignable | **0.7697** | reject for shipping |

The residual diff on the cut is the 0.8 px matte feather at the polygon boundary, nowhere else.
`gun/base_patch.png` carries the same region with the gun removed and the rock extended inward, so
a recoil reveals stone, not a hole (proof strip in `qa_montage.png`).

### 1e. Luminance ladder, in the assembled place (desktop mock)

| rung | mean L | monotone? |
|---|---|---|
| sea, open water only | 22.5 | — |
| sea, board band | 29.0 | ^ |
| **emplacement (rock + turret)** | **63.6** | ^ |
| **boat hulls** (wood / steel / cruiser) | **69.5 / 69.5 / 69.6** | ^ |
| **lit volt hull light** | **98.8 / 99.6 / 112.5** | ^ |
| surf / rim collars | 92.2 | (world accent, outside the ladder) |

**The ladder is monotone: sea < emplacement < boats < lit hull light.** It was NOT monotone before
the grade — steel 48.4 and cruiser 51.8 sat below the emplacement's 59.4.

### 1f. Register (edge density, all in ONE pixel frame: the assembled 2048 mock)

| class | edgevar | display px |
|---|---|---|
| sea, open water | 19.7 | 2048 wide |
| emplacement rock | 176.3 | — |
| gun (cut) | 336.1 | 318x213 |
| steel boat | 1 889.6 | 117x96 |
| cruiser | 2 605.2 | 117x93 |
| **wood dinghy** | **4 368.7** | 117x76 |

---

## 2. Verdict per class

**SEA PLATE — ACCEPT (B4).** The rejection of round 1 is answered: this is a map, not a wallpaper.
It has a horizon, a sky, a moon, a cloud band and four basalt emplacements with genuine faceted
volume, and the guns aim inward at the board. It reached band L 29.0 in the generation, so the
gate is met with no post-darkening — which matters, because darkening a plate to pass a gate also
darkens the thing the gate exists to protect. The pick was contested and I lost the first argument
to my own instrument: my eye preferred A2 for its rock volume, and the census said A2 put 4.47 % rock
inside the board rectangle against B2's 0.16 %. B2 then failed on the axis that actually caused the
rejection — its stone is teal-tinted, one substance with the water (frameRock 1.85 %) — so the round
resolved by patching material separation onto B2's composition and then removing the panel seam my
own prompt wording had created. B4 carries both fixes: frameRock 29.69 %, seam step 0.64 L.
**Residual:** 5.09 % rock and 5.45 % surf inside the board rectangle, concentrated in two cells —
cell 32 and cell 39 (bottom row, outer columns) sit on stone at 80.4 % and 79.5 % cover, mean L 76.
Against opaque DS cells that reads fine in the mock; against translucent cells it will cost contrast
on exactly two numbers.

**PHONE PLATE — ACCEPT.** First fire, no re-roll. One emplacement bottom-left, grey basalt, dark
water, horizon and moon above, band L 25.1. The board placement is solved rather than assumed: the
horizon measures at 14.2 % of the height and the rock rises from the bottom, so 14 % is the joint
minimum of sky-behind-the-top-row and rock-behind-the-bottom-row. **Residual:** the emplacement came
out larger than asked (roughly 45 % of the frame width against the 34 % specified), which is why the
legal window for the board is as tight as it is.

**GUN LAYER — ACCEPT the cut, REJECT the generation.** The brief's own acceptance test is a pixel
diff of the composite-back, and that test is decisive: a plate cut from the sea plate returns
mean 0.2587/255 with the residual confined to the matte feather, while the generated plate — on-model,
same angle, same light, clean key — registers to the painted base at silhouette IoU 0.7697. A 23 %
silhouette mismatch is a visible jump the first time the gun recoils. So the generated plate is
logged as priced evidence, not shipped, and the recoil rides on `gun_cut.png` over `base_patch.png`.
**Residual:** the inpainted rock behind the gun shows a soft light patch and a faint ghost of the old
barrels; it is hidden at rest and at small travel, and becomes noticeable past roughly 28 px.

**BOATS — ACCEPT.** One generation, first fire, three tiers, and it is the strongest class in the
pack: real faceting, a visible deck plane, side plane and bow wedge, and the size ladder reads
immediately at 44 px. Headroom passes with a very large margin (brightest 88.6–90.1 against 148),
so the win-glow has somewhere to go. The lit variant is **derived, not generated** — deliberately.
The gate is IoU >= 0.98 between idle and lit, and this pack measured what two independent diffusion
draws of one object actually register at: 0.77. Adding the volt lights to the idle's own pixels
leaves alpha bit-identical, so IoU is 1.0000 and the gate is met honestly instead of approximately.
**Residual:** the dinghy carries painted plank-grain detail (edgevar 4 369 against the steel boat's
1 890 at the same display size) that no other asset in the pack has — a real register break.

---

## 3. Next constraint to patch, per class

| class | next single constraint | expected effect |
|---|---|---|
| sea | "the two bottom outcrops are cut by the SIDE edges, their inner slope falling away before 20 % of the frame width" | clears cells 32/39; band rock 5.09 % -> near 0 without losing the corner mass |
| phone | "the emplacement occupies no more than 34 % of the frame width and its summit stays below 72 % of the frame height" | widens the board's legal window; lets the board drop to 16 % where sky intrusion is 0.00 % |
| gun | generate a clean **empty barbette** plate (the emplacement with the gun absent) instead of inpainting | removes the light patch and the barrel ghost; lifts safe recoil travel past 28 px |
| boats | "no wood grain, no plank lines, no painted surface texture: value steps come only from facet orientation" | pulls the dinghy's 4 369 edgevar toward the 1 890–2 605 band and closes the register break |

Order if only one re-roll is funded: **sea first** — it is the only residual that touches two
playable cells; everything else is cosmetic or hidden at rest.

## 4. What I would not claim

- The 8x5 board rectangle is my construction from the brief (62 % x 70 %, centred). If the real DS
  board lands anywhere else, every intrusion number here must be re-taken against the real rect —
  the numbers are correct for the rectangle they name and for no other.
- Cell legibility is asserted against the mock's opaque cells (alpha 205). I did not measure text
  contrast, because no glyph was rendered. Cells 32 and 39 are where that would fail first.
- `frameRock` must not be used to compare candidates across a re-paint of the stone; it changed
  1.85 % -> 29.69 % because the material changed, not because the geometry did.
- nano-banana-pro's "16:9 / 2K" returns 2752x1536, an aspect of 1.7917 rather than 1.7778. The
  shipped landscape plate is therefore 2048x1143, not 2048x1152.
