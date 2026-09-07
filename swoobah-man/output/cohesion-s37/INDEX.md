# COHESION CAPTURE — S37

**What the judges are asked:** Tim's complaint is *"de monsters, het touw en de warden komen niet
samen met de art van de map."* Everything below is a photograph of the **real running game** —
`boardxl.html`, headed Chrome, viewport **1600×900 at DPR 1**, board canvas **1568×746**, board grid
**57×29**. Nothing is a render, a sheet, or a mock-up: every pixel came off the game's own canvas
with `imageSmoothingEnabled = false`, so a 2× or 4× crop is the shipped pixels enlarged, never
resampled art.

- Camera: `_cam-cohesion-s37.mjs` (read-only on `js/` and `assets/`; drives the page through the
  exported seam `__placeAt` / `setWant` / `update` / `repaint` / `__forceBuster` / `__ghostScreen` /
  `__hunter` — the same door `_qa-xl-play.mjs` and `_qa-player-art.mjs` use).
- Round: **seed 70**, the harness's deterministic seed (crypto patched for the one 32-byte server-seed
  call, client seed all-zero), reached through the public `R.commit()`. The seed was chosen because it
  survives the run-up to 1.000×, which is the only way the rope's **dead → live** pair exists.
- Art readiness: every shot was taken after `__artReady().all === true`
  (`player · hunter · loom · ghosts · rope · pellets · clips · hunterClips · ghostClips` all true;
  4 player sheets, 4 hunter, 4 loom, 16 ghost walk, 16 hunter clip, 64 ghost clip files loaded).
  **No shot is of a placeholder disc.**
- Zero page errors, zero failed requests during the run.
- Per-file measurements (crop rect, zoom, lit fraction, centre-vs-edge ink, subject containment,
  and the full engine state at the shutter) are in **`_meta.json`**, keyed by file name.

**Every PNG passed both checks:** lit fraction ≥ 98.5 % (nothing is a black frame), and where a
subject is named, its screen position is inside the crop with ≥ 8 px margin (`subjectInsideCrop:
true` in `_meta.json`).

---

## 1 · The whole board

| File | State |
|---|---|
| `board-full.png` (1600×900, true size) | Clock **15 253 ms**, phase `game`, meter **1.170×**, balance 990.00, 381 dots left. Thief parked at cell **[25,22]** (no input, `dir = null`). All four ghosts patrolling: cyan **[32,23]**, violet **[14,13]** (mid-`taunt` frame 3), pink **[50,20]**, white **[53,27]**. **No Buster on the board.** Rope down and **LIVE** at cell **[0,7]**, CASHOUT sign lit at the left edge. |

This is the frame the whole complaint is about: the four glossy pale ghosts, the small dark-brown
thief, the gold rope + sign, and the graded basalt/lava plate, all in one picture at the size a
player actually sees them.

## 2 · The rope, dead and live — the SAME pixels

The rope falls on dot 10; it is **dead** until the meter reaches 1.000× and **live** after. Both
states were photographed at the identical crop rect so a judge can flip between them. The thief was
walked to **[0,13]**, off-frame, so no character sits in the rope crop. The drop animation was allowed
to finish (30 frames at 24 fps) before the dead shot.

| File | State |
|---|---|
| `rope-dead-1x.png` (220×220, true size) | Clock **3 717 ms**, phase **`runup`**, meter **0.250×**, `ropeLive = false`. Rope cell **[0,7]**, screen [365,195], crop rect [255,85,220,220]. Rope dropped at 2 309 ms. |
| `rope-dead-2x.png` (440×440) | The same rect, same instant, 2× nearest-neighbour. |
| `detail-rope-dead-4x.png` (440×440) | 110×110 of the same centre at 4× — the dead steel ring and dark well. |
| `rope-context-1x.png` (500×400, true size) | Same instant. The dead rope with its lane, its pellets and the **CASHOUT sign** (plate at 0.62 alpha, word at 0.42 — plainly not yet yours). |
| `rope-live-1x.png` (220×220, true size) | Clock **8 533 ms**, phase **`game`**, meter **1.000×**, `ropeLive = true`. **Byte-identical crop rect [255,85,220,220]** to the dead pair. |
| `rope-live-2x.png` (440×440) | The same rect at 2×. |
| `detail-rope-live-4x.png` (440×440) | 110×110 at 4× — the gold fill, near-white core and halo. |
| `rope-context-live-1x.png` (500×400, true size) | Same instant. The live rope with lane, pellets and the CASHOUT sign lit and blinking. |

## 3 · The thief

| File | State |
|---|---|
| `thief-1x.png` (220×220, true size) | Clock 15 253 ms, cell **[25,22]**, parked (not walking), meter 1.170×. Crop centred on his drawn body, not his square (lift compensated). |
| `thief-2x.png` (440×440) | The same rect at 2×. |
| `detail-thief-4x.png` (440×440) | 110×110 at 4× — the tile for judging his material, key, rim and gloss. |

## 4 · The ghosts

Colour order is the engine's own: index 0 cyan, 1 violet, 2 pink, 3 white. Positions come from
`__ghostScreen(i)`; clip states from `__ghostClip(i)`.

| File | State |
|---|---|
| `ghost-cyan-2x.png` | Clock 15 253 ms, ghost 0 at cell **[32,23]**, walk sheet. 220×220 crop at 2×. |
| `ghost-violet-2x.png` | Same clock, ghost 1 at **[14,13]**. |
| `ghost-pink-2x.png` | Same clock, ghost 2 at **[50,20]**. |
| `ghost-white-2x.png` | Same clock, ghost 3 at **[53,27]**. |
| `detail-ghost-{cyan,violet,pink,white}-4x.png` | The same four, 110×110 at 4× — the material/gloss tiles. |
| `ghosts-1x.png` (460×360, true size) | Clock **63 429 ms**. Thief at **[3,15]**; **pink 168 px away** and **white 189 px away**, both on the lanes beside him, plus the lit CASHOUT sign in the same frame. |
| `ghosts-2x.png` (920×720) | The same frame at 2×. |
| `ghost-taunt-2x.png` | Clock **15 317 ms**, **ghost 1 (violet) mid-`taunt`, clip frame 5** of the 30-frame taunt. Reached naturally inside the 60 s scripted walk (the taunt fires one square in 23 per ghost). |
| `ghost-strike-2x.png` | Clock **63 477 ms**, **ghost 2 (pink) mid-`strike`, clip frame 2**. ⚠ **INDUCED**, see the caveat below. |

**Caveat on `ghost-strike-2x.png`:** a real strike needs a `tik` event off the round tape, which did
not fire in the 60 s scripted walk. The strike was reached by writing the two presentation fields a
real tik writes — `play.tik = {ghost, atMs, strikeAtMs}` and the ghost record's `strikeAtMs` — onto
the live page state. Nothing in `js/` was edited and no money moved; `__ghostClip(2)` then reported
`strike#2` and the paint took the same path a real tik takes. Judge the pose and material; do not
judge the *timing* of the strike from this frame.

## 5 · The warden (the Buster)

One **real** Buster on **script B** (`__forceBuster(false, 137, 'B')`), which is the script that walks
all four stages: `approach → search → approach2 → lunge → caught`. Thief held at **[28,23]**.

| File | State |
|---|---|
| `warden-approach-1x.png` (220×220, true size) | Clock **64 261 ms**, stage **`approach`**, t = 304 ms, script B — walking leg 1, on the walk sheet (no clip). |
| `warden-approach-2x.png` (440×440) | The same rect at 2×. |
| `detail-warden-approach-4x.png` (440×440) | 110×110 at 4× — the walking warden's material tile. |
| `warden-search-2x.png` (440×440) | Clock **64 821 ms**, stage **`search`**, t = 176 ms, clip **`search` frame 15** — the "NOBODY HERE" hold. |
| `warden-lunge-2x.png` (440×440) | Clock **66 837 ms**, stage **`lunge`**, t = 32 ms, clip **`lunge` frame 2** — on the square next to the thief. |
| `warden-caught-2x.png` (440×440) | Clock **66 919 ms**, stage **`caught`**, t = 50 ms, clip **`lunge` frame 8** carried across the stage line, banner **"THE BUSTER GOT YOU"**. |
| `warden-2x.png` | Byte-identical to `warden-caught-2x.png`; it is the line-up tile. |
| `detail-warden-4x.png` | 110×110 at 4× of the caught pose. |
| `warden-context-1x.png` (500×400, true size) | Clock **66 005 ms**, stage **`approach2`**, **warden and thief 200 px apart** — both bodies whole and separated, the frame for comparing their size, value and material against each other and against the lane. |
| `warden-context-lunge-1x.png` (500×400, true size) | Clock 66 837 ms, stage `lunge` — the moment of contact, the warden on top of the thief. |

## 6 · The composed sheets

| File | What it is |
|---|---|
| `cast-lineup-2x.png` (3646×498) | **THIEF · WARDEN · GHOST cyan · GHOST violet · GHOST pink · GHOST white · ROPE (live) · ROPE (dead)** — each one its 2× crop from the tables above, **on the real board background it was photographed on**. Nothing is cut out, nothing sits on black. |
| `cast-vs-plate-detail-4x.png` (5462×498) | The same cast at **4×**, plus the **three bare-plate materials at the same 4×**: THIEF · WARDEN (walking) · WARDEN (caught) · GHOST ×4 · ROPE live · ROPE dead · **PLATE lane · PLATE ruin · PLATE lava**. This is the sheet for the actual question — does the cast's material, key, rim and gloss belong to the same world as the map's. |
| `reference-map-crops.png` (1376×498) | The three bare-plate crops at 2× with labels. |

## 7 · Bare-plate reference crops (no cast)

Taken with the ghost layer hidden (`__ghostsVisible(false)`) and the thief walked to **[0,13]**, clock
**63 957 ms**. These are the map's own material, light and gloss, at the same magnification as the
cast tiles.

| File | State |
|---|---|
| `ref-lane-2x.png` / `detail-plate-lane-4x.png` | A **lane**: cell **[47,23]**, the lowest three-in-a-row walkable run on the plate (biggest squares, best-reading material). Basalt cobbles, magma grout, levitating pellets. |
| `ref-ruin-2x.png` / `detail-plate-ruin-4x.png` | A **ruin / basalt wall**: the densest stone window on the plate, at screen [1278,238], **80 % stone pixels**, deliberately off the ghost house. *(The maze walls are only one or two squares thick, so no crop can exclude the lava beside them; the densest-stone window is the honest answer. The pale slab in the middle of the board is the ghost house — a different material — and it is excluded on purpose.)* |
| `ref-lava-2x.png` / `detail-plate-lava-4x.png` | A **lava edge**: the reddest window on the plate, at screen [1070,390], mean r−b **112.8**. |

---

## Reproducing this

```
node serve.mjs 5199          # in one shell
node _cam-cohesion-s37.mjs   # in another; writes output/cohesion-s37/
```

The camera is deterministic given seed 70 and the manual 16 ms clock (`__setManual(true)`,
`pinDrift(0)`), so the same command reproduces the same frames.
