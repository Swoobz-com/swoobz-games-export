# S45 perf patch — PRIMARY verification, round 11 (2026-09-15)

VERIFY `js/xlplay.js` (`eaabec481f08fa5dd58f853121325ef9`, printed at start and unchanged at the end)
+ `tools/s45/_probe-dispagree.mjs`, `tools/s45/_evict-cancel-r10.mjs`, `tools/s45/cache-breakdown.mjs`,
`tools/s41/_probe-s44.mjs`, the deletion of `tools/s45/_evict-cancel-test.mjs` and
`optimization/REVISIT-BOUND.md` — vs `verify-r11/BRIEF-R11.md` items 1–9 and the coordinator's
addendum items 10–14.

**VERDICT: FAIL — 1 blocker, 2 majors.**

**Item 1 is CLOSED and it is closed properly.** Round 10's blocker is gone by construction and I
could not break it: over every cell of every record, against MY OWN re-implemented kernel and MY OWN
one-pass reference (never the product's), 1350 body cells + 702 rim cells are at max |Δ| **0**; the
shipped gate walks 1359 + 678 at **0/0/0**; the 79 live paints that broke the law in round 10 are
**0 of 79 violations, max 0, on two independent loads**; and all four controls go RED, with the
`?dispstrip=on` control proving the old 12-key form blind (12/12 keys stay at 0 px while the
all-cells pass goes to 85/128).

**The round fails on item 2.** The churn the builder surfaced is real, it is bigger than its own
write-up says, **round 11 made it 62 % worse than round 10**, and on a quiet machine it is the
desktop-4x P95 cost: at the 16.7 ms gate HEAD's s41 passes 6 reps of 6 and the shipped tree fails 3
of 6, while the byte-identical s38 arm differs by 0.9 ms. Halving the churn back (KEYS 8 / PREWARM 4,
which is the patch's own constant change reverted) recovers about three quarters of it.

Second finding: the dead-decode path that round 11 adds — and that the builder's own injection never
ran — **leaks one `building` claim per dead sheet, for ever** (proved: 6 dead sheets → `building` 6
after the page is quiesced; control 0).

`js/boardxl.js` `a22e946b82a50fdab16510217fd0b4f9` and `boardxl.html` `664c71f7c01baa3ae811117a88405097`
are byte-equal to HEAD 35e7a62a (my own `git archive` tree, LF-normalised). Every number below comes
from a command in `primary/commands.json` that I ran; no builder figure is an input anywhere.

---

## ITEM 1 — THE AGREEMENT LAW, OVER EVERY CELL, ON MY RUN — **PASS**

**(a) My own reference, not the product's kernel** (`primary/kernelall11.mjs`, verify-r10's instrument
extended by me to walk the rim the same way; it re-implements the one-cell scratch itself and builds a
fresh-canvas reference, and it never calls `__s41DispScratch`):

| pair | cells | max \|Δ\| | cells ≥ 2 LSB |
|---|---|---|---|
| record cell vs MY one-cell scratch | 1350 body (81 records / 40 sheets) | **0** | **0** |
| record cell vs MY clean fresh-canvas reference | 1350 | **0** | **0** |
| my scratch vs my reference | 1350 | **0** | **0** |
| **rim** record cell vs MY clean reference resample of `rec.rim` | **702** | **0** | **0** |
| **rim** record cell vs MY own rim scratch | 702 | **0** | **0** |

**(b) The shipped gate, my run** (`primary/dispagree11v.mjs`, the committed gate copied and repointed):
GREEN. s41 and s38 12/12 keys at **0 px, max 0**; all-cells **1359 body + 678 rim over 77 records / 33
sheets, maxRecVsKer 0, maxRecVsRef 0, maxRimRecVsKer 0, 0 cells ≥ 2**. Census: `syncBuilds 0 ·
demandSync 4 · demandFailed 0 · demandMsMax 0.5 ms · demandCapped 2 · decodeRejected 0 · decodeDead 0 ·
scratchBlits 43 · rimScratchBlits 395 · copyCells 2010 · rimRecords 40 · rimUnproved 0 · rimDeferred 37 ·
building 0 · inBlit false · inDemandBuild false · evictBy {lru 24, stale 53} · keysCap 4 · prewarm 3`.

**(c) The live board** (`primary/boardtarget11v.mjs`, aimed at the 15 (figure, clip, width) records the
**r10 tree** broke, read from `verify-r10/primary/kernelall-new.json`): 800 scan points, 38 distinct
tuples, 158 touching a flagged record, **79 captured — 0 violations, max \|Δ\| 0, 0 paints with ANY
differing pixel, 0 page errors — in each of two independent loads** (round 10: 46 of 79 at max 10).

**(d) The four must-fails, all RED on my run:**

| control | what went red |
|---|---|
| `--control=strip` (`?dispstrip=on`) | all-cells: **85** body on 196 of 1359 cells, **128** rim on 66 of 408 — *and the 12 painted keys stayed at **0 px, max 0**, all twelve*. The old gate could not see this; the new one does. |
| `--control=rounding` | 8 keys, max \|Δ\| **167–183** over 4121–4421 px |
| `--control=shotsync` | `syncBuilds 8` (must be 0) |
| `--control=demandstick` | `inDemandBuild true` between paints |

---

## ITEM 2 + ADDENDUM 11 — THE CHURN: COUNTED, ATTRIBUTED, AND IT IS THE P95 COST — **FAIL (BLOCKER)**

`primary/churn11.mjs` is tree-agnostic on purpose: HEAD's census has no `builtEver` and no `evictBy`,
so the load-bearing counters are taken at the PROTOTYPE level and mean the same thing on every tree —
`toDataURL` = one PNG export per record build (`exportSprite`, `js/xlplay.js:4563` is its only
caller), `getImageData` = the ink proof (`s41DispProved`, `:2510`), off-screen `drawImage` = kernel
cells + strip assembly.

### IDLE BOARD, 1×, 55.1 s window, four trees

| tree | KEYS / PREWARM | record builds/s | PNG exports/s | ink proofs/s | read-back Mpx/s | evictions in window (lru / stale) | kernel cells/s (body + rim) | MB |
|---|---|---|---|---|---|---|---|---|
| **HEAD 35e7a62a** | 24 / — | **0.40** (net `built`) | **0.40** | **0.40** | **0.00** | — | — | 20.8 → 21.2 |
| r10 tree (`_xlplay-r10-backup.js`) | 8 / 4 | **4.46** | 4.46 | 4.46 | 0.12 | — | — | 12.3 → 15.2 |
| r11 code at KEYS 8 / PREWARM 4 | 8 / 4 | **4.43** | 4.43 | **7.39** | 0.22 | 145 / 77 | 81.9 + 76.8 | 20.5 → 28.0 |
| **r11 AS SHIPPED** | **4 / 3** | **7.19** | **7.19** | **12.90** | **0.43** | **314 / 77** | **155.8 + 150.9** | 11.6 → 15.9 |

Under REAL PLAY at desktop-4×, same instrument, 55.2 s: HEAD **1.0** export/s · r11@8/4 **4.73**/s ·
**r11 shipped 7.21/s**, `evictBy {lru 304, stale 80}`.

**Attribution, three terms, all measured:**
1. **r10's exact-width design is the origin**: 4.46 builds/s against HEAD's 0.40 = **11×**, on an idle
   board, with nothing moving but the camera. That part the builder attributes correctly.
2. **round 11 is the amplifier it says it is not**: the same code at the r10 constants churns 4.43/s;
   *shipped* at `S41_DISP_KEYS 4` / `S41_DISP_PREWARM_KEYS 3` (`js/xlplay.js:1642-1643`, changed BY THIS
   DIFF) it churns **7.19/s — +62 %** — and the extra evictions are all LRU (314 vs 145; stale is
   unchanged at 77). The scan prewarms 3 widths per sheet into a 4-slot cap while the plate spans 16
   integer widths per figure (`:1630`), so the cap thrashes.
3. **round 11 also doubled the cost of each churned build**: at the SAME constants the ink proof runs
   **7.39/s vs r10's 4.46/s** and reads back **0.22 vs 0.12 Mpx/s** — the second full-strip
   `getImageData` is the rim strip (`s41DispLandRim` → `s41DispStrip` → `s41DispProved`, `:2550-2551`).
   Shipped, that is **12.90 ink proofs/s and 0.43 Mpx/s of synchronous read-back — 32× HEAD**.

### THE DESKTOP-4x HISTOGRAM — QUIET MACHINE, INTERLEAVED, s38 AND s41

MACHINE RULE: `chrome.exe` **0 at every one of the 21 launches** (`chromeExeBeforeLaunch` in every
JSON), no other node server listening, throttle check 4.33–4.49×, all runs `valid: true`. **The display
reports 181.82 Hz in Chrome**, so the tool's own verdict line applies a 5.78 ms one-vsync limit and
says FAIL on both trees; the comparison below is therefore made at the **S45 gate of 16.7 ms** and
between the two trees, not against that line. Arms were run strictly alternating NEW/HEAD(/K8).

| cell | arm | our-callback P95 per rep | median | castDraw P95 median | reps over the 16.7 ms gate |
|---|---|---|---|---|---|
| desktop-4x-**s38** (patch inert) | HEAD | 13.0 · 14.7 · 15.7 | **14.7** | 8.5 | 0 of 3 |
| desktop-4x-**s38** | NEW | 14.6 · 15.6 · 18.8 | **15.6** | 9.1 | 1 of 3 |
| desktop-4x-**s41** | HEAD | 12.9 · 13.0 · 14.1 · 14.9 · 15.8 · 16.5 | **14.5** | 8.95 | **0 of 6** |
| desktop-4x-**s41** | **NEW** | 13.7 · 14.5 · 16.4 · **21.7 · 21.7 · 39.9** | **19.05** | **11.95** | **3 of 6** |
| desktop-4x-**s41** | r11 @ KEYS 8/4 | 13.9 · 15.7 · 19.0 | **15.7** | 10.4 | 1 of 3 |

**RULING — the churn is the S45 desktop-4x P95 cost, and it blocks the commit.** The machine's own
floor is the s38 arm, where the two trees differ by **0.9 ms** on byte-identical output; on s41 they
differ by **4.55 ms of callback P95 and 3.0 ms of castDraw P95**, HEAD's whole six-rep spread sits
under NEW's three worst reps, and **halving the churn rate recovers ~74 % of the excess** (19.05 →
15.7 with nothing changed but `S41_DISP_KEYS`/`PREWARM_KEYS`). Every cost term is per-build work that
lands inside a paint: 7.2 builds/s × (40 body kernel cells + full-strip `getImageData` + `toDataURL` +
40 rim kernel cells + a second full-strip `getImageData`). Round 12 must fix it before this commits.
KEYS 8/PREWARM 4 is NOT the fix I am asking for — it costs the memory the halving bought (13.4 → 28.0
MB for two figures) and still churns 11× HEAD; the fix is to stop rebuilding a whole 40-cell record
for every 1-pixel width hop (a width tolerance that does not resample, a per-cell record, or a
re-usable strip).

---

## Per item

| # | item | verdict | one line |
|---|---|---|---|
| 1 | agreement over EVERY body and rim cell, my own reference, live board, 4 controls | **PASS** | 1350+702 cells at max 0 against MY kernel and MY reference; the gate walks 1359+678 at 0/0/0; live 0 of 79 twice; four controls RED; under `?dispstrip=on` the 12 keys stay GREEN, which proves the old gate blind |
| 2 | THE CHURN, attributed; desktop-4x histogram | **FAIL — BLOCKER** | idle builds/s HEAD 0.40 · r10 4.46 · r11@8/4 4.43 · **shipped 7.19**; ink proofs 0.40 / 4.46 / 7.39 / **12.90**; s41 P95 median HEAD 14.5 vs NEW 19.05 on a 0.9 ms s38 floor, K8 15.7 |
| 3 | cell 111, 17 reps, s38 pin, the lights-layer event | **PASS (the builder's s38 claim corrected)** | s41 12/12 keys, ONE distinct triple each over 17 reps, equal to BUILD-LOG-R11; s38 0 px in 16 of 17 reps — rep 7 carries the lights-layer event on 5 **s38** keys (702/699/796/805 px, max 23-32, x1163-1191 y519-558, layerNew blits 91 vs layerHead 167), i.e. on the cast where the patch is inert; pin `3162599807729f39773c3412faac84f4` both trees 17/17; 0 page errors in 68 captures |
| 4 | decode reject: my injection, drain, ratio, TRIES, ink hand-off | **PASS on the recoverable case / MAJOR on the dead case** | 18 rejections, `oneShotQueued 0` at all 13 samples, `building 0`, scratch **0.018 vs 0.017 = 1.06x** (ceiling 1.5x), sheets cached anyway. Ink-less injection: 6 sheets dead at exactly 3 rejections, **no record left, nothing blank cached** — but `building` leaks 6 (finding 2) and the kernel cost goes to 49x |
| 5 | rim: 60 frames, ΔL*, call counts, lavabounce, B0 | **PASS** | my 60-frame walk: same-cell same-width step **3.16 %** flicker-on / **2.67 %** flicker-off vs HEAD 2.63 % / **9.79 %**; per paint sprite draws **15 on both trees**, NEW **6 exact 1:1 / 9 resampling** vs HEAD **0 / 15**, fractional-dest 9 vs 11, total screen draws 1457 vs 1456 — r10's rim MAJOR is closed and the "+9" was a touch-batch artefact; `_qa-lavabounce` s38 **5/0**, s41 **5/0**, `--control=fill` **RED on LB6 only**; B0 holds because every rim cell agrees at 0 |
| 6 | phone-4x, 3 interleaved reps, census, the retreat | **PASS — KEEP the shipped path** | NEW our-P95 **8.5 · 9.1 · 8.0 (median 8.5)** vs HEAD **9.0 · 9.2 · 8.9 (median 9.0)**, vsync P95 11.6 both, castDraw P95 3.9 vs 3.5; the builder's +3 ms does not reproduce; the retreat at `:2658` is not needed and would undo the rim's 1:1 bands on phone |
| 7 | closed laws | **PASS on what I ran; 2 not re-run** | ticks **1 callback/display frame** both casts · blink **5 ok 0 failed** · `_evict-cancel-r10` **GREEN + must-fail caught** · `_probe-s44` **GREEN, 22 checks 0 failed, H purity 24/24** · cache Table D **PASS**, peak 13.402 MB, projection **40.206 ≤ 60**, per-size cyan 1.579 / violet 1.198 MB · budgetstall at 2500 and 250 ms: **0/12** differ both ways · ghostpath s41 **1 raster on all 12 keys, 0 diffs** (4 keys differ in the disp SIGNATURE only) · ghostpath s38 4 keys carry a second raster at **max 1 LSB**, bbox [1000,307]-[1038,345] = r10 finding 12's pre-existing class · **forced throws re-run: 7 trials, paintDepth 0/0/0, the three touch throws 0 px, the two visible-draw throws escape by design (9159 px), 0 page errors**. NOT re-run: touch on/off, warm 12/12 + give-up |
| 8 | gate integrity + tree | **PASS with a citation defect** | both sha256 match; apply on a fresh archive reconstructs all six files exactly and carries the deletion; `patch -R` gives **08b20f4b** and parses; 0 CR bytes in 8 files; all five JS parse. `s44-probe.json` was already modified before this round; one `git checkout` undoes it. **Defect: the docblock at `:2633-2643` cites `proof-r11/histogram-*` for the pad-form numbers, and those JSONs now hold the shipped-form numbers (HEAD 10.3/10.8/8.2, NEW 14.9/10.4/13.7)** |
| 9 | commit list | **BLOCKED by finding 1** | below |
| 10 | phone body vs kernel; transform; disp-off coverage | **doc defect confirmed, raster equal** | at the blit: smoothing true, quality high, transform **[±1,0,0,1]**, canvas sized in DEVICE px (`boardxl.html:397`, identity at `boardxl.js:965`) — the integer rect is device-exact. **Screen-sized-canvas resample vs `__s41DispScratch` = 0 px, max 0** on both ghosts (117x109, 116x120). But `:2641/:2686` does resample on the screen ctx, so `:1550-1552` and `:1553` are false as written. **`__s41DispOff(true)` changes 0 px on the phone → the gate's phone coverage is 0 cells** |
| 11 | KEYS/PREWARM A/B | **measured, see item 2** | the amplifier is round 11's own constant change: +62 % builds, LRU evictions 314 vs 145 |
| 12 | dead-decode path; rim decode retry | **MAJOR** | `building` leaks 1 per dead sheet (6 vs control 0, after quiesce); rim decode has no retry and no ink hand-off (`:2541-2547`) |
| 13 | the unguarded `s41DispLandRim` at `:2356` | **MINOR — cost, not a hazard** | forced twice: caught by the demand catch, **0 px, paintDepth 0/0/0, ctx state unchanged** — but it leaves `building 1` + `oneShotQueued 1` and re-queues a body that had already succeeded |
| 14 | a second kernel hole? | **NO on desktop** | `s41Resample` uses `s41DispDrawCopy` (`:2582`); the blink overlay uses the record or `s41DispScratch` (`:2779-2780`). Asymmetry: the blink overlay has no uncacheable branch, so on the phone body and blink take different paths |

---

## Findings, ranked

1. **BLOCKER — the record population churns, round 11 made it worse, and it is the desktop-4x P95 cost.**
   `js/xlplay.js:1642-1643` (`S41_DISP_KEYS 8 -> 4`, `S41_DISP_PREWARM_KEYS 4 -> 3`) on top of round 10's
   exact-width design (`:1541`, `S41_DISP_BUCKET_RATIO 1`) and round 11's second strip
   (`s41DispLandRim` -> `s41DispStrip` -> `s41DispProved`, `:2548-2551`). Idle board, 1x: **7.19 record
   builds/s, 7.19 PNG exports/s, 12.90 full-strip `getImageData`/s, 0.43 Mpx/s of read-back, 306 kernel
   cells/s** against HEAD's **0.40 / 0.40 / 0.00**; LRU evictions 314 per 55 s against 145 at the r10
   constants. Desktop-4x s41 callback P95 median **19.05 ms vs HEAD 14.5** (s38 floor 0.9 ms; castDraw
   P95 +3.0 ms), **3 of 6 reps over the 16.7 ms gate against 0 of 6 on HEAD**, and the same tree with the
   churn halved lands at 15.7. **Fix: stop rebuilding a 40-cell record (body strip + ink proof + PNG +
   rim strip + second ink proof) for every 1-pixel width hop** — a width tolerance that does not
   resample, per-cell records, or a re-usable strip. Restoring KEYS 8/PREWARM 4 is NOT the fix: it costs
   the memory the halving bought (13.4 -> 28.0 MB for two figures) and still churns 11x HEAD.
2. **MAJOR — `js/xlplay.js:2345-2352`: the dead-decode path leaks one `building` claim per dead sheet,
   for ever.** `s41DispBuildShot` returns `true` at `:2351` without reaching the release at `:2366`, and
   `s41DispDrop` (`:1889-1900`) only releases `d.building` while the record is still on the shot queue —
   which it is not, because the claimer spliced it off at `:2225`/`:2304`. Proved: ink-less injection, 6
   sheets dead, page quiesced (rAF off, 15 s) -> `building` **6 and static**, `decodeDead 6`; clean
   control -> **0**. `s41DispBuilding` is instrument-only in the product, so no pixel moves, but every
   `building === 0` wait in this tree hangs once a sheet dies — including this round's own gate
   (`_probe-dispagree` warm wait), `cache-breakdown` and `_probe-s44` — and that is the exact failure
   shape round 10 raised as MAJOR 2. **Fix: release the claim before `s41DispDrop(rec, d, 'decode')` at
   `:2350`, or make `s41DispDrop` release `d.building` unconditionally.**
3. **MAJOR — `tools/s41/_probe-s44.mjs` H check: the restatement is no longer a must-fail for the defect
   it was written for.** The original bounded builds during the probe from ABOVE
   (`built delta === lazyBuilt`); the monotone form asserts only `oneShotSync delta >= lazyBuilt`. On my
   GREEN run of this very tree the probe reports `builtEver 58 -> 96` — **38 builds** — while
   `lazyBuilt 7` and `oneShotSync delta 12`: the gate passes with **26 unexplained builds**, i.e. it is
   blind to exactly the churn of finding 1. **Fix: keep the monotone form but bound it with the monotone
   counter — assert `builtEver delta === oneShotSync delta` (plus any counted loop builds) instead of
   the net `built`.** (It will go RED on this tree; that is the point.)
4. **MINOR — `js/xlplay.js:2541-2547`: a rejected RIM decode is terminal and silent.**
   `s41DispWantRimDecode` sets `rec.dispRimAsked = true` before asking and never clears it, and the
   rejection handler only sets `dispRimReady = false`; there is no retry and no ink hand-off (the body
   got both in this round). One rejection therefore puts that sheet on `s41DispRimScratch` for the life
   of the page — one kernel resample per sprite per frame, which is the cost MAJOR 3 was about. No raster
   effect (every rim cell agrees at 0). **Fix: give the rim the body's retry, or count it
   (`rimDecodeRejected` exists but nothing gates it).**
5. **MINOR — `js/xlplay.js:1550-1553` and `:1560-1561` state a law the phone path does not obey.**
   "`s41DispKernel` … is the only thing in this subsystem that [resamples]" and "the BLIT never resamples
   the body" are false at `:2641/:2686`, where the uncacheable width resamples on the SCREEN context. The
   raster is identical to the kernel's at the phone's own ratios (0 px, max 0, measured), so this is a
   wording defect — but it is the same comment-vs-code gap that hid round 10's blocker. **Fix: say "one
   resample per blit, on the screen context, at the same integer rect" for the uncacheable branch.**
6. **MINOR — the agreement gate has ZERO coverage on the phone.** `s41DispBlitW` ignores `s41DispOff`
   (`:2021-2024`), so `__s41DispOff(true)` produces a byte-identical phone frame (md5 equal, 0 px) and
   the cached-vs-direct diff is vacuous there. The only thing that holds the phone body is the
   screen-canvas-vs-pad experiment I ran (`primary/phoneprobe11.mjs`). **Fix: add that experiment to
   `_probe-dispagree` as the phone arm.**
7. **MINOR — `js/xlplay.js:2633-2643` cites JSONs that now say something else** (declared by the builder):
   the docblock justifies the phone choice with "P95 16.7 vs HEAD's 11.7 (`proof-r11/histogram-*`)", and
   those files now hold the shipped-form runs. A shipped comment must not point at a moving artifact.
   **Fix: cite `proof-r11/histogram-padform-firstruns.txt` or BUILD-LOG-R11 §4.**
8. **MINOR — `js/xlplay.js:2356`, `s41DispLandRim` inside `s41DispBuildShot` has no `try`.** Forced, the
   throw is caught upstream by the demand catch and the paint recovers completely (0 px, paintDepth
   0/0/0, ctx state intact), but it leaves `building 1` and `oneShotQueued 1` standing and re-queues a
   body whose canvas had already landed (`d.img` set at `:2355`, `exportSprite` unreached). On the DRAIN
   path (`:2306-2313`) the same throw is re-thrown and would skip `ctx.restore()` at `:6446`; I could not
   make the drain win the race. **Fix: wrap it as `s41DispDrainRims` already does (`:2259`).**
9. **MINOR — per-figure-per-size is over Tim's target**, unchanged from the builder's report: cyan
   **1.579 MB**, violet **1.198 MB** against "< 1 MB per figure per size". Under the 60 MB budget
   (projection 40.206). The rim record is why.
10. **MINOR (pre-existing, not this patch) — the ±1 LSB wall-time resample class is still live**, and this
    round it landed on **s38** (ghostpath, 4 of 12 keys over 24 loads, 326-357 px at max 1, bbox
    [1000,307]-[1038,345]) where the patch cannot reach. verify-r9 finding 12 / verify-r10 finding 12 ask
    for a stated `max |Δ| >= 2` floor on every pixel criterion in this project; it is still not written down.
11. **MINOR — the s41 reference still moves on all 12 cell-111 frames and Tim has not ruled** (17 reps,
    one distinct triple per key, confined to the two ghosts). Unchanged from round 10; it is the design.
12. **MINOR — the forced-throw battery does not cover the round-11 sites.** `proof-r11/throw11.mjs` forces
    four sites, all of them round-6 sites; the rim strip, the rim drain and the demanded build are not in
    it. I added the rim-strip trial (`primary/throwrim11.mjs`); the demanded-build and drain sites remain
    unexercised by any committed gate.

---

## Commit list

**No commit this round.** Finding 1 blocks `js/xlplay.js`, and every hunk of the display-cache commit
is part of the churning subsystem, so there is no safe subset of that file to land first.

What CAN land before the fix, because none of it touches `js/xlplay.js` and each is independently
green on my run:

| # | commit | files | state |
|---|---|---|---|
| 1 | boardxl.html — rAF/paint ownership | `boardxl.html` | **already at HEAD 35e7a62a** (byte-equal to the working tree; ticks 1.00 both casts, s38 pin 17/17) |
| 2 | boardxl.js — pellet/shadow hot cache | `js/boardxl.js` | **already at HEAD** (byte-equal; s38 0 px in 16 of 17 reps, the 17th is the lights layer on both trees) |
| 6' | tools — replace the crashing eviction gate | delete `tools/s45/_evict-cancel-test.mjs`, add `tools/s45/_evict-cancel-r10.mjs` | **READY** — GREEN with its must-fail caught. It is the amendment verify-r10 item 8 ordered and it does not depend on the xlplay change |
| 6'' | `tools/s45/cache-breakdown.mjs` — remove the rim wait | 1 hunk | **READY** — Table D PASS on my run, tool completes |
| — | `tools/s41/_probe-s44.mjs` | 3 restatements + 1 new check | **HOLD for finding 3** — GREEN, but the H restatement no longer bounds builds from above |
| — | `tools/s45/_probe-dispagree.mjs` | new file | **HOLD** — it is the gate for commit 3-5 and must land with it (and should gain the phone arm, finding 6) |
| 3+4+5 | xlplay — display cache (agreement law) + eviction clock + resident touch | `js/xlplay.js`, 34 hunks | **BLOCKED — finding 1 (and findings 2, 4, 5, 7, 8 are all inside this file)** |
| — | `optimization/REVISIT-BOUND.md` | untracked, now IN the diff | fine either way; it is a document |

When finding 1 is closed, the commit is the one the builder proposes and verify-r10 ruled — ONE
commit, `S45 perf 3-5/6: xlplay display cache (agreement law), eviction clock, resident touch`, with
the BUILD-LOG-R11 §9 hunk table in the body, `tools/s45/_probe-dispagree.mjs` inside it, and boundary
6 amended to the delete+add above in the same series.

## Evidence and hygiene

`primary/commands.json` — every command, tree, port, hash and verdict.
`primary/frame-census.json` — the 17-rep cell-111 census, the s38 pin and the rep-7 lights event.
`primary/churn-attribution.json` — the four-tree churn table and the histogram table.
Harnesses: every reused one was COPIED into `primary/` and repointed BEFORE it ran — `dispagree11v`
(the committed gate), `kernelall11` (r10's, extended by me for the rim), `boardtarget11v`, `vis11v`,
`ghostpath11v`, `budgetstall11v`, `blink11v`, `cache11v` (from the TRACKED `cache-breakdown.mjs`),
`s4411v` + `run-s4411v` (from the TRACKED `_probe-s44.mjs`, output repointed so the tracked artifact
was NOT written), `histogram11v` / `-head` / `-k8`, `rimstable11v`, `throw11v`, `decodereject11v`.
New instruments, mine: `churn11`, `phoneprobe11`, `decodedead11`, `callcount11`, `throwrim11(b)`.
Trees: HEAD = `%TEMP%/vr11head` (`git archive 35e7a62a`, LF-normalised: xlplay
`18650781923c1e7ad875167239c99625`, boardxl.js and boardxl.html byte-equal to the working tree);
`%TEMP%/vr11k8` = the r11 code at KEYS 8 / PREWARM 4 and `%TEMP%/vr11r10` = the r10 backup, both
junction-based (no game-tree copy anywhere under `primary/`); `%TEMP%/vr11apply` and `%TEMP%/vr11rev`
are the diff trees. **0 files newer than my session start under `js/`, `tools/`, `output/live-s41`,
`output/perf-s45`, `output/blink-s38`, `output/lanterns-s38`, `output/xlplay`,
`optimization/`, `verify-r7`, `verify-r8`, `verify-r9`, `verify-r10` or the game root.**
`js/xlplay.js` still reads `eaabec481f08fa5dd58f853121325ef9`. The play gate was NOT run (not on the
brief), so `output/xlplay/` was never written.
Dev-server hygiene: nothing of mine was listening on 52xx before the run and nothing of anyone else's
was killed; ports 5210-5298, one server (or one HEAD/NEW pair) at a time, gates strictly sequential;
one stray `serve.mjs 5250` of my own was found by command line and killed; after the run **0 listeners
on 52xx** and no node process of mine survives.
Machine: `chrome.exe` **0 at every histogram launch**, Chrome reports the display at **181.82 Hz**
(so the tool's own one-vsync limit is 5.78 ms and every cell reads FAIL on both trees — every timing
comparison here is tree-vs-tree at the 16.7 ms S45 gate, on interleaved runs, with the byte-identical
s38 arm as the machine's floor).

## Next action

Close finding 1: make a width hop stop costing a whole record rebuild (the builder's own residual 4),
then re-measure the idle-board build rate against HEAD's 0.40/s and the desktop-4x s41 P95 against
HEAD's 14.5 ms median. Findings 2 and 3 are one line each and should ride with it; 4-8 are cheap and
all inside files already open.

**Temp trees deleted in the finally, as the brief requires.** `%TEMP%/vr11head`, `vr11k8`, `vr11r10`,
`vr11apply`, `vr11rev` are gone (the junctions were unlinked with `cmd rmdir` FIRST, so nothing under
the game tree was ever reachable by a recursive delete; assets and `output/live-s41` verified intact
afterwards, `js/xlplay.js` still `eaabec48…`). Recreate HEAD with
`git archive 35e7a62a swoobah-man | tar -x -C %TEMP%/<dir>` then strip CRLF from the root `*.js`,
`*.html`, `*.mjs` (that is what makes `js/xlplay.js` read `18650781923c1e7ad875167239c99625`);
recreate the KEYS-8 and r10 trees by copying `js/` + `boardxl.html` + `serve.mjs` and junctioning
`assets`, `characterpacman`, `output`, `input`.
