# S45 perf patch — builder round 11 (2026-09-15, `opus` tier, SIXTH attempt on the s41 display-cache class)

Input `js/xlplay.js` md5 `08b20f4b3d329d407c2ad43c670c8510` (gate matched, printed first, run continued).
**Final `js/xlplay.js` md5 `eaabec481f08fa5dd58f853121325ef9`.**
`js/boardxl.js` `a22e946b82a50fdab16510217fd0b4f9` and `boardxl.html` `664c71f7c01baa3ae811117a88405097`
— untouched, and proved byte-equal to HEAD 35e7a62a by the HEAD tree I built for the A/B
(`%TEMP%/r11head`, `git archive 35e7a62a` normalised to LF: same two md5s).

Files edited: `js/xlplay.js`, `tools/s45/_probe-dispagree.mjs`, `tools/s45/_evict-cancel-r10.mjs`,
`tools/s45/cache-breakdown.mjs`, `tools/s41/_probe-s44.mjs`, `optimization/REVISIT-BOUND.md`.
File deleted: `tools/s45/_evict-cancel-test.mjs`. **Nothing committed.**
Backup of the round-10 input: `optimization/_xlplay-r10-backup.js` (`08b20f4b…`).
Proof: everything under `optimization/proof-r11/`.

---

## 1 · BLOCKER — ONE KERNEL, AND A GATE THAT CAN SEE IT

`js/xlplay.js:2047-2072` — **`s41DispKernel(slot, img, sx, sw, sh, cw, ch)` is now the only thing in
this subsystem that resamples.** `s41DispScratch` (`:2066`) and `s41DispRimScratch` (`:2070`) are
one-line wrappers on it, and **`s41DispStrip` (`:2483`) builds a record BY CALLING IT** once per cell
and blitting the result 1:1 into the strip; `s41DispDrawCopy` (`:2504`) is that call for the body.
Round 10's record was resampled straight into a wide canvas, which is not the same Skia operation as
resampling into a lone cell — the verifier measured 281 of 1719 cells ≥ 2 LSB, worst 85, and 46 of 79
live paints at max 10. Two parallel implementations of one sentence are now one function.

Two pads (`s41DispPads`, body and rim) because one blit needs both alive at once; `s41DispInCopy`
splits the census so a kernel call made by a BUILD (`copyCells`) is not counted as the direct path
(`scratchBlits`), which is what the gate reads.

### The gate — `tools/s45/_probe-dispagree.mjs` now iterates EVERY CELL OF EVERY RECORD

After the 12 painted keys it walks the whole warm cache and builds three rasters per cell: the record
cell blitted 1:1 (**REC**, what a cached paint puts on screen), `__s41DispScratch(rec,i,cw,ch)`
(**KER**, the PRODUCT'S OWN KERNEL, what a direct paint puts on screen — the gate does not
re-implement it, which is how round 10's own kernel probe missed this), and one clean resample into a
fresh canvas (**REF**, faithfulness). The rim is walked the same way against `__s41DispRimScratch`.

| run (`proof-r11/dispagree*.json`) | cells | max REC-vs-KER | max REC-vs-REF | max rim REC-vs-KER | cells ≥ 2 LSB |
|---|---|---|---|---|---|
| **s41, clean** | **1356 body + 678 rim** over 76 records / 32 sheets | **0** | **0** | **0** | **0 / 0 / 0** |
| `--control=strip` (the must-fail) | 1356 + 408 | **85** | **85** | **128** | 196 body · 66 rim |

`--control=strip` (`?dispstrip=on`, `js/xlplay.js:1313-1321` + `:2493`) rebuilds a record round 10's
way. It reproduces the shipped blocker to the LSB — **85** — and it also proves the point the verifier
made about coverage: under that control the **12 painted keys stayed GREEN at 0 px**. A 12-key gate
cannot hold this law; the all-cells pass can, and now does.

| arm | painted keys | max \|Δ\| | census |
|---|---|---|---|
| s41 clean | 12/12 | **0 px, max 0** | `syncBuilds 0 · demandFailed 0 · demandMsMax ≤ 0.7 ms · building 0 · decodeDead 0` |
| s38 clean | 12/12 | **0 px, max 0** | s38 has no display cache |
| `--control=rounding` | RED | 172–183 over ~3900–4200 px | — |
| `--control=shotsync` | RED | — | `syncBuilds 7` (must be 0) |
| `--control=demandstick` | RED | — | `inDemandBuild true between paints` |
| `--control=strip` | RED | 85 / 128 | the all-cells pass |

### On the live board — the exact paints that broke

`proof-r11/boardtarget-final2-rep*.json` is verify-r10's own probe, copied and repointed, driving the
board onto the **15 (figure, clip, width) records the r10 tree flagged** (read from
`verify-r10/primary/kernelall-new.json`, because nothing on this tree is flagged and a probe aimed at
its own zero findings is vacuous). 800 scan points, 158 touch a flagged record, **79 captured**:

| | violations (max \|Δ\| ≥ 2) | max over all 79 | paints with ANY differing pixel | page errors |
|---|---|---|---|---|
| round 10 (verifier) | **46 of 79** | **10** | 46 | 0 |
| **round 11, two independent loads** | **0 of 79** | **0** | **0** | 0 |

---

## 2 · MAJOR — A REJECTED DECODE IS NO LONGER TERMINAL, AND IT CONVERGES

`js/xlplay.js:2152-2166` (the rejection handler), `:2136` (`rec.dispDecodeDead` refuses to queue a
dead sheet), `:2345-2353` (an optional-decode record that never proves is dropped, never cached
blank). The rejection now **drops the record** — off the queue, out of `rec.disp`, `building`
released — so the next DEMAND re-queues it, `S41_DISP_DECODE_TRIES = 3` times per SHEET (a rejection
is a property of the Image, not of the width).

**The third retry hands the question to the ink proof.** `decode()` rejecting does not mean the Image
is undrawable — it rejects under memory pressure too, and the LOOP path (`s41Resample`) has always
built on rejection and let `s41DispProved` rule. After a sheet burns its retries the one-shot path
does the same; if the ink never proves either, the sheet is marked dead, the record is dropped and it
stays on the kernel for ever — **never cached blank**, which is the S34 hazard the proof exists for.
Without that step the injection converged only to 4.6× (measured: `scratch/paint 0.101 vs 0.022`).

`proof-r11/decodereject11.json` — `decode()` rejects for every cyan sheet, 60 s of live play, clean
arm as control:

| | `decodeRejected` | `oneShotQueued` over 60 s | `building` at the end | scratch blits / paint | cache |
|---|---|---|---|---|---|
| round 10 (verifier) | 31 | **2,5,7,…,31 — never drains** | **31, for ever** | 0.093 = **7.2×** | — |
| r11 clean | 0 | 0,0,0,… | 0 | 0.019 | 14.73 MB |
| **r11 reject** | **18** | **0 at every one of 13 samples** | **0** | **0.019 = 1.0×** | 14.73 MB |

`builtEver` 484 (reject) vs 483 (clean): the sheets are cached anyway, through the proof, and the
7.2× is gone. Criterion was ≤ 1.5×.

---

## 3 · MAJOR — THE RIM IS BAKED ONCE PER (SHEET, WIDTH), THROUGH THE SAME KERNEL

`s41DispWantRimDecode` (`:2541`), `s41DispLandRim` (`:2548`), the catch-up drain `s41DispDrainRims`
and the harness hook `s41DispWarmRims`; the blit picks it at `:2653-2670`; `s41LavaRim` (`:2712`)
gained `oneToOne` and draws each band as an **INTEGER 1:1 sub-rect** of a rim already at (w, h).

Round 10 was right about the round-9 rim (a half-res rim baked by different code cannot agree with
the direct arm) and wrong about rims in general: its answer handed the sheet's 2x bake to `s41LavaRim`,
which then SHRANK it per band, per sprite, per frame. Both facts hold at once only if the rim goes
through the body's own path, which is what this is. Band EDGES are rounded so the sub-rect is integer;
that is also what keeps the rim inside the law (a FRACTIONAL sub-rect of a canvas and of the same
strip exported as a PNG do not resample alike — kernel-probe term B; at integer 1:1 both are a copy).

### What one paint's screen `drawImage` calls actually are (`proof-r11/calldump-*.json`, frame 0, pinned)

| | the two s41 ghosts' own blits | body | rim bands |
|---|---|---|---|
| **HEAD** | 6 calls, **6 of 6 resample** | `864x34 rect 324,0,36,34 → 656,221,35,33` (ratio 1.03, a bucket shrink) | 4 bands, ratio 0.51 **upscales** out of the half-res record, fractional source rects, one destination fractional too |
| **round 11** | 6 calls, **0 of 6 resample** | `840x33 rect 315,0,35,33 → 656,221,35,33` (**1:1, integer**) | 4 bands, **1:1 integer**, from the record rim (`936x40`) or from pad 1 (`35x33`) |

`proof-r11/callclass-*.json`, 5 pinned frames, rect-classified (verify-r10's `srcW ≥ 100` heuristic
counts a 1:1 blit out of a 40-cell STRIP as a rim-class shrink, so it cannot see this change):

| | sprite blits that are exact 1:1 | sprite blits that resample | resident-touch calls | total |
|---|---|---|---|---|
| HEAD | **0–1** | 10–15 | 3 | 15–19 |
| round 11 | **4–6** | 5–9 *(the remainder are the two S38 ghosts — untouched HEAD code, 3 calls each)* | 12 | 24–28 |

**The total is NOT back to HEAD's, and the difference is not the rim: it is exactly the +9
resident-touch calls** (3 → 12), which are commit (5)'s lever and were in round 10's numbers too. The
rim-attributable count is 4 on both trees; what changed is that all 4 stopped resampling.

### The S37/S38 lava-bounce law, and 60 walking frames

`_qa-lavabounce`: **s38 5 assertions / 0 failed GREEN**, **s41 5/0 GREEN**, `--cast=s41
--control=fill` **RED on LB6 only, verdict CORRECT**.

`proof-r11/rimstable-new-f.json` — 60 consecutive frames of a walking ghost, each painted twice with
no state change (`__lavaBounceOff` on and off) so the difference image IS the rim:

| arm | frames carrying a rim | mean ΔL* min/mean/max | frame-to-frame relative step, SAME cell and width |
|---|---|---|---|
| HEAD, flicker on | 53 | 2.87 / 5.38 / 6.63 | **2.95 %** |
| **r11, flicker on** | 50 | 2.00 / 6.07 / 7.55 | **2.78 %** |
| HEAD, flicker off | 51 | 2.10 / 3.52 / 6.14 | **5.23 %** |
| **r11, flicker off** | 35 | 2.10 / 3.64 / 5.96 | **2.71 %** |

Against the flicker law's ±15 % envelope, both arms are far inside it, and with the intended flicker
removed round 11 is **half as noisy as HEAD**. No per-frame shimmer.

---

## 4 · MAJOR — THE PHONE: THE CHOICE, WITH ITS NUMBERS

`s41DispBlitW` (`:2021`) no longer asks whether the size is CACHEABLE — that was the retention rule,
and asking it here is why the phone (every board width above `cell/2`) fell to the old fractional
`cb*k` path and "the blit never resamples" was false where it mattered. The two questions are now
asked by the functions that own them: `s41DispBlitW` answers *what surface and what geometry*,
`s41DispWants` answers *may a record be retained*.

**I measured the brief's own option first and did not take it.** Routing the phone BODY through the
pad (one kernel resample, 1:1 blit) cost, at phone-4x: our-callback P95 **13.0 ms vs HEAD 8.6**,
vsync P95 **16.7 vs 11.7** — the first two launches of the session, the quietest numbers anyone got.
**Citation defect, declared:** the docblock at `js/xlplay.js:2633-2643` cites that pair as
`proof-r11/histogram-*`, and those JSONs were overwritten when the cell was re-run on the final bytes.
The verbatim stdout is kept as a labelled TRANSCRIPT at `proof-r11/histogram-padform-firstruns.txt`,
and the citation should be re-pointed at this section the next time that line is touched. I did not
edit the comment because it would change the md5 every number in this log was measured on. On the uncacheable path there is no record and therefore **no second path to
agree with**, so the pad buys nothing there and costs a whole extra cell-sized fill per blit. What
round 11 ships instead (`:2633-2643`): the blit IS the single resample, source cell straight into the
**same INTEGER destination rect the desktop uses** — the half that was free. The RIM still goes
through the kernel once and its bands are still 1:1, because that half is cheap and it is the S44
bake law.

| phone 412×915 @ 2.625, `?cast=s41` | HEAD | round 11 |
|---|---|---|
| display records held | **0** | **0** (unchanged: every width is above the ratio) |
| cache MB | 0 | 0 — Table D `NOT_APPLICABLE` on both |
| one paint, screen `drawImage` | 30 total, **30 resample**, 24 fractional-destination, **0 exact 1:1** | 24 total, **16 resample**, **12** fractional-destination, **8 exact 1:1** |
| kernel calls per paint | — | body **0.053**, rim **1.838** |
| phone-4x-s41, 3 interleaved reps, our/vsync P95 | 10.3 · 10.8 · 8.2 (median **10.3**) | 14.9 · 10.4 · 13.5 (median **13.5**) |
| … vsync P95 | 16.2 · 16.6 · 11.6 | 21.5 · 16.5 · 17.1 |

**Stated plainly: the phone pays about +3 ms of P95 inside our own callback at 4× throttle (≈ +0.8 ms
unthrottled) for one rim resample per sprite per frame, and one of the three reps overlapped HEAD
entirely (10.4 vs 10.8).** This machine cannot resolve that difference — §7 below shows a 25 ms swing
on BYTE-IDENTICAL output in the same session. The counters, which are attributable, all move the
right way. **The one-line retreat, if the cost is judged real:** take the `else if (!s41DispWants…)`
branch at `:2658` out, so an uncacheable width keeps HEAD's source-rim bands; the body's integer
destination and the whole desktop story are unaffected.

The docblock now says exactly which draws resample: `js/xlplay.js:1548-1567` ("WHICH DRAWS RESAMPLE,
EXACTLY", replacing round 10's one-line "THE BLIT NEVER RESAMPLES"), plus `:1440-1447` (the phone is
out of the CACHE, not out of the display PATH) and `:2007-2020`.

---

## 5 · THE MINORS

| # | item | what was done |
|---|---|---|
| 5a | `tools/s45/_evict-cancel-test.mjs` crashed | **DELETED** (it is a `deleted file mode` hunk in `full-vs-head-r11.diff`). `_evict-cancel-r10.mjs` is the gate; its subject set now follows round 11's code (four more functions pulled in by anchor) and it is **GREEN with its must-fail caught** (`decode lateDraws 2`, `export lateAssign true + lateRepaints 1`). It also asserts the new evictions-by-cause accounting. |
| 5b | `cache-breakdown.mjs:185-188` rim wait | removed (one `waitForFunction`); the tool completes, **Table D PASS**. |
| 5c | `_probe-s44`'s 3 assertions | restated, not deleted (detail below). The probe is **GREEN**, H purity **24/24 identical**. |
| 5d | `REVISIT-BOUND.md` outside the diff | it is IN `full-vs-head-r11.diff` (`git add -N`, index reset, still `??`). Its stale `js/xlplay.js` line references were re-read off this tree; one round-11 measurement added. |
| 5e | evictions by cause | `s41DispDrop(rec, d, cause)`; census `evictBy: {lru, stale, decode, other}`. A 24-load capture reads `lru 23 · stale 5 · decode 0`. |
| 5f | `demandLeft` not restored on throw | `js/xlplay.js:2233` — `s41DispDemandLeft += 1` in the catch, beside the queue restore. |
| 5g | `s41RimSprite`'s dead `cancelled` | removed (HEAD never had it; round 10 added it, round 11 takes it back out — the hunk is net a comment plus a one-line alias). |
| 5h | violet per-size vs Tim's < 1 MB | **reported, not chased**: cyan max **1.579 MB**, violet max **1.198 MB** per figure per size (r10: violet 1.062). The rim record is why. Under the 60 MB budget, over the per-size target. |
| 5i | 9c banded in calls/s | **noted only**, the gate owner's. It is red on this 182 Hz machine on HEAD and NEW alike; it appears as a co-failure in every control line of my own play-gate log. |

**`_probe-s44`, exactly what changed.** (i)+(ii) the two `B … idle drawn from the display cache with
its rim` assertions now assert `disp !== null` — served from a record — and REPORT the rim coverage
they saw (`cyan 0 of 113`, `violet 113 of 113` on my run). The rim is a record again, but it lands one
bake a paint from the housekeeping, so "this record has its rim already" is a timing claim, not a
property, and a gate must not assert it; the rim's VALUES stay `_qa-lavabounce`'s, and cached-rim
== direct-rim is `_probe-dispagree`'s (over every rim cell). (iii) `size keys per figure unchanged` is
gone — it asserts the repealed 1.07 bucket lever — replaced by `oneShotAsync === 0 && building === 0
&& syncBuilds === 0` and a per-sheet key cap read from the census. (iv) a NEW check asserts
`decodeDead === 0 && scratchBlits > 0` so the round-11 counters are not decoration.
**One deviation from the verifier's instruction, declared:** it said keep the `built → builtEver`
one-shot accounting "as it is". I could not — `built` is a NET population and round 8's LRU evicts
DURING the probe (`evictBy.lru 23`), so the equality is false for a reason that is not a leak. The
monotone form of the same claim is asserted instead: `oneShotSync` moved by at least the number of
one-shot records that appeared (12 ≥ 7), with the net figures reported beside it.

---

## 6 · THE CELL-111 DELTA, 17 REPS, AND s38

`proof-r11/vis11.mjs` (verify-r10's instrument, output repointed), HEAD = `%TEMP%/r11head`
(`git archive 35e7a62a`, LF), NEW = the working tree, **17 reps × 24 frames = 408 comparisons**,
0 page errors in 68 captures.

**s38: 12 of 12 frames at 0 differing px in every one of the 17 reps, and the cam0 byte pin
`3162599807729f39773c3412faac84f4` on BOTH trees in 17/17.**

| key | differing px | max \|Δ\| | bbox | vs round 10 |
|---|---|---|---|---|
| s41-cam0-f00 | 1319 | 73 | 641,224–688,412 | px same, max 70 → 73 |
| s41-cam0-f01 | 1330 | 88 | 639,224–686,413 | 1329 → 1330 |
| s41-cam0-f30 | 653 | 58 | 645,310–675,338 | 654 → 653 |
| s41-cam0-f59 | 1256 | 74 | 585,246–681,305 | 1260 → 1256, max 61 → 74 |
| s41-cam0-f88 | 1265 | **172** | 532,221–721,311 | identical |
| s41-cam0-f89 | 1235 | 77 | 530,221–723,314 | 1233 → 1235 |
| s41-cam3750-f00 | 1318 | 73 | 640,223–687,412 | max 70 → 73 |
| s41-cam3750-f01 | 1328 | 88 | 638,223–685,413 | identical |
| s41-cam3750-f30 | 652 | 58 | 644,310–674,338 | 653 → 652 |
| s41-cam3750-f59 | 1256 | 74 | 583,245–680,304 | 1260 → 1256, max 61 → 74 |
| s41-cam3750-f88 | 1232 | 65 | 530,221–720,310 | identical |
| s41-cam3750-f89 | 1234 | 77 | 528,221–722,313 | 1232 → 1234 |

**It is the same 12-frame, ghost-only delta as round 10 — no NEW frame differs** (12 of 24, s38 0 of
12, in every rep). The small movements are the rim: one clean resample of the sheet's S43 bake to the
display size with integer band edges, instead of round 10's per-band shrink of the 2x bake.

**The one wobble, attributed.** Four keys (`cam0-f88/f89`, `cam3750-f88/f89`) show a SECOND
px/max/bbox triple in exactly ONE rep of 17 (rep 10): +702 px at max 24, all of it inside a single
29×40 px rect at x 1163–1191, y 519–558 — nowhere near the two ghosts. It is the LIGHTS LAYER warming
up (`layerNew blits 21` in that rep against 191 in every other; the drawn records are identical), and
it is **tree-independent**: in an earlier 17-rep batch on the same harnesses the identical event
(702 px, max 24, same rect) landed on the **HEAD** arm in rep 9 while NEW was byte-stable, and I
proved it by diffing each tree against its own other reps. `js/boardxl.js` is byte-identical to HEAD.
Per-tree raster counts over the 8 dumped keys × 17 reps: **one raster on every key except that single
rep.**

Crops for Tim: `proof-r11/for-tim/*.png` (HEAD | NEW | |Δ|×32 at 4×, cropped to the differing box +
8 px, with `INDEX.json`). The delta panel is the two ghost silhouettes and nothing else.
**The look is Tim's call and I did not re-record the reference.**

---

## 7 · EVERYTHING ELSE, RE-MEASURED ON THE FINAL BYTES

Every number in this log was taken on `eaabec481f08fa5dd58f853121325ef9`. (An earlier battery ran on
intermediate bytes; it was discarded and re-run, and the temp NEW tree was rebuilt from the final
`js/` first.)

| item | result |
|---|---|
| `_probe-dispagree` all-cells + 12 keys, both casts | **GREEN**; four controls **RED** (§1) |
| live-board 79 targeted paints, 2 loads | **0 violations, max 0** (§1) |
| decode-reject injection | queue drains, `building 0`, **1.0×** scratch (§2) |
| `_qa-lavabounce` | s38 **5/0**, s41 **5/0**, `--control=fill` **RED on LB6 only = CORRECT** |
| rim stability, 60 walking frames | ≤ 2.78 % same-cell step; HEAD 2.95 % / 5.23 % (§3) |
| cache, desktop | peak afterPlay **13.402 MB**, six-figure projection **40.206 MB ≤ 60 → UNDER**, **Table D PASS**, every sampled blit `exact: true, errPct 0` |
| cache, phone | 0 records, Table D `NOT_APPLICABLE` (as at HEAD) |
| `_probe-s44` | **GREEN**, H purity **24/24 identical**, 0 page errors |
| `_qa-blink` | **5 ok · 0 failed** |
| `_probe-ticks` s38 + s41 | **1 callback per display frame** for all 12 s on both casts |
| `_evict-cancel-r10` | **GREEN**, must-fail caught |
| forced throws, 7 sites | `paintDepth` **0/0/0** on every site, 0 page errors; the two VISIBLE-draw throws escape by design (9166 px on that one frame), the three touch throws leave **0 differing px** |
| ghostpath s38, 24 loads | **PASS 1/1 on all 12 keys**, 0 diffs |
| ghostpath s41, 24 loads | **one raster on all 12 keys**, 0 diffs recorded, 0 page errors. The harness's *disp-signature* assertion goes red on 4 keys — the signature now carries the record's `rim` flag, which lands a paint later — and that assertion is not the law (verify-r10 residual 6 said so before this round) |
| `_qa-xl-play` (not on the brief; run anyway) | **71 of 72**. The one failure is `9c`, the calls/s band, which verify-r10 reproduced on HEAD at the same rate on this 182 Hz display; it co-fails in all 18 of my own control lines. `output/xlplay/` was snapshotted before the run and **restored byte-exact afterwards** (43 files, `diff` clean, the 5 tracked PNGs `git checkout`ed) |
| desktop-4x histogram | **attributes nothing on this machine, again.** On **byte-identical s38 output**: rep 1 NEW P95 **18.1** vs HEAD **27.6**; rep 2 NEW **60.8** vs HEAD **45.6**. A 25 ms swing in both directions on identical pixels. Every cell FAILs on both trees because the 182 Hz display forces a 5.78 ms limit. **A 60 Hz quiet machine is still owed.** |

### What the population costs, and why two constants moved

A record carries its rim again, so `S41_DISP_KEYS` 8 → 4 and `S41_DISP_PREWARM_KEYS` 4 → 3
(`js/xlplay.js:1642-1643`, over the note at `:1636-1641`). Measured on this tree, 15 s of play, two figures: **29.82 MB at KEYS 8
with rims** (≈ 89 MB projected for six) against **15.9 MB at KEYS 4** (≈ 48 MB) and **13.402 MB** in
cache-breakdown's own post-play population (40.206 MB projected). Neither bound can move a pixel —
that is the law — so this is a pure cost decision, and it is the one the 60 MB budget was measured
against.

---

## 8 · DELIVERABLES AND HYGIENE

* `diff/task-only-r11.diff` — 743 lines, **33 hunks**, `js/xlplay.js` only. sha256
  `8c2a82dc3d026c10398b7d0cb31faa2c0968988267561edeed4196b19efba702`. `patch -R -p1` on a copy of the
  final file gives **`08b20f4b3d329d407c2ad43c670c8510`** exactly, and the reversed copy passes
  `node --check`.
* `diff/full-vs-head-r11.diff` — 2669 lines, generated **from the repo root** against `35e7a62a`, so
  every path carries `swoobah-man/`. sha256
  `4352ba30a09e1359f10006f594eaa816ad97c974daaeecbccf8a6b5a5c4a7c42`. It carries all six files **and
  the deletion**. Proven, not asserted: `git archive 35e7a62a` into a temp tree, `git apply --check
  -p1` OK, then applied — after git's CRLF normalisation the six reconstruct to
  `eaabec481f08fa5dd58f853121325ef9` · `6bfc3b8b5159622c9b855285db434390` ·
  `1576f64cd51b62d2882d4650e564e474` · `d22d39853907288e530d014c58334e01` ·
  `6d970f2bef24aee92858d4fd52462ca3` · `c0f7832acad598e75e61f5d7c5e6f5ca`, all five JS files parse,
  and `_evict-cancel-test.mjs` is gone. The three untracked files were included with `git add -N` +
  `git reset`; the index was verified back to `??`. **Nothing was committed.**
* 0 carriage-return bytes in `js/xlplay.js`, all four tools, `REVISIT-BOUND.md` and both diffs.
* **WHICH ARTIFACT IS ON THE FINAL BYTES.** `proof-r11/` also holds runs from intermediate bytes,
  because the code moved three times after the first battery (the rim-canvas fix, the phone branch,
  the warm-hook rim pass) and I re-ran rather than argue. **On `eaabec48…`:** `dispagree.json` and
  the four `dispagree-control-*.json` (overwritten by the final runs), `boardtarget-final2-rep{1,2}`,
  `decodereject11.json`, `callclass-new-f.json`, `calldump-new-final.json`, `rimstable-new-f.json`,
  `phonecensus-{new,head}-final.json`, `ghostpath-f-s41{,b}` and `ghostpath-f-s38`,
  `histogram-new/` + `histogram-head/` (phone 3 reps a tree, desktop 2 reps a tree), `vis111-r1…r17`,
  `throw-tree.json`, `cache/`, `blink/`, `qa-xl-play-r11.log`, `netidle-new.log`.
  **Superseded (kept, not quoted):** `boardtarget-rep{1,2}`, `boardtarget-final-rep{1,2}`,
  `callclass-new-{r11,final}.json`, `calldump-new-r11.json`, `rimstable-new-{r11,final}.json`,
  `phonecensus-new-v2.json`, `ghostpath-r11-*`, `smoke.json`. `callclass-head-r11.json`,
  `calldump-head-r11.json`, `rimstable-head-r11.json` and `phonecensus-head*.json` are the HEAD tree
  and are unaffected by which of my bytes were current. Every `_patch-*.py` in the folder is the exact
  script that made one of the edits, kept as provenance.
* Dev-server hygiene: nothing of mine was listening on 52xx before the run and **nothing was killed**
  (the machine's other node processes are other projects'). Ports 5250–5324, all ≥ 5200, one server
  at a time, gates strictly sequential, every harness kills its own PID in a `finally`; after the run
  nothing of mine is listening.
* Harness discipline: every reused harness was **copied into `proof-r11/` and repointed** before
  running (`vis11`, `boardtarget-r11`, `decodereject11`, `callclass-r11`, `ghostpath11`, `throw11`,
  `blink11`, `s38pin`, `histogram11{,-head}`, `cache11`, `s4411`). Declared harness edits, each
  marked in the copy: `callclass-r11` classifies by RECT instead of by source-image width (verify-r10's
  `srcW ≥ 100` heuristic cannot see a 1:1 blit out of a strip); `boardtarget-r11` reads its flagged
  tuples from the r10 tree's `kernelall-new.json`; `cache11` is `tools/s45/cache-breakdown.mjs` with
  `OUT`/`PORT` repointed and nothing else. New instruments, all mine: `rimstable.mjs`,
  `phonecensus.mjs`, `calldump.mjs`, `netidle.mjs`, `smoke.mjs`, `census.py`.
* Temp trees `%TEMP%/r11head` and `%TEMP%/r11new` (junctioned assets) are left for the verifier;
  `/tmp/r11apply` and `/tmp/revcheck` are the diff-verification trees.
* **TWO WRITES OUTSIDE `proof-r11/`, BOTH DECLARED.** (i) `_qa-xl-play` writes into `output/xlplay/`:
  the directory was hashed before the run (43 files) and **restored byte-exact afterwards** — the five
  tracked PNGs with `git checkout`, every other file from the snapshot, `diff` of the two md5 listings
  clean, and `git status` shows no ` M` under `output/xlplay/`. (ii) `tools/s41/_probe-s44.mjs` writes
  its own artifact to the tracked `output/live-s41/s44-probe/s44-probe.json`; it was ALREADY modified
  before this round (round 10 ran it too) and my three runs overwrote it again, so I cannot restore a
  pre-run state I never had. This round's copy is kept at
  `proof-r11/tracked-artifacts-touched/s44-probe.json`, and one command undoes it if the coordinator
  prefers HEAD's: `git checkout -- swoobah-man/output/live-s41/s44-probe/s44-probe.json`.
  Nothing else in the game tree was written: `output/blink-s38/` and `output/lanterns-s38/` still
  carry their 2026-09-13/14 timestamps (my blink copy writes into `proof-r11/blink/`), and
  `output/perf-s45/` was not touched at all because both histogram copies and the cache-breakdown copy
  are repointed.

---

## 9 · THE ONE COMMIT — hunk list and the boundary-6 amendment

Verify-r10 item 10 ruled ONE commit for (3)+(4)+(5), and round 11 does not change that: the round-11
work is all inside (3), and it touches two of (4)'s hunks (the eviction cause) and reverses one of
(5)'s lines (`s41RimSprite`'s dead argument). Against `full-vs-head-r11.diff`, **34 hunks in
`js/xlplay.js`** (old-file line anchors, HEAD 35e7a62a):

| commit | hunks | note |
|---|---|---|
| **(4) the eviction clock** | `@@ -1711` · `@@ -1873` · `@@ -5729` · `@@ -5742` | `-1711` and `-1873` now also carry round 11's `cause` argument, which is still eviction |
| **(5) the resident touch** | `@@ -3825` · `@@ -3868` · `@@ -4019` · `@@ -5789` · `@@ -6140` | plus `@@ -3912`, which is now net a comment + a one-line alias: HEAD's `s41RimSprite` never had `cancelled`, round 10 added it and round 11 takes it back out |
| **(3) the display cache + the agreement law** | `@@ -1288` · `-1301` · `-1318` · `-1407` · `-1418` · `-1445` · `-1472` · `-1740` · `-1798` · `-1848` · `-1938` · `-1961` · `-2013` · `-2063` · `-2095` · `-2119` · `-2136` · `-2155` · `-2178` · `-5980` | the round-10 body plus every round-11 change (the kernel, the strip, the rim record, the decode retry, the phone path, the controls) |
| **MIXED — line-level surgery to split** | `@@ -1526` (r8 retain/sweep constants **and** the r9/r10 demand counters **and** r11's decode/rim counters) · `@@ -1587` (census: r8 paint-ordinal **and** r9/r10 demand **and** r11 `evictBy`/rim/kernel fields) · `@@ -1754` (r8 tombstone + demanded-lookup rule **and** the r10 shot bucket **and** r11's drop cause) · `@@ -1909` (r8 tombstone check **and** r10's prewarm neighbourhood) | four hunks, as in round 10 |

Commit message as ruled: `S45 perf 3-5/6: xlplay display cache (agreement law), eviction clock,
resident touch`, with this table in the body.

**BOUNDARY 6, AMENDED as verify-r10 item 8 requires — in the same series, not after it:**
`tools — replace _evict-cancel-test.mjs with _evict-cancel-r10.mjs` becomes a **delete + an add in
one commit**, and it now also carries the two gates that had to follow the code:
`tools/s45/_probe-dispagree.mjs` (new, and it must land INSIDE commit 3-5, because it is the gate for
that commit's law), `tools/s45/cache-breakdown.mjs` (the one-line rim wait), `tools/s41/_probe-s44.mjs`
(the three restatements + the new counter check). `optimization/REVISIT-BOUND.md` rides with boundary 6
or stays a working note — it is a document, and it is in the diff either way now.

---

## 10 · RESIDUALS, STATED PLAINLY

1. **The s41 reference still moves on all 12 cell-111 frames** (§6) and Tim has not ruled. It is the
   design change, it is deterministic in 17 reps, it is confined to the two ghost sprites, and it is
   now a slightly different delta from round 10's because the rim moved again. If he rejects it, the
   fallback is a different design, not a tuning change.
2. **The phone costs ~+3 ms of our-callback P95 at 4× throttle and this machine cannot resolve it**
   (§4). The retreat is one line and is named. A 60 Hz quiet machine would settle it. The docblock
   that justifies the choice cites a pair of JSONs that the final re-run replaced; the transcript is
   kept and labelled (`proof-r11/histogram-padform-firstruns.txt`) and the citation needs re-pointing
   at §4 next time that file is edited.
3. **The desktop-4x cell still attributes nothing** (§7) — 25 ms of swing on byte-identical output in
   one session. Every cost claim in this log rests on counters, not on that cell.
4. **The display cache churns continuously**, and that is round 10's design, not round 11's: with
   exact-width records a walking figure crosses more integer widths than any per-sheet cap holds, so
   `builtEver` climbs about **7 records a second** at 1x on an idle board (`proof-r11/netidle-new.log`,
   63 → 262 over 27.6 s). Each build is 40 cells through the kernel plus a full-strip `getImageData`
   ink proof plus a PNG export. **It broke a committed gate this round**: with the rim exported too,
   the page never reached `networkidle0` and `_qa-lavabounce --cast=s41` timed out three times out of
   three (HEAD passed). The rim is therefore **kept as its build canvas and not exported** — 1:1 canvas
   and 1:1 PNG are the same pixels (kernel-probe term B0) so the law is untouched — and the gate is
   green twice over. The underlying churn is UNFIXED and is the strongest candidate for the desktop-4x
   cost nobody has been able to attribute.
5. **19 of ~125 records carry no rim** in a running page at any moment (`rimDeferred`), because their
   body landed before their sheet's rim Image had decoded; the catch-up bakes one a paint and the
   blit draws the identical pixels from the kernel meanwhile. A cost, never a hole.
6. **`_probe-s44`'s B assertions no longer assert the rim is present**, only that the frame came from
   a record (§5). If someone wants the stronger claim back, it needs a hook that drains the rim queue
   deterministically, not a wait.
7. **The ghostpath instrument's disp-signature assertion is now red on 4 keys** (§7). Its raster
   assertion — the one the law is about — is green on all 12. This is verify-r10 residual 6, one
   round on.
8. **`s41Resample`'s "drawing it unproved" path is unchanged** for LOOP records: if a loop sheet's ink
   never proves after `LIT_RETRIES`, a blank record is still cached (the one-shot path now drops
   instead). It is pre-existing, outside the four named findings, and it is the last place in this
   subsystem where a bad decode can be served for ever.
9. **Per-figure-per-size is over Tim's < 1 MB target** (cyan 1.579 MB, violet 1.198 MB) because the
   rim is back on the record. Reported, not chased, as the brief says.
10. **`?disp=off`'s raster arm means "no retained record"**, not "the old fractional blit" — unchanged
    from round 10, and `_probe-dispagree` is the second opinion about geometry.
