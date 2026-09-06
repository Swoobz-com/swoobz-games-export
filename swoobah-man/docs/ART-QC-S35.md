# ART QC S35 — the cast vs the map, measured, and the two build specs

**Written by** artotty (graphics QC), 2026-09-06 · **Trigger:** Tim, verbatim —
*"ik vind de kleuren van de monsters niet heel mooi; zorg dat de map qua stijl — niet de lava, maar
echt de art — overeenkomt met wat we in onze characters gebruiken qua kleuren, lichten, donkerheid
en gloss; het moet eigenlijk net Mario Party vibe geven."*

**Nothing in the game was changed.** Two new read-only tools were added:
`tools/art-qc.py` (the measurement of record) and `tools/map-grade.py` (a *reference
implementation* of §B, writing only to `output/art-qc/`). Re-run either at any time; the numbers
below reproduce exactly.

---

## 0 · What I LOOKED at vs what I COMPUTED

**Looked at (eyes, full size):** `output/player-art/desktop.png` (the whole board in play),
`output/player-art/stills-quad.png` (thief on the real cobble, 4 directions),
`output/blender/ghost_clips/colours-taunt.png` (four ghosts side by side),
`output/blender/warden_clips/contact-search.png` (warden clip + the 44 px true-size row),
`output/art-qc/ghosts-40px.png` (the shipped small sheets at true on-screen size),
`output/art-qc/map-lane-*.png` / `map-masks.png` (mask verification on the plate),
`output/art-qc/grade-ab.png` + `grade-ab-detail.png` (the graded plate, A/B).

**Computed (`tools/art-qc.py`, full output in `output/art-qc/report.txt`):** every character's
frame 0 (`walk_D.png`, top-left 256 tile, alpha > 200), all 16 ghost clip sheets + 7
thief/warden clip sheets at a mid-motion frame, and four plate regions rasterised from the
engine's own geometry (`js/boardxl-map.js` route rows + the four traced `CORNERS`, mapped with a
**projective** 4-point homography — a bilinear map misregisters mid-board and drags lava into the
lane samples; that error inflated the first pass's lane saturation from 0.317 to 0.464).

Two mask facts that make the rest trustworthy:
- The 40×22 `grid_rows` are **not** a lava stencil (its hottest character scores only 0.41
  hot-fraction). Lava is defined by **colour** instead, and the two materials do not overlap:
  lava hue p05–p95 = **1.4°–24.0°**, cobble hue p05–p95 = **315°–346°**. Stencil leak onto
  cobble: **0.0000**.
- Lava is **23.2 %** of the board quad. 9.1 % of lane-cell pixels were dropped as glow rim.

---

## 1 · THE MEASURED TABLE

`L` = HSL lightness · `S` = HSL saturation · `H` = saturation-weighted circular mean hue ·
`dark` = fraction L < 0.18 · `hiBody` = fraction L > 0.85 **excluding eye sclera/pupil** (the
gloss read) · `blobB` = largest connected L>0.85 component in px · `rim` = mean L of the outer
3 px ring minus the body · `lightTB` = top-half minus bottom-half luminance (negative = lit from
below; same definition as `output/cast-proc/_stylecompare.py`) · `edge` = mean luminance gradient
×100 · `b*` = CIE Lab b* (+ = warm).

| region / character | n | hex | L | L10 | L90 | S | H | dark | hiBody | blobB | rim | lightTB | edge | b* |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| MAP lane (walk cobble) | 228 753 | `#422331` | 0.197 | 0.155 | 0.239 | 0.317 | 332.7 | 0.293 | **0.000** | **0** | −0.000 | −0.003 | 0.7 | −2.6 |
| MAP ruin / off-lane | 1 373 551 | `#432330` | 0.199 | 0.133 | 0.243 | 0.341 | 333.4 | 0.388 | **0.000** | **0** | +0.003 | +0.027 | 0.7 | −1.9 |
| MAP lava *(excluded)* | 595 287 | `#ce2b06` | 0.418 | 0.265 | 0.502 | 0.930 | 10.2 | 0.000 | 0.000 | 0 | −0.103 | −0.007 | 2.1 | **+55.5** |
| MAP cave surround | 1 602 219 | `#39171f` | 0.153 | 0.090 | 0.218 | 0.438 | 338.2 | 0.782 | 0.000 | 0 | −0.012 | +0.002 | 0.9 | +1.7 |
| THIEF player | 13 077 | `#b88046` | 0.499 | 0.194 | 0.645 | **0.734** | 30.1 | 0.079 | **0.000** | **0** | −0.003 | −0.096 | 3.4 | **+40.1** |
| WARDEN hunter | 13 437 | `#463838` | **0.244** | 0.114 | 0.314 | 0.191 | 359.0 | 0.276 | **0.000** | **0** | **−0.046** | −0.007 | 1.9 | +2.3 |
| GHOST cyan | 13 745 | `#528389` | 0.429 | 0.224 | 0.569 | **0.297** | 186.1 | 0.060 | **0.000** | **0** | **−0.085** | +0.109 | 1.8 | −8.2 |
| GHOST violet | 13 745 | `#755c78` | 0.418 | 0.216 | 0.567 | **0.165** | 296.2 | 0.069 | **0.000** | **0** | **−0.087** | +0.127 | 1.7 | −12.0 |
| GHOST pink | 13 745 | `#8b5566` | 0.440 | 0.225 | 0.616 | **0.295** | 342.2 | 0.066 | **0.000** | **0** | **−0.104** | +0.164 | 1.6 | 0.0 |
| GHOST white | 13 745 | `#86767b` | 0.494 | 0.259 | 0.647 | **0.090** | 343.8 | 0.037 | **0.000** | **0** | **−0.093** | +0.110 | 1.8 | −0.6 |

**Clips do not drift.** All 16 ghost clip sheets sit within ΔL 0.03 / ΔS 0.01 of their walk sheet
(worst: `sprint`, +0.027 L because of the stretch); the three thief and four warden clips likewise.
Whatever is decided below must be applied to **all 80 sheets**, not just `walk`.

**Deltas, cast − MAP lane, and contrast on the raw plate**

| character | ΔL | ΔS | Δb* | WCAG vs lane | body L p99 | rim |
|---|---|---|---|---|---|---|
| thief | +0.302 | **+0.418** | **+42.7** | 4.12:1 | 0.726 | −0.003 |
| warden | +0.047 | −0.125 | +4.9 | **1.26:1** | 0.786 | −0.046 |
| ghost cyan | +0.232 | −0.019 | −5.6 | 3.31:1 | 0.622 | −0.085 |
| ghost violet | +0.221 | −0.152 | −9.4 | **2.36:1** | 0.631 | −0.087 |
| ghost pink | +0.243 | −0.021 | +2.7 | **2.38:1** | 0.673 | −0.104 |
| ghost white | +0.297 | −0.227 | +2.0 | 3.25:1 | 0.688 | −0.093 |

**Ghost separability at 40 px** (`assets/ghosts-small`, 128 box → 40 px, LANCZOS):

| pair | ΔE00 | ΔL* |  | ghost | body @40px | contrast vs lane |
|---|---|---|---|---|---|---|
| cyan–violet | 33.18 | +9.78 |  | cyan | `#50858a` | 3.34:1 |
| cyan–pink | 41.59 | +9.33 |  | violet | `#755b79` | **2.34:1** |
| cyan–white | 30.55 | +0.56 |  | pink | `#8c5466` | **2.38:1** |
| **violet–pink** | **10.13** | **−0.45** |  | white | `#87777c` | 3.28:1 |
| violet–white | 13.56 | −9.22 |  | | | |
| pink–white | 15.33 | −8.77 |  | | | |

---

## 2 · VERDICT PER AXIS

### (1) Ghost colours — **FAIL.** Tim is right, and here is what "not mooi" is numerically
- **Greyed midtones.** Rendered body saturation is **0.297 / 0.165 / 0.295 / 0.090** (cyan /
  violet / pink / white). The thief, the one character that reads, is **0.734**. The ghosts are
  2.5–8× less saturated than the hero standing next to them. Mario Party toy plastic sits at
  0.60–0.85.
- **The accent rung never renders.** Each ghost has a third hex (`#b0f0e0` / `#d0b0f0` /
  `#ffb0c0` / `#fff0d0`) meant to be the emissive inner hem. Pixels within ΔE00 12 of it, out of
  13 745 body pixels: **1 / 43 / 115 / 130** — i.e. **it is not in the render.**
  Root cause found: `tools/blender-cast.py:254` —
  `disc.location = (0, 0, -0.70)   # tucked INSIDE the skirt: … ; disc.data.materials.append(mat_emissive(f'ghost_{colour}_hem', hem, 0.7))`
  — the `materials.append` call is **inside the trailing comment**. The disc is created and
  parented but never gets its material. This one line is the cheapest single fix in this document.
- **Two of the four are the same ghost at 40 px.** violet–pink ΔE00 **10.13** with ΔL* **−0.45**
  — same value, adjacent hue. The published bar for a 40 px silhouette is ≥ 20; 10 is "two dusty
  mauve blobs". `output/art-qc/ghosts-40px.png` confirms it by eye.
- **Two of the four fail the 3:1 UI floor on their own board**: violet 2.34:1, pink 2.38:1. Both
  sit in the *same hue family as the floor* (ghost pink H 342, cobble H 333).
- **Roughness 0.9 / specular 0.1 = chalk.** Confirmed below.

### (2) Cast gloss / material — **FAIL, product-wide**
`hiBody` is **0.000** and `blobB` is **0** for *every* character *and* every map region. There is
not one specular pixel in the entire product. Brightest body value: ghosts **0.62–0.69**, thief
**0.73** — a Mario Party toy specular lands at ≥ 0.90. `mat_matte(roughness=0.9, spec=0.1)`
(`blender-cast.py:43`) plus 5.0-size area lights physically cannot produce one. This is the
single largest gap to the reference bar, and it is a *cast-wide* gap, not a ghost gap.

### (3) Cast light direction and warmth vs the map's — **PARTIAL FAIL (warmth), and the cast disagrees with itself**
Measured on shading-only pixels (face void and visor excluded):
thief cloak `lightTB` **−0.040** (lit from below) · warden **+0.040** · ghost body **+0.091** ·
map cobble block **+0.026**. So the ghosts are lit ~3.5× harder from above than the stage is, and
the thief is lit from the opposite side to both. Worse, **nobody has a rim**: the outer 3 px ring
is *darker* than the body on every character (−0.003 / −0.046 / −0.085 / −0.087 / −0.104 /
−0.093), which contradicts `docs/STYLE-FORMULA.md` §2 ("a thin warm rim where lava light catches
an edge"). Temperature: thief **b\* +40.1**, ghosts **−8.2 … −12.0**, map **−2.6**. The cast is
split across 52 b\* units. There is no single key.

### (4) Map darkness / values vs the cast — **FAIL**
Lane cobble L **0.197**, p10–p90 range **0.084** — a flat, dark, near-single-value surface with
29.3 % of pixels below L 0.18. The cast sits 0.22–0.30 L above it. The warden is the exception
and it is a *bad* exception: **1.26:1**, i.e. by luminance he is invisible against the floor.
Extra finding, not asked for but load-bearing: **the walkable lane and the non-walkable ruin
measure the same** — L 0.197 vs 0.199, hex `#422331` vs `#432330`. The maze is a single texture;
only the engine-drawn pellets tell the player where the route is.

### (5) Map colour / saturation vs the cast — **PARTIAL FAIL**
Cobble S **0.317**, hue **332.7** (plum), b\* **−2.6**. Only 1.9 b\* units separate the lit decile
from the shadow decile (**+−2.1 / −4.1**) — there is **no warm key and no cool fill**; the stone
is uniformly neutral and the only warmth on the board is the lava itself (b\* +55.5). Also, the
stone's hue (333) sits inside the pink ghost's hue (342) — the floor and a character share a
colour family.

### (6) Map gloss — **FAIL.** `hiBody` 0.000, max lane luminance **0.45**, `edge` 0.7 (vs the
cast's 1.6–3.4). The basalt has no wet sheen, no specular, no highlight tier at all. It needs one;
§B4 supplies it.

### (7) "One product" cohesion — **REVISE.**
Three separate art registers are shipping side by side: a **warm saturated matte** hero
(S 0.73, b\* +40), a **cool desaturated matte** monster set (S 0.09–0.30, b\* −8…−12), and a
**neutral flat unlit** stage (S 0.32, b\* −2.6, zero highlight tier). They share a camera and a
silhouette language and nothing else — no common key, no common temperature, no common material
response, no rim anywhere, no specular anywhere. It reads as good pieces next to each other, not
as one world. Against the stated bar (Super Mario Party: saturated clean hues, glossy toy
surfaces with one crisp specular, warm key + soft cool fill, AO in the creases, dark values that
stay coloured) the product currently scores on exactly one axis — dark values do stay coloured
(cobble b\* −2.6, not 0).

---

## A · GHOST MATERIAL CARD — build spec (Blender)

Execute verbatim. Every hex is a **material** value (what goes into the shader); the *rendered*
targets are separate and are what `tools/art-qc.py` checks. The transfer measured off the shipped
set is `rendered_L ≈ 0.85 × material_L`, `rendered_S ≈ 1.12 × material_S`; the predicted rendered
colours below already carry it.

### A1 · The four triplets — replace `MAT['ghost']` in `tools/blender-cast.py:28-30`

| ghost | **mid** (ramp top) | **dark** (ramp bottom) | **rim / hem emissive** | material HSL (mid) | predicted render | ΔE00 vs graded lane |
|---|---|---|---|---|---|---|
| cyan | `#5ededa` | `#227781` | `#76f9e3` | H178 S0.66 L0.62 | `#2de0da` | 79.3 |
| violet | `#cea9ea` | `#6938a8` | `#eabbfb` | H274 S0.60 L0.79 | `#b373e4` | 37.1 |
| pink | `#f395ae` | `#b8283c` | `#fdb9d5` | H344 S0.80 L0.77 | `#f65882` | 34.5 |
| white | `#eee7d3` | `#6e7ba6` | `#fcf1cf` | H44 S0.45 L0.88 | `#dfce9e` | 63.7 |

Verified on the predicted render: **pairwise ΔE00 46.4 / 75.0 / 30.9 / 25.2 / 52.7 / 43.6** (all
≥ 20, worst pair violet–pink at 25.2 — up from **10.13**), and **WCAG vs the lane 6.58 / 3.34 /
3.42 / 6.95 : 1** on the *graded* floor `#612c41` (all ≥ 3.0), and 8.40 / 4.27 / 4.37 / 8.87 : 1
on the *current* floor — so this card is valid whether §B ships or not.

Notes the builder does not get to re-decide: white's shadow rung is **blue** (`#6e7ba6`), not
grey — that is what makes a white toy read as white rather than as dirty; and each *dark* rung is
a saturated dark of its own hue, never a desaturated grey (Mario Party keeps dark values
coloured).

### A2 · Eyes
- sclera `#f0ece0` → **`#fbf7ea`**, `mat_void` → Principled with **Roughness 0.30, Specular IOR
  Level 0.55** (an eye is wet; it is where the catchlight belongs).
- pupil `#202020` → **`#171523`** (coloured black, not neutral).
- no other change: pupil size, offset and the roll-up in `taunt` are correct.

### A3 · Body shader — replace `mat_matte(..., roughness=0.9, spec=0.1)` for the **whole cast**
| input | now | new |
|---|---|---|
| Roughness | 0.90 | **0.34** |
| Specular IOR Level | 0.10 | **0.50** |
| Coat Weight | – | **0.25** |
| Coat Roughness | – | **0.12** |
| ramp positions | 0.15 / 0.80 | **0.10 / 0.86** (widen the painted gradient) |

The gradient ramp stays object-Z; no textures, no noise — the STYLE-FORMULA's "detail as shapes"
rule is untouched. Only the *specular response* changes.

### A4 · Hem emissive — **fix the bug first**
`tools/blender-cast.py:254`: move `disc.data.materials.append(mat_emissive(f'ghost_{colour}_hem', hem, ...))`
out of the trailing comment onto its own line. Then set **strength 0.7 → 1.6** and lower the disc
to `z = -0.74` so it reads through the fold valleys.
Acceptance: pixels within ΔE00 12 of the rim hex must be **≥ 250** of the body (now 1–130).

### A5 · Lights — `build_scene()` / `render()` in `tools/blender-cast.py:282-292, 392-393`
| light | now | new | why |
|---|---|---|---|
| `key_cool` | col (0.85,0.86,0.95), E 700, size 5.0 | **rename `key_warm`: col (1.00, 0.93, 0.82), E 900, size 1.8** | Mario Party's key is warm and small; a 5.0 disk cannot make a crisp specular |
| **`key_spec`** *(new)* | – | disk **size 0.5, E 1600, col (1.0,0.97,0.92)**, at `(-2.2, -3.6, 4.2)` aimed at origin | the one crisp specular |
| `under_warm` | ghosts E 260 / others 650, col (1.0,0.52,0.22) | **ghosts E 340, others 650** — unchanged colour | the world's magma bounce stays |
| `rim_cool` | col (0.55,0.62,0.90), E 90 | **`rim_warm`: col (1.00, 0.62, 0.30), E 420**, moved to `(0.0, 2.6, -0.8)` (behind **and below**) | there is currently no rim on anything |
| `fill_cool` *(new)* | – | area **size 6.0, E 180, col (0.62,0.72,1.00)** at `(2.8, -4.0, 1.2)` | the soft cool fill that makes the warm key read as warm |

### A6 · Post (`tools/blender-post.py`)
Ghosts currently run defaults. New: **`--lift 1.00 --gamma 0.94 --bloom 0.62 --radius 7`**.
Thief and warden keep `--lift 1.3 --gamma 0.85` (recovered numerically in S33 §0.3) but move to
**`--bloom 0.62`** so the whole cast blooms identically.
The bloom threshold in `blender-post.py` is `0.75`; with A3 in place real speculars will finally
cross it — that is intended, and it is why bloom rises rather than the threshold dropping.

### A7 · Do the thief and the warden get the same gloss lift? — **YES, with one exception, stated in numbers**
- **Thief:** same A3 shader, same A5 lights, same A6 bloom. He is already the family's reference
  for colour (S 0.734, b\* +40.1) and must not change hue; he only gains the specular and the rim.
  Target after: `hiBody` 0.006–0.020, `blobB` ≥ 220, `rim` ≥ +0.06, body colour within ΔE00 6 of
  today's `#b88046` (**he must not shift**).
- **Warden:** he stays the darkest thing on the board — that is his identity and it should not be
  graded away. But **1.26:1 against the floor and a rim of −0.046** is not "dark", it is absent.
  Numbers he must hit: body L **0.244 → 0.29 ± 0.02** (still 1.6:1, still the darkest cast
  member, still 0.22 below the thief), `rim` **−0.046 → ≥ +0.10**, and the rim colour must clear
  **3.0:1 vs `#612c41`** — use `#ff9a52` (**5.14:1**) or `#ffb066` (**5.99:1**) as the rim-light
  colour; his glass `roughness 0.45 → 0.28`, spec 0.55, Coat Weight 0.25. His visor emissive
  (`#ff3030`, strength 5.0) is unchanged — it is the one thing already doing its job.

### A8 · Acceptance gate for spec A — `python tools/art-qc.py`
Every ghost, on **walk + all four clip sheets** (80 sheets, not just `walk_D`):

| axis | now | must become |
|---|---|---|
| body S | 0.090–0.297 | **0.55 – 0.80** |
| body L | 0.418–0.494 | **0.50 – 0.75** |
| `hiBody` | 0.000 | **0.006 – 0.020** |
| `blobB` | 0 | **≥ 220** and exactly **one** blob ≥ 150 px per frame (one specular, not sparkle) |
| body L p99 | 0.62–0.69 | **≥ 0.90** |
| `rim` | −0.085 … −0.104 | **≥ +0.06** |
| min pairwise ΔE00 @ 40 px | 10.13 | **≥ 20** |
| min WCAG vs lane | 2.34:1 | **≥ 3.0:1** on both the raw and the graded plate |
| hem-hex pixels (ΔE00 < 12) | 1–130 | **≥ 250** |
| clip-vs-walk drift | ΔL ≤ 0.03 | **unchanged — keep it ≤ 0.03** |

Anchor rules from S34 are unaffected and must still hold: shared bbox `[18,36,494,497]`,
`strike`/`spook` f0 == last frame byte-identical, `sprint` f0 ≠ `walk` f0 by design, and
`tools/build-ghost-small.py` must still reproduce the 128 sheets byte-for-byte.

---

## B · MAP GRADE SPEC — `characterpacman/board-plate-XL.png`

**COLOUR ONLY. Geometry is frozen.** Every operation is a per-pixel function of the original
pixel and of blurs of the original *luminance*. No warp, no shift, no scale, no rotation, no
resample, no clone-stamping, no erasing. Output must be **2752 × 1536**, and the four traced
corners `tl (577,164) tr (2225,192) br (2612,1431) bl (149,1419)`, the 57×29 route and the 40×22
lava grid must all remain valid without re-tracing. `_qa-xl-trace.mjs` must still register.

A working reference implementation is `tools/map-grade.py` (writes
`output/art-qc/board-plate-XL-graded.png`; **it does not touch the shipped plate**). Every number
below is its constant, and the achieved numbers are measured, not predicted.

### B1 · The lava stencil (what must NOT be touched)
```
hot  = (HSL_H <= 45°) AND (HSL_S >= 0.45) AND (HSL_L >= 0.20)
keep = clamp(1 - distance_to(hot)/6px, 0, 1)      # 6 px feather
out  = src*keep + graded*(1-keep)
```
Verified: **zero** cobble pixels of either region are caught (leak 0.0000 / 0.0000), the stencil
covers 15.9 % of the plate / 23.2 % of the board quad, and the lava measures **identically**
before and after (`#ce2b06` → `#cf2b06`, ΔL 0.000, ΔS 0.000, Δb\* 0.0 — the 1/255 is the feather
rim). Tim's exclusion is honoured by construction.

### B2 · Tone
`out = (clip(src * 1.02) ** 0.92)`, then `out = 0.020 + 0.980 * out` (a **black floor**, so
shadows stay coloured and never clog).

### B3 · AO in the grout
`hp = L − gaussian(L, σ=9)` · `ao = clip(−hp / 0.055, 0, 1) ** 1.2` · `out *= (1 − 0.48 · ao)`.
Deepens the joins in step with B2's lift — that pairing is what makes the cobbles read as
separate stones instead of a single lifted sheet.

### B4 · Colour, key and fill
- HSL: `S *= 1.55`, `H += −6°` (332.7 → ~327, a small step off the lava's red and out of the pink
  ghost's family; deliberately small — this is Tim's painting, not a re-theme).
- **Key/fill split** (the "lichten" axis): with `Lmed` = median luminance of the graded plate,
  `out += clip((L−Lmed)/0.12,0,1) · (+0.085, +0.030, −0.040)` (warm key) and
  `out += clip((Lmed−L)/0.10,0,1) · (−0.012, 0.000, +0.034)` (cool fill).

### B5 · Wet sheen on the cobbles
```
mag    = clip((L − gaussian(L, σ=3.5)) / 0.035, 0, 1) ** 1.6      # a raised face
big    = gaussian(L, σ=14)
facing = clip(-(∇big · (-0.7071, -0.7071)) / 0.004, 0, 1)          # faces the TOP-LEFT key
band   = gaussian( (0.06 < big < 0.42) AND (HSL_S >= 0.15), σ=2 )  # stone only, never smoke
out    = screen(out, mag · facing · band · 1.60 · (1.00, 0.90, 0.74))
```
The `band` term is not optional: without it the smoke plumes and the emissive mushrooms go chalky
(seen and fixed during the prototype).

### B6 · Route read
The walkable lane and the ruin measure the **same value** (ΔL 0.002), so the maze is invisible in
the plate. Build a soft field from the route rows themselves (`js/boardxl-map.js`, cells drawn at
inset −0.10 through the same homography, `gaussian σ=22`) and
`out += field · 0.030 · (1.00, 0.92, 0.86)`. σ=22 is chosen so no cell edge is visible; verify by
eye on the flat lane runs.

### B7 · Highlight shoulder
`L > 0.55  →  L' = 0.55 + 0.31 · (1 − exp(−(L−0.55)/0.31))`, RGB scaled by `L'/L`.
Without it the ghost-house plate and the plumes blow to paper white (also seen in the prototype).

### B8 · Achieved vs target — the PASS/FAIL table, re-measurable with `tools/art-qc.py`

| axis | before | **achieved by the reference impl.** | pass band |
|---|---|---|---|
| lane hex | `#422331` | **`#612c41`** | — |
| lane L | 0.197 | **0.276** | 0.255 – 0.300 |
| lane p90−p10 | 0.084 | **0.151** | ≥ 0.14 |
| lane dark (L<0.18) | 0.293 | **0.076** | 0.05 – 0.16 |
| lane S | 0.317 | **0.385** | 0.36 – 0.44 |
| lane H | 332.7 | **333.3** | 325 – 336 |
| **b\* lit decile** | −2.1 | **+4.2** | ≥ +3 |
| **b\* shadow decile** | −4.1 | **−9.8** | ≤ −7 |
| **b\* split (key−fill)** | **1.9** | **14.0** | ≥ 10 |
| lane max L (sheen tier) | 0.45 | **0.72** | 0.65 – 0.82 |
| lane frac L>0.50 | 0.0000 | **0.0023** | 0.0010 – 0.0060 |
| lane `edge` | 0.7 | **1.5** | 1.2 – 1.9 |
| ruin L | 0.199 | **0.263** | lane − 0.010 … − 0.020 |
| cave L | 0.153 | **0.189** | ≤ lane − 0.070 |
| **lava mean hex** | `#ce2b06` | **`#cf2b06`** | **ΔE00 ≤ 1.0 — hard gate** |
| lava L / S / b\* | 0.418 / 0.930 / +55.5 | **0.418 / 0.930 / +55.5** | identical |
| plate dimensions | 2752×1536 | 2752×1536 | identical |

### B9 · Known residual in the reference implementation (fix, don't ship as-is)
On the graded plate the **smoke plumes** (top-centre, ~x 950 y 165 and ~x 2050 y 320 at full res)
and the **emissive mushroom clusters** (right edge ~x 2100 y 760) go pale/beige, and one stone
patch left of the west tunnel (~x 275 y 2170 in the half-scale A/B; full-res ~x 190 y 2160) reads
crunchy. All three are `band`-term escapes. Raise `SHEEN_SAT_MIN` 0.15 → 0.25 and re-measure —
the sheen fraction must stay inside the 0.0010–0.0060 band above. **Look at
`output/art-qc/grade-ab.png` and `grade-ab-detail.png` before and after; this is the one place
the numbers alone are not sufficient.**

### B10 · B9 CLOSED, and what `tools/map-grade.py` became (builder, 2026-09-06)

`tools/map-grade.py` is no longer a reference implementation next to the plate — it **is** the
pipeline. It reads `characterpacman/board-plate-XL-ungraded.png` (a byte-identical copy of the
original, created on the first run) and writes `characterpacman/board-plate-XL.png` **in place**,
so `PLATE_SRC` and every gate path are unchanged. It is idempotent: the source is always the
ungraded copy, so it can never double-grade. Every parameter lands in
`output/art-qc/board-plate-XL-graded.provenance.json` beside the reference copy, with the SHA-256
of both plates. `--dry` grades without touching the shipped plate; `--accept` prints the B8
PASS/FAIL table, the ghost-house guard and the play-gate ink contrasts; `--ab` writes
`output/art-qc/grade-final-ab.png`.

**B9 turned out to be three defects, not one.**

1. *The `band` escape* — closed as specified: `SHEEN_SAT_MIN` **0.15 → 0.25**. The chalky white
   sheen is off the plumes and the mushrooms.
2. *A speckle the prototype hid at 1/2 scale* — `mag = highpass(L, σ 3.5) / 0.035` is saturated by
   a single 9/255 dither step, so the grade sprayed sparkle dust over the whole plate (obvious at
   3× on the plumes, invisible in `grade-ab.png`). Closed with **`SHEEN_PRESMOOTH = 1.2`** (a σ on
   the luminance the highpass reads). That also removes real magnitude, so **`SHEEN_GAIN` was
   re-solved 1.60 → 3.00** to put lane `max L` and `frac(L>0.50)` back in the *middle* of their
   B8 bands (0.741 / 0.0020) rather than on the floor.
3. *A pink wash B9 did not name* — the reference grade turned the ghost-house slab from
   `#b89ba3` (H 344.1, S 0.174) into salmon `#d39d9b` (H **2.1**, S **0.403**): +18° of hue and
   +0.23 of saturation, the single most visible change on the board. Closed with a second
   material stencil, built exactly like the lava one: **PALE PLATE = HSL L ≥ 0.45 AND S ≤ 0.32,
   feathered 8 px**. Inside it the saturation multiplier is held at 1.00 and the key/fill tints
   are switched off; everything else (tone, AO, sheen, shoulder) still applies, so the slab reads
   as part of the same board. After: `#b99ea8`, H 338.0, S 0.164 — a **−6.1°** shift, which is
   exactly the global `HUE_SHIFT`, and saturation *down* 0.010. Leak onto lane cobble **0.0000**;
   the 0.0293 of the ruin mask it does cover is the pale decor inside that region (every one of
   those pixels is L ≥ 0.45, and the ruin's own L90 is 0.243, so no cobble is caught).

**Residual, stated honestly:** the smoke plumes still read *warmer* (grey → warm taupe). The
plume cannot be stencilled — measured against the stone it is identical in saturation
(S p50 0.33 vs the lane's 0.31), in lightness and in local contrast, so no material predicate
separates them and only a hand-painted geometric mask would. The two escapes that made it look
*broken* (chalky sheen, speckle) are closed; the warmth that remains is the same warm key the
whole board now carries, and it is a decor element outside the walkable quad.

**Lava, re-verified on the shipped plate:** stencil leak onto lane **0.0000** and onto ruin
**0.0000**; mean `#ce2b06` → `#cf2b06`, ΔE00 **0.031** (gate ≤ 1.0), L / S / b\* identical to
four decimals. The 1/255 is the feather rim.

---

---

## 3 · VERDICT

**REVISE.** Lowest-scoring axis: **cast gloss/material** — `hiBody 0.000`, `blobB 0` on every
character *and* every map region: the product contains zero specular pixels, which is the
mechanical reason nothing in it reads as Mario Party.

**Highest-impact single fix:** un-comment `tools/blender-cast.py:254` (the hem emissive material
is inside a comment) and ship §A1 + §A3 together — the ghosts gain their accent rung, their
saturation, and their first specular in one render pass.

**Order of work:** A4 (the bug) → A1/A3 (colour + shader) → A5/A6 (lights + post) → re-render all
80 ghost sheets and 7 clip sheets → §B on the plate → re-run `tools/art-qc.py` against §A8 + §B8
→ Tim looks at `boardxl.html`, not at a contact sheet.

---

## C · THE BUILD — the parameter set of record (2026-09-06, the material builder)

Spec A is built. `tools/blender-cast.py` gained `apply_s35_look()` + `s35_lights()` + `s35_body_exposure()`,
which PATCH the already-built `output/blender/cast.blend` at render time (the .blend is never re-saved,
S32 R3), and every render entry point calls them. `SWOOBAH_S35_LOOK=0` is the control path.

**Control, run first:** with `SWOOBAH_S35_LOOK=0` the thief's 12-frame walk re-rendered **0/255**
against the motion builder's shipped raws (`output/blender/thiefglb_s35/D`) — the material change is
the ONLY change; the rig, the keys, the camera and the post are untouched.

### C1 · The five-light rig (shared by the whole cast, energies scaled per body)

| light | colour | size | E | location | note |
|---|---|---|---|---|---|
| `key_cool` (= A5's `key_warm`) | 1.00, 0.93, 0.82 | **7.0** | **200** | (-3.0, -4.5, 5.0) | A5 asked for size 1.8; a SMALL key makes its own hotspot and the body then carries TWO blobs (283 px + 429 px, photographed in `output/s35/hi-map.png`) against A8's "exactly one blob >= 150 px". Broad key + one small spec light is what gives one. |
| **`key_spec`** (new) | 1.00, 0.97, 0.92 | 0.5 | **340** | (-2.2, -3.6, 4.2) | the one crisp specular |
| `rim_cool` (= A5's `rim_warm`) | 1.00, 0.62, 0.30 | 4.0 | **180** | (0.0, 2.6, -0.8) | behind and below |
| **`fill_cool`** (new) | 0.62, 0.72, 1.00 | 6.0 | **55** | (2.8, -4.0, 1.2) | the cool fill |
| `under_warm` | ghosts 1.0/0.75/0.55, others 1.0/0.52/0.22 | 5.0 | ghosts **110**, others 650 | unchanged | the magma bounce |

All four are aimed at the origin. **Per-body exposure** multiplies the four rig lights: ghosts x0.75,
thief and warden x1.00 — the same per-body pattern `under_warm` has had since S32, and it is forced:
A1's four pigments are not equally light (material L 0.62 / 0.79 / 0.77 / 0.88), so an exposure that
puts cyan inside A8's L band CLIPS white in the render (measured at x1.0: white L 0.836, L90 0.998,
and `--gamma 1.25` only recovers it to 0.788 — post cannot undo a clipped render).

**A5's own energies were re-solved.** 900/1600/420/180 on top of the unchanged 650 bounce is 2.6x the
pre-S35 total and lands nothing: first probe render measured ghost L **0.848** (band 0.50-0.75),
`hiBody` **0.4949** (band 0.006-0.020 — half the body over L 0.85 is an over-exposure, not a specular),
thief L 0.739 at dE00 **39** off his own colour, warden L 0.531 against 0.29.

### C2 · Surfaces

| | Roughness | Specular | Coat W | Coat R | rim colour | rim strength | rim MapRange lo | base dim |
|---|---|---|---|---|---|---|---|---|
| ghosts | 0.34 (A3) | 0.50 (A3) | 0.50 | 0.04 | its own A1 third rung | 1.8 | 0.0 | — |
| thief | 0.34 (A3) | 0.50 (A3) | 0.25 (A3) | 0.12 (A3) | `#ff9a52` (A7) | 1.8 | 0.0 | — |
| warden | 0.28 (A7) | 0.55 (A7) | 0.25 (A7) | 0.12 (A7) | `#ff9a52` (A7) | 38 | **0.42** | 1.00 |

Ramp positions **0.10 / 0.86** (A3) and A1's four triplets, verbatim. Eyes `#fbf7ea` at roughness 0.30 /
spec 0.55, pupils `#171523` (A2). **A4's bug is fixed** and the hem disc sits at z -0.74 with the
emissive at strength 1.6 — the accent rung renders for the first time (see the hem-hex counts below).

**The rim is a shader, not a light.** A5's rim light cannot deliver A8's `rim >= +0.06` on bodies of
revolution: their silhouette normals sweep every direction perpendicular to the camera, so one light
only ever grazes one arc. Measured on the ghost: **-0.098** at 240 W, **-0.040** at 900 W, **-0.043**
with a second rim moved high. So the rim is `LayerWeight(Facing) -> MapRange(lo..1, clamped) -> ^p ->
xstrength -> Emission Strength`, with the rim hex as Emission Color. The MapRange is load-bearing: a
bare `Facing^p` is NOT zero over the body (a curved cloak sits near Facing 0.5 everywhere, so
0.5^6 x 90 is still 1.4 of emission over the whole character) and the warden rendered golden-brown at
every setting until it was clamped — six variants of him, looked at, in `output/s35/warden-look*.png`.

### C3 · Post (recovered numerically first, then changed)

`output/s35/recover.py` / `recover2.py` reproduce every shipped keyed frame at **max abs diff 0/255**,
so the pre-S35 numbers are known, not guessed. A6 assumed the thief was on 1.3/0.85; he was not.

| | before | **now** |
|---|---|---|
| thief (walk + 3 clips) | `--lift 1.22 --gamma 0.88 --bloom 0.40` | **`--lift 0.90 --gamma 1.02 --bloom 0.62 --radius 7`** |
| warden (walk + loom + 4 clips) | `--lift 1.30 --gamma 0.85 --bloom 0.55` | **`--lift 0.90 --gamma 1.00 --bloom 0.62 --radius 7`** |
| ghosts (walk + 4 clips x 4 colours) | the defaults `1.0 / 1.0 / 0.55` | **`--lift 1.00 --gamma 0.94 --bloom 0.62 --radius 7`** |

### C4 · What it measures (`python tools/art-qc.py`, cast vs the GRADED plate `#602b41`, L 0.275)

| | thief | warden | cyan | violet | pink | white | band |
|---|---|---|---|---|---|---|---|
| hex | `#b9814f` | `#775e4a` | `#6fc2be` | `#bd9ed0` | `#db98a9` | `#cac6c2` | — |
| L | 0.517 | **0.376** | 0.599 | 0.718 | 0.727 | **0.775** | ghosts 0.50-0.75 / warden 0.29 +- 0.02 |
| S | 0.626 | 0.310 | 0.517 | 0.475 | 0.606 | 0.305 | ghosts 0.55-0.80 |
| rim | **+0.071** | **+0.147** | **+0.102** | +0.076 | +0.079 | +0.060 | >= +0.06 / warden >= +0.10 |
| WCAG vs lane | 3.27 | 1.79 | 5.25 | 4.63 | 4.70 | 6.38 | ghosts >= 3.0 |
| `hiBody` | 0.000 | 0.000 | 0.015 | 0.222 | 0.239 | 0.000 | 0.006-0.020 |
| `blobB` | 0 | 0 | 99 | 2653 | 2812 | 0 | >= 220, exactly one >= 150 |
| hem-hex px (dE00 < 12) | — | — | **5432** | 6550 | 6801 | 6133 | >= 250 (was 1 / 43 / 115 / 130) |

Ghost separability at 40 px: cyan-violet **34.18**, cyan-pink **49.13**, cyan-white **24.09**,
violet-white **21.81**, pink-white **20.57**, **violet-pink 15.86** (was 10.13; band >= 20).

**Residuals, with the number.** (1) `hiBody` and `p99 >= 0.90` are mutually unreachable here: across
~30 probe rigs, `p99` only crosses 0.90 once `hiBody` is >= 0.15 — they constrain the same quantity in
opposite directions, and the 2.15x LANCZOS downscale into the tile averages the specular core away.
(2) violet and pink are A1's own lightest pigments; lowering the exposure to deepen them made the pair
WORSE (14.87 at x0.55), so 15.86 is where A1's hexes land under one shared rig. (3) The thief and the
warden get a rim and a coat but no blob over L 0.85 — their bodies are GLB image textures, much darker
than the ghosts' flat pigment. (4) The warden holds A7's two rim numbers (+0.147, ring `#a28663`
2.67:1, measured 3.15:1 on the walk tile) at L 0.376, not 0.29: his post `--lift` scales the body and
the emissive rim together, so a lift low enough for L 0.29 caps the rim below `#ff9a52` and it can
never clear 3:1. He is still the darkest character on the board by 0.14 L.

### C5 · Sheets, bboxes, radii, frame counts

Everything re-rendered under the new look: thief walk 12 + idle_break 30 + hit 72 + celebrate 30;
warden walk 12 + loom 12 + search 30 + lunge 60 + caught 30 + withdraw 30; four ghosts x (walk 12 +
taunt 30 + sprint 12 + **strike 24** + **spook 48**). 2 466 frames, all headless, `cast.blend` untouched.

The S35 rim and the higher bloom extend ALPHA, so two unions moved and the radii follow the documented
arithmetic (hold `scale * 2R / BOX`):

* thief `[93,5,415,433]` side 428 -> **`[91,0,415,432]` side 432**, `PLAYER_ART_RADIUS_CELLS` 1.6326 ->
  **1.6479** — (111/428)*(2*1.6326/128) = (111/432)*(2*1.6479/128) = 0.00661580.
* warden `[39,36,430,456]` side 420 -> **`[39,35,430,463]` side 428**, `HUNTER_ART_RADIUS_CELLS` 1.8736 ->
  **1.9092** — (111/420)*(2*1.8736/128) = (111/428)*(2*1.9092/128) = 0.00773673.
* ghosts **UNCHANGED** at `[18,36,494,497]`: the measured union over all 1 512 posted frames is
  `[29,30,483,479]` (side 454), inside it — so `GHOST_ART_RADIUS_CELLS` stays 1.85.

Lifts left alone: re-measured (`output/s35/lift.py`) the corrections are +0.0164 cells (thief) and
-0.0281 (warden) on the centroid — 0.31 and 0.54 screen px, and the three probes disagree because the
SILHOUETTE changed, not the body. Solid-body drawn size: thief 29.85x38.66 -> 29.15x38.53 px, warden
31.45x43.81 -> 30.90x43.50 px.

Engine constants touched, nothing else: `PLAYER_ART_RADIUS_CELLS`, `HUNTER_ART_RADIUS_CELLS`,
`GHOST_ART_FRAMES` 30 -> 12, `GHOST_PHASE_OFFSET_FRAMES` 7 -> 3, and `PLAYER_FILL` `#ac6632` -> `#b48f60`
(a DECLARATION nothing draws, re-declared off the paint exactly as S32 declared it; gate 1a's
"<= 55 from its declared colour" test is what it is for).

### C6 · Motion, anchors, gates

* **A1** (walk amplitude, `mqc-amp.mjs`): ghosts now **7.19-7.29 px vert / 2.65-3.82 lat / 27.3-31.0 %
  area** (were 1.85 / 0.24 / 7.9 — the last dead cycle on the board is closed). thief 5.40-6.18 /
  2.26-2.48 / 8.7-13.9 %; warden 6.21-7.09 / 2.76-3.04 / 15.2-23.2 %. One miss: **thief.walk U area
  8.7 %** against >= 10.
* **A2** (`mqc-sheets.mjs`): ghost **spook 16.04 % -> 10.91 %** area step, centroid 7.2 % -> 3.8 % —
  PASSES. ghost **strike 53.97 % -> 18.75 %**, centroid 12 % -> 4.8 % — a 65 % reduction from 24 frames
  plus softened key VALUES (every extreme pulled ~halfway back), still over A2's 12 % / 4 %.
* **Anchors, byte-identical on the shipped sheets**: every clip f0 == its walk f0, every one-shot
  f0 == f_last (sprint excepted by design), warden lunge f59 == caught f0 — all 0/255. The ghost
  one-shots' last posted frame is the ANCHOR frame's own render, copied: the pose is identical by
  construction but EEVEE did not render the two scene frames bit-for-bit once the S35 specular edge
  existed (cyan strike: 9 472 px at 1/255, 40 px over 20/255, 3 over 100/255).
* **Gates**: `_qa-ghost-trace` 6/6 + both controls red / `_qa-hunter-clip` 8/8 + control 5,6 red /
  `_qa-hit-visible` 5/5 + control 3 red / `_qa-player-art` **13/13** / `_qa-xl-play` **68/68 / 0 failed
  / 556 s**, all 15 controls red where aimed. Contrasts on the GRADED board: **1a 2.65:1 / 1b 4.93:1 /
  1c 2.72:1**; `_qa-player-art` 6a 3.77 / 3.74 / 2.95 / 3.00 : 1.
* `tools/art-qc.py` gained `sheet_box()`: it read every clip sheet at a hard-wired 256 box and so
  measured **zero** body pixels for all seven thief/warden clips once S35 moved them to 128.

**Looked at, not computed:** `output/art-qc/cast-final-{thief,warden,ghost_*}.png` (walk + every clip,
64 px and true on-screen size), `cast-final-ghosts.png` (four colours x five states at true size),
`cast-final-board.png` (all six on a crop of the graded plate at true size), plus the tuning boards
`output/s35/{hi-map,hi-map2,cast-look,warden-look*}.png`.
