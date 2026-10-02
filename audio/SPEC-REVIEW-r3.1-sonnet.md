# r3.1 errata: diff-only check (Sonnet 5.5), 2026-10-02

**Verdict: AGREE-WITH-RESERVATIONS.** 9 of 11 findings are closed. M2 and L3 are partial. All arithmetic was verified.

## Medium findings

### N1: rule 8 follows declarations only, never writes
- **Failure:** the scan misses a value written later through a setter, an assignment or a ref, for example `setArena(ctl.stakeLamports > 10n ? ... )`.
- **Fix:** add the enclosing statement of every write reference to the closure. Add control (viii) for this. State the node granularity: a single binding element or the whole destructure statement.

### N2: the closure seed list is fixed and misses the identifiers actually passed
- **Failure:** `mood` is never reached, so control (v) fails only rule 7, not {7,8}.
- **Fix:** seed the closure from the actual call arguments of the four entry points, plus the existing list.

### N3: the pilot-go hash is not authentication
- **Failure:** any shell-capable agent can append a record with a correctly computed hash.
- **Fix:** claim protection against accidental writes only, or use a secret kept outside the repo. Add a test showing the limitation.

## Low findings

- **N4:** R6 should say "valid GO", not "valid pilotGo". As written, a NO-GO lifts the ceiling.
- **N5:** ledger gaps:
  - the exit code is ambiguous;
  - nothing recovers from a stale lock;
  - settle and pilot-go do not take the lock;
  - a double settle has no defined outcome.
- **N6:** the 250 ms voice threshold is not derived. On the deadline path, a whoosh drops whenever c0r < 200.
- **N7:** E-L2 does not rule out spread attributes.
- **N8:** the duck control window can overlap the next line. The attack time is not stated.
