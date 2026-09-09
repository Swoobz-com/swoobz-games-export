# SPINE S40 · the rig recipe — written on BLOB, the pathfinder

Written 2026-09-09 against `docs/RIG-S40-BRIEF.md` §1–§5 and `docs/CAST-S40-PARTS.md`.
Blob is the only figure the segmenter delivered rig-ready, so it went first and this file is what
the other five rigs follow. Nothing in `assets/`, `js/` or `output/cast-s40/` was touched.

Deliverable: `output/spine-s40/blob/`.

---

## 1. Environment — what the TRIAL build can and cannot do

`spine_env` → `C:\Program Files\Spine Trial\SpineTrial.com`, launcher 4.3.06, `SPINE_VERSION=4.3.XX`.

| tool | result |
|---|---|
| `spine_cli_find` | **works** — reports the launcher version, exit 0 |
| `spine_cli_import` (json → .spine) | **DOES NOT WORK.** The trial ignores `--update 4.2.43`, downloads and starts the 4.3.26 **GUI**, and never returns. Killed at the 180 s timeout. There is no `.spine` project in the deliverable and there cannot be one from this machine. |
| `spine_cli_export` | not reachable — it needs a project the CLI can open, and the same GUI-launch behaviour applies |
| `spine_cli_pack` | **fails immediately**: `ERROR: Missing value for command line parameter: --pack`. The MCP emits the 4.2-era `--pack` with no value; 4.3's CLI wants a value. Not a licence problem, an argument-shape problem — but not usable as shipped. |
| everything else (`spine_new`, `spine_add_*`, `spine_rig_from_parts`, `spine_set_keys`, `spine_oscillate`, `spine_close_loop`, `spine_validate`, `spine_render_*`, `spine_save`) | **works, no licence needed** — the MCP owns its own skeleton JSON model and a software rasteriser |

**Consequence, and it is the plan of record for all six:** the deliverable is
**skeleton JSON (Spine 4.2.43 format) + a hand-built 2× atlas + render sheets.** No `.spine` project.
The atlas is written by a 25-line PIL shelf packer into libgdx format and **proved by rendering the
rig through it** (`spine_render_frame` with `atlas:` → identical to the loose-image render,
`_atlas-check-front.png`). The parts folder + `parts.json` stays the atlas source of truth.

---

## 2. Coordinates — the conversion that actually matters

`parts.json` gives, per part, `x,y` = **top-left in ROOT coordinates, y UP-positive**, plus
`pivot` = the part's **centre** in the same frame. Spine's y is up too, so there is no flip:

* **Spine world (0,0) = the parts.json root** = ground line, mid-figure. Nothing else to convert.
* A part's Spine **attachment x/y = pivot − (its bone's world position)**.
* Setup-pose scale = **1.0**. The parts are already at 2× (figure 100 px tall, warden 128), which is
  the rig size the brief asks for. Board scale is a **render** parameter (`scale: 0.5`), never a rig scale.
* Board arithmetic: 1 rig unit = 0.5 board px; 1 tile = 27.5 board px = 55 rig units.

### Bone plan (Blob — no limbs, everything is body squash)

```
root (0,0)  ground line, mid-figure — the engine's only anchor
└ body (0,0)      ← ALL squash lives here. Bone AT THE GROUND so scaleY keeps the feet planted
  └ face (0,60)   ← carries the mouth; inherits the squash, so the face squashes with the body
    ├ cheeks (0,0)   ← own bone purely so the cheeks can LAG the body wobble
    └ eyes (0,11)    ← own bone purely so `power` can widen the eyes without touching the mouth
```

Putting `body` at the ground (not at the body's centre) is the whole trick: squash never lifts the
figure off the floor and never pushes it under it. **Every other figure should do the same** — the
hip/root bone sits on the ground line and the squash bone is its first child at (0,0).

---

## 3. The exact tool sequence that worked

```
spine_new(file, imagesPath "./images/", spineVersion "4.2.43", fps 30)
spine_add_bone  × 4      body → face → cheeks, eyes      (explicit, BEFORE any parts)
spine_rig_from_parts(parts=[…], createBone:false, bone:<existing>)   → creates SLOTS in draw order
spine_remove_attachment × 5   (strip the default skin — see gotcha A)
spine_add_skin  front / side / back
spine_add_region × 13     per skin, name = placeholder, path = "<view>/<part>"
spine_update_slot         set each slot's setup attachment (see gotcha B)
spine_set_draw_order      body, cheek-L, cheek-R, mouth, eyes
spine_validate → ok       spine_summary → printed       spine_save
spine_create_animation × 5   idle blink walk turn power
spine_oscillate / spine_set_keys / spine_close_loop
spine_render_sequence → compose sheets in PIL (see gotcha C)
spine_render_gif      → the review GIFs
```

### Gotcha A — `spine_rig_from_parts` SILENTLY DROPS x/y
Passing `x`/`y` with `createBone:false` produced attachments with **no offset at all** (every part
stacked on its bone origin). The tool is only reliable for creating **bones, slots and draw order**.
**Author every attachment with `spine_add_region`,** which does honour x/y. This cost the first round.

### Gotcha B — `spine_remove_attachment` also clears the SLOT's setup attachment
Removing the side-skin `cheek-L` cleared `slots[cheek-L].attachment` for the whole skeleton, so the
front skin then rendered with no cheeks and no mouth. **After any removal, re-assert every slot's
setup attachment with `spine_update_slot`, then re-read `spine_summary`.**

### Gotcha C — `spine_render_sheet` bakes a grey CELL BORDER into the image
Even with `labels:false` and a transparent background, every cell carries a
`rgba(128,128,128,102)` frame, so the alpha bbox is the full cell and the sheet is useless as an
engine sprite. `spine_render_sheet` is a **review** tool. Its `labels` also defaults to **on**.
**Engine sheets are built from `spine_render_sequence` + PIL**, which also lets you pin the root to a
fixed cell pixel — see gotcha D.

### Gotcha D — the render camera re-fits per animation AND per skin
`scale:` is a fixed zoom but the camera still **centres on that animation's bounds**, so the root
lands on a different pixel in every sequence. Fix without guessing: **frame 0 of every animation is
the setup pose** (the brief's "t = 0 is the mean pose" guarantees it), so measure frame 0's alpha
bbox, compare it against the setup-pose alpha bbox computed in rig units from the part PNGs, and the
root pixel falls out exactly. Then composite every frame at a fixed cell root.
Blob's cells: **96 × 80, root at (48, 72)**.

### Gotcha E — attachment keys, not slot alpha, for the blink
`blink` is one `attachment` timeline on the `eyes` slot: `t=0 → eyes-closed`, `t=0.12 → eyes-open`.
Track 1, one shot. On a skin whose `eyes` slot has no attachments (side, back) the key is a harmless
no-op — no error, nothing drawn. That is the wanted behaviour for a face-less view.

### Gotcha F — 12 fps cannot carry a fast oscillation
The brief asks for 12 fps sheets. That is right for `idle` (1 Hz wobble, 12 cells) and wrong for
anything faster: Blob's walk is 4 wobbles per 0.5 s = 8 Hz, its power tremble is 10 Hz. Sampled at
12 fps they alias into a stutter. **Cell count is chosen per animation as at least 2× the fastest
oscillation**, and the real rate is recorded in `sheets/sheets.json` (`sheet_fps`). The deviation
from the literal "12 fps" is deliberate and documented, not an oversight.

---

## 4. Blob's animation contract as built

| anim | loop | duration | cells | sheet fps | content |
|---|---|---|---|---|---|
| `idle` | yes | **1.000 s** | 12 | 12 | body scale sine 1.05/0.95 ↔ 0.95/1.05, one cycle; cheeks lag ±1.6 rig px, zero at t=0; mouth never keyed (always open) |
| `blink` | no (track 1) | 0.120 s | 3 | 25 | `eyes` attachment → `eyes-closed` for 120 ms → `eyes-open` |
| `walk` | yes | 0.500 s nominal | 12 | 24 | 4 schuif-wobbles: body scale ±0.06 at 0.125 s, body translateX ±3 in phase, body rotate ±1.6°, face counter-rotate ∓1.0°. **ZERO root translation** |
| `turn` | no | 0.120 s | 3 | 25 | one squash, scaleX 0.90 / scaleY 1.08 at the midpoint, back to 1/1 |
| `power` | yes | 0.400 s | 12 | 30 | 10 Hz tremble on translateX (±1.6, irregular) plus ±0.025 scale; `eyes` bone held at 1.25. **No colour keys** — tint stays an engine layer |

`hit`, `eat`, `down`, `cheer` (thief) and `spot`, `plant` (warden) are deliberately **absent**.
`blink` ships for **front and side** (13 sheets in total); `back` has no face by design.

### The walk carries NO translation — say it out loud
The rig does not move the root. **The engine moves it**, and one `walk` loop is defined to equal
**exactly 2 tiles = 55 board px = 110 rig units**. So the engine sets
`trackTime = distanceTravelled / (2 tiles) × 0.5 s` (equivalently: cycle duration = the time to cross
2 tiles). Feet then cannot slide at any lane speed, which is what the brief's rule actually means for
a figure with no feet. Proof: `walk-ruler-2tiles.gif` — the blob advances between the cyan markers,
which stand exactly 2 tiles apart, in exactly one wobble cycle (4 wobbles), twice over.

---

## 5. Measured numbers (re-derived from the rendered pixels, not from the keys)

| check | limit | Blob |
|---|---|---|
| idle loop length | exactly 1.000 s | **1.000 s**, first frame == last frame (`spine_close_loop` added 0 keys → already closed) |
| idle width | ≤ 2.5 tiles | **2.400 tiles** (66 board px) front and back, **2.327** side |
| animation excursion | ≤ 3 tiles | **2.400 tiles** (walk, front and back); every other anim below it |
| below the ground line | none | **0 px on all 13 sheets** at the sprite threshold (alpha ≥ 32). `walk-side` carries a single row of **alpha-24** antialias fringe (9 % coverage, invisible); both columns are recorded in `sheets/sheets.json`. Geometry proof over the walk extremes (rotate ±1.6° × scale 1.06/0.94): minimum y = **+0.276 rig px** front/back, **+0.407** side |
| silhouette at 32 px | recognisable every frame | **all three pass**, 12/12 frames each. Front and back read as the wide two-nub blob; **side now reads as a right-facing blob** — nub arm behind, snout-and-brow profile forward, feet under it. It was a featureless egg before the side plate was regenerated |
| figure height | 50 board px | 50 at rest, 52–53 at stretch |

**Eye boxes** (`output/spine-s40/blob/eyes-setup.json`), setup pose, origin = root, y up:

| skin | attachment | rig px (2×) x, y_top, w×h | board px x, y_top, w×h |
|---|---|---|---|
| front | eyes-open | −19.0, 77.0, 37×12 | −9.5, 38.5, 18.5×6 |
| front | eyes-closed | −21.0, 79.0, 41×16 | −10.5, 39.5, 20.5×8 |
| side | eyes-open | **+5.5, 78.0, 31×11** | **+2.75, 39.0, 15.5×5.5** |
| side | eyes-closed | +3.5, 80.0, 35×15 | +1.75, 40.0, 17.5×7.5 |
| back | — | none | none |

Both front and side match `output/cast-s40/blob/eyes.json` exactly, which is the cross-check that the
coordinate conversion is right. All of `eyes.json` is now usable by the hit-visible and camera gates.

---

## 6. The defect found in the input, and its fix — read this before the other five

`docs/CAST-S40-PARTS.md` originally called blob "complete — body, cheeks, eyes-open, eyes-closed,
mouth all correct" on all three views. **It was true for front only.** The S39 side plate showed no
face at all, so the segmenter had nothing to cut: its `side/parts/eyes-open.png` was the two
**cheeks** (72 px wide), `cheek-L/R` were duplicates of those same cheeks, and `mouth.png` was a
shadow arc off the body's own shading. Wiring them double-drew the cheeks and painted a stray arc
across the belly, so the first build shipped a body-only side skin.

**Fixed 2026-09-09:** `output/cast-s40/blob/side/` was regenerated as a true 3/4-right view with a
face (`parts.json` carries `source: REGENERATED`), and the `side` skin was rebuilt against it — body,
cheek-L, cheek-R, mouth, eyes-open, eyes-closed, all six on the same slots as front. Blob now has a
face going down and a face going sideways, `blink` works on the side, and the side silhouette passes.

**The lesson for the other five, and it is the expensive one:** a parts manifest that says "complete"
is a claim, not evidence. **Open the PNGs.** Two of the six side parts were different crops of the
same cheeks and nothing in `parts.json` said so. The face pair test that found the front face cannot
tell you a view has no face — it hands you the two most face-shaped blobs it can find, and they
arrive looking like a valid manifest.

### The one-pixel trap the regenerated plate brought with it
The new side body's alpha reaches **rig y = 0** — its feet touch the ground line exactly — while the
front and back plates bottom out at **y = 1**. With the body bone at the ground, the walk lean then
rotates that bottom row a fraction of a pixel under the floor and the rasteriser smears an alpha-24
fringe one row below. Two changes closed it, and both belong in the recipe:

* the side `body` attachment is authored at **y = 50.5**, half a rig pixel up, so every view's
  baseline sits at the same height. It costs 0.25 board px of height, is invisible, and it stops the
  views hopping against each other on a turn;
* the walk lean came down from ±2.5° to **±1.6°** (face counter-lean ∓1.5° → ∓1.0°), which keeps the
  wobble and buys four times the ground clearance.

**Check every regenerated plate's bottom row against the views it will be intercut with.** A plate
whose baseline differs by one pixel from its siblings is a visible hop on turn, and a sub-pixel
ground violation under any rotation.

---

### Gotcha G (S41, cyan) — `spine_render_*` clips PER TRIANGLE, so a weighted mesh renders a 1-px transparent grid
`src/render.ts` runs `ctx.clip()` per triangle; two triangles sharing an edge each cover ~50 % of the boundary pixel and the
sprite gets a hole along every internal mesh edge — over a lane it reads as a grid of pinpricks, and it lands in the shipped
sheets. Supersampling does not remove it (the hole scales with the render). **Fix:** author the mesh as INDEPENDENT triangles,
each grown 0.25 rig px about its centroid in position AND uv, so neighbours overlap with matching texture. `output/spine-s41/cyan/_build.py`
does it; verified gone at 8×. Cost when discovered: 2 rounds.

### Gotcha H (S41, cyan) — the S40R tiles bake eye sockets + mouth cavity into the body layer
A cut can reassemble at IoU 1.0 and still not be rig-ready: any overlay that moves reveals the painted hole. "Side = slide the
face to the leading edge" is dead for this cast (it exposes a second pair of sockets); build side by dropping the far eye set.
Back shows socket domes unless the body PNG is inpainted (Tim's call, HANDOFF 🟪 SESSION 41 CLOSE §3).

### Gotcha I (S41, cyan) — a lean about the hem digs below the ground line
Rotate at mid-figure and add +2 rig px translateY while leaning; measure "below ground" on the rendered alpha of every sheet, never on the keys.

## 7. The checklist the other five rigs must pass

1. **Input gate first.** Open every part PNG of every view before rigging, and check each view's
   bottom row against its siblings. Blob cost one round because the input doc said "complete" and
   three side parts were duplicates of the cheeks, then a second because the regenerated replacement
   sat one pixel lower than front and back. For thief, nip, twitch and warden the doc already says the
   arms and the eyes are wrong — those need the hand mask first.
2. Bones: root at the ground line, mid-figure; the squash/hip bone is its first child **at (0,0)**;
   face-carrying parts hang off it so squash propagates; a separate bone for anything that must lag
   (cheeks, cape, pouch, antennae, lantern) or be scaled alone (eyes).
3. `spine_rig_from_parts` for bones/slots/draw order **only**; `spine_add_region` for every
   attachment, x/y = pivot − bone world position.
4. Three skins named exactly `front` / `side` / `back`; `side` is the right-facing art, the engine
   flips X for left. A view with no face gets **no** face attachments — never fall back to another
   view's art, and never leave anything in the `default` skin (it leaks as a fallback).
5. Re-assert every slot's setup attachment after any `spine_remove_attachment`; `spine_validate`
   clean and `spine_summary` printed before the first animation.
6. Animations, exact contract names, exact durations, `idle` exactly 1.000 s with **t = 0 at the mean
   pose** (it is the reduced-motion frame, the 13k pin frame, and the frame the sheet root is measured
   from). `spine_close_loop` must report **0 keys added** — if it adds keys, t=0 was not the mean pose.
7. No colour, alpha or tint keys anywhere. Tint, lava bounce and shadow are engine layers.
8. `walk` carries no root translation; the loop is declared = 2 tiles and the engine drives track time.
9. Measure, do not assert: max width per animation in tiles (idle ≤ 2.5, any anim ≤ 3), pixels below
   the ground line (must be 0), the 32 px silhouette strip for every idle frame, and the eye boxes
   from the setup pose in both rig px and board px.
10. Deliver: `<fig>.json` (4.2.43) · `atlas/<fig>.{png,atlas}` at 2×, **proved by rendering through
    it** · `sheets/<anim>-<skin>.png` + `sheets/sheets.json` (frames, loop seconds, sheet fps, cell,
    root in cell, max width, below-ground) · idle GIFs at 50 px and 100 px · a `walk-ruler-2tiles.gif`
    · the silhouette strips. No `.spine` project — the trial cannot make one.

---

## 8. Files

```
output/spine-s40/blob/
  blob.json                       Spine 4.2.43 skeleton — the source of truth
  atlas/blob.png, blob.atlas      2× atlas, hand-packed, render-verified
  images/{front,side,back}/*.png  loose parts (copies of output/cast-s40/blob/**, originals untouched)
  sheets/<anim>-<skin>.png        13 clean transparent sheets, 96×80 cells, root at (48,72)
                                  idle/walk/turn/power × front·side·back, plus blink × front·side
  sheets/sheets.json              per-sheet frames / loop seconds / sheet fps / root / width / below-ground
  eyes-setup.json                 eye boxes, rig px and board px, front and side
  idle-front-50px.gif  idle-side-50px.gif      board scale, on the lane colour
  idle-front-100px.gif idle-side-100px.gif     2x
  walk-ruler-2tiles.gif           the 2-tiles-per-cycle proof (side skin)
  silhouette-idle-{front,side,back}-32px.png   12 frames each, black on white
  _setup-*.png _check-*.png _atlas-check-{front,side}.png   working checks
```
