# PACK-LOG — swoob-keno sea / gun / boats round 2 (plateotty, 2026-09-18)

Round 1 (`art/sprites/_composite_desktop.png`) was rejected by Tim: "nog niet echt mooi" — flat,
Blender-primitive turret, no 3D volume. This round replaces it with a painted landscape map.

Every generation is listed with model, prompt deltas, seed, cost and the number that decided it.
Nothing outside `art/gen/` was written; no source file and no game file was touched.

## Spend

| # | class | model | aspect / res | seed | cost | verdict |
|---|---|---|---|---|---|---|
| 1 | sea A | `fal-ai/nano-banana-pro` | 16:9 / 2K | 10411 | $0.15 | REJECT — band L 61.3 |
| 2 | sea B | `fal-ai/nano-banana-pro` | 16:9 / 2K | 775302 | $0.15 | REJECT — band L 56.2 |
| 3 | sea A2 | `fal-ai/nano-banana-pro` | 16:9 / 2K | 10411 | $0.15 | reject — band L 28.7 PASS but rock 4.47 % in band, moon path lifts band p90 to 50.5 |
| 4 | sea B2 | `fal-ai/nano-banana-pro` | 16:9 / 2K | 448190 | $0.15 | reject — cleanest band (rock 0.16 %) but rock is teal-tinted, frameRock 1.85 % = the rejected defect |
| 5 | boats | `fal-ai/nano-banana-pro` | 16:9 / 2K | 60277 | $0.15 | **ACCEPT** first fire |
| 6 | sea B3 | `fal-ai/nano-banana-pro` | 16:9 / 2K | 448190 | $0.15 | reject — material fixed (frameRock 28.6 %) but a panel seam returned, 7.68 L step |
| 7 | phone | `fal-ai/nano-banana-pro` | 9:16 / 2K | 448190 | $0.15 | **ACCEPT** first fire |
| 8 | sea B4 | `fal-ai/nano-banana-pro` | 16:9 / 2K | 448190 | $0.15 | **ACCEPT** — band L 29.0, no seam (0.64 L), frameRock 29.69 % |
| 9 | gun | `fal-ai/nano-banana-pro/edit` | 1:1 / 2K | 448190 | $0.15 | reject for shipping — silhouette IoU 0.7697 vs the plate's own gun |

**Total: 9 generations x $0.15 = $1.35 of the $5 ceiling. $3.65 unspent.**
No model substitution occurred; every call ran on the model the brief named.

## Prompt structure (5 blocks, every generation)

SUBJECT+ACTION / STYLE-LOCK verbatim / CONSISTENCY-LOCK / FRAMING+OUTPUT / NEGATIVE.

**STYLE-LOCK, verbatim in all 9 calls** (`THEME-AND-GRAMMAR.md` section 8):

> stylised low-poly game asset, flat-shaded facets, three-step cel values, one rim light from the
> top right, night palette: coal black sky, dark teal sea #17555f, no gradients, no outlines, no
> drop shadow, no text, no watermark

**One deliberate split, logged:** section 8's string ends `clean alpha on #00B140 green screen,
centred, 2048x2048`. That is a FRAMING clause, not a style clause, and it contradicts a full-bleed
backdrop. It was moved into the FRAMING+OUTPUT block, where it applies verbatim to the green-screen
classes (boats, gun) and is replaced by the full-bleed clause for the sea and phone plates. The
style words themselves are unchanged in all nine prompts.

## Constraint history — one constraint per re-roll

1. **Round 1 -> 2 (gens 3, 4): water value.** Gens 1 and 2 measured band L 61.3 / 56.2 against a
   gate of 30. Root cause is in the bible, not the model: `#17555f` has BT.709 luma **72.6**, so a
   sea painted in the palette's own named colour cannot average under 30. Patch: open water pinned
   to `#071a1e`–`#0a2328` with `#17555f` demoted to crest-only. Result 28.7 / 23.5 — gate met.
2. **Round 2 -> 3 (gen 6): material separation.** B2 passed every stated gate and still carried the
   defect Tim rejected: its rock is teal-tinted, so stone and water are one substance
   (frameRock 1.85 %). Patch: rock pinned to desaturated grey basalt `#3a4046`..`#14171a`, "stone
   against water, never one tinted substance". Result frameRock 28.6 %.
3. **Round 3 -> 4 (gen 8): my own rectangle language.** B3 drew the "central rectangle" I described
   as a literal darker panel, edges at x=687/2063 and y=433/1100 with 4.1–7.7 L steps. Patch: every
   word "rectangle / panel / marked area" removed from the positive prompt and added to the
   negative; the empty middle described as "one single continuous surface". Result: largest vertical
   L step in the open water **0.64** (was 7.68).

## Zero-generation fixes (spent instead of a re-roll)

- **Keyer.** First key used hue 130 deg / V > 0.22 and left the hulls' own dark shadow
  `(19,55,48)` (hue 155, V 0.216) half-keyed — a speckled fringe at the sterns. The key colour is
  now SOLVED from the plate's four corners (measured: RGB 0.0275/0.6745/0.3137, hue **146.5 deg**,
  S 0.959, V 0.675) and the thresholds set relative to it. Residue 0.000 % on all shipped files.
- **Ladder grade.** Un-graded steel/cruiser hulls measured mean L 48.4 / 51.8, BELOW the
  emplacement's 59.4 — an inverted ladder. One bisection-solved exponent per tier
  (wood 1.1512, steel 0.7499, cruiser 0.7869) puts every hull on the bible's own target of 70.
  Headroom re-gated on the graded file: PASS on all three.
- **Phone board placement.** Solved, not assumed. The phone horizon measures at 14.2 % of the
  height and the emplacement rises from the bottom, so the board has a legal window between them:
  12 % -> 2.55 % sky + 1.19 % rock; **14 % -> 0.63 % + 2.22 %**; 16 % -> 0.00 % + 3.54 %.

## Instrument calibration (so no number here is quoted on an uncalibrated ruler)

- The first intrusion instrument (blurred-Laplacian energy > 2.0) flagged **70 % of the board
  rectangle** — it was measuring the water's own facets. Discarded.
- The second (colour distance from the dead-centre patch) self-calibrated to T=6/255 and then
  counted the water's horizon gradient as intrusion. Discarded.
- The shipped instrument is **material**: rock/turret = `S < 0.35 and L > 8`, surf/rim = `L > 60`.
  Its calibration control — the same classifier on the dead-centre 20 % patch, which the prompt
  guarantees is empty water — reads **0.0000 %** on every candidate. That control is printed with
  every run.
- **A warning carried forward:** `frameRock` is not comparable across the material change. B2 -> B3
  moved 1.85 % -> 28.6 % because the stone genuinely became grey, so the classifier started seeing
  it. Geometry must be compared on geometry, never on this classifier's output across a re-paint.
- Edge density is quoted only in ONE pixel frame (the assembled 2048 mock). A 1119 px boat file
  against a 2048 px plate would read as a different render register purely from being bigger.
