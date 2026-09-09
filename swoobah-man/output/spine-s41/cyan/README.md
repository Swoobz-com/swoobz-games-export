# SPINE S41 · CYAN — the pathfinder rig

Built 2026-09-09 against `docs/RIG-S41-BRIEF.md` (Tim's law) and `docs/SPINE-S40-RECIPE.md`.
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
| power ("bang") | `power-45px.gif` |
| blink | `blink-45px.gif` |
| setup pose against the S40R tile | `setup-vs-tile.png` (IoU printed on it) |
| the 32 px silhouette test, every idle frame | `silhouette-idle-{front,side,back}-32px.png` |

## 2. Numbers (measured off the shipped sheet pixels, not asserted)

| check | law | cyan |
|---|---|---|
| rig height | 90 rig px = 45 board px | **90.000** (rig y 6.000 → 96.000) |
| hover | 3 board px | **6.0 rig px = 3.0 board px**, `hover` bone setup y |
| idle loop | exactly 1.000 s | **1.000 s**, 12 cells @ 12 fps |
| loop closed | `spine_close_loop` adds 0 keys | **0 bone keys added** on `idle`, `move`, `power`. It adds 2 keys each time, and all six are redundant duplicates of the single `eyelid-L/R` *attachment* key — not a discontinuity |
| t = 0 is the mean pose | required | bob, wave, lid droop and mouth sigh are all `A·sin(2πt)`, zero at t=0; the three wave phases (+120°/0°/−120°) sum to zero at t=0 |
| bob (cyan = half height) | 1.5 board px | **3.0 rig px peak-to-peak = 1.5 board px** (±1.5 rig px). A full-height ghost is ±3.0 rig px |
| idle width | ≤ 2.5 tiles (137.5 rig px) | **46 board px = 1.673 tiles** |
| any animation width | ≤ 3 tiles | **1.673 tiles** (idle/turn/power); move 1.636 |
| below the ground line | none | **0 rows on all 14 sheets**, at alpha ≥ 32 *and* at alpha ≥ 1 |
| lowest excursion | — | idle rig y **2.65**, move **5.40**, power **4.15**, turn/blink **6.03** — all above 0 |
| setup vs tile | — | **IoU 0.99840** (alpha ≥ 32, bbox-aligned; the 3 board px hover is the intended offset and is taken out of the alignment) |
| 32 px silhouette | every idle frame recognisable | **36/36 pass** (12 front + 12 side + 12 back), all read as the bell with the wavy hem |
| eye slots vs `eyes.json` | exact | see §5 — the slots land **exactly on the parts.json cut boxes**; the residual is the documented eye-outline delta, and the **mouth matches `eyes.json` to 0.004 board px** |

### sheets

| sheet | cells | sheet fps | loop | why that fps |
|---|---|---|---|---|
| `idle-{front,side,back}` | 12 | 12 | yes | 1 Hz bob/wave; 12 fps is the brief's rate and is enough |
| `move-{front,side,back}` | 16 | 20 | yes | fastest oscillation is the wave at 3.75 Hz → needs ≥ 7.5 fps; 20 is comfortable |
| `power-{front,side,back}` | 12 | 30 | yes | 10 Hz tremble → needs ≥ 20 fps |
| `turn-{front,side,back}` | 3 | 25 | no | 0.12 s |
| `blink-{front,side}` | 3 | 25 | no (track 1) | 0.12 s, all three cells are the closed lid |

14 sheets. Cell **60 × 56 board px, root at (30, 52)** — the same camera for every clip and
every skin, so the engine can blit any cell at the same anchor. Row 52 **is the lane ground
line**; the ghost never draws below it. `sheets/sheets.json` carries all of this per sheet.

## 3. The rig

```
root (0,0)            the lane ground line, mid-figure — the engine's only anchor
└ hover (0,+6)        the 3 board px hover; carries the bob and the power tremble
  └ lean (0,+45)      rotation pivot at MID-FIGURE (see §6), keyed only in `move`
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

**The bottom-wave is a weighted MESH**, not strips — `spine_add_mesh` exists and Spine 4.2
weighted vertices are supported by the MCP's runtime. A 12 × 6 grid over the wave image,
each vertex blended between `wave-root` (weight 1 at the top edge, smoothstepped to 0 at
the hem) and a linear tent over `wave-1/2/3` in x. The top row is 100 % `wave-root`, so the
seam with the body can never open; the hem gets the full ±2 rig px of the control bones,
which is the curtain. One full wave per idle loop.

Draw order (bottom → top): `body, bottom-wave, eye-L, eye-R, pupil-L, pupil-R, mouth,
highlight, eyelid-L, eyelid-R`. Eyelids are **hidden in setup** (`gate.json`'s contract) and
turned on by the animations that use them.

## 4. Skins

* **`front`** — all ten parts, the tile as cut.
* **`side`** — see §6: the face is **not** shifted. The far eye set (`eye-L`, `pupil-L`,
  `eyelid-L`) is dropped so the body's own painted socket reads as the far side of the head;
  `pupil-R` is driven +2.5 rig px to the leading edge and the `highlight` +6. The engine
  flips X for left.
* **`back`** — `body` + `bottom-wave` + `highlight` only. No face.

## 5. Eye boxes (`eyes-setup.json`)

Front skin, setup pose, board px from the top-left of the 45 px figure box (the frame
`eyes.json` uses):

| box | rig (x, y_top, w, h) | board | `eyes.json` | delta |
|---|---|---|---|---|
| eye-L | −24.45, 79.35, 21.95, 14.88 | 10.25, 8.32, 10.98, 7.44 | 11.13, 9.36, 9.26, 5.83 | **−0.88, −1.04, +1.72, +1.61** |
| eye-R | +1.87, 79.35, 21.64, 14.88 | 23.41, 8.32, 10.82, 7.44 | 24.19, 9.36, 9.21, 5.83 | **−0.78, −1.04, +1.61, +1.61** |
| mouth | −5.00, 61.77, 10.09, 8.64 | 19.98, 17.12, 5.05, 4.32 | 19.98, 17.12, 5.05, 4.32 | **−0.003, −0.004, −0.004, −0.002** |

The mouth matching to three decimals is the proof the coordinate conversion is right.
The eye delta is **exactly** the delta `parts.json`/`gate.json` already record between the
cut box and `eyes.json`: the cut includes the eye outline, `eyes.json` is the bright sclera
only. The slots are on the cut boxes to the pixel; nothing moved.

## 6. What did not work, and what it cost

**a. `spine_render_*` leaves an anti-aliased hole along every shared mesh edge.**
`src/render.ts` clips **per triangle** (`drawTriangle` → `ctx.clip()`), and its own comment
says the single-quad fast path exists to avoid "the anti-aliasing seam along the diagonal".
So two triangles sharing an edge each cover ~50 % of the boundary pixel and the sprite gets
a **1-px transparent grid** — visible as holes over the lane, and it lands in the shipped
sheets. Supersampling alone does not fix it (the hole scales with the render).
**Fix, and it belongs in the recipe:** author the mesh as **independent triangles**, each
grown 0.25 rig px about its centroid in **both position and uv**. Neighbours then overlap
with matching texture and no seam can open. Verified at 8× — the grid is gone. Cost: 2 rounds.

**b. The S40R tile bakes the eye SOCKETS and the mouth CAVITY into the `body` layer.**
This is the §7.1 defect class again: `parts.json`/`gate.json` say the cut is perfect (IoU 1.0,
max RGB diff 0) — and it is, *as a reassembly*. It is still not rig-ready, because the
overlays sit inside holes painted into the body. Consequences:
* the S38 recipe of "side = the face slid toward the leading edge" **cannot be used** — it
  exposes a second pair of sockets. Proven, then abandoned; `side` is now built by dropping
  the far eye set instead.
* `back` is body + wave + highlight and therefore still shows two socket domes and a small
  dark mouth spot. At 45 board px it reads as a smooth back of a head with two dimples and
  a ~2 px dot. **Acceptable, not clean.** A truly clean `back` (and a truly shifted `side`)
  needs a body layer with the sockets and mouth inpainted out — a fal edit on the body PNG
  under the brief's §0 IoU ≥ 0.98 gate. **That is a decision for Tim, and it applies to all
  five remaining ghosts**, so it is worth settling now.

**c. `move` carries a per-skin lean, and the contract has only one `move`.**
Tim's §3 wants a 6° lean into the direction of travel. Skins cannot change animations, so a
lean keyed on a bone applies to front, side and back alike. As built: **−6° (Spine + is CCW,
so negative leans toward +x) on the `lean` bone, in `move` only, and it plays on all three
skins.** On `side` it is the lean he asked for. On `front`/`back` the direction of travel is
into/out of the screen, which a Z rotation cannot express — there it reads as a hover-list.
If he wants front/back upright, the only fix is off-contract `move-front`/`move-back` clips;
say the word.
The lean also had a **ground-line cost**: rotating about the hem drops the outer hem corner
3.9 rig px below the floor. Two changes closed it — the `lean` bone sits at **mid-figure
(+45)**, not at the hem, and it carries a **+2.0 rig px translateY** while leaning. Measured
result: `move` bottoms out at rig y **5.40**, i.e. 5.4 rig px of clearance instead of −3.9.

**d. "the eyelids sink a bit further each loop" cannot be a per-loop accumulation** in a
1.000 s loop. Built as a sink *within* the loop: `lid scaleY = 0.50 + 0.10·sin(2πt)`, so
40–60 % closed, mean 0.50 at t = 0. It also means the eyelid attachments are **visible during
idle** (they are the droop) rather than only during `blink` — the brief's "blink = eyelid
visibility" still holds on track 1, where `blink` turns them on and drives scaleY to 1.0 for
120 ms. Setup pose still has them hidden, so `gate.json` and the IoU are unaffected.

**e. `spine_close_loop` adds 2 keys and that is fine.** They are duplicates of the eyelid
attachment key at t=0. Every bone timeline gets 0.

## 7. Atlas

`atlas/cyan.png` + `cyan.atlas`, hand-packed (libgdx shelf pack, 2 px gutter), **256 × 128**,
10 regions, images resampled to 1 : 1 rig px = **2× board** (body 90 × 68). Render-proved:
`atlas/_atlas-check-front.png` is the setup pose rendered *through the atlas* and is
geometrically identical to the loose-image render. It is softer, because a 2× atlas is 9.6×
smaller than the tile the sheets are rendered from — **the sheets are built from the loose
full-resolution images, not from the atlas**, and that is deliberate.

## 8. Reproducing

```
python output/spine-s41/cyan/_build.py          # writes cyan.json from parts.json
spine_load(reload:true)  spine_validate         # -> ok, 0 errors 0 warnings
# then per (anim, skin), 14 of these + 3 setup frames:
spine_render_sequence(file, animation, skin, fps=<table §2>, scale=8,
                      width=960, height=960, fitSetupPose=true,
                      outDir=_seq/<anim>-<skin>)
python output/spine-s41/cyan/_deliver.py        # sheets, gifs, silhouettes, eyes, IoU
```
`fitSetupPose` + explicit `width`/`height`/`scale` pins one camera on the setup-pose bounds
for every clip and every skin; the root pixel is then derived analytically from those bounds
(verified against the rendered alpha bbox to **0.8 device px at 8× = 0.1 rig px**).

## 9. Files

```
cyan.json                          Spine 4.2.43 skeleton — the source of truth
images/*.png                       10 tight-cropped parts (copies; parts/ untouched)
atlas/cyan.{png,atlas}             2x atlas, hand-packed, render-proved
atlas/_atlas-check-front.png       the proof
sheets/<anim>-<skin>.png           14 sheets, 60x56 cells, root (30,52)
sheets/sheets.json                 cells / fps / loop / cell / root / width / below-ground
eyes-setup.json                    eye + mouth boxes, rig px and board px, all skins
setup-vs-tile.png/.json            IoU 0.99840
silhouette-idle-{front,side,back}-32px.png
idle-front-45px.gif  idle-side-45px.gif  idle-front-90px.gif
move-ruler-2tiles.gif  power-45px.gif  blink-45px.gif
_build.py _deliver.py _measure.py  the reproducible build
_chk-*.png _lane.png _setup-*.png  working checks
```
