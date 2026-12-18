# S45 perf patch — builder round 7 brief (2026-09-14)

Engine HEAD 01c3068a. Working tree UNCOMMITTED; `js/xlplay.js` md5 at your start MUST be
637af74f7e7abf5421b352bbc7ba8a30 (round-6 state). `js/boardxl.js`, `boardxl.html`: do not touch.
Escalation note: this is the second builder attempt on the residency/eviction defects, so it runs on the
`opus` tier, not `sonnet`. Reason stated in the orchestrator report.

## Verdict of record: verify-r6/VERDICT.md — FAIL (primary) + FAIL (diff-only second pass). Read both:
- output/perf-s45-20260913/verify-r6/VERDICT.md (items 1–13, evidence in verify-r6/primary/)
- the second pass's findings are folded into items 11–13 of that verdict.
CLOSED by round 6, keep them closed: blocker 1 (±1 LSB flake: 18/18 reps 432/432 zero; touch ON vs OFF 0 px),
blocker 2 (paintDepth 0/0/0 on forced throws). Cell 010 24/24, s38 md5 3162…, cache 58.485 MiB projected,
gates green, delta-only reverse-apply exact.

## What round 7 must FIX, in this order
1. BLOCKER `js/xlplay.js:1835` — `d.demanded = true` is set BEFORE `return d.img ? d : null`, so a
   still-building loop record at a second width is marked demanded, outranks the painted bucket at :1756 and
   evicts its one-shot family (verifier: survivor flipped 36 → 44, cyan reaction cache dropped; reachable through
   the ordinary bucket-change path since s41DispStart creates the record demanded:false at :1955 and the next paint
   marks it). Fix shape: mark demanded only when the record is actually returned with an image
   (`if (d.img) d.demanded = true;` or equivalent). Then grep EVERY reader of `.demanded` and check each.
2. BLOCKER `js/xlplay.js:3968` + `:3976` — warm-up counts DRAWS, not distinct sheets, and the start index is
   slot-only, so 4 paints inside one 16 ms slot drained warmRemaining 12→9→6→3→0 while redrawing the SAME 3 labels
   (3 of 12 resident; real 60 Hz play covered 10 of 12). Fix shape: warm-up must track distinct sheets touched
   (a set keyed by stable label) and only complete when all members are covered; the index during warm must
   advance over the sorted roster deterministically (no wall time, no arrival order).
3. MAJOR `:3928`/`:3950` — round-5 blocker 3 is OPEN and was re-scoped to the game clock. Both verifiers rule:
   Chrome's decode LRU ages on WALL time, so a game-clock budget cannot bound it; and 64 ms is arithmetically
   unreachable at 60 Hz with four quarters (4 × 16.6 = 66.4 ms). Measured today at desktop 4x: 8 of 12 sheets
   median 66.6 ms, max 124 ms, no first-draw spike returned. You must EITHER make the revisit bound hold in
   wall time (e.g. touch more per slot, or size the quarter so every sheet is revisited within the bound at
   the slowest measured frame cadence) OR write a one-paragraph design note in this folder (`REVISIT-BOUND.md`)
   proposing a new bound derived from a measured decode-LRU eviction threshold, with the measurement. Do not
   silently re-scope again. The choice goes to the verifier and then to Tim.
4. MINOR `:3981` — a swallowed `ctx.restore()` failure leaves the context in `destination-over` permanently
   (verifier: 201k px, never recovers). Reset globalCompositeOperation/alpha explicitly on the failure path.
5. MINOR `:1757` — `buckets[key]` max-used is never read; one-shot ranking has no demanded gate. Remove the dead
   value or gate it; state which.
NOT yours: the pre-existing visible-actor throw residue (9419 px, identical at HEAD) — leave it, note it.

## Laws (unchanged)
- s38 stays BYTE-PINNED (cam0 md5 3162599807729f39773c3412faac84f4). s41 pixel-identical to HEAD except the
  accepted cache levers. Never widen a tolerance. No wall-time (`performance.now`) in any decision that
  selects WHICH sheet is drawn adjacent to a visible actor — the round-6 determinism must survive.
- Cache projection ≤ 60 MiB, Table D PASS. paintDepth 0/0/0 on forced throws must stay.
- One server at a time, gates sequential from the game dir, ports ≥ 5200, dev-server hygiene, kill own PID.

## Deliverables
- `optimization/diff/task-only-r7.diff` (r6 → r7, sha256 stated) and `full-vs-head-r7.diff`; final xlplay md5.
- Your own proof, retained: ≥17 fresh-load reps cell 111 in one loop (`visual-r7-fresh17/`, rep-*.status),
  cell 010, touch ON vs OFF 0 px, the warm-drain probe at 1x showing ALL 12 labels touched before warmRemaining
  reads 0 (`warmpin-r7.json`), the two-width demand scenario through a null-returning lookup with a must-fail
  control on the r6 tree, revisit-gap table game+wall, forced-throw paintDepth, cache, gates.
- A BUILD-LOG-R7.md: what changed per item, file:line, and every residual you could not close, honestly.
No pasted file contents in your report; file:line references and numbers.
