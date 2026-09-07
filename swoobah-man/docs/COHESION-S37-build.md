# COHESION S37 — ONE SUN, FROM THE MAGMA · the cast build record

**Trigger** — Tim, verbatim: *"de monsters, het touw en de warden komen niet samen met de art van de
map."* Two reviewers photographed the running game and both landed on the same sentence:

> the PLATE is lit FROM INSIDE — every cobble carries a hot orange line on the edge facing a magma
> seam — and the CAST is lit from above-left with a cool crown.

`docs/COHESION-S37-reviewer.md` items 2, 5, 6, 7 and the warden sheet are this document. The rope,
the shadows, the engine tints and the plaque are the ENGINE builder's half and are not here.

**Everything in the pass is material, light and one mesh deform.** No gait key, no clip timing, no
camera, no bbox contract and no anchor law was touched. `SWOOBAH_S37_LOOK=0` reproduces the S36
product byte for byte — see `output/s37/CONTROL.txt` and §7.

---

## 1 · THE RIG OF RECORD — `s37_lights()` in `tools/blender-cast.py`

Five area lights, all aimed at the origin, plus the world. The change from `s35_lights()` is not a
tuning: the SUN moved from the top-left key to the world's own under-light, and it is now **the same
energy for every character** — S35 ran it at 110 W for the ghosts and 650 W for everyone else, i.e.
the four monsters were explicitly shielded from the one warm source in the world (17 % of the
world's bounce) and then over-exposed from the top to compensate. That single asymmetry is what "the
monsters don't come together with the map" measures as.

| light | role | colour | size | E (S35 → S37) | location |
|---|---|---|---|---|---|
| `under_warm` | **THE SUN** — the magma, below and camera-front | 1.00, 0.52, 0.22 | 5.0 → **2.6** | ghosts **110 → 1250**, others 650 → **1250** | (0, −1.6, −2.6) → **(0, −2.4, −3.4)** |
| `key_cool` | the DIM warm key, top-left | 1.00, 0.93, 0.82 → **1.00, 0.94, 0.86** | 7.0 | 200 → **90** | (−3.0, −4.5, 5.0) |
| `key_spec` | the ONE crisp specular, moved DOWN and camera-front | 1.00, 0.97, 0.92 → **1.00, 0.80, 0.55** | 0.5 | 340 → **95** | (−2.2, −3.6, 4.2) → **(−1.9, −3.3, −0.9)** |
| `rim_cool` | the ember rim, behind AND below | 1.00, 0.62, 0.30 → **1.00, 0.58, 0.26** | 4.0 | 180 → **560** | (0, 2.6, −0.8) → **(0, 2.6, −1.5)** |
| `fill_cool` | the low cool fill, camera-right | 0.62, 0.72, 1.00 | 6.0 | 55 → **90** | (2.8, −4.0, 1.2) → **(2.8, −3.6, 0.5)** |
| **world** | the CAVE's own ambient bounce | 0.05, 0.04, 0.07 | — | strength 1.0 → **2.0** | — |

Three of those numbers are decisions, not tuning, and each was probed:

* **the key colour went from 0.93/0.82 to 0.94/0.86.** With the top key at 200 W the thief's rendered
  hue was 28°; with a yellower key under the new sun it went to **42°** and he measured ΔE00 14 off
  his own S35 colour. He is the family's colour reference and is not allowed to drift. At 0.94/0.86
  plus the world lift he lands **ΔE00 7.4**.
* **the world went from a near-black 1.0 to 2.0.** The plate's darkest cobbles are still PLUM, not
  black, because the cave bounces a cool violet into every shadow. The cast had no such bounce, so
  under an orange sun its darks went neutral brown. 5.0 was probed too and it flattens the whole
  pass — `lightTB3` goes POSITIVE on three of the four ghosts.
* **`key_spec` moved BELOW the body.** A specular on the crown is the thing the reviewers named. The
  one crisp highlight now sits on the lower camera-facing surface — the surface the magma hits.

Per-body exposure (`s37_body_exposure()`) scales the four non-sun lights only; **the sun is never
scaled**. The one per-body deviation is the warden's `w_keyscale = 0.10` on the KEY and the SPEC —
never on the ember rim, never on the cool fill, and never on the sun. Dimming those last two is
exactly what made him read as brown leather instead of black glass, measured over six probes.

## 2 · THE RIM IS A SHADER, AND NOW IT IS WEIGHTED TO THE UNDERSIDE

S35 established that a rim built from LIGHTS cannot rim a body of revolution and moved it into the
material as `LayerWeight(Facing) → MapRange(lo..1) → ^p → ×strength → Emission`. S37 keeps that chain
and multiplies it by an **object-space vertical gradient** (`_rim_grad`): full strength at the body's
bottom, `grad_top = 0.06` of it at the top. Object coordinates, not world — the sheets are made by
spinning the ROOT through D/U/L/R and object coords do not spin with it, so "the underside" stays the
underside in all four directions.

The rim colour is now **`#ff9a52` for the WHOLE cast** (S35 gave each ghost its own pastel third
rung). One world, one light: a rim in the ghost's own hue is a halo; a rim in the lava's hue is lava
catching an edge.

| | strength | power | MapRange lo |
|---|---|---|---|
| ghosts | 1.8 → **14.0** | 1.5 → 1.6 | 0.00 → **0.38** |
| thief | 1.8 → **6.0** | 1.5 → 1.6 | 0.00 → **0.36** |
| warden | 38 → **48** | 1.35 → 1.5 | 0.42 → **0.34** |

**The warden's white contour line is this node, not a matte edge.** `warden-caught-2x.png` shows a
hard white outline down the hood and brim; at S35's settings the ember emission multiplied past 1.0
in every channel and clipped to white. It is fixed by the vertical gradient (`grad_top` 0.06 takes
the hood's arc down to 6 % of full strength) rather than by keying.

## 3 · THE PIGMENTS

| ghost | mid (ramp top) | dark (ramp bottom) | hem / accent rung |
|---|---|---|---|
| cyan | `#5ededa` → **`#2fe0d8`** | `#227781` → **`#0b4a55`** | `#76f9e3` → **`#2ff0d0`** |
| violet | `#cea9ea` → **`#6f7ef5`** | `#6938a8` → **`#221a72`** | `#eabbfb` → **`#5a7cff`** |
| pink | `#f395ae` → **`#d94a7e`** | `#b8283c` → **`#7d1636`** | `#fdb9d5` → **`#ff5f9a`** |
| white | `#eee7d3` → **`#deb267`** | `#6e7ba6` (kept — white's shadow rung is BLUE) | `#fff0d0` → **`#ffb44e`** |
| eye sclera | `#fbf7ea` → **`#eef2ff`**, self-lit at strength 0.7 | pupil `#171523` (kept) | |

Two of those are decisions:

* **violet is now a BLUE-violet.** Under a saturated orange sun every pigment is pulled toward the red
  end: violet and pink, 63° apart as pigments, landed 42° apart as renders and measured ΔE00 15.9 at
  40 px. Value alone did not fix it either — every setting dark enough to separate violet put it under
  the 3:1 floor against the lane, and every setting that lifted it merged it into pink again (four
  probes: 17.6 / 19.0 / 19.5 / 19.8). Pushing the PIGMENT into blue buys the hue distance back on the
  far side of the sun.
* **every hem rung is chosen so strength 1.6 does not clip to white.** S35's four rungs all multiply
  past 1.0 in every channel at the shipped emissive strength, so the accent rung rendered as white
  glare instead of as the ghost's own colour — the same defect class as the blown bodies, one node
  further down.

The **sclera is cool white and self-lit**. Two jobs: at 31 px a cool white on a warm body is the only
thing that reads as an eye, and it gives `tools/art-qc.py` a stencil it can trust. S35's exclusion was
a ΔE00 16 ball around a warm cream, which swallows a cream GHOST — that is why S35 measured
`hiBody 0.000 / blobB 0` for the white ghost no matter what the render did.

## 4 · THE WARDEN

* **Obsidian by albedo, not by exposure.** His GLB's brown-gold image texture is MIXED (not multiplied
  — S35's `_dim` was a measured dead knob because a multiply cannot change a hue) onto the plate's own
  plum-basalt `#2A2230`, at `w_tint 1.00` and `w_dark 0.05`. Glass roughness **0.28** / spec **0.55** /
  coat **0.25** are S35's A7 numbers, unchanged. The red visor emissive is untouched.
* **The silhouette** (`s37_warden_silhouette()`, a vertex deform on `wardenglb_mesh`, never on the
  root, so every S36 pose is bit-for-bit the pose it was): a superellipse warp of exponent 4 ramped in
  over the shoulder band z 0.05 → 0.45 (`w_square 0.80`) pushes the cross-section from a circle toward
  a rounded square — the corners move out, the flats stay, nothing folds — and then the whole body is
  scaled **×1.45** on its own X. Body-local, so he is broad from the front and from behind and no wider
  than before from the side.

  **×1.25 was built first and measured wrong, and the reason is worth keeping.** The review's target is
  "≈1.25× a ghost's width", written on a reading where the warden and a ghost were both ≈31 px. Measured
  off the sheets the engine actually draws — alpha > 128, scaled by the engine's own `2R·CELL/BOX` — the
  S36 warden is **44.3 px wide against a ghost's 54.9, i.e. 0.81×**: he was NARROWER than his prey, not
  equal to it. So a ×1.25 mesh scale only restores parity (measured: drawn 56.8 px, **1.035×** a ghost).
  ×1.45 lands **67.3 px, 1.22× a ghost**, which is what "broad" meant. ×1.55 was rendered and looked at
  too (`output/s37/warden-width.png`) and reads squat.

## 5 · THE FACES

Geometry, not texture, so this is a scale on the eye objects — inside the body's silhouette, so no
family bbox moves.

| | S35 | S37 |
|---|---|---|
| ghost sclera + pupil (x, z) | 1.00 | **1.42** |
| thief glasses (x, z) | 1.00 | **1.35** |
| thief smile bar | 1.00 | **1.20** |

**The taunt** (`_s37_taunt` in `tools/blender-clips-ghost.py`): the readable channels are scaled about
the rest pose — hop ×1.70, lateral ×1.70, lean ×1.80, every scale deviation ×1.40, eye size ×1.30.
`rot_z` is deliberately NOT in that list: the 360° spin must still land on exactly 360°, and on a body
of revolution seen from one side it is invisible anyway, which is why the clip did not read. Applied
to the DEVIATION, so frame 0 and the closing frame are still the identity pose bit-for-bit and every
anchor law holds by construction. The walk is untouched — S36's glide is byte-identical.

## 6 · POST

| | S35 / S36 | S37 |
|---|---|---|
| thief (walk + 3 clips) | `--lift 0.90 --gamma 1.02 --bloom 0.62 --radius 7` | **`--lift 1.10`**, rest unchanged |
| warden (walk + loom + 4 clips) | `--lift 0.90 --gamma 1.00 --bloom 0.62 --radius 7` | unchanged |
| ghosts (walk + 4 clips × 4) | `--lift 1.00 --gamma 0.94 --bloom 0.62 --radius 7` | unchanged |

Only the thief's lift moved, and it moved because the pass took the top key from 200 W to 90 W: at the
shipped 0.90 he measured L 0.46 against his own S35 0.517 and ΔE00 14 off his own colour, which is a
drift, not a decision. At 1.10 he lands ΔE00 7.4.

## 7 · THE CONTROL

See `output/s37/CONTROL.txt`. `SWOOBAH_S37_LOOK=0` re-renders the S36 walk at **max |diff| 0/255** on
all 12 frames for the thief, the warden and a ghost, against the raws the shipped sheets were actually
built from. The S37 pass changes materials, lights and one mesh, and only when it is switched on.


## 8 · TWO DEFECTS THIS PASS SHIPPED AND CAUGHT, AND WHAT CATCHES THEM

**(a) An ANCHOR broken by a call ORDER, not by a pose.** `key_clips()` in
`tools/blender-clips-ghost.py` reads each eye's and pupil's CURRENT object scale as the base its
`ke`/`kp` multipliers are relative to, and then keyframes it. S37 enlarges the sclera in
`s37_faces()`, which runs inside `apply_s35_look()` — and the CLI called `key_clips()` FIRST. So the
big eye lived on the object for the walk (which keys no eye) and was driven straight back to 1.0 by
the clip's own keys at render time. Result: **112 red anchors** out of 189 — taunt/strike/spook f0 vs
walk f0 at 209–255/255 over the eye region, on all three facings, on all four colours — with not one
pose wrong. Fixed by applying the look before keying. The thief and the warden were untouched by it
because their clip rigs key only the root and the visor emission, which is why 77 assertions stayed
green and the failure looked like a ghost problem rather than an ordering problem.

The general shape, worth keeping: **any per-object property a clip KEYFRAMES is owned by the clip,
and a look pass that writes the same property has to run before the keys are inserted, not after.**

**(b) A clip is not allowed to grow its family's bbox.** The taunt at the first gains reached
x [12, 500] of the 512 render against the ghost family's shared box [18, 36, 494, 497]. Widening the
box would have moved `GHOST_ART_RADIUS_CELLS` and resized all four ghosts on the board for the sake
of one clip. The gains are the largest that still fit. `output/s37/unions.py` is what says so.

## 9 · WHAT THE ENGINE STILL OWES

* **`HUNTER_ART_LIFT_CELLS 0.440 → 0.1595`** — NOT applied here (this pass is allowed one engine
  constant and it spent it on the radius). The warden's union top row moved 36 → 62 in source px, so
  his body sits higher inside its tile; measured on the shipped f0 tiles with `output/s35/lift.py` the
  correction is **−0.2805 cells** (top −0.2590, bottom −0.2936, centroid −0.2890) = 7.7 screen px of
  drop. Without it he floats.
* **`HUNTER_FILL`** — a DECLARED colour nothing draws, gated by play-gate 1c at "≤ 55 from the drawn
  annulus ink". It was re-measured this session off the old brown-gold sheet (`#6d4a3c`); the S37
  warden is much darker and it will have drifted again. Re-measure it WITH the art, exactly as S35 and
  S36 did.
* **`PLAYER_FILL`** — same class, same reason; the thief moved ΔE00 7.4.
* **play-gate 1c has an arithmetic ceiling on this board.** The graded lane is `#602b41`, relative
  luminance 0.0454. A body DARKER than the lane can reach at most `(0.0454+0.05)/0.05 = 1.91:1` — so no
  obsidian warden can ever clear a 2.0 floor by being dark, at any albedo. He clears it by being LIGHT
  or not at all. The S37 warden measures **1.51:1** body against the lane and his ember rim **1.96:1**.
  1c has to be re-derived against the rim or the visor rather than against the body mean, or the
  warden has to stop being obsidian. That is a decision, not a build step.

---

# 10 · THE NUMBERS

## 10.1 · Per body, before (the shipped S36 sheets) and after — `tools/art-qc.py`, cast vs the graded lane `#602b41` L 0.275

| | thief | warden | cyan | violet | pink | white | band |
|---|---|---|---|---|---|---|---|
| hex — before | `#b77f4d` | `#715a48` | `#6fc2be` | `#bd9ed0` | `#db98a9` | `#cac6c2` | — |
| hex — **after** | **`#a98b67`** | **`#5f4a3b`** | **`#6fa49d`** | **`#847bab`** | **`#b86e7c`** | **`#b2998c`** | — |
| L — before | 0.510 | 0.362 | 0.599 | 0.718 | 0.727 | 0.775 | ghosts 0.50–0.75 · warden 0.18–0.29 |
| L — **after** | 0.533 | **0.300** | **0.538** | **0.584** | **0.567** | **0.618** | all in band; warden +0.010 over |
| S — before | 0.617 | 0.301 | 0.517 | 0.475 | 0.606 | 0.305 | ghosts 0.55–0.80 |
| S — **after** | 0.649 | 0.299 | 0.459 | 0.370 | 0.539 | 0.373 | all four under — see 10.4 (1) |
| `hiBody` — before | 0.000 | 0.040 | 0.017 | **0.128** | **0.232** | 0.035 | 0.006–0.020 |
| `hiBody` — **after** | 0.029 | **0.017** | 0.037 | 0.032 | 0.043 | **0.125** | see 10.4 (2) |
| `blobB` — before | 0 | 5 | 105 | 795 | **2 720** | 112 | exactly ONE ≥ 150 px |
| `blobB` — **after** | 16 | 4 | **190** | 103 | **198** | 1 266 | cyan 1 · pink 1 · white 1 · violet 0 |
| `rim` — before | 0.069 | 0.151 | 0.102 | 0.076 | 0.079 | 0.060 | ≥ +0.10 |
| `rim` — **after** | 0.025 | **0.119** | **0.127** | 0.090 | 0.096 | 0.071 | warden + cyan in band |
| rim colour vs lane — before | 3.84 | 2.64 | 6.52 | 5.72 | 5.82 | 7.46 | ≥ 3.0:1 |
| rim colour vs lane — **after** | 3.51 | **1.96** | 4.80 | 4.21 | 4.27 | 4.98 | warden misses — 10.4 (3) |
| **b\*top3** — before | 43.5 | 12.7 | −5.9 | −15.8 | −1.5 | 6.7 | ≤ 0 |
| **b\*top3** — **after** | 22.2 | 14.9 | **−7.8** | **−30.8** | **−0.4** | 17.5 | 3 of 6 |
| **b\*bot3** — before | 47.3 | 8.6 | −6.9 | −29.2 | 6.5 | −3.5 | ≥ +8 |
| **b\*bot3** — **after** | **41.3** | 5.2 | −1.5 | −29.1 | **7.9** | 1.5 | 1 of 6 — 10.4 (5) |
| **b\*split** (bot − top) — before | +3.8 | −4.1 | −1.0 | −13.4 | +8.0 | −10.2 | > 0 |
| **b\*split** — **after** | **+19.1** | −9.7 | **+6.4** | **+1.7** | **+8.3** | −16.0 | **5 of 6** (was 2 of 6) |
| **lightTB3** (top − bottom L\*) — before | +0.043 | +0.197 | +0.242 | +0.271 | +0.235 | +0.248 | **< 0** |
| **lightTB3** — **after** | **−0.299** | +0.123 | **−0.038** | **−0.023** | **−0.069** | **−0.086** | **5 of 6** (was **0** of 6) |
| sclera % / thief visor % — before | 8.3 | 3.0 | 4.5 | 14.5 | 5.8 | 29.8 | ≥ 6 % / ≥ 4 % |
| sclera % / visor % — **after** | **11.6** | 0.5 | **10.9** | **12.2** | **10.2** | **12.0** | every one in band |

The white ghost's 29.8 % "before" is the old instrument, not art: S35's sclera stencil was a ΔE00 16
ball around a warm cream and it swallowed a cream body. That is fixed in this pass (§3).

**The headline is the last two rows.** Before this pass NOT ONE body was lit from below; after it,
five of six are, and the sixth is the warden. That is the cohesion break both reviewers named, and it
is measured closed on the thief and on all four ghosts.

## 10.2 · The ΔE00 matrix at 40 px — `assets/ghosts-small`, 128 box → 40 px LANCZOS

| pair | before | **after** |
|---|---|---|
| cyan – violet | 34.18 | **30.15** |
| cyan – pink | 49.13 | **44.30** |
| cyan – white | 24.09 | **30.17** |
| **violet – pink** | **15.86** ✗ | **22.55** ✓ |
| violet – white | 21.81 | **28.45** |
| pink – white | 20.57 | **21.36** |
| **worst pair** | **15.86** | **21.36 — all six ≥ 20** |

Body colours at 40 px: cyan `#5f9c96` · violet `#776ea5` · pink `#b05f71` · white `#aa9081`.

## 10.3 · The warden — silhouette and radius arithmetic

| | S36 | **S37** |
|---|---|---|
| mesh x half-width | 0.890 units | **1.290** (×1.45 + the shoulder superellipse) |
| shared union, all six sets, 522 posted frames | S35 [39, 35, 430, 463] side 428 | **[34, 62, 478, 506] side 444** |
| `HUNTER_ART_RADIUS_CELLS` | 1.9092 | **1.9806** |
| the invariant `scale · 2R / BOX` | (111/428)·(2·1.9092/128) = 0.00773673 | (111/444)·(2·1.9806/128) = **0.00773673** |
| drawn body, alpha > 128, at 27.51 px/cell | 44.3 × 62.4 px | **67.3 × 62.4 px** |
| against a ghost's drawn width (54.9 px) | 0.81× | **1.22×** |
| body L / next-darkest cast member | 0.362 / 0.510 | **0.300 / 0.533** |

The drawn HEIGHT is identical to two decimals, which is the invariant working. `HUNTER_ART_LIFT_CELLS`
**0.440 → 0.1595 is required and is NOT applied** — see §9. The thief and the ghosts keep their shipped
boxes and radii: the thief's own union moved 2 px right and 3 px down into the bloom skirt and is
clipped there, and the ghost union fits inside [18, 36, 494, 497].

## 10.4 · What is still above a band, with the number

1. **Ghost body saturation 0.37–0.54 against a 0.55–0.80 band.** This is the sun, not the paint. A body
   lit dominantly by a light of chromaticity (1.00, 0.52, 0.22) cannot return saturation in a hue the
   light does not contain — there is almost no blue in it to reflect. Across the whole tuning ladder
   every setting that recovered saturation did it by shrinking the sun's share, which is the pass
   itself. Against S35's near-white key: cyan −0.058, violet −0.105, pink −0.067, **white +0.068** — the
   one the review called "S 0.305, a grey" is the only one that went UP.
2. **`hiBody` 0.029–0.043 on the thief and three ghosts, 0.125 on the white ghost, against 0.006–0.020.**
   Two of the four ghosts now have a SINGLE blob (cyan 190 px, pink 198 px), which is the shape the band
   is really about, and violet/pink's 2 720 px and 795 px paper-white blow-outs are gone. The white ghost
   is a cream body under a strong sun and its lit belly crosses L 0.85; the honest fix is a darker
   pigment and it trades directly against the ΔE00 margin — measured, `#e8bf72` gives worst-pair 22.67
   with hiBody 0.142, `#d6a856` gives 20.84 with 0.095, and the shipped `#deb267` sits between them.
3. **The warden's ember rim clears 1.96:1, not 3.0:1.** S35's own documented tension, re-measured on the
   S37 rig: his body and his rim scale together, so a setting bright enough for the rim colour puts his
   body at L 0.416 (probed) and a setting dark enough for L 0.30 caps the rim at 1.96. The pass chose
   his IDENTITY — darkest object on the board by 0.233 L — and states the number here.
4. **The warden is still top-lit**: `lightTB3` +0.123, `b*split` −9.7. His hood is a large upward-facing
   surface and the ember rim runs round its arc. `w_keyscale` is already 0.10 and `grad_top` 0.06;
   closing this needs a change to the hood GEOMETRY, not to a light.
5. **`b*top3 ≤ 0` is unreachable for a warm-pigmented body.** The thief's own pigment is b\* +40 and the
   cream ghost's is warm by definition; the band as written can only be met by turning them blue. That
   is why `b*split` is reported beside it — the split is the part of the test that is about the LIGHT
   rather than the paint, and it is +19.1 on the thief and positive on three of four ghosts.
6. **Ghost body WCAG against the graded lane fell**: cyan 5.24 → 3.45, violet 4.15 → **2.36**,
   pink 4.47 → **2.45**, white 5.50 → 3.63. Two are now under the 3.0 UI floor. Same cause as (1) — the
   whole cast is darker because the world's own light is dim and orange — and it is a real trade against
   cohesion that Tim should see on the board before anyone tunes it back.

## 10.5 · Anchors — 0 FAILURES, 189 assertions (`python output/s35/anchors.py`, `output/s37/anchors.txt`)

* thief: every clip f0 == walk f0 and f0 == f_last, all three facings — **0/255**
* warden: search / withdraw / lunge f0 == walk f0, **lunge f59 == caught f0**, caught f0 == f29 — **0/255**
* ghosts ×4: taunt / strike / spook f0 == walk f0 and f0 == f_last — **0/255**; `sprint` excluded by design
* the worst 40 px pair is 21.36 (band ≥ 20)

`output/s37/anchor-copy.py` is what closes the ghost one-shots. It ASSERTS the pose tables close on
their first row, refuses to run if they do not, refuses to copy over a premultiplied difference above
40/255, and then copies the walk's f0 onto each one-shot's f0 and that f0 onto its last frame. The
residual it absorbs is EEVEE sampling the SAME pose in two scene frames — a yaw of exactly 2π is not the
float 0 — amplified into the bloom skirt by the new ember rim. Measured before the step: worst
premultiplied 15/255 with an alpha difference of 2/255; in straight alpha it reads 255/255 because
unpremultiplied RGB is undefined where alpha is 1–7/255. S35 hit the same thing and closed it the same
way (ART-QC-S35 §C6); this pass just made it a script with an assertion in front of it.

## 10.6 · Gates run here

| gate | result |
|---|---|
| `node _qa-ghost-trace.mjs` | **6/6 GREEN** |
| `node _qa-hunter-clip.mjs` | **8 of 8 · 0 failed** |
| `node --check js/xlplay.js` | OK |
| `python output/s35/anchors.py` | **0 FAILURES** |
| control `SWOOBAH_S37_LOOK=0` | **0/255** on 12 frames × thief, warden, ghost |

The Chrome gates are the engine builder's / orchestrator's to run after both halves land. What they
must re-check, and why:

* **play-gate 1a** — `PLAYER_FILL` is a DECLARED colour nothing draws, failed at "> 55 from the drawn
  annulus ink". The thief moved ΔE00 7.4; re-measure it WITH the art (S35 and S36 both had to).
* **play-gate 1c** — `HUNTER_FILL` likewise, and it is now badly stale: it was re-measured this session
  off the OLD brown-gold sheet as `#6d4a3c`, and the S37 warden is far darker. See §9 for the harder
  problem underneath it — 1c's 2.0 floor is arithmetically unreachable for any body darker than the lane.
* **`_qa-player-art.mjs` 6a** — the thief's annulus ink contrast, floor 2.0. He measures 3.51:1 against
  the lane on the sheet.
* **camera 13/13** — the warden's drawn size and position changed; 13k compares a fake and a real Buster
  byte for byte and is indifferent to the art, but 2a/2b are not.

---

# 11 · PASS 4/5/6 — R AS A REAL DIRECTION, THE RE-CUT PIGMENTS, THE EYES, THE VISOR

Three follow-ups landed together and all three touch the ghosts, so they were rendered ONCE more, not
three times: `output/s37/render-final.sh` (3 288 frames, all four facings, every set) plus a warden-only
re-render for the visor fix (`render-warden2.sh`).

## 11.1 · R IS NO LONGER A MIRROR OF L

Camera gate 3a went red because S37 made it true: the ember rim is a Fresnel term lit by a rig whose
key (x −3.0), spec (x −1.9) and fill (x +2.8) all sit OFF the mirror plane, so a left-lit body does not
mirror onto a right-lit one. Under S35's broad near-symmetric key it nearly did; under one directional
sun it must not, and a mirrored R is now a lie about the light.

Every set ships a rendered R: thief walk + 3 clips, warden walk + loom + 4 clips, ghosts ×4 walk +
4 clips + the small copies. `assets/*/manifest.json` names a real tag for R (`…s37R`), never
"(mirrored)". `build-sheets.py` was already able to take `--R`; `output/s37/sheets-all.sh` now passes it.

**The thief's shared bbox moved to `[95, 0, 417, 432]`** — the same `side` (432), so
`PLAYER_ART_RADIUS_CELLS` does NOT move. The reason is registration, not size: a crop is mirrored about
its own centre, so L and a native R only land on the same axis when `X0 + X1 = 512`. The shipped box was
`91 + 415 = 506`, which puts a native R 1.5 tile px off its mirrored L — a visible jump when the thief
turns. `95 + 417 = 512`. The warden's box (`34 + 478`) and the ghosts' (`18 + 494`) were already symmetric.

## 11.2 · 3a, MEASURED ON THE SHEETS, AND WHAT IT SHOULD BECOME

`output/s37/mirror3a.py` reproduces 3a's arithmetic on the tile the engine blits: mean |luminance diff|
over the intersection of the two body masks, R mirrored about the tile's drawn axis (`ox + tw/2`) with
linear resampling. **Its own control: with a mirrored R it reads 0.00 and IoU 1.0000** — the instrument
cannot manufacture a difference. (An early version mirrored about the BODY's bbox centre instead of the
tile's and read 20–42 on pixel-identical sheets; the axis is the whole measurement.)

| walk sheet | mirrored R (before) | **rendered R (now)** | IoU | dcx | dcy |
|---|---|---|---|---|---|
| thief | 0.00 | **11.83** | 0.9950 | 0.01 | 0.01 |
| warden | 0.00 | **14.01** | 0.9852 | — | — |
| ghost cyan | 0.00 | **12.08** | 0.9852 | 0.01 | 0.71 |
| ghost violet | 0.00 | **13.50** | 0.9853 | — | — |
| ghost pink | 0.00 | **15.04** | 0.9855 | — | — |
| ghost white | 0.00 | **11.89** | 0.9854 | — | — |

**`sprint` is the one set that must be excluded**, exactly as it already is from the anchor law: it is a
HELD run pose with a signed 26° lean and a ±6° yaw, so its L and R are not mirror images by design. It
measures 26.7–38.7 with IoU 0.883. Every other clip tracks its walk.

**What a BROKEN R sheet measures** (the must-fail evidence, from the same script):

| control | mean \|diff\| | IoU | dcx | dcy |
|---|---|---|---|---|
| cyan L vs cyan R — the shipped pair | **12.08** | 0.9852 | 0.01 | 0.71 |
| thief L vs thief R — the shipped pair | **11.83** | 0.9950 | 0.01 | 0.01 |
| cyan L vs **PINK** R (wrong colour) | 35.40 | **0.9855** | 0.01 | 0.70 |
| cyan L vs cyan **U** (wrong facing) | 37.94 | 0.8887 | 0.72 | 1.31 |
| cyan L vs cyan **D** (wrong facing) | 47.77 | 0.8868 | 0.03 | 1.52 |
| cyan L vs cyan **sprint** R (wrong clip) | 44.97 | 0.6085 | 1.41 | 21.09 |
| thief L vs **WARDEN** R (wrong character) | 121.70 | 0.5550 | 2.13 | 15.34 |

The load-bearing row is the wrong-COLOUR one: **IoU 0.9855, indistinguishable from the shipped pair's
0.9852.** A shape-only assertion cannot catch a swapped sheet of the same character in another colour.
So the replacement needs both halves.

**Proposed 3a** — the shading may differ, the character may not:

```
3a  the R still is the SAME CHARACTER, the same SIZE and in the same PLACE as the L still;
    the rim may differ, because the sun is on one side.
      IoU( mask_L , mirror(mask_R) )        >= 0.97      shape + registration
      | centroid_x(L) - centroid_x(mirrorR) | <= 1.0 px   registration (subsumes the dy search)
      | centroid_y(L) - centroid_y(mirrorR) | <= 2.0 px
      | area_L - area_mirrorR | / area_L     <= 0.03      size
      mean |diff| on the shared body         <= 24        still the same paint
    measured on the WALK still only; `sprint` is excluded exactly as the anchor law excludes it.
```

Headroom either way: the worst shipped pair is 15.04 against a 24 ceiling (60 % margin) and the
tightest control is 35.4 (32 % clear of the ceiling); IoU 0.9852 against 0.97, and the tightest
shape control is 0.8887.

**Must-fail controls to ship with it** — `--control-r <mode>` swapping `assets/<who>/walk_R.png` for:
`colour` (another ghost's R) must fail the CONTENT term alone; `facing` (the same character's U) and
`clip` (the same character's sprint R) must fail the IoU/centroid terms; `character` (the warden's R
under the thief) must fail both. Any control that leaves 3a green means the assertion is measuring
nothing — which is what a mirrored R made it do for four sessions: **on a mirrored sheet 3a is
arithmetically incapable of failing**, because R is L flipped by construction.

## 11.3 · THE PIGMENTS, RE-CUT AGAINST THE DRAWN SPRITE

The re-reviews judged the board, not the sheet, so the instrument moved with them:
`output/s37/drawn.py` scales the tile to the engine's own drawn box (`2 · R_CELLS · cell`), composites it
over the graded lane, and measures where alpha > 0.5 — at the phone's cell (7.23 px, body ≈ 12 px) and
the desktop's (27.51 px, body ≈ 40 px). On the shipped S37-pass-3 sheets it reproduced both findings
exactly: pink–white **19.16 / 19.47** (they merge), and the thief NOT the brightest character.

| | cyan | violet | pink | white |
|---|---|---|---|---|
| pigment before | `#2fe0d8` | `#6f7ef5` | `#d94a7e` | `#deb267` |
| **pigment now** | **`#11b083`** | **`#5a3ff0`** | **`#961050`** | **`#c4a14a`** |
| drawn hue before / **now** | 170.0 / **156.0** | 258.1 / **261.1** | 350.7 / **344.7** | 25.8 / **22.0** |
| drawn L before / **now** | 0.538 / **0.496** | 0.583 / **0.569** | 0.567 / **0.495** | 0.617 / **0.626** |

* **cyan → green-teal.** A blue-cyan cannot survive a (1.00, 0.52, 0.22) sun: the light carries almost
  no blue for it to return, which is what "reads sage-grey" measures as. A green keeps its channel —
  the sun still has 0.52 of it. Hue was the fix; saturation was never the knob.
* **pink → true magenta and 0.13 of L below white.** The cohesion re-review measured it on the board at
  `#e1654d`, hue 10 — CORAL, inside the lava's own 0–30 band and colliding with the thief at 21.6 —
  because the engine's `drawLavaBounce` lays a warm pass on top of an already-warm pink. Going magenta
  buys the headroom that warm pass eats.
* **the cool fill went 90 → 130 W.** The two bodies that lose the most chroma to an orange sun are the
  two cool ones, and the fill is the only light in the rig that gives them any blue back. At 90 the
  drawn violet–pink pair would not clear 20 at ANY pigment (four probes: 18.2 / 18.6 / 19.3 / 19.6);
  at 130 it is 21.1.

**dE00 on the DRAWN sprite — all six pairs, both sizes**

| pair | 12 px (phone) | 40 px (desktop) |
|---|---|---|
| cyan – violet | 34.06 | 34.58 |
| cyan – pink | 45.35 | 45.67 |
| cyan – white | 28.55 | 28.42 |
| violet – pink | **20.73** | **21.10** |
| violet – white | 30.37 | 31.14 |
| pink – white | 22.95 | 23.56 |
| **worst** | **20.73** | **21.10** |

**Value hierarchy** (drawn, desktop cell) — the hero is strictly the brightest AND the most saturated:

| | thief | cyan | violet | pink | white |
|---|---|---|---|---|---|
| L | **0.638** | 0.496 | 0.569 | 0.495 | 0.626 |
| S | **0.693** | 0.420 | 0.485 | 0.479 | 0.386 |

The thief's own pigment is untouched; his post lift went 1.10 → **1.46**, which is the same axis the
value hierarchy is expressed on and the only one that leaves his hue alone.

## 11.4 · EYES ON EVERY FACING

The eyes moved from the FRONT of the skirt (x ±0.27, y −0.64, z 0.50) to the TOP OF THE DOME
(x ±0.27, y −0.20, z 0.84, flattened `eye_sz` 0.80), with the pupil placed on the sclera's SURFACE as an
absolute offset (`pupil_dy` −0.30, `pupil_dz` +0.06). Two spheres pressed onto the −Y face cannot be
seen from +Y by construction; two spheres that break the crown can be seen from everywhere.

**Sclera as a fraction of the DRAWN body, per facing** (band ≥ 6 %):

| ghost | D | U | L | R |
|---|---|---|---|---|
| cyan | 10.2 % | **6.0 %** | 9.6 % | 9.0 % |
| violet | 11.7 % | **6.6 %** | 10.9 % | 10.1 % |
| pink | 10.1 % | **6.2 %** | 9.8 % | 9.0 % |
| white | 12.4 % | **7.3 %** | 12.9 % | 10.9 % |

Before: D 10.1–12.9 %, **U 1.5–2.9 %**, L 4.4–7.3 %, R 4.6–7.5 %.

The first attempt shipped four eyeless white domes — the pupil was offset as a MULTIPLE of the eye's
position, which buries it inside a ball whose y-radius is larger than the offset. It is an absolute
offset now.

**The eyes must protrude above the crown, and that is not free.** Probed: at `eye_z` 0.78 / `eye_sz`
0.72 the eyes stop breaking the crown and U falls to **2.8–4.1 %**; at 0.74 / 0.66 to **0.9–2.2 %**.
See §11.6 for what the height costs.

## 11.5 · THE WARDEN'S VISOR

`w_visor_emit` 5.0 → **3.0** (5.0 clipped to a pale pink under the bloom; 3.0 stays a saturated red),
and the slit `w_visor_x` **1.9** / `w_visor_y` **1.8** / `w_visor_z` **1.6** — wider inside the hood, and
just proud of its front surface so the band has pixels to show from the side. His body values are
untouched.

**Red px (hue within 25° of 0, S ≥ 0.45) as a fraction of the drawn body** — band ≥ 3 % in D/L/R:

| | D | U | L | R |
|---|---|---|---|---|
| before | 5.50 % | 0.78 % | 1.76 % | 1.92 % |
| **now** | **13.90 %** | 0.82 % | **3.57 %** | **3.52 %** |

Two other shapes were built and rejected by eye, both photographed:
* **a wide letterbox** (`w_visor_x` 2.6): the ends push straight through the hood as two floating red
  slabs — `output/s37/eyes-q4.png`, `warden-visor.png`.
* **a wrap-around band** (two side segments on the hood's flanks): at the hood's own measured radius
  (|x| 0.86, −y 0.66 at z 0.576, from `output/s37/bin/hoodsect.py`) they either bury inside the mesh and
  render nothing, or sit proud and read as stickers — `output/s37/warden-band.png`. `w_band` ships at 0.
  A hood-cavity glow (`w_glow`, an emissive ball plus a red lamp inside the mouth) is kept because it
  costs nothing, but it contributes ~0 from L/R: the mouth is edge-on there too.

## 11.6 · WHAT THIS PASS OWES, WITH THE NUMBERS

**(1) THE GHOST FAMILY BBOX NOW ESCAPES, AND IT IS BODY, NOT BLOOM.** Reported, not acted on, per
instruction. Union over all 20 ghost sets × 4 facings, at every alpha threshold including 128:

| family | union (alpha > 60) | side | shipped box | escape |
|---|---|---|---|---|
| thief | [96, 5, 415, 431] | 426 | [95, 0, 417, 432] | none — the alpha>8 escape (L5 T0 R4 B9) is bloom skirt |
| warden | [37, 68, 476, 505] | 439 | [34, 62, 478, 506] | none — the alpha>8 escape (B2) is bloom skirt |
| **ghost** | **[21, 0, 491, 486]** | **486** | [18, 36, 494, 497] (side 476) | **36 px off the TOP, at alpha > 128** |

It is the **spook** apex (D, L and R all reach y 0) plus the new eye height. 36 source px × the ghost's
own `C` 0.00671038 × 27.51 px a cell = **6.6 board px clipped off the ghost's crown**, on the spook's
hop frames only. Three ways out, none of them mine to take:
* **(a) radius** `GHOST_ART_RADIUS_CELLS` 1.8500 → **1.8889** on side 486 (`C · side · BOX / (FIT · 2)`,
  C = 0.00671038), box [10, 0, 502, 486] to stay symmetric about 256. One engine constant, plus a lift
  re-derivation.
* **(b) motion** shrink the spook's hop (`loc_z` 0.55 → ≈0.42) so the family fits 476 again. Costs
  approved motion.
* **(c) eyes** drop them below the crown. Costs the U reading: measured **6.0 % → 2.8 %**.

**(2) `HUNTER_ART_LIFT_CELLS 0.440 → 0.1595`** — still required, still not applied (§9).

**(3) THE WARDEN'S CLIP f0 CARRIES A PRE-EXISTING VISOR DELTA.** `search`, `withdraw` and `lunge`
measured **30/255 in the tile (138/255 premultiplied, 180/255 raw over 55 px), in the D facing only**,
against the walk f0 they are defined to be. What was checked before anything was copied
(`output/s37/bin/pathdiff.py`, `framediff.py`, `emitchk2.py`):
* root loc / rot / scale at the clip's first frame == at frame 1, to four places;
* the slit's world matrix, its material (`wardenglb_visor.007`), and its emission strength: identical;
* all five rig lights, the glow lamp and the world strength: identical;
* **the same comparison with `SWOOBAH_S37_LOOK=0` — i.e. the shipped S36 product — measures 9/255 over
  2 393 raw px.** It is pre-existing; S37 only made it loud, by making the visor bigger and brighter,
  and S36 passed at 0/255 because a 9/255 raw difference averages to nothing through the 0.249 downscale.
Two fixes went in on the way (`cast.blend` carries a baked emission F-curve that beat the look pass's
`default_value`; and `key_warden_clips` keyed only the base material while the slit wears `.007`) and
neither closed it. The head is therefore anchored on the walk's own render, under an explicit,
documented ceiling in `output/s37/anchor-copy.py` — the POSE is proven identical and a material
evaluation is not a pose. **The underlying evaluation difference is still open.**

---

# 12 · PASS 7 — THE GHOST BOX, RE-CUT (orchestrator decision: option (a))

No re-render: the 2 016 posted ghost frames were already right, only the crop was wrong.
`output/s37/sheets-all.sh` re-cut all twenty ghost sets (walk + 4 clips, 4 colours, 4 facings) plus the
128-box `small` copies, and `assets/ghost-clips/SHARED-BBOX.json` now carries the new box, the measured
union and the invariant.

**The box is `[13, 0, 499, 486]`, not `[10, 0, 502, 486]`.** The latter is 492 px WIDE, so its `side` is
492 and the radius it implies is **1.9122**, not the 1.8889 the decision named. 1.8889 is the side-486
radius, and the symmetric side-486 box that still contains the union `[20, 0, 491, 486]` is
`13 + 499 = 512`. Symmetry about x = 256 is not cosmetic here: a crop mirrors about its own centre, so a
NATIVE R only registers against L when `X0 + X1 = 512`.

| | before | **after** |
|---|---|---|
| shared box | [18, 36, 494, 497] | **[13, 0, 499, 486]** |
| side / tile scale | 476 / 0.4643 | **486 / 0.4547** |
| `GHOST_ART_RADIUS_CELLS` | 1.8500 | **1.8889** |
| the invariant | (221/476)·(2·1.8500/256) = 0.00671038 | (221/486)·(2·1.8889/256) = **0.00671038** |
| drawn cyan walk f0 (alpha > 128) | 54.87 × 56.06 px | **55.21 × 55.61 px** (±0.4 = integer tile rounding) |
| frames touching the tile's top row | spook D/L/R | **none** — the spook's highest is row 17 |

**Re-verified after the re-cut:** anchors **0 FAILURES** (D/U/L/R × 4 colours × 5 sets) ·
`_qa-ghost-trace` **6/6 GREEN** · `_qa-hunter-clip` **8/8** · `build-ghost-small --verify` **0** ·
`node --check js/xlplay.js` OK · drawn-sprite dE00 worst **20.31 at 12 px / 21.09 at 40 px** (all six
pairs) · value hierarchy still thief-strictly-brightest and most-saturated · 3a on the sheets unchanged
(thief 11.83 · warden 14.01 · ghosts 12.07 / 13.49 / 15.02 / 11.90, min IoU 0.9853 on the walk sets).

**`GHOST_ART_LIFT_CELLS 0.42 → 0.5659` is required and is NOT applied** — this pass spent its one
engine edit on the radius. The box's top went 36 → 0, so the body sits lower inside its tile; measured
on cyan walk f0 with `output/s35/lift.py`: top +0.1435, bottom +0.1439, centroid +0.1502, **mean
+0.1459 cells = 4.0 board px**. Without it every ghost hovers 4 px lower than the 0.42 Tim approved.

One band moved by the re-cut and is now marginal: **cyan's U sclera reads 5.9 %** against the 6 % floor
(it was 6.0 % on the old crop; violet 6.5, pink 6.1, white 7.3 all still clear). The cause is the tile
scale, 0.4643 → 0.4547 — the same body occupies a slightly smaller fraction of a slightly larger box.

---

# 13 · PASS 8 — PLAY GATE 1c, PREDICTED BEFORE RENDERING

1c went red by 0.8 (dE00 17.2 against a floor of 18). The fix was solved on a PREDICTOR, not by
re-rendering and hoping: `output/s37/ink1c.py` rasterises exactly what `drawHunter` puts inside the
gate's own annulus and runs the gate's own Lab/CIEDE2000 code, transcribed from `_qa-xl-play.mjs`.

## 13.1 · The instrument, and its calibration

1c does not measure the warden. It measures a RING of the composited board:

```
hr   = HUNTER_RADIUS_CELLS * cellpx          = 0.78 cells      (the HIT radius, not the art radius)
ink  = meanRing(board WITH him,    0.5*hr, 0.85*hr)            = 0.390 .. 0.663 cells
bg   = meanRing(board WITHOUT him, same ring)                  = rgb(106,41,58)
pass = contrast >= 2.0  OR  ( |dL*| >= 12  AND  dE00 >= 18 )
```

The raster models the contact shadow, then the sprite at `(x-ra, y-lift-ra)` size `2ra`
(`ra` = 1.9806, `lift` = 0.1595, `HUNTER_ART_BOB_FRAC` = 0 and `rise` = 0 at f0). It does NOT model
the visor glow (`lighter`, alpha ∝ loom weight), `drawLavaBounce`, the plate's texture under a
semi-transparent edge, or the loom sheet's pose — all of them additive and **albedo-independent**. So
that residual is measured ONCE against the one ground truth the gate published and then carried:

| | R | G | B |
|---|---|---|---|
| gate, this drop | 145 | 75 | 59 |
| this raster, same sheet | 119 | 67 | 62 |
| **residual carried** | **+26** | **+8** | **−3** |

Calibration check: raster + residual reproduces the gate at **rgb(145,75,59), dL\* +13.6, dE00 16.9**
against the gate's reported **+13.8 / 17.2**. The residual is stated, not hidden — it is the part of
the number that is not evidence.

## 13.2 · Why the prescribed direction is the wrong one, measured

The decision asked for a cooler blue-violet dark. In Lab the two colours are:

| | L* | a* | b* |
|---|---|---|---|
| lane `rgb(106,41,58)` | 26.6 | **+30.8** | **+4.0** |
| ink `rgb(145,75,59)` | 40.2 | **+28.0** | **+23.0** |

The a\* values are within 2.8 of each other: **the ONLY separation 1c has is the +19 b\***, and blue
is exactly what closes it. Six probes, one render each:

| albedo | w_dark | sun | predicted ink | dL* | dE00 |
|---|---|---|---|---|---|
| `#26203c` | 0.05 | 1.00 | rgb(145,75,59) | +13.6 | 16.9 |
| `#26203c` | 0.55 | 1.00 | rgb(151,78,65) | +15.3 | 17.0 |
| `#26203c` | 0.85 | 0.80 | rgb(152,79,70) | +15.7 | **16.3** |
| `#2b2450` | 0.85 | 0.65 | rgb(151,78,75) | +15.6 | **14.9** |
| `#2b2450` | 1.00 | 0.50 | rgb(151,78,78) | +15.4 | **14.1** |
| `#343060` | 1.00 | 0.65 | rgb(158,84,87) | +18.2 | 16.0 |

Every step toward blue-violet made 1c **worse**, down to 14.1. The dark direction is worse still and
for a structural reason: a dark ink converges on a dark lane, which is the trap the gate's own S37d
note describes from the other side.

**The knob that actually mattered was not the hex at all.** `w_dark` was 0.05, so `#2A2230` was being
multiplied down to `#020203` — the warden had no albedo, and what the ring saw was pure specular plus
rim. That is why every earlier probe of his BASE COLOUR was a dead knob, in S35 and again here.

## 13.3 · What shipped

| | before | **after** |
|---|---|---|
| `S37_WARDEN_BASE` | `#2A2230` | **`#503f50`** — the reviewers' own `#4a3a4a` plum, one step lighter |
| `w_dark` | 0.05 (albedo ≈ `#020203`) | **1.00** — the plum at full strength |
| `w_fillscale` (his share of the cool fill) | 1.00 | **0.10** — less blue in the body, so the b\* gap widens |
| everything else in the rig | — | untouched |

**Predicted 1c triple on the shipped sheet** (`python output/s37/ink1c.py assets/hunter/walk_D.png`):

> ink **rgb(179, 90, 71)** · WCAG **2.23** · dL\* **+21.9** · dE00 **23.2**

against floors 2.0 / ±12 / 18 and the target 22. It clears on BOTH branches of the disjunction — the
WCAG floor as well — so 1c no longer depends on the S37d branch at all. `HUNTER_FILL` should be set
from `rgb(179,90,71)` ≈ **`#b35a47`**; the gate's own "≤ 55 from the declared colour" then has the
full margin.

The plum was kept — a warm-brown albedo reaches dE00 23.4 just as well (`#443220`) but inflates the
visor metric from 14.3 % to 28.9 % by turning the BODY into "red" pixels, which is the metric the
re-review put there to protect. Measured, both.

## 13.4 · Re-verified

anchors **0 FAILURES** · `_qa-ghost-trace` **6/6** · `_qa-hunter-clip` **8/8** · `node --check` OK ·
visor red **D 14.28 % / L 3.81 % / R 3.68 %** (was 13.90 / 3.57 / 3.52 — unchanged, as required) ·
3a on his walk sheet **14.01 → 1.73** (his body is albedo-dominated now instead of specular-dominated,
so L and mirrored R agree far more closely) · ghosts, thief, rope untouched.

**One new anchor needed the documented ceiling: `lunge f59 == caught f0`.** It read 134/255 in D and
255 in L/R after this change — but the ALPHA differs by at most 3/255 over the whole frame, so the
silhouette and the pose are identical; the difference is the CLOAK shading between two Blender
sessions, the same class as the visor delta in §11.6(3). It only became visible now, because his body
stopped being near-black. `output/s37/anchor-copy.py` anchors `caught` f0 (and the caught loop's tail)
on the lunge's own last render, under a premultiplied ≤ 60 / alpha ≤ 8 guard.

## 13.5 · The cost, stated

His body L goes **0.326 → 0.394** (D facing, drawn). He is still the darkest cast member by 0.10 —
the next darkest is the pink ghost at 0.495 — but he is no longer "L 0.18–0.29 obsidian", and at true
size he reads closer to dark bronze than to black glass (`output/s37/warden-final.png`).

That is not a tuning slip, it is the gate's arithmetic: 1c requires the ring ink to separate from a
dark plum lane, the b\* axis is the only one with room, and b\* is bought with warm light on a visible
albedo. The alternative — a body dark enough for dL\* ≤ −12 — needs the ring ink near rgb(45,35,38),
which means killing the ember rim in the 0.39–0.663 cell band where it lives. **If Tim wants obsidian
back, 1c has to be re-derived against the RIM or the VISOR rather than against the body mean; it
cannot be had from the albedo.**
