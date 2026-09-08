# THE MOBILE FRAME — S38 (portrait phone)

*The blocking non-art ship defect, open since S28 and re-raised as taste-guardian REJECT-2 and
cohesion-reviewer item 8 in S37. Written before the build; the measured result is in §7.*

## 1 · The defect, measured

`boardxl.html` on a Pixel 7 (412x915, DPR 2.625) is a desktop page on a phone. The board plate is
1.79:1, the screen is 0.45:1, so a contain-fit letterboxes the whole 57x29 board into a ~380x181
CSS-px band inside a black field, under a seven-line keyboard hint. A movement square lands at
~5.4 CSS px and the thief's solid body at ~11 px (desktop delivers 38.5). There is no touch control
of any kind, so the game is also unplayable. Art wins are cancellable by layout, and this is the
layout cancelling all of them.

## 2 · The one decision this design turns on: a FOLLOW-CAMERA

"Board owns the upper two thirds edge to edge" cannot be honoured by a landscape board shown whole.
Three ways out exist and only one needs no new art and no new ruling from Tim:

| option | what it costs |
| --- | --- |
| landscape-lock / rotate gate | banned by the skill's first law |
| re-paint the board portrait | a new 2752x1536 plate, a new homography, every gate re-baselined |
| **portrait FOLLOW-CAMERA** | a viewport transform; zero new art, zero engine/money change |

So: a window on the board that is zoomed in around the thief and scrolls with him, the way
Pac-Man 256 and every handheld Pac-Man do. The board is landscape, the window is portrait, and the
window travels. Tim has ruled that the camera does not move *relative to the world* on desktop; this
does not touch that — desktop stays a whole-board contain-fit, byte for byte.

**Where the transform lives.** Every projected coordinate in the game — plate blit, pellets, cast,
rope, plaque, contact shadows — is derived from one struct, `view {x, y, w, h, scale}`, computed by
`SwoobahBoardXL.layout(cw, ch)`. A camera is therefore three extra lines *inside `layout`* and
nothing else: multiply `scale` by a zoom, and place `view.x/y` so a chosen plate-space point sits at
the window centre, clamped so the plate never leaves a gap. Nothing else in the draw path learns
that a camera exists. `B.camera({on, zoom, fx, fy})` is the only new API; with `on:false` the
function runs the original two lines unchanged, which is what keeps 1600x900 identical.

## 3 · The portrait layout (412x915, and 390x844)

Same DOM, re-homed by CSS under a `body.is-portrait` class that the **same function** which sizes
the canvas sets, so JS and CSS can never disagree (skill law). `<footer>` becomes `display:contents`
in portrait so its two children become flex items of the page column and can be ordered
independently.

```
   0 +--------------------------------------+
     | MONEY STRIP   BAL . BET . METER . WORTH   46 px   (order 1)
  46 +--------------------------------------+
     | BET ROW       -  10.00  +   [ PLAY ]  ?   56 px   (order 2)
 102 +--------------------------------------+
     |                                      |
     |   BOARD WINDOW - follow-camera       |  604 px = 66.0 % of 915
     |   edge to edge, no margin, no radius  |  (390x844: 547 px = 64.8 %)
     |   banner pill floats at its foot     |  (order 3)
     |                                      |
 706 +--------------------------------------+
     | LEGEND  DOTS 466 . BOARDS 0 . ROPE ...   26 px   (order 4)
 732 +--------------------------------------+
     |              ^                       |
     |           <  o  >     THUMB PAD      |  183 px = clamp(150, 20vh, 190)
     |              v                       |  (order 5)
 915 +--------------------------------------+
```

- **Money strip top, not bottom.** This inverts the Hacksaw grammar deliberately, on Tim's S28
  ruling: *"misschien alle betting panels naar boven verplaatsen waar de meter komt? want anders
  zitten je duimen in de weg"*. A slot's thumb visits SPIN occasionally; this thumb sits on the
  direction control for the whole round, so anything under it is hidden by a hand exactly when it
  matters. Rare controls (money, bet, PLAY) go top; the thumb zone carries only what the thumb is for.
- **No keycap hints.** The seven-line `G grid . L lava . M marks . D freeze drift` legend is desktop
  diagnostics and is hidden in portrait. What survives is one legend row (DOTS · BOARDS · ROPE — the
  three facts a player needs) plus a `?` affordance that opens a small help sheet with the one
  instruction that matters: *walk onto the rope to cash out*.
- **Banner** (BUST / CASHED OUT / CAP) is a centred pill floating over the foot of the board window,
  not a row: a ceremony must not cost permanent height.
- **Letterbox never black** — and here there is none at all. At the shipped zoom the plate is
  1220x755 CSS px inside a 412x604 window, so it covers it on both axes and the clamp keeps it
  covering at every camera position. The black portrait field is gone by construction, not by
  painting scene art behind it.

## 4 · The zoom, derived not chosen

The delivered thief is what the judge measures, so the zoom is derived from it.
`assets/player-clips/SHARED-BBOX.json` records the thief's solid body (alpha > 128) as
**38.53 screen px tall at a 19.185 px square** — i.e. body height = 2.008 x the square. The target
is >= 40 CSS px, so the square must land at **>= 19.9 CSS px**, which is *desktop's own square size*
(19.19). The zoom is therefore computed at resize as

```
zoom = TARGET_CELL_CSS (20.5) * dpr / (device px of the centre square at zoom 1)
```

measured on the board's centre square (28,14) so the zoom is a pure function of the viewport and
never breathes as the thief walks up the perspective. A cover floor keeps `zoom >= ch / plateH1` so
the window can never show bezel. On 412x915 it comes out at **3.951x**, which shows about
**18 columns of 57 and 23 rows of 29** — a horizontal-scrolling window on a wide board, which is the
natural read for a portrait phone. Plate upscale at that zoom is ~1.55x device px per plate px, inside
the 2.2x resampling ceiling the cast sheets were built to.

## 5 · The camera motion

- Target = the thief's live position in **plate space** (camera-independent: read his canvas position
  under the base layout, then divide out `view`), so the camera can never feed back on itself.
- **Dead-zone**: the camera does not move while he is inside a centred box of 0.22 x window. He walks
  a lane's width before the world starts to slide.
- **Easing**: exponential smoothing toward the dead-zone edge, half-life 110 ms, frame-rate
  independent (`1 - exp(-dt/tau)`), with a snap threshold of 0.5 px so the frame loop can stop.
- **`prefers-reduced-motion: reduce`** is honoured here (it is implemented nowhere else in this
  build): the smoothing is switched off and the camera is pinned to the dead-zone edge, so the world
  never slides on its own — it only ever moves as the direct consequence of a step the player took.
- The frame loop's `live()` gains one more reason to run (`Mobile.animating()`) and takes none away,
  so a still portrait page still issues zero rAF calls.

## 6 · The thumb pad — a D-PAD, and why

**Pick: a four-button d-pad, with a swipe over the board window as a free alias.** `setWant()` queues
a *discrete* turn Pac-Man style and the thief then walks on by himself until a wall, so the input is
four intents and nothing more — a hold-and-drag stick would ask the player to grip something to keep
doing what already happens, and an analogue direction has no meaning the engine can accept. The
d-pad is also the affordance: it is the only thing on the screen that says the game is walkable,
where a swipe surface says nothing until you have already guessed it. Swipe is wired anyway because
it costs one listener and routes into the identical `walkIntent(dir)` function the keyboard uses —
no second path into the engine exists.

Targets: 64x64 CSS px buttons (>= 44 floor), 200 px cluster centred in a 183 px band, `touch-action:
none` so a drag never scrolls the page, and `:active` states only (no hover on a touch device).

## 7 · Acceptance — MEASURED (round 2, 2026-09-08, headed Chrome, real viewports)

| check | target | Pixel 7 412x915 DPR 2.625 | iPhone 14 Pro 390x844 DPR 3 | iPhone SE/13 mini 375x812 DPR 3 |
| --- | --- | --- | --- | --- |
| board window | edge to edge | 412 x 604 CSS | 390 x 547 | 375 x 522 |
| board % of viewport height | ~66 % | **66.0 %** | **64.8 %** | **64.3 %** |
| square (cellPx) delivered | >= 19.9 CSS px | **23.36** | **23.37** | **23.37** |
| thief solid body (2.008 x square) | >= 40 CSS px | **46.9** | **46.9** | **46.9** |
| thief total drawn ink, by difference | — | 38.5 x 60.2 CSS px | 38.3 x 60.0 | 38.3 x 60.0 |
| camera zoom (derived) | — | 3.951x | 4.176x | 4.343x |
| **legend row** | ONE row | **26 px, scrollW 412 = clientW** | **26 px, 390 = 390** | **26 px, 375 = 375** |
| **money-strip labels / values** | labels >= 11 px | **11 px / 15 px** | 11 / 15 | 11 / 15 |
| **banner** | centred pill, one line | **203 x 38, centred** | same | same |
| tap targets | >= 44 CSS px both axes | pad 64x64, bet row 44x44 | same | same |
| plate covers the window | no black band | yes | yes | yes |
| JS frame work (board + marks + cast) | — | 1.4 ms | — | — |
| desktop 1600x900 canvas pixels changed | 0 | **0 of 1,169,728** | — | — |

The thief is delivered **1.22x larger than the desktop build delivers him** (46.9 vs 38.5 CSS px),
on a screen a quarter of the width. Before this frame he was ~11 px.

The desktop diff is an instrument that can fail: two loads of the same code differ by ~4,900 px with
the four ambient ghosts drawn (their phase is per-load), and by **0** with `__ghostsVisible(false)` —
the same seam the play gate uses for its ink assertions. The 0 above is measured under that control,
against a capture of the HEAD files restored on disk, on a pinned `play.clockMs` and a pinned drift.

### 7b · What round 2 changed (taste-guardian: APPROVED architecture, REVISE narrow)

1. **The legend wrapped at 390.** Fixed by giving each fact a SHORT form the phone reads and leaving
   the desktop line untouched word for word: `<i class="lg">` / `<i class="sm">` inside the same cell,
   switched by CSS, both written by `renderHud`. `DOTS LEFT` -> `DOTS`; `DROPPED · DEAD UNTIL 1.000x`
   -> `DEAD < 1.000x`; `LIVE · WALK INTO IT` -> `LIVE · WALK IN`. The row is `nowrap` on the row and
   on every cell, and it now measures scrollWidth == clientWidth at 375, 390 and 412 — no overflow,
   26 px, one line, at every width.
2. **Labels 9 px -> 11 px** (money strip and legend). The strip's height did not move: 11 x 1.25 +
   15 x 1.25 = 32.5 px of a 46 px band, so legibility cost the board nothing.
3. **The banner is a pill again, not a band.** It was `left:0; right:0` with a full-width plate. Now
   `left:50%` + `translateX(-50%)` + `width:max-content`, 8x18 padding, `border-radius:999px`,
   `#banner:empty {display:none}`. NB the first attempt at this shrink-to-fitted into the half screen
   right of `left:50%` and wrapped "THE BUSTER GOT YOU" onto two lines (a 188x57 slab) — `max-content`
   is what makes a centred fixed pill size to its sentence.
4. **A faint ember wash behind the pad**, one declaration: a radial gradient of the lava's own
   `255,110,40` at 0.13 falling to the panel black by 68 %, keyed to the top edge so it reads as spill
   from the world above rather than a lit panel.

## 8 · The skill's QA checklist, item by item

| # | item | verdict |
| --- | --- | --- |
| 1 | no rotate-gate, orientation not blocked | **PASS** — verified in landscape (915x412): no gate, page plays, swipe still reaches the engine |
| 2 | board flush to both edges, symbols large, no shrunken-desktop read | **PASS** — edge to edge at 375/390/412, cast 4.3x its old delivered size |
| 3 | no panel plank; controls float, scene behind them | **FAIL BY DESIGN** (softened in round 2: the pad band now carries a faint ember wash off the lava so it reads as world rather than void) — the money strip, bet row and pad are opaque bands. Tim's S28 ruling puts money at the top and reserves the bottom for the thumb; a floating pad over the board would hide the board under a hand. Flagged for Tim in §9 |
| 4 | hero SPIN centred, dominant, thumb-reachable, -/+ flanking | **ADAPTED** — there is no spin; PLAY is the widest control on the bet row with -/+ flanking the amount, and it sits TOP, deliberately out of the thumb zone (S28) |
| 5 | BUY badge left, utility icons in corners, nothing over the money strip | **N/A** for the first two (no buys, no utility icons yet). "Nothing over the money strip" **PASS** after the banner was moved to the foot of the board window |
| 6 | money strip slim, dark, text-only, values legible | **PASS** — values 15 px, labels raised 9 -> 11 px in round 2 with no change to the 46 px strip height |
| 7 | letterbox bands show scene, not black | **PASS** — there are no bands: the plate covers the window at every camera position |
| 8 | landscape/desktop unchanged | **PASS** — 0 of 1,169,728 canvas pixels, with a control that fails |
| 9 | ceremonies and overlays fit the box | **PASS** — the banner is a centred 203x38 pill at the board's foot, one line at 375/390/412, never over the money strip; the help sheet is a bottom sheet inside the box, no scroll needed |
| 10 | popovers anchored to their buttons | **N/A** — this page has none |
| 11 | tap targets >= 44 CSS px | **PASS** — pad 64x64, every bet-row button 44x44 (they were 44x36 in the first build; a census that only measures width would have passed them) |
| 12 | the game's own gates still green | **run by the orchestrator** — not run here by instruction. The cohesion camera's own phone run is 41 PNGs / **0 FLAGGED** after round 3 (§10) |

## 9 · Open for Tim

1. **The pad is a band, not a floating control.** The slot grammar says controls float over the
   scene. Making the pad transparent and letting the board run behind it would give the board ~80 %
   of the height instead of 66 %, at the cost of a hand covering the bottom of the world and a
   camera anchor that has to bias upward. One line of CSS plus a camera offset. His call.
2. **d-pad vs swipe as the primary.** Both are wired and both go through the same `walkIntent`. The
   pad is the affordance and the argument in §6; if he wants the board bigger, the pad is the first
   thing that can go.
3. **A landscape phone still gets the desktop frame** (board 883x246 CSS on a 915x412 screen) with
   only the swipe for control. Not a regression — it is what the page always did — but it is the
   one orientation nobody has designed.
4. **A real phone fps number is still missing.** The JS draw work is 1.4 ms/frame; the 20-23 ms rAF
   interval measured under DPR-2.625 device emulation on a desktop is emulation overhead, not a
   phone measurement, and should not be quoted as one.

## 10 · The cohesion camera on a phone (round 3)

`_cam-cohesion-s37.mjs` at 412x915 wrote 39 PNGs with **19 FLAGGED**. Its locators were never wrong —
`cellToScreen`, `__pos` and `__ghostScreen` all go through the same `view` the follow-camera moves, so
they were correct — but a subject that is off-window returns a coordinate outside the canvas, `crop()`
clamps the window back onto the canvas, and the result is a perfectly sharp picture of whatever sits at
the edge. `rope-context-1x` was a photograph of the ghost house.

Three changes, all inside `if (mobile)` branches; the desktop branch runs the same lines it always ran.

1. **`shoot()` frames the subject instead of clamping to it.** The crop centre and the subject are
   converted out of canvas space into PLATE space (which no camera can move), the phone camera is
   pinned there through a new harness seam, the page is repainted synchronously, and both points are
   converted back through the NEW projection. The crop is then taken in canvas px at the delivered
   scale exactly as before. 19 -> 7 flagged.
2. **The view a call finds is the view it leaves.** A locator is often called once for four shots (the
   rope's four come off one `cellToScreen`), so `shoot()` now restores the focus it found and repaints
   before returning. 7 -> 4 flagged.
3. **The projection is pinned for the whole phone run.** The desktop board never moves, which is why a
   coordinate stays valid across four shots and two `await`s; on the phone a paint during any await
   slides the world and every stored coordinate goes stale — which is what kept the four LIVE rope
   crops red. The phone run now parks the camera on the board's centre square and leaves it there, and
   `shoot()` borrows it per subject. Also, the bare-plate LANE reference had been silently missing on
   the phone (39 PNGs instead of 41) because its candidate filter rejects any cell outside the visible
   window and only ~18 of 57 columns are visible; on mobile that filter is skipped, since `shoot()`
   frames whatever it is handed. **4 -> 0 flagged, 41 PNGs.**

**The harness seam** is `SwoobahXLMobile.__pinCamera(px, py)` — plate-space focus, cleared with no
arguments — the exact analogue of `window.pinDrift`. It moves no actor and changes nothing a player
could see, and while it is set the layer reports `animating() === false`, which is what keeps a harness
repaint synchronous.

**The desktop set does not need re-shooting.** All 39 desktop crop RECTANGLES are identical between the
shipped `output/cohesion-s38/` and a fresh run on the modified tool (`desktop-rects-control-meta.json`).
The PNG bytes differ on 31 of 43 files — but so do two runs of the SAME code against each other, on
exactly the same 31 files: the tool has never been byte-deterministic across page loads (the cast's
per-load phase), so the geometry is the admissible evidence and it is unchanged.

### The rope on the phone
`output/mobile-s38/pixel7-3-rope.png` — 412x915, thief parked on the rope's lane neighbour, rope
**LIVE** (`METER 1.014x`, legend `ROPE LIVE · WALK IN`), rope cell [56,24], square 23.22 CSS px.
Delivered rope ink, measured by difference (plate+pellets alone vs plate+pellets+cast, thief walked 26
squares away, ghosts hidden, camera pinned on the rope): **45.7 x 52.2 CSS px** for the whole object
including its appendix glow and contact shadow. The rope object's own opaque ink is
`ROPE_ART_COIL_CELLS` 1.35 squares wide = **31.4 CSS px** at that square. On the desktop board the same
object lands at 25.9 CSS px, so the phone delivers the rope 1.21x larger.
