# BUILD BRIEF - ROUND 15, S45 perf patch (xlplay display cache / eviction clock / resident touch)
Authored by the round-15 verifier (owner of the pass line), 2026-09-19. Tenth attempt at this class. HEAD 7cef96ee. Product
js/xlplay.js = ROUND 14, md5 e912df5f69dd40dd612004bec6798c90; round 13 at optimization/_xlplay-r13-backup.js (a3ede3a5...).
Verdicts of record: round14/verify/VERDICT.txt (FAIL, 2 blockers + 3 majors), round14/verify/second-opinion/VERDICT-fable.txt
(FAIL), round14/BUILD-LOG-R14.txt (the builder's own BLOCKED). Shape: round14/BRIEF-R14.md. Default verdict FAIL; no builder
number is ever an input to a verdict.

## 1 - WHY ROUND 14 FAILED (five lines, numbers)
1. The instrument cannot resolve its own null: 16 pooled true-zero A/A pairs give D sd 2.58 ms, the +0.50 ms line is 0.19 sd, and a 6-pair median carries se
   1.32 ms = 2.6x the line it has to read.
2. So the A/A control went RED both times (verifier 1 of 8 pairs accepted; builder 6 of 8, accepted D spanning -4.3..+3.5 on a true zero) and the main run
   accepted 1 pair of 8 = RED as UNPROVEN.
3. Item 3 was scored against a stale absolute: off-screen draws/paint <= 6.19 while HEAD measured HERE reads 24.03/31.40/31.76 (last-10-s 29.64/33.93/34.00) -
   the ceiling is RED on HEAD by about 5x.
4. Both item-4 must-fails are void: the r13-backup arm read failedFills 0 / 1.5 ms GREEN because window.__failFill exists only in the r14 product
   (js/xlplay.js:2826), and the r14 arm ran ONE slice of 0.0 ms.
5. Nothing bounded the term the round created: 525.3 / 523.3 / 536.9 off-PAINT off-screen drawImage per second on r14 desktop-4x-s41 against exactly 0.00 on
   HEAD, invisible by construction to a castDraw-only ruler.

## 2 - MEASUREMENT CRITERION v2 (two layers, both required)
INTERLEAVING LAW, both layers: HEAD and r15 are measured in the SAME session, alternating arms, from ONE harness file whose tree is
selected only by VGAME, with md5(served /js/xlplay.js) fetched over HTTP and asserted per launch (head 18650781..., r15 = the new
product md5), and chrome.exe count + in-page probed Hz recorded per launch. A launch that cannot assert its md5 is not a measurement.

### LAYER A - COUNT-BASED, no frame timing; THIS LAYER DECIDES THE ROUND
>= 5 interleaved pairs, desktop-4x-s41 and phone-4x-s41, 50 s idle each, round14/churn14.mjs repointed as round15/churn15.mjs.
Per pair delta = r15 minus HEAD on the same counter in the same pair.
A1 OFF-PAINT off-screen resamples, steady state = HEAD parity. HEAD is exactly 0.00/s; r14 pays ~530/s. GREEN = last-10-s off-paint off-screen drawImage/s ==
   0 on r15. A warm-up allowance is permitted in the FIRST 10 s only, and only as a number the builder DERIVES from the prewarm/slice design (cells to prewarm
   x sheets / warm-up s) BEFORE measuring. RED if last-10-s > 0, if the last-10-s rate is not below the first-10-s rate (a rate that never decays is eviction
   thrash, not prewarm), or if the derivation is missing.
A2 directCells per paint, last 10 s, desktop-4x-s41. HEAD has NO directCells counter (churn reports null), so the line is relative to the MECHANISM: run the
   prewarm-off arm in the same session and set the line at <= 10% of what that arm produces (r14 control 1.67 verifier / 1.50 builder -> line 0.167 / 0.150;
   r14's 0.12 would pass). RED if r15 exceeds 10% of its own prewarm-off control, or if that control was not run in the same session as the measurement.
A3 IN-PAINT off-screen drawImage per paint, last 10 s - RELATIVE, no absolute (6.19 was RED on HEAD). GREEN = median(delta) <= 0 over the >= 5 pairs AND no
   single delta above half the HEAD arm's own within-session spread (r14: HEAD 29.64..34.00 -> 2.18). RED otherwise.
A4 Cache Table D PASS, six-figure projection <= 60 MB (r13 read 38 MB). RED on any non-PASS.
A5 PNG exports: steady-state toDataURL/s == 0 desktop AND phone (HEAD here 0.439/s). RED if > 0.
A6 Synchronous read-back <= 0.05 Mpx/s in-paint and off-paint (r14 read 0.0000). RED if above.
CONTROLS. Every one is injected from the HARNESS via page.evaluateOnNewDocument, never from a product flag or hook, and each must
be shown FIRING on the shipped harness AND on the HEAD tree - a control that exists only in the r15 product is VOID (blocker 2).
cA1 wrap drawImage, add K extra off-screen draws outside rAF -> A1 and A3 rise by exactly K on both trees. cA2 counter-liveness:
force K kernel-direct cells from the wrap -> directCells reads K on both trees; the prewarm-off arm stays the MECHANISM control,
labelled r15-only, and is never A2's sole proof. cA4 harness forces extra display widths -> projection > 60 MB, RED both trees.
cA5 wrap toDataURL once per paint -> A5 RED both trees. cA6 wrap getImageData 100x100 per paint -> A6 RED both trees. A control
that does not fire on HEAD makes its clause NOT MEASURED, which is RED, never a pass.

### LAYER B - TIMING, CONDITIONAL; a gross-regression guard only, a WIN may never be claimed from it
B0 NOISE CALIBRATION FIRST, before any r15 timing number exists: N >= 8 true-zero A/A pairs, HEAD served in BOTH arms, ONE harness file, seed 20260910, 4x
   throttle, strictly interleaved, chrome.exe + probed Hz per launch, a pair rejected whenever its four launches do not report the same rounded Hz. ONE
   DISPLAY IS ASSERTED, not assumed: the OS must report exactly one active adapter (Parsec Virtual Display Adapter disconnected) and the probed Hz must be
   identical across every launch. Report sd(D). The |N| <= 1.0 ms null filter and old clause (d) are DELETED - filtering on the s38 null filters on a
   near-independent draw and does not shrink the spread of D; under it six accepted pairs still spanned -4.3..+3.5 on a true zero.
B1 THE LINE is set AFTER B0 at L = 3 x sd(D); the pair count n is the smallest ODD n with se(median) = 1.253 x sd / sqrt(n) <= L/3, floor n >= 9. Median = the
   middle element of an odd n, and for any even n the LOWER middle (r14 took the upper median, which made its clause (b) fail by construction).
B2 GREEN = median(D_k) <= L over n accepted pairs, D_k = P95(castDrawPerVsyncMs, s41, r15) minus the same on HEAD. RED if median(D_k) > L, if fewer than n
   pairs are accepted after 1.5n launched, or if any counted launch is INVALID by the harness's own rules (throttle ratio >= 2.5, 0 page errors, 0 dropped
   samples, 0 unattributed gaps > 250 ms). Pairs are rejected ONLY for those validity rules and for the Hz mismatch - nothing else.
B3 BUDGET AND ESCAPE: if B0 measures sd(D) > 3.0 ms (L > 9 ms, over half a 16.7 ms frame), or n pairs x 4 launches at the measured launch duration exceeds 30
   MINUTES of wall time, the timing layer is declared NOT MEASURABLE ON THIS BOX - written in the log as a property of the box, with the numbers - and is then
   neither run nor counted either way.
B4 COMMIT CONDITION: layer A green is necessary always. If layer B ran, commit needs layer A green + B2 green; if layer B is NOT MEASURABLE, commit needs
   layer A green + ONE absolute run with P95 <= 16.7 ms taken with Parsec off, chrome.exe == 0 at launch and exactly one active display. Without it the COMMIT
   stays blocked though the build round can still pass on layer A. NOT DEMONSTRATED is never a pass, and no verifier retires the absolute.

## 3 - BUILD ITEMS (numbering continues BRIEF-R14 section 2; items 5 and 6a-6d stay closed, do not re-litigate)
(3a) RIM PREWARM - js/xlplay.js:2556 and :3169 call s41DispPrewarmReady(rec, d, 1) under `if (d.rim)`, and d.rim is null at build time, so rim cells are never
     prewarmed and the rim keeps the kernel-direct path. Prewarm the rim off-paint too, or prove in the log that the rim path never goes kernel-direct. GATE:
     A2 + A3 reported decomposed body vs rim. CONTROL: cA2 restricted to rim cells, firing on both trees.
(3b) THE NUMBER 24 - js/xlplay.js:2946 S41_DISP_READY_PREWARM_FRAMES = 24, used at :2956 as min(rec.frames, 24), has no derivation and section 6 forbids
     undeclared numbers. Derive it from rec.frames and the slice budget, or delete it and prewarm what the record holds. Reconcile the retained round-13
     comment at :3158 "MEASURED AND NOT KEPT" with the r14 call sitting under it: comment and code contradict each other and the log must say which is wrong.
     GATE: A1's warm-up allowance derives from this number. CONTROL: the prewarm-off arm, labelled r15-only.
(4b) DELETE THE DEV HOOK - js/xlplay.js:2826 `if (!prove && root.__failFill) {...}` is test scaffolding shipped in product code and it is exactly why both
     slice must-fails are void. Remove it and inject the failing fill from the harness: wrap P.draw / the fill entry through evaluateOnNewDocument so the same
     injection applies to ANY tree, and release held idle callbacks on a timer so the guarded loop is entered many times with a full queue. GATE:
     fillSliceMsMax <= 2 x S41_DISP_FILL_SLICE_MS at 4x over >= 20 slices. CONTROL: the identical harness injection on
     optimization/_xlplay-r13-backup.js must reproduce >= 20 ms; a GREEN backup arm means the injection did not fire, which is NOT
     MEASURED, not GREEN.
(7)  PHONE s41 RIM OVERRIDE - js/xlplay.js:3278 `rimCell = null; rimOne = true;` runs unconditionally after the branch chain and overrides the uncacheable
     (phone) branch at :3262 (rimCell = rec.cell, rimOne = false), so phone s41 rims go oneToOne with a source-size rim and display-px band offsets. WHICH
     ROUND: NOT 14 - the line is ABSENT from HEAD (git show HEAD:./js/xlplay.js) and from _xlplay-r10-backup.js and PRESENT at _xlplay-r11-backup.js:2672,
     -r12:2976, -r13:3240, so it entered in ROUND 11; s38 cannot see it and the pin is no defence. Fix it or prove it with pixels. GATE: agreement rim arm on
     the PHONE cast, 0 cells >= 2 LSB. CONTROL: nomask, RED on >= 1 key AND > 0 cells.
(8)  BOUND THE OFF-PAINT TERM - the ~530/s are r15's display-cache resamples moved out of the paint: prewarm ready-mask cells (:2556/:3169) and slice fills,
     where HEAD pays 0.00/s in steady state because its s41 resamples run once per sheet inside s41Resample's decode().then. Name them and count them in the
     log. GATE: A1. CONTROL: cA1.
(9)  PLAY-GATE 1a FLAKE - on r14 `node _qa-xl-play.mjs --core` gave 53/54, 54/54, 54/54; the failure was 1a at contrast 1.95:1, coverage 85.9% of a 568 px
     footprint, 48.5 from the declared colour, while HEAD was GREEN 3 of 3 (2.90:1, 2.45:1). REPRODUCE AND EXPLAIN BEFORE TOUCHING ANY CODE: >= 5 core runs
     per tree, every contrast and coverage number quoted; first hypothesis is that the paint lands while record cells are still filling off-paint, so the
     sample comes through the kernel-direct fallback. DO NOT widen the 1a threshold to make it green - that is a pass-line move.
(10) CONTROL SWEEP RUNNABILITY - the sweep re-spawns per control at _qa-xl-play.mjs:3468 and blows the 600 s cap (r14 aborted after control 16). VERIFIED
     PRESENT: `node _qa-xl-play.mjs --control=<id>` is a single invocation (_qa-xl-play.mjs:4, ARGS/CONTROL :59-60, ids in CONTROLS :71, unknown id throws
     :786). Drive it control by control, each under 600 s, quoting every RED line; a control not run is reported NOT-RUN, never GREEN.

## 4 - PASS LINE
By reference, verbatim, no restatement drift: verify-r12/VERDICT.md ITEM 2, numbered lines 1-5 and the one-line ruling - read-back
<= 0.05 Mpx/s; PNG exports/s <= HEAD; ink proofs/s <= builds/s; in-paint kernel cells PER PAINT <= HEAD (never per second, r13
Ruling B). Round 15 = those four r12 successor criteria + section 2 LAYER A + section 2 LAYER B with its B3/B4 escape. RETIRED,
may not return: "idle builds/s <= 1.0" (verify-r12/VERDICT.md ITEM 2 heading, file line 58); the +0.50 ms differential line, the
|N_k| <= 1.0 ms null filter and clause (d) of BRIEF-R14 section 1; the "off-screen drawImage/paint <= 6.19" ceiling and the
invented "directCells/paint <= 0.05" absolute of BRIEF-R14 item 3; the upper-median definition. The <= 16.7 ms ABSOLUTE is NOT
retired - it is deferred into B4 as a commit condition, and only Tim may retire it.

## 5 - INVARIANTS (a breach is a BLOCKER whatever the counters say)
As BRIEF-R14 section 4, unchanged and by reference: s38 pin 3162599807729f39773c3412faac84f4, cell 111, 10/10 reps on BOTH trees,
0 differing px on all 12 keys; s41 delta = the SAME 12 ghost-only frames as the r10-r14 canon; agreement gate GREEN body + rim,
both casts, all 5 controls RED; PNG exports 0; read-back <= 0.05 Mpx/s; the edit allow-list (js/xlplay.js,
tools/s41/_probe-s44.mjs, tools/s45/_probe-dispagree.mjs, _qa-xl-play.mjs, optimization/REVISIT-BOUND.md, NEW files under
output/perf-s45-20260913/round15/); no tracked gate output committed. Items 5 (purity floor) and 6c were NOT re-run in round 14 and
are UNVERIFIED - re-run both on the r15 tree. PLUS: BEFORE THE FIRST EDIT copy the round-14 product to
optimization/_xlplay-r14-backup.js beside the r13 backup and print BOTH md5s; the source must read e912df5f69dd40dd612004bec6798c90
(NB r10-r12 backups sit under output/perf-s45-20260913/optimization/ while r13 sits at optimization/ - use r13's folder, say so).
PLUS: NO NEW DEV HOOKS IN PRODUCT CODE - the one that exists (js/xlplay.js:2826 __failFill) is deleted by item 4b, every injection
comes from the harness, and a grep of the task diff's added lines for window./root. assignments that exist only for a gate must
return nothing.

## 6 - NOTE TO THE BUILDER
This is the TENTH attempt at this class and four of the nine died on measurement, not on code. The builder is codotty on
gpt-5.6-sol(high) per ~/.claude/agents/AGENTS.md section 1; there is NO substitution - any quota / 429 / unavailable error means
STOP and report INCOMPLETE, and an incomplete run is never a PASS. Label EVERY number by the LAYER it measures (LAYER A count /
LAYER B timing; per vsync, per paint, per second, per callback) and by tree and cell; an unlabelled number is treated as absent.
Self-report every item GREEN / RED / NOT-RUN - never "GREEN except", never a control assumed - with the chrome.exe count and the
probed Hz of that run beside it, and quote the RED output of every control that fired, saying plainly when one did not: a green
gate with no proven must-fail is worth nothing here. The builder never moves the pass line, never re-scopes a counter a ceiling is
compared against, never re-baselines a pin and never widens a play-gate threshold. If a criterion looks wrong, say so in the build
log with numbers and leave it standing - the verifier rules on it next round.
