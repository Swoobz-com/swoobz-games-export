# WARDEN · S40 Spine rig

Built 2026-09-09 against `docs/RIG-S40-BRIEF.md` (Tim's law) and `docs/SPINE-S40-RECIPE.md`
(the Blob pathfinder). Nothing in `assets/`, `js/`, `output/cast-s40/` or another figure's
folder was written.

Format of record, same as Blob: **skeleton JSON (Spine 4.2.43) + a hand-packed 2× atlas +
engine sheets**. No `.spine` project — the Trial CLI cannot make one (recipe §1).

---

## 1. The input was NOT rig-ready and was re-cut

`output/cast-s40/contact-warden.png` was read at 4× and every part overlaid on the figure at
4× before boning. **Almost every warden part label is wrong**, and front coverage was 51 %,
so a skin built from those parts would have rendered a hollow figure.

| segmenter label | what it actually is (front) |
|---|---|
| `head` 16×10 | the cheek/nose **skin patch** inside the helmet |
| `helmet` 91×40 | hat + brim + the shadow lobes beside the face (roughly right) |
| `armour` 95×75 | the shoulder **mantle plus both trouser strips** — one chunk, not armour |
| `leg-L` 22×23 | the **left gauntlet fist** (a hand, not a leg) |
| `leg-R` 21×19 | the **right gauntlet fist** |
| `arm-L/R` 7×13, 6×13 | 7-px **slivers** off the outer arm edge |
| `eyes-open` 38×17 | the two dark **shadow columns flanking the face** — not eyes |
| `eyes-closed` 42×21 | same region, dilated |
| `mouth` 8×1 | a 1-px line on the **gorget**, below the real mouth |
| `body` 18×11 | a scrap of coat **hem** |
| `lock` 10×14 | correct — the chest keyhole plate |
| `lantern` 13×10 | correct — the cyan lantern |

Side view: `helmet` = hat+face+shoulder, `leg-R` 63×61 = the whole **coat skirt**,
`leg-L` = a **foot**, `arm-L` = a **shoulder** chunk, `armour` = strap highlights.
Back view: `helmet` 97×40 = the **mantle**, not the hat (the hat crown is above it);
`leg-L` 21×15 = **both fists**; `leg-R` 20×18 sits behind the lantern.

**Second finding: the side plate faces LEFT.** §2 of the brief makes `side` the
right-facing art (the engine flips X for left). `docs/CAST-S40-PARTS.md` flags doze's side
as mirrored but not the warden's. The side view is therefore **mirrored** in
`tools/prep_images.py` (`MIRROR = {'side'}`) and the `side` skin faces right.

### The re-cut (`tools/prep_images.py`)

No part label is trusted. The rig parts are cut straight off the **approved
`assembled.png`** by geometry:

* `head` — the largest connected component above the collar cut (front 96, side 96, back 100
  rig px), plus a **6 rig px tab** that reaches below the cut and is hidden behind the body.
  That tab is what lets the helmet lift without opening a hole at the neck.
* `lantern` — the segmenter's lantern part, dilated 1 px (it is one of the two correct parts).
* `leg-L` / `leg-R` — the alpha below the coat hem, where the figure splits into two runs;
  split on the root midline (a centroid split merges both boots on the back view).
* `lock` — the segmenter's lock part (correct).
* `arm-L` / `arm-R` — the two gauntlet fists, taken from the mislabelled `leg-*` parts.
* `body` — everything else, in one piece.

**Proof, all three views: `overlap 0 · missing 0 · extra 0`, and re-compositing the pieces
at their recorded coordinates reproduces `assembled.png` with `alpha maxdiff 0` and
`rgb maxdiff 0` over every visible pixel.** The soft key feather (alpha 1–8) is handed to the
nearest piece so nothing is lost. Coverage is 100 % by construction, up from 51/86/71 %.

`rig-parts.json` records every piece's box, pivot and pixel count in root coordinates.

---

## 2. Skeleton — `warden.json`

13 bones, 9 slots, 3 skins (`front` / `side` / `back`, default skin empty), 128 px tall,
root on the ground line at mid-figure. `spine_validate` **ok, 0 errors, 0 warnings**.

```
root (0,0)                       the engine's only anchor, ground line
└ body (0,0)                     the whole-rig dip lives here: bone AT the ground, so a
  │                              scaleY squash never pushes the boots under the floor
  ├ torso (0,45)                 coat + arms; breathing and the plant sway
  │ ├ shoulders (0,80)           shoulders up/down
  │ │ └ head (0,96)              neck pivot, ON the collar cut line
  │ │   └ helmet (0,96)          carries the `head` attachment
  │ ├ lock (0,70)                chest plate
  │ ├ arm-L (-48,55) → lantern-L (-48,33)     pendulum child, slow lag
  │ └ arm-R (48,55)  → lantern-R (48,33)
  ├ leg-L (-25,14)
  └ leg-R (25,14)
```

Draw order, bottom→top: `head, leg-L, leg-R, body, lock, arm-L, arm-R, lantern, lantern-back`.
The head is **behind** the body so the collar covers the neck join.

**Why the arms hang off `torso`, not `shoulders`:** the fists are cut out of the sleeve, so
any motion of the fist relative to the sleeve opens a seam. On `torso` they scale and sway
with the sleeve and no seam is possible; the shoulders bone then only carries the head.

**Two lantern slots, not one.** He carries the lantern in the same hand, which is screen-left
in `front` and screen-right in `back`. One bone cannot pivot both correctly, so `lantern`
(bone `lantern-L`, front skin) and `lantern-back` (bone `lantern-R`, back skin) both exist and
are keyed with opposite signs. On the **side** skin the lantern is occluded by his body and is
correctly absent — the swing keys are a harmless no-op there, the same trick as Blob's blink.

### No eyes, no mouth — see `eyes-setup.json`

`eyes: none`. His eyes are two 1–2 px cyan glints deep in the hat-brim shadow; the audit's
verdict on the front `eyes-open` part was confirmed at 10× (`_face` crop): it is the **shadow
either side of his face**. The `mouth` part is a line on the gorget below the real mouth. All
three are dropped, there is no eye slot in any skin, and per §2 of the brief the warden gets
no `blink` — so nothing is lost. `eyes-setup.json` records the reason and gives the **head
box** in rig and board px as the substitute face anchor for the hit-visible/camera gates.

---

## 3. Animations — exact contract names

`idle · walk · turn · spot · plant`. No `blink`, `eat`, `hit`, `down`, `power`, `cheer`.
No colour, alpha or tint keys anywhere — tint, lava bounce and shadow stay engine layers.

| anim | loop | duration | cells | sheet fps | content |
|---|---|---|---|---|---|
| `idle` | yes | **1.000 s** | 12 | 12 | torso breathes (scaleY 1.028/0.986), helmet bobs ±2.2 rig px, **lantern swings a quarter-cycle late** (±9°). t=0 is the mean pose. Engine paces it at 0.55 Hz. |
| `walk` | yes | **0.900 s** | 18 | **20** | 4 steps; each step a **whole-rig dip** (body scaleY 0.9375 ⇒ the head drops exactly 8 rig px = 4 board px), body roll ±1.2°, helmet lags 1.2 px, boots lift 3 px alternately, lantern ±12°. **Zero root translation.** |
| `turn` | no | 0.120 s | 3 | 25 | one squash, body scaleX 0.92 / scaleY 1.06 at the midpoint |
| `spot` | no | 0.300 s | 9 | 30 | helmet up 3 px and cocked −3°, torso straightens (scaleY 1.04), lantern swings out to 18° and settles; ends exactly on the setup pose so it blends back to idle |
| `plant` | yes | **1.000 s** | 12 | 12 | the S38 search-breath: he stands heavy, the torso sways ±1.8° while the head turns ±2.5° and drifts ±2.5 px (the slow scan), lantern ±15° with a lag. **Authored as a 1.0 s loop so the engine paces it exactly like idle — at 0.55 Hz the lantern swings at 0.55 Hz, which is Tim's number.** |

`spine_close_loop` reported **0 keys added** on all three loops — t=0 was already the mean
pose. Proven in pixels: for `idle`, `walk` and `plant`, the frame at t=duration is
**byte-identical** to frame 0, and frame 0 is **byte-identical** to the setup-pose render.

**The walk carries no translation.** One `walk` loop is defined to equal **exactly 2 tiles =
55 board px = 110 rig units**, so the engine sets `trackTime = distance / (2 tiles) × 0.9 s`
and the feet cannot slide at any lane speed. `walk-ruler-2tiles.gif` is the proof: the cyan
markers stand exactly 55 board px apart and he crosses one gap per cycle, twice.

Deviation from the literal "12 fps" of §5, deliberate and per recipe gotcha F: `walk` runs 4
dips in 0.9 s = 4.44 Hz, which 12 fps aliases into a stutter, so it is sheeted at 20 fps;
`turn` and `spot` are short and get 25/30 fps. `sheet_fps` is recorded per sheet.

---

## 4. Measured — from the rendered pixels, not from the keys

| check | limit | warden |
|---|---|---|
| figure height | 64 board px (= 1.3 × 50) | **64** at rest (128 rig px) |
| idle width | ≤ 2.5 tiles | **2.218 tiles** front (61 board px), 2.182 back, 1.345 side |
| any animation width | ≤ 3 tiles | **2.291 tiles** (walk, front and back) |
| below the ground line | 0 px | **0 px on all 15 sheets** |
| walk dip | 4 board px | top of the figure runs **64 → 60 board px**, dip = **4** exactly |
| idle loop | exactly 1.000 s, first == last | **1.000 s**, first == last **byte-identical** |
| walk loop | 2 tiles per cycle | 0.900 s, **zero root translation**, 55 board px declared |
| 32 px silhouette | readable every idle frame | front and back **pass** (wide brim + heavy block), side **passes** (a hatted profile). 12/12 frames each. |
| atlas vs loose images | identical | 9 px of 22 040 differ by ≤ **2/255** — rasteriser edge sampling, not placement |

**The 1.3× is inside the envelope.** The warden is 1.3× the cast and still only 2.218 tiles
wide at idle against a 2.5-tile limit, and 2.291 against the 3-tile excursion limit.

---

## 5. How Tim checks it

1. `idle-front-64px.gif` and `idle-side-64px.gif` — board scale, on the lane colour. Does he
   breathe heavy and does the lantern swing *after* him?
2. `idle-front-128px.gif` — the same at 2×, for the shoulders/lantern detail.
3. `spot-64px.gif` — he sees the thief: helmet up, lantern out.
4. `plant-64px.gif` — the search-breath (play it slow; the engine runs it at 0.55 Hz).
5. `walk-ruler-2tiles.gif` — one cycle per marker gap = the feet never slide.
6. `silhouette-idle-*-32px.png` — still a warden as a black blob.
7. `_setup-{front,side,back}.png` — the setup pose per skin; the side now faces **right**.

## 6. Files

```
output/spine-s40/warden/
  warden.json                      Spine 4.2.43 skeleton — the source of truth
  atlas/warden.png, warden.atlas   2× hand-packed atlas (256×256, 19 regions), render-proved
  images/{front,side,back}/*.png   the 19 re-cut parts (cut from output/cast-s40, originals untouched)
  rig-parts.json                   every part's box / pivot / px in root coordinates
  sheets/<anim>-<skin>.png         15 clean transparent sheets, 96×80 cells, root at (48,74)
  sheets/sheets.json               frames / loop seconds / sheet fps / width in tiles / dip / below-ground
  eyes-setup.json                  eyes: none, with the reason and the head box instead
  idle-front-64px.gif  idle-side-64px.gif  idle-front-128px.gif
  spot-64px.gif  plant-64px.gif  walk-ruler-2tiles.gif
  silhouette-idle-{front,side,back}-32px.png
  _setup-*.png _atlas-check-front.png _loose-check-front.png _qc-*.png   working checks
  _seq/                            the raw render sequences the sheets were composed from
  tools/prep_images.py build_sheets.py build_proofs.py pack_atlas.py
```

## 7. What did not work

* **`spine_render_sheet` is unusable for engine sheets** (recipe gotcha C) — confirmed, not
  re-tested. Sheets are composed from `spine_render_sequence` + PIL.
* **The camera re-fits per animation.** Solved with `fitSetupPose: true` + a fixed `scale`,
  then verified: frame 0 of every sequence is byte-identical to the setup-pose render at the
  same settings, so one root pixel per skin serves every animation.
* **`plant` first put 89 px below the ground line.** The weight shift was a `body` rotate, and
  `body` sits at the ground with the legs as its children, so rotating it swings the boots
  under the floor. Moved to `torso` (±1.8°), whose rotation cannot reach the legs. 0 px now.
* **`easeOutBack` on the `spot` helmet lift overshot to 4.68 px**, which with the torso
  straightening would have exceeded the 6 px head tab and opened the neck. Changed to
  `easeOut`; worst case is now 5.0 px against a 6 px tab.
* **The first head cut swallowed the shoulders** (dilate 7 + fill-holes bridged the hat brim to
  the pauldrons), and after the feather was included the "topmost pixel" seed picked a 5-px
  speck instead of the crown. Fixed by cutting on a per-view collar line and taking the
  **largest** component above it.
* Cost: **0 generations, 0 credits.** Everything is arithmetic on art that already existed.

## 8. Open for Tim

* The warden's **face never animates** — no eyes, no mouth, no blink. If he wants the glints
  to react (a slow pulse when he spots the thief) that needs a hand-painted 2-frame glint,
  which is a generation, not a cut.
* The **side skin has no lantern** because his body occludes it in the S39 side plate. He
  walks left/right with no lantern visible and it reappears going up/down. That is what the
  art says; a side plate with the lantern showing would be a re-generation.
* The arms deliberately do not swing (they would tear the sleeve seam). If Tim wants a real
  arm swing, the arms need to be cut as full limbs, which needs a hand mask.
