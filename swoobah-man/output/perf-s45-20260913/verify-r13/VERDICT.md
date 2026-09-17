# VERDICT — round 13, primary (verotty, opus alias), 2026-09-15. Filed verbatim by the orchestrator (the verifier's output constraints forbid it writing report .md files).
Product js/xlplay.js a3ede3a5d6ca78d48c2cb6d6d68e81be, untouched. Harnesses + artifacts: verify-r13/primary/ (new instruments purity13v.mjs, churn13v.mjs, slice13v.mjs, rimthrow13v.mjs; repointed s4413v, dispagree13v, hist13v-{head,r13}, vis13v, cache13v).

**VERDICT: FAIL — 1 blocker, 3 majors.** Second pass (fable, verify-r13/second-opinion/VERDICT-fable.md): FAIL/DISAGREE. Both agree.

| item | verdict |
|---|---|
| A · s44 H purity | FAIL (gate RED) — builder's diagnosis REFUTED |
| B · in-paint kernel cells | FAIL as an absolute; "74 %" does not reproduce |
| C · desktop-4x P95 | FAIL — undemonstrated, not a proven regression |
| D · MAJOR 2 rim escape | PASS · slice budget → MAJOR |
| E · nomask / floor / LIT_RETRIES / cell 111 | PASS |
| F · diffs reproduce 4 md5s | PASS |
| 4 · agreement law | PASS (0 unfilled cells skipped; 5/5 controls RED) |
| 10 · closed laws | lavabounce/blink/ticks/Table D PASS; play gate 71/72 (9c, Hz-dependent, not a regression); phone FAIL |

## Ruling A
The builder's "821 315 px max |Δ| 100 whole canvas" is a misread of its own probe: that is the vsWarm diagnostic (warm-up vs measured), not the purity assertion. PNG dump (primary/s44-r13-png/): `0 idle+0` fwd vs rev 71 px max |Δ| 1 bbox [778,504,34,29], rev vs fwd2 0 px; `0 move_out+10` 81 px max 1 bbox [721,224,27,28]. HEAD 54c74e25 my run: purity 24/24 GREEN with the same 821 779 px warm diff. Controls: ?lights=direct byte-identical (lights layer refuted); board-only replay 0 impure of 24. Residency trace: fwd cellReady:false → kernel-direct → 81 px max 1; rev/fwd2 cellReady:true → record → 0 px. NOT a raster difference the player can see — one sprite cell through two equal-by-law paths, 1 LSB. FIX = the purity criterion takes the same max |Δ| ≥ 2 floor round 13 wrote into the agreement gate; not fill-completeness. Shipped gate RED + false explanation in BUILD-LOG §8 → MAJOR.

## Ruling B
Paint rates differ per tree (HEAD 236.4 / r12 200.4 / r13 211.9 per s) so per-second is confounded. Per paint, one ruler: off-screen drawImage in paint per paint HEAD 6.19 · r12 8.26 (+33.4 %) · r13 7.90 (+27.6 %); off-paint/s 0 / 0.2 / 201.9; export/s 1.222 / 0 / 0; read-back Mpx/s 0.0058 / 0.0001 / 0.0001. r13 removes 17 % of r12's term, not 74 %; residual +1.71/paint, not +0.76. PHONE: HEAD 0.00 → r13 1.90 per paint (455/s) with the cache inert there. Criterion 4 stays an absolute and is FAILED. Criteria 1–3 pass.

## P95 (chrome.exe 20–30 at all 24 launches; display 238.1 Hz, one-vsync limit 4.41 ms; throttle-valid pairs 3.5–5.5×)
desktop-4x s41 (n=4) HEAD 32.90 / r13 30.00 = −2.90 (r13 lower 3/4). desktop-4x s38 INERT floor (n=4) HEAD 29.85 / r13 73.05 = +43.20, range −49.8…+125.7 — byte-identical output, 15× the effect; floor-correcting is nonsense. Both trees FAIL ≤ 16.7 on 24/24. Machine rule NOT met. Unproven = FAIL. NB this machine reported 60 Hz to two prior sessions and 238.1 Hz to this one.

## Findings, ranked
1. BLOCKER — P95 undemonstrated a third round + the phone pays 455 off-screen resamples/s HEAD does not.
2. MAJOR — _probe-s44 H RED on the shipped tree; BUILD-LOG-R13 §8's explanation is wrong (see A).
3. MAJOR — js/xlplay.js:2957-2961: both slice guards read `cells`, which a failing s41DispCellFill never increments. Injected: fillSliceMsMax 29.3 ms at 4× vs a 2 ms budget; rim throw reached 8.8 ms. Uninjected 0.6–2.2 ms; rIC cannot starve.
4. MAJOR — BUILD-LOG §2 "74 %" / "+0.76 per paint" do not reproduce.
5. MINOR — --control=nomask RED on 1 key of 24, 0 cells of 1539 (FillAll warm at _probe-dispagree.mjs:218/:331 defuses all but the margin).
6. MINOR — s41DispMake opens a strip on an evicted record (branches 1–2 unchecked); s41DispBuilt does NOT drift (:3133 guards :3134).
7. MINOR — REVISIT-BOUND.md keeps stale :4744…:4825 beside the correct :5016/:5078/:5085/:5094/:7486.
8. MINOR — _probe-dispagree.mjs:40 names s41DispCell (grep 0).
9. MINOR — BUILD-LOG §7 cites :6963 (scan is :7032) and :3226 (actually :3220-3221).
10. MINOR — _qa-xl-play.mjs:3289 hard-codes rafPlay <= 140; at 238.1 Hz reads 177 → 9c RED on any tree (why 71/72 here vs the builder's 72/72 at 60 Hz). Not a r13 regression.
11. MINOR — s41 12-frame delta: 10 reps, one signature per key, identical to the r10–r12 canon (Tim approved 2026-09-15).

## Coordinator's seven fable points
(1) confirmed in substance, mechanism corrected — the `cells` counter, not the inner loop (:2988 breaks unconditionally). (2) REFUTED — Built does not drift. (3)/(6) refuted as stated, confirmed as fragility. (4) confirmed — criterion 4 ruled from my own in-paint count. (5) confirmed as fact, refuted as the explanation of A. (7) REFUTED — s41Display returns null under s41DispOff (:2282), the direct arm marks nothing.

## Genuinely passed
MAJOR 2 closed on my own injection: r12 5663 throws → 5547 escaped; r13 1328 throws → 0 escaped, canvas state balanced. Agreement gate GREEN 1566 body + 456 rim cells, 0 unfilled skipped, 5/5 controls RED. Cell 111 10 reps × 24 frames: s38 0 px on all 12 keys, pin 3162… 10/10 both trees; s41 one signature per key. Cache Table D PASS (peak 12.678 MB, six-figure ≈ 38.0 MB). Both diffs reproduce all four md5s.

## NEXT
Close the blocker on a QUIET box (chrome.exe 0 AND a stable reported refresh) and account for the phone's 455/s. Findings 2–4 are one edit each and ride with it.
