# THIEF · Spine S40 rig

Built 2026-09-09 against `docs/RIG-S40-BRIEF.md` and `docs/SPINE-S40-RECIPE.md`.
Nothing in `assets/`, `js/`, `output/cast-s40/` or any other figure's folder was touched.

Deliverable format is the recipe's: **Spine 4.2.43 skeleton JSON + a hand-packed 2× atlas +
render sheets.** There is no `.spine` project — the Trial CLI on this machine cannot make one.

---

## 1. RELABELS — the segmenter's part names vs what the pixels actually are

Every part of every view was opened at 3–8× over the assembled art before it was boned.
Eight of the input names are wrong. What the rig calls them:

| view | input name | what it actually is | rig slot | bone |
|---|---|---|---|---|
| front | `hood` (101×71) | hood **welded to the cloak** | **split** → `hood` + `cape` | head / cape |
| front | `leg-L` (77×32) | the whole lower body — both legs, trousers, belt, cloak's left lower edge | `hip` | hip |
| front | `mouth` (49×20) | the hood's inner brim + the left ear tip. **Not a mouth** | `collar` | head |
| front | `cape` (33×9) | a teal sash band across the torso | `sash` | torso |
| front | `body` (8×17) | a sliver of the right sleeve cuff | `arm-R-cuff` | arm-R |
| front | `pouch` (42×32) | the cream neck scarf + the amber coin pendant | `pouch` | pouch |
| front | `head` (34×47) | the face — and the **mouth is painted into it** | `face` | head |
| side | `hood` (102×71) | hood welded to the cloak | **split** → `hood` + `cape` | head / cape |
| side | `arm-L` (47×20) | the long tan **ear** sweeping left. Not an arm | `ear` | ear |
| side | `body` (40×24) | the hip/torso mass | `hip` | hip |
| side | `cape` (29×11) | the trailing cape tip | `cape-tip` | cape |
| back | `head` (38×17) | a tan patch at the back of the head — the **ear** from behind | `ear` | ear |
| back | `arm-L` (41×27) | the **satchel** on his back with its strap. Not an arm | `pouch` | pouch |

Two further front parts were **recovered from the residual** (figure alpha minus every part,
dilated 1 px; the `C/residual` route the input pipeline already uses, arithmetic only, no
generation): the left tan **ear** (40×22, 4.9 % of the figure) and a lower-left **cape-tip**
fragment (16×18). Without them the front skin was missing the ear sweep that reads at 32 px.
Front coverage 79.7 % → 87.2 %.

### The hood/cape split — why, and how the seam is hidden
Tim's §3 asks for a head that bounces 6 board px **and** a cape that flutters one frame behind.
On front and side those are the same welded PNG, so one of the two is impossible without a cut.
The hood mask's own row profile has a waist at root y ≈ 45–48 (25–27 px wide, vs 40–60 above and
below) — that is the shoulder line. The cut is there:

* `hood` = hood pixels with root y ≥ 38 (extends **8 px below the cut**), drawn on top, on `head`
* `cape` = hood pixels with root y ≤ 46, on `cape`

The 8 px overlap is larger than any head-relative motion in any clip (max 4 rig px in `walk`), so
the seam never opens. It is also why the walk's 6-board-px head bounce is **split across three
bones** — body +4, torso +4, head +4 rig px — instead of 12 px on the head alone: the feet then
only leave the ground by 2 board px and the head-vs-cape relative motion stays inside the overlap.

---

## 2. Skeleton

`thief.json` — Spine 4.2.43, 13 bones, 16 slots, 3 skins (`front` / `side` / `back`), default skin
empty. `spine_validate` clean.

```
root (0,0)          ground line, mid-figure — the engine's only anchor
└ body (0,0)        ALL squash lives here, AT THE GROUND (the Blob trick)
  ├ hip   (0,26)    lower body
  │  ├ leg-L (-8,20)
  │  └ leg-R (10,18)
  └ torso (0,42)
     ├ cape  (0,46)   ← the cloak; lags
     ├ pouch (10,45)  ← scarf+coin / back satchel; swings after
     ├ arm-L (-10,36)
     ├ arm-R (38,46)
     └ head  (2,50)   ← bounces; carries hood, collar, face, mouth
        ├ eyes (10,60)
        └ ear  (0,58) ← lags
```

Draw order, bottom → top:
`cape · cape-tip · ear · leg-L · leg-R · hip · arm-L · sash · pouch · hood · collar · face · mouth · eyes · arm-R · arm-R-cuff`

Setup pose 100 rig px tall (99 px of alpha, root at y 0). Scale 1.0; board scale is a **render**
parameter (0.5), never a rig scale. `eyes-closed` is the second attachment on the `eyes` slot and
exists only for `hit` and `down` — **the thief has no `blink` animation** (S38 ruling).

**Setup-pose proof.** The rig's setup pose was composited from the attachment geometry and diffed
against the untouched `output/cast-s40/thief/<view>/assembled.png`:

| skin | rig px | art px | IoU | colour diff on overlap | rig pixels outside the art |
|---|---|---|---|---|---|
| front | 6883 | 7891 | 0.872 | **0.00** | **0.00 %** |
| side | 6018 | 7299 | 0.825 | **0.00** | **0.00 %** |
| back | 5681 | 6468 | 0.878 | **0.00** | **0.00 %** |

Every pixel the rig draws is the art's own pixel at the art's own place, so the bone positions,
attachment offsets and draw order are right, not merely plausible. The missing 12–18 % is the
inter-part shading the segmenter never assigned to any part.

---

## 3. Animations — the contract, as built

Exact contract names, nothing else. No `blink`, no `power`, no `spot`, no `plant`.
No colour, alpha or tint keys anywhere — tint, lava bounce and shadow stay engine layers.
Every clip starts and ends at the idle mean pose (= the setup pose), so any clip can follow any
other with no pop.

| anim | loop | duration | cells | sheet fps | content |
|---|---|---|---|---|---|
| `idle` | yes | **1.000 s** | 12 | 12 | calm breath: body scale 0.988/1.022 ↔ 1.012/0.978, one cycle. Head, cape, ear, pouch and arms all peak **later** than the body (0.30 → 0.42 s) — the lag is a time-warp, not a phase offset, so **t = 0 is exactly the mean pose**. Pouch swings furthest and last (±4.5°). |
| `walk` | yes | **0.400 s** | 12 | 30 | 4 steps. Head rises 12 rig px = **6 board px** (body +4, torso +4, head +4, each lagging the last). Legs ±14° with a +4.5 px foot lift on the swing. Cape ±7° and ear ±9° one 30 fps cell behind the body. **ZERO root translation.** |
| `turn` | no | 0.120 s | 3 | 25 | scaleX 0.90 / scaleY 1.08 at the midpoint, cape and ear whip −6°/−8°. |
| `eat` | no | 0.150 s | 6 | 40 | head dips 3.5 px and tips −6°, head squashes 1.05/0.93, eyes squint to 0.78, pouch swings. First == last == idle mean pose, so it loops at 6×/s with no pop. **The thief has no separate mouth part on the front skin** — the smile is painted into `face` — so the bite is a head-dip + squash, not a mouth open. Recorded, not faked. |
| `hit` | no | 0.400 s | 12 | 30 | flat squash 1.18/0.80 at 60 ms, rebound 0.94/1.06, settle. `eyes` → `eyes-closed` for 300 ms. Arms and cape whip and recover. |
| `down` | no | **1.100 s** | 22 | 20 | 0.00–0.80 s knock-out (a stretch, then a **pancake** 1.22/0.55 → 1.16/0.60 held, arms out, eyes closed) then scale → 0; **0.80–1.10 s is the respawn pop** (0 → 1.10 → 1.00). The pop is at the **end of the same clip** — there is no separate `respawn` animation, the contract name `down` covers both. The knock-out is a squash and **not a rotation**: rotating the rig about a ground root puts pixels below the ground line. |
| `cheer` | no | 0.600 s | 18 | 30 | crouch (scaleY 0.86, no downward translation), jump to +26 rig px with both arms up (±~50°), then **two landing bounces** (+9, +3). Cape, ear and pouch swing through all of it. |

### Sheet fps is per-clip, and deliberate
The brief says 12 fps. That is right for `idle` (a 1 Hz breath) and wrong for everything faster:
`walk` steps at 10 Hz, `eat` lasts 150 ms. Cell counts are chosen as **an integer count at ≥ 2×
the fastest oscillation**, and the real rate is recorded per sheet in `sheets/sheets.json`
(`sheet_fps`). 24 fps was not used for `walk` because 0.4 s × 24 = 9.6 is not an integer; 30 fps
gives exactly 12 cells at 3× the step rate.

### The walk carries NO translation
The rig never moves the root. **The engine moves it,** and one `walk` loop is defined to be
**exactly 2 tiles = 55 board px = 110 rig units**, so the engine sets
`trackTime = distanceTravelled / (2 tiles) × 0.4 s`. Proof from pixels, not from the keys —
`walk-ruler-2tiles.gif` measured frame by frame:

| frame | cycles elapsed | figure centre (board px) | marker |
|---|---|---|---|
| 0 | 0 | 27.5 | 1 tile |
| 12 | 1.00 | 82.0 | 2 tiles later, at 82.5 |
| 23 | 1.92 | 132.5 | expected 132.9 |

---

## 4. Measured numbers — all re-derived from rendered pixels

Tiles are board tiles (27.5 board px = 55 rig px). Idle limit 2.5 tiles, any-clip limit 3 tiles.

| sheet | cells | fps | max width (rig px) | tiles | max top (rig px) | min y (rig px) |
|---|---|---|---|---|---|---|
| idle-front | 12 | 12 | 129.0 | **2.345** | 103 | −1 |
| idle-side | 12 | 12 | 117.0 | 2.127 | 103 | 0 |
| idle-back | 12 | 12 | 107.0 | 1.945 | 103 | 0 |
| walk-front | 12 | 30 | 129.0 | 2.345 | 110 | −1 |
| walk-side | 12 | 30 | 116.0 | 2.109 | 110 | 0 |
| walk-back | 12 | 30 | 106.0 | 1.927 | 110 | −1 |
| turn-front / side / back | 3 | 25 | 128 / 115 / 106 | 2.327 / 2.091 / 1.927 | 105 | −1 / 0 / −1 |
| eat-front / side / back | 6 | 40 | 131 / 123 / 106 | 2.382 / 2.236 / 1.927 | 99 | 0 / +1 / 0 |
| hit-front / side / back | 12 | 30 | 147 / 141 / 124 | **2.673** / 2.564 / 2.255 | 105 | −1 / 0 / −1 |
| down-front / side / back | 22 | 20 | 141 / 143 / 126 | 2.564 / **2.600** / 2.291 | 112 | 0 |
| cheer-front / side / back | 18 | 30 | 140 / 127 / 117 | 2.545 / 2.309 / 2.127 | 137 | −1 / 0 / −1 |

* **idle width ≤ 2.5 tiles** — worst 2.345 (front). PASS, 0.155 tiles of headroom.
* **any excursion ≤ 3 tiles** — worst 2.673 (`hit`, front). PASS.
* **below the ground line** — the widest reading is **−1 rig px = −0.5 board px**, on 9 of 21
  sheets. It is not rig content: the geometric setup bbox is y0 = 0.0 exactly on all three skins,
  and no clip applies a negative translation or a rotation that dips (both cases that did were
  found and removed — see §5). It is the software rasteriser's half-pixel edge row where the art
  sits exactly on y = 0 at a non-integer scale factor. **On the delivered board-scale sheets the
  check is exact: each cell keeps 4 rows under the root, and across all 21 sheets there are
  0 pixels with alpha ≥ 32 in them** (max alpha seen below the line: 5/255).
* **figure height** 99 rig px at rest (49–50 board px), 137 rig px at the top of `cheer`.
* **silhouette at 32 px** — `silhouette-idle-{front,side,back}-32px.png`, 12 frames each, black on
  white. Front and side read as a hooded figure with a pointed hood, a cape sweep and legs; back
  reads as the same hood over a cloak bell with two feet. **36/36 frames pass.**

### Eye boxes (`eyes-setup.json`) — setup pose, origin = root, y up

| skin | attachment | rig px x, y_top, w×h | board px x, y_top, w×h |
|---|---|---|---|
| front | eyes-open | 19.0, 67.0, 26×14 | 9.5, 33.5, 13.0×7.0 |
| front | eyes-closed | 19.0, 69.0, 26×16 | 9.5, 34.5, 13.0×8.0 |
| side | eyes-open | 39.5, 67.0, 8×14 | 19.75, 33.5, 4.0×7.0 |
| side | eyes-closed | 39.5, 68.0, 8×15 | 19.75, 34.0, 4.0×7.5 |
| back | — | none — no eyes visible from this view | — |

Front and side `eyes-open` match `output/cast-s40/thief/eyes.json` **exactly**, which is the
cross-check that the coordinate conversion is right. Note these are single-eye boxes on the side
skin and a two-eye box on the front, as the art has them. The hit-visible and camera gates can be
re-measured against these.

---

## 5. What did not work

1. **`spine_oscillate`'s `phase` breaks "t = 0 is the mean pose".** A phase-shifted sine starts at
   a non-zero value, so the first idle build had the cape at −2.4°, the pouch at −3.9° and the head
   at −1.3 px at t = 0 — first == last, but t = 0 was not the reduced-motion frame. Rebuilt with
   **time-warped keys** instead: every timeline is 0 at t = 0 and t = 1 and its peaks are pushed
   later (body 0.25/0.75, head 0.35, cape 0.35, pouch 0.40, ear 0.42). `spine_close_loop` reports
   **0 keys added** on both `idle` and `walk`, which is the test that this is right.
2. **Two clips put real pixels below the ground line, and both were rig errors, not fringe.**
   `walk` read −5 rig px: rotating `hip` ±1.8° swings the front hip mass's far corner (42 px off
   the bone axis, bottom edge at y = 0) below zero, and rotating the legs ±14° about a bone 17 px
   above a 11 px boot drops the toe 2.6 px. Fixed by deleting the hip rotation (the torso's ±2.5°
   already carries the sway) and adding a +4.5 px foot lift at the leg-rotation extremes — which is
   what a swing phase should do anyway. `cheer` read −4 rig px from a literal `translateY −3`
   crouch; the crouch is now scaleY 0.86 only.
3. **`spine_rig_from_parts` was not used at all.** Gotcha A says it drops x/y; since every
   attachment had to be authored with `spine_add_region` anyway, the bones and slots were added
   explicitly, which also let the draw order be built in one pass.
4. **A naive atlas edge-extrude made things worse.** Pasting the whole region 1 px in each
   direction paints a halo of the region's own opaque colour around it; the atlas render then had
   a dark outline and 2140 differing pixels. Reverted to a plain 4 px transparent gutter.
5. **`spine_set_keys` does not clear a timeline.** Writing keys at t = 0 and t = 0.4 left the old
   0.1/0.2/0.3 keys in place; `spine_delete_keys` with a `timeline` and no `times` is what removes
   a timeline.
6. **`assembled.png` is not on the 256 canvas.** It is a tight crop of the figure, so it has to be
   placed at the derived offset (front 64,124 · side 70,124 · back 74,124, i.e. root at the crop's
   bottom-centre) before any diff against `parts.json` coordinates. The first overlay pass drew
   nothing because of this.
7. **Side view has no arm at all.** SAM never found one and the residual split assigned the only
   candidate to the ear. In profile the arm is inside the cloak, so nothing is drawn and nothing is
   faked; `arm-L`/`arm-R` are simply absent from the `side` skin, and the arm timelines are
   harmless no-ops there.

## 6. Open for Tim

* The `eat` bite has **no mouth to open** on the front skin (the smile is painted into the face).
  It reads as a head-dip + squash + eye-squint. If he wants a real chomp, the face needs a mouth
  cut out of it — one hand mask, no generation.
* `cheer` reaches **137 rig px = 68.5 board px = 2.5 tiles tall.** Nothing caps height, but it is
  worth a look on the real board next to the ghost house.
* The knock-out is a pancake, not a fall-over, because a rotation about a ground root cannot stay
  above the ground line. If he wants him to topple, the root has to leave the ground line and the
  engine has to know it.

---

## 7. Files

```
output/spine-s40/thief/
  thief.json                        Spine 4.2.43 skeleton — the source of truth
  atlas/thief.png, thief.atlas      2x atlas, hand-packed (33 regions, 512x128), render-proved:
                                    max channel diff 5/255 on <=32 of ~15,000 px vs the loose render
  images/{front,side,back}/*.png    33 loose 2x parts (copies + the hood split + the two residual
                                    parts; output/cast-s40 originals untouched)
  sheets/<anim>-<skin>.png          21 transparent engine sheets, board scale, 79x74 cells,
                                    root at (39,69), 4 rows kept under the ground line
  sheets/sheets.json                per sheet: frames, loop, loop_seconds, sheet_fps, cell,
                                    root_in_cell, max width (rig/board/tiles), max top, min y
  eyes-setup.json                   eye boxes, rig px and board px
  idle-front-50px.gif  idle-side-50px.gif  idle-front-100px.gif
  cheer-50px.gif  eat-50px.gif                          all on the lane colour rgb(58,25,54)
  walk-ruler-2tiles.gif             2 cycles over a 27.5 px tile ruler, marks at 1/3/5 tiles
  silhouette-idle-{front,side,back}-32px.png            12 frames each, black on white
  _rigmath.py                       bone worlds + setup bbox + setup composite (the root pin)
  _build_sheets.py _build_extras.py _pack_atlas.py      regenerate everything above
  _slotmap.json                     slot -> source part + derived coordinates
  _setup-*.png _check-front3x.png _atlas-check-*.png _loose-check-*.png _qc-ruler.png   checks
```

`_build_sheets.py` needs the 21 sequences under `_seq/` (deleted after the build, 4.4 MB);
re-render them with `spine_render_sequence` at `scale 1, padding 6` and the fps in the table above.
