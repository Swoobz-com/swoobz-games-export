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
