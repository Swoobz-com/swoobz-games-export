# S45 perf patch — PRIMARY verification, round 10 (2026-09-15)

VERIFY `js/xlplay.js` (uncommitted working tree, md5 `08b20f4b3d329d407c2ad43c670c8510`, printed at
start and unchanged at the end) + `tools/s45/_probe-dispagree.mjs`, `tools/s45/_evict-cancel-r10.mjs`,
`optimization/REVISIT-BOUND.md` vs `verify-r10/BRIEF-R10.md` items 1–10 and the coordinator's
addendum items 11–15 — round 10.

**VERDICT: FAIL — 1 blocker, 3 majors.**

Round 10 is the right design and it is very nearly there. The direct path is now EXACTLY one clean
resample — I could not find a single cell in the whole cast where the scratch differs from an
independent one-pass reference (1719 of 1719 cells at max |Δ| 0). HEAD's raster **was** the degraded
one, by a wide margin (median worst |Δ| 96, max 255 against the same reference). The s41 delta is
deterministic in 17 reps and confined to the two ghost sprites with **0 differing pixels outside their
own destination rects**. s38 is byte-identical, 12/12 on every one of 17 reps, pin 17/17 on both trees.

**But the agreement law it exists to establish does not hold.** The CACHED path is not the same
kernel as the direct path: the record is built as a STRIP (`js/xlplay.js:2290-2301`, one drawImage
per cell into one wide canvas) while the fallback resamples a LONE cell (`:1942-1957`). Those two
draws are not the same operation in Skia. Over every cell of every record in the warmed cache the two
disagree by up to **85 LSB on 281 of 1719 cells**, and I reproduced that **on the live board**:
46 of 79 targeted paints break `max |Δ| ≤ 1`, at **max |Δ| 10 over 42–45 px**, deterministic across
two independent loads. The builder's own kernel probe measured this term (`A_strip_vs_cell_shrunk`,
max 2) and did not reconcile it with the law. `_probe-dispagree`'s 12 keys are GREEN because those 12
keys never paint an affected (figure, clip, width, frame) tuple.

`js/boardxl.js` `a22e946b82a50fdab16510217fd0b4f9` and `boardxl.html` `664c71f7c01baa3ae811117a88405097`
are byte-equal to HEAD 35e7a62a. Screen canvas 1568 × 746 = 1 169 728 px. Every number below comes
from a command in `primary/commands.json` that I ran. No builder figure was used as an input.

---

## ITEM 1 — THE AGREEMENT LAW, ON MY RUN

**PASS on the brief's construction, and the construction is too narrow to mean what it says.**

`primary/dispagree10v.mjs` (the committed gate, copied into `primary/`, `GAME` and `OUT` repointed):

| cast | keys | max \|Δ\| | differing px | cached arm used a record | direct arm used a record |
|---|---|---|---|---|---|
| s41 | 12/12 | **0** | **0** | 10 of 12 keys | 0 |
| s38 | 12/12 | **0** | **0** | 0 (no cache on s38) | 0 |

Census on that run: `syncBuilds 0 · demandSync 4 · demandFailed 0 · demandMsMax 0.3 ms · demandCapped 4
· decodeRejected 0 · scratchBlits 41 · inBlit false · inDemandBuild false · keysCap 8 · prewarmKeys 4
· bucketRatio 1`. All three must-fail controls went RED on my run: `rounding` 4135–4413 px at max
165–183 per key, `shotsync` `syncBuilds 8` (builder saw 89; it fires either way), `demandstick`
`inDemandBuild is true between paints`.

**The stronger form (`primary/agree3.mjs`), 10 arms per cast:** 3 fresh loads at delay 0 plus 2 loads
with one label's `decode()` armed **4000 ms late** (the verify-r9 flip), each load capturing every key
CACHED and DIRECT-forced. Inside every load, cached == direct on 12 of 12 keys on both casts. Across
the arms, 4 s41 keys (`cam0-f88`, `cam0-f89`, `cam3750-f88`, `cam3750-f89`) carry two rasters —
**at max |Δ| 1**, 329–346 px, bbox `[860,388]-[898,431]`.

**That is not the decode delay.** I added a fourth arm — delay 0 with a 45-second WALL-TIME stall and
no decode injection — and it reproduces the delayed arm's raster **exactly** (same px, same max, same
bbox). It is the pre-existing ±1 LSB resample class (verify-r9 finding 12), which is time-dependent
and lives outside the display cache. **No key differed by ≥ 2 on any arm: item 1 as written is PASS.**

The reason that is not enough is item 11.

---

## ITEM 2 — IS THE NEW RASTER THE SHEET DRAWN FAITHFULLY, AND WAS HEAD'S THE DEGRADED ONE?

**The DIRECT path: yes, exactly. The CACHED path: no, on 16 % of cells. HEAD: grossly degraded.**

`primary/kernelall.mjs` walked **every cell of every display record of every s41 sheet** in the warmed
cache — 29 sheets, 88 records, **1719 cells** — and built three rasters per cell: the record cell
(`d.img`, blitted 1:1), the scratch kernel (the reused canvas of `:1942-1957`), and a REFERENCE: one
clean resample of the same source cell into a FRESH canvas at the same integer size.

| pair | max \|Δ\| | cells ≥ 2 LSB |
|---|---|---|
| **scratch vs one clean reference resample** | **0** | **0 of 1719** |
| **record vs the same reference** | **85** | **281 of 1719** (43 of 88 records) |

So the direct fallback is, to the last bit, "the sheet drawn once". The **record** is not: it is the
sheet drawn once *inside a strip*. `primary/kerneldetail.mjs` pins the mechanism — on cyan `idle back`
34×32 frame 19 the record differs from the reference on 37 px at max 51, all on two interior columns
(x = 8 and x = 25), and a strip I redraw myself in the page reproduces the record at **0 px / max 0**.
The record is faithful to `s41DispDrawCopy`; `s41DispDrawCopy` is not faithful to a single-cell draw.

**HEAD** (`primary/headdegrade.mjs` on the HEAD tree, levers `bucketRatio 1.07`, `keysCap 24`): its
on-screen chain is a 7 % bucket record, exported to PNG, resampled again to the painted width. Against
ONE clean resample at the same integer size, over 840 record/width pairs: **median worst |Δ| 96, max
255**. HEAD's raster was emphatically the degraded one, and this is measured before adding HEAD's
fractional destination rect on top of it. **The builder's central claim is true.**

### The rim against the S37/S38 lava-bounce law

`_qa-lavabounce` on my own server (port 5264): **s38 5 assertions / 0 failed GREEN**, **s41 5/0
GREEN**, and `--cast=s41 --control=fill` **RED on LB6 only**, verdict `CORRECT` — the rim is still a
rim (cyan's centre moves +0.3 L* against a 3.0 ceiling, rim hue drifts −0.2° against 25°), and the
control proves the assertion is live. The proximity bands, α 0.45 and the ±15 % flicker are unchanged
in the diff; the rim moved sources, not law. **PASS.**

What the rim change DID do is item 12: it is now resampled every frame instead of baked once.

---

## ITEM 3 — THE s41 DELTA

**PASS on every measurable property. The verdict on the look is Tim's.**

`primary/vis10v.mjs`, **17 reps**, HEAD (`git archive 35e7a62a`) vs the working tree, 24 frames a rep
= **408 comparisons**: 204 at 0 px, 204 non-zero, and **every key has exactly ONE distinct
px/max/bbox triple across all 17 reps** (`primary/frame-census.json`).

| key | differing px | max \|Δ\| | bbox |
|---|---|---|---|
| s41-cam0-f00 | 1319 | 70 | [641,224,688,412] |
| s41-cam0-f01 | 1329 | 88 | [639,224,686,413] |
| s41-cam0-f30 | 654 | 58 | [645,310,675,338] |
| s41-cam0-f59 | 1260 | 61 | [585,246,681,305] |
| s41-cam0-f88 | 1265 | **172** | [532,221,721,311] |
| s41-cam0-f89 | 1233 | 77 | [530,221,723,314] |
| s41-cam3750-f00 | 1318 | 70 | [640,223,687,412] |
| s41-cam3750-f01 | 1327 | 88 | [638,223,685,413] |
| s41-cam3750-f30 | 653 | 58 | [644,310,674,338] |
| s41-cam3750-f59 | 1260 | 61 | [583,245,680,304] |
| s41-cam3750-f88 | 1232 | 65 | [530,221,720,310] |
| s41-cam3750-f89 | 1232 | 77 | [528,221,722,313] |

Every figure reproduces `BUILD-LOG-R10.md` §2 exactly.

**Confinement, proved not asserted** (`primary/vis10conf.mjs`): for all 12 differing frames, **100 %
of the differing pixels fall inside the destination rects the two ghost sprites were drawn into, at
margin 0 — 0 px outside.** Board, lava, pellets, rope, sign, HUD, shadows and the thief are
byte-identical. **Identical-pair control: 0 of 24 frames differ.** 0 page errors in 19 captures.

### THE EYE — what changed, per frame, looking at `proof-r10/for-tim/` myself

Zoomed 4× HEAD | NEW | |Δ| crops of my own are in `primary/eye/`. Three things are true on every
frame, and they are the same three things:

1. **The figure sits one screen pixel to the RIGHT.** I aligned each HEAD and NEW panel by brute
   force: on all six cam0 frames the best match is a **1 px shift in x** (mean |Δ| drops from
   3.7–7.3 to 3.4–6.2), never in y. That is `Math.round(x - gm[2])` — the new blit lands on a whole
   pixel, HEAD's did not. It is a position change, not only a resample change, and it is the single
   thing most likely to read as "the ghost moved" if Tim scrubs frame by frame.
2. **The body is crisper and very slightly smaller.** One resample instead of two: the eye ridge, the
   mouth notch and the gloss highlight all gain a hard edge. On `cam0-f59` (cyan against open lava)
   the difference is obvious at 4× — HEAD's face is soft, the new one has readable features.
3. **The rim halo narrows and warms.** This is the biggest visible change and it is the rim, not the
   body. HEAD draws a wide, pale, almost white glow two to three pixels deep all round the dome; NEW
   draws a thin, hot, orange-red contour that hugs the silhouette. On `cam0-f30` (violet alone) and
   `cam0-f00` (violet at the bottom) the |Δ| panel is a bright RING with a noisy dark middle, which is
   exactly that: rim first, body second.

Per frame, in one line each (cam3750 twins read identically):

- **f00** — cyan up against the lava edge: rim ring tightens, body crisper; violet at the bottom: the
  broad pink halo becomes a narrow bright line, the dome reads harder-edged. Largest ring, max 70.
- **f01** — the same pair one frame on; slightly stronger on the cyan (max 88). Nothing new.
- **f30** — violet only, side-on: the pale outline thins by roughly a pixel, the purple body reads a
  touch brighter and cleaner. Smallest delta (654 px, max 58), and the easiest one to judge.
- **f59** — cyan against open lava: the clearest improvement of the twelve. HEAD soft and haloed, NEW
  sharp with a warm rim. If Tim likes any frame, it is this one.
- **f88** — both ghosts, and the frame that carried the round-9 blocker (max 172, the largest). HEAD
  draws the cyan `turn` direct at a fractional rect; NEW draws it converged. Same three changes, just
  louder because HEAD's raster on this frame was the worst of the set.
- **f89** — both ghosts a frame later; same reading as f88 at max 77.

**My verdict on the look: it is a real improvement in sharpness and the rim now reads as lava rather
than as a white glow. The cost is the 1 px x-shift and a slightly thinner, harder silhouette. This is
a taste call and Tim owns it; I would not re-record the reference until item 11 is closed, because
the cached raster is still not the same raster as the direct one on some cells.**

---

## Per item

| # | item | verdict | one line |
|---|---|---|---|
| 1 | agreement law, my run, + the 4 s decode-delay arm | **PASS (narrow)** | 12/12 × 2 casts at 0 px, 3 controls RED; 10 arms/cast incl. the decode delay give one raster per key to ≤ 1 LSB, and the only cross-arm delta is reproduced by a pure 45 s wall-time control |
| 2 | the raster is CORRECT, not merely consistent; rim vs the LB law | **PASS on direct + HEAD / FAIL on cached** | scratch == one clean reference on **1719/1719** cells at max 0; HEAD's chain is median 96 / max 255 off the same reference; but the RECORD is off it by up to **85** on 281 cells. `_qa-lavabounce` s38 5/0, s41 5/0, `--control=fill` RED on LB6 only |
| 3 | the s41 delta: reps, confinement, determinism, the eye | **PASS** | 17 reps, 408 comparisons, one distinct triple per key, **0 px outside the sprite rects**, identical pair 0/24, 0 page errors; eye description above |
| 4 | s38 untouched | **PASS (9c reproduced on HEAD)** | s38 12/12 at 0 px in 17/17 reps; cam0 pin `3162599807729f39773c3412faac84f4` on both trees 17/17; ghostpath s38 1/1 on 12 keys over 24 loads; lavabounce s38 5/0 + control RED; play gate **71/72**, the only failure `9c` at 175 calls/s — **169 calls/s on HEAD and NEW alike at 182 Hz** (`primary/rafrate.mjs`), so 9c is this machine's display, not the patch |
| 5 | determinism at a pinned clock, ≥ 24 loads | **PASS with a caveat** | s38 1 raster on all 12 keys; s41 8 of 12 keys 1 raster, 4 keys 2 rasters **all at max \|Δ\| 1** with the disp signature unchanged = the pre-existing ±1 class, not the cache. The "2 disp signatures, same raster" key (`cam0-f89`) is real: two paths, no recorded raster difference |
| 6 | cost on a QUIET machine; scratchBlits; cache | **FAIL — the cell attributes nothing** | chrome.exe **0** at every one of ten launches, display **182 Hz** → applied limit 5.78 ms → every cell FAILs on both trees. On **byte-identical** s38 output NEW P95 28.4/29.2 vs HEAD 32.7/33.1; s41 NEW 30.1/**52.0** vs HEAD 32.6/**22.6**. Phone-4x-s41 NEW 18.7 vs HEAD 17.6. Calls/paint NEW 24–28 vs HEAD 15–19. `scratchBlits` **0–2 per paint** pinned, 0.013/paint over 60 s of live play. Cache peak 13.77 MB, projection 41.303 ≤ 60, **Table D PASS** |
| 7 | closed laws | **PASS on what I ran; three not re-run** | `_probe-ticks` 1.00/display frame both casts · `_qa-blink` 5 ok 0 failed · `_evict-cancel-r10` GREEN + control caught · `?shotsync=on` and `?demandstick=on` both RED · budgetstall PLAYMS=250: 0/12 keys differ lazy-vs-warm and stall-vs-lazy while direct draws move 5/24 → 2/24 · `_probe-s44` H purity **24/24** with exactly the 3 expectation breaks. **NOT re-run this round: the 7-site forced throws, touch on/off, warm 12/12 + give-up** — verify-r9 cleared them and this round's diff does not touch them, but I did not measure them and do not sign them off |
| 8 | gate integrity | **boundary 6 MUST be amended** | the committed `_evict-cancel-test.mjs` does not fail, it **crashes**: `ReferenceError: s41DispRimLanded is not defined at js/xlplay.js:187`, exit 1. Rulings below |
| 9 | CRLF, node --check, reverse-apply, scope | **PASS** | 0 CR bytes in all 8 files; all three JS files parse; both diff sha256 match; `patch -R` gives `7a121a8ef1437e04c408b7e9e49d510a` exactly and the reversed copy parses; `git apply --check` then `git apply` on a fresh `git archive 35e7a62a` reconstructs all three files. Scope: `js/xlplay.js` (34 hunks) + the two new tools only |
| 10 | commit boundaries | **ONE commit for (3)+(4)+(5)** | reasoning below |
| 11 | term A — record vs scratch over EVERY cell | **FAIL — BLOCKER** | 281 of 1719 cells ≥ 2 LSB, max 85; **46 of 79 targeted live paints violate the law at max \|Δ\| 10**, deterministic in 2 reps |
| 12 | the rim resamples every frame now | **MAJOR** | rim-class screen blits per paint **6–12 → 15–25**; total screen `drawImage` 15–19 → 24–28; shrink blits 11–15 → 22–26 |
| 13 | "the blit never resamples" is an overclaim | **MAJOR** | on PHONE the cache holds **0 records** because every board width is above `cell/2` (`S41_DISP_MAX_RATIO 0.5`, `:1469`), so `s41DispBlitW` returns 0 and **every** phone ghost blit takes the old fractional `cb*k` path. Fractional-destination calls per paint are **unchanged (8–12) on both trees** even on desktop |
| 14 | governance: levers (a) and (c) retired | **NOTED, not ruled** | Tim's 2026-09-10 ruling is overturned by the diff and was disclosed as a pixel question. For the orchestrator to put to Tim |
| 15 | the decode-reject handler is terminal | **MAJOR** | injected: `decodeRejected 31`, `oneShotQueued` climbs 2→31 and **never drains**, `building` **stuck at 31 forever**, scratch blits **7.2×** the clean arm over 60 s |

---

## THE BLOCKER — the cached blit and the direct blit still disagree, by up to 10 LSB on the board

`js/xlplay.js:2290-2301` (`s41DispDrawCopy`, the record: one `drawImage` per cell into ONE canvas
`d.cellW * rec.frames` wide) versus `js/xlplay.js:1942-1957` (`s41DispScratch`, the fallback: the
same source rect into a canvas exactly one cell wide). Every *parameter* matches — same source rect,
`imageSmoothingEnabled true`, `imageSmoothingQuality 'high'`, integer destination, `willReadFrequently
true`. The kernel does not: Skia's high-quality downscale into a strip is not bit-equal to the same
downscale into a lone canvas.

Measured three ways, all mine:

1. **Every cell of the warmed cache** (`primary/kernelall.mjs`): 1719 cells, **281 at ≥ 2 LSB**, worst
   **85** (violet `move`, width 38), across **43 of 88 records**. Affected widths: cyan `idle` 33/34,
   cyan `move` 33/34/37, cyan `power` 33, violet `idle`/`move`/`power` 37/38/39.
2. **The mechanism** (`primary/kerneldetail.mjs`): a strip I redraw in the page equals the record at
   0 px / max 0; the lone-cell draw differs on specific interior columns. The record is a faithful
   strip, and a strip is not a cell.
3. **On the live board** (`primary/boardtarget.mjs`): sweeping each ghost's row and the pinned clock
   onto the flagged tuples and painting CACHED then `__s41DispOff(true)` in the same load —
   **46 of 79 captured paints differ**, `max |Δ| 8` (30 paints) and `10` (16 paints) over 42–45 px,
   inside the sprite bbox, with `disp` present on the cached arm and `null` on the direct arm.
   **79 of 79 points byte-identical between two independent loads**, so it is not a flake.

The gate does not see it because `_probe-dispagree` paints 12 fixed ghostpath keys, and those 12 keys
touch only **12 distinct (figure, clip, skin, frame, cellW) tuples** — I counted them from my own
186-key camera sweep. None is in the affected set. A gate whose coverage is 12 of ~1700 cells cannot
carry a law that is stated over all of them.

**The fix is one line of design, not of tuning: build the record by calling the scratch kernel per
cell and blitting its result 1:1 into the strip**, so the two paths are the same operation by
construction rather than by parallel code. (`s41DispDrawCopy` would draw `s41DispScratch(rec, i, cw,
ch)` into `i * cw`, a 1:1 integer blit, which terms A0/B0 of the builder's own probe measure at 0/0.)
Alternatively hold records per cell rather than as a strip. Either way `_probe-dispagree` must then
iterate every cell of every record — the 12-key form is not a gate for this law.

## MAJOR — the rim now resamples on every frame, on both paths

`js/xlplay.js:2393` hands `rec.rim` at the 2x cell size to `s41LavaRim`, which draws it into the
sprite's destination rect: a ~3.3:1 shrink, per band, per sprite, per frame. HEAD held a rim baked at
display resolution on the record. Counted on the screen context for one paint (`primary/callclass.mjs`),
pinned, both trees, same frames:

| | screen `drawImage`/paint | shrinks | rim-class (src ≥ 100 px → dest < 100 px) | 1:1 | grows |
|---|---|---|---|---|---|
| HEAD | 15–19 | 11–15 | 6–12 | 0–1 | 2–4 |
| **NEW** | **24–28** | **22–26** | **15–25** | **2** | **0** |

That is the compositor-shrink-per-frame the S44 display cache was built to remove, reintroduced for
the rim in the same patch that removes it for the body. It is the honest price of the agreement law as
built (a rim on a record cannot obey it), and the numbers should be on the record before it is
committed. I did not measure rim temporal stability over 60 consecutive walking frames — not run.

## MAJOR — a rejected decode is terminal, and it poisons `building` forever

`js/xlplay.js:2029` sets `d.decodeFailed` and leaves `d.ready` false; the drain skips an unready pair
(`:2126`) and never revisits it; `s41DispQueueShot` (`:2019`) refuses to re-queue a size that already
has a record. Injected (`primary/decodereject10.mjs`, `HTMLImageElement.prototype.decode` rejects for
the cyan sheets, 60 s of live play, clean arm for control):

| | decodeRejected | oneShotQueued over 60 s | building at the end | scratch blits | per paint |
|---|---|---|---|---|---|
| clean | 0 | 0,0,0,… | 0 | 157 | 0.013 |
| **reject** | **31** | **2,5,7,9,12,15,18,22,24,28,29,30,31** | **31** | **1039** | **0.093 (7.2×)** |

So the sheet is scratch-per-draw for the life of the page, the queue grows without bound, and
`building` never returns to 0 — which silently disables every wait and every gate written as
`building === 0` (I hit exactly that: a 4 s decode delay made `__s41DispWarm` never quiesce in 45 s,
twice out of two). `decode()` rejects under memory pressure, which is the phone case. **A retry on the
next demand (or on the next drain after N paints) is required**, and `building` must be released.

## MAJOR — the perf cost is still unattributable, and now on a demonstrably quiet machine

`chrome.exe` was **0 at every one of the ten histogram launches** (`chromeExeBeforeLaunch` in each
JSON), no other node server was listening, and the cell still attributes nothing: Chrome reports the
display at **182 Hz**, the gate therefore applies a **5.78 ms** budget, and **every cell FAILs on both
trees**. On s38, whose output I proved byte-identical in 17 reps, NEW came out 4 ms BETTER than HEAD
twice (P95 28.4/29.2 vs 32.7/33.1); on s41 NEW swung 30.1 → 52.0 between its own two reps while HEAD
swung 32.6 → 22.6. The MACHINE RULE is satisfied and the cell is still noise: the confound is the
refresh rate, not other agents. **A 60 Hz machine is still owed**, and until then the cost claims in
`BUILD-LOG-R10.md` §4 rest on counters (which I reproduce: `scratchBlits` 0–2 per pinned paint,
0.013/paint live; `demandMsMax` 0.3 ms; `syncBuilds`/`demandFailed` 0).

---

## Rulings the brief asked for

**Item 7 — `_probe-s44`'s 3 red assertions: RESTATE, do not delete.** They are expectation breaks of a
retired design, and H purity is 24/24 identical on my run, so the property that matters holds. Exact
changes the owner must make in `tools/s45/_probe-s44.mjs`:
1. `B cyan idle drawn from the display cache with its rim` → drop the rim clause; assert
   `disp !== null && disp.rim === false`, i.e. *served from a record, and no record carries a rim*.
   The rim must instead be asserted where it now lives: `rec.rim` is non-null and `_qa-lavabounce`
   owns its values.
2. `B violet idle drawn from the display cache with its rim` → the same change.
3. `H cache builds during the probe are one-shots only (lever b): … size keys per figure unchanged` →
   with `BUCKET_RATIO = 1` the key set follows the painted width, so "unchanged" is false by design.
   Replace with the two invariants that still bind: `oneShotAsync === 0 && building === 0 &&
   syncBuilds === 0`, and `keys per sheet <= S41_DISP_KEYS` (8) — read the cap from the census rather
   than hard-coding it. Keep the `built → builtEver` one-shot accounting assertion as it is.
A fourth change is needed for the same reason: the gate should also assert
`scratchBlits` and `decodeRejected` so the new counters are not decoration.

**Item 8 — boundary 6 MUST be amended in the same commit series.** The committed
`tools/s45/_evict-cancel-test.mjs` does not merely go red, it throws
`ReferenceError: s41DispRimLanded is not defined` out of `js/xlplay.js:187` and exits 1. Shipping the
xlplay commits without replacing it leaves a committed gate that cannot execute — the worst kind,
because a CI that only checks "exit != 0 means red" cannot tell it apart from a real failure. The
replacement `tools/s45/_evict-cancel-r10.mjs` is GREEN on my run with its must-fail caught, and it
covers the three races that still exist (double drop, copy decode, copy export). **Amend boundary 6 to
"tools — replace `_evict-cancel-test.mjs` with `_evict-cancel-r10.mjs`" (a delete + an add in one
commit), and do it in the same series, not after it.**

**`cache-breakdown.mjs`**: the tracked tool still waits for "every warm-clip record also carries a
rim", which can now only time out. I verified the one-line removal in a COPY
(`primary/cache10v.mjs`, the tracked file untouched) and the tool then completes with **Table D PASS**.
The owner must delete that `waitForFunction` block; nothing else in the tool needs to change. Two
numbers to note while they are there: violet's per-size maximum is **1.062 MB** against Tim's stated
"< 1 MB per figure per size" target, and **the phone builds no records at all**, so its Table D reads
`NOT_APPLICABLE` rather than PASS.

**Item 10 — ONE commit for (3)+(4)+(5).** Tim's one-commit-per-item rule is about agreed ITEMS, and
after round 10 the eviction clock and the resident touch are no longer separable items from the
display cache: the eviction clock is keyed on `s41DispPaintSeq`, which the demand cap also consumes
(`:2080`); the resident touch's `exportSprite` onload is what lands a record; and four hunks already
carry lines from two of the three. Splitting them needs line-level surgery on four hunks to produce
three commits that are individually untestable — none of the three alone passes `_probe-dispagree`,
because the agreement law is a property of all three together. **Recommend one commit:**
`S45 perf 3-5/6: xlplay display cache (agreement law), eviction clock, resident touch`, with the
boundary table from `BUILD-LOG-R10.md` §6 pasted into the message so the three items stay legible and
revertible by hunk. I would NOT spend a round on the surgery.

---

## Findings, ranked

1. **BLOCKER — `js/xlplay.js:2290-2301` (`s41DispDrawCopy`) vs `:1942-1957` (`s41DispScratch`), law
   stated at `:2374-2377`.** The cached and direct paths are parallel implementations of one kernel,
   not one kernel. Over the whole warmed cache they disagree on **281 of 1719 cells, max |Δ| 85**; on
   the live board **46 of 79 targeted paints break `max |Δ| ≤ 1` at max |Δ| 10**, deterministic in two
   independent loads. `_probe-dispagree` is GREEN because its 12 keys cover 12 of ~1700 cells.
   **Fix: build the record BY the scratch kernel — `s41DispDrawCopy` draws `s41DispScratch(rec, i,
   cw, ch)` 1:1 into `i * cw` — so agreement is structural; then make the gate iterate every cell of
   every record, not 12 keys.**
2. **MAJOR — `js/xlplay.js:2029` + `:2126` + `:2019`.** A rejected decode is terminal: the record is
   never built, never re-queued, never dropped; `building` stays raised forever and every
   `building === 0` wait in the tree hangs; the sheet is scratch-per-draw for the life of the page
   (measured **7.2×** the scratch blits over 60 s). **Fix: on `decodeFailed`, release `building`,
   drop the record and allow one re-queue on the next demand (bounded).**
3. **MAJOR — `js/xlplay.js:2393` with `s41LavaRim`.** The rim is resampled per band per sprite per
   frame instead of baked once: screen `drawImage` per paint **15–19 → 24–28**, rim-class shrinks
   **6–12 → 15–25**. This is the S44 bake law inverted for the rim. **Fix, if it must stay: bake the
   sheet rim ONCE per (sheet, width) into a record that both paths share — i.e. the same structural
   fix as finding 1 applied to the rim — or accept it explicitly and write it into the S44 law.**
4. **MAJOR — `js/xlplay.js:1469` `S41_DISP_MAX_RATIO = 0.5` + `:1927-1930` + the docblock at
   `:2368-2377`.** "THE BLIT NEVER RESAMPLES" is false on the platform that needs it most: on phone
   every board width exceeds `cell/2`, the cache holds **0 records**, and every ghost blit takes the
   old fractional `cb*k` branch at `:2394-2402`. Fractional-destination calls per paint are unchanged
   (8–12) on both trees even on desktop. **Fix: qualify the claim to "on the cached desktop path" in
   the docblock and in `BUILD-LOG-R10.md` §1, and state that the phone is untouched by this round.**
5. **MINOR — `tools/s45/_evict-cancel-test.mjs` (committed, boundary 6).** Crashes with
   `ReferenceError: s41DispRimLanded is not defined` at `js/xlplay.js:187`. **Fix: replace with
   `_evict-cancel-r10.mjs` inside the same commit series (see the item-8 ruling).**
6. **MINOR — `tools/s45/cache-breakdown.mjs:185-188`.** The warm-clip rim wait can now only time out.
   **Fix: delete that `waitForFunction`. Verified in a copy; Table D then PASSes.**
7. **MINOR — `tools/s45/_probe-s44.mjs`, 3 assertions.** Expectation breaks of the retired design;
   restatement spelled out above. Do not delete them.
8. **MINOR — `optimization/REVISIT-BOUND.md` is untracked and is NOT in `full-vs-head-r10.diff`.**
   The builder `git add -N`'d the two new tools but not this file, so the "full" diff does not
   reconstruct the working tree. Third round in a row this document sits outside the deliverable.
   **Fix: include it (or state explicitly that it is a working note that is never committed).**
9. **MINOR — `js/xlplay.js:1543`, `:1469`, and `BUILD-LOG-R10.md` §1/§3 (governance).** Levers (a)
   and (c) were Tim's explicit S45 ruling of 2026-09-10 and are retired by this diff, disclosed as a
   pixel question rather than as overturning a ruling. Not mine to rule on — for the orchestrator to
   put to Tim, together with the 1 px x-shift.
10. **MINOR — the census cannot answer "evictions by cause".** `evictedRecords`, `cancelledShots`,
    `cancelledQueued` are three totals with no cause breakdown (`:1664`), so the coordinator's item-14
    question is not measurable on this tree. I measured totals only (2–5 per 24-load capture).
    **Fix: count `evictStale` / LRU-overflow / family-superseded separately.**
11. **MINOR — `primary/cache/CACHE-BREAKDOWN.md` Table A.** violet's per-size maximum is 1.062 MB
    against Tim's "< 1 MB per figure per size" target. Under the 60 MB budget, over the per-size one.
12. **MINOR (pre-existing, NOT this patch) — the ±1 LSB wall-time resample class.** Reproduced at
    326–357 px, max |Δ| 1, bbox ≈ [1000,307]-[1038,345] in ghostpath (4 of 12 keys over 24 loads) and
    at 329–346 px, bbox [860,388]-[898,431] in `agree3`, where a 45 s wall-time control with no
    decode injection reproduces it exactly. Any pixel criterion on this project should carry a stated
    `max |Δ| ≥ 2` floor, as verify-r9 finding 12 already asked.
13. **MINOR — `_qa-xl-play` 9c is not a patch defect but it is a permanently red gate on this
    machine.** 175 calls/s in the gate, and `primary/rafrate.mjs` measures **169 calls/s on HEAD and
    NEW alike** at 182 Hz against a 30–140 band. **Fix: band it in vsyncs, not in calls per second.**
14. **MINOR — `js/xlplay.js:2085` `s41DispDemandLeft -= 1` is not restored if the demanded build
    throws**; the `catch` at `:2093` restores the queue entry but not the per-paint allowance. Effect
    is one lost demand in that paint only — bounded, but it is the same class as the round-9
    `s41DispInBlit` strand that `:2364` had to fix. `s41DispRefW`'s `R === 1` guard (`:1917`) IS
    present, so the `ln 1` division cannot happen — that part of the coordinator's item 15 is closed.
15. **MINOR — `js/xlplay.js:3911` `s41RimSprite`'s `cancelled` parameter has no caller.** Declared by
    the builder; dead argument in a shipped function.

---

## Commit list

**Nothing new is ready. No commit list is issued this round** (the brief asks for one only on PASS).
For the coordinator's queue, against `full-vs-head-r10.diff` (`git apply --check` OK and applied on a
fresh `git archive 35e7a62a`, all three files reconstructed byte-exact after git's CRLF):

| # | commit | files / hunks | state |
|---|---|---|---|
| 1 | boardxl.html — rAF/paint ownership, one tick per vsync | `boardxl.html`, 1 hunk | **already at HEAD 35e7a62a** — re-verified: ticks 1.00 both casts, s38 pin 17/17 |
| 2 | boardxl.js — pellet/shadow hot cache, lantern geometry | `js/boardxl.js`, 5 hunks | **already at HEAD** — byte-equal to the working tree, s38 0 px in 17 reps |
| 3+4+5 | xlplay — display cache (agreement law) + eviction clock + resident touch | `js/xlplay.js`, 34 hunks | **BLOCKED** — finding 1 |
| 6 | tools — the eviction-cancel gate | delete `tools/s45/_evict-cancel-test.mjs`, add `tools/s45/_evict-cancel-r10.mjs` | **BLOCKED until 3-5 land, and it must be AMENDED** (the committed gate crashes) |
| — | `tools/s45/_probe-dispagree.mjs` | new file, inside commit 3-5 | **BLOCKED** — must gate every cell, not 12 keys |
| — | `optimization/REVISIT-BOUND.md` | untracked, NOT in the diff | finding 8 |

Also in the working tree and NOT part of this patch: `AGENTS.md`, `HANDOFF.md`,
`swoobah-man/HANDOFF.md`, `docs/S47-ALIVE-BRIEF.md`, and a large set of gate artifacts under
`output/` (blink-s38, lanterns-s38, live-s41/s44-probe, perf-s45). The builder declares the instrument
edits; the doc edits are undeclared.

## Evidence, method and hygiene

`primary/commands.json` — every command, tree, port and hash.
`primary/frame-census.json` — 17 reps, 408 comparisons, per-key distinct-value counts, the
confinement table and the s38 pin.
`primary/kernelall-new.json` · `primary/kerneldetail.json` · `primary/boardtarget{,-rep1,-rep2}.json`
· `primary/boardsweep-s41-step250.json` · `primary/agree3-{new,new-ctl}.json` ·
`primary/headdegrade-head.json` · `primary/callclass-{new,head}.json` ·
`primary/decodereject10.json` · `primary/dispagree{,-control-*}.json` ·
`primary/ghostpath-r10-s{38,41}.json` · `primary/cache/CACHE-BREAKDOWN.md` ·
`primary/histogram{,-head}/` · `primary/qa-xl-play-new.log` · `primary/eye/*.png` (my own 4× crops).

**Harness discipline.** Every reused harness was COPIED into `primary/` and repointed BEFORE it ran:
`dispagree10v` (from the committed `tools/s45/_probe-dispagree.mjs`, `GAME` + `OUT` repointed),
`vis10v` / `vis10conf`, `ghostpath10v`, `s38pin10v`, `budgetstall10v`, `blink10v`, `run-s4410v` +
`s44910v`, `cache10v` (the one-line fix lives ONLY in this copy), `histogram10v` and
`histogram10v-head`. New this round: `kernelall`, `kerneldetail`, `boardsweep`, `boardtarget`,
`agree3`, `headdegrade`, `callclass`, `rafrate`, `decodereject10`, `dbg`. Proven afterwards with
`find <dir> -newer primary/.session-start`: **0 files newer under `verify-r7`, `verify-r8`,
`verify-r9`, `optimization/`, `optimization/proof-r10`, `tools/s45`, `js/`, the game root,
`output/live-s41`, `output/perf-s45`, `output/blink-s38`, `output/lanterns-s38`, `output/motion-qc`.**
`js/xlplay.js` still reads `08b20f4b3d329d407c2ad43c670c8510`.

**One declared deviation.** `_qa-xl-play.mjs` re-renders five TRACKED PNGs under `output/xlplay/`. I
ran it (brief item 4) and then restored all five with `git checkout`; `git status` shows 0 modified
tracked files there. The gate's own untracked `control-*.txt` / `rope-dead-sample-*.png` were
refreshed, as they are by every run of that gate.

**Dev-server hygiene.** Before the run nothing was listening on 52xx/53xx and no `node.exe` command
line mentioned `swoobah-man` (the machine's node processes were Adobe CC, five `spine-mcp` instances
in other projects and one `tools/selftest.mjs` that is not in this tree) — **nothing was killed**.
Ports 5251–5376, all ≥ 5200, one server (or one pair, for the HEAD-vs-NEW instruments) at a time,
gates strictly sequential. One stray server of my own (`serve.mjs 5264`, from the lavabounce arm whose
shell `kill` captured the wrong PID) was found mid-run, identified by its command line as mine, and
killed. After the run: nothing listening on 52xx/53xx, no node process mentioning `swoobah-man` or
`vr10`. `%TEMP%\vr10apply` deleted; `vr10head` and `vr10new` are junction-based (no game-tree copy
under `primary/`) and are left for the next verifier — say the word and they go.
A `ms-playwright` chromium belonging to another tool appeared late in the session; it is not mine, was
not on my ports, and was not killed. The ten histogram runs each recorded `chromeExeBeforeLaunch: 0`.

**Failed attempts, retained.** `agree3.mjs` timed out on its first run because the 4 s decode-delay
arm never reaches `building === 0` — that failure became finding 2's first evidence and the harness
now records the stall census instead of hanging. `headdegrade.mjs` failed once on the HEAD tree for a
missing `characterpacman/` junction. Both are in `commands.json`. The histogram was run twice per cell
and **both results are reported**, including the pair where NEW beat HEAD on byte-identical output.

## Next action

Close finding 1 at `js/xlplay.js:2290-2301`: make `s41DispDrawCopy` build the record THROUGH
`s41DispScratch`, one cell at a time, blitted 1:1 into the strip — so "cached == direct" is the same
code rather than two copies of it — and re-point `_probe-dispagree` at every cell of every record
with a must-fail that reintroduces the strip draw. Then findings 2 and 3, then the phone sentence in
finding 4. The perf cell still needs a 60 Hz machine before any cost claim is made.
