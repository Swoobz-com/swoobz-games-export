# S45 REVISIT BOUND

## Round 17 — 2026-09-21 play controls

The six controls are IN S45 scope. Their RED assertion sets are the controls' intended must-fail evidence, not pre-existing failures to waive. A control passes only when it runs every expected assertion, prints its own name, makes exactly its named assertion set RED, and exits non-zero on both the LF HEAD tree and round 17. Matching RED sets across trees prove equivalent control reach; they do not retire the control.

| control | required named RED assertions | scope ruling |
|---|---|---|
| norelight | 8a, 12e | IN S45; must run on HEAD and r17 |
| doubleeat | 2b, 3b, 4a, 4b, 5b, 5c, 8a | IN S45; must run on HEAD and r17 |
| grabonpass | 12d | IN S45; must run on HEAD and r17 |
| searchseal | 6e, 13a, 13d, 13k | IN S45; must run on HEAD and r17 |
| camowarden | 1c | IN S45; must run on HEAD and r17 |
| tintfake | 13k | IN S45; must run on HEAD and r17 |

Round-16 evidence is retained at `output/perf-s45-20260913/round16/build/play-controls-head/` and `play-controls-r16/`, but round 17 must reproduce every row on both trees with served-md5 attribution. The readiness control remains binding: a deliberate `BOARD_XL_READY` break must name that condition and exit non-zero.
