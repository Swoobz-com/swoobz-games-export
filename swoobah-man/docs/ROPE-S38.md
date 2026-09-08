# ROPE S38 — the coil is gone; the rope is a span between two pegs

*Built 2026-09-08 by the rope builder, session 38. Closes taste-guardian's one REJECT on the S37
art (`docs/COHESION-S37-final.md`) and cohesion-reviewer's dead-rope value item. No Chrome was run:
every gate number below is a PREDICTION off the shipped sheets, and the harness that made it is
calibrated against the numbers `_qa-xl-play.mjs` actually printed on the S37 set.*

---

## 1 · The verdict this answers

> "A shaded COIL reads as a vessel — teapot / chalice at 4×, bracelet / padlock when dead. A
> re-render is not a fix: both passes shaded a coil, and circles-in-perspective read as vessels.
> Rebuild as a slack catenary ARC between TWO visible basalt anchors, crossing the lane at an
> angle, braid pitch coarse enough to count 4–5 lumps at 30 px. Run a SILHOUETTE-ONLY test at
> 30 px AND 17 px BEFORE any shading."

The control proves the verdict. `output/rope-s38/silhouette-final-s37-30px-4x.png` is the SHIPPED
S37 rope, colour thrown away, opaque ink only, at the size the engine draws it: a ring with a stub
on top. It is a key. Nobody shown that shape says "rope".

## 2 · Why it is not a bare catenary — the arithmetic that shaped the object

`_qa-xl-play.mjs` measures this prop on a RING in cells around the appendix cell centre, and
**1b, 7a and 7b all read the same ring**:

| sample | radii (of `ROPE_RADIUS_CELLS` 0.55) | in cells |
|---|---|---|
| core | 0 .. 0.30 r | 0 .. 0.165 |
| **ink annulus** | 0.62 r .. 0.82 r | **0.341 .. 0.451** |
| 1b footprint | 1.00 r | 0.55 |
| 7a coverage | 1.20 r | 0.66 |

`meanRing` returns the **mean colour of the annulus** — not "is there rope somewhere in it". So
every assertion is diluted by whatever fraction of that ring the object's ink does not cover:

| ring ink coverage | 1b contrast (floor 2.00) | 7a distance (floor 100) |
|---|---|---|
| 20 % — one 0.25-cell cord through the centre | 1.19 : 1 | ≈ 30 |
| 80 % | 2.36 : 1 | ≈ 102 |
| **89.6 % — what S38 ships** | **2.33 : 1** | **108.9** |
| 97.4 % — the S37 coil | 2.94 : 1 | 109.2 |

A single slack cord crossing the square occupies about a fifth of that ring. **A bare catenary
fails 1b and 7a by a factor of five**, and no material fixes it. The object has to keep a compact
~1.35-cell mass on the square; the S37 answer to that was a coil, and the coil is what was
rejected. The S38 answer is the honest one: **a rope paid out onto a stone floor does not coil
itself, it FLAKES** — it lies in slack passes back and forth. Three roughly-parallel braided cords
with two posts at their ends is a rope in anybody's silhouette, and it fills the ring.

## 3 · The geometry (`tools/blender-props.py`, `S38_ROPE`)

The rope is made fast to a basalt peg at one end of the apron, sags across in a slack **span** to a
second peg — the arc, crossing the lane at an angle because **the two pegs sit at different
DEPTHS** — and the tail beyond the far peg drops and lies **flaked in two passes** on the stone
under it, with **daylight between the span and the pile**.

Authored in world units; the engine normalises the object's ink WIDTH to `ROPE_ART_COIL_CELLS`
= 1.35 cells, so only ratios matter. The implied cell is 2 × (ink half-width) / 1.35 = 0.827 world.
The camera is 35° above the horizon, so world-Y (depth) projects to screen-y at sin 35 = 0.574 and
world-Z at cos 35 = 0.819.

| element | world | screen, cells from the anchor |
|---|---|---|
| peg A head | x −0.400, y +0.150, z 0.410 | **+0.436** (base +0.030) |
| peg B head | x +0.400, y +0.030, z 0.410 | **+0.353** (base −0.053) — the angle |
| span belly | x 0, y +0.090, z 0.290 | **+0.275** (band +0.150 .. +0.400) |
| pass 2 | y −0.140, z 0.046 | **−0.126** (band −0.251 .. −0.001) |
| pass 3 | y −0.500, z 0.046 | **−0.376** (band −0.501 .. −0.251) |
| the anchor | (0, 0, 0.075) | 0 — the belly of the middle pass |

* **cord** composite radius 0.1034 world = **0.125 cells** (6.9 px desktop, 4.2 px phone). That
  number is a fixed point, not a taste: asking for a cord 0.125 cells thick when the ink width is
  normalised to 1.35 solves `c = 0.125 · 2(0.455 + c)/1.35 → c = 0.1034`.
* **braid** 3 strands on a parallel-transported frame, **pitch 0.72 world** — a real rope's lay is
  3–4 cord diameters, and a 3-strand braid puts a lump every pitch/3 = 0.29 cells = **8.0 px on
  desktop, 4.6 countable lumps across the object**. S37 ran the pitch at 0.163, a lump every 1.9 px:
  below the sampling limit of the screen it is drawn at, so it rendered as grain and the eye got a
  smooth tube. *This was the second thing wrong with the S37 prop and nobody had measured it.*
* **air**: 0.15 cells (4.2 px) between the flake's top and the span at the belly, 0.31 cells
  (8.6 px) at the pegs.
* the whole object sits inside +0.561 .. −0.501 cells, i.e. **inside the 0.60-cell full-alpha
  line**, so the pegs are drawn OPAQUE. An anchor at a quarter alpha is not a visible anchor, and
  that is what the S37 hook ring was.
* **the drop is a whip**: every point of the cord has its own landing time, early at the pegs and
  late at the free end, so the rope pays out instead of arriving rigid. The pegs never move in
  either clip — they were driven in before the rope was thrown. **The hang sways the SPAN only**,
  zero at both pegs, so hang frame 0 is the drop's last frame exactly (the anchor law).
* `SWOOBAH_ROPE=s37` restores the S32/S37 coil path byte for byte for bisecting.

## 4 · The silhouette test — the verdict, honestly

Run **before** any material was chosen, at the two sizes the engine actually draws
(`tools/rope-silhouette.py`; scale is not a guess — px-per-cell is the ink width / 1.35).

| | 30 px/cell (desktop) | 17 px/cell (phone) |
|---|---|---|
| **S37 control** | 37 × 33 — a ring with a stub: **a key / a padlock**. The verdict was right. | 23 × 20 — same, worse |
| S38 round 1 (3 passes, one height) | 37 × 30 — a solid slab; passes merged, pegs swallowed, no sag | unreadable |
| S38 round 2 (deep pegs, lifted span) | 37 × 31 — still a slab. A peg set back in DEPTH has its base high on a 35° screen, so the posts started above the flake and the span had to sag onto the pile | unreadable |
| **S38 round 3 — shipped** | **37 × 30 — two posts at the ends, a line dipping between them, a slot of daylight under it, a lumpy layered pile below. Reads as rope.** | **23 × 18 — the two end blocks and the daylight slot survive; the pile merges into one lumpy band. Reads as "something rope-like slung between two things", not as a vessel.** |

**Verdict, stated as plainly as I can: YES at 30 px, QUALIFIED YES at 17 px.** At 30 px the
structure — post, dip, air, pile — is all present and no part of it is a circle in perspective. At
17 px the object is 23 × 18 px and the internal braid is gone; what survives is the layered
horizontal banding and the daylight slot. It is not a vessel at either size, which is the failure
that was being fixed; it is not as legible at 17 px as I would like, and the honest reason is that
**the vertical opaque budget is 1.2 cells (33 px desktop, 20 px phone) and a cord is 7 px of it.**
There is no arrangement of an arc, air and a pile that is generous inside 20 px.

Pictures: `output/rope-s38/silhouette-final-s38-{30px,17px}.png` (+ `-4x`), controls
`silhouette-final-s37-*`, the three rounds `silhouette-s38-r{1,2,3}-*`. Shaded, on the lane, dead
and live, at both sizes: `output/rope-s38/onlane-s38-{dead,live}-{27,17}px[-4x].png`.

## 4b · Round 2 — the pegs, and what four renders cost to learn

taste-guardian passed everything except one item: *"the pegs do NOT survive shading — they read as
rope thickenings, not basalt posts the rope is made fast to."* Material only; the silhouette test
was not reset, and the shipped silhouette is byte-for-byte the round-3 one (37 × 30, four lumps).

Four renders, and **the first three guesses were all wrong in the same way**:

| | change | result |
|---|---|---|
| 2a | invert the peg ramp like the cord (dark head, lit base, because the sun is the magma) + brighten the collar | posts read as **hollow pipes** |
| 2b | un-invert it, to put a lit cut-end on top | **pixel-identical.** The finding: the sun is 1250 and the cave ambient is 2.0, so a smooth vertical shaft facing the magma is blown to the sun's own value whatever colour it is painted, and a horizontal top face pointing away from the only light is dark whatever colour it is painted |
| 2c | zoom in (`output/rope-s38/pegzoom-left.png`) and look properly | the read is neither "pipe" nor "thickening" — it is a **CUP**: a bright *flared* lip with a dark bowl inside. The flare is the collar, whose major radius is 1.3× the shaft's, and 2a had made it the brightest thing on the prop. Collar re-materialled to the body's stone |
| 2d | **the albedo was a dead knob** | the peg carried `_gloss(0.80, spec 0.05, coat 0.35)` and the cast's Fresnel rim at 0.42 — and *a rim on a body of revolution lights its whole silhouette at once* (the S35 finding). Spec + rim were doing all the work; three albedo edits produced three identical posts. Rim to 0.10×, coat off, spec 0.02, roughness 0.96, and the albedo becomes live |

**This project has paid for this exact lesson once already** — S37 pass 8 on the warden: *"what you
saw was pure specular and rim, which is why every earlier probe of his BASE COLOUR was a dead
knob."* It is the same defect, one prop later, and the tell is identical: **an edit that changes
nothing is not a weak knob, it is the wrong knob.** (A second reason the ramp was inert:
`mat_matte` drives its gradient off *object*-space Z mapped over −1.2…1.2, and the peg is a
0.41-tall object, so its whole body samples the flat middle of the ramp. On that object `mid` and
`dark` are one colour.)

**What actually separates the posts now** is not value alone but **surface**: a smooth, seamless,
matte, unbraided mass beside a cord that is three glossy strands and an ember seam. That is the one
separation the sun cannot flatten.

**Honest caveat, and it inverts my own §8.2 proposal:** I predicted "darker basalt body". The rig
gives the opposite polarity — the post ends up *lighter* than the cord, because a smooth cylinder
facing the magma is the best-lit surface in the prop while the braid self-shadows. If taste wants
the post darker than the rope, the lever is that body's **exposure** in the rig
(`s37_body_exposure`), not its albedo, and that is a bigger change than a material pass.

## 5 · Material and colour

Dead is the S37 warm desaturated basalt fibre, unchanged (`ROPE_S37_MAT`). Measured, not asserted:

| | sheet ink median | Lab L | drawn annulus mean | Lab L |
|---|---|---|---|---|
| **S38 dead** | rgb(108, 73, 64) | **34.6** (a 13.7, b 11.4, hue 40°) | rgb(116, 84, 72) | **38.6** |
| S37 dead | rgb(130, 85, 65) | 40.6 | rgb(137, 98, 76) | 44.9 |
| the hero | — | — | — | 70.6 |

Target was **L ≤ 55 around `#8c644d`**. Both pass — and note that **the S37 rope was already at
44.9, not the 72.7 the review reported**; that number came off the 29×5 sliver mask the reviewer
himself flagged as inadmissible (S37 CLOSE §5.4). The dead-rope-out-brights-the-hero finding was an
instrument fault, not an art fault. It is fixed anyway: S38 is 32 L below the hero.

**Live** is the same geometry with the seam ignited (`S38_ROPE_LIVE` = the S37 ember × 1.08) plus a
warm lamp inside the pile. `alpha(live) == alpha(dead)` on **60/60 frames**, asserted in
`build-props.py` — the build now fails rather than printing a number nobody reads.

`ROPE_LIVE_IGNITE_ALPHA` **0.30 → 0.36**. The reason is the daylight: the ring ink went 97.4 % →
89.6 %, which costs 7a about 5.5 points. Swept on the real sheets with the gate's own geometry:

| ignite | live sheet | 7a | 7b | deadrope 7a / 7b |
|---|---|---|---|---|
| 0.30 | ×1.00 | 101.8 | 2.71 | 73.6 / 1.83 |
| 0.30 | ×1.08 | 109.1 | 2.94 | 84.7 / 2.01 |
| **0.36** | **×1.08** | **110.6** | **2.93** | **77.2 / 1.89** ← shipped |
| 0.42 | ×1.16 | 117.8 | 3.11 | 79.2 / 1.92 |

The brightest row is not the choice: past ~0.42 the flat wash starts painting the rendered braid
out again, which is exactly what S37b took it *down* from 0.84 for. The shipped row is the one with
real margin on both sides. The brightness is bought in the **sheet**, per the S37 arbitration
("fix the SHEET, never the flat tint"); the constant moves six points only because the `deadrope`
control's grip on 7a IS this wash.

## 6 · What changed in the engine and the tools

**`js/xlplay.js`** (Edit only, never a whole-file write — another agent was editing other regions):
* `ROPE_LIVE_IGNITE_ALPHA` 0.30 → **0.36**, with the sweep above in the comment.
* `ROPE_DEAD_STROKE` `#8d644c` → **`#735348`**, re-measured on the S38 drawn annulus as the law
  requires. It moved 31 units *down* and that is **dilution, not a darker rope**: the annulus mean
  is 89.6 % rope and 10.4 % bare lane now. 1b's `≤ 55 from the declared colour` reads the mean, so
  the constant follows the mean.
* `ROPE_ART_ANCHOR_X_FRAC` 0.4949 → 0.4969, `..._Y_FRAC` 0.7847 → **0.6318**,
  `ROPE_ART_COIL_TILE_FRAC` 0.3570 → **0.7293** — all three written by `tools/build-props.py`, never
  by hand.
* `ROPE_ART_COIL_CELLS` **stays 1.35** and its pellet reasoning is unchanged *because the footprint
  did not grow*: opaque ink now reaches **0.660** cells laterally (S37 coil 0.675) and **0.504**
  below the anchor (contact shadow 0.615) — narrower on both axes than the object gate 4a is
  already green on. The constant NAMES keep the word "coil"; only the object inside them changed,
  and renaming them would touch the gate, the manifest and the engine at once for nothing.
* Comments through `drawRope` and the `ROPE_ART_*` block rewritten for the new object; the contact
  shadow, `ROPE_ART_PLANE_FOLLOW 0`, `ROPE_ART_OUT_CELLS 0` and the S28 "gravity does not rotate"
  law are all untouched.
* `js/xlround.js` and `js/xlmath.js` were not opened.

**`tools/blender-props.py`** — `S38_ROPE`, `S38_ROPE_LIVE`, `_catmull`, `_rope38_laid`,
`_rope38_centreline`, `_rope38_peg`, `build_rope38_frame`; `build_rope_frame` is now a dispatcher
with `SWOOBAH_ROPE=s37` restoring the coil; the `-- anchor` branch exports `ink_width_frac` and the
peg band as well as the anchor.

**`tools/build-props.py`** — three real changes, each of which closes a way the previous build
could be wrong:
1. **px-per-cell is measured over the WHOLE landed frame**, not sniffed from the widest run of ink
   in the bottom 45 % of the bbox. The old heuristic was honest for a coil sitting alone on the
   floor and a guess for anything whose cords also live down there; with it, the object's opaque
   ink came out at 0.692 cells laterally instead of 0.660.
2. **The alpha ramp is two-dimensional** (`rope_alpha_ramp`). The pellet budget is radial and always
   was; S37's ramp faded only with HEIGHT, which was sufficient while the object had one vertical
   shaft. An object with cords running sideways can walk over the pellet 0.778 cells to its left
   while every row of a vertical ramp reads 1.00. Same breakpoints, shifted 0.10 cells out
   (1.00 / 0.25 / 0.11 at 0.70 / 0.85 / 1.10), multiplied with the vertical profile.
3. **The S28 law is checked on all 120 shipped frames**, and as the four pellet DISCS rather than
   one circle. S37 measured hang tile 0 and reported "0 opaque above 0.778" for 119 frames it never
   looked at — and the drop's airborne frames are exactly the ones whose ink is highest, so the one
   frame it did measure was the one frame that could not fail. `alpha(live) == alpha(dead)` is now
   an `assert`, not a printout.

**New:** `_predict-rope-gates.py` (the sheet-ink harness, §7), `tools/rope-silhouette.py`.

## 6b · The gates 1b / 7a / 7b restated, and 7c added (`_qa-xl-play.mjs`)

The §2 arithmetic is not only a fact about the art — it is a **defect in the gate**, and the
orchestrator and the judge both called it. `meanRing(0.341..0.451 cells)` returns the mean colour of
a fixed annulus, so 1b/7a/7b were measuring *how much of one ring the object fills*. The S32/S37
coil filled 97.4 %, so nobody noticed. Any rope under ~80 % ring ink fails **regardless of what it
looks like** — the gate forbids the art director's own brief.

It nearly bit this build for real: with round 2's darker pegs the **old** annulus 1b came in at
**1.97** against a floor of 2.00, and the **old** annulus `deadrope` 7b at **2.31** where it must
stay under 2.20. Both are artefacts of daylight inside the sample, not of the art.

**The restatement.** All three now read the rope's **own ink**, masked from the *served sheet's
alpha* at the frame the engine is showing, mapped into canvas pixels by inverting `drawRope`'s
transform (the constants are exported for it; `ropeInk()` throws if `ROPE_ART_OUT_CELLS` or
`ROPE_ART_PLANE_FOLLOW` ever move, because a silently wrong mask is worse than the ring it
replaces). **No colour enters the mask**, so the colour claims stay falsifiable. 7a/7b use the
*intersection* of the dead-frame and live-frame masks, so "at the same pixels" is now literally
true rather than true-by-accident.

| id | claim | floor | parent | S37 coil | control |
|---|---|---|---|---|---|
| **1b** | the dead rope's ink is visible against the bare lane | WCAG >= 2.00 *(unchanged)* | **2.34** | 2.76 | `flatrope` 1.03 |
| **7a** | dead ink to live ink at the same pixels | dist >= 100 *(unchanged)* | **117.1** | 110.0 | `deadrope` 69.9 |
| **7b** | the live rope is a real luminance lift | ratio **>= 2.60** *(was 2.20)* | **3.25** | 2.76 | `deadrope` 2.30 |
| **7c** | *there is enough rope* — ink >= N % of the 1.0 r footprint | **>= 45 %** *(new)* | **74.8 %** | 77.8 % | `thincord` 11.6 % |

**Why 7b's floor moved, and why that is not floor-shopping.** Off the annulus both states were mixed
with bare lane, which pulls the *ratio* toward 1; on the ink there is no lane in either number and
the same physical ignition reads larger. **At 2.20 the `deadrope` control measures 2.30 and would
have gone GREEN** — the control loses its grip the instant the gate is restated, which is precisely
the failure this project has banked twice. 2.60 clears the parent by 0.65 **and the S37 coil by
0.16**, and fails the control by 0.30. The S37 margin is the one that matters: a floor only the new
art can clear is tuned to the art, not to the claim.

**Why N = 0.45 for 7c.** 0.6 × the 74.8 % this object measures, per the brief. The parent is 30
points clear, `thincord` is 33 points under, and the S37 coil passes too (77.8 %) — so it is not a
number built around one object. 7c exists because an ink mask *cannot* be diluted, which is the
point, but also means 1b/7a/7b would stay green on a rope drawn as a single hair in perfect colour.

**Two new controls** (16 to 18; `PLANNED_CORE` 53 to 54, so the gate is **54 + 18 = 72**):

* **`thincord`** — `ROPE_ART_COIL_CELLS 1.35 -> 0.45`. Scales the *drawn* object, so the mask shrinks
  with it and 1b/7a/7b stay green on the ink that is left (2.23 / 116.7 / 3.24). Colour is fine;
  there is just no rope. It also trips 1b's separate 60 % footprint-*change* term — expected, and it
  does not make 7c redundant: that term is defeated by a lane-coloured rope and 7c is not, and 7c is
  defeated by a thin rope and the colour terms are not.
* **`flatrope`** — the dead sheet's `litSprite` call painted flat `#3a1936` (the lane) at
  source-atop 1.0. The mask is built from *alpha*, so it is unchanged and only the paint inside it
  moves: 1b goes 2.34 to **1.03**. If 1b were self-passing through its own mask this would stay
  green. 7a/7b go *up* (201 / 18.6) — a black rope igniting is a bigger change than a stone one,
  which is exactly why "visible" and "ignited" have to be two assertions.

The old ring numbers are still computed and still printed in every report line, because a number
that used to be the claim is worth keeping visible while the new one settles.

**`ROPE_DEAD_STROKE` was re-measured a second time** — to `#775343`, the masked dead mean — because
that note's whole point is that the constant follows whatever 1b samples.

**And the build-props 4a assertion is now a baseline, not a zero.** It printed "33 opaque px inside
a pellet disc (must be 0)", which was the wrong bar stated with false confidence: 4a does not ask
for zero, it asks that the census still finds every dot. The **shipped S37 coil measures 50**
(drop.png f21, its own sheets from git, same code) and 4a is green on it. 33 <= 50, so this object
makes no new claim on the pellet budget; over the baseline, the build says so and demands a
re-derivation.

## 7 · The predictions, and why they are trustworthy

Full table in `output/rope-s38/predictions.txt`. The harness rebuilds the engine's own draw order —
lane → contact shadow → (live) halo → sheet scaled to 1.35 cells and anchored on the cell centre,
with the live sheet washed by `ROPE_LIVE_FILL` at `ROPE_LIVE_IGNITE_ALPHA` source-atop — and then
applies the gate's own samples. **It is calibrated:** re-run on the S37 sheets restored from git it
reproduces the numbers `_qa-xl-play.mjs` really printed to within 4 % on the parent assertions
(1b 2.94 vs 2.95, 7a 109.2 vs 107.3, 7b 2.71 vs 2.62) and is pessimistic on the control
(65.2 vs 82.9) because it omits the lava bounce and the appendix glow, both of which lift the live
state.

| gate | predicted | floor | verdict |
|---|---|---|---|
| **1b** contrast, on the rope's ink | **2.34 : 1** | ≥ 2.00 | GREEN, margin 0.34 |
| 1b footprint changed | 75.5 % | ≥ 60 % | GREEN |
| **7a** distance, on the shared ink | **117.1** | ≥ 100 | GREEN, margin 17 |
| 7a coverage | 99.7 % | ≥ 60 % | GREEN |
| **7b** live/dead luminance | **×3.25** | ≥ 2.60 | GREEN, margin 0.65 |
| **7c** ink share of the footprint | **74.8 %** | ≥ 45 % | GREEN, margin 30 pts |
| **`deadrope` 7a / 7b** | **69.9 / ×2.30** | must be < 100 / < 2.60 | **RED** ✓ 30 and 0.30 |
| **`thincord` 7c** | **11.6 %** | must be < 45 % | **RED** ✓ 33 pts |
| **`flatrope` 1b** | **1.03 : 1** | must be < 2.00 | **RED** ✓ |
| 4a opaque px above 0.778 cells, worst of 120 | **0** | must be 0 | GREEN |
| 4a opaque px in a pellet disc, worst of 120 | **33** | ≤ 50, the shipped S37 coil | GREEN |
| 3b contact-shadow region | unchanged constants, ink inside the ellipse on both axes | ±14 | no change predicted |

The same table with every case and every derivation is `output/rope-s38/predictions.txt`.

## 8 · Open risks

1. **17 px legibility.** The object is 23 × 18 px on a phone and the braid is gone at that size.
   Not a defect I can spend my way out of inside the vertical budget — it is an argument for the
   MOBILE FRAME item (the phone currently draws the whole board at ~380 × 181 CSS px), not for more
   rope geometry.
2. **The pegs' polarity is the rig's choice, not mine.** Round 2 fixed the cup read and gave them a
   real surface separation, but they came out *lighter* than the cord, the opposite of what §8.2
   originally proposed — a smooth cylinder facing a 1250-energy magma sun is the best-lit thing in
   the prop. Albedo cannot reverse that; only `s37_body_exposure` for this body can, and that is a
   rig change rather than a material pass. If taste still wants dark posts, say so and it is a
   different-sized job.
3. **7b's control margin is 0.30 and it is the thinnest number in the set.** `deadrope` predicts
   ×2.30 against a 2.60 floor. If the live sheet is ever brightened again, that margin closes from
   the wrong side — the control stops biting before the parent stops passing, which is the silent
   direction. Re-run `_predict-rope-gates.py` on any live-sheet change and read the CONTROL column
   first. (7a's own margin is now 17 points, up from 7, because the ink mask removed the dilution.)
4. **The whole restatement is predicted, not run.** Five assertions and three controls changed in a
   gate that has not been through Chrome once since. The predictor reproduces the real S37 run
   within 4 % on the parent numbers and is *pessimistic* on the controls, so the direction of every
   error is known — but a prediction is not a run, and the two new controls in particular have never
   executed. If `thincord` or `flatrope` comes back green, that is a gate defect and not a control
   defect, and the fix is in the assertion, not in the control.
5. **Nothing here has been through Chrome.** Predictions are predictions. The orchestrator runs
   `node _qa-xl-play.mjs` (69/69 with all 16 controls red) and `_cam-cohesion-s37.mjs`.
6. **The dead state's seams still read hot** at 4× (the emissive seam is `#7e2c14` at 1.8, S37's
   value, untouched). It was not flagged in S37 and I did not change it, but on a braid with a
   coarser lay there is more seam visible per cell than there was on the coil.
7. **`ropeInk()` is a second copy of `drawRope`'s transform.** It throws if `ROPE_ART_OUT_CELLS` or
   `ROPE_ART_PLANE_FOLLOW` move, which covers the two ways it is known to go wrong — but any *other*
   change to how the sprite is placed will silently desynchronise the gate's mask from the engine's
   draw. The right long-term shape is for the engine to expose the placement it used, rather than
   for the gate to re-derive it.
