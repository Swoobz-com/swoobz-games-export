# `body-inpaint.png` v3 — the cyan body with the sockets and the mouth cavity filled

Built 2026-09-09 for README §6b. **Nothing existing was modified** — `body.png`, every other
layer, `parts.json`, `gate.json`, `_gate.py`, `_build.py`, `cyan.json` and `sheets/` still
carry their 03:01 mtimes. New files only: this note, `body-inpaint.png`, `inpaint-gate.json`,
and the scratch record in `../_inpaint/`.

## Version history — both rejected copies kept

| | what | why it was replaced |
|---|---|---|
| v1 | one band mask across the whole eye row, plain Laplace — `../_inpaint/body-inpaint-v1-laplace.png` | **grey wash**. A mask that wide put the purple outline shoulder, the rim light and the cyan cheeks all on the solver's boundary, and a Laplace solve knows nothing but its boundary, so it averaged them into mud. Filled mean was dE00 14.65 from the untouched crown. Its gate passed only because the socket-delta ring lay *inside* the same washed region — it measured the fill against itself. |
| v2 | tight per-defect masks, ring-fit quadratic field + full harmonic residual — `../_inpaint/body-inpaint-v2.png` | colour and level were right, but each hole still read as a **soft dark dome** at 4x: inside the mask the fill ran up to **7.1 / 8.2 L\* darker** than untouched body on the same rows. |
| **v3** | **shipped** — v2's fill with its dome contrast **damped to 80 %** against a normalised-convolution reference built from untouched body only | — |

## The mask (`../_inpaint/mask-v2.png`) — tight, per defect, unchanged since v2

Three ellipses, each = the socket (or cavity) plus its dark rim, grown 8 px:

| | centre (tile px) | radii |
|---|---|---|
| eye-L | 302.5, 204 | 126 x 124 |
| eye-R | 565, 204 | 118 x 124 |
| mouth | 436.5, 377 | 62 x 66 |

Intersected with the body alpha eroded 30 px, so the purple outline, the bright rim light, the
crown gloss dot and the lower-left highlight streak are never inside the mask. Where a socket
rim runs up against the rim light, the fit carries it — the mask is not widened.
**106,783 px, versus v1's 160,568 px band.**

The extents were measured, not guessed: `../_inpaint/_view-detail.png` (lightness minus a s60
normalised blur) shows each socket's full dark rim, and `../_inpaint/_view-detail-cand.png`
re-runs that view on the result with the mask edge in red — every remaining tonal deviation is
inside the red line, which is the proof the mask covers the whole defect and leaves no outline
remnant outside it.

## The fill (v3)

1. **Reference** — a 2D **normalised convolution** (sigma 45) of the *untouched* body in Lab: a
   Gaussian-weighted mean of real body around every point, with the rim shadow that bleeds past
   the mask dropped (`L* > local median - 6`). Masked pixels carry zero weight, so it averages
   real body only, it is defined everywhere inside the mask, and it has no dome.
2. **Fill** = `ref + 0.80 * (v2 fill - ref)`. The v2 field keeps the shading direction; the 0.80
   shrinks the dome. Lambda is the one dial: 1.0 is v2 (dome), toward 0 it goes pale, because the
   reference is itself slightly *brighter* than the truth. The two estimators bracket the real
   surface and lambda is the point between them.
3. **Seam** — a 3 px nearest-outside residual ramp (smoothstep): the seam closes exactly at the
   boundary and the correction is gone 3 px in, so the socket rim shadow cannot be carried
   inward.

**On the residual hypothesis.** Confining the residual to 3 px was tested on its own first —
`../_inpaint/cand-v3.png` is the field-only fill, and it moved the filled mean by 1.2 L\*, so
the residual was **not** the main carrier of the darkness. The dome was in the *field*, and
damping the field's deviation is what actually moved it.

Everything else tried is kept in `../_inpaint/` as `cand-*.png` and all of it was worse:
per-column vertical interpolation between the body above and below (`cand-v3b`, +8.9 L\* — the
head has a dark mid-band a straight line skips), per-row quadratic in x (`cand-v3c`, collapses
on rows whose only samples are the rim shoulders), row-mean re-levelling (`cand-v4-*`, black
bands where a row has too few samples), the reference alone (`cand-v5-l0.0-*`, pale discs),
biharmonic residual (dark blue blobs), global cubic field, plain harmonic on the tight mask,
and ring widths 30 / 55 / 110.

## Two fal generations, both rejected — no fal spend in v2 or v3

| # | model | cost | result |
|---|---|---|---|
| 1 | `fal-ai/flux-pro/v1/fill`, per-socket mask | ~$0.037 | **rejected** — painted **two glossy bubbles** with fresh speculars. A round mask reads as a round object. |
| 2 | `fal-ai/flux-pro/v1/fill`, merged band mask | ~$0.037 | **rejected** — face gone and smooth, but invented **a new specular streak down the crown** and **a hard dome contour** across the head. |

Raws at `../_inpaint/gen1.png`, `gen2.png`; the model saw `../_inpaint/input.png` (body over
neutral grey). Budget spent; the shipped fill costs nothing.

## Gate v3 (`inpaint-gate.json`) — measured against untouched body only

| check | value |
|---|---|
| alpha byte-identical to `body.png` | **true** (alpha sha256 `250e13eb...9383` on both) |
| RGB changed outside the mask | **0 px** |
| reassembly IoU vs the S40R tile, body swapped, all setup layers | **1.00000** |

Mean L\* of the filled pixels vs the **same-size ellipse** placed on untouched body directly
above and directly below each hole:

| hole | fill L\* | above (n) | delta | below (n) | delta | **delta to nearer** |
|---|---|---|---|---|---|---|
| eye-L | 52.51 | 51.65 (7,311) | +0.85 | 64.29 (25,896) | -11.79 | **0.85** |
| eye-R | 51.67 | 50.44 (6,445) | +1.23 | 63.44 (31,302) | -11.76 | **1.23** |
| mouth | 68.92 | 54.40 (6,005) | +14.52 | 77.31 (11,247) | -8.39 | 8.39 |

Both eyes are inside the +/-1.5 L\* target. The mouth is not, and the metric is why: its two
discs land on the bridge between the eyes (54.4) and on the bright highlight streak (77.3), so
they bracket the mouth rather than reference it. On the metrics that do apply there the mouth is
the best of the three — same-row deviation -3.05 worst, dE00 1.23 to its own ring.

The dome itself, as mean L\* of the fill minus mean L\* of untouched body **on the same rows**:

| hole | v2 worst row | **v3 worst row** | v3 same-row mean |
|---|---|---|---|
| eye-L | -7.10 | **-5.22** | +1.67 |
| eye-R | -8.17 | **-6.04** | +0.92 |
| mouth | -3.78 | **-3.05** | +4.27 |

Against the untouched annulus around each hole: dE00 **2.11 / 2.15 / 1.23** (v2 was
3.88 / 3.88 / 1.55), chroma within **4.9 % / 8.2 % / 0.8 %**.

### The one dial, and the trade inside it

Lambda 0.80 ships because it meets the +/-1.5 L\* target. **Lambda 0.70 removes more of the dome**
(worst row -4.20 / -4.95 instead of -5.22 / -6.04) but reads +1.75 / +2.19 against the crown
disc, i.e. it breaches the target — and that crown disc is a biased reference: 7,311 of ~49,000
px, all of it the darkest cap of body right under the outline. In the contrast-stretched view
lambda 0.70 is visibly the smoother of the two. It is kept at
`../_inpaint/cand-v5-l0.7-s45.png`; to ship it instead:
`python _inpaint/_v5.py 0.7 45 3 parts/body-inpaint.png && python _inpaint/_gate_v3.py`.

## What to look at

* `../_inpaint/compare-v3.png` — original / v2 / **v3 shipped** / the lambda 0.70 alternative,
  each as the back skin (body + bottom-wave + highlight) at 45 board px on a dark lane at 8x,
  **and the same row 2-98 % contrast stretched** so the dome shows if it is still there.
* `../_inpaint/compare.png` — the body alone at 45 px and the back skin, against v1.
* `../_inpaint/seams.png` — every socket seam at full tile resolution (~19x board): original,
  fill, and fill with the mask edge in red.
* `../_inpaint/mask-view.png` — the mask.

## Verdict

**Acceptable.** In the stretched view the two dark domes v2 showed are clearly reduced; what
remains is a soft broad shade over the upper head with no per-eye read. The fill stays cyan and
reads as one material with the hem, the seams are invisible at full tile resolution, and nothing
was invented — no highlight, no contour, no dimple.

Residual, plainly: the dome is **damped, not eliminated** — up to 5.2 / 6.0 L\* darker than
untouched body on the same rows, down from 7.1 / 8.2. It cannot be driven to zero from this
data. The crown above each hole is ~12.6 L\* darker than the cheek below it, so every smooth
estimator lands on one side of the truth: the polynomial family reads dark, the
normalised-convolution family reads pale, and lambda is the point between them. Removing the
last of it needs information that is not in the tile — a generated fill — and the fal budget is
spent.

Nothing is wired to this file. Swapping `body` -> `body-inpaint` in a build is a separate
decision, and it is the one that would make `back` clean and let `side` slide the face again.
