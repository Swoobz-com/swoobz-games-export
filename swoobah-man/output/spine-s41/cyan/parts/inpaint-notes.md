# `body-inpaint.png` v2 — the cyan body with the sockets and the mouth cavity filled

Built 2026-09-09 for README §6b. **Nothing existing was modified** — `body.png`, every other
layer, `parts.json`, `gate.json`, `_gate.py`, `_build.py`, `cyan.json` and `sheets/` still
carry their 03:01 mtimes. New files only: this note, `body-inpaint.png`, `inpaint-gate.json`,
and the scratch record in `../_inpaint/`.

**v1 (a single band mask across the whole eye row, plain Laplace) was REJECTED on the
visual** and is kept at `../_inpaint/body-inpaint-v1-laplace.png`. It is worth stating the
mechanism, because it is the trap in this job: a Laplace solve only knows its own boundary,
and a mask that wide put the purple outline shoulder, the rim light and the cyan cheeks all
on that boundary. Averaging them gave a **grey-blue wash** — the whole upper head went flat
and lost chroma, so on the back skin it read as a grey dome on a cyan hem. Measured after the
fact: v1's filled mean is **ΔE00 14.65** from the untouched crown just above it; v2's is 4.42.
The v1 gate passed only because its socket-delta ring lay *inside* the same washed region —
it measured the fill against itself. The v2 gate compares against **untouched body only**.

## The mask (`../_inpaint/mask-v2.png`) — tight, per defect

Three ellipses, each = the socket (or cavity) plus its dark rim, grown 8 px:

| | centre (tile px) | radii |
|---|---|---|
| eye-L | 302.5, 204 | 126 × 124 |
| eye-R | 565, 204 | 118 × 124 |
| mouth | 436.5, 377 | 62 × 66 |

Intersected with the body alpha eroded 30 px, so the purple outline, the bright rim light,
the crown gloss dot and the lower-left highlight streak are never inside the mask. Where a
socket rim runs up against the rim light, the fit carries it — the mask is not widened.
**106,783 px, versus v1's 160,568 px band.**

The extents were measured, not guessed: a local-contrast view (`../_inpaint/_view-detail.png`,
lightness minus a σ60 normalised blur) shows each socket's full dark rim, and
`../_inpaint/_view-detail-cand.png` re-runs that view on the *result* with the mask edge drawn
in red — every remaining tonal deviation is inside the red line, which is the proof that the
mask covers the whole defect and leaves no outline remnant outside it.

## The fill: smooth colour field + harmonic residual

For each hole, per Lab channel:

1. **Field** — a **quadratic in (x, y)** fitted by least squares on the **untouched annulus**
   of clean body 80 px around that hole (clean = opaque, ≥30 px from the silhouette,
   L\* ≤ 80 to drop speculars, chroma within 3.5 MAD of the body median to drop the purple
   outline). Fitting on a closed ring around the hole is *interpolation*, so the field keeps
   the cyan chroma and the dome's top-to-bottom shading instead of averaging boundary colours.
2. **Residual** — a Laplace solve of (observed − field), which is ≈0 at the boundary, so it
   only closes the seam and cannot re-introduce mud.
3. Pasted back inside the mask only, 2 px Gaussian feather, original alpha written over the
   result.

Rejected alternatives, all kept in `../_inpaint/` as `cand-*.png`: a **global cubic** field
(undershoots inside the holes → dark lens), **biharmonic** residual (matches the boundary
gradient, dives to dark blue blobs), a **per-row profile fit** (explodes on rows whose only
clean samples are the two rim shoulders), **plain harmonic on the tight mask** (pale discs),
and ring widths 30/55/110 (30 and 55 read as two separate discs, 110 regresses toward the
pale harmonic). Ring 80 is the one where the two filled areas merge into a single soft crown
shade with no per-eye read.

## Two fal generations, both rejected (0 left)

| # | model | cost | result |
|---|---|---|---|
| 1 | `fal-ai/flux-pro/v1/fill`, per-socket mask | ~$0.037 | **rejected** — painted **two glossy bubbles** with fresh speculars. A round mask reads as a round object. |
| 2 | `fal-ai/flux-pro/v1/fill`, merged band mask | ~$0.037 | **rejected** — face gone and smooth, but invented **a new specular streak down the crown** and **a hard dome contour** across the head. |

Raws at `../_inpaint/gen1.png`, `gen2.png`; the model saw `../_inpaint/input.png` (body over
neutral grey). Budget spent; the shipped fill costs nothing.

## Gate v2 (`inpaint-gate.json`) — measured against untouched body only

| check | value |
|---|---|
| alpha byte-identical to `body.png` | **true** (alpha sha256 `250e13eb…9383` on both) |
| RGB changed outside the mask | **0 px** (160,184 changed inside) |
| reassembly IoU vs the S40R tile, body swapped, all setup layers | **1.00000** |

Filled mean vs the **untouched annulus of real body around each hole**:

| hole | filled Lab | ΔE00 vs local ring | chroma vs local ring |
|---|---|---|---|
| eye-L | 50.9, −19.9, −16.5 | **3.88** | +4.2 % |
| eye-R | 50.0, −18.7, −15.6 | **3.88** | +8.2 % |
| mouth | 69.3, −29.7, −12.8 | **1.55** | +0.9 % |

Both thresholds met (ΔE00 ≤ 4, chroma within 10 %).

Filled mean vs the two clean reference patches asked for — the crown **above** the sockets
(untouched, Lab 53.4, −20.5, −8.8, chroma 22.8) and the cheeks **below** (untouched, Lab
66.8, −28.9, −14.1, chroma 32.6):

| hole | ΔE00 vs crown | ΔE00 vs cheeks |
|---|---|---|
| eye-L | 5.55 | 15.22 |
| eye-R | 5.88 | 16.26 |
| mouth | 14.51 | **2.19** |
| all filled px | **4.42** | 13.34 |

Read those against the body's own gradient: **crown and cheeks are ΔE00 12.71 apart from each
other** (chroma 22.8 vs 32.6, a 30 % spread). The eye fills sit near the crown end and the
mouth fill lands on the cheeks at 2.19, which is the ordering a real dome has. A single ≤ 4
against *both* references is not achievable by anything except a flat wash — which is exactly
what v1 was.

## What to look at

* `../_inpaint/compare.png` — original / rejected v1 / shipped v2, each as the layer at 2×
  board, the body alone at 45 board px (8× and 1:1), and the **back skin**
  (body + bottom-wave + highlight) at 45 board px on a dark lane.
* `../_inpaint/seams.png` — every socket seam at full tile resolution (~19× board), three
  rows: original, v2, v2 with the mask edge in red.
* `../_inpaint/mask-view.png` — the mask.

## Verdict

**Acceptable, and I would defend it at 45 px on a dark lane.** The sockets and the mouth are
gone, the fill stays cyan and reads as one material with the hem, the seams are invisible at
full tile resolution, and nothing new was invented — no highlight, no contour, no dimple.

Residual, stated plainly: inside each former socket the fill is a **soft broad tone about
ΔE00 3.9 darker than the ring around it**, so at 45 px the upper head carries a gentle shade
that the crown does not. It reads as top-of-dome shading, not as an eye — but it is a
deviation, and it is the honest limit of filling a hole 235 px wide (≈12 board px) with no
information about what was under it. If Tim wants that flattened, the lever is the ring width
(80 px today; wider = flatter and paler, narrower = more per-eye disc), not a new model.

Nothing is wired to this file. Swapping `body` → `body-inpaint` in a build is a separate
decision, and it is the one that would make `back` clean and let `side` slide the face again.
