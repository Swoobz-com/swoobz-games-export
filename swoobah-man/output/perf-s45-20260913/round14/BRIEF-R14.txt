# BUILD BRIEF - ROUND 14, S45 perf patch (xlplay display cache / eviction clock / resident touch)
Authored by the round-14 verifier (owner of the pass line), 2026-09-19. Tim chose "14 instrument".
HEAD 7cef96ee; UNCOMMITTED js/xlplay.js = round 13, md5 a3ede3a5d6ca78d48c2cb6d6d68e81be.
Verdicts of record: verify-r13/VERDICT.md (FAIL, 1 blocker + 3 majors) + verify-r13/second-opinion/VERDICT-fable.md (+ addendum).
Shape/tone: verify-r13/BRIEF-R13.md. Default verdict FAIL; no builder number is ever an input.
## 1 - MEASUREMENT CRITERION (the point of this round)
The r13 blocker is a MEASUREMENT failure as much as a code failure: the byte-identical s38 floor swung
"+43.20, range -49.8...+125.7" (VERDICT.md section P95) and the panel reported 60 Hz to two sessions and
"238.1 Hz" to a third. Round 14 is judged on a number that never reads the machine's absolute frame time.
WHAT IS MEASURED. castDrawPerVsyncMs = the SUM of wall time inside SwoobahXLPlay.draw over every rAF callback
sharing ONE rAF timestamp (= one display frame). Timer: the existing performance.now() wrap of P.draw at
hist13v-r13.mjs:147. Frame bound: the existing vsync grouping at hist13v-r13.mjs:609-618 (distinct ts = one
frame; deltas > 250 ms excluded, :47/:614). The harness today sums only `our` per vsync (:609/:614/:633) and
reports castDraw per CALLBACK (:637): round 14 adds ONE accumulator mirroring oSum for raw.pdraw, its stats()
entry beside :633 and its shape check beside :385, in NEW files round14/hist14-{head,r14}.mjs derived from
verify-r13/primary/hist13v-{head,r13}.mjs - never edit an r13 harness in place.
PER VSYNC (not per callback, not per second) is what makes it Hz-independent: at 60 Hz a group is one callback,
at 182/238 Hz it is still exactly one displayed frame, and the r13 confound "paint rates differ per tree
(236.4 / 200.4 / 211.9 per s)" (Ruling B) cannot enter. It is also castDraw-only, so board/HUD noise is out.
THE NULL. desktop-4x-s38 is the inert cast: byte-identical on both trees (s38 pin 10/10, "Genuinely passed"),
so its true tree-to-tree difference is ZERO by construction and whatever it reads is machine noise. Per pair k:
N_k = P95(castDrawPerVsync, s38, r14) - P95(castDrawPerVsync, s38, HEAD).
THE RUN. One session, one server pair, strictly interleaved, 8 pairs launched for 6 accepted. One pair = four
launches in the fixed order HEAD-s38, r14-s38, HEAD-s41, r14-s41; seed 20260910, 4x throttle, the harness's own
validity rules untouched (throttle ratio >= 2.5, 0 page errors, 0 dropped samples, 0 unattributed gaps > 250 ms;
hist13v-r13.mjs:289-304). chromeExeBeforeLaunch and displayRefresh.hz recorded for EVERY launch.
REJECTION (noise is not a result). A pair with |N_k| > 1.0 ms is REJECTED; so is a pair whose four launches do
not all report the same rounded displayRefresh.hz. Rejected pairs count neither for nor against, are listed with
their numbers, and are never averaged in or floor-corrected away.
ACCEPTANCE. D_k = P95(castDrawPerVsync, s41, r14) - P95(castDrawPerVsync, s41, HEAD) per accepted pair. GREEN
needs ALL of: (a) >= 6 accepted pairs; (b) median(D_k) <= +0.50 ms; (c) at most 2 of 6 (3 of 8) accepted pairs
with D_k > +0.50 ms; (d) median(D_k) <= max|N_k| over the accepted pairs - our signal must beat the noise that
survived rejection. RED if any of (a)-(d) fails, if fewer than 6 pairs are accepted after 8 launched (RED as
UNPROVEN: unprovable work is thrown-away work), or if any counted launch is INVALID by the harness's own rules.
MUST-FAIL CONTROLS, all three proven ON THE SHIPPED harness and quoted in the build log (verify-r13 section 3:
a control the harness warms past is defused):
  C-a A/A, HEAD in BOTH arms -> must be GREEN, median(D_k) about 0. Proves the criterion is not RED by
      construction; if A/A is not GREEN the instrument is broken and no r14 number means anything.
  C-b +3 ms injected INSIDE SwoobahXLPlay.draw on the r14 arm only (fixed busy loop, not a sleep) -> must go RED
      on (b) AND (c). Proves the criterion can see 3 ms of OUR code.
  C-c one pair run with a deliberate CPU hog -> that pair must be REJECTED by |N_k| > 1.0 ms, not counted.
THE ABSOLUTE HALF (<= 16.7 ms) stays in the pass line but is MACHINE-CONDITIONAL and must be labelled so: it is
judged ONLY on a run with chrome.exe == 0, one stable displayRefresh.hz across the pair and |N_k| <= 1.0 ms, i.e.
the parallel quiet-box run of the r13 harnesses if it lands. If no such run exists when round 14 closes it is
recorded NOT DEMONSTRATED - a FAIL of the machine, not of the code, blocking the COMMIT, not the build round.
The differential criterion decides round 14 either way.
THE Hz-RELATIVE BOUND. VERIFIED: _qa-xl-play.mjs:3289 reads `rafPlay >= 30 && rafPlay <= 140`, and rafPlay is
calls per 1000 ms (:3251-3258), so at 238.1 Hz it read "177" and 9c goes RED on ANY tree (finding 10). Replace
with a bound off a display probe taken in the SAME page (shape at hist13v-r13.mjs:128-134, ~90 frames, drift
pinned): rafPlay >= Math.max(25, 0.55 * hz) && rafPlay <= 1.35 * hz + 10, with the measured hz and the ratio
rafPlay/hz printed in the assertion message. Sanity: 238 Hz -> [131, 331], 177 passes; 60 Hz -> [33, 91].
MUST-FAIL: an arm dropping 2 of every 3 rAF callbacks (ratio ~0.33) takes 9c RED.
## 2 - BUILD ITEMS (verify-r13/VERDICT.md section NEXT + findings 2-10, the fable addendum, RESUME section 4.3)
(2) PHONE SKIPS THE WANT/SCRATCH MACHINERY - js/xlplay.js:3177 (s41DispWants, defined :2171-2172 against
    S41_DISP_MAX_RATIO :1495) and :3182-3183 (s41DispWantCells + s41DispDirectCells + s41DispScratch). No record
    can ever be retained on the phone (:3186-3199 is the intended arm), yet r13 measures "0.00 -> 1.90 per paint
    (455/s)" off-screen resamples HEAD does not pay (Ruling B). Make the phone blit the single resample: the
    marking/scratch arm must be unreachable where no record can exist.
    GATE round14/churn14.mjs (from verify-r13/primary/churn13v.mjs, repointed), phone-4x-s41, 50 s idle:
    prototype off-screen drawImage/paint + directCells = HEAD parity 0.00/paint.
    MUST-FAIL: a temp mutant forcing the :3177 arm on the phone -> counter > 0, gate RED.
(3) DESKTOP RESIDUAL +1.71 OFF-SCREEN DRAWS/PAINT - same sites :3176-3183; the kernel-direct fallback fires
    whenever s41DispCellReady(d,i,0) (:2901) is false. Prewarm the ready mask OFF-PAINT before a sheet's first
    blit (scan :2616 / slice :2952 / s41DispWantCells :2913), or prove the fallback decays to 0.
    GATE churn14 desktop-4x-s41: per-paint directCells over 50 s, LAST 10 s <= 0.05/paint, and pooled off-screen
    drawImage/paint <= HEAD's "6.19" (r13: 7.90).
    MUST-FAIL: the same run with the prewarm disabled -> directCells/paint stays >= 1, gate RED.
(4) SLICE GUARD ON ELAPSED TIME, NOT COUNTED CELLS - VERIFIED js/xlplay.js:2957-2961: both bounds read `cells`
    (:2959; :2960 gated on `cells > 0`), which a failing s41DispCellFill never increments, so the loop walks the
    WHOLE queue - injected "fillSliceMsMax 29.3 ms at 4x vs a 2 ms budget" (finding 3) against
    S41_DISP_FILL_SLICE_MS = 2 (:2883) / PER_SLICE 6 (:2884). Check the clock unconditionally at the top of every
    turn, count the rim land (:2971-2975) as a turn, and make the docblock :2947-2951 true or delete its claim.
    GATE round14/slice14.mjs (from verify-r13/primary/slice13v.mjs) with r13's failing-CellFill injection:
    fillSliceMsMax <= 2 x S41_DISP_FILL_SLICE_MS at 4x.
    MUST-FAIL: the same injection on optimization/_xlplay-r13-backup.js reproduces >= 20 ms.
(5) PURITY FLOOR - tools/s41/_probe-s44.mjs:304 asserts diff.length === 0 while the per-state diff already
    carries maxDelta (:111). Take the floor the agreement gate takes (S38_MAX_DELTA_FLOOR = 2,
    tools/s45/_probe-dispagree.mjs:149, applied :319): H fails only on max |delta| >= 2, below that an lsbNote
    with px + bbox. Ruling A: r13's "821 315 px" was the vsWarm diagnostic; the real delta is "71-81 px at
    max |delta| 1" through two equal-by-law paths. GATE: H GREEN on r14 with the note printed.
    MUST-FAIL: a --control=lsb2 arm adding 2 LSB to one cell -> RED; the r11 backup stays RED ("942 vs 416").
(6) MINORS, one edit each.
    6a tools/s45/_probe-dispagree.mjs:218 and :331 run __s41DispWarm(true) (FillAll) BEFORE capture, which
       defuses --control=nomask (r13: RED on 1 key of 24, 0 cells of 1539). Walk/capture the control arm BEFORE
       the warm, or skip the warm when CONTROL is set. PROOF REQUIRED: a real RED run, >= 1 key AND > 0 cells.
       Stop skipping the rim-vacuity check whenever a control is set (fable addendum, diff line 3083).
    6b tools/s45/_probe-dispagree.mjs:40 names the deleted symbol s41DispCell (grep 0) - name the live one.
    6c optimization/REVISIT-BOUND.md: drop the stale :4744...:4825 range, keep :5016/:5078/:5085/:5094/:7486.
    6d _qa-xl-play.mjs:3289 - the Hz-relative bound of section 1, with its drop-2-of-3 must-fail.

## 3 - PASS LINE
By reference, verbatim, no restatement drift: verify-r12/VERDICT.md ITEM 2, numbered lines 1-5 (file lines
:70-:81) and the one-line ruling (:85-:87) - read-back <= 0.05 Mpx/s; PNG exports/s <= HEAD; ink proofs/s <=
builds/s; in-paint kernel cells <= HEAD (r13 FAILED this as an absolute, Ruling B - judge it PER PAINT, never
per second); and the P95 gate, whose floor-corrected half is REPLACED by section 1 of this brief.
"idle builds/s <= 1.0" IS RETIRED (verify-r12/VERDICT.md ITEM 2 heading, file line 58) and may not return.
Round 14 = those four r12 successor criteria + the section 1 differential criterion + the conditional absolute.

## 4 - INVARIANTS (a breach is a BLOCKER whatever the timing says)
- s38 pin 3162599807729f39773c3412faac84f4, cell 111, 10/10 reps on BOTH trees, 0 differing px on all 12 keys.
- s41 delta = the SAME 12 ghost-only frames, one signature per key, identical to the r10-r13 canon, until the
  reference is re-recorded AFTER the commit (Tim approved the delta 2026-09-15).
- Agreement gate GREEN (body + rim, both casts) with its 5 controls RED - nomask really RED, per 6a.
- PNG exports 0; synchronous read-back <= 0.05 Mpx/s.
- No edits outside js/xlplay.js, tools/s41/_probe-s44.mjs, tools/s45/_probe-dispagree.mjs, _qa-xl-play.mjs,
  optimization/REVISIT-BOUND.md and NEW files under output/perf-s45-20260913/round14/. No tracked gate output is
  committed; `git checkout --` is the orchestrator's job.
- BEFORE THE FIRST EDIT: copy the round-13 product to optimization/_xlplay-r13-backup.js and print both md5s
  (source must read a3ede3a5d6ca78d48c2cb6d6d68e81be).

## 5 - NOTE TO THE BUILDER
This class has resisted EIGHT rounds and three of them died on measurement, not on code. The builder is codotty
on gpt-5.6-sol(high) per ~/.claude/agents/AGENTS.md section 1; the r7-r13 "escalate to opus" tier no longer
exists and there is no substitution - any quota / 429 / unavailable error means STOP and report INCOMPLETE.
Self-report every number LABELLED BY THE LAYER IT MEASURES (per vsync / per paint / per second / per callback)
and by tree and cell; an unlabelled number is treated as absent. Quote the RED output of every control that
fired: a green gate with no proven must-fail is worth nothing here. The builder does not move the pass line,
does not re-scope a counter a ceiling is compared against, and does not re-baseline a pin. If a criterion looks
wrong, say so in the build log and leave it standing - the verifier rules on it next round.
