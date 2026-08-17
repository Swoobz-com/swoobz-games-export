# PLAN — THE PRE-RENDERED 3D TILE ATLAS, COSTED

Branch `swoobah/wip-extrude` @ `e074a25`. Written 17 Aug 2026.

Every number below is re-derivable by running **`node output/atlas-cost/classes.mjs`** (class list,
inset, resolution, memory) and **`node output/atlas-cost/stamping.mjs`** (recess depth, mirrors,
adjacency, seams). Both read `js/maze.js` (the real `LAYOUT`), the projection constants out of
`js/game.js`, and the measured device table in `output/perspective/mem.json`; they write
`REPORT.txt` / `classes.json` / `STAMPING.txt` and touch nothing. Where a number is an estimate it
says so and gives its basis. No game code was written and nothing under `js/` was touched. Nothing
has been rendered and nothing installed — this is planning only, and the procedural tile's
`PROCEDURAL OPEN` / `PROCEDURAL CLOSED` verdict still decides the route.

**Round 2 (crown-only confirmed, ship cost accepted, m = 0.469 accepted) added §2.3 (the recess),
§7 (stamping), §8 (seams), and resolved the old §5.7 fork.**

---

## 0. ONE CORRECTION TO THE BRIEF, BECAUSE IT CHANGES WHICH DEVICE BINDS

The brief says "a tile is ~24.19 CSS px near / 18.43 far on a Pixel 7, which is ~66.7 device px".
Those are **two different devices**. From `output/perspective/mem.json` (build `full` = the shipped
KX 1.3125 / WALL 1.15 camera, measured on real emulated viewports):

| device | cssW | devW | near cell CSS | far cell CSS | **near cell DEVICE** |
|---|---|---|---|---|---|
| Pixel 7 (DPR 2.625) | 396.19 | 1040 | **25.42** | 19.37 | **66.72** |
| iPhone 14 Pro (DPR 3) | 377.00 | 1131 | **24.19** | 18.43 | **72.56** |

24.19 / 18.43 is the iPhone; 66.72 device px is the Pixel. The device that binds the authoring
resolution is the **iPhone**, and it binds harder than the brief implies. Section 2 goes further.

---

## 1. THE TILE CLASS LIST

### 1.1 The material model, read off the reference

`characterpacman/map new.jpg` is one flat stone slab with lava **recessed** into it. There are two
surfaces and exactly one boundary between them. The walkable causeway and the wall's stone margin
are **the same stone** — what tells you where you may walk is the dot chain, not the material.

### 1.2 Tim's whole-cell inset rule, measured — and it does not produce the reference

Rule as stated: *a blocked cell touching an open cell renders as STONE; only a blocked cell whose
neighbours are all blocked becomes a LAVA POOL.* Run against the real 25×50 `LAYOUT`
(724 blocked / 526 open, out-of-bounds = open air per `wallAt`, `js/game.js:1156-1159`):

| rule | lava cells | lava share | pools | classes |
|---|---|---|---|---|
| all **4** orthogonal neighbours blocked | 64 | **5.1 %** | 19, sizes 6 5 5 4 4 4 4 4 4 3 3 3 … | 13 stone + 14 pool = 27 |
| all **8** neighbours blocked | 55 | **4.4 %** | 19, sizes 6 4 4 4 4 4 4 4 4 2 2 2 … | 9 stone + 10 pool = 19 |

The reference's own lava coverage is **22.0 %** (`output/tilemock/REF-PROFILE.txt`, ROI
110,80,1060,560). The whole-cell rule lands at 4.4–5.1 % — **a fifth of the picture Tim is pointing
at**. The cause is structural, not a tuning miss: this layout is a field of 46 wall islands whose largest
is 24 cells (3×8), with 4×9 and 4×7 next — a whole-cell erosion eats a 1- and 2-wide island to
nothing and leaves a 3-wide one as a single-cell ribbon. You would ship a board that is 95 % stone
with nineteen puddles of 2–6 cells in it.

**This is the first thing that has to be settled, and it is a design call, not a costing input** —
every tile in the atlas is drawn differently depending on the answer.

### 1.3 The inset that DOES produce the reference — and it is sub-cell

Treat the margin as a distance `m` in cells rather than a whole cell: a point is lava iff its
distance to the open region is ≥ m. Sampled 16×16 per cell over the real layout:

```
   m (cells)   lava share   blocked cells carrying lava   fully-lava cells
     0.00       57.9%           724 of 724                  724
     0.25       36.9%           724 of 724                   55
     0.35       27.2%           724 of 724                   55
     0.45       22.4%           724 of 724                   55
     0.50       17.9%           477 of 724                   55
     1.00        4.5%            64 of 724                   55
```

Bisected against the reference's 22.0 %: **m = 0.469 cells** = 3.75 base px = 37.4 device px on the
worst device.

An **independent** route agrees. `output/tilemock/REF-LIP.txt` measures one reference pool at
152 px across; the reference cell is ~50 px (`REF-SCALE.txt`, the scale `mock.mjs` works at), so the
pool is **3.04 cells of lava**. Inside a 4-cell island that is m = (4 − 3.04)/2 = **0.48**. Two
measurements of different things, taken from different instruments, land **0.01 cell apart**.

**The consequence that decides the class count:** m ≈ 0.47 < 0.5, so no tile's art ever reaches
beyond its own 8 neighbours. The 8-neighbour class set is therefore **exactly sufficient** — not an
approximation. Above m = 0.5 a tile would start depending on cells two away and the class count
would explode. Note the sweep's other reading: at m ≤ 0.45 *every* blocked cell carries some lava,
so a 1-wide wall bar shows a thin glowing ribbon rather than going dark. That is what the reference's
narrow walls look like.

### 1.4 THE CLASS LIST — all 25, with real counts

Sub-cell inset ⇒ the boundary lives inside the blocked cells ⇒ the classes are the **wall/air**
edge configurations. This is the set `output/marble/stencil.mjs` already authored, and the
enumeration here reproduces its recorded numbers exactly — **25 classes, 13 distinct four-neighbour
masks, 33 tiles that a four-mask draws with the wrong corner** — which is the cross-check that this
method is the same method.

A diagonal is recorded only when both of its adjoining orthogonals are wall; otherwise the corner is
already a boundary and the diagonal cannot change how it resolves.

| # | N E S W | NE SE SW NW | n | share | shape |
|---|---|---|---|---|---|
| 1 | 1 0 1 0 | 0 0 0 0 | **160** | 22.1 % | vertical bar, middle |
| 2 | 1 1 1 0 | 1 1 0 0 | 91 | 12.6 % | west edge of a slab |
| 3 | 1 0 1 1 | 0 0 1 1 | 91 | 12.6 % | east edge of a slab |
| 4 | 1 1 1 1 | 1 1 1 1 | **55** | 7.6 % | full interior — all lava |
| 5 | 0 1 0 1 | 0 0 0 0 | 46 | 6.4 % | horizontal bar, middle |
| 6 | 1 0 0 1 | 0 0 0 1 | 40 | 5.5 % | SE corner of a bar |
| 7 | 1 1 0 0 | 1 0 0 0 | 40 | 5.5 % | SW corner of a bar |
| 8 | 0 1 1 0 | 0 1 0 0 | 36 | 5.0 % | NW corner |
| 9 | 0 0 1 1 | 0 0 1 0 | 36 | 5.0 % | NE corner |
| 10 | 0 1 1 1 | 0 1 1 0 | 30 | 4.1 % | north edge |
| 11 | 1 1 0 1 | 1 0 0 1 | 25 | 3.5 % | south edge |
| 12 | 0 0 1 0 | 0 0 0 0 | 22 | 3.0 % | north cap of a bar |
| 13 | 1 0 0 0 | 0 0 0 0 | 19 | 2.6 % | south cap of a bar |
| 14 | 1 1 1 0 | 0 1 0 0 | 6 | 0.8 % | west edge, concave NE |
| 15 | 1 0 1 1 | 0 0 1 0 | 6 | 0.8 % | east edge, concave NW |
| 16 | 1 1 1 0 | 1 0 0 0 | 4 | 0.6 % | west edge, concave SE |
| 17 | 1 0 1 1 | 0 0 0 1 | 4 | 0.6 % | east edge, concave SW |
| 18 | 1 1 1 1 | 1 0 0 1 | 3 | 0.4 % | interior, one notch (SE) |
| 19 | 1 1 1 1 | 0 1 1 0 | 2 | 0.3 % | interior, two notches |
| 20 | 1 1 1 1 | 1 1 0 1 | 2 | 0.3 % | interior, one notch (SW) |
| 21 | 1 1 1 1 | 1 0 1 1 | 2 | 0.3 % | interior, one notch (SE) |
| 22 | 0 1 1 0 | 0 0 0 0 | 1 | 0.1 % | board corner (0,0) |
| 23 | 0 0 1 1 | 0 0 0 0 | 1 | 0.1 % | board corner (24,0) |
| 24 | 1 1 0 0 | 0 0 0 0 | 1 | 0.1 % | board corner (0,49) |
| 25 | 1 0 0 1 | 0 0 0 0 | 1 | 0.1 % | board corner (24,49) |

Total 724 tiles. Classes 14–21 are the 33 tiles a four-mask gets wrong; classes 22–25 are the four
board corners, which the tunnel gaps in rows 18 and 33 make into genuine one-offs.

### 1.5 What else the atlas must carry

| item | count | why |
|---|---|---|
| **causeway** (open cell) | **1 class, 526 cells** | one plain cobbled surface; the boundary art lives on the blocked side, so an open cell needs **no** edge classes. This is the single biggest wallpaper risk on the board. |
| **pool interiors** | inside class 4 (55 cells) + the interior parts of classes 2/3/10/11 | crust islands, cracks, the white-hot core. The reference's crust blobs are the most obviously repeating feature if under-varied. |
| **the lit lip** | inside every class that has a lava edge (all but the 1-wide caps) | the whole depth budget is edge-registered — `REF-PROFILE.txt` measures stone brightening ×1.70 at t = −1 and lava ×4.01 at t = +1 across 2201 crossings. A class-keyed tile **knows which of its edges is a lip**; this is precisely the objection `mock.mjs` raised against tiled photographs, and the class key is the answer to it. |
| **dot / ribbon** | **not in the atlas** | dots are money and draw on the never-occlude pass after all stone (`render()`'s three passes). Putting them in a baked tile would break the x-ray rule. |
| **GATE, layer-clear flash** | **not in the atlas** | already excluded from the bake because they are state, not surface (`texBakeBoard`'s note). |
| **slab rim, rounded corners, south thickness** | one-off, `paintFloor` keeps them | not tiles. |

### 1.6 Variation copies — sized from the census, not from taste

A class drawn n times from one sprite is n identical stamps. The measurable consequence is
**adjacency**: on this board **331 neighbouring wall pairs share a class** and **571 open-open pairs**
do — 902 in total. With V variants picked by a position hash, ≈ A/V of each class's pairs stay
pixel-identical.

| plan | sprites | identical neighbour pairs (of 902) |
|---|---|---|
| 1 sprite per class | 26 | 902 |
| n≥30 ×2, 10–29 ×2, n<10 ×1, causeway ×4 | 42 | 308 |
| **n≥30 ×4, 10–29 ×2, n<10 ×1, causeway ×6** | **64** | **178** |
| n≥30 ×4, 10–29 ×4, n<10 ×2, causeway ×8 | 84 | 154 |
| n≥30 ×6, 10–29 ×4, n<10 ×2, causeway ×12 | 108 | 103 |

**64 sprites is the costed plan** — 64 *stored*, and **§7 takes it to 47 shipped and 178 twins to
104** once the horizontal mirror is folded in. One thing makes that fewer than it looks: the board already
carries a per-cell decorrelator. The **heat field** (`js/game.js:1929-1988`) is a pure function of
(col,row) — two octaves of value noise × an edge falloff, no clock, no session — and its stated job
includes *"NON-REPEATING: neighbouring cells get different vein variants, so the SAME tile art reads
differently cell to cell"*. So variants only have to break **shape** repetition (crust-blob
placement); value repetition is already broken and stays broken, per cell, for free.

---

## 2. RESOLUTION PER TILE — derived from the device

### 2.1 The derivation

The bake is painted at `k = dscale × CAM_Z` device px per base px (`texBakeBoard`), and a near-row
cell is exactly `TILE = 8` base px wide (`s(ROWS) = 1` — the near row is pinned). So

```
near cell, device px = 8 × dscale × 1.62 = 8 × (devW/202) × 1.62 = 0.064158 × devW
```

| device | dpr | cssW | devW | k | **near cell W × H** | far cell W |
|---|---|---|---|---|---|---|
| Pixel 7 (measured) | 2.625 | 396.2 | 1040 | 8.341 | **66.7 × 57.4** | 50.8 |
| iPhone 14 Pro (measured) | 3.000 | 377.0 | 1131 | 9.070 | **72.6 × 62.4** | 55.3 |
| iPhone 15 Pro Max (derived*) | 3.000 | 414.2 | 1243 | 9.969 | **79.8 × 68.6** | 60.8 |
| desktop @ DPR 2 (derived*) | 2.000 | 503.6 | 1007 | 8.076 | 64.6 × 55.6 | 49.2 |

\* derived by running `resize()`'s own arithmetic — `cssW = min(availW, availH × VIEW_W/VIEW_H)`,
`availH = min(innerH × 0.82, 900)`, stage pad 15.81 CSS px measured off the Pixel 7 — **not**
measured on a real viewport. Desktop is capped by `BOARD_H_CAP = 900` at cssW 511.8 and never binds.

Cell **height** is 0.86 × width at every row: `POV_KY = 1.000` makes `povY` linear, so `BOARD_H/ROWS
= 6.88` base px per row regardless of depth.

**Worst case = 79.8 × 68.6 device px** (a 430 CSS px phone at DPR 3).

### 2.2 The answer, and the tiers

| tier | authored | headroom on the worst device | verdict |
|---|---|---|---|
| **A — recommended** | **96 × 84** | ×1.20 (×1.32 on the 14 Pro) | never upscales; still 1:1 or better up to a 499 CSS px phone at DPR 3 |
| B — exact 1:1 | 80 × 70 | ×1.003 | dead-on today; the first wider phone upscales it |
| C — economy | 64 × 56 | ×0.80 | **upscales 1.25× on a 15 Pro Max, 1.13× on a 14 Pro**, 1.04× on a Pixel 7 |

Tier C's upscale is a bilinear blur of exactly the high-frequency crust detail the atlas exists to
buy, on the device class the board is judged on. It saves 1.1 MiB out of a 19 MiB budget. Not worth it.

**If the tall standing face survives** each sprite grows by the face: `POV_WALL = 1.15 × 8 = 9.2`
base px, **constant with depth**, = 91.7 device px on the worst device, so tier A becomes
**96 × 196**. Crown-only is confirmed, so it does not — but see §2.3, because *crown-only is not
flat*.

### 2.3 CROWN-ONLY IS NOT FLAT — the recess is modelled, and here is its depth

**Confirmed: the Blender scene has real pool depth.** What "crown-only" omits is the **tall standing
wall face** and nothing else. The two are not the same object, and the arithmetic says so by a factor
of nine and a half.

The render camera is orthographic at **acos(0.86) = 30.68° from straight down** (`POV_SQUASH`; the
cell is 8 × 6.88 base px, ratio 0.86, so the tilt and the cell agree). At that tilt the ground
foreshortens by cos = 0.860 and a **vertical face** by sin = **0.5103**. So in a 96 × 84 sprite:

> **⚠ CIRCULARITY WARNING — added 2026-08-18, after a dedicated camera-measurement round
> (`output/pitch/`). "The tilt and the cell agree" is an IDENTITY, NOT corroboration.**
> `js/game.js:233` is `var BOARD_H = Math.round(ROWS * TILE * POV_SQUASH);` — so the cell ratio
> (6.88 / 8 = 0.86) and `acos(POV_SQUASH)` are the SAME constant, `POV_SQUASH = 0.86`, expressed
> twice. They cannot possibly disagree, so "the tilt and the cell agree" proves nothing about the
> reference image — it is arithmetic, not evidence. `POV_SQUASH` is also not a measurement of
> `characterpacman/map new.jpg` in the first place: it is a value Tim **picked by eye** off a
> 3-cell contact sheet (`js/game.js:139-140`: *"POV_SQUASH is now the TILT knob: 1.00 is dead
> overhead, 0.86 is the 'a bit more on top, maybe a little bit tilted' he picked"*; the sweep is
> `output/povlab/povlab2.mjs:36`, `TILTS = [1.00, 0.86, 0.72]`). `output/atlas-cost/stamping.mjs`
> (lines 25, 34, 38) reads that same constant back OUT of `js/game.js` by regex and prints
> `acos(0.86) = 30.68°` — our own setting, read back and mistaken for a property of the
> reference. Also: 30.68° is stated **from nadir (straight down)**, not as an elevation — do not
> requote it as "~30.7° elevation" elsewhere, that is a second, separate error stacked on the
> first. Twelve-plus scripts open the reference for hue/luminance/lava-area/lip-profile; **none
> of them ever computed a camera angle from it, until this round.** The real measurements, off
> the reference image, with passing controls: reference frame **KY (near/far row pitch) =
> 1.9727**, reference frame **KX (horizontal convergence) = 1.4405** (KX² = 2.0751, 5.2% off the
> measured KY — consistent with the reference being close to a true pinhole), against **our
> shipped board's KY = 1.0000** (no vertical foreshortening at all). Artefacts:
> `output/pitch/{PREREG,CALIB,MEASURE,SOLVE}.txt`, `MEASURE.json`, `OVERLAY-*.png`.

| modelled depth d | world | far-wall band on screen | as tile-depth |
|---|---|---|---|
| 0.06 tile | 0.48 base px | **3.0 sprite px** | 0.036 |
| 0.10 tile | 0.80 base px | **5.0 sprite px** | 0.059 |
| **0.12 tile** | **0.96 base px** | **6.0 sprite px** | **0.071** |
| 0.20 tile | 1.60 base px | 10.0 sprite px | 0.119 |
| 0.30 tile | 2.40 base px | 15.0 sprite px | 0.178 |
| **1.15 tile** (the omitted standing face) | 9.20 base px | **57.3 sprite px** | 0.682 |

**The 2.3× saving omits a 57.3 px face. The recess is 6.0 px. Omitting the first does not omit the
second.**

**The depth is derived from the reference, not chosen.** `REF-PROFILE.txt`'s FAR profile crosses
stone → lava plateau in ~3 px of a ~50 px cell = 0.0698 of a tile's projected depth = 5.9 px in a
96 × 84 sprite. Inverting the projection: **d = 0.118 tiles = 0.94 base px of world depth.** Ship
**d = 0.12** — within 0.02 tile of the value `js/game.js:212` already records for the lava art
(*"0.10 TILES … a pool is FLUSH with the causeway"*), reached from the opposite direction.

**The ceiling, so nobody drifts upward:** at **d ≥ 0.236 tiles** the far wall alone exceeds the
reference's entire 0.14-tile lip zone — that is where a recess starts reading as a cliff.

**The rest of the 0.14-tile lip is shading, and all of it is inside the crown sprite.** Measured over
8,680 boundary crossings (FAR n=2201, NEAR n=2280, LEFT n=2121, RIGHT n=2078), normalised to each
edge's own stone baseline:

| edge | stone-side dip | approach to the boundary | at t=0 | lava at t=+1 | lava plateau |
|---|---|---|---|---|---|
| **FAR** (pool's far edge, the wall you can see) | **none** — flat 1.00–1.02 to t=−5 | 1.08 → 1.20 → 1.41 → 1.70 | **2.29** | 4.01 | ~6.00 |
| **NEAR** (pool's near edge, no visible wall) | **0.74 at t=−4**, over 9 px | 0.76 → 0.83 → 0.91 | **1.60** | 3.86 | 4.93 |
| LEFT | 0.85 at t=−6 | 0.88 → 0.94 → 1.06 → 1.27 | 1.94 | 3.79 | ~5.27 |
| RIGHT | 0.80 at t=−6 | 0.83 → 0.88 → 1.00 → 1.21 | 1.90 | 3.62 | ~5.16 |

Three things fall out of that table and each is a scene requirement:

1. **No dark vertical face band anywhere.** At every one of the 8,680 crossings the boundary pixel is
   **brighter** than its stone baseline (1.60× to 2.29×), never darker. The recess wall faces the
   lava and is lit from below; it is a *bright* band, not a cliff shadow.
2. **The contact shadow falls INTO the lava, and it is measurable.** The lava in the first 1–2 px
   inside every boundary is only **0.67–0.78 of its own plateau** (FAR 4.01/6.00 = 0.668, NEAR
   3.86/4.93 = 0.783, LEFT 0.719, RIGHT 0.702). A flat texture cannot do that — occluding geometry
   overhanging the pool can, and does. This is the strongest single piece of evidence that the
   reference has genuine modelled depth.
3. **The near-side dip is ambient occlusion on the causeway**, 0.74× over 9 reference px ≈ 0.21
   tile-depth ≈ **17.6 sprite px** — a long soft gradient, and the deepest ink in the whole profile.

**Does 96 × 84 carry all of it?** The lip zone is 0.14 tile = **13.4 px horizontally / 11.8 px
vertically**; the far wall inside it is 6.0 px; the near AO band is 17.6 px. All comfortably
resolvable. Tier A is sufficient for the *profile*, not merely for the crust.

**If it cannot be reproduced, the number that will say so:** the acceptance test is to re-run
`refprofile.mjs`'s own classifier on a baked board and compare the four normalised curves. The
tolerances that matter are the FAR peak (2.29), the NEAR minimum (0.74) and the lava contact shadow
(0.67–0.78 of plateau). A render that comes back with a *flat* stone approach on the NEAR edge, or a
lava plateau that reaches full brightness at t=+1, has failed in exactly the way the procedural mock
did and must not ship on the strength of looking nice in a still.

---

## 3. MEMORY — and the two budgets kept apart

**Mpx is canvas AREA** (the platform ceiling, ~16.7 Mpx, applies to *each surface*).
**MiB is MEMORY** (4 B/px, and it is the *sum over live surfaces* that matters). Same object, two
different budgets.

### 3.1 The atlas is a source texture, decoded once — it is NOT the bake

| surface | Pixel 7 | iPhone 14 Pro | iPhone 15 Pro Max* |
|---|---|---|---|
| **board bake (the accepted budget)** | 4.993 Mpx / **19.05 MiB** | 5.906 Mpx / **22.53 MiB** | 7.132 Mpx / 27.20 MiB |
| parallax plate (÷4) | 0.313 Mpx / 1.19 MiB | 0.370 Mpx / 1.41 MiB | 0.447 Mpx / 1.70 MiB |
| visible canvas | 1.902 Mpx / 7.26 MiB | 2.250 Mpx / 8.58 MiB | 2.717 Mpx / 10.37 MiB |
| **atlas, 64 sprites @ 96×84** | **0.516 Mpx / 1.97 MiB** — device-independent, one atlas serves every device | | |

**The baked board canvas does not change size.** The atlas *feeds* the bake; it does not replace it.
19.05 / 22.53 MiB stand exactly as accepted. Every surface stays far under the 16.7 Mpx area ceiling
(worst single surface 7.13 Mpx on a derived device).

### 3.2 Decoded atlas cost, every tier

| sprite size | 26 sprites (1 per class) | **64 (costed plan)** | 84 (heavier variants) |
|---|---|---|---|
| crown only 96 × 84 | 0.80 MiB / 509 KB b64 | **1.97 MiB / 1252 KB b64** | 2.58 MiB / 1643 KB b64 |
| crown only 80 × 70 | 0.56 MiB / 353 KB | 1.37 MiB / 870 KB | 1.79 MiB / 1141 KB |
| crown only 64 × 56 | 0.36 MiB / 226 KB | 0.88 MiB / 557 KB | 1.15 MiB / 730 KB |
| crown+face 96 × 196 | 1.87 MiB / 1187 KB | **4.59 MiB / 2922 KB** | 6.03 MiB / 3835 KB |
| crown+face 80 × 164 | 1.30 MiB / 828 KB | 3.20 MiB / 2037 KB | 4.20 MiB / 2674 KB |

**The recommended atlas is 1.97 MiB decoded — 10.3 % of the 19.05 MiB we already accepted**, and
+5.2 % on the Pixel 7's total surface footprint. For context, every image the game ships today
decodes to **0.380 MiB** (coinsheet 0.176 + castsheet 0.079 + lavatiles 0.125, read out of their own
PNG headers).

### 3.3 The on-disk / base64 cost — because it must ship as a data URI

A `file://` `<img>` **taints the canvas**, which makes every `getImageData` instrument in the QA
suite throw — the reason `coinsheet.js`, `castsheet.js` and `lavatiles.js` are all data URIs. So the
atlas ships as base64 in a JS file, and the honest extrapolation is from the one we already have:

> `js/lavatiles.js` is **78,548 B** for two 128×128 tiles. Measured from the file: PNG payloads
> **27,273 B** and **30,528 B** (colour type 2 — RGB, no alpha, the re-encode that saved 22,721 B),
> i.e. **1.665 and 1.863 bytes per pixel**. This material barely compresses; base64 adds 4/3.

Using the worse figure (1.863 B/px):

- **64 sprites @ 96×84 → 1,252 KB of base64.**
- `js/` on disk goes **561,129 B → 1.76 MiB**.

Two honest notes. (1) That is an **upper bound**: one packed 768×672 sheet compresses better than 64
separate PNGs (shared header, filter continuity across neighbours). (2) *(superseded by §3.4 — the
seam pick makes the sprites RGBA overlays, not opaque tiles.)*

### 3.4 THE SHIPPED FIGURE — after the mirror saving (§7) and the seam pick (§8)

Two round-2 decisions move this number in opposite directions and very nearly cancel:

- **§7's horizontal mirror** stores 64 sprites but **ships 47** — one half of each of the 8 mirror
  pairs is drawn with `ctx.scale(-1,1)`. 47 × 96 × 84 × 4 = **1.45 MiB decoded** (was 1.97), and
  47 × 8064 px × 1.863 B/px × 4/3 = **919 KB of base64** (was 1,252 KB).
- **§8's split-layer pick** makes the class sprites **RGBA overlays** rather than opaque tiles.
  Decoded memory is unchanged (canvas is RGBA either way — still **1.45 MiB**). On disk, the measured
  RGB-vs-RGBA ratio from `lavatiles.js`'s own re-encode is **1.393×** (the alpha strip saved 22,721 B
  off 80,522), so the upper bound is 919 × 1.393 = **1,281 KB ≈ 1.25 MB**.

**Net: 1.45 MiB decoded (7.6 % of the accepted 19.05 MiB bake, down from 10.3 %) and ~1.25 MB inline
— exactly the ship cost already accepted.** The mirror saving pays for the alpha channel.

That 1,281 KB is a **conservative upper bound and labelled as an estimate**: most of each overlay is
fully transparent (an interior-pool sprite is empty; an edge sprite carries a band roughly 0.14 tile
wide), and PNG compresses long runs of constant alpha very cheaply. The true figure will be lower;
the basis for the bound is the one RGBA→RGB measurement we actually have.

`js/` on disk: **561,129 B → 1.78 MiB** at the bound.

---

## 4. WHAT I'D RENDER IT WITH

### 4.1 What the projection demands of the renderer — and it is unusually kind

Three properties of this camera, all read out of `js/game.js`, make a one-render-per-class atlas
**correct rather than approximate**:

1. **`POV_KY = 1.000`** ⇒ `povY` is linear ⇒ every row is the same height on screen. Only the
   *width* converges (`s(u) ∈ [0.7619, 1]`).
2. **The extrusion is CONSTANT with depth** — explicitly not a pinhole (`js/game.js:116-121`: the
   template's wall face is ×1.010 far-to-near while the ground moves ×1.31). So a face rendered once
   is right at every row.
3. Therefore **one sprite per class serves all 50 rows** with a horizontal-only scale of ≤ 1.0, and
   the atlas render must be **orthographic** with the horizontal convergence left to the engine.

The camera to render with: orthographic, pitched **acos(0.86) = 30.68° from straight down**
(`POV_SQUASH = 0.86`; the cell is 8 × 6.88 base px, ratio 0.86 — the two agree). Render each class
as its **3×3-cell neighbourhood and crop the centre cell** — the trick `stencil.mjs` already settled
on, so bevels land on the true silhouette and interior edges come back flat instead of reading as a
stack of sugar cubes.

> **⚠ CIRCULARITY WARNING — added 2026-08-18 (see the fuller annotation at §2.3, ~line 221, and
> `output/pitch/`).** "The two agree" here is the same identity, not a second source: `BOARD_H =
> ROWS * TILE * POV_SQUASH` (`js/game.js:233`) is exactly why the 6.88-base-px cell and
> `acos(0.86)` cannot disagree — both are `POV_SQUASH = 0.86`, which Tim **picked by eye** off a
> contact sheet (`js/game.js:139-140`), not a measurement of the reference's camera. **This
> paragraph's recommended render pitch (30.68° from nadir) has never been checked against the
> reference's actual geometry.** A dedicated measurement round found the reference frame is
> **KY 1.9727, KX 1.4405** (KX² 2.0751, ~pinhole), while our board measures **KY 1.0000** — before
> committing render-farm cost to this pitch, that gap should be resolved, not assumed closed.

### 4.2 The candidates, judged on Tim's five factors

| route | scriptable from LAYOUT | headless / CI | licence + cost | bakes lava-only GI | reproducible |
|---|---|---|---|---|---|
| **Blender 4.x + `bpy` + Cycles** | yes — geometry generated from `classes.json` | yes, `blender -b -P bake.py` | GPL, free; ~400 MB install (**not currently installed**) | **yes** — emissive lava plane as the only lamp, real GI onto lip and stone | yes: `.py` in repo, pin the Blender version |
| three.js + `three-gpu-pathtracer` in the existing puppeteer/Chrome | yes | yes — the whole QA suite already runs this way | MIT, free, npm devDependency only | yes, but a younger/less predictable path tracer | yes |
| three.js rasteriser (no path tracer) | yes | yes | free | **no** — you would hand-fake AO and bounce | yes |
| POV-Ray | yes (SDL text scenes) | yes | free | yes (radiosity) | yes, but nobody here writes SDL |
| **Higgsfield / any AI image gen** | **no** — cannot be driven from a maze | no | **zero credits available** | it can *depict* it, not bake it | **no — one-way art drop** |

The AI route is not a maybe, and we have the receipt: the 2-credit tile sheet produced a lip and a
rim tile that **could not be used at all** — *"they are pictures of an EDGE, so any crop either keeps
the feature and repeats it as a rigid lattice (seam 1.58× / 2.30×) or tiles cleanly by throwing the
art away"* (commit `068984f`). A generator cannot be told "this tile's north edge is a lip and its
east edge is not" 25 times consistently. That is exactly what a class atlas is, and exactly what
generation is worst at. **Also: zero credits are available, so this route is not free.**

### 4.3 Recommendation

**Blender 4.x, headless, driven by a Python script that reads `output/atlas-cost/classes.json`.**

Why it wins: it is the only free route that bakes **real GI from an emissive source**, which is the
whole look — lava as the only light, bounce onto the stone lip, contact darkening in the concave
corners. The geometry is *generated* from the real class list rather than modelled, so a class can
never drift out of sync with the maze. It is headless and CI-able. And it is reproducible: script +
`.blend` + a pinned Blender version live in the repo, so a future session regenerates the same atlas
instead of inheriting an art drop nobody can rebuild.

**What we lose, stated plainly:**
- A ~400 MB external tool that is **not installed today**, plus a version pin (Cycles output changes
  between releases — record the version in the atlas file header, the way `lavatiles.js` records its
  byte counts).
- A new authoring surface: shading a convincing basalt/molten pair in Cycles is real work, and the
  measured target is narrow — the reference's stone spans only **2.27×** in linear value
  (`COMPARE.txt`), so a photoreal rock render will overshoot exactly the way the photo tiles did
  (19× span, the defect `mock.mjs` documents).
- Render time is not a concern: 64 sprites at 96×84 with a 3×3 neighbourhood is minutes, not hours.

**Second choice if Tim would rather not add Blender:** `three-gpu-pathtracer` (MIT) inside the
puppeteer harness that already exists. Everything stays in node, no new binary, and `_qa-*` could
render the atlas as part of a gate. It gives up shading control and GI quality — and one thing is
**unverified**: whether headless Chrome here gets real GPU WebGL2 or falls back to SwiftShader, which
would turn minutes into hours. That is a 20-minute experiment, not an assumption to build on.

**Cheap fallback, named honestly:** pre-bake the *existing procedural* shader (`output/tilemock/
mock.mjs`) into the same 25-class atlas. No new tool at all, and the mock already measures within a
decile of the reference on both materials (stone meanY ratio 0.947, lava 1.084). It buys the class
structure and the lip without buying real 3D light. If the parallel procedural go/no-go comes back
green, **this is the same plan with a cheaper renderer** — the class list, the resolution and the
memory in this document do not change.

---

## 5. THE RISKS

**5.1 The inset rule as written builds the wrong board.** 4.4–5.1 % lava against the reference's
22.0 %. This is the top risk because it is upstream of every tile: m decides what each of the 25
sprites depicts. Settle m ≈ 0.47 (or Tim's own number) **before** a single tile is rendered. §1.3.

**5.2 Does it still tile without visible repetition? — answered in full in §7.** Quantified rather
than argued: 902 same-class neighbour pairs; the costed plan leaves **104** pixel-identical after the
mirror (§7.1), the heat field already de-correlates *value* per cell so what remains is *shape*
repetition, and selection is keyed on an avalanche hash rather than a linear one (§7.3). **It still
needs an instrument, not an opinion** — `_qa-atlas-repeat.mjs`, specified in §7.3 with two must-fail
controls. Without it, "it doesn't look like wallpaper" is exactly the kind of claim that has been
wrong here before.

**5.3 Does the baked lighting survive the follow camera?** **Yes, by construction.** `texBakeBoard`
pins the camera at the view centre, and `drawBoardTex` does `setTransform(1,0,0,1,0,0)` and blits an
integer source rect 1:1 — the live camera is a *translation of a window into a camera-pinned bake*,
not a re-projection. `_qa-lavatex` already measured the blit landing at (0,0) by least-difference
over ±2 device px, and `_qa-followcam` measures across a full pan. The real exposure is not panning
but **zoom**: the bake is keyed on `k = dscale × CAM_Z`, so any `CAM_Z` above 1.62 upscales the atlas
by z/1.62. The atlas resolution is pinned to CAM_Z 1.62 and that should be written into its header.

**5.4 `POV_KX 1.3125` — the near row magnified relative to the far.** The far row is 0.7619× the
near, so a near-authored tile is **downscaled by up to 23.8 % at the far row and never upscaled** —
the safe direction. But a cell draws as a **trapezoid** and `drawImage` can only lay down a rectangle:
- blit **per row** (one strip, one scale) → up to **3.1 device px** of error at the outermost column
  (100 base px from centre × Δs of 0.003 over half a row × k ≈ 10). Not acceptable.
- blit **per cell**, positioned at `povX(c, row+0.5)` and scaled by that cell's own mid-row width →
  error ≤ **0.25 device px** at the cell's own corners. This is the required form: 1250 `drawImage`
  calls, once, at bake time.
Also: `imageSmoothingEnabled` must stay **true** for these blits — it is set false only inside the
scoped pixel-art path (`js/game.js:1769-1776`), and a nearest-neighbour 0.76× downscale would alias
the crust badly.

**5.5 What the atlas cannot do that procedural can — respond to state.** A tile is a photograph of a
surface; anything that changes has to stay outside it:
- the **layer-clear flash** inverts the board's ink. `drawBoardTex` already bails on `flash` and
  falls back to the flat paint path — so a flash frame renders a *different board*. That seam exists
  today; an atlas widens it, because the fallback board will no longer resemble the atlas board.
- the **lock frame** greys every coin — coin layer, unaffected.
- the **heat field** is the good news: pure `(col,row)`, no clock, no session (RG-C5 safe by
  construction), so it stays a **per-cell tint multiplied over the atlas tile at bake time**. This
  is the split that makes the whole plan work: *atlas = material + edge geometry + micro-shading;
  engine = the macro light field*. Do not bake the heat into the sprites — 160 cells share a sprite
  and the field must differ per cell.

**5.6 Coupling to this exact LAYOUT.** The 25 classes are a property of *this* maze. Regenerate the
board (`makePac` at another seed) and the list must be re-derived — cheap (`classes.mjs` runs in
seconds) but it must be *run*, not assumed, and any new class means a new render.

**5.7 The wall height fork — RESOLVED.** Crown-only is confirmed, so the tall standing face
(`POV_WALL_TILES = 1.15`, 57.3 sprite px) is out and the sprite stays 96 × 84. **The recess is not
out**: modelled depth 0.12 tile, 6.0 sprite px of lit far wall, derived in §2.3. The residual risk is
now a *drafting* risk rather than a design one — that "crown-only" gets read downstream as "flat", and
the atlas ships pretty textures with no depth, failing exactly the way the procedural mock did. §2.3
exists to make that impossible to do by accident, and it names the three numbers that catch it
(FAR peak 2.29, NEAR minimum 0.74, lava contact shadow 0.67–0.78 of plateau).

**5.8 Payload.** `js/` goes 0.54 → 1.76 MiB. That is parse + decode at load on a phone opening a
file:// page. It is very likely fine (the string is data, not code) but it is a **3.1× payload
increase and it should be measured, not assumed** — `_qa-perf` already has the harness.

**5.9 The taint rule must be gated, not remembered.** The atlas must be a data URI. A single
well-meaning refactor to a linked `<img>` would look perfect and **silently disable every
`getImageData` instrument in the QA suite**. Whatever gate covers `lavatiles.js` today must cover the
atlas the same way.

---

## 7. STAMPING — variants, flips, and how selection is keyed

The critique is right and it is the load-bearing risk: 64 sprites over 1250 cells means class 1
stamps the same ragged outline 160 times. Three answers, all measured.

### 7.1 How many variants per class — and yes, 64 − 26 *is* the variants

26 = one sprite per class (25 wall classes + causeway). 64 is that with variants:

```
  10 classes with n >= 30   x4  = 40
   3 classes with 10 <= n < 30 x2  =  6
  12 classes with n < 10     x1  = 12
   1 causeway                x6  =  6
                                  ---
                                   64 stored
```

Carrying the adjacency through: with V variants selected by a position hash, ≈ A/V of a class's
same-class neighbour pairs stay pixel-identical. Per class, measured:

| class | cells | same-class neighbour pairs | self-symmetric? | twins ×1 | ×2 | ×4 | **×4 + mirror** |
|---|---|---|---|---|---|---|---|
| causeway | 526 | **571** | yes | 571 | 286 | 143 | **143** |
| `10100000` vertical bar | 160 | **127** | yes | 127 | 64 | 32 | **16** |
| `11101100` west edge | 91 | 58 | – | 58 | 29 | 15 | **15** |
| `10110011` east edge | 91 | 58 | – | 58 | 29 | 15 | **15** |
| `11111111` interior | 55 | 38 | yes | 38 | 19 | 10 | **5** |
| `01010000` horizontal bar | 46 | 44 | yes | 44 | 22 | 11 | **6** |
| `01110110` north edge | 30 | 4 | yes | 4 | 2 | 1 | **1** |
| `11011001` south edge | 25 | 2 | yes | 2 | 1 | 1 | **0** |
| | | **902 total** | | | | | |

Note what the census does for free: **17 of the 25 classes have fewer than 5 same-class neighbour
pairs**, so they cannot form a visible patch however few variants they get. The problem is
concentrated in two places — the causeway (571 pairs) and the vertical bar (127) — and that is where
the variants go.

| plan | stored | **shipped** | identical neighbour pairs (of 902) |
|---|---|---|---|
| 1 per class | 26 | 18 | 509 |
| ×2 / ×2 / ×1 / causeway ×4 | 42 | 31 | 183 |
| **×4 / ×2 / ×1 / causeway ×6** | **64** | **47** | **104** |
| ×4 / ×4 / ×2 / causeway ×8 | 84 | 62 | 92 |

104 of 902 — an 88 % reduction against one-sprite-per-class, for 1.45 MiB. The next rung buys 12
more pairs for another 0.46 MiB, which is a bad trade; **64 stored / 47 shipped stands.**

One thing makes this weaker than it looks and it must be said: **an identical *outline* is not the
same defect as an identical *tile*.** The engine already applies the heat field per cell — a pure
function of (col,row), no clock, no session (`js/game.js:1939-1945`) — whose own stated job is
*"neighbouring cells get different vein variants, so the SAME tile art reads differently cell to
cell"*. So value repetition is already broken. What variants must break is **shape**: crust-blob
placement and the mid-cell wobble of the pool outline. That is the narrower job, and it is why ×4 is
enough where ×8 would otherwise be needed.

### 7.2 Flips and rotations — the lighting does bite, and it kills two of the three

The lava is the only emitter, so illumination is directional by construction. The measured profiles
settle it:

- **VERTICAL FLIP — BANNED, and the measurement is unambiguous.** The FAR and NEAR edges are not
  reflections of each other. FAR has **no stone-side dip at all** (flat 1.00–1.02) and peaks at
  **2.29** at the boundary; NEAR **dips to 0.74** over 9 px and peaks at only **1.60** — 43 % dimmer.
  The lava plateaus differ too (≈6.00 vs 4.93). That asymmetry *is* the camera tilt: the pit's far
  wall is visible and lit from below, the near side shows no wall and is occluded. A vertical flip
  puts a 0.74× shadow where the reference has none, removes it where it has one, and moves the lit
  far-wall band onto the near edge. **Glow on the wrong side, exactly as suspected.**
- **90° ROTATION — BANNED.** It maps a far/near edge onto a left/right edge, and those measure
  differently again: FAR peaks 2.29 with no dip, LEFT/RIGHT peak 1.90–1.94 with a 0.80–0.85 dip. A
  rotation would put 21–43 % too much boundary brightness on a side edge and delete its dip.
- **HORIZONTAL MIRROR — ALLOWED.** The camera has no yaw (vanishing point measured 1.1 px off the
  centreline of a 2657 px frame = 0.04 %, `js/game.js:84-87`), and in *our* scene the emissive pool
  is the only light with no lateral key, so left-right symmetry is exact by construction. The
  reference's own LEFT and RIGHT differ by 2–6 % (dip 0.85 vs 0.80, boundary 1.94 vs 1.90, plateau
  ~4 %); whether that is a real lateral bias in its lighting or population noise across different
  pools **this instrument cannot say** — but it does not need to, because we control our own scene.
  The constraint that makes the mirror safe is therefore a *scene rule*: **no lateral key light, the
  pool emissive is the only emitter.** Write it into the .blend.

What the horizontal mirror is worth, measured: **8 mirror pairs + 9 self-symmetric classes → 17
renders instead of 25 (32 % fewer)**, and for the 9 self-symmetric classes a mirrored draw is a
**free extra variant** — which lands where it is needed most, because they include the three biggest
classes (`10100000` 160 cells, `11111111` 55, `01010000` 46). Effect on the count: **64 stored, 47
shipped, 1.97 → 1.45 MiB** (§3.4), and twins 178 → **104**.

### 7.3 How selection is keyed

**Key on the hash this codebase already proved, with a different salt.** `heatHash(i,j)`
(`js/game.js:1972-1976`) is a `Math.imul` multiply-xorshift avalanche hash, already relied on to
produce a lattice-free spatial field. Selection is
`variant = floor(hash(col, row, classIndex) * V)`.

- **Why not `(ax + by) % V`:** it is linear, so it is *constant along the lattice direction where
  `a·dx + b·dy ≡ 0 (mod V)`*. With `(7x + 13y) % 4` that is `3dx + dy ≡ 0`, i.e. every direction
  `(1,−3)`, `(1,1)`, `(2,−6)`… carries one repeating variant — diagonal banding, by construction.
  This is the specific failure being asked about and it comes from linearity, not from hashing.
- **Why the salt must differ from the heat field's:** if variant selection consumed the same hash
  value the heat field does, blob-shape and heat would co-vary — hot cells would always draw variant
  3 — and the two decorrelators would collapse into one. Different salt, and `classIndex` mixed in so
  a run of class 1 down a bar does not repeat the same variant sequence as a run elsewhere.
- **And it gets gated, not asserted.** `_qa-atlas-repeat.mjs`: (i) chi-square on variant frequency per
  class, (ii) longest-run test along rows, columns and both diagonals, (iii) count of identical 3×3
  cell neighbourhoods on the baked board — with **`(7x+13y) % V` wired in as the must-fail control**
  and one-sprite-per-class as a second. This project's doctrine is that an ungated check is
  decoration; a hash nobody tried to break is the same thing.

---

## 8. SEAMS — the pick, and why

### 8.1 First, the measurement that rules out the easy answer

Does the stone/lava boundary at m = 0.469 stay inside cells? **No.** Of the 2425 shared cell edges:

- 1529 are pure stone end to end
- 235 are pure lava end to end
- **661 are MIXED — the boundary crosses them, and all 661 are wall-wall edges** (of 896)

That is not a defect, it is the board working: lava must run *along* a bar, so it must cross the
edges between the bar's cells. So "the sprites never touch each other's content" is false, and any
plan resting on it is wrong.

But the same geometry gives the answer. **At a mixed edge, the boundary's position is determined
entirely by cells within 1 of that edge** (m < 0.5, §1.3) — and both neighbours' 3×3 render
neighbourhoods contain those cells. So **two adjacent sprites render the identical boundary curve at
their shared edge, by construction.** Silhouette continuity is free. What does *not* match is the
material noise, which is seeded per render. **The seam problem is a material problem, not a geometry
problem** — and that reframing is what picks the option.

### 8.2 The three options, costed

| option | cost | verdict |
|---|---|---|
| **(c) render 2×2 neighbourhoods and cut** | a correct 2×2 block needs its 4×4 wall context; the board has **330 distinct 4×4 patterns** (and 192 distinct 2×2 class tuples). 330 sprites at 192×168 = **40.61 MiB decoded** | **dead.** 2.1× the entire accepted bake — and it only halves the seam count, because blocks still abut blocks |
| **(b) overlap-and-blend** | sprite 96×84 → 144×126 = **1.72× memory** (1.45 → 2.49 MiB) | **rejected.** It hides seams by cross-fading, which lowers local contrast exactly where the measured lip ramp lives (1.70 → 2.29 across two pixels). Blurring the one feature the atlas exists to buy |
| **(a) shared world-space material** | **zero extra sprites, zero extra decoded memory** | **PICKED** — in the split-layer form below |

Naive (a) — make the noise periodic at one cell so it tiles — is self-defeating: a 1-cell material
period *is* wallpaper. The version that works is to **not cut the material into cells at all.**

### 8.3 THE PICK: split the layers

**The atlas carries only the class-specific, edge-registered art** — the pool silhouette, the lit far
wall, the contact shadow into the lava, the near-side AO, the rim crust — as **RGBA over transparent**.
**The continuous material stays a board-space layer**, as it already is today: `texRowPat` lays the
basalt and molten tiles across the whole board at a `TEX_CELLS` repeat (`js/game.js:1844-1881`),
which is continuous across every cell boundary *because it was never cut into cells*. The engine
composites: material pattern → atlas class overlay → per-cell heat tint.

Why this and not the others:

1. **It attacks the thing the measurement identified.** Geometry already matches (§8.1); material was
   the only discontinuity; this removes the material from the per-cell layer entirely.
2. **It costs nothing.** No extra sprites, no extra decoded memory, ~1.25 MB inline after the mirror
   saving pays for the alpha (§3.4).
3. **It reuses a shipped, measured mechanism** rather than inventing one — the tile-pattern path is
   already wired, already benchmarked (0.262 ms/frame, `068984f`), already gated by `_qa-lavatex`.

**What it does not fix, stated plainly:** the material layer keeps its own repeat. Today that is
`TEX_CELLS = 2` — so the *basalt grain and the free-floating crust islands* still repeat on a 2-cell
period, and if that reads as wallpaper the fix is a bigger material tile (a 512×512 plate at a 6-cell
repeat is 1.0 MiB decoded / ~651 KB b64 — an estimate, extrapolated at the same measured 1.863 B/px),
**not** more atlas classes. That is a separate decision with its own number, and it should not be
smuggled into this one.

### 8.4 Where §7 and §8 pull against each other, and the rule that resolves it

They do pull against each other, exactly as suspected: **a variant changes the sprite; a seam
requires two neighbouring sprites to agree.** At the 661 mixed edges those are the same pixels.

**The rule: variants must be edge-clamped.** The boundary curve is *pinned* where it meets a cell
edge — that position is fixed by the distance field and both neighbours must reproduce it — and *free*
in the cell interior. So a variant is:

- a **mid-cell wobble** of the pool outline, windowed to zero at the cell border;
- a different **crust-blob arrangement** in the interior;
- **never** a different edge crossing position, and **never** per-variant noise in the lip band.

That is a constraint on how the variants are authored, not a reduction in how many there are — 64
stored / 47 shipped stands. And it points the *rest* of the variation at the layers that are not cut:
the board-space material and the per-cell heat tint, neither of which can create a seam however much
they vary.

---

## 9. THE NUMBER, IN ONE LINE

**25 wall classes + 1 causeway → 64 sprites stored / 47 shipped at 96 × 84 (crown-only, but with a
0.12-tile modelled recess = 6.0 sprite px of lit far wall) = 1.45 MiB decoded — 7.6 % of the accepted
19.05 MiB bake, which does not change — and ~1.25 MB of base64 inline (js/ 0.54 → 1.78 MiB), keyed by
an avalanche hash with edge-clamped variants over a continuous board-space material layer, rendered
offline in headless Blender/Cycles from geometry generated out of the real LAYOUT — with the
whole-cell inset rule replaced by a 0.469-cell inset first, because as written it puts 4.4 % lava on
a board whose reference measures 22.0 %.**

---

### Provenance

| number | source |
|---|---|
| 724 blocked / 526 open / 25×50 | `js/maze.js` `LAYOUT`, counted |
| 25 classes / 13 four-masks / 33 wrong | re-derived here; matches `output/marble/stencil.mjs` |
| 22.0 % reference lava | `output/tilemock/REF-PROFILE.txt` line 1 |
| 152 px pool, ~50 px cell | `output/tilemock/REF-LIP.txt`, `REF-SCALE.txt` |
| dscale, devW, bake size, near cell px | `output/perspective/mem.json` (real emulated viewports) |
| 19.05 / 22.53 MiB | 1685×2963 and 1833×3222 × 4 B, from the same file |
| KX / KY / SQUASH / CAM_Z / POV_WALL_TILES | `js/game.js:145-147, 214, 329` |
| 1.665 / 1.863 B per pixel | `js/lavatiles.js` PNG payloads, decoded and measured |
| 0.380 MiB existing decoded art | coinsheet/castsheet/lavatiles PNG headers |
| 561,129 B | `js/` on disk, summed |
| bake-once-blit-window behaviour | `git show 068984f`, `texBakeBoard` / `drawBoardTex` |
| lip profiles, all four edges, 8,680 crossings | `output/tilemock/REF-PROFILE.txt` (FAR 2201, NEAR 2280, LEFT 2121, RIGHT 2078) |
| 30.68° tilt, sin 0.5103, the depth→sprite-px table | `stamping.mjs` §1, from `POV_SQUASH` |
| 8 mirror pairs + 9 self-symmetric, 17 renders | `stamping.mjs` §2a, over the 25 real classes |
| per-class adjacency (571 causeway, 127 bar, 902 total) | `stamping.mjs` §2b |
| 661 mixed edges of 896 wall-wall | `stamping.mjs` §3, 129 samples per edge at m = 0.469 |
| 330 distinct 4×4 patterns → 40.61 MiB | `stamping.mjs` §3, option (c) costing |
| RGBA/RGB disk ratio 1.393× | `js/lavatiles.js` header: the alpha strip saved 22,721 B off 80,522 |
| heat field is `(col,row)`-pure | `js/game.js:1939-1945` |

> **⚠ CIRCULARITY WARNING on the "30.68° tilt" row above — added 2026-08-18.** That number is
> `acos(POV_SQUASH)`, i.e. our own hand-picked constant (`js/game.js:139-140`, Tim's pick off a
> contact sheet) read back out of `js/game.js` by `stamping.mjs`'s regex — it is not an
> independent measurement of the reference image's camera. See the full annotations at §2.3
> (~line 221) and §4.1 (~line 375) for the writeup, and `output/pitch/` for the actual reference
> geometry: **KY 1.9727, KX 1.4405** (KX² 2.0751, 5.2% off — near-pinhole), against our board's
> **KY 1.0000** (no vertical foreshortening).
