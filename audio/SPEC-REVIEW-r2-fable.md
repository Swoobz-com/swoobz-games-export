# AUDIO-SPEC r2: diff-only second opinion (Fable 5.1), 2026-10-02

**Verdict: AGREE-WITH-RESERVATIONS** (recorded as PARTIAL, holdgate).

All 12 round-1 findings are CLOSED in the r2 text, with locations cited by the reviewer. S1 is consistent. The re-derived arithmetic holds:
- counts 38/37/21/26/78/534/579, 129/157 and 53/189/225/603
- 1.9 MB and 37 MB
- G1 cases 1-5
- A2 clamp membership

## New findings

- **N1 MED: G2 swing error is self-referential.** It measures against the committed T, not the contact truth.
  - Failure (ir37 special): the whoosh peaks about 180 ms before the impact, yet the measured error is about 0.
  - Fix: swing truth = `truthPerf(contact0) − WHOOSH_LEAD_MS`, and a swing beat commits no earlier than the anchor deadline.
- **N2 MED: G5 rule 4 only scans FE added lines that match the audio regex.**
  - Failure: an intermediate `const mood = ctl.stakeLamports > … ? 'high' : 'low'` is passed into `useExchangeAudio`, and every gate stays green.
  - Fix: pin the glue-hook parameter types to an exact closed shape, or scan every added line in any hunk that touches audio.
- **N3 MED: WI-7 relies on a master tap that B never defines.**
  - Fix: add `masterTap` after `master → limiter`, and use it for both the unmuted control and the muted window.
- **N4 LOW: G1 cases 2 and 3 expect exert beats on the special and block-counter paths, but the A5 rows for those paths have none.**
  - Fix: align the two.
- **N5 LOW: ambience round 0 is costed at 1 candidate per asset, but the rule says `variants + 1`.**
  - Fix: 6 pilot and 16 full candidates; re-cost.
- **N6 LOW: the rgc5 (f) `^\s*<video` regex misses inline tags.**
  - Fix: match `<video\b` anywhere and re-freeze the count.
- **N7 LOW: G3 `expectedUrls` depends on the roster unlock state, which is not an input.**
  - Fix: make the roster state an explicit input.

## Conflicts with Tim's 2026-10-02 rulings (spec must be edited)

- **(a) Announcer is a firm YES.**
  - Every "if Tim says yes" becomes firm.
  - Shipped assets go from 579 to 584.
  - Voice must be costed.
- **(b) The K.O. banner stays put.** Resolved as "keep both". No mechanism change is needed.
- **(c) $40 total for ALL sounds.**
  - This replaces the per-batch $15 + $40 caps with one cumulative ledger cap of $40.
  - Round 0 alone is about $25.3 before any reroll.
