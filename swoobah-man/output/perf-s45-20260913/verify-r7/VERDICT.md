# S45 perf patch — PRIMARY verification, round 7 (2026-09-14)

VERIFY `js/xlplay.js` (uncommitted working tree, md5 `27c284fe46fa193085ea5be633762eab`)
vs `output/perf-s45-20260913/verify-r7/BRIEF-R7.md` + the round-7 addendum (items 11–15) — round 7.

**VERDICT: FAIL — 1 blocker, 2 major.** The three round-6 findings the builder set out to close ARE
closed, each with a must-fail control that fires on my own run (items 3, 4, 6). But the round's
central question resolves against the builder: **the 17-rep cell-111 flake is not the instrument and
not the light layer. It is the cyan ghost, drawn by a different code path on some loads, and it does
not happen at HEAD.** The 0-px criterion is therefore meetable — HEAD meets it — and this tree does
not.

Gate: `md5sum js/xlplay.js` = `27c284fe46fa193085ea5be633762eab`, matches the brief, run continued.
`js/boardxl.js` `a22e946b82a50fdab16510217fd0b4f9` and `boardxl.html` `664c71f7c01baa3ae811117a88405097`
are the round-4/6 bytes — nothing outside xlplay.js moved. Trees: `head` = `git archive 01c3068a`
(xlplay `6af86769…`), `new` = head + the three working files (`27c284fe…`), `r6ctl` = new with
`task-only-r7.diff` reverse-applied (`637af74f…`, exactly the round-6 md5).
Screen canvas 1568 × 746 = 1169728 px; every pixel count below is out of that.
Every number is from a command I ran; no builder figure was used as an input.

## Per item

| # | item | verdict | one line |
|---|---|---|---|
| 1 | identical-pair control, my own loop, ≥17 reps each | **FAIL** | both identical pairs flake, but with DIFFERENT shapes: the r7 pair 3/17 reps with a 657 px / max 93 residue on the cyan ghost, the HEAD pair 1/17 with a ±1 LSB resample scatter on the s38 warden. The 657 px shape never appears at HEAD (0 of 17 reps and 0 of 12 state-probe loads) |
| 2 | cell 111 NEW vs HEAD ≥17 reps, classified; s38 byte-pinned every rep | **FAIL (pin PASSES)** | 2 of 17 reps non-zero, the same 657 px ghost shape and the same rate as the identical pair, so nothing is attributable to the HEAD↔r7 delta; **s38 cam0 md5 `3162599807729f39773c3412faac84f4` on 136 of 136 checks across all four loops** |
| 3 | demanded-before-null through the real lookup | **PASS** | r7 leaves 0 demanded-but-unbuilt loop records and active = {36}; the r6 tree, same harness, same path, leaves 1 and active = {29,36} — the control fires |
| 4 | warm drain: 12/12 distinct, real play, 2-sweep give-up | **PASS** | pinned clock 12/12 distinct in one slot vs the r6 control's 3/12 on my own run; real play warmCovered 12 / warmSweeps 1 at 1× and 4×; the give-up now has a positive test |
| 5 | revisit gaps desktop-4x + rule on REVISIT-BOUND.md | **PASS with a correction** | all 12 sheets at game median 50.0 / wall median 50.0 (r6: 66.6 on 8 of 12); 22 wall gaps > 64 ms of 2176 draws (r6: 832), 22 of 22 stall-attributed, 0 schedule. One load-bearing sentence of REVISIT-BOUND.md is wrong on my machine — see the ruling |
| 6 | forced throws, restore recovery | **PASS (one clause pre-existing)** | paintDepth 0/0/0 on all four throws, nothing escapes touchResident, restore-throw 0 px and the after-control 0 px; the r6 tree leaves 201675 px and never recovers. The visible-actor throw still leaves 9487 px — 9407 px at HEAD, pre-existing |
| 7 | touch ON vs OFF, 24/24, ≥3 runs | **PASS** | the third run exists: 17 reps of r7-vs-r7 with `?touch=off` on BOTH ports, 406 of 408 frames 0 px, and the 2 non-zero are the same ghost shape that the touch-ON pair shows — i.e. the touch writes no pixel either way. Control bites: off → 0 draws / 0 paints, on → 485 draws / 123 touched paints |
| 8 | cache ≤ 60 MiB, Table D, spike | **PASS** | census 19.41 → 19.49 MB, budgeted peak 19.495, match true, six-figure projection 58.485 MiB (3 × 19.495) under 60, Table D PASS, building/oneShotQueued/syncBuilds 0; `_spike-hunt` firstDraw 0 of 0 and 0 of 4 |
| 9 | the four gates, sequential | **PASS** | `_probe-s44` GREEN purity 24/24 · `_qa-blink` 5 ok 0 failed · `_probe-ticks` 1.00/frame for all 12 s on both casts · `_evict-cancel-test` GREEN with its control caught |
| 10 | CRLF, node --check, reverse-apply, no wall clock in sheet selection | **PASS (with a named exception)** | 0 CR bytes, both files parse, reverse-apply md5 `637af74f7e7abf5421b352bbc7ba8a30` exact. No wall time in the TOUCH section. But `s41DispNow()` (js/xlplay.js:1721) IS `performance.now()` and it decides which display copy exists — see blocker 1 |
| 11 | flake discriminator: `?touch=off` on both ports | **PASS for the touch, FAIL for the tree** | the residue does NOT vanish with touch=off (2/17 reps vs 3/17 with it on), and every 64×64 touch draw runs at transform `[1,0,0,1,0,0]` → device box `[0,0,64,64]`, nowhere near the residue bbox `[530,281,558,311]`. The addendum's mechanism is refuted; the downgrade condition is not met |
| 12 | coverage ≠ residency | **PARTIAL** | the warm draws do force real work (first touch draw of 4 of the 12 sheets 20–133.2 ms), so coverage is not free; but the game drew no rope/hit sheet in 9 s of play, so the first-use ON-vs-OFF comparison measured nothing. Not proven either way |
| 13 | imageSmoothing not restored after a restore-throw | **PASS** | every draw site in js/xlplay.js (8) and js/boardxl.js (5) sets `imageSmoothingEnabled = true` and `Quality = 'high'` itself before drawing; nothing reads the canvas default, so the leak is inert — and the measured next frame after the restore throw is 0 px |
| 14 | one-shot churn after the demand-window change | **PASS** | `builtEver` 280 → 280 on BOTH trees through the real-lookup scenario, and no build-complete callback sets `.demanded` (written only at :1842 gated, :1847 one-shot request, :1962 creation) |
| 15 | is the 9.5 s LRU horizon sound? | **FAIL as written, harmless in effect** | it is derived (170 MB bench budget ÷ a layer-only census), not measured. My direct measurement found NO eviction at all within 15 s at 4× — on either a touched or a never-touched sheet — so the horizon is > 15 s here and the 64 ms constant is 200×+ conservative, not 148× |

## Items 1, 2 and 11 — THE FLAKE RULING

### What I ran

Four loops, 17 reps each, ONE server pair at a time, ports 5290/5291, `primary/chain.sh`. A rep is
four fresh Chrome launches (two builds × two casts) replaying the 90-frame live trace frame-exact and
comparing 6 frames × 2 camera clocks × 2 casts = 24 whole-canvas comparisons, plus — new this round —
the s38 cam-0 pinned dump (paint A of `visual.mjs pinned()`) taken on BOTH builds BEFORE the round
starts, md5'd against the law on every rep.

| loop | what is served on the two ports | reps with ≥1 non-zero frame | shape |
|---|---|---|---|
| A `idNEW` | the r7 tree on BOTH ports, touch on | **3 of 17** | `s41-cam3750-f88`, 657 px, max \|Δ\| 93, bbox [530,281,558,311], 29×31 — byte-identical every time |
| B `idHEAD` | HEAD 01c3068a on BOTH ports, touch on | **1 of 17** | `s38` f88/f89 at both cams, 326–357 px, **max \|Δ\| 1**, bbox ≈ [1000,307,1037,345], 38×39 |
| D `idNEWoff` | the r7 tree on BOTH ports, `?touch=off` on BOTH | **2 of 17** | the same 657 px ghost shape |
| C `nvh` | HEAD vs the r7 tree, touch on | **2 of 17** | the same 657 px ghost shape |

408 frames per loop, 1632 total, 0 page errors in all 68 reps, and **136 of 136 s38 cam-0 pin checks
match `3162599807729f39773c3412faac84f4`.**

### (a) It is NOT the light layer

The builder says the 657 px box is "outside both actor crops, on frames where the boardxl light-layer
census varies per load". I dumped the raw RGBA of both sides of every non-zero frame and looked.

`primary/smoke-1/crop-s41-cam3750-f88.png` (A | B | heat, 8×) shows **the cyan ghost**. The residue is
the ghost's own silhouette and interior — an actor, drawn by `js/xlplay.js`, not a light and not a
boardxl surface. The same check on the HEAD flake (`primary/idHEAD-5/crop-s38-cam0-f88.png`) shows the
s38 warden with a sparse single-LSB dither over the sprite.

The masking pass the brief asked for confirms it numerically. I captured a lights-only truth mask per
cast per camera (every pellet eaten so `drawBoardMarks` draws lights only, black ground, lights forced
DIRECT so there is no layer blit offset) and re-diffed the captured frames against it
(`primary/maskdiff.mjs`, `maskdiff-*.json`):

| dilation of the lights mask | 657 px frame: inside / outside | HEAD ±1 LSB frame: inside / outside |
|---|---|---|
| 0 px | 209 / 448 | 107 / 250 |
| 2 px | 371 / 286 | 197 / 160 |
| 8 px | 646 / 11 | 340 / 17 |

Masking the light layer does **not** make either residue vanish; it takes an 8 px dilation to swallow
it, and at 8 px the mask covers most of the lane anyway. Neither shape is the light layer.

### (b) It is NOT the residency touch (addendum item 11)

Two independent refutations. First, the rate with `?touch=off` on BOTH ports is 2 of 17 against 3 of 17
with it on — the residue does not vanish. Second, `primary/touchcost.mjs` hooks `drawImage` and records
the context transform at every 64×64 destination-over touch draw: **every one of them runs at transform
`[1,0,0,1,0,0]` on the 1568×746 canvas, device box `[0,0,64,64]`.** The residue sits at
`[530,281]–[558,311]`. The transformed-origin hypothesis is dead; the 29×31 size is the ghost's drawn
size, not `64 × 0.46`.

### (c) What it IS, measured in the engine's own state

`primary/ghostpath.mjs` serves ONE tree on ONE port, opens N fresh Chrome loads, replays the same
trace, and records for every captured frame the frame md5 **and** `__s41Drawn(i).disp` per ghost —
`null` means the paint took the DIRECT blit (`js/xlplay.js:2190`, the full-res sheet resampled live),
an object means it blitted the pre-scaled display record (`js/xlplay.js:2176`).

| tree | loads | distinct rasters on `cam3750-f88` | disp signature for ghost 0 | `dispCache.built` | `evictedRecords` |
|---|---|---|---|---|---|
| **r7 (`27c284fe`)** | 12 + 24 | **2** | width 38 on 33 loads, **`null` (DIRECT) on 3** | 152–171 | 74–96 |
| r6 (`637af74f`) | 12 + 24 | 1 | width 38 on 36 of 36 | 160 | 82–88 |
| **HEAD (`6af86769`)** | 12 | **1** | width 38 on 12 of 12 | **181 every load** | **the counter does not exist** |

The two rasters are perfectly correlated with the two disp signatures — 3 loads out of 36, exactly the
~1-in-6-reps pixel rate (each rep is 4 loads). The record that goes missing is the cyan **`turn`**
clip's display copy at width 38 — a ONE-SHOT record, which is precisely the class
`s41DispEvictStale` drops (`js/xlplay.js:1774` skips loops).

So the causal chain is:

1. `s41DispEvictStale` (js/xlplay.js:1744, run from the paint at :5911) drops one-shot display records
   whose bucket is not the figure's `active` bucket and whose `used` is past the retention cutoff.
2. Its sweep gate (:1745–1747), its cutoffs (:1760) and every record's `used` (:1842, :1962) are all
   `s41DispNow()` = **`performance.now()`** (:1721). Which records exist at a given frame is therefore
   a function of real elapsed time, and real elapsed time differs between two Chrome loads.
3. On the loads where the cyan `turn` record at width 38 has been dropped, `s41Display` returns null
   and `s41Blit` takes the direct path — a different resample of the same sprite: **657 px, max \|Δ\| 93.**
4. HEAD has no such sweep. `grep -c 's41DispEvictStale|evictedRecords|S41_DISP_RETAIN_MS|s41DispDrop'`
   is **0 at HEAD and 6+3+3 on the working tree**; HEAD's only eviction is the 24-per-sheet LRU cap,
   which a 7-bucket figure never reaches. That is why HEAD builds a stable 181 records and shows one
   raster on every load.

### The ruling

- **The 657 px shape is the PRODUCT's nondeterminism, introduced by the S45 display-cache eviction,
  not the instrument and not the light layer.** The instrument compares two loads; that is the right
  thing to do, and HEAD survives it 29 observations out of 29.
- **It is not attributable to the round-7 delta.** The r6 tree carries the same machinery and flipped
  0 of 36 loads against r7's 3 of 36; Fisher's exact on 3/36 vs 0/36 is p ≈ 0.24, so I cannot and do
  not claim round 7 made it worse. What round 7 DID do is edit the two lines that decide this exact
  record's fate (`:1757` the one-shot bucket set, `:1842` what becomes `active`) without closing it.
- **The ±1 LSB s38 shape is pre-existing**: it reproduced with HEAD byte-identical on both ports, so
  no code under test can cause it. Round 6 declared it CLOSED on 18 clean reps; that was luck, and the
  builder is right about that much.
- **"The criterion as written cannot be met by any tree with this instrument" is false.** HEAD meets it
  for the 657 px shape (0 of 29) and this tree does not. The criterion needs one honest amendment —
  the ±1 LSB class is pre-existing and should be excluded by a `max |Δ| ≥ 2` floor, never by widening
  the pixel count — and with that amendment the tree still fails.
- **s38 is byte-pinned throughout: 136 of 136 checks.** No instrument excuse was needed for it.

## Item 3 — demanded-before-null, through the real lookup

`primary/demandreal.mjs`. Nothing about `demanded` is fabricated: a native paint establishes the
painted bucket W1 = 36 and the 11 one-shots at W1 are aged 5000 ms past both cutoffs; then a paint at
0.82 × the canvas asks for a width the figure has no record at, so `s41DispFind` misses and
`s41DispStart` creates it (`demanded:false, building:true, img:null`); then a **synchronous 270 ms busy
wait** — no microtask can run, so the decode cannot land, and the 250 ms sweep gate arms; then a second
paint at that size, where the lookup finds the still-unbuilt record.

| tree | loop widths after the miss | demanded loop widths after the second paint | demanded-but-unbuilt | one-shots at W1 |
|---|---|---|---|---|
| **r7** | 25,27,29,31,33,36,38,41,44,47 | **{36}** | **0** | 11 → 11 |
| r6 control | the same | **{29, 36}** | **1** | 11 → 11 |

The must-fail control fires through the ordinary path, 0 page errors on both. Round-6 blocker 1 is
CLOSED at the write site.

Two caveats I will not paper over. (i) The fix is at the WRITE site (:1842); the gate at :1756 still
reads `d.demanded` with no `d.img` check, so the round-6 fabricated-state harness
(`primary/demand.mjs`, scenario `demandedNull`) still evicts the W1 one-shot family **on the r7 tree
too** — 11 one-shots at W1 before, 0 after. Nothing in the shipped code reaches that state any more
(the three writers are :1842 gated, :1847 one-shots only, :1962 `false`), so this is defence-in-depth,
not a live defect. (ii) In the real-lookup scenario the one-shots survive on BOTH trees, because the
final paint refreshes W1's `used` before the sweep runs; the `demanded` bit is the thing that differs,
and that is what I measured.

## Item 4 — the warm drain

Deterministic control, clock pinned at 8000 so every paint is slot 500, round started on the
not-active → active edge (`primary/warmpin.mjs`, and `warmpin-tree.mjs` for the control tree):

| paint | r7: warmRemaining — labels | r6 control: warmRemaining — labels |
|---|---|---|
| 1 | 9 — dead rope drop, dead rope hang, live rope drop | 9 — dead rope drop, dead rope hang, live rope drop |
| 2 | 6 — live rope hang, player hit D, player hit L | 6 — **the same three again** |
| 3 | 3 — player hit R, player hit U, player hot hit D | 3 — **the same three again** |
| 4 | **0 — player hot hit L/R/U · 12 of 12 distinct** | **0 — 3 of 12 distinct** |
| 5–6 | 0 draws | 0 draws |

Real play (`primary/warm.mjs s38 1` and `s38 4`): `warmCovered 12`, `warmSweeps 1`, `warmRemaining 0`,
`windows 3` at BOTH rates. Round 6 measured 10 of 12 here.

**The 2-sweep give-up now has a positive test** (`primary/warmgiveup.mjs`), which the builder said it
did not: one sheet's touch draw is forced to throw for the whole run (the catch at :4010), so its label
can never enter the covered set. Warm runs exactly 2 sweeps = 8 paints, covers 11 of 12, then
`js/xlplay.js:4023` forces `warmRemaining` to 0 and the drain stops. `refused 2, sweeps 2, covered 11`.
Round-6 blocker 2 is CLOSED.

## Item 5 — the revisit table, and the ruling on REVISIT-BOUND.md

`primary/gaps.mjs s38 4`: the working tree on 5282, `Emulation.setCPUThrottlingRate` rate 4 applied
BEFORE navigation, 9 s of steered play, every `destination-over` drawImage intercepted and stamped with
both `performance.now()` and `play.clockMs`, keyed by `img.__s45TouchLabel` (js/xlplay.js:3957).
12 of 12 sheets seen, 2176 draws, 0 page errors. Clock rate 1.001 game ms per wall ms.

| sheet label | draws | game median | game max | game >64 | wall median | wall max | wall >64 |
|---|---|---|---|---|---|---|---|
| dead rope drop | 179 | 50.1 | 83.4 | 3 | 50.0 | 100.0 | 3 |
| dead rope hang | 179 | 50.1 | 83.4 | 3 | 50.0 | 100.0 | 3 |
| live rope drop | 179 | 50.1 | 83.4 | 3 | 50.0 | 100.0 | 3 |
| live rope hang | 179 | 50.1 | 83.0 | 3 | 50.0 | 100.2 | 2 |
| player hit D | 184 | 50.0 | 66.8 | 2 | 49.9 | 80.2 | 2 |
| player hit L | 184 | 50.0 | 66.8 | 2 | 49.9 | 80.2 | 2 |
| player hit R | 184 | 50.0 | 66.5 | 1 | 49.9 | 80.2 | 2 |
| player hit U | 184 | 50.0 | 66.5 | 1 | 49.9 | 80.3 | 2 |
| player hot hit D | 181 | 50.0 | 67.1 | 1 | 49.9 | 77.5 | 3 |
| player hot hit L | 181 | 50.0 | 67.1 | 1 | 49.8 | 77.5 | 3 |
| player hot hit R | 181 | 50.0 | 67.1 | 1 | 49.8 | 77.5 | 3 |
| player hot hit U | 181 | 50.0 | 67.1 | 1 | 49.9 | 77.5 | 3 |
| **worst / total** | **2176** | — | **83.4** | **22** | — | **100.2** | **31** |

Round 6 measured 66.6 ms medians on 8 of 12 sheets, 933 game and 832 wall gaps over 64 ms, max
117.0/124.2. The partition fix is real and it is large: **every sheet now sits at a 50.0 ms median in
both clocks**, and the over-64 population fell by about 96 %.

My own attribution pass (dedupe by label, walk the touched-paint timeline inside each gap): **22 wall
gaps over 64 ms, 22 of 22 carry a paint interval above 64/3 = 21.3 ms inside them, 0 schedule-attributed,
`worstSchedule: null`.** The builder's claim holds on my data.

**RULING on `optimization/REVISIT-BOUND.md`.** Sound in its conclusion, wrong in one load-bearing
sentence, and its headline number is derived rather than measured.

1. **The structural claim is correct and is the right claim to make.** `revisitGap = windows ×
   paintInterval` with `windows = ceil(sheets/batch)` is checkable without a clock, and my table shows
   it holding: 3 windows, 3 touched paints, 50.0 ms at 60.24 Hz.
2. **§3.2 is false on my machine.** It says the measured touched-paint interval is "P50 15.2, P95 20.3,
   max 30.6 ms", so "the bound holds through P95 of real cadence". I measure **P50 16.7, P95 33.6, max
   83.2 ms, and 113 of 419 intervals (27 %) above the 21.3 ms the bound needs.** At my P95 the revisit
   is 3 × 33.6 = 100.8 ms. The bound does not hold through P95 at desktop-4×; it holds through roughly
   P73. That does not change the design, but the sentence must not go into the source as written.
3. **"No hard wall-clock bound exists" — I agree, and for the reason given:** the touch only runs when
   the page paints, so no schedule can close a gap the cadence does not offer. Every residual miss on
   my run is exactly that.
4. **The 9.5 s horizon is DERIVED, not measured** (170 MB bench budget ÷ a layer-only traffic census),
   and the denominator omits the plate, the ghost clip sheets and the one-shot display copies, as the
   builder says. I ran the direct measurement the addendum asked for (`primary/lru.mjs`): `?touch=off`,
   one hand-made 64×64 destination-over touch of `player hit U` at t0, then a real 256×256 draw of that
   sheet and of a NEVER-touched control at t = 2/5/8/10/12/15 s with a live round at 4×. **Every draw
   read 0–0.2 ms, on both sheets, at every time.** I could not reach an eviction at all inside 15 s, so
   on this machine the horizon is > 15 s and the never-touched control was no worse than the touched
   one. The 64 ms constant is not 148× conservative here; it is more than 200× conservative, and the
   residency's benefit was not observable in this window.
5. **"No wall time, no arrival order" (js/xlplay.js:3944) is overclaimed.** The ORDER within a sweep is
   label-sorted and arrival-independent, true. But `touchSheet` calls `touchWarmReset()` on every image
   replacement (:3960), which clears the covered set and sends the cursor back to index 0 — so warm-up
   MEMBERSHIP and start index are arrival-driven. Harmless (warm-up writes no pixel), but the comment
   should say what it means.

**The one sentence for Tim:** *keep `TOUCH_REVISIT_MS = 64` as a batch-sizing target and say so in the
source — the measured eviction horizon is at least 15 s on this machine, so the constant is >200×
conservative and re-deriving it to ~450 ms would only buy back about three 64×64 draws per paint.*

## Item 6 — the forced throws

`primary/throw.mjs` (the round-6 harness, path/port only): pinned clock stepped one 16 ms slot per
paint so `touchResident` runs on the throwing paint, each trial takes its own reference and a no-throw
control runs first and last. `touchDrawsOnThrowPaint` is reported so no trial can be vacuous.

| tree | trial | fired | escaped paint() | paintDepth at/+1/+2 | px vs reference |
|---|---|---|---|---|---|
| r7 | controlNoThrow | 0 | none | 0/0/0 | 0 |
| r7 | visible actor drawImage | 1 | verifier-visible-once | 0/0/0 | 9487, max 253, bbox [557,223,883,562] |
| r7 | ctx.save in touchResident | 1 | none | 0/0/0 | **0** |
| r7 | **ctx.restore in touchResident** | 1 | none | 0/0/0 | **0** |
| r7 | touch drawImage | 1 | none | 0/0/0 | **0** |
| r7 | controlNoThrow2 (after all four) | 0 | none | 0/0/0 | **0 — the context recovered** |
| r6 control | ctx.restore, isolated | 1 | none | 0/0/0 | **201675** |
| r6 control | controlNoThrow2 after it | 0 | none | 0/0/0 | **200337 — never recovers** |
| HEAD | ctx.restore | 1 | **verifier-touch-restore-once** | 0/0/0 | 203762, and everything after it is wrong |

Round-6 finding 5 is CLOSED with a control that fires hard. The visible-actor residue (9487 px on r7,
9407 px at HEAD, same bbox class) is unchanged and pre-existing — it belongs in its own ticket against
HEAD, not against this diff.

**Addendum item 13.** The restore path re-asserts composite + alpha but not
`imageSmoothingEnabled/Quality`. I checked whether anything can read them: every draw site sets both
itself — js/xlplay.js:2033, 2085, 2136, 4000, 4652, 4784, 5081, 5833 and js/boardxl.js:451, 575, 818,
969 — and nothing in either file relies on the canvas default. The leak is inert, and the measured
frame after the restore throw is 0 px, including the frame's scaled blits.

## Items 7 to 10 and 14 — the quiet ones

- **7** The third touch-ON-vs-OFF run is loop D: 17 reps of the r7 tree against itself with
  `?touch=off` on BOTH ports, 406 of 408 frames 0 px; the 2 non-zero frames are the ghost shape that
  the touch-ON pair also shows, so the touch is not writing them. Control: `primary/touchoff-check.log`
  — off `{off:true, totalDraws:0, paints:0}`, on `{totalDraws:485, paints:123}`.
- **8** `primary/cache.log`: census 19.41 → 19.49 MB, budgeted peak 19.495, match true, Table D PASS,
  `syncBuilds 0, oneShotAsync 0, queued 0`. Six figures = 3 × (cyan 9.318 + violet 10.177) / 2 …
  i.e. 3 × 19.495 = **58.485 MiB**, under the 60 MiB budget. `_spike-hunt` 2 loads: frames 1178/1181,
  P95 17.1, cast max 22.7 / 51.7 ms, attribution `firstDraw 0` of 0 and of 4 — every spike SLOW-REDRAW
  on a tik/clip event. `touch.maxMs` 133.4 / 165.7 ms at 4×, both taken before the round starts
  (load-time first decodes), which is a regression against nothing: HEAD has the same touch.
- **9** `_probe-s44` GREEN, "H purity 24/24 identical", pageerrors 0 · `_qa-blink` 5 ok 0 failed ·
  `_probe-ticks` perFrame 1 for all 12 s on s38 and s41 · `_evict-cancel-test` GREEN with its control
  caught. Histogram `desktop-4x-s38-r1`: valid, 60.24 Hz, FRAME P95 **17.1**, P99 17.2, max 17.6,
  ticks 1.00/frame, GATE **PASS\*** (P95 remains out of scope).
- **10** 0 CR bytes in all three files; `node --check` OK on both js files and on the reverse-applied
  copy; `patch -R -p1` of `task-only-r7.diff` gives md5 **`637af74f7e7abf5421b352bbc7ba8a30`** exactly;
  both diff sha256s match the brief. In the touch section `performance.now()` appears only as `t0`
  (:3995) and the cost report (:4025); the slot gate (:3965) and both cursors (:3992, :3993) read
  `play.clockMs`. **Exception, and it is the blocker:** `s41DispNow()` (:1721) is `performance.now()`
  and it decides which display copy exists, which is a sheet-selection decision in every sense that
  matters to the raster.
- **14** No one-shot churn: `builtEver` 280 → 280 on BOTH trees through the real-lookup scenario, and
  no build-complete callback sets `.demanded` — the only writers are :1842 (gated), :1847 (one-shot
  request) and :1962 (`false` at creation).

## Item 12 — coverage is not residency (addendum), honestly

The addendum is right that `warmCovered 12` proves a call, not a residency. What I could measure:

- The warm draws are NOT free. `primary/touchcost-on.json`: the FIRST touch draw of each label at 4×
  reads n 12, median 0, **max 133.2 ms, 4 of 12 above 20 ms** — those four are real first decodes
  happening inside the warm draw, which is the point of the mechanism.
- The eight that read 0 ms prove nothing either way.
- The comparison that WOULD settle it — the first game-path draw of each sheet, touch on vs off —
  **measured nothing**: in 9 s of play at 4× the game drew no rope sheet and no `hit` sheet at all, so
  `firstGame` is empty in BOTH runs. I am not going to call that a pass. To close it, the harness has
  to force a rope drop and a player hit inside the window and time the first blit of each.

So: item 12 PARTIAL. The residency demonstrably pays a decode cost during warm-up; whether it removes
one later is still unmeasured on this tree, and `_spike-hunt`'s `firstDraw 0` is consistent with both
"it works" and "nothing was going to spike anyway" (see item 15 — I could not make a sheet evict at all
inside 15 s).

## Findings, ranked

1. **BLOCKER — `js/xlplay.js:1744` (`s41DispEvictStale`, run from the paint at `:5911`), keyed on
   `s41DispNow()` = `performance.now()` at `js/xlplay.js:1721` (sweep gate `:1745-1747`, cutoffs
   `:1760`, `used` at `:1842`/`:1962`).** The patch's one-shot eviction makes the rendered frame a
   function of wall-clock time, so the same code at the same game state paints two different rasters on
   different loads: the cyan ghost's `turn` display copy at width 38 is gone on ~1 load in 12, the paint
   falls back to the direct blit (`:2190`) instead of the cached blit (`:2176`), and the frame differs
   by 657 px at max |Δ| 93. HEAD, which has no such sweep (0 occurrences of `s41DispEvictStale` /
   `s41DispDrop` / `S41_DISP_RETAIN_MS`), paints one raster on 12 of 12 loads and 17 of 17 identical-pair
   reps. **Fix (smallest that closes it): protect the bucket the paint is CURRENTLY drawing from —
   give `s41DispEvictStale` the same `active[fig]` protection for one-shots that loops get, keyed by the
   ONE-SHOT record's own `cellW`, or refuse to drop any record whose `used` is inside the current paint.
   Do not just lengthen `S41_DISP_RETAIN_MS`: that changes the rate, not the property.** Until then the
   cell-111 law cannot be green on this tree, and the honest gate is "0 px at max |Δ| ≥ 2 over ≥17 reps",
   which HEAD passes and this tree does not.
2. **MAJOR — `js/xlplay.js:1756`** still reads `d.demanded` with no `d.img` check. Round 7 fixed the
   write site (`:1842`) and there is now no shipped path that marks an unbuilt loop record, which I
   verified by enumerating all three writers — but the fabricated `demandedNull` state still evicts the
   painted bucket's one-shot family on the r7 tree, so the invariant lives in the callers rather than in
   the gate. Fix: `if (d.demanded && d.img && …)` at `:1756`. One token, and the class dies at the gate.
3. **MAJOR — `optimization/REVISIT-BOUND.md §3.2`** states a touched-paint cadence (P95 20.3, max
   30.6 ms) that my run contradicts (P95 33.6, max 83.2, 27 % of intervals above the 21.3 ms the bound
   needs), and §2's "measured LRU horizon 9.5 s" is derived from a bench budget divided by a layer-only
   census, not measured on this tree. My direct measurement found no eviction within 15 s. Fix: restate
   §3.2 as "holds to a 21.3 ms cadence; at desktop-4× on the bench machine that is about P73", and label
   the 9.5 s figure DERIVED with its denominator's omissions, or re-measure it with a harness that can
   actually force an eviction.
4. **MAJOR (pre-existing, NOT this patch) — the paint does not recover its raster from a throw in a
   visible actor draw:** 9487 px, max 253, bbox [557,223,883,562] on r7 against 9407 px at HEAD in the
   same trial position. Same defect, same magnitude. Its own ticket against HEAD.
5. **MINOR (pre-existing, NOT this patch) — a ±1 LSB resample flake on the s38 cast**: 326–357 px at
   max |Δ| 1 over the warden sprite, 1 of 17 identical-pair reps with HEAD on both ports. Round 6
   declared this CLOSED on 18 clean reps; it was luck. Any future cell-111 gate needs a `max |Δ| ≥ 2`
   floor stated in the criterion, not a widened pixel tolerance.
6. **MINOR — `js/xlplay.js:3944`** the comment "No wall time, no arrival order" is true of the order
   within a sweep and false of membership: `touchSheet` (`:3960`) calls `touchWarmReset()` on every
   image replacement, clearing the covered set and resetting the cursor to 0. Say so.

## The revisit table of record, and what is left to decide

Everything a next round needs, in one place:

| question | measured this round | decided? |
|---|---|---|
| does the 64 ms bound hold in the game clock? | median 50.0 on all 12 sheets, 22 of 2176 gaps over | yes — the partition fix worked |
| does it hold in wall time? | median 50.0, 31 gaps over, max 100.2 ms, 22 of 22 stall-attributed | no hard bound exists; the schedule is not the cause of any miss |
| what is the real eviction horizon? | **> 15 s at 4×, no eviction reachable** (`lru-new.json`) | measured for the first time; the derived 9.5 s is a floor, not a cliff |
| should the constant change? | no | **Tim's call, one sentence above** |
| does the residency remove a first-draw cost in play? | not measurable this round (the game drew no rope/hit sheet in 9 s) | open |

**Nothing else is left for Tim to decide** on the revisit bound beyond that one sentence: keep 64 ms
as a batch-sizing target and label it as one in the source.

## Evidence and method

Exact commands with their logs: `primary/commands.json` (36 entries, `PRIM` abbreviates
`output/perf-s45-20260913/verify-r7/primary`). Per-frame census with classification:
`primary/frame-census.json` — 1632 frames, 11 non-zero, 7 classified PATCH (the 657 px ghost, on
identical pairs of the r7 tree with the touch on AND off) and 4 PRE-EXISTING (the ±1 LSB s38 shape, on
an identical pair of HEAD). The pictures that decide it: `primary/smoke-1/crop-s41-cam3750-f88.png` and
`primary/idHEAD-5/crop-s38-cam0-f88.png`.

Harnesses I wrote this round, all read-only against the artifact: `vis7.mjs` (the cell-111 instrument
with HEAD_QUERY, the per-rep s38 pin, both sides' layer census, raw dumps of differing frames and the
lights-only truth mask), `run-loop.sh`, `chain.sh`, `tally.mjs`, `census7.mjs`, `maskdiff.mjs`,
`crop.mjs`, `ghostpath.mjs`, `demandreal.mjs`, `touchcost.mjs`, `lru.mjs`, `warmpin-tree.mjs`,
`warmgiveup.mjs`, `gates.sh`, `gates2.sh`. Round-6 harnesses reused with only their output path and
port changed: `gaps.mjs`, `warm.mjs`, `warmpin.mjs`, `throw.mjs`, `demand.mjs`, `touchoff-check.mjs`,
`cache.mjs`, `histogram.mjs`, `blink.mjs`, `s44.mjs`, `run-s44.mjs`.

Dev-server hygiene: `netstat -ano | grep LISTENING` showed nothing of mine on 5xxx, and
`Get-CimInstance Win32_Process -Filter "Name='node.exe'"` listed seven node processes, all Adobe
Creative Cloud or spine-mcp — **none with a swoobah-man command line, so nothing was killed.** Ports:
5290/5291 for the loops, 5282 for the single-server tools, 5283 ghostpath, 5284 demandreal, 5285
touchcost, 5286 lru, 5287 warmpin-tree, 5288 warmgiveup. One server pair at a time; the gates ran
strictly sequentially; every harness kills its own server in a `finally`. Nothing outside
`output/perf-s45-20260913/verify-r7/` was written.

Failed attempts, retained: the Bash heredoc limit (every harness written in chunks, none run partial);
`maskdiff.mjs` v1 with a 1600×900 canvas assumption producing a nonsense bbox — caught because it
disagreed with the instrument's own bbox, which is the only reason the canvas size is now written into
the file; `primary/s44-attempt1.log`, my own port typo; `touchcost` measuring nothing on the game side;
`lru.mjs` finding no eviction to time; `primary/smoke-1/`, the dry run that first showed the flake.

## Next action

Close blocker 1 in `s41DispEvictStale` — protect the one-shot bucket the paint is currently drawing
from — then re-run items 1, 2 and 11 with `primary/chain.sh` (four loops, 17 reps) AND
`primary/ghostpath.mjs` on the fixed tree and on HEAD. The pass condition is that `ghostpath` reports
**1 distinct raster and 1 distinct disp signature on every frame over ≥24 loads**, which HEAD already
does; that instrument is roughly four times as sensitive as the pixel loop and it reads the state that
actually decides the raster. Findings 2 and 6 are one-line edits; finding 3 is a documentation edit;
findings 4 and 5 are tickets against HEAD.
