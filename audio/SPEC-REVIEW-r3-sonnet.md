# AUDIO-SPEC r3: diff-only check (Sonnet 5.5), 2026-10-02

**Verdict: AGREE-WITH-RESERVATIONS.**

## Closure status

| Item | Status |
|---|---|
| N1, N3, N4, N5, N6, N7 | CLOSED |
| (a) announcer | CLOSED |
| (b) K.O. banner | CLOSED |
| N2 | PARTIAL |
| (c) $40 cap | PARTIAL |

All arithmetic verified (sub-caps sum to 40.0, round 0 ≈ $26.62, pilot $8.10).

## Medium findings

- **M1:** Rule 7 freezes only some free identifiers. `reduced`, `effectiveArenaId`, `phase`, `matchState`, `lastOutcome` and `conductor` are not frozen, and `facts` has no declaration line.
  - Failure: `const reduced = prefersReduced || ctl.stakeLamports > 10n` reaches `exchangeFactsFrom` unscanned. This is the N2 class again.
  - Fix: freeze the declarations, or run a whole-file forbidden scan.
- **M2:** Control (v) claims rule 4 fails, but only rule 7 does.
  - Fix: assert rule 7 only, or add taint-flow to rule 4.
- **M3:** The pilot has no spend ceiling.
  - Failure: pilot music rerolls can starve the rest-of-roster music.
  - Fix: a pilot ceiling (≈ $8.1 + a stated margin), asserted at WI-12.
- **M4:** R1 only sums recorded `costUsd`, so concurrent or failed-but-billed submits can escape the cap.
  - Fix: write a `reserve` record before submit, then settle it.

## Low findings

- **L1:** The A6 `cueDisposition` contact thresholds contradict each other. The deadline whoosh example is wrong on the peak (lands at 140, 75 ms late, after the contact).
  - Fix: state the table per kind, and put the tolerance on the peak.
- **L2:** G1 (f) accepts `muted={false}`.
- **L3:** The `pilotGo` record can be written by anyone.
  - Fix: only `gen.mjs pilot-go`, behind an interactive confirm.
- **L4:** The WI-14 counts have no liveness term (0 = 0 passes), and the duck sampling instant is unspecified.
- **L5:** The "no round numbers" constraint was dropped from F.
- **L6:** The minimax price is not derived.
- **L7:** The budget maths should use integer cents.
