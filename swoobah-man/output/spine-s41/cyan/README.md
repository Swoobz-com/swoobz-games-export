# SPINE S41 · CYAN — the pathfinder rig

---

## 0. S44 (2026-09-10) — THE SMOOTHNESS BAKE: 30 fps / 2×, wave lag, eye drag, reversal squash, move_in / move_out

Tim's rulings (HANDOFF 🟪 SESSION 44): a BAKE rule for cyan and violet before pink. Nothing below in
§1–§9 is wrong, but the numbers that changed are restated here; where they conflict, **this section
wins**. Every number comes from `../cast-config.json` (schema `../README-CAST-CONFIG.md`), the build
is `python _build.py` → spine MCP (20 sequences + setup + tile-scale frame, scale 8, 960×960,
fitSetupPose) → `python _deliver.py` → `python _gates.py` → `python _contrast.py`.

### what changed

| | S42 (approved) | S44 |
|---|---|---|
| bake | 12 fps idle / 20 move / 30 power, 1× (60×56, root 30,52) | **30 fps idle (30 cells) / move (24) / power (12), turn+blink 3 @ 25, 2× (120×112, root 60,104)**; `sheets.json` carries `scale 2` + both cell/root sets |
| keys | 24 per loop | **60 per second** (2 per rendered cell) |
| hover / bob | 6.0 mean / ±3.0 | unchanged (cyan's half-bob is approved) |
| wave | ±2.0, in phase with the bob | ±2.0, **100 ms behind the bob** (measured 101.7 ms) |
| face | rigid | **eye drag 60 ms** (measured 60.1 ms) — `face.translateY = bob(t−0.06) − bob(t)`, t=0 value subtracted, so the face rides a constant +1.10 rig above setup over the loop (measured loop-mean +0.74: the four squash cells pull it back 0.04 × 66 rig) |
| body | breath scaleX ±0.02 | breath **× the reversal squash 1.04 / 0.96 on cells 7-8 and 22-23** (idle), 3-4 / 9-10 / 15-16 / 21-22 (move); crown dip **3.61 / 3.61 / 3.64 / 3.64 rig** (law 3.6) |
| clips | 7 | **13**: + `move_in` / `move_out` × {side, -front, -back}, 3 cells @ 30 fps = 100 ms each |
| GIFs | 12 fps / 1× | 30 fps (30/30/40 ms frames = exactly 1.000 s per 30 cells) / 1× and 2×; the S42 ones kept as `*-old-12fps-1x.gif` |

### numbers (measured off the shipped pixels — `_gates.json`, `sheets/sheets.json`)

| check | law | cyan S44 |
|---|---|---|
| idle loop | exactly 1.000 s | **30 cells @ 30 fps = 1.000 s**, json duration 1.000 |
| t = 0 mean pose | every loop | hover 0, face 0, wave sum −0.0001 (4-decimal keys; the three are `[1.989, −1.176, −0.813]`), body scale 1/1, lean 0/0; **frame-0 crown row == the setup render** |
| hover | 6.0 rig MEAN | **hover bone 6.000**; idle-front hem bottom (alpha ≥ 32) t=0 4.778 rig, loop-mean 5.711 (the lowest control's trough sits under the bone by design) |
| below the ground line | none, alpha ≥ 1 | **0 rows on all 20 sheets + the 3 move50 sheets, ground row empty on every one.** 8× sub-pixel worst: idle **+1.153 rig** (cell 24), move-front/back +1.028 (cell 9), move-side +4.903, move_in ≥ 4.65, move_out ≥ 4.53, power +4.03, turn/blink +5.90 |
| head-top travel | = the bob (±3 rig) | **crown = setup + bob(t) on every non-squash cell, max residual 0.030 rig.** Kept-cell p-p 5.750 (the pure bob on those same cells is 5.706 — the extremes fall ON the squash cells by construction); all cells incl. squash 9.5 (98.9 → 89.4) |
| squash dip | reported separately | cells 7, 8, 22, 23: **3.609 / 3.609 / 3.641 / 3.641 rig** (1.8 board), expected 3.6 |
| wave lag | 100 ms | **101.7 ms** (hem-centre − crown at 1 Hz, amp 1.84 rig, fit rms 0.04) |
| eye drag | 60 ms | **60.1 ms** (pupil centroid from `_iso/idle-front-pupils` vs crown, amp 3.00 vs 3.02, rms 0.005) |
| idle width | ≤ 2.5 tiles | **48 board px = 1.745 tiles** (the squash cells; 46 elsewhere); move 47 / 1.709 |
| setup vs tile | ≥ 0.98 | **IoU 0.99840** (unchanged — the setup pose did not move) |
| 32 px silhouette | every idle cell | **30/30 front, 30/30 side, 30/30 back** — one component, no holes, bbox-aligned IoU vs cell 0 ≥ 0.869 (the squash cells) |
| `spine_close_loop` | 0 bone keys | **0** on idle, move, move-front, move-back, power (2 eyelid attachment duplicates each, as always) |
| `spine_validate` | 0 / 0 | **ok, 0 errors, 0 warnings** |
| blink | 3 distinct cells | 511 / 478 / 415 differing px (2× cells) |
| contrast | ≥ 2.0 vs lane stone | **2.279** vs the lighter posed plate (2.964 vs the darker); ink rgb (78, 148, 154) L* 57.1 |

### the six new sheets

`move_in-side`: cell 0 idle pose, cell 1 lean **+3° back** (comp 1.8) + body **1.03/0.97**, cell 2 eased
toward the move pose (−6°, comp 3.6); the wave bones blend from idle's t=0 values to move's t=0 values
inside the clip so the lagged hem never pops. `move_in-front/-back`: the squash only (a Z-lean cannot
express travel into the screen). `move_out-side`: move pose → **−8°** overshoot (comp 4.8) → eased
to the idle pose. `move_out-front/-back`: the same 1.03/0.97 as a braking settle — **flagged deviation**,
otherwise those two clips would be three identical cells. Proof: `move-inout-ruler.gif` (idle ×6 →
move_in → one move loop over the 2-tile ruler → move_out → idle) and `move-inout-90px.gif` at 2×.

### `sheets-move50/`

Tim wrote "move 40 cellen". The loop is DEFINED as 0.8 s (2 tiles); 40 cells / 0.8 s = **50 fps**.
The shipped move sheets are 30 fps = 24 cells (the bake rule); the 50 fps / 40-cell bake of the same
three clips is in `sheets-move50/` with its own `sheets.json` — same cell, same root, same curves —
so Tim can pick. Pick one set; never mix.

### files added or replaced in S44

```
_build.py _deliver.py            rewritten (config-driven curves; 2x sheets; identical to violet's bar FIGURE)
_gates.py _gates.json            the S44 gate instrument + its numbers
_contrast.py _contrast.json      the >= 2.0 gate (both plates)
_iso-pupils.json _iso/           the isolation rig + render behind the eye-drag measurement
sheets/*.png (20) sheets.json    120x112 cells, root (60,104), 30 fps
sheets-move50/                   the 40-cell / 50 fps move set
_seq/ (20 + setup)  _seq50/ (3)  the 8x frames
*-old-12fps-1x.gif               the S42 GIFs, kept for the old-vs-new artifact
move-inout-ruler.gif move-inout-90px.gif   departure / arrival proof
_chk-idle-front-2x.png _chk-move-inout-2x.png _chk-blink-turn-power-2x.png   contact sheets on the lane
```

Built 2026-09-09 against `docs/RIG-S41-BRIEF.md` (Tim's law) and `docs/SPINE-S40-RECIPE.md`.
**Revised 2026-09-09 (round 2)** — amplitude in board px, the hover corrected, power with the eyes
open, a blink of three distinct frames, the lean only on `side`, the body layer behind one
variable, and this file.
**Round 3 (same day) — the INPAINTED BODY is installed** (`images/body-orig.png` keeps the cut as
it was), so `side` is the S38 whole-face slide and `back` is clean.
**Tim approved this build as THE rig (S42) and chose the ORIGINAL.** A gloss variant was built in
S42 and dropped by Tim: lighter, not matte.
Nothing in `assets/`, `js/`, `output/cast-s40r/` or `output/spine-s41/cyan/parts/` was touched.

The engine runs **no Spine runtime**, so `sheets/*.png` are the shipping sprites and
`cyan.json` + `atlas/` are the source of truth they are baked from.
There is no `.spine` project — the Trial CLI cannot make one (S40 recipe §1).

---

## 1. Where to look (Tim)

| what | file |
|---|---|
| the idle, on a real lane, at board size | `idle-front-45px.gif` · `idle-side-45px.gif` |
| the idle at 2× | `idle-front-90px.gif` |
| **the 2-tiles-per-cycle proof** | `move-ruler-2tiles.gif` — the cyan ruler is exactly 2 tiles (55 board px); the ghost crosses it in exactly one `move` loop, so nothing slides at any lane speed |
| power ("bang"), **eyes open** | `power-45px.gif` |
| **the blink, in context** | `blink-45px.gif` — six idle cells, the three blink cells at 40 ms, six idle cells. The three blink cells are visibly different frames |
| setup pose against the S40R tile | `setup-vs-tile.png` (IoU printed on it) |
| the 32 px silhouette test, every idle frame | `silhouette-idle-{front,side,back}-32px.png` |

## 2. Numbers (measured off the shipped sheet pixels, not asserted)

| check | law | cyan |
|---|---|---|
| rig height | 90 rig px = 45 board px | **90.000** (rig y 6.000 → 96.000) |
| **bob (cyan = half height)** | **1.5 board px** | **±3.0 rig px = ±1.5 board px** amplitude. The brief's 3 px is BOARD px and cyan is half of it, so the rig amplitude is 3.0 rig px — twice what round 1 shipped. `move` carries the same bob, two cycles per loop |
| **head-top travel** (the bob, as it actually renders) | 3 board px p-p | **3 board px p-p on every sheet.** `idle-front` head-top row per cell = `[4,3,2,2,2,3,4,4,5,5,5,4]`, `move-front` = `[4,3,2,3,4,5,5,5,4,3,2,3,4,5,5,5]`. See "the squash is width-only" below — it used to be 5 |
| **body squash** | — | **scaleX ±0.02, scaleY 0** (`SQUASH_X` / `SQUASH_Y` in `_build.py`). The other five inherit these two numbers |
| wave at the hem | *(the brief gives no number)* | **±2.0 rig px = ±1.0 board px, unchanged.** It was **not** scaled with the bob: §3 of the brief names a number only for the bob |
| **hover** | **3 board px, a MEAN** | `hover` bone setup y = **6.0 rig px = 3.0 board px**, and t = 0 is the mean pose, so the bob swings symmetrically about it: the crown of the bob is 4.5 board px up, the bottom 1.5, and the wave trough takes another 1.0 off that |
| **below the ground line** | **none — the hard rule** | **0 rows on all 14 sheets**, at alpha ≥ 32 *and* at alpha ≥ 1. Smallest clearance measured on the 8× render: **0.576 board px** (`idle`) |
| idle loop | exactly 1.000 s | **1.000 s**, 12 cells @ 12 fps |
| loop closed | `spine_close_loop` adds 0 bone keys | **0 bone keys** on `idle`, `move`, `move-front`, `move-back`, `power`. It reports **2 keys added** on each of the five — both are duplicates of the `eyelid-L`/`eyelid-R` **attachment** key at t = 0, the only timelines without a key at the loop end |
| t = 0 is the mean pose | required | bob, wave, lid droop and mouth sigh are all `A·sin(2πt)`, zero at t = 0; the three wave phases (+120°/0°/−120°) sum to zero at t = 0 |
| idle width | ≤ 2.5 tiles (137.5 rig px) | **46 board px = 1.673 tiles** |
| any animation width | ≤ 3 tiles | **1.673 tiles** max (idle/power/turn/blink/move-front/move-back); `move` 1.636 |
| setup vs tile | — | **IoU 0.99840** (alpha ≥ 32, bbox-aligned; the hover is the intended offset and is taken out of the alignment) |
| 32 px silhouette | every idle frame recognisable | **36/36 pass** (12 front + 12 side + 12 back), all read as the bell with the wavy hem |
| eye slots vs `eyes.json` | exact | see §5 — the slots land **exactly on the parts.json cut boxes**; the residual is the documented eye-outline delta, and the **mouth matches `eyes.json` to 0.004 board px** |

### clearance above the ground line, per sheet

`sheet clr` = the lowest **alpha ≥ 1** row of any cell, counted in whole board-px rows above the
ground-line row of the shipped sheet. `8× clr` = the same thing measured on the 8× render, in
board px, sub-pixel. The rule is only that neither goes negative.

| sheet | anim | skin | cells | fps | loop | sheet clr (rows) | 8× clr (board px) | width (tiles) |
|---|---|---|---|---|---|---|---|---|
| `idle-front` | idle | front | 12 | 12 | yes | 1 | **0.514** | 1.673 |
| `idle-side` | idle | side | 12 | 12 | yes | 1 | **0.514** | 1.673 |
| `idle-back` | idle | back | 12 | 12 | yes | 1 | **0.514** | 1.673 |
| `move-side` | **move** | side | 16 | 20 | yes | 3 | **2.514** | 1.636 |
| `move-front` | **move-front** | front | 16 | 20 | yes | 1 | **0.826** | 1.673 |
| `move-back` | **move-back** | back | 16 | 20 | yes | 1 | **0.826** | 1.673 |
| `power-front` | power | front | 12 | 30 | yes | 3 | **2.076** | 1.673 |
| `power-side` | power | side | 12 | 30 | yes | 3 | **2.076** | 1.673 |
| `power-back` | power | back | 12 | 30 | yes | 3 | **2.076** | 1.673 |
| `turn-front` | turn | front | 3 | 25 | no | 3 | **3.014** | 1.673 |
| `turn-side` | turn | side | 3 | 25 | no | 3 | **3.014** | 1.673 |
| `turn-back` | turn | back | 3 | 25 | no | 3 | **3.014** | 1.673 |
| `blink-front` | blink | front | 3 | 25 | no (track 1) | 3 | **3.014** | 1.673 |
| `blink-side` | blink | side | 3 | 25 | no (track 1) | 3 | **3.014** | 1.673 |

`move-side` clears more than `idle` by design — see §6c.

Why those fps: `idle` is a 1 Hz bob, 12 fps is the brief's rate and is enough. `move`'s fastest
oscillation is the wave at 3.75 Hz → needs ≥ 7.5 fps, 20 is comfortable. `power` trembles at
10 Hz → needs ≥ 20 fps. `turn` and `blink` are 0.12 s clips sampled at 25 fps = 3 cells.

14 sheets. Cell **60 × 56 board px, root at (30, 52)**, the round-1 cell — the same camera for
every clip and every skin, so the engine can blit any cell at the same anchor. Row 52 **is the
lane ground line**; four rows sit below it so a violation would be visible rather than cropped
away. `sheets/sheets.json` carries all of this per sheet, including which **animation** produced
each sheet.

## 3. The rig

```
root (0,0)            the lane ground line, mid-figure — the engine's only anchor
└ hover (0,+6)        the 3 board px MEAN hover; carries the bob and the power tremble
  └ lean (0,+45)      rotation pivot at MID-FIGURE (see §6c), keyed only in `move`
    └ body (0,-45)    squash bone, back down at the hem so scaleY never digs in
      ├ wave-root (0,+22.79)      top of the bottom-wave; the seam with the body
      │ ├ wave-1 (-24.66, hem)    LEFT   phase +120°
      │ ├ wave-2 (+0.05,  hem)    CENTRE phase   0°
      │ └ wave-3 (+24.70, hem)    RIGHT  phase −120°
      ├ face (0,+65.91)
      │ ├ eye-L → pupil-L         ├ lid-L
      │ ├ eye-R → pupil-R         ├ lid-R      (lid bones sit at the TOP of the eye,
      │ └ mouth                                 so scaleY 0→1 is the lid coming down)
      └ highlight
```

**The hover is a mean, not a floor.** 6.0 rig px on the `hover` bone, with t = 0 at the mean pose,
is literally "ze zweven 3 px daarboven". The bob then takes the hem down to ~1.5 board px and the
wave trough to ~0.4 at the bottom of the cycle; the **hard** rule — "niets onder de grondlijn" —
is what is gated, and it holds on all 14 sheets at alpha ≥ 1. `_build.py` prints a **geometric
clearance predictor** (forward kinematics run over the keys themselves, 401 samples per clip) so
`LEAN_COMP` is chosen analytically instead of by re-rendering; its worst number is
**0.868 rig px = 0.434 board px** (`idle`), and it is conservative — it measures the mesh's
transparent skirt, so the inked bottom sits above it (0.576 board px measured).

### the squash is WIDTH-ONLY, and that is not a taste call

`body` sits at the ground line (S40 recipe §2, so scaleY can never lift the hem off the floor or
push it under). The price of that pivot is that **any scaleY multiplies the whole 90 rig px of the
figure and moves the CROWN by 90·k**. At the shipped `k = 0.02` that was ±1.8 rig px = ±0.9 board
px, landing **in phase with the bob** — so the head-top row of the shipped `idle-front` sheet
travelled `[4,2,2,1,2,2,4,5,6,6,6,5]` = **5 board px p-p** against Tim's bob of 3. The bob was
never wrong; the squash was riding on top of it, and the crown is where a player reads the hover.

Fixed by moving the whole ±2 % onto X:

```
SQUASH_X = 0.02      body scaleX amplitude -- the breath
SQUASH_Y = 0.00      body scaleY amplitude -- MUST stay 0 while `body` is at the ground
```

The crown then carries the bob and nothing else, and the breath still reads: ±2 % on a 91.75 rig px
widest row is ±0.9 board px of width pulse, and it propagates to `face` (a child of `body`) so the
eyes still ride it. Re-measured on the shipped sheets:

| sheet | head-top row per cell | p-p |
|---|---|---|
| `idle-front` before | `[4,2,2,1,2,2,4,5,6,6,6,5]` | **5** |
| `idle-front` after | `[4,3,2,2,2,3,4,4,5,5,5,4]` | **3** |
| `move-front` before | `[4,3,2,3,4,5,5,5,4,3,2,3,4,5,5,5]` | 3 |
| `move-front` after | `[4,3,2,3,4,5,5,5,4,3,2,3,4,5,5,5]` | 3 |

`idle-side` and `idle-back` are identical to `idle-front`; `move-side` is the same array shifted 2
rows up by the lean lift, also 3 p-p. **`move` never had the defect** — it carries the bob, the
wave and the lean, and no body scale at all, which is why its arrays are unchanged. The only
animation with a body scaleY left is `turn`, a 0.12 s one-shot squash where the height change is
the point.

**The bottom-wave is a weighted MESH**, not strips. A 12 × 6 grid over the wave image, each vertex
blended between `wave-root` (weight 1 at the top edge, smoothstepped to 0 at the hem) and a linear
tent over `wave-1/2/3` in x. The top row is 100 % `wave-root`, so the seam with the body can never
open; the hem gets the full ±2 rig px of the control bones, which is the curtain. One full wave per
idle loop. Triangles are **independent and grown 0.25 rig px** about their centroid in both
position and uv (gotcha G, §6a).

**Animations.** `idle` · `blink` · `move` · `turn` · `power` are the shared contract.
`move-front` and `move-back` are **off-contract additions** Tim ordered (§6c): byte-for-byte the
same clip as `move` with the `lean` bone's rotate and translateY at 0.

Draw order (bottom → top): `body, bottom-wave, eye-L, eye-R, pupil-L, pupil-R, mouth,
highlight, eyelid-L, eyelid-R`. Eyelids are **hidden in setup** (`gate.json`'s contract) and
turned on by the animations that use them — `idle` and the three `move`s. **`power` hides them
outright** (attachment `null` at t = 0): Tim's ruling is eyes open in the bang, no droop and no
lids at all. `turn` never touches them.

### the blink, as three distinct cells

`blink` is 0.120 s on track 1 and renders three cells at 25 fps (t = 0, 0.04, 0.08). The lid
`scaleY` timeline is:

| t | lid scaleY | rendered cell | lid drop, measured on the 8× render |
|---|---|---|---|
| 0.00 | 0.70 | cell 0 — closing | 10.62 rig px = 5.31 board px |
| 0.04 | 1.00 | cell 1 — closed | 15.12 rig px = 7.56 board px |
| 0.08 | 0.85 | cell 2 — opening | 13.00 rig px = 6.50 board px |
| 0.12 | 0.50 | *(back onto idle's droop base)* | — |

Tim asked for 0.75 / 1.00 / 0.75. **The opening cell is 0.85, not 0.75, and that is a deliberate
deviation**: at 0.75 the opening cell renders byte-identical to the closing cell and the blink is
two frames, not three. A real blink also closes faster than it opens, so the opening cell being
*further* closed than the closing cell is the physically right asymmetry. Measured on the shipped
sheet: 139 / 119 / 130 differing pixels between the three cell pairs, max channel delta 184.

## 4. Skins

* **`front`** — all ten parts, the tile as cut.
* **`side`** — the S38 recipe, now that the body is inpainted (`BODY_INPAINTED = True`): the
  **whole face slides `SIDE_FACE_SLIDE = 3.5` rig px** (1.75 board px) toward the leading edge,
  nothing is dropped, and **both** pupils lead a further `SIDE_PUPIL_LEAD = 2.5` so the ghost
  looks where it is going; the `highlight` goes +6. The engine flips X for left.
  3.5 is a measured ceiling, not a taste call: the tightest face part is `eyelid-R`, whose right
  edge sits **5.93 rig px** inside the body's alpha edge, and the body's dark outline eats ~1.5 of
  that. At the first attempt (5.0) the near eye crossed the outline and broke the silhouette; at
  3.5 there are at least 2.4 rig px of body left outside it and the outline is unbroken all the
  way round.
* **`back`** — `body` + `bottom-wave` + `highlight` only. No face, and **now clean**: no socket
  domes, no mouth dot (§6b).
* **the lean lives on `move`, which is rendered with `side` only.** `move-front` and `move-back`
  are upright.

## 5. Eye boxes (`eyes-setup.json`)

Front skin, setup pose, board px from the top-left of the 45 px figure box (the frame
`eyes.json` uses):

| box | board (x, y_top, w, h) | `eyes.json` | delta |
|---|---|---|---|
| eye-L | 10.25, 8.32, 10.98, 7.44 | 11.13, 9.36, 9.26, 5.83 | **−0.88, −1.04, +1.72, +1.61** |
| eye-R | 23.41, 8.32, 10.82, 7.44 | 24.19, 9.36, 9.21, 5.83 | **−0.78, −1.04, +1.61, +1.61** |
| mouth | 19.98, 17.12, 5.05, 4.32 | 19.98, 17.12, 5.05, 4.32 | **−0.003, −0.004, −0.004, −0.002** |

The mouth matching to three decimals is the proof the coordinate conversion is right — and it is
unaffected by the hover, because the board frame is measured from the figure's own top edge, not
from the ground line. The eye delta is **exactly** the delta `parts.json`/`gate.json` already
record between the cut box and `eyes.json`: the cut includes the eye outline, `eyes.json` is the
bright sclera only. The slots are on the cut boxes to the pixel; nothing moved.

## 6. What did not work, and what it cost

**a. `spine_render_*` leaves an anti-aliased hole along every shared mesh edge.**
`src/render.ts` clips **per triangle** (`drawTriangle` → `ctx.clip()`), and its own comment
says the single-quad fast path exists to avoid "the anti-aliasing seam along the diagonal".
So two triangles sharing an edge each cover ~50 % of the boundary pixel and the sprite gets
a **1-px transparent grid** — visible as holes over the lane, and it lands in the shipped
sheets. Supersampling alone does not fix it (the hole scales with the render).
**Fix, and it belongs in the recipe:** author the mesh as **independent triangles**, each
grown 0.25 rig px about its centroid in **both position and uv**. Neighbours then overlap
with matching texture and no seam can open. Verified at 8× (`_chk-wave8x.png`) — the grid is gone.
Cost: 2 rounds. *The grown triangles do throw a faint diagonal ghost at LOW render scales
(`_setup-front.png` at 2.5×, `atlas/_atlas-check-front.png` through the 2× atlas), because the
overlap is then a whole device pixel wide. It is absent at the 8× the sheets are baked from —
which is the second reason the sheets come from the loose full-res images, not the atlas.*

**b. The S40R tile bakes the eye SOCKETS and the mouth CAVITY into the `body` layer.**
This is the §7.1 defect class again: `parts.json`/`gate.json` say the cut is perfect (IoU 1.0,
max RGB diff 0) — and it is, *as a reassembly*. It is still not rig-ready, because the
overlays sit inside holes painted into the body. Consequences:
* the S38 recipe of "side = the face slid toward the leading edge" **cannot be used** — it
  exposes a second pair of sockets. Proven, then abandoned; `side` is built by dropping
  the far eye set instead.
* `back` is body + wave + highlight and therefore still shows two socket domes and a small
  dark mouth spot. At 45 board px it reads as a smooth back of a head with two dimples and
  a ~2 px dot. **Acceptable, not clean.**
**CLOSED — `parts/body-inpaint.png` v3 is installed**, and it took three attempts:

| | fill | verdict |
|---|---|---|
| v1 | one wide band across the whole eye row, plain Laplace | REJECTED on the visual — the whole upper head went grey-blue |
| v2 | three tight per-defect ellipses, harmonic Laplace | accepted, but the domes still measured -2.53 / -1.90 L\* against their surround |
| **v3** | **lambda 0.70 bracket fill — the socket domes damped rather than erased** | **installed** |

It is the same crop box as the cut (`parts/body.png` alpha bbox 0,0,864,652), **alpha
byte-identical**, 106 761 RGB pixels changed against the original. `_build.py` still takes the body
from one variable — `BODY_ATT` (the attachment path) and the flag `BODY_INPAINTED` — and
`images/body-orig.png` keeps the original cut, so it is one edit away.

What v3 bought, measured on the shipped 45 px `idle-back` cell: inside each old defect versus a
ring of untouched body around it, **eye-L -0.45 L\*, eye-R +0.31 L\*, mouth +0.28 L\*** — an order
of magnitude flatter than v2 (-2.53 / -1.90 / +0.51), and now inside the natural variation of the
surrounding shading rather than reading as a mark. `_chk-back-v3.png` is the 4x contact of
`idle-back` / `move-back` / `power-back` cell 0.
The inpaint gate reports `ok:false` on v3; that is its +-1.5 L\* test measured against a biased
crown disc, and it was overruled on the stretched visual by the coordinator. The measurement above
is the independent one, taken on the shipped sheet against a local ring, and it passes.
The 2x atlas was **repacked from the v3 layers** into the same `cyan.atlas` boxes and
re-render-proved.

**c. `move` carried a per-skin lean, and the contract has only one `move`. Tim closed it.**
Skins cannot change animations, so a lean keyed on a bone applies to front, side and back alike.
On `side` it is the 6° lean the brief asks for; on `front`/`back` the direction of travel is
into/out of the screen, which a Z rotation cannot express, and it read as a hover-list.
**As now built:** `move` keeps **−6°** (Spine + is CCW, so negative leans toward +x) and is
rendered with the `side` skin only; **`move-front` and `move-back` are the same clip with the
lean bone at 0**, rendered with `front` and `back`. Three sheets, three animations, one bob.
A 6° rotation of a 74 rig px hem drops its leading corner ~3.6 rig px whatever the pivot, so the
lean has to be paid for: the `lean` bone sits at **mid-figure (+45)**, not at the hem, and it
carries a **+3.6 rig px translateY** while leaning. That is the smallest value that keeps
`move-side`'s clearance at or above `idle`'s (2.514 vs 0.576 board px) — but it also means the
figure rides **1.8 board px higher while moving than while idling**. That hop is the cost of the
6° lean, and if Tim would rather have no hop, the lean angle is the knob, not the hover.

**d. "the eyelids sink a bit further each loop" cannot be a per-loop accumulation** in a
1.000 s loop. Built as a sink *within* the loop: `lid scaleY = 0.50 + 0.10·sin(2πt)`, so
40–60 % closed, mean 0.50 at t = 0. **Tim approved this droop for `idle`** and it stays;
`move` keeps its own shallower version (0.50 ± 0.05); `power` has no lids at all (§3).

**e. `spine_close_loop` adds 2 keys per loop animation and that is fine.** They are duplicates of
the two eyelid attachment keys at t = 0 — the only timelines in the rig without a key at the loop
end. Every bone timeline gets 0, on all five loops.

**f. LANCZOS threw an invisible alpha skirt past the silhouette.** Downsampling the 8× render
16 : 1 with Lanczos rings ~1.8 board px beyond the true edge, so the sheet's measured bottom sat
well below the geometry's. The sheets are resampled with **BOX (area average)**, which is the true
coverage and has no negative lobes, and the sheet edge is the geometry's edge again. With a
clearance of half a board pixel this is not cosmetic: under Lanczos `idle` would read as touching
the lane. Recorded here because it will bite the other five rigs.

## 7. Atlas

`atlas/cyan.png` + `cyan.atlas`, hand-packed (libgdx shelf pack, 2 px gutter), **256 × 128**,
10 regions, images resampled to 1 : 1 rig px = **2× board** (body 90 × 68). Render-proved:
`atlas/_atlas-check-front.png` is the setup pose rendered *through the atlas* and is
geometrically identical to the loose-image render. It is softer, and it shows the §6a low-scale
seam ghost, because a 2× atlas is 9.6× smaller than the tile the sheets are rendered from —
**the sheets are built from the loose full-resolution images, not from the atlas**, and that is
deliberate.

## 8. Reproducing

```
python output/spine-s41/cyan/_build.py          # reads ../cast-config.json, writes cyan.json
spine_load(reload:true)  spine_validate         # -> ok, 0 errors 0 warnings
spine_close_loop  idle move move-front move-back power     # -> 2 keys each, all eyelid attachment
# then per (anim, skin), 14 of these + 1 setup frame:
spine_render_sequence(file, animation, skin, fps=<table §2>, duration=<clip>, scale=8,
                      width=960, height=960, fitSetupPose=true,
                      outDir=_seq/<anim>-<skin>)
#   idle    x front side back            fps 12  duration 1.0
#   move    x side                       fps 20  duration 0.8   -> sheets/move-side.png
#   move-front x front                   fps 20  duration 0.8   -> sheets/move-front.png
#   move-back  x back                    fps 20  duration 0.8   -> sheets/move-back.png
#   power   x front side back            fps 30  duration 0.4
#   turn    x front side back            fps 25  duration 0.12
#   blink   x front side                 fps 25  duration 0.12
spine_render_frame(scale=1/S=9.611, 1000x1000) -> _setup-tilescale.png   # the IoU plate
python output/spine-s41/cyan/_deliver.py        # sheets, gifs, silhouettes, eyes, IoU
python output/spine-s41/cyan/_measure.py        # the 8x clearance / width / top table

```
`fitSetupPose` + explicit `width`/`height`/`scale` pins one camera on the setup-pose bounds for
every clip and every skin; the root pixel is then derived analytically from those bounds and
verified against the rendered alpha bbox to **0.8 device px at 8× = 0.1 rig px**.

## 9. Files

```
cyan.json                          Spine 4.2.43 skeleton — the source of truth
images/*.png                       10 tight-cropped parts (copies; parts/ untouched)
                                   body.png is the ONE body variable (see §6b)
atlas/cyan.{png,atlas}             2x atlas, hand-packed, render-proved
atlas/_atlas-check-front.png       the proof
sheets/<name>.png                  14 sheets, 60x56 cells, root (30,52)
                                   move-side / move-front / move-back name the SHEET;
                                   sheets.json records which ANIMATION made each
sheets/sheets.json                 anim / skin / cells / fps / loop / cell / root / width /
                                   below-ground / clearance / nothing_below_ground
eyes-setup.json                    eye + mouth boxes, rig px and board px, all skins
setup-vs-tile.png/.json            IoU 0.99840
silhouette-idle-{front,side,back}-32px.png
idle-front-45px.gif  idle-side-45px.gif  idle-front-90px.gif
move-ruler-2tiles.gif  power-45px.gif  blink-45px.gif   (blink shows idle -> blink -> idle)
images/body-orig.png               the pre-inpaint body cut, kept
../cast-config.json                every number in this rig; ../README-CAST-CONFIG.md is its schema
_build.py _deliver.py _measure.py  the reproducible build
_chk-*.png _lane.png _setup-*.png  working checks (incl. _chk-back-v3.png, the 4x back contact)
```
