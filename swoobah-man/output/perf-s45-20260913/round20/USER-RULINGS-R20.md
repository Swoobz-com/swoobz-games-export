# ROUND 20: USER RULINGS 2026-09-24 (binding addendum to BRIEF-R20.md, md5 d9c8a517)
The user (logged in as erwin@luckysledger.com) gave these rulings on 2026-09-24. The orchestrator recorded them here.
BRIEF-R20.md stands. Where this file is stricter, this file wins.

## E1 = YES, with one condition
- cA4 = the EXISTING served kind `budgetup` (a4c-r19.mjs:69, S41_DISP_LATE_BYTES_PER_FIGURE 12 -> 30 MiB/figure). It
  MUST turn the A4 line RED because the SAME A4 observed-bytes instrument (allocated strips + settled late bitmaps,
  the a4c-vero.mjs:192 projection, unit MiB = /1048576) reads a value > 72.0 MiB.
- A check that only reads the configured constant (12 vs 30) does NOT fire this control. That is INVALID.
- Every A4 row and every cA4 row prints BOTH numbers, labelled:
  - MEASURED: the observed two-figure MiB (cyan + violet, the only s41 figures today);
  - PROJECTED: the six-figure number (MEASURED × 3, never measured).
  - A PROJECTED number is never written as measured.

## Scope (no more than this)
Only BRIEF-R20 §3 items 1-8 and R20-1..R20-3:
- the 72 MiB line;
- the measurement-rule and harness repairs;
- the phone-body pixel arm removed (R20-3). ONLY that one comparison goes. The phone census launch, the phone rim, the page-error checks and every other phone check STAY;
- the false "0 evictions" comment corrected;
- every required measurement that is still missing, actually run.

No new architecture. No change inspired by the fixed-size proef (`output/fixed-size-proef-20260924/`): that is a
separate investigation and does not touch round 20.

## Order and load
1. PART A (no measurement launches): the build items, the gate/harness edits, and the must-fail wiring that needs no Chrome.
2. PART B (Chrome launches, every Layer A clause) starts ONLY after the orchestrator has written
   `round20/QUIET-BOX-CONFIRMED.txt`. That file means: the user confirmed the quiet box, the orchestrator checked the load,
   and no fixed-size proef, render or rig work is running.
   - No timing clause (A1, A2, A5, A6, A7) is measured before that file exists.
   - The LOADED law of BRIEF-R20 §2 still applies per launch.
3. The two verifiers measure ONE AFTER THE OTHER: verotty's primary launches first; the fable second opinion is
   diff-only and launches nothing. The two never overlap with each other, with the builder, or with the proef.

## Reporting law
- A required measurement that is missing, INVALID, LOADED or NOT REACHED is never summarised as green, as passed,
  or as "GREEN with N-A".
- The FINAL STATUS line lists every one of them by name.

## After round 20
Two independent green verdicts (verotty primary + fable diff-only), then the agreed quiet-PC Layer B measurement
(BRIEF-R15 §2 by reference). If Layer B also passes:
- `git checkout --` the four output/xlplay PNGs;
- ONE commit "S45 perf 3-5/6: xlplay display cache (agreement law), eviction (LRU on session horizon), resident touch" (+ tools);
- the new board reference: re-record and pin the s41 12-frame reference (Tim's "4 ja").

## Final report to the user (four points)
1. What changed.
2. Which checks validly passed.
3. Measured cache use (MEASURED two-figure / PROJECTED six-figure) and performance.
4. Remaining limits.

A green S45 proves this patch within the tested situation (two s41 figures, the tested viewports). The expressive cast gets
its own performance check later.
