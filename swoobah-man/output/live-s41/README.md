# S41 · CYAN IN THE ENGINE — the live test (round 5: S43-verify residuals closed, and VIOLET wired in)

Cyan's Spine render sheets wired into the board behind `?cast=s41`, in two variants
(`cyan` and `cyan-gloss`, selected with `?cast=s41&variant=gloss`), photographed over the same
3.0 seconds in two traces and three passes each. Nothing else on the board moved — the other three
ghosts, the thief, the warden, the rope and the whole S38 draw path are untouched, and with
`?cast=s38` the board is byte-identical to HEAD (§6).

---

## 0 · Round 5 — the S43-verify residuals, and VIOLET

`output/verify-s42/VERDICT-3.md` returned **PASS** on the rim itself with six residuals. All are
closed, and violet is wired in beside cyan.

| # | residual | what changed |
|---|---|---|
| 2 | LB3's floors were 0.46/0.20 of the measured value, and LB3 stayed green under `--control` | **LB3 is now INFORMATIONAL — printed, counted toward nothing.** The pass-isolated repair does not exist: `(near on−off) − (far on−off)` has a far term that is IDENTICALLY zero (s = 0 there, so `s41LavaRim` returns before drawing), so the repair collapses into LB4 — which already measures it, at ⅔ floors, and which *does* go red under the control. Keeping both would count one claim twice. `_qa-lavabounce.mjs:352-370` |
| 3 | LB6 had no must-fail | **`--control=fill`** bakes the s41 warm copy as the OLD S38 whole-body fill (`?rimfill=on` → `s41RimSprite` calls `litSprite(..., 'source-atop')`, the S38 bake verbatim) and LB6 goes red. `js/xlplay.js:1285-1291`, `:3305-3310`; `_qa-lavabounce.mjs:487-497` |
| 5 | the 25° hue cap is enforced before 8-bit rounding; measured p95 27.0, 21 % of pixels over | **the bake cap is 21°** so the rounding has room. Re-measured with the verifier's own instrument (`output/verify-s42/_rim_analyse.py`, output kept as `rim-remeasure-s44.txt`): **p95 23.5–24.0°** across all six sheets (was 27.0–27.8), chroma ratio 0.9–1.55 (was up to 1.73). `js/xlplay.js:1374` |
| 4 | `measure-live.py` not re-runnable; README contradicted its own JSON | `measure.json` now carries **`magma_frac` per frame** and **`summary.under_2_frames`**, so the claim needs no image files; the README quotes them (§6). `build-live-media.py` also skips a set whose full frames were trimmed instead of dying. |
| 7 | `LB1 inner undefined` | prints the real fields: `band 0.3 of mean R, fading to 1.8x · hue cap 21 deg (bake)`. |
| 1 | `_qa-blink.mjs` K1 red on s38 for pink, on HEAD *and* pre-S43 | **instrument fixed, game untouched** — see §0.2. |

### 0.1 · What the tighter cap cost, and where the warmth went

A 21° cap on a cyan body is a hard limit: cyan's hue is −171.5°, so the rim's target sits at 167.5°
where `sin` is 0.22 — **b\* cannot move far**. Measured, db\* fell +0.6 → +0.3. Raising the CHROMA
bound to compensate was tried and made it **worse** (|cos| is 0.98 there, so chroma amplifies the
*cyan* axis: db\* −0.1 and the hue turned 5.5° AWAY from the ember); that experiment is recorded
beside the constant in `js/xlplay.js` and reverted. So the load-bearing axis for a hue-capped rim
on a cyan body is **L\***, and the gate follows it: LB4 keeps a small b\* floor so the warmth cannot
vanish or reverse, and **LB5 measures the flicker on L\*** — the flicker scales the rim's ALPHA, so
15 % of dL\* +2.9 is a swing you can weigh where 15 % of db\* +0.3 is not.

```
  PASS  LB1  rim copies 6 of 14 · alpha 0.85 · band 0.3 of mean R, fading to 1.8x · hue cap 21 deg (bake)
             body mask 811px (rim 199 / centre 270 / far 87) · pass moved 329px max 103
  PASS  LB2  near [28,23] s=1.000 towards [0.00,1.00] · far [1,13] s=0.000
  INFO  LB3  near rim rgb(113,125,118) vs far rim rgb(66,103,111) · db* +10.5 · dL* +9.8   [NOT COUNTED]
  PASS  LB4  at s=1 db* +0.3 (floor +0.2) · dL* +2.9 (floor +1.9) · hue turned +0.7 deg TOWARD the ember
             · da* -0.8 (NOT a floor) · far-side rim db* -0.0
  PASS  LB5  rim L* swing 0.53 (floor 0.35) · far-third swing 0.00 (ceiling 0.10) · sign tracks: true
  PASS  LB6  centre 270px dL* +0.1 (ceiling 3.0) · rim hue drift -0.7 deg (ceiling 25)
  5 assertions · 0 failed · GREEN  [cast=s41, cyan]

  --control        CORRECT (LB4+LB5 red, LB1/LB2 green)
  --control=flat   CORRECT (LB5 red, LB1/LB2 green)
  --control=fill   CORRECT (LB6 red, LB1/LB2 green)
                   centre rgb(90,142,139) -> rgb(153,125,99) · dL* -1.1 · hue drift -104.4 deg
                   · centre da* +24.3 db* +22.5      <- Tim's complaint, reproduced on demand
```

### 0.2 · `_qa-blink.mjs` K1 — the instrument measured the board, then it measured the body

K1 counted `L > 170` over the ghost's **BOX**, skipping only `alpha === 0` — and the game canvas is
opaque, so nothing was skipped. A patrol phase that parks pink beside magma filled the box with
lava-lit plate and S37 bounce fill; the eye ink is a few dozen px inside it, so the count barely
moved when the lid came down. Red on a build whose lids are perfect, on HEAD and on the pre-S43
tree alike.

Two steps, because the first was not enough: masking to **the ghost's own pixels** (an A/B against
the same frame with the ghost layer hidden) fixed the plate but not the claim — violet and pink
carry bright BODY HIGHLIGHTS in their top 45 % (after the mask: cyan 69→13 ✓, white 74→12 ✓,
violet 147→103 ✗, pink 174→147 ✗). So the region is now **the lid's own footprint**: the ghost is
PARKED (`dir = null`, the state `ghostsInit()` starts every ghost in) so the two instants differ
only by the lid, and only the pixels that differ are counted.

```
  ok   K1  cyan 74->0 px of 142 lid px | violet 76->2 px of 160 | pink 87->16 px of 184 | white 73->3 px of 165
  5 ok · 0 failed        (3 loads, all 5/5)
  --control=never -> K1 RED   ·   --control=sync -> K2 RED     (both still bite)
```
No file under `js/` was touched for this.

### 0.3 · Violet

Wired at ghost index **1**, proved from the code (`GHOST_COLOURS = ['cyan','violet','pink','white']`,
`js/xlplay.js:1129`, and `art.ghost[GHOST_COLOURS[i]][g.dir]` at `:4942`). One paint, both figures:

```
BOTH   g0 cyan   cell 60x56 root 30,52 idle/front cell  7/12 @12fps
       g1 violet cell 60x62 root 30,58 idle/front cell 13/16 @16fps
       g2 S38   |  g3 S38
BLINK TABLE [{"index":0,"figure":"cyan","s41Ms":3200,"s38Ms":3200,"offsetMs":0,"agree":true},
             {"index":1,"figure":"violet","s41Ms":4000,"s38Ms":4000,"offsetMs":400,"agree":true}]
```
Violet's beats, swept on its own schedule (`beats-s44-g1.json`): **blink period 4000 ms offset 400 →
cells 0/1/2 at 40 ms each**; **power 0→11 then wraps** at 30 fps inside one 500 ms strike; **idle
cell 15 of 16 @16 fps on a 60×62 sheet** — violet's own cell count, not cyan's; turn pure under a
reversed paint order. Captures: `live-violet-30fps.gif` · `-bare` · `-posed` (idle 2.00 s + power
1.00 s, blink at frames 11–14) + strips, `measure-g1*.json`, `head-lstar-g1.json`.

> **FINDING — violet cannot clear the 2.0 visibility floor on this board, and it is the figure, not
> the lava.** All 90 live frames read 1.15–1.42, and **the posed run on ordinary lane stone reads
> 1.70–1.80** — where cyan reads 2.10–2.29 on the same kind of stone. The cause is lightness:
> violet's ink is `rgb(109,85,155)`, **L\* 41.2**, against a lane at L\* 31.9; cyan's is
> `rgb(73,141,149)`, **L\* 54.8**. The magma cut changes nothing here (90 → 90). This is a rig
> decision — violet needs roughly **+8 L\*** or an outline — not an engine one, so it is reported
> rather than tuned around. The rim itself behaves on violet: head chroma min **26.8** and the head
> never comes within **85°** of the ember hue (`head-lstar-g1.json`), so it is not washing.

---

## 0 · Round 4 — Tim's S43 rulings

**ORIGINAL wins, gloss lapses, cyan approved.** Everything below is the original sheet. The gloss
figure, its captures and its measurements are deleted; the `variant` hook stays and is **inert**
(`tools/s41/cast-s41-install.py` → `VARIANTS = []`, with the comment saying so; put a name back in
that list and `sheets-<name>/` installs again and `?cast=s41&variant=<name>` selects it).

### 0.1 · The lava bounce on an opaque sprite is a RIM, not a fill

Tim, on the S42 live GIF: around frame 60 the bounce turned cyan's whole top brown-grey. Measured,
on his own frame — the head is the top 30 % of cyan's alpha (`tools/s41/head-lstar.py`):

| cyan's head, over the same 3 s | BEFORE (fill) | AFTER (rim) |
|---|---|---|
| L\* min / mean / max | 45.88 / 49.47 / 54.14 | 45.88 / **51.01** / 59.63 |
| **chroma C\*** min / mean / max | **4.61** / 14.27 / 30.97 | **11.53** / 17.24 / 21.47 |
| **hue distance from the ember** min / mean / max | **7.3°** / 126.8 / 170.1 | **133.0°** / 158.5 / 170.1 |

The two numbers that ARE the complaint: at its worst the old fill pulled the head to within
**7.3° of the ember's own hue** with chroma collapsing to **4.61** — that is not cyan any more, it
is grey-brown lava paint. The rim never comes within **133°** of the ember and never drops below
**11.53** chroma. Cyan stays cyan. Side by side, same frames: **`live-cyan-bounce-before-after.gif`**
(before left, after right) and `head-lstar-strip.png`; the pre-fix film is kept as
`live-cyan-prefix-30fps.gif` / `-strip.png`.

**How it is built** (`js/xlplay.js`): the rim is two halves, and which half does what is the design.

* **BAKED once per sheet, at load** (`s41RimSprite`, `:3110`) — the EDGE MASK and the COLOUR BOUND.
  Through the same discipline as `litSprite`: wait for `decode()`, build, PROVE the sheet drew,
  retry, and hand it back through `exportSprite` as an **Image, never a canvas** (S28's 13k).
  * the mask is **distance to the silhouette ≤ 30 % of the sprite's mean radius**, full at the
    boundary, fading inward over 1.8 band-widths (two chamfer passes per cell);
  * the colour is moved toward the ember **in Lab** with the hue rotation capped at **25°**
    (`S41_RIM_HUE_DEG`) and chroma capped at ×1.30 / +14, L\* at +14. Because the baked pixel IS
    the bounded destination colour, drawing it at any alpha ≤ 1 can only interpolate toward that
    bound — the cap is an upper bound on what the pass can EVER do, not an average it happens to
    hit. The centre gets alpha 0, so "the centre moves ≤ 3 L\*" is true by construction.
* **DRAWN per frame** (`s41LavaRim`, `:1424`) — the DIRECTION and the FLICKER, both reused from S37
  unchanged: the same `lavaBounceAt()` proximity and direction, the same three bands
  `[1, 0.45, 0]` collapsed onto the dominant axis, the same `lavaBounceFlicker()` multiplier
  (5aad383a) on the rim alpha. Nothing allocates. `__lavaBounceOff` / `__lavaFlickerOff` still bite.

**Two corrections this earned, both worth banking.**
1. *"Outer 30 % of the radius from the centroid" is exact for a disc and wrong for a bell.* Cyan's
   farthest point from his centroid is a hem corner, so a radial `r ≥ 0.70 R` shell is a sliver
   that lands on the ANTI-ALIASED edge. Measured: the first cut moved 135 px and **not one was
   inside the body mask** — a fringe, not a rim. The band is now measured *inward from the
   silhouette*, which is the same 30 % everywhere on any shape.
2. *For a hue-capped rim, `b*` is the warmth axis and `a*` cannot be.* Cyan's ink is Lab a\* −20 /
   b\* −3 (hue 171°); the ember is a\* +52 / b\* +58 (hue 48°). Rotating 171 → 48 is −123°, the cap
   allows 25, so the target is hue 146° = a\* −21.8 / b\* +14.7: **b\* moves +17.7 and a\* moves
   −1.8, the wrong way by a whisker.** An a\* floor on a hue-capped rim is unreachable by
   construction, and the pass duly measured da\* −0.9. That is why the restated gate has no a\* floor.

### 0.2 · `_qa-lavabounce.mjs --cast=s41` — LB3/LB4 restated, LB6 new

Without `--cast=s41` **nothing changes**: same URL, same squares, same five assertions, same
numbers, on the S38 sprites, which S43 does not touch. Re-run to confirm: `5 assertions · 2 failed`
— LB1/LB2/LB5 green and LB3/LB4 red, exactly the S37h defect state that has stood since.

The S37 floors (+16 a\* / +26 b\*, whole body, fill at alpha 0.85) are wrong for a rim three ways:
the whole body is the wrong region, 0.45 is not 0.85 (S37h moved the alpha and left the floors —
the standing defect), and a\* is not the warmth axis (§0.1). Tim's ruling answers the question the
defect was really asking — floor or alpha? — with neither: **rim**. So in this mode only:

```
  PASS  LB1  rim copies 6 of 14 sheets · alpha 0.85 · hue cap 25 deg · body mask 811px
             (rim 199 / centre 270 / far 87) · pass moved 328px max 108 · mean R 11.2px, band 3.4px
  PASS  LB2  near [28,23] s=1.000 towards [0.00,1.00] · far [1,13] s=0.000
  PASS  LB3  SPATIAL (RIM) — warmer AND lighter than the same rim away from the magma
             db* +10.8 (floor +5, margin +5.8) · dL* +9.8 (floor +2, margin +7.8) · da* +5.4 (NOT a floor)
  PASS  LB4  EXACT (RIM) — pass on vs off on the lava-facing rim, at s=1
             db* +0.6 (floor +0.4) · dL* +2.9 (floor +1.8) · hue turned +4.0 deg TOWARD the ember
             · da* -0.5 (NOT a floor) · far-side rim db* -0.0
  PASS  LB5  THE FLICKER — rim b* swing 0.15 (floor 0.10) · far-third swing 0.00 (ceiling 0.05)
             · sign tracks the multiplier: true
  PASS  LB6  CEILING — centre 270px dL* +0.1 (ceiling 3.0) · rim hue 162.1 -> 158.1 deg
             = drift -4.0 deg (ceiling 25) · centre da* -0.2 db* +0.1
  6 assertions · 0 failed · GREEN  [cast=s41, cyan]
```

**The floors are derived, not copied off this run**: each sits near two thirds of what the shipped
pass measures — the same relationship artotty's +16/+26 had to the S37 fill — and every row prints
measured / floor / margin so the relationship stays auditable. **LB6 is the new ceiling** and it is
what stops a rim becoming a wash again.

**The controls.**
```
  --cast=s41 --control       6 assertions · 2 failed · RED
    control verdict: CORRECT (LB4+LB5 red, LB1/LB2 green; LB3 measures the rendered picture
    incl. the plate and LB6 is a ceiling — neither is this control's claim)
  --cast=s41 --control=flat  6 assertions · 1 failed · RED
    control=flat verdict: CORRECT (LB5 red, LB1/LB2 green)
```
`--control` claims LB4 and LB5 because those isolate the pass by an A/B at one clock on one pose.
It does **not** claim LB3: that compares cyan beside magma with cyan away from it, and most of the
difference is the PLATE — suppressing the pass does not take the lava out of the board (measured:
LB3 stays green under the control). And a ceiling cannot be broken by removing the pass, so LB6 is
not its claim either. LB6's natural must-fail is the pre-S43 fill, and that measurement is §0.1.

### 0.3 · Gate 6a — open magma is not a lane

6a asks whether the character reads against what it is standing on, and answers with a WCAG ratio
against the plate. Where the plate is a self-lit `rgb(230,45,10)` field, that ratio is a statement
about the lava. Magma is now excluded from the denominator **by the plate's own colour** — Lab
a\* ≥ 40 **and** b\* ≥ 35 — in `_qa-player-art.mjs` (`magma_mask`) and in
`tools/s41/measure-live.py`, the same cut and the same thresholds.

**The cut, proven on the plate, printed by the gate:** 24 of 15,876 plate px are magma, mean
`rgb(130,20,10)` = Lab a\* +45 / b\* +36; the lane mean is `rgb(63,26,53)` = a\* +22 / b\* −10. The
two populations are far apart and the threshold sits between them.

* **`_qa-player-art.mjs` on s38: `VERDICT 13 of 13 passed · GREEN`.** 6a reads U 4.45 / D 3.99 /
  L 3.53 / R 4.04 — *unchanged*, because 0 of the 314 annulus px on the thief's square were magma.
  The cut is in place and costs the s38 numbers nothing.
* **On the s41 live capture:** frames under the 2.0 floor go **23 → 7** of 90 (live) and **25 → 8**
  (bare); the mean ratio goes 2.094 → **2.450** and the worst 1.177 → **1.612**.
* **The 7 that remain are honest.** They are frames 51–57, where **88–91 % of the pixels under
  cyan are magma** (471 of 531 on f56) — he is standing over open lava with ~60 lane pixels left,
  and those are the bright lit rim of the magma field. The cut removes the lava from the
  denominator; it cannot invent lane where there is none. That is a board fact, not an art defect.

### 0.4 · Byte identity — 3 of 3 runs, md5 exact

`px-HEAD.bin` md5 `3162599807729f39773c3412faac84f4`; `px-s43v1..3.bin` all identical, 0 differing
pixels of 1,169,728. Every S43 change is inside an `s41()` branch, a new function only the s41 path
calls, or a gate.

---

## 0 · Round 3 — what the S42 verification changed

`output/verify-s42/VERDICT.md` returned s38 clean (play 72/72, every gate green, 0 differing bytes)
and three medium defects plus three low ones inside the s41 branch. All six are fixed; everything
below was re-captured on the fixed engine and on the re-rendered sheets.

| # | sev | finding | what changed |
|---|---|---|---|
| A2 | med | the `turn` clip came from a **paint-side memo** stamped with the clock the paint first *saw* a facing change — so what was drawn at clock T depended on paint history | the memo and its `__s41ResetBeats` hook are **gone**. `s41TurnMs(i)` derives the beat from the walker's own record — `g.pdir` (the heading it came in on, set by `updateGhosts` at the junction) and `g.prog × msPerCell` — which is exactly what R4's `ghostTurnLean` reads and `_qa-ghost-trace` gates. `js/xlplay.js:1350-1372` |
| A4 | med | `rec.fps` / `rec.loop` / `rec.seconds` were in the record and **read by nothing**; `power` (manifest: loop @ 30 fps, 0.4 s) was stretched as a one-shot over 500/1000 ms | the loader grew `clipMs` / `loopFrameAt` / `onceFrameAt` / `cycleFrame` (`js/castset-s41.js:196-244`). `power` is now a **LOOP at the sheet's own 30 fps**, phase from the state's start clock; `turn` and `blink` take cell count *and* fps from the record, so a 5-cell turn is 200 ms and is not squeezed into a 120 ms constant. `S41_TURN_MS` is deleted. `js/xlplay.js:4522-4560` |
| A3 | med | the engine's 0.9 Hz `ALIVE_BREATH` scale was multiplied into every s41 blit **in phase** with the rig's keyed bob | **no engine deformation on the rigged set.** R7's own rule ("a keyed clip stands the shorthand down") now applies to all of it: the breath scale, the strike squash, the sprint stretch, `g.stretchX/Y` and `g.lean`. What is left is the blit on the root — no transform at all. The shadow and the shockwave ring stay: they are engine work on the board, not deformation of the character. `js/xlplay.js:4572-4588` |
| D | low | the base page fetched **and lit** all 14 `cyan-gloss` sheets it would never draw | `load({figures, variant})` builds only the resolved figures, `ensure(fig)` builds one later, and `figureFor` answers off the **manifest** rather than the loaded sheets. Measured: `progress.want` is **14** on `?cast=s41` and 14 on `&variant=gloss` (it was 28), and `__castS41().built` is `{"cyan":true}` on the base page. `js/castset-s41.js:95-160` |
| 5 | low | a QC record + three arrays allocated on every cyan frame, for a tool | the record is built **only once an instrument arms it** — `__s41Drawn(i)` arms it, `?drawn=on` arms it before the first paint. The cell pair and the blit rect are reused scratch, and `ghostRectDrawn` is copied in place so no two figures can alias one array. `js/xlplay.js:1289-1316`, `:4592-4607` |
| 6 | low | the odometer-driven `move` ran 14 cycles/s (224 sheet-cells/s) during the 28 cells/s tik sprint — a strobe | while the ghost is the chaser the cycle rate is **capped at the ordinary walk's** and driven off `play.tik.atMs`, still a pure function of the clock. The feet slide for the ~0.2 s of the dive; a strobing sprite is worse. `js/xlplay.js:4534-4544` |

**Not fixed, documented instead (finding 6, second half).** `updateGhosts` does `g.step += 1` when a
ghost picks a direction from standstill without travelling, which jumps the move phase by 8 of 16
cells on every restart. It is not a 2-line paint-side fix: the odometer is `g.step + g.prog` and the
paint cannot know how many of those increments were travel-free without new state, and `updateGhosts`
is shared with the S38 path, where changing it would move the byte-identical default. It is visible
only on the first frame after a spawn or a strike.

**A bug of my own, found by the probe and fixed:** `var s41DrawnOn = false` was declared *below* the
URL parser that sets it, so hoisting let `?drawn=on` be assigned and then immediately overwritten.
The flag reported `false` while the record still worked, which is the kind of half-truth an
instrument must not have. Declared above the parser now (`js/xlplay.js:1289`).

### The proof the beats behave (`beats-s42.json`, `tools/s41/_probe-beats.mjs`)

Every number below is what the PAINT recorded (`__s41Drawn(0)`) at a pinned clock and pinned walker
state — nothing is re-derived.

* **POWER loops at the sheet's own fps.** One 500 ms strike, sampled every 10 ms: the cells run
  `0,0,0,0,1,1,1,2,2,2,3,3,3,3, … ,11,11,11` and then **wrap** to `0,0,0,0,1,1,1,2,2,2` — 12 distinct
  cells, reaches 11, one wrap, ~33 ms a cell = **30 fps**, all inside one strike. The only sample
  that is not `power` is dt = 500 exactly, where the strike state ends.
* **TURN is pure.** The same `prog` sweep painted **forward and then backward** at a fixed clock
  gives byte-identical rows (`pureUnderReversedPaintOrder: true`). Cells `0×6, 1×6, 2×6` over the
  sweep, last turn at `prog 0.425` = **118.1 ms**, first `move` at `prog 0.45` — the 120 ms the sheet
  declares, honoured to the sample. With `pdir` null the same clock draws `move`, not `turn`.
* **BLINK runs its three cells.** u = 0/20/39 → 0, 40/60/79 → 1, 80/100/119 → 2, 120/200 → none.
* **IDLE is pure.** The same clock painted after a different paint history gives the same cell.

### The sheets were re-rendered again after the last install

`output/spine-s41/cyan/sheets{,-gloss}/` were re-rendered at 17:28–17:30, **after** the 17:11 install
this folder's round-2 capture used. Only the three `idle-*` PNGs changed, and they changed the thing
the verifier measured: head-top rows went `[4,2,2,1,2,2,4,5,6,6,6,5]` (**5 board px peak-to-peak**)
→ `[4,3,2,2,2,3,4,4,5,5,5,4]` (**3 board px**, Tim's ±1.5 ruling). Re-installed before capturing; all
28 sheets now md5-match their rig folders.

### fps, after the hot-path fixes

240 frames of `update(16.7)` + a full repaint, headed Chrome: **s41 avg 1.56 ms / p95 2.30**, s38 avg
1.88 / p95 2.60. The s41 path is now *cheaper* than s38 — removing the per-blit transform and the
per-frame allocations more than paid for the branch (it was +0.015 ms at verification time).

---

## 1 · What to look at

| what | file |
|---|---|
| **ORIGINAL vs GLOSS, same frame, side by side** | `live-cyan-orig-vs-gloss.gif` (and `-bare.gif`) |
| cyan on the real board, 3 s at 30 fps | `live-cyan-30fps.gif` · `live-cyan-strip.png` |
| the same on the **bare plate** — no lava bounce, lanterns, shadow, pellets, lava breath | `live-cyan-bare-30fps.gif` · `live-cyan-bare-strip.png` |
| the **gloss** variant, live and bare | `live-cyan-gloss-30fps.gif` · `-strip.png` · `live-cyan-gloss-bare-30fps.gif` · `-strip.png` |
| **the beat evidence** — power loops 0..11 and wraps, turn is pure, blink runs 3 cells | `beats-s42.json` (§0) |
| **the IDLE + BLINK + POWER window** (posed, §5) | `live-cyan-posed-30fps.gif` · `-strip.png` · `live-cyan-posed-bare-*` |
| the cropped frames every gif is built from | `frames-*/crop/` |
| the numbers | `measure.json` · `measure-bare.json` · `measure-gloss.json` · `measure-gloss-bare.json` · `measure-posed.json` · `measure-posed-bare.json` |
| each run's own record — clock, cellPx, and the sheet+cell the paint drew, per frame | `capture.json` · `capture-gloss.json` · `capture-posed.json` |
| the replayable state traces | `trace-live.json` · `trace-posed.json` |

## 2 · The install

`python tools/s41/cast-s41-install.py` → **two figures, 14 sheets each**:

| figure | source | cell | root | tall | hover | clips |
|---|---|---|---|---|---|---|
| `cyan` | `output/spine-s41/cyan/sheets` | 60×56 | (30, 52) | 45 | 3.0 | blink · idle · move · power · turn |
| `cyan-gloss` | `output/spine-s41/cyan/sheets-gloss` | 60×56 | (30, 52) | 45 | 3.0 | the same |

`idle-{front,side,back}` 12 cells @ 12 fps loop · `move-*` 16 @ 20 loop · `power-*` 12 @ 30 loop ·
`turn-*` 3 @ 25 once · `blink-{front,side}` 3 @ 25 once. Plus `eyes.json` and a `blink_clip` rect
per skin (front `[14.696, 9.272, 30.087, 13.543]`, side `[16.446, 9.272, 30.087, 13.543]`).

Three things round 2 changed in the installer:
* the gloss render is a sibling **sheets folder** (`sheets-gloss/`), not a sibling figure folder, so
  discovery walks `output/spine-s41/<fig>/sheets-*` and installs each as `<fig>-<variant>`;
* `sheets.json` renamed the hover key to `hover_mean_board_px` — the `blink_clip` derivation reads
  both spellings, and getting this wrong would have put the lid rect 3 px high;
* `sheets.json` now carries an `anim` field, and for move it is **per skin** (`move`, `move-front`,
  `move-back` — the rig needed one animation per skin to key the per-skin lean). The clip/skin
  split is taken from the **file name**, never from `anim`; `anim` is carried into the manifest as
  a record only.

Gloss checked at install: alpha channel **byte-identical** to `sheets/` on all 14 files, mean |RGB|
delta on the body 2.03–2.19 per sheet.

## 3 · How it was captured

`node tools/s41/live-capture.mjs [variant] [mode]` — headed Chrome (device-truth law: headless
lies), desktop viewport **1600 × 900, DPR 1**, canvas **1568 × 746**. Server `node serve.mjs 5188`.

| run | command | URL |
|---|---|---|
| original, live | `node tools/s41/live-capture.mjs` | `…/boardxl.html?cast=s41` |
| gloss, live | `node tools/s41/live-capture.mjs gloss` | `…?cast=s41&variant=gloss` |
| original, posed | `node tools/s41/live-capture.mjs "" posed` | `…?cast=s41` |
| bare plate | (pass B of each run) | as a URL: `…?cast=s41&layers=off` |

**The clock pin.** Drift parked with `window.pinDrift(0)`, the play clock with
`SwoobahXLPlay.__pinClock(ms)`. Every run is a trace plus three passes:

0. **TRACE**, built once and **cached to disk**. The gloss run reuses `trace-live.json` byte for
   byte, which is what makes the A/B comparable: base and gloss are **frame-identical** — same
   clip, same skin, same cell, same blink cell, same destination rect on all 90 frames (verified
   from the two `capture*.json` records) — so the only thing that differs is the sheet.
1. **PASS A** the full board · 2. **PASS B** `B.draw{marks,lanterns,breath:false}` + the engine's
   `layersOff` seam · 3. **PASS C** the ghost layer hidden — the plate under cyan, which is the
   denominator the gate's own visibility metric needs.

Clocks run **8033.3 → 11000.0 ms** in both traces.

> **A capture bug worth banking.** boardxl.html's `tick()` keeps running while `P.animating()`, and
> it calls `P.update(dt)` and repaints. Between two of the harness's per-frame `page.evaluate` round
> trips that loop got to run — stepping the ghost behind the trace's back and stamping the turn
> beat's memo with the LIVE clock while the capture painted at a PINNED one, so `clock − memo.at`
> went negative and the 120 ms turn one-shot pinned on forever. Measured: **59 of 90 posed frames
> came out `turn`**, and base vs gloss disagreed on 4 frames despite replaying one trace. Fixed in
> the harness, not the page: `requestAnimationFrame` is stubbed for the duration of the capture, and
> `SwoobahXLPlay.__s41ResetBeats()` clears the turn memo before every pass. After both, base and
> gloss are frame-identical and the posed window is exactly idle → power → idle.

## 4 · The crop window and the A/B

`python tools/s41/build-live-media.py` builds every crop, gif, strip and the two A/B files.

* **Window 160 × 120 BOARD px = 93 × 70 canvas px**, ×6 nearest-neighbour → 558 × 420.
* **It follows cyan's root** (the lane ground line, mid-figure — the sprite's only anchor), and
  **both variants use the same centres**, taken from the base capture's recorded rects.
* `live-cyan-orig-vs-gloss.gif` is ONE file: the same frame, ORIGINAL left, GLOSS right.

**The number to know before judging the art.** The rig is authored at board scale (tile 27.5 board
px, cyan 45 board px tall) and this desktop board draws a tile at **16.0–16.6 canvas px**. So **one
board px is 0.58–0.60 canvas px** and cyan is about **27 canvas px tall on screen** — the sheet is
downscaled to ~60 % before it reaches the glass.

## 5 · What each 3 s window contains

| trace | contents (from the paint's own `drawn` record) |
|---|---|
| **live** | `move/side` 54 · `move/front` 28 · `turn/side` 4 · `turn/front` 4, **blink on frames 47–50**. Cyan walks the whole window — a ghost on a live board is never parked, so `idle` and `power` cannot appear in it. |
| **posed** | `idle/front` 60 (**2.00 s**) · `power/front` 30 (**1.00 s**), **blink on frames 47–50**, inside the idle. |

**The posed trace is posed and is labelled so.** The clock alone advances; the game is not stepped.
Both states in it are states the engine itself writes: `ghostsInit()` starts every ghost at
`dir: null` — the mapping table's declared "standing" → `idle` — and `spookAtMs` is the field the
engine's own spook writes, fired here at frame 55 (after the blink) and left to run its
`GHOST_SPOOK_MS`. There is no power-pellet state in this game to reach `power` by playing; the S40
contract already records that hook as unwired (`play.powerUntilMs`).

### The blink check (round 2: three DISTINCT cells)

Round 1's blink sheet had three identical cells; round 2's are three poses — measured 106 / 90 / 87
differing pixels between them (closing / closed / opening). **The overlay honours the timing.** `u`
is ms since this blink's own start, span `BLINK_CLOSED_MS` = 120, sheet 3 cells, so `onceFrame`
gives cell 0 over 0–40 ms, cell 1 over 40–80, cell 2 over 80–120 — **40 ms a cell = the sheet's
declared 25 fps**, driven off `play.clockMs` alone. Photographed: at cyan's 9600 ms blink the
capture sampled frames 47/48/49/50 at u = 0 / 33.3 / 66.7 / 100 ms and the paint recorded blink
cells **0, 0, 1, 2** — every cell shown, in order, in both variants and in the posed run.

It is still an **overlay clipped to the eyelid rect**, not the whole cell: the blink sheet is the
whole figure, so blitting it whole over a bobbing frame would draw a second body and substituting
it would freeze the figure. The rect is measured once at install from `eyes-setup.json` and padded
3 px; everything inside it but outside the lid is body colour over body colour. It rides on `idle`
*and* `move`. The S38 lid ellipse (`drawGhostLids`) does not draw for cyan on s41.

## 6 · The measurements

`python tools/s41/measure-live.py <frames-dir>` — one instrument for every variant. Body mask =
**the sprite's own sheet alpha at the cell the paint says it drew** (`capture.json`'s `drawn`
record, written by `drawGhostS41`); the measurement never re-derives the sheet or the cell from the
state. Lane ring = a 5 px band starting 3 px outside that alpha. L\* is CIE L\* (0–100). The
contrast is the **gate's own formula, verbatim from `_qa-player-art.mjs` 6a** (the play gate's 1a):
WCAG ratio of the character's mean ink RGB against the same pixels with **no character on them**
(`frames-plate/`), floor **2.0**.

| variant | pass | specular peak L\* min / mean / max | mean body L\* | mean lane L\* | peak − lane | ratio min / mean | frames < 2.0 |
|---|---|---|---|---|---|---|---|
| **original** | live | 90.38 / **93.18** / 96.97 | 55.11 | 34.32 | 58.86 | 1.612 / **2.450** | **7 / 90** (23 before the magma cut) |
| **original** | bare | 90.05 / 92.87 / 96.64 | 54.05 | 32.88 | 59.99 | 1.492 / 2.350 | 8 / 90 (25 before) |
| original *posed* | live | 90.44 / 92.69 / 94.92 | 54.44 | 28.64 | 64.05 | 2.115 / 2.217 | **0 / 90** |
| original *posed* | bare | 90.44 / 92.57 / 94.35 | 53.47 | 26.93 | 65.65 | 2.095 / 2.145 | **0 / 90** |

**Round 4 note.** The gloss row is gone — Tim ruled the original wins. The numbers above are the
original sheet measured on the S43 rim engine with the magma cut in the denominator, so they are
not comparable line-for-line with round 3's: the rim lifts the specular peak (the edge is brighter
than the old fill made it) and the magma cut lifts every contrast figure.

> **FINDING — the 7 frames that stay under the floor are the ones standing ON the lava.**
> Quoted from `measure.json`'s own `under_2_frames`, which now carries the number that
> explains each one: **f50, f51, f52, f53, f55, f56, f57** — magma fraction **76.9–89.9 %** of the pixels under cyan,
> ratios 1.611–1.937. 2 of the 7 (f50, f51) are BELOW 85 %, so "88–91 %" — which is what an
> earlier draft of this file said — was wrong on both the frame list and the range; the
> conclusion it drew was right for the wrong numbers, which is worse than being wrong. The
> magma cut removes magma CORES (a* ≥ 40 & b* ≥ 35, 0.15 % of the plate); the lava's bright
> lit rim (a* 25–40) stays in the denominator, which is exactly why these seven still read
> low. It cannot invent lane where there is none. **The claim is reproducible without the
> trimmed frames**: `measure.json → summary.under_2_frames`, and every frame row carries
> `magma_frac`.

## 7 · Reproducing

```
node serve.mjs 5188                              # one server per game (hygiene law)
python tools/s41/cast-s41-install.py             # both variants -> assets/cast-s41
node   tools/s41/live-capture.mjs                # original, live   (writes trace-live.json)
node   tools/s41/live-capture.mjs gloss          # gloss, the SAME trace
node   tools/s41/live-capture.mjs "" posed       # idle + blink + power
python tools/s41/build-live-media.py             # crops, gifs, strips, the two A/B gifs
python tools/s41/measure-live.py output/live-s41/frames-live      # and -bare / -gloss / -posed

# the byte-identity proof, s38 must not move
node tools/s41/_probe-s41.mjs dump s38 HEAD      # on a clean tree
node tools/s41/_probe-s41.mjs dump s38 now       # with the change in
```

Re-running `measure-live.py` needs the full-canvas frames, which §8 trims away — re-run
`live-capture.mjs` first (~4 min a run) and the traces on disk make it reproduce exactly.

## 8 · PROOF 1 — `?cast=s38` is byte-identical to HEAD

The dump pins the drift clock, pins `play.clockMs` to 8000, hides the ambient ghost layer, repaints
through the page's own two draw calls and reads the canvas out in the same tick.

**Round 3, after every S42 fix: 7 of 7 runs byte-identical. 0 differing pixels of 1,169,728.**
(4 runs after the engine fixes, 3 more after the `s41DrawnOn` hoisting fix.) Round 2 was 6 of 6 and
round 1 was 8 of 8 on the same baseline.
All md5 `3162599807729f39773c3412faac84f4`, matching `px-HEAD.bin`. The orchestrator's own
independent run (`px-orchcheck.bin`) and the S42 verifier's (`output/verify-s42/px-verify.bin`) have
the same md5 — four separate runs of the harness across three sessions agree to the byte.

**It was not byte-identical on the first cut, and the reason is worth banking.** A static
`<script src="js/castset-s41.js">` in `boardxl.html` — a module that on s38 loads nothing, fetches
nothing and draws nothing — still moved **694 pixels of the ROPE COIL at delta 1, in 2 of 8 runs**
(HEAD itself: 0 of 6). One more resource in the load graph shifts *when the rope's lit sprite
finishes decoding*, and `drawImage` of a not-yet-decoded Image rasterises differently — the quiet
cousin of S34's lilac square, and the same mechanism as the known 1b/7a rope flake. So
`js/castset-s41.js` is **injected by `s41Load()` when the switch is actually on**, never
`<script>`-tagged, and `boardxl.html` is unmodified. `_flake-region.png` / `_flake-mask.png` are the
region and the differing pixels, kept as the record.

## 9 · Honest residuals

* **The bare plate still shows the other ghosts.** They are actors, not layers; `layers=off`
  suppresses the listed layers (lava bounce, lanterns, shadow, pellets, lava breath). Violet and
  white wander through the live crop around frames 30–60.
* **`power` is only reachable posed.** There is no power-pellet state in this game.
* **A gloss POSED run was not captured** — it is one command (`live-capture.mjs gloss posed`) and
  reuses `trace-posed.json`, so it would be frame-identical to the original posed run.
* **No gate was re-run in round 3.** The S42 verifier ran the full set on this baseline (play
  72/72, player-art 13/13, hit-visible 5/5, blink 5/5, breath 5/5, ghost-trace 6/6) and every S42 fix
  is inside an `s41()` branch, with the s38 byte-identity re-proved 7 times. `13k` and the
  warden-shadow gate encode S38 art in fixed-region samples and will need re-pinning if the s41
  default ever changes; today the default is still `s38`.
* **`g.step += 1` on a walk restart** jumps the move phase by half a cycle — documented above, not
  fixed, because the fix is in shared `updateGhosts`.

## 10 · Size — 36 MB, committable

Trimmed after the run, per the round-1 §8 cut:

* the **full-canvas frames are gone** (`frames-*/f###.png`, 3 sets × 3 passes × 90 × ~2 MB = 1.7 GB);
  `frames-*/crop/` is kept — 6 × 90 files, ~2 MB a set, and it is what every gif and strip is built
  from and what anyone actually looks at;
* `frames-plate*/` is gone entirely (its only consumer is `measure-live.py`, and the measurements
  it produced are checked in as `measure*.json`);
* the GIFs are encoded at **×3** (`GIF_ZOOM`, the brief's own figure) while the crop PNGs stay at
  ×6 for pixel-peeping — ×6 GIFs of a scrolling lava board cost 4 MB each and 8 MB a side-by-side;
* the byte-identity dumps whose md5 matches `px-HEAD.bin` are deleted — identical bytes carry no
  information beyond the line that records the run. `px-HEAD.bin` is kept as the baseline a future
  run compares against (the two `px-orchcheck*.bin` are the orchestrator's own and are left alone);
* `_prefix/crop-live` + `crop-bare` (4 MB) are the PRE-S43 crops, kept because
  `live-cyan-bounce-before-after.gif` and `head-lstar.json` are built from them and a future run
  must be able to rebuild that comparison.

Re-running `measure-live.py` needs the full-canvas frames back: `node tools/s41/live-capture.mjs`
(~4 min a run), and `trace-live.json` / `trace-posed.json` make it reproduce exactly.
