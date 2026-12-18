# BUILD BRIEF - ROUND 16, S45 perf patch (xlplay display cache: late-cell path, shipped-config gates)
Authored by the round-15 primary verifier, 2026-09-21, under Tim's ruling of the same date. Eleventh attempt at this class. Default verdict FAIL; no
builder number is ever an input to a verdict.
## 0 - WHAT ROUND 16 IS AND IS NOT
Round 16 is NOT a new optimisation round: on every count I could take, round 15 is at or below HEAD (off-paint 0.00/s vs 512.8/s, exports 0 vs 1.10/s,
read-back 0 vs 0.0033 Mpx/s, projection 59.2 vs 63.45 MB, late path 0 LSB on 45 cells). It is a round about the three things that make those numbers
uncertifiable, and both round-15 verifiers were right about different ones. Fable is right that the ~530/s off-paint term of round 14 was MOVED, not
removed: s41DispLateCell (js/xlplay.js:2311) is called from inside the blit (:3335, :3394, :3512), runs a kernel drawImage on a miss and then prefetches
S41_DISP_FILL_LOOKAHEAD = 5 (:2993) more cells in the same paint (:2340) - so A1 reads 0 while A3 catches it. I am right that on THIS box the A3 counter
cannot separate r15 from HEAD (HEAD within-session spread 1.0266; A/A true zero |D| 0.6707 against a 0.5133-0.7219 line) and that the A4 60 MB ceiling
reads 63.45 MB on HEAD in 8 of 8 launches. A3 and A4 AS WRITTEN are therefore not usable gates, and the fix is not more pairs but a HEAD-INDEPENDENT
count on the SHIPPED config. Round 16 = replace A3/A4, delete the product harness flag, make the S44 gate reachable, put the slice budget back, derive
or delete six constants, restore one tool selector, rule six play controls in or out of scope. Nothing here widens a pass line.
## 1 - TREE AND HASHES
HEAD 7cef96ee9d52f95d53f8db6c3fd45b1403855cd4; the HEAD product is taken ONLY as a LF git archive of HEAD (git -c core.autocrlf=false -c core.eol=lf
archive HEAD) into a temp tree removed by a trap, LF product md5 18650781923c1e7ad875167239c99625. Pre-edit product js/xlplay.js = ROUND 15, md5
67e2188306631348285d85cb8438b60b, asserted by me 2026-09-21. Backups of record: optimization/_xlplay-r14-backup.js e912df5f69dd40dd612004bec6798c90,
optimization/_xlplay-r13-backup.js a3ede3a5d6ca78d48c2cb6d6d68e81be. BEFORE THE FIRST EDIT copy the round-15 product to
optimization/_xlplay-r15-backup.js beside them and print both md5s; the source must read 67e21883. Verdicts of record: round15/verify/VERDICT.txt (FAIL,
3 blockers / 5 majors / 3 minors), round15/verify/second-opinion/VERDICT-fable.txt (FAIL), round15/BUILD-LOG-R15.txt (BLOCKED/INCOMPLETE, its own). Edit
allow-list unchanged: js/xlplay.js, tools/s41/_probe-s44.mjs, tools/s45/_probe-dispagree.mjs, _qa-xl-play.mjs, optimization/REVISIT-BOUND.md, NEW files
under output/perf-s45-20260913/round16/.
## 2 - MEASUREMENT CRITERION v3
INTERLEAVING LAW wherever a HEAD arm is still used (A1, A2, A4, A5, A6): HEAD and r16 in the SAME session, alternating arms, ONE harness file whose tree
is selected only by VGAME, md5 of the served /js/xlplay.js fetched over HTTP and asserted per launch, chrome.exe count and in-page probed Hz recorded
per launch. A launch that cannot assert its md5 is not a measurement. INVALID, everywhere, means NOT MEASURED (control did not fire, md5 unasserted,
page errors > 0, dropped samples, unattributed gap > 250 ms); INVALID is never a pass and never a fail of the code - it is a missing verification and it
blocks the round exactly as RED does.
### LAYER A - COUNT-BASED, no frame timing; THIS LAYER DECIDES THE ROUND
Every LAYER A run is on the SHIPPED config: S41_DISP_RECORDS_MAX = 2 (js/xlplay.js:1789), per-sheet key cap 1 (S41_DISP_KEYS via :1791). No product flag
may alter it (section 3 item 2).
A1 OFF-PAINT off-screen resamples, steady state. >= 5 interleaved pairs desktop-4x-s41 and >= 3 phone-4x-s41, 50 s idle arms. GREEN = last-10-s
   off-paint off-screen drawImage/s == 0 on r16 AND last-10 below first-10 in every arm. The decay may NOT come from a paint-ordinal stop (item 6): it
   must follow from the retained set for the resident width set being COMPLETE, so each arm reports the paint ordinal and wall time of its last
   off-paint draw plus the census state that closed it. RED if last-10 > 0, if the rate does not decay, or if the closure is a counter shaped like the
   measurement window. CONTROL cA1, both trees: K extra off-screen draws outside rAF raise A1 by exactly K x paints/s.
A2 directCells per paint, last 10 s, desktop and phone, DECOMPOSED body vs rim; relative to the MECHANISM: the no-cache comparator arm in the SAME
   session, line <= 10 % of that arm. Its control must increment the PRODUCT counters s41DispDirectCells / s41DispDirectRimCells (:3004-3005), not
   harness counters - round 15 cA2 incremented V.hDirect only (round15/verify/primary/churn15.mjs:100-101) and was VOID. The comparator must be labelled
   for what it is (cap 0 at :2684, s41DispLateCell then returns null = no cache at all) and the comment at :2682-2684 must say so or be made true. RED
   if the line is exceeded, if the comparator was not run in the same session, or if the control cannot fire on the measured counter.
A3 REPLACES the r15 A3 ENTIRELY. LATE-CELL KERNEL DRAWS PER PAINT - ABSOLUTE, HEAD-INDEPENDENT, SHIPPED CONFIG. Harness-instrumented only
   (evaluateOnNewDocument), two counters: (i) kernel/scratch drawImage executed INSIDE a paint on behalf of s41DispLateCell (:2311, fill at :2331); (ii)
   lookahead prefetch draws (:2340). Window: last 10 s of a 50 s idle arm, after warm-up. TARGET 0 for both, per paint and per second, in >= 5 desktop
   and >= 3 phone arms. No HEAD pair sets this line; HEAD IS RUN ANYWAY once per session and the same counters must read exactly 0 - not null, not
   undefined - which proves the instrument is attached and the path absent rather than uninstrumented. CONTROL, mandatory, r16 only (the one documented
   exception to both-trees firing): inject ONE forced miss from the harness, denying or evicting a resident late cell before a paint -> (i) >= 1 and,
   while any prefetch survives, (ii) >= 1 in that paint. A control that does not fire makes the clause INVALID. RED if either counter is > 0 in the
   window, or if the forced-miss control did not fire.
A4 CACHE CEILING - TIM RE-RULED 2026-09-21 (supersedes the demotion below): TWO absolute lines by viewport, plus a HEAD-relative
   floor on desktop. DESKTOP-4x: GREEN = r16 projection <= 100 MB AND <= HEAD projection from the same session (HEAD measured FIRST, interleaved,
   no slack; HEAD read 63.45 MB 8/8 here, so "not worse than HEAD" is the binding line, 100 MB the ceiling). PHONE-4x: the 60 MB absolute STANDS
   unchanged (mobile canvas memory has an undocumented hard cap, iOS strictest; above it the browser silently drops bitmaps or reloads the tab),
   until a measurement on a real phone says otherwise. Reason for the split: desktop GPU memory does not care about 60 vs 100 MB, a larger
   cache makes the eviction clock intervene less (fewer re-draws), and it makes "no fill work inside the paint" (new A3) MORE important, not less.
   Table D PASS is required on both viewports and must be produced on the SHIPPED caps (item 2), never on a harness-populated cache. RED on any
   non-PASS, on a projection above its viewport line, on desktop above HEAD, or on a Table D taken outside the shipped config. CONTROL cA4, both
   trees and both viewports: harness forces extra widths -> projection above the live line. (Original round-16 text, kept for the record: if HEAD
   > 60 MB the clause was to be RELATIVE only and the 60 MB absolute demoted to a design target for Tim to re-rule. He re-ruled as above.)
A5 PNG exports: steady-state toDataURL/s == 0 desktop AND phone; HEAD here reads 1.0964-1.0986/s. RED if > 0. CONTROL cA5, both trees: wrap toDataURL
   once per paint.
A6 Synchronous read-back <= 0.05 Mpx/s in-paint and off-paint, desktop AND phone. RED if above. CONTROL cA6, both trees: wrap getImageData 100x100 per
   paint.
CONTROLS LAW: every control is injected from the HARNESS, never from a product flag or hook, and every one except the
A3 forced miss must be shown FIRING ON BOTH TREES; the A3 HEAD leg is the zero-reading assertion above.
### LAYER B - TIMING, CONDITIONAL
UNCHANGED, verbatim by reference: round15/BRIEF-R15.md:48-64 - B0 (noise calibration first, N >= 8 true-zero A/A pairs, Parsec disconnected, exactly one
active adapter, chrome.exe 0, identical probed Hz per pair), B1 (L = 3 x sd(D), smallest odd n, lower middle), B2, B3 (the NOT MEASURABLE ON THIS BOX
escape), B4 (commit condition and the <= 16.7 ms absolute, which only Tim may retire). Not a word of it moves this round. B0 needs a quiet box and Tim
gives that moment later; until then LAYER B is neither run nor counted either way and, per B4, the COMMIT stays blocked whatever LAYER A does.
## 3 - BUILD ITEMS, PRIORITY ORDER (each carries its own must-fail)
1. LATE-CELL DESIGN RULING - first, the rest follows. RULING: the path MAY exist, but only as a READ path inside the paint. A hit on an already-resident
   ImageBitmap is a blit and is legal. A MISS inside the paint may not run the kernel and may not prefetch: the paint falls back to the existing
   direct/scratch draw already counted by A2 (the HEAD behaviour class), and FILLING the late pool is queued to the off-paint slice path where A1 bounds
   it. WHY: the patch exists to take fill work out of the paint; a kernel drawImage plus five prefetch draws per miss (:2331, :2340) IS fill work in the
   paint, so the round-14 term was relocated, not paid; a cache whose writes happen in the paint cannot be bounded by any off-paint counter; a
   falling-back miss keeps the worst case EQUAL to HEAD instead of worse; and it makes the A3 target of 0 honest instead of a timer. Misses after
   warm-up are served from a resident late cell OR from the 2-record / direct path - never by filling in-paint. FILES js/xlplay.js:2311-2358, call sites
   :3335, :3394, :3512. MUST-FAIL: the A3 forced-miss control drives the in-paint late-kernel counter to >= 1 while the shipped build reads 0.
2. DELETE THE PRODUCT HARNESS FLAG. :7472 sets s41DispHarnessWarm = true; :1790 declares it, :1791 raises the cap to S41_DISP_PREWARM_KEYS = 3 (:1797),
   :2652 and :2692 bypass S41_DISP_RECORDS_MAX = 2. Delete the flag and every branch on it. Agreement (12 keys, all-cells, nomask), Table D, prewarm and
   S44 all run on the SHIPPED config; whatever a harness needs (extra widths, forced warm, forced miss) comes from evaluateOnNewDocument. MUST-FAIL: a
   grep of the added diff lines for any product-side assignment that exists only for a gate returns nothing, AND the agreement run reports <= 2 cached
   records (round 15 walked 120 records over 40 sheets = 60x the shipped maximum); an agreement run still walking > 2 records is INVALID, not GREEN.
3. GATE THE PATH THAT SHIPS. The agreement probe has zero references to the late pool, so the all-cells law cannot see the path that served 17021 blits
   in 45 s. Add a late-cell arm comparing every resident late bitmap against s41DispScratch 1:1, all cells, both casts; my out-of-band probe
   (round15/verify/primary/latefid.mjs, 45 cells, 0 LSB) is evidence, not a gate. The same arm settles the phone rim: force a cacheable phone width, or
   state that the phone rim is uncacheable by construction and gate the 1:1 property of :3373-3382 (round 15 offered 2 body cells with 0 records
   retained, which exercises no cached rim). MUST-FAIL: nomask RED on the late arm and on the phone cast, >= 1 key and > 0 cells differing.
4. S44 PURITY GATE - MAKE IT REACHABLE; an unreachable purity gate is a blocker on its own. tools/s41/_probe-s44.mjs:52 waits on building === 0 and
   queued === 0 after killing rAF (:50) and calling __s41DispWarm() (:51); it timed out at 120 s three times independently. ISOLATE, do not guess: log
   building, queued, latePending and fillQueued every 250 ms inside that wait and NAME the counter that never returns to 0 and the mechanism holding it.
   First hypothesis to test: s41DispBuilding is incremented at :2693 for records whose decrements (:3254, :3266, :3272) sit behind the round-15 early
   returns (:2652 RECORDS_MAX, :2657 and :2684 warm+cap, :3098 slice cancel) while the paint-ordinal clock cannot advance with rAF dead. With item 2
   done the probe drives warm from the harness. DO NOT RAISE THE TIMEOUT. MUST-FAIL: the lsb2 control RED on the same run.
5. SLICE BUDGET BACK. :2990 S41_DISP_FILL_SLICE_MS = 12 moved the 4b gate line from 4 ms to 24 ms through the divisor of the ceiling itself. Put it back
   to 2 (line 4 ms) or write the DERIVATION in the code comment with the measurement that produced it; measured maxima 3.2-4.1 ms are GREEN at 24 ms and
   RED at 4 ms. :2992 S41_DISP_FILL_TIMEOUT_MS = 1 makes requestIdleCallback fire every frame, so the slice is no longer idle work: derive it or restore
   40. The 4b line may not move without a derivation. MUST-FAIL: the identical harness injection on optimization/_xlplay-r13-backup.js reproduces >= 20
   ms; a GREEN backup arm is INVALID, not GREEN.
6. CONSTANTS: DERIVE OR DELETE. Each is RED if justified by the gate window instead of the design or a quoted measurement. :1817 S41_DISP_WARM_PAINTS =
   20 * S41_DISP_NOMINAL_HZ - its own comment (:1814-1816) cites the last-ten-second A1 window; at 92.6-100.4 paints/s it closes at 12-13 s and switches
   the subsystem off (no record created, none evicted, no prewarm, fill queue cancelled), so on any box under ~24 paints/s A1 goes RED with no code
   change; express the bound as warm-until-the-retained-set-is-complete. :2275 S41_DISP_LATE_BYTES_MAX = 19.5 MB (60/3 minus records is not a
   derivation). :2991 S41_DISP_FILL_PER_SLICE = 12. :2993 S41_DISP_FILL_LOOKAHEAD = 5, deleted outright by item 1 unless prefetch moves off-paint. :1797
   S41_DISP_PREWARM_KEYS = 3, harness-only after item 2: delete or label. Also delete or label the dead board scan - the only s41DispScanWanted = true
   assignment is gone, :7194 and :7473 are all that remain, while the census still advertises prewarmKeys at :1904 and :2719 / :2751 still describe a
   neighbourhood nothing queues. MUST-FAIL: the A1 decay survives a harness that halves the paint rate.
7. RESTORE THE TOOL SELECTOR. tools/s45/_probe-dispagree.mjs:116 resolves GAME from its own module directory only; the process.env.VGAME selector was
   removed and survives at round15/build/probe-dispagree-r15.mjs:116, so the tool of record cannot be pointed at HEAD. Restore it. MUST-FAIL: with VGAME
   pointed at the HEAD archive the run log reports the HEAD md5; an unchanged md5 means the selector is still dead.
8. THE SIX LOST PLAY CONTROLS (norelight, doubleeat, grabonpass, searchseal, camowarden, tintfake). RULING: scope is decided by measurement, not memory.
   Run each ONCE on the LF HEAD tree, one process per control, ~31 s each. Any control that fails on HEAD the same way (30 s readiness timeout, 0 of 54
   assertions) is PRE-EXISTING and OUT OF SCOPE for S45 - record it in optimization/REVISIT-BOUND.md with its HEAD evidence; four of the six are already
   recorded failing at round14/build/qa-xl-play-full.log lines 105, 106, 1013, 1016, and camowarden / tintfake have no round-14 line only because that
   sweep aborted at control 16. Any control that PASSES on HEAD and fails on r16 is an S45 REGRESSION, in scope, BLOCKER. In scope either way: the
   readiness wait must name WHICH condition failed instead of throwing a bare TimeoutError. MUST-FAIL: a deliberately broken readiness condition names
   itself.
## 4 - OUT OF SCOPE AND CLOSED (do not re-litigate, do not regress)
CLOSED AND MUST STAY CLOSED - a breach is a BLOCKER whatever the counters say: the round-11 phone rim override is GONE (js/xlplay.js:3369-3397, every
branch sets its own metadata; I read it statement by statement); __failFill and __failedFills have 0 hits in the product; the late bitmap path is
pixel-exact, 0 LSB on my 45-cell sample; item 2 phone parity; 6a nomask; 6d Hz-relative rafPlay; PNG exports 0; synchronous read-back 0; the s38 pin
3162599807729f39773c3412faac84f4, 12 keys, 0 differing px. RETIRED, may not return: idle builds/s <= 1.0; the +0.50 ms differential line, the |N| <= 1.0
ms null filter and clause (d) of BRIEF-R14; off-screen drawImage/paint <= 6.19; directCells/paint <= 0.05; the upper-median definition; and now the r15
A3 per-paint HEAD-delta form plus the bare 60 MB absolute, demoted by A4 and restorable only by Tim. The <= 16.7 ms absolute is NOT retired - it is the
B4 commit condition. Out of scope for S45: any play control proven pre-existing on HEAD under item 8; and the play-gate 1a threshold, which is
phase-sensitive on HEAD too (HEAD failed 1 of 5) and may NOT be widened.
## 5 - VERIFIER INSTRUCTIONS
Own copies of every harness, run only from verify/primary with your own output directory; print the md5 of each copy and say whether it is
byte-identical to the builder copy. Assert md5 of the served /js/xlplay.js over HTTP at EVERY launch, both trees; every row carries treeMd5, the
chrome.exe count before launch, the in-page probed Hz and the OS display adapter inventory. HEAD only ever from the LF git archive, temp tree removed by
a trap. Three-hour box, hard: when it is spent, stop and list what is NOT REACHED. NOT REACHED is a missing verification - never a pass, never a fail of
the code - and it blocks. Never accept a builder number as an input to a verdict: reproduce it or mark it NOT REACHED. Fire the A3 forced-miss control
before trusting a single A3 zero, and take the HEAD zero-reading assertion before trusting that the path is absent rather than the instrument detached.
Default to FAIL on uncertainty. Rule 2: quota, 429 or unavailable means STOP and report INCOMPLETE - never a substitute model, never a re-dispatch.
## 6 - HYGIENE LAWS
One server pair at a time, strict-port, closed in a finally. Never kill a node PID by name or port: read its command line back first and kill only PIDs
pointing at this folder - the pre-existing serve.mjs on 5332 is not ours. No gate output into tracked files: round 15 left
output/xlplay/XLPLAY-hunter-walking.png, -hunter-walking-board.png, -rope-live.png and -three-circles.png modified in the working tree, so point the
gate output at the round folder or restore those four paths before any commit. Nothing committed, nothing checked out, no re-baselined pin, no widened
threshold, no moved pass line. Label EVERY number by layer (count or timing), tree, cast and unit (per vsync, per paint, per second, per callback); an
unlabelled number is treated as absent. Self-report every item GREEN / RED / INVALID / NOT-RUN with the chrome.exe count and probed Hz beside it, and
quote the RED output of every control that fired, saying plainly when one did not. If a criterion looks wrong, say so with numbers in the build log and
leave it standing - the verifier rules on it next round.
