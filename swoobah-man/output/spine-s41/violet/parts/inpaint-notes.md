# VIOLET - the cut and the body inpaint

Built 2026-09-09 for S41. Everything lives under `output/spine-s41/violet/`; nothing outside that
folder was written or modified. Source: `output/cast-s40r/final/violet.png` +
`output/cast-s40r/eyes.json`. **Zero fal generations.**

`_cut.py` and `_gate.py` are copies of cyan's with a `FIGURE` variable at the top (the paths are
derived from it), plus the violet-specific detection described below.

---

## 1. What violet is, and how it differs from cyan

Look at the tile before anything else - almost none of cyan's constants transfer.

| | cyan | violet |
|---|---|---|
| tile | 864 x 865 | **843 x 847** |
| ink threshold | `L < 40` / `L < 30` | **`L < 18`** - violet's BODY has median L 35.9, so `L < 40` selects the whole figure as one 55,693 px blob |
| brows | none | **YES, two ink arcs** (4,213 / 4,058 px) above the eyes. S41 sec 0 lists brow for pink only; violet has them too. Cut as **brow-L z10 / brow-R z11** |
| eye | crescent sclera + a dark outline ring, pupil beside the white | **full oval, no outline ring** - the white sits straight on the body, and it is broken by the iris into 2-3 components per eye |
| pupil | small disc | a large iris with a **lightness gradient** (ink on top, lilac at the bottom) and a white glint inside it |
| mouth | a small cavity | a big cavity **with a red tongue**, enclosed, so `binary_fill_holes` keeps it |
| crown glint | outside the eye box | **inside** the expanded eye box (upper left of the head), so cyan's "outside eyebox" rule found nothing |
| rim light | neutral | **warm orange** on both flanks - a chroma-magnitude test alone does not reject it |

So the layer list is **12, not 10**: cyan's ten plus `brow-L` and `brow-R`. Nothing is missing.

### The three detection changes that mattered

1. **Sclera area floor 400 -> 1,200.** Violet's crown glint (537 px) and the two iris glints
   (457 / 434 px) are also neutral-white and inside the eye box. At 400 the crown glint joined the
   left eye's white group and dragged the eye hull 26 px up the head - and the highlight layer came
   out empty because it had been eaten.
2. **Convex hull, not a closing.** The white is a crescent broken by a **91 px** iris. No closing
   disc that still fits the eye can bridge a gap that wide, so `closing` left the "eye" as the white
   only, the iris fell outside it, and **both pupils came out empty**. The eyeball is convex, so its
   convex hull is exactly the eyeball.
3. **Brows before eyes, and by OVERLAP not distance.** A brow sits ON the top edge of the eyeball
   and overlaps the eye hull by 37 % (measured: irises 99 % / 95 %, brows 38 % / 36 %, the head's
   dark corner shading 0 %). An exclusion by distance clipped the brows to fragments; an overlap cut
   at 0.60 separates brows from irises, and taking the two largest of what remains rejects the corner
   shading (1,850 / 1,477 px vs the brows' 4,213 / 4,058 px). The eye is then `hull & ~brows`, so
   every pixel belongs to exactly one visible layer, and the pupil is found inside that - before this
   ordering the left "pupil" was the iris merged with the brow (128 x 180 vs the true 92 x 146).

## 2. Cut gate (`gate.json`)

| check | value |
|---|---|
| layers composited in setup order | **10** (eyelids hidden) of 12 |
| IoU vs the tile | **1.00000** (floor 0.98) |
| mean RGB diff over 509,729 opaque px | **0.0000** (max 0, >8 on 0.0000 %) |
| coverage / spill | **100.000 % / 0.000 %** |

Eye box vs `eyes.json`, in board px: eye-L `x+0.32 y+0.11 w-0.74 h-1.33`, eye-R
`x+0.48 y+0.05 w-0.85 h-1.43`. The sign is the opposite of cyan's and the reason is the art: cyan's
cut box was BIGGER than `eyes.json` because it included the eye's outline ring; violet has no such
ring, so the cut is the bright sclera hull and lands slightly INSIDE `eyes.json`'s box. Worst
residual 1.43 board px, on the height.

Contact sheet: `contact-violet.png`.

## 3. The body inpaint (`parts/body-inpaint.png`)

Cyan's v3 method, reproduced by `_inpaint/_fill.py`:

1. **stage 1** - per hole, a quadratic in Lab fitted by least squares on the untouched **annulus**
   (ring 80 px) around it, with ring pixels darker than the ring median by more than 6 dropped
   (the rim shadow bleeds past the mask), plus a full harmonic solve of the residual so the seam is
   exact.
2. **stage 2** - a **reference** = 2D normalised convolution (sigma 45) of untouched body only;
   the shipped fill is `ref + lambda*(stage1 - ref)`, and the boundary residual is confined to a
   **3 px ramp** so a rim shadow cannot be carried inward.
3. Pasted inside the mask only, 2 px feather, original alpha written over the result.

**Violet-specific: a HUE guard in the clean-body test.** Violet carries warm orange rim light whose
chroma MAGNITUDE is close to the body's, so cyan's `|C - median| < 3.5 MAD` test passes it. Adding
`|hue - median hue| < 40 deg` drops **17,614** warm-rim pixels that would otherwise have been fitted
as if they were body. Clean base: 275,617 px.

**Violet-specific: lambda is PER HOLE.** The eyes and the mouth sit on different parts of violet's
gradient and the shipped-cell test solves to different points - one global lambda cannot satisfy
both (at 1.00 the mouth reads +3.06 L\*, at 0.55 the eyes read +4.65 L\*). Shipped:
**lambda_eye 0.95, lambda_mouth 0.62**.

### The mask (`_inpaint/mask.png`), measured not reused

Three ellipses in tile px, read off `_inpaint/_view-detail.png` (lightness minus a sigma-60
normalised blur) and then checked by drawing the mask edge back over that view
(`_inpaint/_view-maskchk.png`, `_view-detail-cand.png`):

| | centre | radii |
|---|---|---|
| eye-L | 288.5, 196 | 103 x 152 |
| eye-R | 527.5, 196 | 103 x 152 |
| mouth | 420, 428 | 84 x 105 |

intersected with the body alpha eroded 30 px. **122,322 px.** Violet's holes are much larger than
cyan's - the eye ellipse is 206 x 304 tile px against cyan's 252 x 248, on a smaller tile.

### Two brow-tip masks were tried and REMOVED

The brows' inner wisps (faint bright speculars at tile y 55-90) survive the cut. Two attempts to
mask them both failed and both are worth recording:

* **a small ellipse over each wisp** cuts through the brow ink, and the 3 px ramp then stamps that
  ink back as a **hard dark crescent** inside the ellipse - visibly worse than the wisp
  (`_inpaint/_browtip.png`, original vs fill at 3x).
* **a data-driven mask** (|local contrast| > 5 above the eyes, dilated 14) swallows the **inter-eye
  bridge shading**, which is real art, not a remnant (`_inpaint/_view-browmask.png`).

So they stay. See the residual note below.

## 4. Inpaint gate (`parts/inpaint-gate.json`)

| check | value |
|---|---|
| alpha byte-identical to `body.png` | **true** (alpha sha256 `46aa8e1f…` on both) |
| RGB changed outside the mask | **0 px** |
| reassembly IoU vs the tile, body swapped, all setup layers | **1.00000** |

**Shipped-cell test** - mean L\* inside each former hole vs its local untouched ring, measured on the
**45 px back-skin render** (body-inpaint + bottom-wave + highlight) on the dark lane:

| hole | before | **after** | cell px in / ring |
|---|---|---|---|
| eye-L | +13.31 | **+0.15** | 129 / 48 |
| eye-R | +11.36 | **-0.82** | 130 / 50 |
| mouth | -20.19 | **-0.27** | 78 / 51 |

All three inside the +/-1 L\* target; worst 0.82.

In tile space, against the untouched annulus around each hole: dE00 **1.77 / 1.11 / 5.60**, chroma
within **9.2 % / 4.6 % / 10.5 %**. The mouth's 5.60 is the one soft number, and it is a metric
artefact worth stating: the mouth's ring runs through violet's two bright vertical gloss streaks,
so excluding speculars from that ring (which the cell test does not do) moves its cell delta from
-0.27 to +5.48. Both numbers are in `inpaint-gate.json` (`cell45_dL` and
`cell45_dL_ring_excl_specular`).

## 5. What to look at

* `_inpaint/compare-v3.png` - original vs shipped, back skin and body alone, at 45 board px on a
  dark lane at 8x, with the 2-98 % contrast-stretched row underneath.
* `_inpaint/seams.png` - every seam at full tile resolution (~19x board): original, v3 fill, and
  v3 fill with the mask edge in red.
* `contact-violet.png` - the cut: tile, reassembly, diff heat, and all 12 layers.

## 6. Verdict and residual

**Clean at 45 px.** The eye sockets and the mouth cavity are gone, the fill holds violet's chroma
and reads as one material with the hem, the seams are invisible at full tile resolution, and nothing
was invented.

Residual, plainly:

* the brows' faint bright **specular wisps** stay in the body (about 40 x 30 tile px each, roughly
  2 x 1.5 board px), because every way of masking them costs more than they do. In the stretched
  45 px view they are a faint lighter mark at the top centre.
* a ~5 px tip of the right brow's ink sits just outside the eye-R ellipse and survives.
* the socket fill is a damped estimate, same as cyan: the crown above each hole and the cheek below
  it differ, so a smooth estimator lands on one side, and lambda is the point between them.

Nothing is wired to any of this. Swapping `body` -> `body-inpaint` in a build is a separate
decision, and it is the one that makes `back` clean and lets `side` slide the face.
