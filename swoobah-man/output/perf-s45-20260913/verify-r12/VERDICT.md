# S45 perf patch — PRIMARY verification, round 12 (2026-09-15)

VERIFY `js/xlplay.js` (`1438f96f0e81fba94c5cfc3a5d05308b`, printed at start and unchanged at the end)
+ `tools/s41/_probe-s44.mjs` (M) + `tools/s45/_probe-dispagree.mjs` (new) + `optimization/REVISIT-BOUND.md`
— vs `verify-r12/BRIEF-R12.md` items 1–11 and the coordinator's five addendum checks.

**VERDICT: FAIL — 1 blocker, 3 majors.**

Round 12 does what it says about WORK: on my own instrument the PNG export is gone (7.17 → **0**/s),
the synchronous read-back is gone (0.43 → **0.000** Mpx/s), the ink proof is gone (12.12 → **0.11**/s),
kernel cells collapse 288 → 96/s and the record population costs 4.0 MB instead of 15.9. MAJOR 2 and
MAJOR 3 of round 11 are closed on my own injections, the agreement law is still 0 over every filled
cell, s38 is still byte-pinned 17/17 and the s41 delta is still the same 12 frames to the pixel.

**It fails on the thing the blocker was about.** The desktop-4x P95 gap against HEAD is REDUCED but
not closed (r11 +4.55 ms → r12 **+3.3 ms** of our/vsync P95 in the quietest strictly-interleaved
window, on a **−0.3 ms** s38 floor, 3 of 3 pairs in the same direction), and the phone, which
verify-r11 CLOSED as "NEW ≤ HEAD", is now **+3.5 ms above its own inert floor, 6 of 6 pairs**, with
r12 FAILing the run verdict on 3 reps where HEAD PASS*es on all 6. And the machine rule was **NOT MET
at any of the 45 launches** (`chrome.exe` 16–27, Tim's own browser; display 59.88–60.24 Hz), so the
absolute ≤ 16.7 ms half of the pass condition is not demonstrated on either tree. Unproven is a FAIL.

Three findings the builder did not report: the round-12 rim guard was added at two call sites and a
THIRD, unguarded one was created inside the blit (I made it fire: **298 escaped page errors**); three
shipped docblocks state that the paint no longer prewarms while the paint still calls `s41DispScan()`;
and the restated `_probe-s44` H does not gate the thing two shipped comments say it gates.

`js/boardxl.js` `a22e946b82a50fdab16510217fd0b4f9` and `boardxl.html` `664c71f7c01baa3ae811117a88405097`
are byte-equal to HEAD 54c74e25 (my own `git archive` tree, LF-normalised, xlplay
`18650781923c1e7ad875167239c99625`). Every number below is from a command I ran; no builder figure is
an input anywhere.

---

## ITEM 1 — THE CHURN TABLE, MY INSTRUMENT — **PASS (the builder's table reproduces)**

`primary/churn12v.mjs` = `proof-r12/churn12.mjs` copied and repointed. Counters taken at the PROTOTYPE
level so they mean the same on every tree (`toDataURL` = PNG exports, `getImageData` = read-back,
off-screen `drawImage` = kernel + strip). Idle board, `?cast=s41&drawn=on`, 1×, one **50.1 s** window
per tree, sequential, my own servers.

| term | HEAD 54c74e25 | r11 (`eaabec48`) | **r12 (`1438f96f`)** |
|---|---|---|---|
| record builds/s (`builtEver`) | **0.44** (net `built` 225→247) | **6.79** | **6.81** |
| of which REBUILDS of a (sheet,width) | — | (no counter) | **4.19** |
| PNG exports/s (`toDataURL`) | 0.44 | 6.79 | **0** |
| ink proofs/s (`getImageData`) | 0.44 | 12.12 | **0.12** |
| synchronous read-back, Mpx/s | 0.002 | 0.393 | **0.000** |
| kernel cells/s charged to BUILDS | — | 283.7 | **0.12** |
| kernel cells/s, ALL callers | — | **287.7** | **96.2** |
| off-screen `drawImage`/s (tree-agnostic) | **1454.4** | 2015.7 | **1632.3** |
| LRU / stale evictions in the window | — | 266 / 68 | 266 / 69 |
| records, MB (two figures) | 20.77 → 21.15 | 11.58 → 14.63 | 4.85 → **5.04** |
| cell occupancy at the end | — | (all) | **491 / 2844 = 17 %** |

0 page errors on all three. `primary/churn-{head,r11,r12}-idle.json`.

## ITEM 2 — MY RULING ON THE PASS CRITERION — **"idle builds/s ≤ 1.0" IS RETIRED; THE P95 IS THE GATE**

**The proxy is dead because the thing it proxied is measurably gone.** r11 and r12 build at the same
rate (6.79 vs 6.81/s) and every work column collapsed: PNG 6.79 → 0, proofs 12.12 → 0.12, read-back
0.393 → 0.000 Mpx/s, kernel-by-build 283.7 → 0.12/s. A build is now `createElement('canvas')` + an
object + an LRU splice. A criterion that cannot distinguish 6.79 expensive builds from 6.81 free ones
is measuring the wrong variable, and holding the count would force either the cap (measured by the
builder and not refuted by me: KEYS 12 and 24 blow Tim's 60 MB budget) or a width lattice that moves
the s41 raster Tim has not ruled on.

**What I rule on instead, in this order, with the numbers applied:**

1. **Synchronous read-back ≤ 0.05 Mpx/s.** r12 **0.000** (HEAD 0.002, r11 0.393) — **PASS**.
2. **PNG exports/s ≤ HEAD.** r12 **0** vs HEAD 0.44 — **PASS**.
3. **Ink proofs/s ≤ builds/s.** r12 0.12 vs 6.81 — **PASS**.
4. **Kernel cells/s that land INSIDE a paint ≤ HEAD's.** This is the term that replaced the old one
   and it is NOT free: r12 does **96.2 kernel cells/s, 92.1 of them lazy fills inside blits**
   (`s41DispCell`/`s41DispRimCell` at `js/xlplay.js:2928` and `:2960`), against HEAD, whose s41
   resamples run in `s41Resample`'s `decode().then` — off the paint entirely. Tree-agnostically that is
   **+178 off-screen `drawImage`/s over HEAD** (1632.3 vs 1454.4). **FAIL as an absolute; it is the
   mechanism of finding 1.** It does not move the MEDIAN frame (castDraw median s41 7.25 vs 6.70 ms) —
   it moves the TAIL, which is what P95 measures.
5. **THE GATE: quiet-machine desktop-4x s41 our/vsync P95 ≤ HEAD, corrected by the byte-identical s38
   floor, ≥ 3 interleaved reps** — **FAIL, see item 3.**
6. **`rebuilt`/s stays a DIAGNOSTIC, not a gate** — but `js/xlplay.js:1626` and `:2507` claim
   `_probe-s44` H "gates it at 0", and it does not (MAJOR 4). Either gate it or delete the sentence.

**Ruling in one line: replace "idle builds/s ≤ 1.0" with "read-back ≤ 0.05 Mpx/s AND exports ≤ HEAD AND
in-paint kernel cells/s ≤ HEAD AND desktop-4x + phone-4x s41 P95 ≤ HEAD within the inert-cast floor
over ≥ 3 interleaved reps on a quiet machine." Round 12 passes the first two, fails the last two.**

## ITEM 3 — DESKTOP-4x P95, HEAD vs r12 — **FAIL (machine rule NOT met, and the gap is not closed)**

**MACHINE RULE NOT MET.** `chrome.exe` was **16-27 at every one of the 45 launches** in this session
(`chromeExeBeforeLaunch` in every JSON) — Tim's own browser, default user-data-dir, checked by command
line and NOT touched. Chrome reports the display at **59.88-60.24 Hz** (round 11 measured 181.82 Hz on
this box), so the tool applies a one-vsync limit of 17.43-17.54 ms. Throttle 4.16-4.50x on every run
except desktop-4x-s41 r12-r6 (6.64x, kept and labelled). 0 page errors, 0 dropped samples, 0
unattributed pauses except phone-4x-s41 r12-r2 (1 gap). Arms strictly alternating.

our/vsync P95 (ms) — the number this box reports, per the brief:

| cell | arm | reps | median | floor delta |
|---|---|---|---|---|
| desktop-4x **s41** | HEAD | 16.1 / 14.5 / 19.9 / 22.3 / 19.5 / 18.5 / 16.0 / 16.1 / 13.9 (n=9) | **16.10** | |
| desktop-4x **s41** | **r12** | 31.7 / 19.4 / 16.1 / 22.0 / 36.4 / 19.5 / 14.7 / 16.4 / 16.0 / 19.4 / 17.1 / 19.3 (n=12) | **19.35** | **+3.25** |
| desktop-4x **s38** (inert) | HEAD | 25.6 / 19.6 / 16.1 / 18.5 / 14.8 / 19.0 | **18.75** | |
| desktop-4x **s38** (inert) | **r12** | 19.5 / 23.3 / 22.8 / 16.4 / 16.0 / 20.2 | **19.85** | **+1.10** |

Pooled, floor-corrected residual on s41: **+2.15 ms**. castDrawMs P95 s41 +2.55 with an s38 floor of
+1.15 = **+1.40 ms** inside castDraw itself.

The cleanest evidence is the QUIET WINDOW (the last hour, `chrome.exe` 17-19, strictly alternating):

| cell | HEAD reps 7-9 | r12 reps 10-12 | delta |
|---|---|---|---|
| desktop-4x-s41 our/vsync P95 | 16.0 / 16.1 / 13.9 = **16.0** | 19.4 / 17.1 / 19.3 = **19.3** | **+3.3, 3 of 3 pairs** |
| desktop-4x-s41 castDraw P95 | 10.4 / 9.7 / 9.1 = **9.7** | 13.5 / 11.2 / 14.0 = **13.5** | **+3.8, 3 of 3 pairs** |
| desktop-4x-s38 floor (reps 4-6) | 18.5 / 14.8 / 19.0 = **18.5** | 16.4 / 16.0 / 20.2 = **16.4** | **-2.1** |

**RULING.** Round 11's +4.55 ms does not reproduce at its old size — the churn work really is gone —
but the regression is **not closed**: in the window where the inert-cast floor is at or below zero,
r12's s41 arm is 3.3 ms of callback P95 and 3.8 ms of castDraw P95 above HEAD with every pair in the
same direction, and the extra is in the TAIL only (medians equal), which is exactly the signature of
92 lazy kernel fills a second moving INTO the paint. The brief's pass condition — "r12 <= HEAD within
noise AND <= 16.7 ms/vsync-equivalent" — fails on both conjuncts: on the second, **neither tree** holds
16.7 ms at 60.24 Hz and 4x. On a 182 Hz quiet box the answer could differ; that run is still owed, and
until it exists this item is FAIL, not "within noise".

**PHONE-4x, the CLOSED law (PAUSE §2: "KEEP the shipped path, NEW 8.5 vs HEAD 9.0") — BROKEN:**

| cell | HEAD | r12 | delta |
|---|---|---|---|
| phone-4x **s41** our/vsync P95 | 15.1 / 14.3 / 18.1 / 12.1 / 17.6 / 15.0 = **15.05** | 47.8 / 23.1 / 22.1 / 13.0 / 18.1 / 19.2 = **20.65** | **+5.60** |
| phone-4x **s38** (inert) floor | 13.2 / 13.2 / 12.9 = **13.20** | 14.0 / 16.4 / 15.3 = **15.30** | +2.10 |
| floor-corrected residual | | | **+3.50** |

r12 is slower in **6 of 6 interleaved pairs** (sign test p = 0.016), with the run order reversed
between the first three pairs and the last three, so it is not order. Run verdicts: HEAD PASS* 6/6;
r12 FAIL 3/6 (one with an unattributed gap > 250 ms). I could not attribute a mechanism — the phone
retains **0 records** (cache12v and the gate's phone arm both say so), so the display cache is
nominally inert there — which is itself a reason to hold the commit: an unexplained, reproducible,
one-sided 3.5 ms on the platform whose P95 was the reason the phone path was chosen.

Raw: `primary/histogram-{head,r12,nowrf}/`, 45 JSONs.

## ITEM 4 — THE AGREEMENT LAW — **PASS**

**(a) My own reference, never the product's kernel** (`primary/kernelall12v.mjs` = verify-r10/r11's
instrument, extended by me to skip unfilled cells and count them). It re-implements the one-cell
scratch and builds a fresh-canvas reference itself, and never calls `__s41DispScratch`:

| pair | cells | max abs delta | cells >= 2 LSB |
|---|---|---|---|
| record cell vs MY one-cell scratch | **1172** body (102 records / 40 sheets) | **0** | **0** |
| record cell vs MY clean fresh-canvas reference | 1172 | **0** | **0** |
| my scratch vs my reference | 1172 | **0** | **0** |
| **rim** record cell vs MY clean reference | **475** | **0** | **0** |
| **rim** record cell vs MY own rim scratch | 475 | **0** | **0** |

0 page errors. 220 body + 16 rim cells were unfilled at walk time (records created by paints after the
warm); see (e).

**(b) The shipped gate, my run** (`primary/dispagree12v.mjs`, the committed gate copied, GAME and OUT
repointed): **GREEN.** s41 and s38 **12/12 keys at 0 px, max 0**; all-cells **1368 body + 702 rim over
127 records / 40 sheets, maxRecVsKer 0, maxRecVsRef 0, maxRimRecVsKer 0, 0 cells >= 2**, 141 unfilled
body cells skipped. Census: syncBuilds 0, demandSync 4, demandFailed 0, demandMsMax 0.2,
decodeRejected 0, decodeDead 0, scratchBlits 41, rimScratchBlits 179, copyCells 40, rimRecords 40,
rimUnproved 0, rimDeferred 23, building 0, inBlit false, inDemandBuild false, evictBy {lru 24, stale
42}, keysCap 4, prewarmKeys 3, totalMb 8.16. failures: [].

**(c) The phone reporting arm** (verify-r11 finding 6, new this round): 2 ghost body cells, dpr 2.625,
screen-context resample vs the kernel **max abs delta 0**, **0 records retained**. The arm exists and
it reports; it is still not a must-fail (it cannot fail on a platform with no second path).

**(d) The four must-fails, all RED on my run:**

| control | what went red |
|---|---|
| `--control=strip` (`?dispstrip=on`) | all-cells **85** body on 212 of 1368, **128** rim on 120 of 702 — and the 12 painted keys stayed at **0 px, max 0, all twelve**. Round 10's defect is still executable and still caught on the round-12 shape, and the old 12-key form is still provably blind |
| `--control=rounding` | every key RED, max abs delta **167-183** over 4121-4398 px |
| `--control=shotsync` | syncBuilds **7** (must be 0) |
| `--control=demandstick` | inDemandBuild **true** between paints |

**(e) The must-fail the gate does NOT ship, which I built.** The round-12 law "a cell that is not
filled is never drawn from" rests on one condition in each of three blits (`js/xlplay.js:2928`,
`:2960`, `:3084`), and 141 cells are SKIPPED on that promise. I built `%TEMP%/vr12nomask` = the
shipped bytes with the body condition `&& s41DispCell(rec, d, i)` removed at `:2928`, and ran the gate
against it: **RED, max abs delta 192-242 over 541-1163 px on 7 of 12 keys**, plus the phone arm at 34.
The condition is load-bearing and the existing gate catches its removal. **Recommendation: land that
mutant as the fifth control** — it is the only thing between the gate's zero and 141 unwalked cells.

## ITEM 5 — DEAD-DECODE AND RIM-REJECT INJECTIONS — **PASS**

**Dead decode** (`primary/decodedead12v.mjs` = verify-r11's own harness, repointed; decode() rejects
for 6 cyan sheets AND their off-screen draws are blanked so the ink proof cannot rescue them; rAF then
killed and `building` read twice, 7 s apart):

| arm | dead sheets | building after quiesce | decodeDead | records left on dead sheets | possibly-blank records | scratch/paint | page errors |
|---|---|---|---|---|---|---|---|
| **r12 inject** (206 rejections) | 6 | **0, 0 — static** | 6 | **0** | **0** | 0.947 | 0 |
| r12 control | 0 | 0, 0 | 0 | 0 | 0 | 0.048 | 0 |
| **r11 backup, same injection** | 6 | **6, 6 — static** | 6 | 0 | 0 | 0.948 | 0 |

Round 11's leak reproduces on r11 and is gone on r12. The release moved out of the queue-splice loop
(`js/xlplay.js:2028`), which is the fix verify-r11 named.

**Rim reject** (`primary/rimreject12v.mjs`, the builder's harness copied and repointed — the rim Image
is an in-page data: URL so it is patched by identity through the sheet table):

| arm | patched | rimDecodeRejected | rimDecodeDead | rejections stopped | asked-but-neither-ready-nor-dead | rim records at end | rimScratch/paint |
|---|---|---|---|---|---|---|---|
| **r12 inject** | 6 | **18 = 3 x 6 = S41_DISP_DECODE_TRIES per sheet** | **6** | **yes** | **0** | 130 | 0.928 |
| r12 control | 0 | 0 | 0 | yes | 0 | 181 | 0.026 |
| **r11 backup** | 6 | **6 (one each, terminal)** | (no counter) | yes | **6 stuck** | 121 | 0.929 |

verify-r11 finding 4 is closed and its must-fail shape reproduces on r11.

## ITEM 6 — `_probe-s44` H: RED ON r11, GREEN ON r12 — **PASS on the letter, MAJOR on the substance**

My copy (`primary/s4412v.mjs`), run from a cwd that keeps the TRACKED
`output/live-s41/s44-probe/s44-probe.json` untouched, against a server on each tree:

| tree | builds in the probe (builtEver) | kernel cells by builds | ceiling | verdict |
|---|---|---|---|---|
| **r11 backup** | 58 -> 96 = **38** | **942** | 416 | **RED — 1 failure** |
| **r12** | 58 -> 96 = **38** | **8** | 416 | **GREEN — 22 checks, 0 failed, H purity 24/24** |

Both trees: H purity **24/24 identical** forward/reversed/forward. The restatement IS a must-fail for
the round-11 shape. **But it is still not a bound on the churn** (MAJOR 4): the r12 GREEN run carries
builtEver **+38** and `rebuilt` **0 -> 11** and passes, because round 12 re-scoped `copyCells` so a
lazy fill is charged to `cellFills` (`js/xlplay.js:2192-2196`) and the ceiling is compared against a
counter the same diff emptied. `cellFills` moved 1191 -> 1276 in that same probe and is not in the
ceiling.

## ITEM 7 — CELL 111, 17 REPS, s38 + s41 — **PASS**

`primary/vis12v.mjs` = verify-r11's instrument, HEAD (`%TEMP%/vr12head`) vs the working tree, ports
5262/5263, **17 reps x 24 frames = 408 captures, 0 page errors**.

- **s38: 0 differing px on all 12 keys in all 17 reps** — exactly ONE distinct signature per key.
  (Round 11 saw the lights-layer event in 1 of 17; it did not fire this round.)
- **s38 pin `3162599807729f39773c3412faac84f4` matched on BOTH trees in 17 of 17 reps.**
- **s41: exactly ONE distinct signature per key across 17 reps, and all 12 equal r11's census to the
  pixel** (1319/73, 1330/88, 653/58, 1256/74, 1265/172, 1235/77 at cam 0 and the cam-3750 six), every
  bbox inside x 528-723, y 221-413 = the two ghosts. Machine-compared against
  `verify-r11/primary/frame-census.json`: **12 of 12 identical**.

The delta is deterministic, ghost-only and unchanged since round 10. Tim has still not ruled on it.

## ITEM 8 — EVICTION CANCELLATION + BOUNDARY 6 — **PASS**

- `primary/evict-cancel-r12v.mjs` (= `proof-r12/_evict-cancel-r12.mjs`) on the shipped bytes: **GREEN.**
  double drop {building 0, built 0, evicted 1}; claimed drop (the dead-decode shape) {building 0};
  copy decode {lateDraws 0, lateAssign false, lateRepaints 0}; lazy fill {openedCells 1, accepted
  false, lateDraws 0}; evictBy {other 4}. **Three must-fails all caught: A 2 late draws, B an evicted
  record accepted a cell, C a claimed record kept building 1.**
- **`tools/s45/_evict-cancel-r10.mjs` (committed at 7e6e782e) DIES on r12**, exactly as predicted:
  `AssertionError: source anchors missing:   function s41DispStrip(rec, d, img, slot) {`. The same file
  is **GREEN on the r11 tree** when I point it there, so the death is the retired anchor and not a
  regression. **Boundary 6 must be amended again: delete `_evict-cancel-r10.mjs`, add
  `tools/s45/_evict-cancel-r12.mjs`, the same delete+add shape as the round-10 amendment.**

## ITEM 9 — THE `d.evicted` LATENT FIX IN `s41DispCellFill` — **PASS (fix correct; unreachable live)**

The fix is the first line of `s41DispCellFill` (`js/xlplay.js:2694`), ahead of the already-filled
short-circuit. Constructed both ways in the gate's vm harness: on the shipped bytes a fill asked for on
a dropped record returns **false** and draws nothing; on the mutant with that line removed it returns
**true**, i.e. a caller still holding `d` is handed the detached strip. So the guard bites and the
must-fail exists. I could **not** construct a live path that reaches it: `s41Blit` (`:2905`) and
`s41BlinkOverlay` (`:3071`) resolve `d` through `s41Display` and use it in the same statement group,
and no eviction runs between. The harm is a retained detached canvas, not a pixel — the strip's content
is the same kernel output either way. Correct to add; correctly described as unreachable.

## ITEM 10 — THE CLOSED LAWS ON r12 — **FAIL (one closed law broken: the phone)**

| law | my run | verdict |
|---|---|---|
| paintDepth 0/0/0, 7 forced-throw sites | 7 trials, paintDepthSeries [0,0,0] on every one; the 3 touch throws **0 px**; the 2 visible-draw throws escape by design (**9205 px, max 252**); building/syncBuilds/oneShotQueued 0 after each; **0 page errors** | **PASS** |
| eviction on the paint ordinal, lattice-invariant | every eviction decision reads usedPaint / s41DispPaintSeq (`js/xlplay.js:2071-2072`, `:2514`, `:2531`); `d.used = s41DispNow()` is written at `:2249`/`:2501` and **read nowhere**; s41DispEvictStale appears in task-only-r12.diff only as an unchanged context line | **PASS by construction**; my evictclock12v run could not exercise it (evictedRecords 0 in both arms; a fresh r12 load's population is not reproducible between loads, 60 vs 62 records), so that harness is now vacuous on this tree |
| rim 1:1 blits | `primary/callcount12v.mjs`, 5 paints per tree: sprite draws **15 on both**; r12 **6 exact 1:1 / 9 resampling**, HEAD **0 / 15**; fractional-dest 9 vs 11; touch 4 vs 3; total screen draws 1457 vs 1456 | **PASS**, identical to r11 |
| `_qa-lavabounce` | s38 **5 assertions / 0 failed GREEN**; s41 **5/0 GREEN**; `--control=fill` **RED on LB6 only, verdict CORRECT** | **PASS** |
| **phone P95 kept** | **+3.50 ms above the inert-cast floor, 6 of 6 interleaved pairs, r12 FAIL 3/6 vs HEAD PASS* 6/6** (item 3) | **FAIL** |
| cache Table D <= 60 MB | `primary/cache12v.mjs`: **Table D PASS**, 56/56 squares 1:1, 80/80 sampled blits from a record; desktop peak **12.717 MB**; six-figure projection **38.151 MB <= 60** (r11: 40.206); syncBuilds 0 | **PASS** |
| play gate | `_qa-xl-play.mjs`: **72 of 72 ran, 72 passed, 0 failed**, 744.3 s, all 18 controls RED as required | **PASS** |
| blink | **5 ok, 0 failed** | **PASS** |
| ticks | `_probe-ticks` s38 and s41: **1 callback per display frame** every second of both windows | **PASS** |
| s44 H purity | **24/24 identical** on r12 and on r11 | **PASS** |

## ITEM 11 — THE ROUND-11 MINORS — **PARTIAL**

| minor | state |
|---|---|
| phone docblock stated a law the phone breaks (r11 finding 5) | **sentence FIXED** (`js/xlplay.js:1563-1574` now says the phone is the one shipped screen-context resample) — **but its line citations are stale**: it cites `:2641` for the uncacheable body blit and `:2686` for s41BlinkOverlay; on the shipped file those lines are inside the s41DispStripG and s41DispCellFill docblocks, and the real sites are **`:2940`** and **`:3067`** |
| stale citations at r11's `:2633-2643` (r11 finding 7) | **FIXED at `js/xlplay.js:2935-2937`** (now cites `proof-r11/histogram-padform-firstruns.txt`, which exists) — **but `:2965`, thirty lines later, still cites the moving `proof-r11/histogram-*`**, the same defect |
| phone reporting arm in the gate | **DONE**: 2 cells, max 0, 0 records (item 4c) |
| per-figure-per-size vs Tim's 1 MB | **UNCHANGED in kind**: cyan 33 records / 12 sizes / 6.938 MB, **9 of 12 under 1 MB**, per-size max **1.579 MB**; violet 36 / 12 / 5.779 MB, 9 of 12 under, per-size max **1.198 MB**. Projection improved to 38.151 MB |

## THE COORDINATOR'S FIVE ADDENDUM CHECKS

1. **Cap table + `_probe-s44` H green only because the window paints few widths — CONFIRMED in a
   stronger form.** My probe run on r12 is GREEN with builtEver **+38** and `rebuilt` **0 -> 11** inside
   the probe. The H ceiling is (builtEver delta + rimRecords delta) x 8 = 416 against a kernelByBuilds
   of **8** — and kernelByBuilds excludes the lazy fills by construction (`js/xlplay.js:2192-2196`),
   which moved **+85** in that same probe. It is not the window; the counter was re-scoped out from
   under the ceiling. See MAJOR 4.
2. **Three docblocks say the paint no longer prewarms while the @@ -6435 hunk keeps s41DispScan() —
   CONFIRMED.** See MAJOR 3. Measured, not only read: my census reports prewarmKeys 3 and 6.81 builds/s
   on an idle board with no harness call.
3. **`willReadFrequently: true` on the strip — CONFIRMED as a fact, REFUTED as a cost.** I built
   `%TEMP%/vr12nowrf` (the shipped bytes with only `js/xlplay.js:2681` changed to `getContext('2d')`)
   and measured both ways, interleaved: nowrf our/vsync P95 **18.0 / 22.0 / 20.5 (med 20.5)** against
   the same-window r12 **14.7 / 16.4 / 16.0 (med 16.0)** — the flag-OFF tree was slower in 3 of 3
   pairs. Dropping the flag buys nothing here, so keeping it is defensible on my numbers, not only the
   builder's. **What IS real: the all-cells ZERO is apparatus-dependent.** The nowrf tree's walk reads
   **max abs delta 1** on body, rim and reference (still GREEN — the law is <= 1 LSB) while its 24
   on-screen keys stay **0 px** on both casts. So the headline "max 0" is a property of the read-back
   path, not of the raster; the load-bearing claim (the 12+12 screen keys at 0 px) is flag-independent.
   **The docblock at `js/xlplay.js:2648-2651` says the opposite of the code 30 lines below it** — see
   MINOR 5.
4. **s41Blit calls s41DispLandRim unguarded inside the blit — CONFIRMED, and I made it fire.** See
   MAJOR 2: 315 forced throws, **298 escaped page errors**, control 0.
5. **Does `tools/s45/cache-breakdown.mjs` read the removed census fields? NO** — rimQueued,
   rimPerPaint and rimBakeMsMax appear nowhere in it, and it ran clean (Table D PASS). **But
   `tools/s45/_probe-dispagree.mjs:245` — the gate that ships INSIDE this commit — still reads
   `c.rimQueued` and `c.rimBakeMsMax`**, which round 12 deleted; both are undefined in every census my
   run recorded. The same line repeats the `building:` key already set at `:239`. MINOR 6.

---

## Findings, ranked

1. **BLOCKER — the desktop-4x P95 regression is REDUCED, NOT CLOSED, and the phone CLOSED law is
   broken.** Mechanism: `js/xlplay.js:2928` / `:2960` / `:3084` move the resample INTO the blit —
   **92.1 lazy kernel fills a second on an idle board** — where the HEAD tree runs its s41 resamples in
   s41Resample decode().then, off the paint. Desktop-4x s41 our/vsync P95 **+3.3 ms** (castDraw P95
   +3.8) over HEAD in the quietest strictly-interleaved window, **3 of 3 pairs**, on a **-0.3 ms** s38
   floor; pooled 9-vs-12 reps **+3.25** against a **+1.10** floor. Phone-4x s41 **+5.60 ms** against a
   **+2.10** floor, **6 of 6 pairs**, r12 FAIL 3/6 vs HEAD PASS* 6/6 — against the verify-r11 closed
   ruling of NEW 8.5 vs HEAD 9.0. Medians are unchanged on both platforms, so this is tail cost, not
   throughput. **And the machine rule was never met** (chrome.exe 16-27 at 45/45 launches, 59.88-60.24
   Hz), so the <= 16.7 ms half of the criterion is undemonstrated on EITHER tree. **Fix: take the lazy
   fill off the paint (complete a record cells in the s41Resample decode().then callback, for the
   frames the walker will ask for — the builder measured a variant and reports the gap did not close,
   so it needs re-measuring against THIS number, not against the round-11 one), or reduce the record
   population (the width lattice, which needs Tim). Then re-run both cells on a box with chrome.exe 0.**
2. **MAJOR — `js/xlplay.js:2973`: a THIRD s41DispLandRim call site, inside the blit, unguarded — and it
   escapes.** Round 12 wrapped `:2478` and `:2885` in try (verify-r11 finding 8) and created `:2973`
   without one, inside s41Blit, inside drawGhostS41, inside `drawGhosts`, which does `ctx.save()` at
   **`:6666`** and `ctx.restore()` at **`:6759`** **with no try/finally**. Injection
   (`primary/rimthrow12v.mjs`: a temp tree whose s41DispLandRim throws on a flag, with every resident
   rim strip detached first so `:2973` is the site that fires): **315 throws -> 298 escaped page
   errors**, rimRecords frozen 42->42, the rest of each paint abandoned and one canvas-state save()
   leaked per throw; control run with the same detachment and no arm: **0 fired, 0 page errors**, rim
   records rebuilt 33->66. Two further consequences: `s41DispInBlit` is already false at `:2973` (reset
   in the finally at `:2907`), so the record work done there — s41DispOpen plus, on a sheet whose rim
   ink is not yet proved, one kernel cell **and a getImageData** — is **invisible to the syncBuilds
   instrument**, which exists to catch exactly a record built inside a blit; and the committed
   forced-throw battery covers none of the three rim sites (`proof-r12/throw12.mjs` forces four round-6
   sites). **Fix: wrap `:2973` the way `:2478` and `:2885` are wrapped, count it, and add a rim-site
   trial to the throw battery.**
3. **MAJOR — three shipped docblocks state that the paint no longer prewarms; the paint prewarms.**
   `js/xlplay.js:1617` (THE PAINT NO LONGER PREWARMS ... the scan is now the HARNESS alone),
   **`:1740`** (the paint does not prewarm any more) and **`:7030`** (the PAINT no longer runs this
   scan at all - it is the harness) are all false against **`:6755`**
   (`if (s41DispScanWanted) { s41DispScanWanted = false; s41DispScan(); }`), which the diff KEEPS, and
   against the fourth docblock at `:6744` (THE PREWARM IS KEPT, AND MEASUREMENT IS WHY) that
   contradicts the other three. Measured, not just read: prewarmKeys 3 in every census and 6.81
   builds/s on an idle board with no harness call. This is the same comment-vs-code gap that hid the
   round-10 blocker and that verify-r11 finding 5 raised — on the exact mechanism under dispute (the
   second term of the churn, the one verify-r11 attributed +62 % to). **Fix: delete the three
   sentences; `:6744` is the true one.**
4. **MAJOR — `tools/s41/_probe-s44.mjs` H does not gate what the product says it gates, and still does
   not bound the churn.** `js/xlplay.js:1626` and `:2507` both state that s41DispRebuilt is gated at 0
   over the probe. The probe **only reports it** (`_probe-s44.mjs:374`); the assertion at `:363-365` is
   `kernelByBuilds <= recordsMade * 8`. My GREEN r12 run: `rebuilt` **0 -> 11**, builtEver **+38**,
   cellFills **+85**, all unbounded. And kernelByBuilds now counts only the one proving cell per SHEET,
   because s41DispCellFill sets `s41DispInCopy = 2` for every blit fill (`:2735`) and s41DispKernel
   skips those (`:2192-2196`) — so the ceiling is compared against a counter this same diff emptied. It
   IS a valid must-fail for the round-11 27-cell build (942 vs 416, verified). It is not the bound
   verify-r11 finding 3 asked for. **Fix: add `rebuilt delta === 0` (it will go RED on this tree — that
   is the point), or delete the two source sentences that claim it.**
5. **MINOR — `js/xlplay.js:2648-2651` states the opposite of `:2681`.** "the strip stays a plain
   accelerated surface and the export is gone" sits 30 lines above s41DispStripG, which sets
   `willReadFrequently: true`. The docblock at `:2661-2671` then explains, correctly, why the flag is
   ON. Keep the second, delete the first clause of the first, and state in the source that the max-0 of
   the gate is flag-dependent (my nowrf measurement: 1, still inside the law) so no future round reads
   the zero as a raster fact.
6. **MINOR — `tools/s45/_probe-dispagree.mjs:245` reads two census fields round 12 deleted**
   (rimQueued, rimBakeMsMax; both undefined in every run) and repeats the `building:` key already set
   at `:239`. The gate lands inside this commit; it should not ship with dead reads.
7. **MINOR — the agreement gate walks 1368 of 1509 body cells and skips 141 on a promise.** The promise
   holds (item 4e: removing the mask condition at `:2928` takes the gate RED at 242 LSB), but the
   mutant is mine, not the gate own. **Fix: land it as a fifth control.**
8. **MINOR — `js/xlplay.js:1569-1570` cites `:2641` and `:2686` for the phone body blit and
   s41BlinkOverlay; on the shipped file those are `:2940` and `:3067`** — the round-11 line numbers
   survived the round-12 rewrite of that very sentence. `:2965` still cites the moving
   `proof-r11/histogram-*` that verify-r11 finding 7 asked to be replaced (it was replaced at `:2935`).
9. **MINOR — `optimization/REVISIT-BOUND.md` ships with an unfilled placeholder and stale line
   references, for the fourth round running.** Line 35 reads "md5 <MD5>" literally. The round-12
   paragraph claims every js/xlplay.js line reference below was stale again and has been re-read off
   the round-12 tree — it has not: section 4 cites `:4744` for TOUCH_PER_CADENCE, which is at
   **`:4747`**; section 3.2 cites `:4806-4807` for the batch sizing, which is at **`:4809`**; `:4813`
   for windows, which is at **`:4816`**; section 4 cites `:4825` for the cursor, which is
   `var warming = ...`. The note is in the commit.
10. **MINOR — `proof-r12/rimreject12.mjs` documents a pixel comparison it never makes.** Its header
    says the run also captures the board and compares the two arms own md5 against a third clean load;
    out.verdict records only shotMd5, and that hash is not reproducible between two loads of the SAME
    tree and arm (builder inject c0607743, mine 51626b1e; builder control 4dd5d242, mine d9565c1b),
    because the pinned paint follows a round of different length. Harmless as run, but it must not be
    read as a pixel result.
11. **MINOR — `primary/evictclock12v.mjs` (the verify-r8 lattice harness) is now vacuous on this
    tree.** Both arms report evictedRecords 0 and the two loads populations differ (60 vs 62 records)
    because r12 builds continuously, so identicalAtOnePaint is false for a reason that is not the law.
    The law itself holds by construction (item 10). The harness needs a re-base or a retirement note.
12. **MINOR — the s41 reference still moves on the same 12 frames and Tim has not ruled** (17 reps, one
    distinct signature per key, identical to r10 and r11 to the pixel). Unchanged; it is the design.
13. **MINOR (pre-existing, not this patch) — the max-delta-2 floor that verify-r9, r10 and r11 asked to
    be written down is still not written down.** The 1-LSB wall-time class did not fire this round on
    either cast, which is luck, not proof.

---

## Commit list

**No commit this round.** Finding 1 is the blocker PAUSE section 3 item 1 opened and it is not closed;
finding 2 is inside the same file and is a raster-abandoning escape that I demonstrated; findings 3-5,
8 and 9 are all inside files the commit would carry.

What COULD land before the fix, because none of it touches `js/xlplay.js` and each is independently
green on my run:

| # | commit | files | state |
|---|---|---|---|
| 1 | boardxl.html — rAF/paint ownership | `boardxl.html` | **already at HEAD 54c74e25** (byte-equal; ticks 1.00 both casts, s38 pin 17/17) |
| 2 | boardxl.js — pellet/shadow hot cache | `js/boardxl.js` | **already at HEAD** (byte-equal; s38 0 px 12/12 in 17 of 17 reps) |
| 6''' | tools — replace the eviction gate AGAIN | delete `tools/s45/_evict-cancel-r10.mjs`, add `tools/s45/_evict-cancel-r12.mjs` | **READY** once the file is copied out of `proof-r12/` — GREEN with three must-fails caught, and -r10 provably dies on the new tree (item 8). It does not depend on the perf fix |
| — | `tools/s41/_probe-s44.mjs` | 3 restatements + checks | **HOLD for finding 4** — GREEN, RED on r11, but does not gate `rebuilt` while two shipped comments say it does |
| — | `tools/s45/_probe-dispagree.mjs` | new file | **HOLD** — it is the gate for the xlplay commit and must land with it; it should also gain the mask control (finding 7) and drop the dead census reads (finding 6) |
| 3+4+5 | xlplay — display cache + eviction clock + resident touch | `js/xlplay.js`, 26 hunks | **BLOCKED — findings 1, 2, 3, 4 (the rebuilt claim), 5 and 8 are all inside this file** |
| — | `optimization/REVISIT-BOUND.md` | untracked, in the diff | fix the placeholder and the four line references first (finding 9) |

## Evidence and hygiene

`primary/` holds every harness and artifact. Reused harnesses were **COPIED into `primary/` and
repointed BEFORE they ran**: churn12v (from proof-r12/churn12.mjs), dispagree12v (+ -nowrf, -nomask;
from the committed gate, GAME and OUT repointed), kernelall12v (the verify-r10/r11 instrument, extended
by me for the round-12 masks), vis12v, histogram12v-{head,r11,r12,nowrf}, decodedead12v (+ -r11),
rimreject12v (+ -r11), s4412v, throw12v, callcount12v, cache12v, blink12v, evict-cancel-r12v,
evict-cancel-r10v, evictclock12v. **New instruments, mine:** `rimthrow12v.mjs` (the escaping-throw
injection), the vr12nomask mask must-fail and the vr12nowrf flag A/B.

Trees: HEAD = `%TEMP%/vr12head` (`git archive 54c74e25`, LF-normalised — xlplay
`18650781923c1e7ad875167239c99625`, js/boardxl.js and boardxl.html byte-equal to the working tree);
`%TEMP%/vr12r11` (the r11 backup), vr12nowrf, vr12nomask, vr12rimthrow — the last four junction-based
onto vr12head, so **no junction anywhere pointed at the real game tree** and no game-tree copy was ever
made under `primary/`. **All five temp trees deleted in the finally** (junctions unlinked with
Directory.Delete(path, false) FIRST, then the trees removed; assets/ 22 entries and output/live-s41/
147 entries verified intact afterwards).

`js/xlplay.js` still reads `1438f96f0e81fba94c5cfc3a5d05308b`; js/boardxl.js and boardxl.html
unchanged. Tracked artifacts my runs wrote, for the orchestrator to `git checkout --`:
**`output/xlplay/XLPLAY-*.png`** (the play gate; its `control-*.txt` and `rope-dead-sample-*.png` are
untracked and should be deleted). `output/live-s41/s44-probe/s44-probe.json` was **NOT** written (the
probe ran from a cwd under `primary/`, so its relative OUT landed in `primary/s44-r12/` and
`primary/s44-r11/`). `output/blink-s38`, `output/lanterns-s38` and `output/perf-s45` were **NOT**
written (blink and cache-breakdown were repointed to `primary/blink/` and `primary/cache/`).

Dev-server hygiene: ports 5211-5281 only, one server (or one HEAD/NEW pair) at a time, gates strictly
sequential. Two of my own servers (5255, 5256) survived their harness and were killed by command-line
match at the end; **0 listeners on 52xx afterwards**. One `node serve.mjs` with NO port argument (pid
14408) is not mine and was left alone.

Machine: **chrome.exe 16-27 at every one of the 45 histogram launches** (the user own browser, default
user-data-dir, verified by command line, not touched) — **the machine rule of the brief was NOT met**.
Chrome reports the display at **59.88-60.24 Hz** (round 11 measured 181.82 Hz on this box), so every
timing comparison here is tree-vs-tree, strictly interleaved, with the byte-identical s38 arm as the
floor, and never against the round-11 absolute numbers.

## Next action

Close finding 1 by taking the lazy cell fill OFF the paint (or reducing the record population), then
re-run the desktop-4x and phone-4x cells **on a box with chrome.exe 0**, with the s38 arm as the floor
and at least 3 interleaved reps each. Findings 2, 3 and 4 are one edit each and should ride with it.
