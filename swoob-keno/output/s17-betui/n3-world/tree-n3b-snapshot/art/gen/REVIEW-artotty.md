# REVIEW — swoob-keno naval art layer, round 2 (artotty, 2026-09-18)

Casino-AAA gate on `art/gen/` against the coal-glass DS chassis. **Read + measure only: no
generation, no credits, no file in `art/` or the game touched.** Every number below I took myself
on the shipped files and the shipped screenshots; where I re-take one of plateotty's numbers I say
so and give both.

Instruments and their calibration are in §0. Scratch artefacts (composites, crops, strips) are in
the session scratchpad, not in the repo.

---

## 0. Instrument calibration (so no number here rides on an uncalibrated ruler)

The chassis ground is reconstructed exactly from `framework/arcade.css` `.ground`
(`linear-gradient(180deg,#0a0d13,#07090d 55%,#05070a)` under
`radial-gradient(480px 300px at 50% -60px, rgba(0,208,222,.16), transparent 70%)`).

| control | result |
|---|---|
| reconstructed ground vs `desktop-settled.png`, left page margin (x 0–110) | **mean abs 0.51 / 255**, p99 0.93 |
| same, right margin (x 1330–1440) | **mean abs 0.51 / 255**, p99 0.93 |
| same, top glow strip (y 0–8, where the radial term is strongest) | mean abs 1.00, p99 3.69 |

So the ground model is accurate to half a level and the "which pixels are bare ground" mask is
trustworthy. From it, the per-pixel **sea alpha** `a` (how much of the plate reaches the screen):
`a = 1` where the screenshot equals the ground, `a = 0` on the opaque DS tokens
(`--surface-1/2/3/4`), `a = 0.14` on glass panels (`--glass: rgba(16,20,27,.86)`).

---

## 1. THE BLOCKING MEASUREMENT ERROR: the board rectangle

Plateotty flagged this himself in "What I would not claim". He was right to. I took the real rect.

Detected by connected components of the exact `--surface-3` `#1b2028` cell fill in the shipped
screenshots, then verified by eye on the crop (40 cells, 8×5, tight).

| | plateotty's assumption | **measured, `output/shots/desktop-settled.png` (1440×900)** |
|---|---|---|
| desktop board rect | 62 % × 70 %, centred = (273,135)–(1166,765) | **(448,113)–(969,403)** = 36.2 % × 32.2 %, top 12.6 %, centre (49.1 %, 28.7 %) |
| area | 562 590 px | **151 090 px — 3.7× smaller** |
| cell size | assumed 44 px | **58 × 51 CSS px** |

| | plateotty's assumption | **measured, `output/shots/pixel7-settled.png` (1082×2402 @ DPR 2.625)** |
|---|---|---|
| phone board rect | 92 % × 55 %, top at 14 % | **(40,137)–(1042,1714)** = 92.6 % × 65.7 %, **top 5.7 %**, bottom 71.4 % |
| cell size | assumed 44 px | **188 × 162 device px** (71.6 × 61.7 CSS) |

**What that does to the round's headline findings:**

| finding | on the assumed rect | **on the real rect** |
|---|---|---|
| desktop band mean L | 29.0 (PASS ≤30) | **25.3 (PASS, 4.7 of headroom to spare)** |
| desktop band max L | 166.4 | **51.4** |
| desktop band rock % | 2.76 % | **0.00 %** |
| desktop band surf % | 3.21 % | **0.00 %** |
| "cells 32 and 39 sit on stone at 80 %" | the residual the whole round was ordered around | **does not exist — the real board sits entirely on open water** |
| phone band mean L | 25.3 | 26.9 (still PASS) |
| phone band rock % | 2.77 % | **7.16 % (2.6×)** |
| phone band surf % | 4.49 % | **7.88 % (1.8×)** |
| phone band max L | 218.2 | 218.6 |

The intrusion problem is real, but it is on the **phone**, not the desktop, and it is caused by the
board starting at **5.7 %** of the height, not the assumed 14 % — so the top row lands on the cloud
band. Worst phone cells, per-cell object cover (cover fit):

`36: 77.0 % (meanL 54.4)` · `37: 63.8 % (70.4)` · `10: 52.7 % (56.0)` · `1: 51.0 % (50.3)` ·
`2: 36.9 %` · `3: 29.3 %` — **six cells above 25 % cover**. Cells 1/2/3/10 are the cloud band,
36/37 are the emplacement.

Plateotty's §3 "next constraint" table orders **sea first, because it is the only residual that
touches two playable cells**. On the real rect that ordering is wrong: the desktop plate touches
**zero** playable cells and the phone plate touches six. The re-roll budget should go to the phone.

---

## 2. Legibility of the numbers over stone and water — measured, and it is SAFE

`.cell` background is `var(--surface-3)` = **`#1b2028`, fully opaque**. `.cell.picked` is
`var(--volt-dim)` = `rgba(0,240,255,.14)` over `.stage`'s `var(--glass)` = `rgba(16,20,27,.86)`.
So a resting number gets **0 %** of the sea and a picked number gets **12.0 %** (0.14 × 0.86).

WCAG contrast ratios (sRGB-linearised relative luminance), phone, worst cells:

| state | text | background | **contrast** |
|---|---|---|---|
| resting cell, anywhere on the plate | `#b7c1d0` | `#1b2028` (opaque) | **9.00** — sea contributes nothing |
| picked, over open water (cell 23) | `--volt` | `rgb(13,52,59)` | **7.09** |
| picked, over the cloud band (cell 1) | `--volt` | `rgb(17,55,62)` | **6.77** |
| picked, over the cloud band (cell 10) | `--volt` | `rgb(14,56,64)` | **6.66** |
| **picked, over the emplacement rock (cell 37)** | `--volt` | `rgb(19,57,65)` | **6.54** |

Worst-case loss from the worst intrusion in the pack: **0.55 of contrast ratio, −7.7 %**, landing at
6.54 against a WCAG AA bar of 4.5. **Legibility is not a blocker anywhere in this pack.** Effort
spent protecting it should be redirected.

---

## 3. What actually reaches the screen — the finding that governs the whole round

Mean sea alpha over the viewport, from the calibrated `a` map:

| | mean `a` | `a = 1` (full sea) | `a = 0` (fully opaque) |
|---|---|---|---|
| **desktop** | **0.479** | 45.5 % | 37.0 % |
| **phone** | **0.273** | 24.1 % | 53.1 % |

Per-object, desktop — the four emplacements survive, which was my visual hunch and I was wrong about
it; the numbers corrected me:

| object | mean `a` | fully visible | fully hidden |
|---|---|---|---|
| bottom-right emplacement | 0.741 | 73.7 % | 23.3 % |
| bottom-left emplacement | 0.764 | 76.1 % | 21.3 % |
| top-left emplacement | 0.828 | 82.7 % | 16.3 % |
| top-right emplacement | 0.844 | 84.2 % | 14.7 % |
| horizon / cloud band | 0.103 | 1.1 % | 32.9 % |
| all plate "content" (rock ∪ surf ∪ moon), 23.7 % of the frame | — | **73.3 % reaches the screen at `a` ≥ 0.5** | — |

**Per-object, phone — this is where the class dies.** Cover fit (plate 1152×2064 = 0.5581 into a
viewport of 0.4505) scales by 1.164 and **crops 19.3 % of the plate width**:

| object | mean `a` | fully visible | fully hidden |
|---|---|---|---|
| **the GUN BARREL** | **0.019** | **0.0 %** | **86.5 %** |
| the turret house | 0.374 | 35.1 % | 48.4 % |
| the whole emplacement mass | 0.664 | 63.3 % | 14.7 % |
| the cloud band | 0.079 | 1.0 % | 50.1 % |
| the moon | 0.075 | 2.1 % | 59.2 % |
| the moonpath shimmer | 0.021 | **0.0 %** | 85.1 % |
| all plate content, 14.5 % of the frame | — | **43.3 % reaches the screen at `a` ≥ 0.5** | — |

Tim asked for **one turret on the phone**. On the real phone viewport the player sees a grey rock
mass behind the money strip and **never sees the gun** — mean alpha 0.019, zero pixels of it fully
visible. The entire premise ("the corners shoot at the board") is unreadable on the primary surface.
That is not a polish note; it is the class failing its brief.

---

## 4. Density, juice and the Cash Command bar — measured in one pixel frame

All normalised to 1000 px wide; CIE Lab; `edge` = mean |Laplacian| of L*.

| | mean L* | L* sd | **mean chroma** | **px with C > 15** | edge |
|---|---|---|---|---|---|
| **Cash Command (`input/cannons.png`, game area)** | **40.0** | 16.7 | **22.76** | **76.8 %** | 4.88 |
| Swoob Keno desktop, as shipped today (no art) | 7.6 | 12.4 | 4.07 | 1.3 % | 4.98 |
| **Swoob Keno desktop + this sea plate** | **13.4** | 14.5 | **5.79** | **1.5 %** | 6.04 |
| Swoob Keno phone + this phone plate | 14.4 | 15.6 | 6.97 | 3.2 % | 2.86 |
| the sea plate alone | 13.9 | 11.8 | 6.37 | 1.2 % | 1.98 |
| **round 1 composite** (`art/sprites/_composite_desktop.png`) | 12.3 | — | **7.99** | **14.0 %** | 5.76 |

Palette-family coverage on the desktop composite (dE76 < 12 of the bible's own hexes):

| family | % of screen |
|---|---|
| coal `#07090d` | **76.79 %** |
| sea teal `#0e3a44` | 6.68 % |
| mist grey `#9aa3b2` | 1.21 % |
| volt `#00D0DE` | 0.74 % |
| sea crest `#17555f` | 0.23 % |
| gold `#f0b542` | 0.01 % |
| muzzle amber `#ffb066` | 0.00 % |
| driftwood `#8a6a3c` | 0.00 % |
| | **4 of 8 families present at ≥ 0.5 %** |

**Read it straight.** Against the reference bar the composited game carries **25 % of the chroma**
(5.79 vs 22.76) and **1.5 % vs 76.8 %** of pixels above C = 15, at **1/3 the mean L\***. Three
quarters of the screen is within dE76 12 of pure coal *after* the art is added. Some of that is a
legitimate authorial choice — Cash Command is a day scene, this is a night scene — but a night
naval piece can still carry deep teal, volt, gold and amber. The bible names seven colour families
and the screen delivers two with area.

And the round-1 comparison is uncomfortable and has to be said: round 2 is **brighter** (L* 12.3 →
13.4) and **denser** (edge 5.76 → 6.04), which answers Tim's stated complaint, but it is **less
colourful** (chroma 7.99 → 5.79, chromatic pixels 14.0 % → 1.5 %). The round traded colour for
depth. Tim rejected round 1 for flatness and volume, so the trade is in the right direction — but
nobody should read "band L 29.0 PASS" as "it looks good now".

---

## 5. The boats — do three tiers read as three tiers?

Cropped to the real cell size over the real cell fill and looked at (desktop 58 × 51, phone
188 × 162 device px).

| tier | source file | cell sprite bbox | mean hull RGB | median hue | mean S |
|---|---|---|---|---|---|
| wood | `boats/wood_idle.png` 605×396 | 19 × 13 in a 44 × 44 file | (91.0, 67.6, 32.8) | **36.0°** | 0.636 |
| steel | `boats/steel_idle.png` 861×710 | 28 × 23 | (37.9, 77.8, 87.8) | **190.6°** | 0.615 |
| cruiser | `boats/cruiser_idle.png` 1121×897 | 36 × 29 | (37.2, 77.9, 87.8) | **190.3°** | 0.622 |

**Perceptual step between the tiers (dE76 on the mean hull):**

- wood → steel: **47.31**
- **steel → cruiser: 0.30**

The two upper tiers are the **same colour to within a third of a JND**. The only tier signal between
them is silhouette length: 28 px vs 36 px long side at a 44 px authoring scale — at the real desktop
cell that is 37 vs 47 device px, a 27 % length difference on a sprite that fills half the cell. Tim
asked for *"a nicer ship the higher the bet"*. At 58 px the premium reads as *the same ship, slightly
longer*. I cropped and looked: the wood dinghy is unmistakable, steel and cruiser are one object.

**Separation from the water, which inverts the reward:**

| tier | dE76 vs the open water behind the board |
|---|---|
| wood (bet ≤ 1.00, the **cheapest**) | **39.16** |
| steel | 24.07 |
| cruiser (bet > 10.00, the **premium**) | **24.10** |

The cheapest boat pops hardest off the sea; the premium pops least. Also `dE76(wood, driftwood
#8a6a3c) = 17.61` — the low hull is noticeably more saturated/orange than the bible's own driftwood —
and the steel/cruiser hue of **190.3–190.6°** sits inside the **volt** family's hue (`#00D0DE` =
186°), which §3 of the bible reserves for *the player*. The hull is painted in the accent that is
supposed to mean "this one is yours".

**Which is exactly why the lit state is inaudible.** Idle vs lit, measured on the shipped cell
sprites at display size:

| tier | body px changed | mean delta on changed px | **mean L lift over the whole boat** |
|---|---|---|---|
| wood | 21 of 165 (12.7 %) | 22.3 | **+1.9** |
| steel | 47 of 329 (14.3 %) | 26.0 | **+2.6** |
| cruiser | 63 of 508 (12.4 %) | 37.8 | **+3.2** |

A +1.9 to +3.2 L lift on 12–14 % of a 58 px sprite, sitting inside a cell whose own picked state
swaps the entire background to `--volt-dim` and lights a 12 px volt glow rim. The chassis shouts and
the boat whispers.

**Authoring size is wrong.** The cell sprites are 44 × 44 files. The real cells are 58 × 51 device
px on desktop and **188 × 162 device px on pixel7**. That is a **4.3× upscale on the phone**; I
composited it and the hulls go to mush — no facet edge survives. The full-resolution files
(605–1121 px) are on disk, so this is a **re-cut, not a regeneration, and costs nothing**.

---

## 6. The gun layer — registers cleanly, with a travel ceiling

`gun/gun-log.json` offsets: `gun_cut` sits at (129, 56) inside `base_patch`. I overlaid it and swept
the recoil.

Confirmed from plateotty's own table (re-read, not re-derived): composite-back **0.2587 / 255** mean
abs dRGB, 2.76 % of px differing by > 1, confined to the ~0.8 px matte feather; `gun_gen` at
silhouette IoU **0.7697** — correctly rejected for shipping, correctly kept as priced evidence.

My own measurement of the residual he flagged qualitatively:

| region of `base_patch.png` | mean L | sd |
|---|---|---|
| the inpainted area under the gun | **53.1** | 30.8 |
| the surrounding rock ring (6–25 px out) | **42.7** | 30.7 |
| | **step = +10.4 L**, texture sd ratio 1.00 |

So the inpaint's texture frequency matches the rock exactly (sd ratio 1.00 — good keying work) but
its **value is 10.4 L too bright**. Revealed fraction by travel:

| travel (plate px) | inpaint revealed |
|---|---|
| 6 | 2.8 % of the gun footprint |
| 14 | 6.0 % |
| 22 | 9.8 % |
| 32 | 13.6 % |
| 44 | 18.5 % |

I swept the strip and looked: clean at 0 and 6, the bright halo becomes visible at 14, obvious at 32.
Plateotty said "noticeable past roughly 28 px"; I put the honest ceiling at **≤ 8 px of plate travel**
(≈ 6.3 screen px at the desktop cover scale of 0.787). That is a constraint to hand the rigger, in
writing, before the Spine recoil is authored — §6 of the bible specifies a 6-frame out-back recoil,
which fits under the ceiling if the amplitude is capped.

---

## 7. The one-light rule — a hard, visible break

§2 of the bible: *"ONE rim light from the top-right"*. Measured per emplacement as the offset of the
85th-percentile-luminance centroid from the rock-mass centroid (rock = S < 0.35 ∧ L > 30, opened 5×5).
Top-right = +45°.

| emplacement | rock px | mean L | bright-centroid offset | **light from** | error vs spec |
|---|---|---|---|---|---|
| top-left | 84 166 | 67.4 | dx +8.1, dy −8.0 | **+44°** | +1° ✓ |
| bottom-left | 222 234 | 68.3 | dx +104.3, dy −77.3 | **+37°** | −8° ✓ |
| **top-right** | 88 340 | 69.8 | dx **−43.6**, dy −19.8 | **+156°** | **+111° ✗** |
| **bottom-right** | 222 837 | 67.9 | dx **−102.2**, dy −80.6 | **+142°** | **+97° ✗** |
| phone emplacement | 230 148 | 64.8 | dx +111.3, dy −94.1 | **+40°** | −5° ✓ |

The right-hand pair is **mirrored, not re-lit** — their bright faces point at the moon rather than
away from it, and the sign of `dx` flips from +104 to −102 across the frame. Two of four
emplacements break the pack's own first rule by ~100°, and it is visible in the plate without any
instrument once you know to look: the moon sits top-centre-right and the right-hand rocks are lit
from its far side.

On the boats the same metric gives wood +115°, steel +112°, cruiser +62° — but I do not treat that as
strong evidence, because an isometric boat's brightest plane is its deck, which is "up" regardless of
where the light is, and `dy` dominates the result. The informative component is the horizontal bias:
wood −2.3 % and steel −2.0 % of width (highlight left of centre) against cruiser **+3.5 %** (right of
centre). The three boats do not agree with each other on which side is lit, which is a weak but real
register note on top of the rock finding.

---

## 8. Technical integrity (GATE) — what I re-measured and confirm

| check | result |
|---|---|
| green-key residue, shipped cell sprites, G-dominant (G > R+12 ∧ G > B+12) | **0.000 % on all six** — confirmed |
| green residue, full-res files | steel 0.110 %, cruiser 0.033 % — **but 0 of those px are on the alpha edge**, so it is interior hull colour, not key residue. Plateotty's claim stands. |
| alpha delta idle vs lit | 0 on all three — confirmed, IoU 1.0000 is honest (lights painted into the idle's own pixels, not a second draw) |
| banding, desktop open water (30–70 % × 42–88 %) | max row-to-row L step **0.59** (plateotty: 0.64 ✓), max col-to-col 0.88, 1561 distinct RGB triples over 429 975 px — **no banding, no panel seam** |
| **phone plate, hard horizon step** | **42.6 L in one row at y = 14.7 % of the height**, second step 34.7 L at 11.0 %. The desktop plate's horizon is soft and atmospheric; the phone plate's is a razor. **Register break between the two plates.** |
| missing / placeholder / 404 asset | none |
| no-talking gate | **N/A** — no character clip in this pack |
| **board rectangle** | **FAIL** — every intrusion figure in `REVIEW-plateotty.md` is taken on a rect 3.7× the real area (§1) |
| **boat authoring size** | **FAIL** — 44 × 44 files into a 188 × 162 device cell, 4.3× upscale on the primary surface (§5) |

---

## 9. The rubric

| # | dimension | score | the asset and the number |
|---|---|---|---|
| 1 | Symbol readability & hierarchy | **3 / 5** | Numbers are excellent and provably safe: CR **9.00** resting, **6.54** worst picked (`boats`/plate intrusion costs only −7.7 %). The hierarchy half fails: `steel_idle.png` → `cruiser_idle.png` dE76 **0.30**, tier = length only. |
| 2 | Visual density & richness | **2 / 5** | Composite chroma **5.79** vs Cash Command's **22.76**; **1.5 %** of px above C = 15 vs **76.8 %**; coal covers **76.8 %** of the desktop screen *with* `sea/sea_landscape.png` applied. The plate itself is dense; only **47.9 %** of it (desktop) and **27.3 %** (phone) reaches the screen. |
| 3 | Premium finish | **3 / 5** | Genuinely premium where it is finished: `gun_cut.png` composites back at **0.2587/255**, open water max L step **0.59**, residue **0.000 %**. Deductions: one-light broken on 2 of 4 emplacements (**+156° / +142°** vs +44° / +37°), `base_patch.png` inpaint **+10.4 L** hot, phone horizon **42.6 L** hard step. |
| 4 | Colour & palette cohesion | **2 / 5** | **4 of 8** bible families present at ≥ 0.5 % (gold 0.01 %, amber 0.00 %, driftwood 0.00 %). Hull hue **190.3–190.6°** sits in the volt family's hue (186°), the colour §3 reserves for the player. `wood_idle.png` is dE76 **17.61** off its own named driftwood. |
| 5 | Win-celebration spectacle | **1 / 5** | Not deliverable in this pack (no FX atlas, no Spine rig) and the evidence that exists is weak: lit-vs-idle changes **12.4–14.3 %** of the boat body for **+1.9 / +2.6 / +3.2** mean L, inside a cell whose own picked state swaps the whole background. On phone the gun that *is* the celebration reaches the screen at mean alpha **0.019**. |
| 6 | Thematic cohesion | **3 / 5** | One world in premise and one in the desktop plate. Broken across surfaces: the phone plate is a different render (hard 42.6 L horizon vs soft; rounded blobby rock vs hard facets; emplacement ~45 % of frame width against the 34 % specified) and the desktop's right-hand pair disagrees with its own left-hand pair on light by ~100°. |
| 7 | Mobile read | **1 / 5** | **53.1 %** of the phone viewport fully opaque; mean sea alpha **0.273**; cover fit crops **19.3 %** of the plate width; gun barrel **0.019**, moonpath **0.021**, cloud band **0.079**, moon **0.075**. Six board cells above 25 % object cover. Cell sprites upscaled **4.3×**. |
| 8 | Technical integrity (GATE) | **FAIL** | Alpha, residue, banding, gun composite and no-talking all pass. Fails on the board rectangle (§1) and the boat authoring size (§5). |
| 0b | **LAW 0b theme engagement** | **2 / 5** | The premise is strong and genuinely novel — *the board is the sea and the celebration comes from outside it* — and the desktop plate does deliver a **place**: horizon, moon, cloud band, four faceted emplacements aiming inward, real foreground→background depth. It is a real escapist scene and it is not a joke or a task. But engagement is what the player *receives*, and on the primary surface the player receives a grey rock behind the money strip, dark water, and **no gun**. The world exists in the file and not on the phone. |

---

## 10. The round-1 failure axis: is this genuinely good?

**Tim's rejection was "nog niet echt mooi — flat, primitive turret, no volume." That is answered, and
it is not a small win.** `sea/sea_landscape.png` is a real painted map with a horizon, a moon, a
moonpath, a cloud band and four emplacements carrying honest faceted volume; the round-1 composite
had Blender primitives pasted *over the numbers*. Edge energy 5.76 → 6.04, mean L* 12.3 → 13.4. The
boats are the strongest class in the pack and the gun cut is a genuinely smart, correctly-argued
piece of engineering (the IoU 0.7697 rejection was the right call, made on the right test).

**Where it still falls short of the Cash Command bar, named with the asset and the number:**

1. `phone/sea_portrait.png` — **the gun reaches the screen at mean alpha 0.019** and the board covers
   the plate from 5.7 % to 71.4 % of the height. Cash Command's cannons sit fully visible in the
   frame corners with nothing on top of them. This is the biggest single gap and it is compositional,
   not a quality-of-paint gap.
2. The whole composite — **chroma 5.79 vs 22.76, C > 15 on 1.5 % vs 76.8 %**. Cash Command's board is
   *translucent*: you see the water through the grid, and the world and the UI are one picture.
   Swoob Keno's cells are `--surface-3` **fully opaque**, so the sea contributes **exactly 0 %**
   behind every resting number and the board sits **on** the art instead of **in** it.
3. `boats/cruiser_idle.png` vs `boats/steel_idle.png` — **dE76 0.30**. The reference's symbol set
   separates its tiers by shape *and* colour *and* material.

**Holistic cohesion verdict — the litmus.** *One coherent product with its own identity, or separate
nice pieces sitting next to each other?* Today it is **separate nice pieces**. The coal-glass DS
chassis and the low-poly naval world never touch: 76.8 % of the screen is coal, the board is an
opaque panel floating over a picture it does not acknowledge, and the picture's own light direction
disagrees with itself across the frame. The parts are good — the plate is good, the boats are good,
the gun cut is good — and the sum does not yet cohere. **That is a REVISE regardless of how good the
parts are, and it is the honest answer to "is this genuinely good".**

The most important sentence in this review: **the highest-impact fix is not an art regeneration.** It
is one chassis token. Making `.cell` translucent lets the sea into the board and turns two layers into
one world; I measured the cost and it is 7.7 % of picked-cell contrast at the worst intrusion in the
pack, landing at CR 6.54 against a 4.5 bar. Plateotty cannot do that fix and should not be asked to.

---

## 11. Verdict per class

| class | verdict | why, in one number |
|---|---|---|
| **`sea/sea_landscape.png`** | **REVISE** | Band L **25.3**, rock **0.00 %** on the real rect — it over-delivers on its own gate. Blocked only by the one-light break: TR **+156°**, BR **+142°** against TL +44° / BL +37°. |
| **`phone/sea_portrait.png`** | **REJECT** | Gun barrel mean alpha **0.019**, 0.0 % fully visible; cover fit discards **19.3 %** of the plate width; six board cells above 25 % object cover. Composed for a viewport the game does not have. |
| **`gun/gun_cut.png` + `base_patch.png`** | **SHIP**, with a written constraint | Composite-back **0.2587 / 255**. Ships with a recoil ceiling of **≤ 8 plate px** (the inpaint is **+10.4 L** hot and shows from 14 px). |
| **`gun/gun_gen.png`** | **REJECT** — confirmed | Silhouette IoU **0.7697**. Plateotty's call, independently re-read; keep it as priced evidence. |
| **`boats/*`** | **REVISE** | steel→cruiser dE76 **0.30**; cell sprites 44 × 44 into a 188 × 162 device cell (**4.3×**); lit lift **+1.9 / +2.6 / +3.2** L. |
| **whole-pack cohesion** | **REVISE** | Chroma **5.79** vs the **22.76** reference; **4 of 8** palette families on screen; **76.8 %** of the desktop screen inside dE76 12 of pure coal. |

---

## 12. Ranked fix backlog

Ranked by measured visual impact. Owner is named for every item.

| # | asset | problem (measured) | specific fix | owner | expected effect |
|---|---|---|---|---|---|
| **1** | `phone/sea_portrait.png` | Gun barrel mean alpha **0.019**, 0.0 % fully visible; cover fit crops **19.3 %** of width; board occupies 5.7 %→71.4 % of the height | **Regenerate** at the real phone aspect **412 × 915 = 0.4503** (not the delivered 0.5581, which cannot be shown without cropping), with the whole emplacement **including the barrel** composed entirely inside the bottom **28.6 %** of the frame (below y = 71.4 %), the barrel raking up-right into the board's lower edge; sky/cloud band deleted or pushed above y = 5.7 % where it is 50 % occluded anyway | **plateotty** (regenerate, 1 gen ≈ $0.15) | gun barrel alpha **0.019 → ≥ 0.85**; width cropped **19.3 % → 0 %**; phone cells above 25 % cover **6 → 0**; phone mean sea alpha 0.273 → ~0.35 |
| **2** | `.cell` / `--surface-3` in `framework/arcade.css` | Cells are **fully opaque**: the sea contributes **0 %** behind every resting number. Composite chroma **5.79** vs the reference's **22.76**, 76.8 % of the screen inside dE76 12 of coal. The board sits *on* the art, not *in* it — the opposite of the Cash Command reference | Make the resting cell translucent (e.g. `rgba(27,32,40,0.72)`) so the plate reads through the grid, keeping the opaque well only under the number glyph if needed | **dev** (one token; NOT plateotty, NOT an art regeneration) | the single largest cohesion gain available; measured contrast cost is **−7.7 %** at the worst intrusion in the pack (CR 6.54, WCAG AA bar 4.5) |
| **3** | `boats/{steel,cruiser}_*.png` | steel → cruiser **dE76 0.30** (same colour to a third of a JND, hue 190.6° vs 190.3°); tier reads as length only; premium separates from the water **worst** (dE76 24.10 vs the dinghy's 39.16) | **Regrade** (no new generation — the full-res files are on disk): give the cruiser a distinct hull material — a lighter, lower-chroma steel-white or a gold-trim waterline; simultaneously pull the steel/cruiser hue **off 190°** so it stops occupying the volt band reserved for the player | **plateotty** (regrade, 0 credits) | steel↔cruiser dE76 **0.30 → ≥ 12**; cruiser dE76 vs water **24.10 → ≥ 34**; frees volt for the lit state |
| **4** | `boats/*_cell_*.png` | Authored 44 × 44 into a **188 × 162** device cell = **4.3× upscale** on the primary surface; facets go to mush | **Re-cut** the cell sprites from the existing full-res files at **188 × 162** (phone) and **58 × 51** (desktop), two sizes, same shared scale factor | **plateotty** (re-cut, 0 credits) | upscale **4.3× → 1.0×**; restores facet edges at the size the player sees |
| **5** | `sea/sea_landscape.png` | One-light rule broken on 2 of 4: TR **+156°**, BR **+142°** vs TL +44° / BL +37°. The right pair is mirrored, not re-lit | **Regenerate** with an explicit anti-mirror constraint: *"all four emplacements lit from the same top-right source; the right-hand rocks show their shadowed faces to the left"*, and put "mirrored, symmetrical, flipped" in the negative | **plateotty** (regenerate, 1 gen ≈ $0.15) | one-light violations **2 of 4 → 0 of 4** |
| **6** | `boats/*_lit.png` | Lit lift is **+1.9 / +2.6 / +3.2** mean L on **12.4–14.3 %** of the body — inaudible next to the cell's own picked state | **Regrade** the lit variant: raise the volt light coverage to ≥ 30 % of the body and the mean lift to ≥ +12 L, with a bloom shoulder. Headroom exists: brightest is 88.6–90.1 against the 148 ceiling, **57–59 points spare** | **plateotty** (regrade, 0 credits) | lit-vs-idle becomes visible at 58 px; uses the headroom the pack correctly reserved |
| **7** | `gun/base_patch.png` | Inpaint is **+10.4 L** brighter than its surrounding ring (texture sd ratio 1.00 — frequency is right, value is not) | **Regrade** the inpainted footprint down by 10 L to match the ring; a generated "empty barbette" plate is not needed for a value error | **plateotty** (regrade, 0 credits) | safe recoil ceiling **8 px → ≥ 32 px**; unblocks a fuller Spine recoil |
| **8** | `phone/sea_portrait.png` | Hard **42.6 L** row-to-row step at 14.7 % of the height (second 34.7 L at 11.0 %); the desktop plate's horizon is soft — the two plates are different renders | Fold into fix 1: carry the desktop plate's soft atmospheric horizon into the portrait prompt as a consistency lock | **plateotty** (with fix 1, no extra generation) | register break between the two plates closed |
| **9** | whole pack | **4 of 8** palette families on screen; gold 0.01 %, amber 0.00 %, driftwood 0.00 % | Not a defect to patch here — gold/amber/driftwood arrive with the FX atlas, the win plate and the wired boats. **Re-run this gate after they land**, because dimension 2 (density) and 4 (palette) cannot clear 4/5 until they do | **plateotty → artotty re-review** | dimensions 2 and 4 become measurable at full strength |
| **10** | `sea/sea_landscape.png` | Desktop band rock/surf **0.00 %** — the plate's intrusion budget is entirely unspent | Nothing to fix. **Do not spend the re-roll listed as "sea first" in `REVIEW-plateotty.md` §3** on clearing cells 32/39: on the real rect they do not exist | **plateotty** (cancel) | saves one generation and one round |

**Bounded loop:** items 1, 3, 4, 5, 6, 7 are round 3. If the phone plate (item 1) still measures a
gun-barrel alpha below 0.85 after two more attempts, stop and escalate the *composition* question to
Tim rather than burning a third generation — the constraint may be that a portrait naval scene cannot
hold a readable turret under a board that takes 65.7 % of the height, and that is a design decision,
not an art defect.

---

## 13. What I would not claim

- The sea canvas's exact fit mode is not in the code yet (§7 of the bible specifies `<canvas id="sea">`
  behind `.cabinet` but not its sizing). I measured under **cover, centred**. Under a stretch fit the
  phone worst-cell census changes from 6 to 7 cells above 25 % and the worst cell changes from 36 to
  37; the gun-barrel and moonpath alphas are dominated by the board's own opacity and barely move.
  Every phone figure should be re-taken once the fit is committed.
- The `a = 0.14` value for glass panel interiors is the CSS `--glass` alpha, not a per-pixel decode of
  each panel's own stacking. It is exact for `.stage`, `.marquee` and the rails, and approximate for
  buttons and chips that carry their own opaque fill — those I forced to `a = 0` by token match, so
  the composite understates sea slightly on any button I failed to token-match.
- The boat light-direction figures (§7) are weak evidence and I have said so inline; the isometric
  deck plane dominates the metric. The rock figures are strong.
- My contrast figures assume the glyph renders at its token colour with no antialiasing loss. I did
  not measure a rendered glyph's edge pixels, only the fill.
- Dimensions 2, 4 and 5 are scored on a pack that does not yet contain the FX atlas, the radar or the
  Spine rig. They will move. I scored what exists, because scoring what is promised is how a gate
  becomes decorative.

---

**VERDICT: REVISE.** Lowest dimensions: **mobile read (1/5)** and **win-celebration spectacle (1/5)**.
Highest-impact single fix: **regenerate `phone/sea_portrait.png` at the real 0.4503 phone aspect with
the whole turret, gun included, inside the bottom 28.6 % of the frame** — today the gun reaches the
player's screen at a mean alpha of **0.019**.
