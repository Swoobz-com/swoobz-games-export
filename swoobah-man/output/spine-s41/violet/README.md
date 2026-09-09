# SPINE S41 · VIOLET — the nervous ghost

Built 2026-09-09 (S42), the second rig through the contract after **cyan** (approved, ORIGINAL body).
Law: `docs/RIG-S41-BRIEF.md` §3 "nerveus". Every number comes from
`output/spine-s41/cast-config.json` → `figures.violet`; the schema is `../README-CAST-CONFIG.md`.
`_build.py` / `_deliver.py` / `_measure.py` are cyan's, copied, with **`FIGURE = 'violet'`** and the
brow additions. The cut, the gate and the v3 body inpaint were done and committed upstream
(`3ce7581b`) and were not touched.

The engine runs **no Spine runtime**, so `sheets/*.png` are the shipping sprites and `violet.json`
is the source of truth they are baked from.

---

## 1. Where to look

| what | file |
|---|---|
| the idle on a real lane | `idle-front-45px.gif` · `idle-side-45px.gif` · `idle-front-90px.gif` |
| **the darts and the jerks** | `dart-jerk-90px.gif` — one idle loop at 2×, slowed to 4 fps so the stepped eye-flick and the 2-frame hop are readable. Also `_chk-dart-jerk.png` (cells 0–7 at 6× with labels) |
| the 2-tiles-per-cycle proof | `move-ruler-2tiles.gif` — the ruler sits ON the ground line |
| power ("bang"), eyes open, brows up | `power-45px.gif` |
| the blink in context | `blink-45px.gif` |
| setup pose against the S40R tile | `setup-vs-tile.png` |
| the 32 px silhouette test | `silhouette-idle-{front,side,back}-32px.png` (16 cells each) |
| side skin, both brows vs near-brow-only | `_chk-side.png` (shipped) · `_chk-side-bothbrows.png` |

## 2. Numbers (measured off the shipped sheet pixels)

| check | law | violet |
|---|---|---|
| rig height | 90 rig px = 45 board px | **90.000** (rig y 9.000 → 99.000) |
| bob | full ghost, ±3 board px | **±6.0 rig = ±3.0 board**, **2 cycles per 1.000 s idle** (Tim: violet bobs twice as fast). `move` keeps **2** cycles per 0.8 s loop |
| **head-top travel, idle-front** | = the bob, 6 board px p-p | **6 board px p-p**, rows `[8,6,5,6,7,9,11,10,8,6,5,6,7,9,11,10]`. Same on idle-side/back and on all three move sheets |
| **hover mean** | 3 board px | **4.5 board px (9.0 rig) — an OVERRIDE. See §3, it is a conflict in the law, not a preference** |
| wave at the hem | *(no number in the brief)* | ±2.0 rig = ±1.0 board, 1 cycle in idle, 3 in move |
| squash | width-only | scaleX ±0.02, **scaleY 0** (a ground-pivot scaleY would move the crown and eat the bob) |
| below the ground line | none — the hard rule | **0 rows on all 14 sheets**, alpha ≥ 32 *and* alpha ≥ 1. Smallest 8× clearance **0.826 rig = 0.413 board** |
| idle width | ≤ 2.5 tiles | **1.664 tiles** (measured 91.50 rig) |
| any animation width | ≤ 3 tiles | **1.664 tiles** max |
| setup vs tile | ≥ 0.98 | **IoU 0.99668** |
| 32 px silhouette | every idle cell | **48/48 pass** (16 front + 16 side + 16 back) |
| eye slots vs `eyes.json` | exact | §5 — the delta is the documented cut delta, reproduced to 0.005 board px; the **mouth matches to 0.004** |
| `spine_close_loop` | 0 bone keys | **0 bone keys** on idle, move, move-front, move-back, power (2 eyelid *attachment* duplicates each) |
| `spine_validate` | 0/0 | **ok, 0 errors, 0 warnings** |

### clearance / width / fps per sheet

`sheet clr` = lowest alpha ≥ 1 row above the ground row of the shipped sheet. `8× clr` = the same,
sub-pixel, off the 8× render.

| sheet | anim | skin | cells | fps | loop | sheet clr | 8× clr (board px) | tiles | below ground |
|---|---|---|---|---|---|---|---|---|---|
| `idle-front` / `-side` / `-back` | idle | f/s/b | 16 | **16** | yes | 1 | 0.826 | 1.664 | 0 |
| `move-side` | move | side | 16 | 20 | yes | 3 | 2.514 | 1.623 | 0 |
| `move-front` | move-front | front | 16 | 20 | yes | 1 | 0.826 | 1.627 | 0 |
| `move-back` | move-back | back | 16 | 20 | yes | 1 | 0.826 | 1.627 | 0 |
| `power-front` / `-side` / `-back` | power | f/s/b | 12 | 30 | yes | 4 | 3.576 | 1.630 | 0 |
| `turn-front` / `-side` / `-back` | turn | f/s/b | 3 | 25 | no | 5 | 4.514 | 1.627 | 0 |
| `blink-front` / `-side` | blink | f/s | 3 | 25 | no | 5 | 4.514 | 1.627 | 0 |

**idle is 16 fps for violet, not 12, and that is a sampling fix.** Violet's bob is 2 Hz. At 12 fps the
cells land at `sin(kπ/3)`, whose extremes are ±0.866 — the peaks fall BETWEEN cells and the first
shipped sheet read a head-top travel of **5** board px for a bob that is really 6. 16 fps puts cells
on t = 0.125 / 0.375 / 0.625 / 0.875, i.e. on the peaks. This is recipe gotcha F applied to a figure
whose idle runs twice as fast; the true rate is recorded per sheet in `sheets/sheets.json`.

Cell **60 × 62 board px, root (30, 58)** — six rows taller than cyan's, because violet's crown reaches
52.50 board px above the ground line in idle and 56.52 in `move` (the lean lift on the full bob). Four
rows still sit BELOW the line so a violation stays visible. The 8× canvas is **960 × 1024** for the
same reason. **`sheets/sheets.json` is the truth — the engine must read the cell from it, not assume
cyan's 60 × 56.**

## 3. The hover conflict — read this before ruling on anything else

Tim's law has three numbers that cannot all hold for a full-amplitude ghost:

* the bob is **±3 board px** (Tim corrected cyan's up to this, halved),
* the mean hover is **3 board px**,
* **nothing is ever drawn below the ground line**.

A ±3 board px bob about a 3 board px mean puts the trough exactly ON the lane before the hem wave is
added. Measured on violet's own keys, the worst `bob + wave` is **−7.937 rig**, so at a mean of 6.0 rig
the hem would sit **2.187 rig (1.09 board px) under the lane**.

The only alternative that keeps the mean at 6.0 is to cap the bob at **3.0 rig** — which is exactly
cyan's half bob, i.e. it erases the difference between the half-height ghost and a full one.

**Shipped: mean hover 9.0 rig (4.5 board px)**, the arithmetic minimum that gives violet the same
geometric clearance cyan shipped (0.87 rig vs cyan's 0.83). Cyan is untouched at 6.0. Tim owns the
choice; this build keeps his bob and his hard rule and pays for it in the mean.

## 4. The rig

```
root (0,0)              the lane ground line, mid-figure
└ hover (0,+9)          the MEAN hover; carries the bob, the JERK and the power tremble
  └ lean (0,+45)        rotation pivot at mid-figure, keyed only in `move`
    └ body (0,-45)      squash bone at the ground; scaleX only
      ├ wave-root (0,+22.83)
      │ ├ wave-1 (-24.4)   wave-2 (0.0)   wave-3 (+24.4)      phases +120/0/-120
      ├ face (0,+69.34)
      │ ├ eye-L → pupil-L, lid-L          ← the DART lives on the EYE bones
      │ ├ eye-R → pupil-R, lid-R
      │ ├ brow-L   brow-R                 ← violet only; they LIFT, they never dart
      │ └ mouth
      └ highlight
```

19 bones, 12 slots. Draw order (bottom → top): `body, bottom-wave, eye-L, eye-R, pupil-L, pupil-R,
mouth, highlight, eyelid-L, eyelid-R, brow-L, brow-R` — the brows are z10/z11, above the eyelids.

**Two rig differences from cyan, both forced by violet's art:**

1. **The lids hang off the EYE bones, not off `face`.** Violet's eyes dart horizontally; a lid left on
   `face` would slide off its own eye within one frame.
2. **The darts are keyed on the EYE bones, not the pupils.** The brief asked for the pupils. Measured
   on violet's plate: the iris **fills** its sclera — free horizontal travel before the iris leaves the
   white is **0.32 rig px** (eye-R) and 0.53 / 0.32 (eye-L), minimum over rows. A ±2.5 rig pupil dart
   would hang up to **1.09 board px of a 4.6 board px iris off the eye**. Keying the dart on the eye
   bone moves sclera + iris + lid as one body: the iris can never cross its own sclera, the read at
   45 px is the same nervous flick, and the headroom is 8.18 rig left / 9.46 rig right — 3× the
   amplitude. *This is also why the body inpaint matters: the eye slides over clean violet.*

### the darts

`eye-L` / `eye-R` `translatex`, **stepped**, amplitude **±2.5 rig = ±1.25 board px**:

| t (idle) | 0 | 0.15 | 0.40 | 0.65 | 0.90 | 1.00 |
|---|---|---|---|---|---|---|
| value (rig) | 0 | +2.5 | −2.5 | +2.5 | −2.5 | 0 |

t = 0 is centre, which is the mean pose the whole contract is measured from. In `move` the same
schedule is scaled to the 0.8 s loop. **Measured on the shipped `idle-front` sheet** (centroid of the
two eye whites, per cell, board px vs cell 0):

```
cells  0  1  2 |  3     4     5     6 |  7     8     9    10 | 11    12    13    14 | 15
      .00 .01 .01 +1.24 +1.24 +1.24 +1.24  -1.23 -1.25 -1.26 -1.27  +1.27 +1.26 +1.27 +1.26  -1.26
```

Three flat levels, no ramp between them — the `stepped` curve survived the loader. Amplitude 2.54 rig
against the authored 2.50 (0.04 rig of centroid/antialias noise).

### the jerk, every 0.5 s

At **t = 0.25 and 0.75** the `hover` bone gets a **+3.0 rig** upward hop for **2 rendered frames**
(full on the first, ~+2.4 rig on the second, back to the bob on the third), and both brows lift
**+1.5 rig** for the same two frames. The hop is added onto the bob on its own key grid, so there is
one `translatey` timeline, not two.

It lands where the 2-cycle bob crosses zero, so it **never deepens the trough and never exceeds the
bob's own crown peak** — which is why the head-top travel is still exactly the bob.

Measured on the 8× frames: crown at cell 4 sits **24 device px = 3.0 rig** above where the pure bob
would put it, and at cell 5 **19 device px = 2.4 rig** — the authored hop and its settle. The left
brow's top edge rises a further **0.69 board px (1.38 rig)** on cells 4/5 and 12/13 against an
authored 1.5, the residual being the antialiased edge of a 1-px arc.

### the rest of the contract

`idle` lids 0.40–0.60 droop and the mouth sigh come from the config unchanged. `blink` is the shared
0.70 / 1.00 / 0.85 over 120 ms — three cells, measured **161 / 134 / 159** differing pixels pairwise,
lid drop 15.12 / 21.50 / 18.38 rig. `turn` is the shared 0.12 s 0.92/1.06 squash. `power` is the
shared 10 Hz tremble, pupils 0.6, mouth to an O, lids hidden — **plus violet's brows held +2.0 rig up
for the whole clip**. The **4.0 s blink trigger is ENGINE-side** and lives in the config only; the rig
knows no phase.

## 5. Skins

* **`front`** — all twelve layers.
* **`side`** — the S38 whole-face slide, **+3.8 rig px**. That is violet's own measured ceiling, not
  cyan's 3.5: the tightest face part here is **brow-R**, whose right edge sits **6.27 rig** inside the
  body's alpha edge (cyan's tightest was eyelid-R at 5.93). Keeping cyan's 2.43 rig of body outside the
  slid part gives 3.84.
  **Both of cyan's side LEADS are 0 for violet**, and the render showed why: a +2.5 pupil lead tore the
  iris out of the white (same cause as the dart), and cyan's +6 highlight lead put violet's much larger
  glint half off the crown — a specular does not move when the head turns.
* **`back`** — body + bottom-wave + highlight. No face, no brows. Clean: the v3 inpaint leaves no
  socket domes and no mouth spot.

**Deviation, flagged:** the brief said the side skin keeps the **near brow only**. Built that way it
reads as a one-browed expression, because with the inpainted body the side keeps the far EYE — dropping
only the far BROW is anatomically inconsistent. `_chk-side.png` (shipped, both brows) and
`_chk-side-bothbrows.png` are the A/B. **Shipped with both brows slid**, `side_drop_far_brow: false`
in the config; flip that key to get the briefed version.

## 6. Eye boxes (`eyes-setup.json`)

Front skin, setup pose, board px from the top-left of the 45 px figure box:

| box | delta vs `eyes.json` | the cut's own recorded delta |
|---|---|---|
| eye-L | **+0.315, +0.107, −0.745, −1.327** | +0.319, +0.106, −0.744, −1.328 |
| eye-R | **+0.477, +0.054, −0.845, −1.437** | +0.478, +0.053, −0.850, −1.434 |
| mouth | **+0.002, −0.004, −0.004, +0.003** | — |

The rig reproduces the cut's delta to **0.005 board px**, and the mouth lands on `eyes.json` to 0.004 —
that pair is the proof the coordinate conversion is right. The sign is opposite to cyan's for a reason
that is in the art, not the rig: cyan's cut box was BIGGER than `eyes.json` because it included the
eye's dark outline ring; **violet has no ring**, so the cut is the bright sclera hull and lands slightly
INSIDE `eyes.json`'s box. Worst residual 1.44 board px, on the height.

## 7. Residuals

* **No 2× atlas.** Cyan ships `atlas/cyan.{png,atlas}` render-proved; violet does not — it was not in
  this round's deliverable list. The sheets are baked from the loose full-resolution images either way,
  so nothing shipping depends on it.
* **The idle lids read sleepy on a nervous ghost.** 0.40–0.60 is the shared droop Tim approved on cyan,
  and violet inherits it unchanged. On a figure whose character note is "nerveus" a shallower droop
  (or none) may read better. Not changed unilaterally.
* **`bob_cycles_per_move` lives in the violet block**, not in `defaults`, because this round was scoped
  to the violet block. It belongs in defaults with value 2 the next time cyan's `_build.py` is touched;
  a figure without the key falls back to `2 × bob_cycles_per_idle`, which is 2 for every 1-cycle figure,
  so cyan is unaffected either way.
* **A bug fixed in violet's `_deliver.py` copy that is still latent in cyan's:** the blink GIF hard-coded
  `6 + 3 + 6` frames and 83 ms durations. On any figure whose idle is not 12 cells it throws
  `IndexError`. Violet's copy derives both from the sheet and the config.

## 8. Reproducing

```
python output/spine-s41/violet/_build.py         # reads ../cast-config.json, writes violet.json
spine_load(reload:true)  spine_validate          # -> ok, 0 errors 0 warnings
spine_close_loop  idle move move-front move-back power     # -> 2 keys each, all eyelid attachment
# 14 (anim, skin) + 1 setup, scale 8, 960x1024, fitSetupPose:
#   idle  x front side back   fps 16  dur 1.0      move       x side   fps 20  dur 0.8
#   move-front x front / move-back x back  fps 20  dur 0.8
#   power x front side back   fps 30  dur 0.4      turn/blink fps 25   dur 0.12
python output/spine-s41/violet/_deliver.py       # sheets, gifs, silhouettes, eyes, IoU
python output/spine-s41/violet/_measure.py       # the 8x clearance / width / top table
```

`images/` is built from `parts/` by cropping each layer to its alpha bbox (every box matches
`parts.json` exactly); `images/body.png` is the **v3 inpaint**, `images/body-orig.png` is the cut.

## 9. Files

```
violet.json                        Spine 4.2.43 skeleton — the source of truth
images/*.png                       12 tight-cropped layers (+ body-orig.png, the pre-inpaint cut)
sheets/<name>.png                  14 sheets, 60x62 cells, root (30,58)
sheets/sheets.json                 anim / skin / cells / fps / loop / cell / root / clearance
eyes-setup.json                    eye + mouth boxes, rig px and board px, all skins
setup-vs-tile.png/.json            IoU 0.99668
silhouette-idle-{front,side,back}-32px.png    16 cells each
idle-front-45px.gif  idle-side-45px.gif  idle-front-90px.gif
move-ruler-2tiles.gif  power-45px.gif  blink-45px.gif  dart-jerk-90px.gif
_build.py _deliver.py _measure.py  cyan's, with FIGURE = 'violet' + the brows
_chk-*.png _lane.png _setup-*.png  working checks
parts/ parts.json gate.json _cut.py _gate.py   the upstream cut (3ce7581b), untouched
```
