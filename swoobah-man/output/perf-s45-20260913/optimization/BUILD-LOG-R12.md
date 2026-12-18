# S45 perf patch — builder round 12 (2026-09-15) — THE CHURN, MADE FREE

`js/xlplay.js` **eaabec481f08fa5dd58f853121325ef9 → 1438f96f0e81fba94c5cfc3a5d05308b**
(start gate printed and matched before the first edit).
Diffs: `diff/task-only-r12.diff` sha256 `abd6b105e799d24b5a91a38812f9e61a29e445cd3548475cfa9e2884b87b862b`
(26 hunks; `patch -R` reconstructs `eaabec48…` exactly and the reversed copy parses),
`diff/full-vs-head-r12.diff` sha256 `60dfe265a9957092881c30ad51181595a4c1f9c5313f902baa768a8f48aed0cf`
(4 files against 54c74e25; applied to a fresh `git archive` it reconstructs all four LF-normalised
md5s exactly). Nothing committed. Proof in `optimization/proof-r12/`.

---

## 1 · The direction, and why it was picked

The brief offered (a) lazy per-cell fill + drop the PNG export, (b) a 1-px width snap, (c) both.
**(a) was built. (b) was not**, and the reason is a finding, not a preference:

* **(b) as the brief states it — "snap the DRAW size to the record width when |cw − record.cw| ≤ 1" —
  makes the raster a function of CACHE RESIDENCY.** If the record at 36 is resident the figure is
  drawn 36 wide; if it was evicted a moment earlier it is drawn 35. That is precisely the class the
  round-9 and round-10 blockers were made of, and it repeals the sentence the whole subsystem now
  rests on ("no schedule, budget, eviction or cap can move a pixel").
* The cache-INDEPENDENT form of the same idea (quantise `cw` onto a fixed lattice, e.g. even widths
  only) keeps the law, but it moves the s41 raster on roughly half of all frames — every frame whose
  geometric width is odd — and changes the figure's size and root offset with it. Tim has not ruled
  on the CURRENT 12-frame delta yet (verify-r11 finding 11). Round 12 does not widen that question
  on its own authority. It remains available and is the lever that would take the record COUNT down;
  see §9.

## 2 · What (a) actually is, in the code

A record used to be built all at once: `rec.frames` (~27 on these sheets) kernel cells, a full-strip
`getImageData` ink proof, a `toDataURL` PNG export, then the same three again for the rim. With
exact-width records and a four-slot cap, a one-pixel width hop cost all of that.

Round 12 keeps the record and the strip and changes WHEN each cell is made:

1. **A build opens the strip and nothing else.** `s41DispOpen` creates the canvas; its 2d context is
   not even fetched until a cell is drawn, so a record that no blit ever asks a cell of costs an
   object (`js/xlplay.js:2626` `s41DispOpen`, `:2650` `s41DispStripG`).
2. **A cell is filled by the first blit that asks for it** — one `s41DispKernel` call, which is the
   same call that blit would have made on the direct path, plus one 1:1 integer copy into the strip
   (`:2686` `s41DispCellFill`, `:2764` `s41DispCell`, `:2767` `s41DispRimCell`). `d.cells` /
   `d.rimCells` are the masks and **a cell that is not filled is never drawn from** — the blit checks
   (`:2925`, `:2957`, `:3081`).
3. **The ink proof is one CELL, once per SHEET.** S34's lilac square is a property of an undecoded
   Image, not of a size, so the first record of a sheet proves its cell off the kernel PAD (which
   already carries `willReadFrequently`) and every record after it opens with no read-back at all
   (`:2667` `s41DispProvedCell`, `:2742` `s41DispInkProved`, `:2748` `s41DispMake`).
4. **The PNG export is gone from this subsystem.** The record IS its build canvas (term B0: a canvas
   at 1:1 and the same strip exported as a PNG are the same pixels, 0 px / max 0).
5. **The deferred-rim queue is gone** (`s41DispRimQueue`, `s41DispDrainRims`, `d.rimWanted`,
   `S41_DISP_RIM_PER_PAINT`, `rimBakeMsMax`): what it deferred was a 27-cell bake, and a rim strip
   now opens on one cell and fills like the body.

The PREWARM SCAN WAS REMOVED AND THEN PUT BACK, and that is measured: without it the first seconds of
a round paint through the kernel instead of the cache (7 records at the round's start against HEAD's
159) and the desktop-4x s41 callback P95 read **21.0 ms against HEAD's 18.6** on the then-current
machine (`proof-r12/histogram-new-noprewarm/`). With lazy cells a prewarm build is an empty strip, so
the scan is kept and only its cost is gone.

## 3 · THE CHURN TABLE — idle board, 1×, 55 s windows, the verifier's own instrument

`proof-r12/churn12.mjs` is `verify-r11/primary/churn11.mjs` copied and repointed, plus the round-12
census fields. It counts at the PROTOTYPE level, so the numbers mean the same thing on every tree —
and it reproduces the verifier's r11 and HEAD figures to two decimals, which is what makes the r12
column comparable.

| term | HEAD 54c74e25 | r11 (eaabec48) | **r12 (e702d38f)** |
|---|---|---|---|
| record builds/s (`builtEver`) | **0.40** | **7.17** | **7.19** |
| of which REBUILDS of a (sheet, width) already built | — | (not counted) | **4.55** |
| PNG exports/s (`toDataURL`) | 0.40 | **7.17** | **0** |
| ink proofs/s (`getImageData`) | 0.40 | **12.89** | **0.11** |
| synchronous read-back, Mpx/s | 0.00 | **0.43** | **0.00** |
| kernel cells/s charged to BUILDS | — | 306.8 | **0.11** |
| kernel cells/s, ALL callers (build + lazy fill + direct) | — | **311.2** | **97.1** |
| LRU evictions in the window | — | 314 | 316 |
| records, MB (two figures) | 20.8 → 21.2 | 11.6 → **15.9** | 4.9 → **4.0** |
| cells filled / cells the population spans | — | (all) | **526 / 2838 = 19 %** |

Under real play at desktop-4×, same instrument, 55 s: exports **0**/s (HEAD 1.0, r11 7.21), ink
proofs **0.13**/s, read-back **0.00** Mpx/s, builds 7.39/s of which 4.42 rebuilds, records **4.6 MB**.

**Against the brief's PASS line, honestly:**

* read-back ≤ 0.05 Mpx/s — **PASS** (0.00, 43× better than r11 and equal to HEAD).
* ink proofs/s ≤ builds/s — **PASS** (0.11 proofs against 7.19 builds; one proof per SHEET, not per
  record, and below HEAD's 0.40).
* idle builds/s ≤ 1.0 — **FAIL, at 7.19.** A "build" is now `document.createElement('canvas')` plus
  an object literal and an LRU splice: it draws nothing, proves nothing, exports nothing and
  allocates no backing store. The COUNT is the exact-width design's (round 10) and the cap's, not
  this patch's, and §9 states what it would take to move it and what that costs. Every other column
  of this table is the cost that count used to carry, and it is gone.

## 4 · THE DESKTOP-4x HISTOGRAM — and the machine rule, which this round could not hold

Two batches were run, on the same harness (`verify-r11/primary/histogram11v.mjs`, copied and
repointed per tree), strictly alternating NEW/HEAD, CPU throttle 4.28–4.46× on every run,
`valid: true` on every run. **THE MACHINE CHANGED UNDER THE ROUND TWICE** and neither batch is a
quiet-machine measurement in the sense verify-r11 got:

| batch | display | `chrome.exe` before launch | s41 our-P95 NEW (3 reps) | s41 our-P95 HEAD | s38 our-P95 NEW | s38 our-P95 HEAD |
|---|---|---|---|---|---|---|
| A (mid-round, intermediate tree) | **181.82 Hz** | **0** on every launch | 14.6 · 18.2 · 15.5 → **15.5** | 13.8 · 13.9 · 13.3 → **13.8** | not run | not run |
| B (final tree) | **60.24 Hz** | **25–27** on every launch | 14.0 · 17.9 · 15.0 → **15.0** | 17.4 · 16.0 · 13.1 → **16.0** | 17.6 · 16.3 · 13.1 → **16.3** | 17.6 · 12.7 · 13.1 → **13.1** |

Batch B's s38 arm is the floor: on **byte-identical output** the two trees differ by **3.2 ms** of
median our-P95 (16.3 vs 13.1) — larger than the s41 difference between them, which is **−1.0 ms in
NEW's favour** (15.0 vs 16.0; callback P95 19.0 vs 22.4; castDraw P95 9.8 vs 9.6). So on batch B the
s41 comparison is inside the machine's own noise and r11's +4.55 ms is not reproduced anywhere.
Batch A, which is the one that met the machine rule, has NEW **+1.7 ms** over HEAD on s41 — better
than r11's +4.55 but not zero, and measured on an INTERMEDIATE tree (no prewarm / non-`willReadFrequently`
strip; §5 says what each of those did).

**This is the honest state of the blocker: the cost terms are all down by 4× to ∞, the r11 P95
regression does not reproduce on either batch, and neither batch is a quiet machine. The P95 claim
needs ONE clean re-run on a quiet box** (`chrome.exe` 0, ≥ 3 interleaved reps, s38 arm as the floor).

## 5 · What was tried and rejected, with the measurement (so nobody re-tries it)

1. **Drop the prewarm scan.** Idle builds/s 7.19 → 3.59 and kernel cells 311 → 80/s, but the round's
   first seconds paint through the kernel and s41 callback P95 read 21.0 vs HEAD 18.6. Not kept.
2. **Raise the cap now that a record is cheap.** The churn IS the cap — LRU evictions go 493 → 204
   → 60 → **0** and rebuilds 5.47 → 2.26 → 1.03 → 0.60/s as KEYS goes 4 → 8 → 12 → 24 — but the
   records that DO get painted still bill a whole strip each. One idle board, 80 s, two figures, all
   four caps on this code (`proof-r12/churn-k{4,8,12,24}-idle.json`):

   | KEYS | builds/s | rebuilds/s | LRU evictions | MB (2 figures) | a figure | projected for six | Tim's 60 MB |
   |---|---|---|---|---|---|---|---|
   | 4 | 7.62 | 5.47 | 493 | 7.75 | 3.88 | **23.2** | PASS |
   | 8 | 4.40 | 2.26 | 204 | 18.68 | 9.34 | **56.0** | PASS, but the window is still climbing (8.5 → 18.7 across it) |
   | 12 | 3.18 | 1.03 | 60 | 32.75 | 16.38 | **98.2** | FAIL |
   | 24 | 2.70 | 0.60 | 0 | 36.45 | 18.23 | **109.4** | FAIL |

   And interleaved against HEAD the KEYS-24 tree was no faster than the KEYS-4 tree
   (`proof-r12/histogram-k24/`). Not kept; the cap stays 4.
3. **Complete a LOOP record's cells off the paint** (HEAD does ~356 kernel cells/s in
   `decode().then` and is still fast, so "where, not how much" was the hypothesis). Measured: kernel
   cells back to 320/s, records 18.4 MB, and the P95 gap did **not** close. **The hypothesis is
   refuted** — the residual in batch A is not in-paint cell work. Not kept; the note stays in the
   source where the next round will read it.
4. **Leave the strip off `willReadFrequently`** (S28's 13k says a canvas blit costs about twice an
   Image blit, and that flag forces Chrome's software backing). It bought nothing measurable and it
   cost the gate's zero: the all-cells walk read **max |Δ| 1 on 34 of 40 sheets** instead of 0 — a
   premultiplied-alpha round-trip in the READ-BACK, not a raster difference (the same run's 24
   cached-vs-direct SCREEN keys were 0 px on both casts). The flag is back and the walk reads 0.

## 6 · MAJOR 2 — the dead-decode leak, the rim retry, the rim guard

* **`s41DispDrop` releases `d.building` unconditionally** (`:2017-2028`), not only while the record is
  still on the shot queue — which it is not on the dead path, because the claimer spliced it off.
  **Injection** (`proof-r12/decodedead12.mjs`, the verifier's own harness repointed; 6 ink-less cyan
  sheets, page quiesced with rAF off for 15 s): `building` **0 and static**, `decodeDead` **6**,
  `recordsLeftOnDeadSheets` **0**, `possiblyBlankRecordsOnDeadSheets` **0**, `oneShotQueued` 0,
  `builtEver` frozen at 372 across both quiesce reads. Clean control: `building` **0**, `decodeDead`
  **0**. (r11: `building` 6 and static.)
* **The RIM decode gets the body's bounded retry** (`:2814`): a rejection clears `dispRimAsked` so the
  next record asks again, `S41_DISP_DECODE_TRIES` times per sheet, then `dispRimDead`.
  **Injection** (`proof-r12/rimreject12.mjs`, mine — the rim Image is an in-page data: URL, so it is
  patched by identity through the sheet table): 6 patched sheets → **17 rejections, 5 sheets dead,
  rejections STOPPED** (quiesce == quiesce2), `building` 0, **0 sheets left "asked but neither ready
  nor dead"**, rim records still landing for the unpatched sheets (129). Control: 0 / 0, and
  `rimScratchBlits` per paint **0.007 against 0.929** — which is the cost the retry exists to bound.
* **`s41DispLandRim` is wrapped at BOTH call sites** (`:2475` in `s41DispBuildShot`, `:2882` in
  `s41Resample`). **Residual: unexercised by a live injection.** Round 11's `throwrim11.mjs` arms its
  throw on `s41DispStrip`, which no longer exists (fired 0), and my replacement
  (`proof-r12/rimthrow12.mjs`, which tags the rim Images and throws on the first off-screen draw of
  one) also fired 0 on a pinned paint. The guard is in the diff; it has not been made to fire.

## 7 · MAJOR 3 — `_probe-s44` H bounds builds from above again

The round-11 form asserted `oneShotSync delta >= lazyBuilt`, monotone on both sides, and passed GREEN
with `builtEver` 58 → 96. The restatement bounds the **kernel cost of the builds that ran**, per
record, using counters both trees carry identically (`copyCells` + `rimCopyCells` = kernel calls made
by BUILD work): `kernelByBuilds <= (builtEver delta + rimRecords delta) × 8`. A tree that rebuilds a
27-cell strip per width hop cannot get under it; a tree that fills one cell at a time can, whatever
the population does.

| run | builds | kernel cells by builds | ceiling | verdict |
|---|---|---|---|---|
| **r11 tree** (`%TEMP%/vr12r11`) | 36 | **966** | 408 | **RED — 1 failure** (`proof-r12/s44-probe-r11-RED.json`) |
| **r12 tree** | 37 | **7** | 408 | **GREEN — 22 checks, 0 failed, H purity 24/24** (`proof-r12/s44-probe-r12-GREEN.json`) |

Round 12 also splits the kernel's census so the ceiling means what it says: `s41DispInCopy` is now
1 = build work (`copyCells`), 2 = a blit filling a record cell (`cellFills`, counted by the fill), and
false = the direct path (`scratchBlits`, which is what the agreement gate reads).

## 8 · The gates, all of them, on this tree

| gate | result |
|---|---|
| `tools/s45/_probe-dispagree.mjs` (the committed gate, with round 12's changes) | **GREEN.** s41+s38 12/12 keys **0 px, max 0**; all-cells **1329 body + 702 rim cells over 127 records / 40 sheets, maxRecVsKer 0, maxRecVsRef 0, maxRimRecVsKer 0, 0 cells ≥ 2 LSB**, 180 unfilled cells skipped (never drawn from); census `syncBuilds 0 · demandFailed 0 · demandMsMax 0.2 · building 0 · inBlit false · inDemandBuild false · decodeDead 0 · scratchBlits 43` |
| — `--control=strip` | **RED** — 85 body on 190 of 1299, 128 rim on 120 of 702. Round 10's defect is still executable and still caught on the new shape |
| — `--control=rounding` | **RED** — max 172–183 over ~4100 px on every key |
| — `--control=shotsync` | **RED** — `syncBuilds 8` |
| — `--control=demandstick` | **RED** — `inDemandBuild true` between paints |
| — **phone arm (new, verify-r11 finding 6)** | 2 ghost body cells, dpr 2.625, screen-context resample vs the kernel **max \|Δ\| 0**, **0 records retained on the phone** |
| `_qa-xl-play.mjs` | **72 of 72, 0 failed** (run 3). Runs 1 and 2 read 70/72: **9c** is the display-rate assertion and it fails on HEAD too (185 calls/s there, 191 here) and **1a** is a positional flake — it PASSES on r11 (2.85:1) and passed on r12 run 3 with the identical 2.85:1 / 1.2-from-declared numbers. `output/xlplay/` restored (`git checkout` + the control/rope-sample files deleted; status clean) |
| `_qa-lavabounce` s38 / s41 / `--control=fill` | **5/0 GREEN · 5/0 GREEN · RED on LB6 only, verdict CORRECT** |
| `tools/s45/_probe-ticks.mjs` s38 / s41 | **1 callback per display frame** for the whole window on both casts |
| blink | **5 ok, 0 failed** |
| cache-breakdown, Table D | **PASS.** six-figure projection **40.206 MB ≤ 60**, mean 6.701 MB a figure. Per-size: cyan 33 records over 12 sizes = 6.938 MB, **9 of 12 sizes under Tim's 1 MB** (largest 46 px: 1.268 MB); violet 6.464 MB, **9 of 12 under** (largest 46 px: **0.101 MB**) |
| cell-111, **6 reps**, s38 + s41 | **s41: the SAME 12 frames as r11, to the pixel** — every key's px/max identical to `verify-r11/primary/frame-census.json` (1319/73, 1330/88, 653/58, 1256/74, 1265/172, 1235/77 and the cam3750 six), one distinct triple per key across all 6 reps. **s38: 0 px in 12 of 12 keys in all 6 reps**; pin `3162599807729f39773c3412faac84f4` = the law on **both** trees, 6/6 |
| ghostpath s41, 24 loads | **1 distinct raster on all 12 keys, 0 diffs, 0 page errors** (3 keys carry 2 disp SIGNATURES only — r11 had 4) |
| ghostpath s38, 24 loads | **PASS 1/1 on all 12 keys, 0 diffs** — r11's ±1 LSB wall-time class did not fire this round |
| forced throws, 7 trials | **paintDepth 0/0/0 on every trial**, the three touch throws **0 px**, the two visible-draw throws escape by design (9202 px), `building`/`syncBuilds`/`oneShotQueued` 0 after, **0 page errors** |
| eviction cancellation | **`tools/s45/_evict-cancel-r10.mjs` DIES on this tree** — see §10. Its round-12 successor is written, run and GREEN with three must-fails caught (`proof-r12/_evict-cancel-r12.mjs`) |

**The successor gate found a real defect while it was being written**: `s41DispCellFill` returned
`true` for an already-filled cell before anything looked at `d.evicted`, so a caller still holding a
dropped record would have been handed its detached strip. No paint can reach that today (a blit
resolves its record through `s41Display`, which reads `rec.disp`, and the eviction has already
spliced it out) — "no caller can" is an argument, so it is now a check (`:2693`).

## 9 · What is still open, and what each open thing costs

1. **Idle builds/s is 7.19, not ≤ 1.0.** The count is the exact-width design's; the cap converts it
   into rebuilds (4.55/s). Two levers, both measured: raise the cap (memory, §5.2 — the budget is met
   only at 4) or quantise the width onto a cache-independent lattice (§1 — moves the s41 raster on
   about half of all frames and needs Tim). A third, not measured: allocate the record PER CELL
   instead of per strip, which is what would let the cap rise inside the budget — occupancy is
   **19 %** on an idle board at KEYS 4 (550 of 2853 cells) and **46 %** at KEYS 24 (4395 of 9501), so per-cell allocation is roughly a 5× memory
   discount, at the price of a few thousand small canvases and a gate that indexes cells rather than
   a strip.
2. **The P95 claim needs a quiet machine.** Neither batch qualified (§4).
3. **The s41 reference still moves on the same 12 frames and Tim has not ruled.** Unchanged from
   r10/r11, to the pixel.
4. **The rim throw is guarded but unexercised** (§6).
5. **`_evict-cancel-r10.mjs` is RED on this tree by construction** (§10).

## 10 · The one-commit hunk list, and a boundary the brief did not cover

**`S45 perf 3-5/6: xlplay display cache (agreement law), eviction clock, resident touch`** — one
commit, `js/xlplay.js` (26 hunks) + `tools/s45/_probe-dispagree.mjs` (new, the gate for it) +
`optimization/REVISIT-BOUND.md` (re-read against this tree; the resident touch itself is
byte-identical in the task-only diff). `tools/s41/_probe-s44.mjs` is its own commit (§7).

**BOUNDARY 6 NEEDS ONE MORE AMENDMENT, AND IT IS OUTSIDE THE FILES THIS BRIEF ALLOWS.**
`tools/s45/_evict-cancel-r10.mjs` extracts its subjects from `js/xlplay.js` **by source anchor**, and
one of its seven anchors is `function s41DispStrip(rec, d, img, slot) {`. Round 12 retires that
function, so the gate dies on `source anchors missing` before it asserts anything — exactly how
round 10 broke `_evict-cancel-test.mjs` and replaced it. One of its three races (evict after the
copy's EXPORT starts) is also unreachable by construction now, because the display path no longer
calls `exportSprite` at all. The successor is written, run and GREEN at
`proof-r12/_evict-cancel-r12.mjs` (races 0, 0b the dead-decode shape, 1, and a new race 2 = a cell
asked for on an evicted record; must-fails A/B/C all caught). It should land as
`tools/s45/_evict-cancel-r12.mjs` replacing `-r10.mjs`, in the same delete+add shape the round-10
amendment used. **I did not edit it, because the brief's file list does not include it.**

## 11 · Hygiene

Ports 5211–5261 only, one server at a time, gates strictly sequential, every server killed by its own
harness or by command-line match (`serve.mjs <port>`); **0 listeners on 52xx at the end** and no node
server of mine survives. The 25–27 `chrome.exe` processes present during batch B are the USER'S own
browser (default user-data-dir, extensions, video-capture service) — checked by command line and
**not touched**. `output/live-s41/s44-probe/s44-probe.json` restored byte-exactly
(`52c4d1448e2a01072af40a6cd8a28d93`, the state it was in at the start of the round).
`output/xlplay/` fully restored (`git status` clean). `output/blink-s38`, `output/lanterns-s38` and
`output/perf-s45` were never written (mtimes 09-13/09-14, before this session). `git add -N` was used
to put the two untracked files into `full-vs-head-r12.diff` and then reset, so the index is as it was
found. Temp trees `%TEMP%/vr12head` (`git archive 54c74e25`, LF-normalised: xlplay
`18650781923c1e7ad875167239c99625`, boardxl.js `a22e946b…` and boardxl.html `664c71f7…` byte-equal to
the working tree), `vr12r11`, `vr12k8`, `vr12k12`, `vr12k24`, `vr12apply` — see the final report for
their disposal.
