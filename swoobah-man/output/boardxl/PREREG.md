# PREREG — XL board, STAGE 1 mapping gate

Written BEFORE the agreement number was computed. Everything below — the
metric, the bar, the exclusions, the control — is fixed here so the result
cannot be graded against a bar chosen after seeing it.

## The question

Does `characterpacman/mapspec-xl.json` (29 x 19, 1 = walkway, 0 = lava)
describe the SAME maze that `board-plate-XL.png` paints, under one planar
perspective transform? If yes, the grid can drive movement on the plate and
Stage 2 may start. If no, no amount of tuning fixes it and Stage 1 stops.

## The transform

A homography `H` from grid space `(u, v)` in `[0,29] x [0,19]` to plate
pixels. 8 DOF, parameterised as the four image-space corners of the board
rectangle. Initialised from the four diagonal extremes of Tim's traced board
edge; refined by coordinate descent on objective **O** below.

Tim's trace is used for INITIALISATION ONLY (its outer loop, which fixes the
board's four corners and nothing about any pool). The pool geometry inside the
trace is held out and is what METRIC 2 scores against.

## The plate-colour classifier

At each cell centre, sample the projected disc of radius 0.30 cell. Classify
LAVA if the median sample is hot — `R >= 120` and `R - B >= 55` — else STONE.
Lava in this art is saturated orange/red; the causeway is a desaturated
purple-grey. The rule is calibrated against the plate's own colour histogram
and its bimodality is printed, NOT tuned against grid agreement.

## Excluded cells — declared before measuring

* The **6 ghost-house cells** `(13..15, 8..9)`. mapspec codes them 0 (lava);
  the art paints them as a white slab, on purpose. A known deliberate
  difference, not a mapping error.

**545 cells are scored.**

## Metrics

* **METRIC 1 — grid vs PLATE COLOUR.** Fraction of the 545 scored cells where
  the plate-colour class equals the mapspec class, at the fitted optimum.
  (This is also the fit objective **O**.)
* **METRIC 2 — grid vs TIM'S TRACE, held out.** Majority of the truth mask
  over the same disc. Cells whose disc is >= 40% ink-band (UNKNOWN) are
  skipped and reported as coverage loss, never guessed. Agreement = fraction
  of the remainder matching mapspec.

## The bar

PASS requires ALL of:

1. **METRIC 2 >= 0.95**
2. **METRIC 1 >= 0.95**
3. **lava recall >= 0.90 AND walkway recall >= 0.90**, separately, on both
   metrics. Walkways are 389/551 = 70.6% of the board, so a mapping that
   called every cell "walkway" would post 0.706 globally and look
   respectable. Per-class recall is what stops that.
4. **Structural, transform-free: the number of enclosed pools in Tim's trace
   equals the number of 4-connected lava regions in mapspec, which is 32
   (excluding the ghost house).** This one needs no geometry at all — two
   pictures of the same maze have the same number of pools in them.

Why 0.95: on a 29 x 19 grid over a perspective plate the far rows are barely
a dozen pixels tall, so a correct mapping can still lose a handful of cells to
paint bleed at a pool lip and to the ~12 px ink band. 5% of 545 is 27 cells of
slack. A correct LAYOUT cannot need more than that.

## The must-fail control

Re-run the identical measurement against deliberately wrong grids:

* **C1** mapspec shifted one cell right (`u -> u + 1`)
* **C2** mapspec flipped top-to-bottom

Required: **both controls score METRIC 1 and METRIC 2 below 0.85.** If a
wrong grid clears the bar too, the measurement cannot tell a right map from a
wrong one and the PASS is void regardless of what the real grid scored.
