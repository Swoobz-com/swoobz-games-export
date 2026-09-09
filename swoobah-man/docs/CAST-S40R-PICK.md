# CAST S40R · phase A — the tweaked S38 cast, pick plate

Written 2026-09-09 against `docs/CAST-TWEAK-S40R-BRIEF.md`. Phase A is the pick plate only —
nothing in `assets/`, nothing in `js/`.

## Method

**Source = the shipped S38 sprite, in fal EDIT mode, never text-only.** Frame 0 of each DOWN-facing
walk sheet, alpha-tight, on a flat keyable backdrop at 768 px tall so the edit model has pixels to
work with. `fal-ai/nano-banana/edit` with two refs: the sprite plate and the S39 style anchor
(`output/archive-s39-s40/cast-s39/style-anchor.png`).

Backdrop per figure is a hue absent from its own palette — magenta for thief/cyan/white, green for
warden/violet/pink.

**One source trap worth recording:** `assets/player-raw/` is 1536×1280 and looks like the obvious
high-res thief, but it is the S30d **lava-ball with purple sunglasses**, not the thief at all. Same
for `assets/hunter-proc/`. The real S38 thief and warden only exist at the shipped 128-box size
(`assets/player`, `assets/hunter`); the ghosts have proper 256-boxes in `assets/ghost-<colour>/`.

**Shape gate.** Tim's "geen nieuw karakter" is enforced as arithmetic: both silhouettes normalised
to 64 px tall, aspect preserved, bottom-centred; **IoU ≥ 0.90 or the take is thrown away.**

## The nine generations

Six first takes, three re-rolls, all inside the two-per-figure cap:

| re-roll | why | outcome |
|---|---|---|
| `thief-r2` | the first take kept the two blank glowing cyan blobs — no pupils, no mouth | real face: two white eyes with dark pupils and highlights, plus a smile |
| `white-r2` | the first take came back **gold**, hue 35.1, lava-band 20.9 % | genuinely white: hue 73, S 0.06, C\* 7.4, lava-band 0.0 % |
| `pink-r2` | the first take **lost the wavy hem** and came back narrow (25 px vs the other ghosts' 32), breaking "zelfde vorm voor alle vier" | 31 px wide, scalloped hem back, IoU 0.902 → **0.958** |

## The table

| figure | take | IoU vs S38 | gate | hue | S | L\* | C\* | lava-band | transparency | outline@board | rim |
|---|---|---|---|---|---|---|---|---|---|---|---|
| **thief** | thief-r2 | 0.904 | PASS | 25.1 | 0.61 | 64.0 | 45.4 | **76.5 %** | **0.00 %** | 50 % | 13 % |
| **warden** | warden | 0.971 | PASS | 225.0 | 0.34 | 23.1 | 12.6 | 0.0 % | **0.00 %** | 2 % | **73 %** |
| **cyan** · sloom | cyan | 0.939 | PASS | **186.3** | 0.70 | 58.5 | 29.2 | 0.0 % | **0.00 %** | 69 % | 1 % |
| **violet** · nerveus | violet | 0.951 | PASS | 254.8 | 0.58 | 34.3 | 59.6 | 1.1 % | **0.00 %** | 40 % | 9 % |
| **pink** · brutaal | pink-r2 | 0.958 | PASS | 341.0 | 0.65 | 52.1 | 57.3 | 0.8 % | **0.00 %** | 33 % | 10 % |
| **white** · dom-vrolijk | white-r2 | 0.912 | PASS | 73.0 | 0.06 | 90.7 | 7.4 | 0.0 % | **0.00 %** | 75 % | 0 % |

S38 baseline, same measurements, for the before/after:

| figure | hue | S | L\* | C\* | lava-band | transparency |
|---|---|---|---|---|---|---|
| thief | 24.8 | 0.52 | 71.1 | 39.7 | 56.5 % | 7.1 % |
| warden | 3.2 | 0.45 | 36.0 | 22.6 | 62.6 % | 5.8 % |
| cyan | 164.4 | 0.60 | 46.8 | 27.9 | 5.9 % | 4.5 % |
| violet | 253.6 | 0.61 | 36.4 | 63.4 | 1.8 % | 4.6 % |
| pink | 343.0 | 0.60 | 39.1 | 46.1 | 10.5 % | 4.8 % |
| white | 34.5 | 0.37 | 61.7 | 27.6 | 17.5 % | 4.9 % |

**Rule 4 (zero transparency) is met on all six: 0.00 %, down from 4.5–7.1 %.**
**Rule 3 (two eyes + a mouth + a per-ghost expression) is met on all six** — the S38 ghosts already
had two eyes but no mouth at all; every new take has one.
The four ghost hues are now cyan 186 (was a green-teal 164), violet 255, pink 341, white 73 — all
**outside the 0–40° lava band**, and white's 17.5 % lava-band is gone.

## Two things Tim has to decide, not me

1. **The thief is inside the lava band by Tim's own spec.** Rule 4 says the cast must stay outside
   0–40°, and then says the thief keeps his S38 hue, only lighter, at `#f2b45c` — which *is* hue 35.
   The re-roll landed hue 25.1 with a **76.5 % lava-band, up from S38's 56.5 %**, because it also
   raised his saturation. He now separates from the stone far better (gate-1a 5.39:1) but he is more
   lava-coloured than before, not less. If that reads wrong on the board, the fix is one step: drop
   his saturation and push the hue to ~45–50, which leaves the amber family but exits the band.
2. **White is the brightest figure on the board, not the thief** — L\*90 91.2 vs the thief's 80.7,
   a 10.5 L\* gap. That is what asking for a *white* ghost costs. Pink also out-chromas him by 10.3.

## Squint test — `output/cast-s40r/squint-s40r.png`

Bare-plate composite at desktop geometry, no pellets, no engine pre-light, no lava bounce, no
contact shadow — the S39 round-2 method exactly.

**gate-1a proxy: thief ink rgb(193,143,98) vs lane rgb(58,25,54) = 5.39:1**, floor 3.50 → **PASS**
(whole-body mean 4.90:1). At the new 45 px scale that is a large margin. The others: white 9.89,
cyan 4.01, pink 3.93, violet 2.60, warden 1.67 — the warden being darker than the lane is correct
by decision, and is why gate 1c uses the dark-object disjunction.

## Silhouette test — `output/cast-s40r/silhouette-32px.png`

| row | ghost vs ghost | thief/warden vs ghosts |
|---|---|---|
| S38 | 0.9930 – **1.0000** | 0.694 – 0.865 |
| **NEW** | 0.9530 – 0.9919 | 0.773 – 0.876 |

The four ghosts still read as one shape, which Tim explicitly wants; thief (25×32) and warden
(33×32) stay clearly apart from them. The new ghosts are 31–32 px wide against S38's 31, so the
bell-and-hem is preserved.

## Eye and mouth boxes — `output/cast-s40r/eyes.json`

Tile coords are in each keyed candidate's own frame (origin top-left); board coords are at the new
scale (45 px, warden 58 px).

| figure | tile | k | eyes (tile) | eyes (board) | mouth (tile) |
|---|---|---|---|---|---|
| thief | 636×828 | 0.0544 | 176, 348, 282×104 | 9.6, 18.9, 15.3×5.7 | 122, 452, 386×114 |
| warden | 849×818 | 0.0709 | 280, 284, 288×62 | 19.9, 20.1, 20.4×4.4 | 208, 346, 430×205 |
| cyan | 864×865 | 0.0520 | 214, 180, 428×112 | 11.1, 9.4, 22.3×5.8 | 384, 329, 97×83 |
| violet | 843×847 | 0.0531 | 213, 93, 405×226 | 11.3, 4.9, 21.5×12.0 | 349, 344, 133×129 |
| pink | 832×848 | 0.0531 | 251, 166, 376×139 | 13.3, 8.8, 20.0×7.4 | 339, 353, 168×73 |
| white | 831×819 | 0.0549 | 288, 157, 350×80 | 15.8, 8.6, 19.2×4.4 | 320, 307, 306×179 |

White's "eyes" are the closed happy arcs its expression calls for, found by a dark-pair rule rather
than the bright-sclera rule the other five use — worth knowing before the blink layer is re-pointed
at these boxes.

## Files

| path | what |
|---|---|
| `output/cast-s40r/pick-plate.png` | **the plate Tim judges** — six columns, S38 left / new right, 4× and board scale on a real lane |
| `output/cast-s40r/silhouette-32px.png` | S38 row vs new row |
| `output/cast-s40r/composite-plate.png` · `squint-s40r.png` | the six on the bare plate + L\*/C\* maps, thief circled |
| `output/cast-s40r/eyes.json` · `measure.json` · `silhouette-iou.json` · `squint-report.txt` | the numbers |
| `output/cast-s40r/src/` | the S38 tiles of record and the edit-mode input plates |
| `output/cast-s40r/gen/` · `keyed/` | raw generations and their keyed versions |

---

## FINAL — all six approved, two post-op tints (2026-09-09)

No generations. Both tints are post ops on the approved keyed takes, so the silhouette, the pose and
the expression are bit-for-bit what Tim approved. `IoU vs S38` is therefore unchanged on all six.

### THIEF — hood/cloak to straw-gold

Three passes were needed to select the cloak without touching the face:

1. **lightness floor** (`L* ≥ 48`, warm, saturated) — the face (L\* 39.6) and boots (L\* 19.3) sit
   below the cloak (L\* 57–86), so a floor separates them. Result: main hue 45.4 ✓ but whole-body
   lava-band 33.4 %.
2. **face box** — diagnosis showed the leftover warm pixels were the cloak's own **shading**
   (L\* 17–65, spread across the whole figure), not the face: only 45 % of them were in the face
   region. But a rectangular face box covers **60.6 % of the body** and swallowed most of the cloak
   with it.
3. **face ellipse, feathered** — the delivered version. A hard ellipse left a visible untinted oval
   patch on the cloak, so the tint is blended by a soft protection weight (gaussian σ 26) and there
   is no seam. Hue rotated to 50, saturation ×0.70, applied to every warm pixel weighted by
   `1 − protection`.

| thief | hue | S | L\* | C\* | body L\* | lava-band (whole) | lava-band (**cloak only**) | transparency |
|---|---|---|---|---|---|---|---|---|
| S40R take | 25.1 | 0.612 | 64.0 | 45.4 | 64.5 | 76.5 % | 75.6 % | 0.00 % |
| **FINAL** | **45.0** | **0.455** | 58.6 | 30.1 | 74.9 | 22.5 % | **3.5 %** | 0.00 % |

**Hue 45.0 is inside the 45–50 target and saturation is one clear step down.** The lava-band target
needs stating precisely, because the two numbers say different things:

* **on the cloak — the region the instruction names — it is 3.5 %, comfortably under 10 %.**
* on the **whole body** it is 22.5 %, and every one of those pixels is the **protected face**, which
  measures 79.1 % in-band and was explicitly excluded by "keep face, boots, coin".
* The counterfactual is measured, not guessed: tinting the face as well would take the whole body to
  **3.4 %**. That is available in one op if Tim wants it, and it is his call, not mine — it would
  make the thief's skin straw-coloured.

### What the tint cost — it did not cost, it paid

| | S40R take | **FINAL** | delta |
|---|---|---|---|
| **gate-1a proxy** (ink vs lane rgb 58,25,54) | 5.39:1 | **7.60:1** | **+2.21** |
| whole-body mean | 4.90:1 | 6.44:1 | +1.54 |

Straw-gold is lighter than the orange it replaced, so it separates from the dark lane *better*. The
floor is 3.50:1; the margin is now more than double it.

### WHITE — to cream at L\* 82

One multiplicative Lab scale over the whole figure (×0.9221) plus chroma ×1.25 so it reads cream
rather than grey. Silhouette and the dom-vrolijk expression untouched.

| white | hue | S | L\* | C\* | body L\* | lava-band |
|---|---|---|---|---|---|---|
| S40R take | 73.0 | 0.063 | 90.7 | 7.4 | 88.9 | 0.0 % |
| **FINAL** | 74.1 | 0.081 | 83.8 | 9.1 | **81.8** | 0.0 % |

### The squint question — the thief now wins

| | S40R | **FINAL** |
|---|---|---|
| thief L\*90 | 80.7 | **85.6** |
| white L\*90 | 91.2 | 83.9 |
| **verdict** | WHITE by 10.5 | **THIEF by 1.7** |

Both halves moved: the thief rose 4.9 L\* on the straw-gold and white fell 7.3 L\*. The thief is now
the brightest figure on the board (L\* percentile 100.0 %). Pink still out-chromas him, 60.2 vs 46.1
— unchanged, and not something either tint was asked to fix.

### WARDEN — blink reinstated

Tim reversed the S38 no-blink ruling: the warden gets a slow blink at his own 0.55 Hz. His eyes are
two cold glints in the hood and they measure cleanly, so `eyes.json` now carries a real pair box plus
per-eye boxes, and records the ruling.

### Final table

| figure | IoU vs S38 | gate | hue | S | L\* | C\* | body L\* | lava | transp. | outline@board | rim | tile |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| **thief** | 0.904 | PASS | **45.0** | 0.46 | 58.6 | 30.1 | 74.9 | 23.9 %¹ | 0.00 % | 47 % | 19 % | 636×828 |
| **warden** | 0.971 | PASS | 225.0 | 0.34 | 23.1 | 12.6 | 24.5 | 0.0 % | 0.00 % | 2 % | **73 %** | 849×818 |
| **cyan** · sloom | 0.939 | PASS | 186.3 | 0.70 | 58.5 | 29.2 | 54.2 | 0.0 % | 0.00 % | 69 % | 1 % | 864×865 |
| **violet** · nerveus | 0.951 | PASS | 254.8 | 0.58 | 34.3 | 59.6 | 35.9 | 1.1 % | 0.00 % | 40 % | 9 % | 843×847 |
| **pink** · brutaal | 0.958 | PASS | 341.0 | 0.65 | 52.1 | 57.3 | 51.8 | 0.8 % | 0.00 % | 33 % | 10 % | 832×848 |
| **white** · dom-vrolijk | 0.912 | PASS | 74.1 | 0.08 | **83.8** | 9.1 | **81.8** | 0.0 % | 0.00 % | 75 % | 0 % | 831×819 |

¹ cloak-only 3.5 %; the rest is the deliberately protected face — see above.

### Eye and mouth boxes (`output/cast-s40r/eyes.json`)

Pair box plus per-eye L/R, in tile coords and board px at the new scale.

| figure | eyes (pair, tile) | eye L | eye R | mouth |
|---|---|---|---|---|
| thief | 176, 359, 282×92 | 176, 367, 95×84 | 362, 359, 96×92 | 122, 451, 386×124 |
| **warden** | **280, 284, 288×62** | 280, 284, 79×62 | 489, 285, 79×61 | 208, 346, 430×205 |
| cyan | 214, 180, 428×112 | 214, 180, 178×112 | 465, 180, 177×112 | 384, 329, 97×83 |
| violet | 213, 93, 405×226 | 213, 93, 172×224 | 444, 93, 174×226 | 349, 344, 133×129 |
| pink | 251, 166, 376×139 | 251, 177, 141×128 | 495, 166, 132×121 | 339, 353, 168×73 |
| white | 288, 157, 350×80 | 288, 157, 153×80 | 507, 159, 131×75 | 321, 307, 305×179 |

White's "eyes" are the closed happy arcs its expression calls for, found by a dark-pair rule rather
than the bright-sclera rule the other five use.

### Silhouettes — unchanged, as post ops cannot move them

| row | ghost vs ghost | thief/warden vs ghosts |
|---|---|---|
| S38 | 0.9930 – 1.0000 | 0.694 – 0.865 |
| FINAL | 0.9530 – 0.9919 | 0.773 – 0.876 |

### Files

| path | what |
|---|---|
| **`output/cast-s40r/final/<figure>.png`** | **the six SOURCE tiles for the Spine rigs** — full-alpha at generation resolution (636×828 … 864×865), not board-scale crops; `board_px` per figure is in `measure-final.json` and `eyes.json` |
| `output/cast-s40r/pick-plate-final.png` | S38 left / final right, six columns, 4× + board scale on a real lane |
| `output/cast-s40r/composite-plate-final.png` · `squint-s40r-final.png` | the six on the bare plate, L\*/C\* maps, thief circled |
| `output/cast-s40r/silhouette-32px-final.png` | S38 row vs final row |
| `output/cast-s40r/eyes.json` · `measure-final.json` · `squint-report-final.txt` · `silhouette-iou-final.json` | the numbers |
