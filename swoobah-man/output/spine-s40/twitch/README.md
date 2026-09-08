# TWITCH · S40 Spine rig

Built 2026-09-09 against `docs/RIG-S40-BRIEF.md` (§1 format, §2 contract, §3 "snel en schokkerig",
§4 forbidden, §5 deliverables) following `docs/SPINE-S40-RECIPE.md` (the Blob pathfinder).
Nothing in `assets/`, `js/`, `output/cast-s40/` or another figure's folder was touched.
As on Blob, there is **no `.spine` project** — the Trial CLI cannot make one from this machine.

```
twitch.json                      Spine 4.2.43 skeleton — the source of truth
images/{front,side,back}/*.png   the rig-ready parts (rebuilt from output/cast-s40, see §1)
images/rig-parts.json            every part's box + pivot in ROOT coords (x right, y UP, ground = 0)
atlas/twitch.{png,atlas}         2x atlas, hand-packed, render-proved
sheets/<anim>-<skin>.png         14 clean transparent sheets, 72x64 cells, root at (36,58)
sheets/sheets.json               frames / loop seconds / sheet fps / cell / root / width / below-ground
eyes-setup.json                  eye boxes (rig px + board px) and the 32 px silhouette measurements
idle-front-50px.gif  idle-side-50px.gif  idle-front-100px.gif  power-50px.gif
walk-ruler-2tiles.gif            the 2-tiles-per-cycle proof
silhouette-idle-{front,side,back}-32px.png
_setup-*.png _check-*.png _atlas-check-front.png   working checks
_seq/ _work/                     render sequences + the three build scripts
```

---

## 1. The input gate — three defects, all closed before boning

`output/cast-s40/twitch` is listed as 14/9/10 parts and "rig-ready" on all three views. Every part
was looked at at 6x first. Three things were wrong for a *rig* (all fine for a reassembly diff,
which is why phase 1 passed them):

1. **`head` is a superset.** It paints the antennae (100 % of both), the eyes, the nose, the mouth
   and 87-98 % of the arms. Drawing head + arm double-draws; *rotating* an arm or an antenna would
   have left its twin behind, frozen, inside the head.
   → `head` is trimmed: antennae and arms erased, the eye sockets erased **and inpainted** with the
   nearest skin colour so the eyes can be scaled (`power`) without a hole opening under them.
2. **~25 % / 19 % / 13 % of the figure belongs to no part** (front/side/back). The missing region is
   the whole **torso** plus a 1 px anti-alias rim around everything.
   → new part **`torso`** (front only; on side and back the head part already covers that area), and
   every rim pixel is given to its nearest part. Route `C/residual`, the method phase 1c used
   elsewhere.
3. **The S39 art bakes a drawn GROUND LINE into the bottom pixel row** — 50 px wide, wider than the
   two feet, neutral grey-blue (42,43,52). The brief says the shadow is an engine layer.
   → the whole bottom row is dropped. Twitch stands on y = 1 and nothing is at or below y = 0.

**Proof the re-cut is lossless:** stacking every rig part at its recorded root coordinates and
diffing against `assembled.png` gives **0 missing pixels, 0 spill, mean RGB difference 0.000 on all
three views**. The re-cut moves pixels between parts; it invents and loses nothing.

### The antennae — measured, then a pivot instead of a re-cut

`CAST-S40-PARTS.md` warns the antennae "carry head chunks". Measured: they are **91 % skull crown,
9 % horn** (front antenna-L = 152 px, of which ~13 px is the thin horn above the skull). Cutting the
horn out cleanly is not reliable at this resolution — a 3x3 opening keeps the horn's own thick base
and throws away 90 % of what was cut.

So the antenna is kept whole and **the antenna bones pivot at the SKULL CENTRE (0, 74)**, not at the
horn base. A rotation about the centre of a round skull maps the crown chunk *along its own outline*,
so the chunk stays on the head and only the horn visibly swings. The chunk is also drawn **behind**
the head, so the head edge hides the seam. At the ±8° extreme the seam opens ≤ 1.1 rig px = 0.55
board px. Checked on the rendered frames: no tear at any frame of any animation.

---

## 2. The rig

100 px tall (2x board scale 50 px). Root on the ground line, mid-figure. `spine_validate` → ok.

```
root (0,0)                      the engine's only anchor
└ body (0,0)                    the jerk + squash carrier, AT THE GROUND so squash never lifts him
  ├ torso, body(hips) slots
  ├ leg-L (-6,30) · leg-R (6,30)      feet are slots on the leg bones
  ├ arm-L (-6,55) · arm-R (6,54)      measured shoulder points
  └ head (0,55)                       the neck
    ├ antenna-L (0,74) → antenna-L-tip (0,0)   pivot = skull centre; base = swing, tip = after-tremble
    ├ antenna-R (0,74) → antenna-R-tip (0,0)
    ├ eyes (0,78)                     own bone so `power` can widen the eyes alone
    └ mouth slot                      front skin only — the side view paints no mouth
```

12 bones · 13 slots · skins **`front` / `side` / `back`** exactly (plus an empty `default`, so
nothing leaks through it). Attachment x/y = pivot − bone world position. Draw order bottom→top:
antennae, legs, feet, hips, torso, head, arms, eyes, mouth.
Side skin: no feet, no mouth, no arm-R, no torso (correctly absent — occluded or unpainted).
Back skin: no eyes, no mouth (correctly absent).

**No colour, alpha or tint keys anywhere.** Tint, lava bounce and shadow stay engine layers.

## 3. The animations — exact contract names

| anim | loop | duration | content | cells / sheet fps |
|---|---|---|---|---|
| `idle` | yes | **1.000 s** | t=0 = mean pose. **Two jerks, one every 0.5 s** (t=0.15 and t=0.65, alternating sign): body translateX ±2, body rotate ±1.5°, body squash 1.03/0.97, head rotate ∓3°. Antennae **tremble after** each jerk — a damped 12 Hz / 11 Hz swing on the base bones (7° / 6°, τ = 0.10 s) with a faster damped 20 Hz counter-ripple on the tips. Max jerk excursion **4 rig px**. | 30 / 30 |
| `blink` | no (track 1) | 0.120 s | one `attachment` timeline on the `eyes` slot: `eyes-closed` → `eyes-open` at 120 ms. On the back skin the key is a harmless no-op. | 3 / 25 |
| `walk` | yes | 0.300 s | **4 steps, ZERO root translation.** Legs are a stance/swing sawtooth ±26° (0.15 s per leg, 0.5 out of phase), arms counter-swing at 0.35×, the hip dips exactly as far as the *lowest-reaching* leg allows so no foot ever goes under the ground line, and the **head looks left and right** once per cycle (rotate ±5° + translateX ±1.5). | 9 / 30 |
| `turn` | no | 0.120 s | one squash at the midpoint — body scaleX 0.90 / scaleY 1.08, rotate −2°, head +6°, antennae −8°/−7°. | 3 / 25 |
| `power` | yes | 0.400 s | continuous shiver: body translateX ±1.6 and rotate ±1.2 on mixed 12.5/27.5 Hz, head ±3.2° on 15/30 Hz, antennae ±6.5° and tips ±4.5° on 15-40 Hz, plus a ±2 % body scale breath. **Eyes bone held at 1.15 = eyes wide.** No colour keys — the tint is the engine's. | 12 / 30 |

`eat`, `hit`, `down`, `cheer`, `spot`, `plant` are deliberately **absent**.
`spine_close_loop` reports **0 keys added** on `idle`, `walk` and `power` — first frame == last frame,
and for `idle` that also confirms t = 0 really is the mean pose.

### The walk carries no translation

One `walk` loop is defined as **exactly 2 tiles = 55 board px = 110 rig units**. The engine drives it:
`trackTime = distanceTravelled / (2 tiles) × 0.300 s`. `walk-ruler-2tiles.gif` is the proof — the
bright cyan markers stand exactly 2 tiles apart and Twitch crosses one marker gap per cycle, twice.

---

## 4. Measured numbers (re-derived from the rendered pixels)

| check | limit | Twitch |
|---|---|---|
| idle loop length | exactly 1.000 s | **1.000 s**, `close_loop` added 0 keys |
| idle width incl. antennae at rest | ≤ 2.5 tiles | **0.945 tiles** front/back (26 board px), 0.764 side |
| any animation excursion | ≤ 3 tiles | **1.018 tiles** (walk, front/back); every other animation ≤ 0.945 |
| below the ground line | none | **0 px on all 14 sheets, all 105 cells** (α > 8) |
| height above ground | — | 50 px at rest, 51 walk, 52 power, 53 turn (the stretch) |
| 32 px idle silhouette | recognisable every frame | **front and back pass** — both antenna nubs read above the skull on all 30 frames (min 5 px each side). **side: one nub only** — the far antenna clears the skull on 29/30 frames (0 on frame 7); the near antenna reads on all 30 (min 5 px). That is the input art (side antenna-L is 11 px tall vs 18 px), not the rig. |
| atlas | render-proved | atlas render vs loose-image render: **max channel difference 2/255, mean 0.003** |
| reassembly of the re-cut parts | 0 | **0 missing, 0 spill, 0.000 mean RGB** on all three views |

**Eye boxes** (`eyes-setup.json`), setup pose, origin = root, y up:

| skin | attachment | rig px x, y_top, w×h | board px x, y_top, w×h |
|---|---|---|---|
| front | eyes-open | −14, 83, 28×10 | −7.0, 41.5, 14×5 |
| front | eyes-closed | −16, 85, 32×14 | −8.0, 42.5, 16×7 |
| side | eyes-open | +9, 82, 5×11 | +4.5, 41.0, 2.5×5.5 |
| side | eyes-closed | +7, 84, 9×15 | +3.5, 42.0, 4.5×7.5 |
| back | — | none | none |

Front matches `output/cast-s40/twitch/eyes.json` exactly (−14, 83, 28×10), which cross-checks the
coordinate conversion. `eyes-closed` covers `eyes-open` **opaquely and completely** on both skins
(0 uncovered pixels), so the blink never shows the open eye underneath.

---

## 5. What did not work / open for Tim

1. **The walk cannot be slide-free at 4 steps per 2 tiles — it is geometry, not authoring.**
   Two tiles per cycle with 4 steps means each leg must carry the ground 55 rig px per stance.
   Twitch's leg is **29 rig px** from hip to sole, so even a ±26° stance sweep only moves the foot
   **25.4 rig px** — **46 % of the stride is real, 29.6 rig px (14.8 board px) per stance is skate.**
   No leg angle fixes this: a 29 px pendulum cannot sweep 55 px. The three ways out are all Tim's
   call: (a) accept the skate and call Twitch's walk a nervous scuttle — which actually suits
   "snel en schokkerig"; (b) redefine his cycle as **1 tile**, which makes it exact; (c) give him
   knees (a second leg segment), which needs a new cut of the leg art. Built as (a) with the stance
   sweep maximised, and the number is here so the decision runs on data.
2. **30 fps walk cells alias.** 4 steps in 0.3 s is a 13.3 Hz cadence; at the 30 fps contract that is
   only **2.25 cells per step**. It is above Nyquist so it is not wrong, but it may read as a
   stutter on the board. The rig is authored at 120 Hz, so re-rendering `walk` at 60 fps (18 cells)
   costs one command if Tim wants it smoother.
3. **The 12 fps of brief §5 was not used anywhere.** Twitch's slowest content is the 1 Hz idle jerk
   and his fastest a 20 Hz antenna ripple; 12 fps aliases everything above ~5 Hz. Sheet rates are
   per animation (30/25) and recorded in `sheets/sheets.json` as `sheet_fps`. Same deliberate
   deviation the Blob recipe documents in gotcha F.
4. **The side view has no mouth and a stumpy far antenna.** Both are the S39 art, recorded as
   `absent (not visible)` in the source `parts.json`. Twitch's mouth animates on `front` only.
5. **The trial CLI still cannot produce `.spine` or pack an atlas.** The atlas is hand-packed and
   proved by rendering through it; no project file exists.
6. **A trap worth banking:** `spine_render_sequence` renders the **in-memory** document. Editing the
   JSON on disk and re-rendering without `spine_load(reload:true)` silently re-renders the *old*
   animation — three walk fixes looked like they had failed until the reload. Always reload after a
   scripted edit, then re-measure.
