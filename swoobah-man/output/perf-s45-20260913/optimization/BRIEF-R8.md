# S45 perf patch — builder round 8 brief (2026-09-14, Tim: "ja fix het")

Engine HEAD 01c3068a. Working tree UNCOMMITTED; `js/xlplay.js` md5 at your start MUST be
27c284fe46fa193085ea5be633762eab (round-7 state). `js/boardxl.js`, `boardxl.html`: do not touch.
Escalation: THIRD builder attempt on the one-shot eviction class (round 3 cyan f30, round 7 cyan turn w38), so
this runs on the `opus` tier; stated in the orchestrator report.

## Verdict of record: verify-r7/VERDICT.md — FAIL 1 blocker 2 major (fable diff-only PASS-with-notes).
Round-6 items 1/2/4/5 are CLOSED with must-fail controls; keep them closed. s38 byte-pinned 136/136.
Tim's revisit-bound decision is VOID: measured no decode-LRU eviction within 15 s at 4x.

## What round 8 must FIX, in order
1. BLOCKER `js/xlplay.js:1744` + `:1721` (sweep gate :1745-1747, cutoffs :1760, `used` :1842/:1962).
   `s41DispEvictStale`, run from the paint at :5911, is gated by `s41DispNow()` = `performance.now()`. On ~1 load
   in 12 it drops the cyan ghost's `turn` one-shot at width 38 right before it is painted, the paint falls from the
   cached blit (:2176) to the direct blit (:2190) → 657 px, max |Δ| 93, at [530,281]–[558,311]. HEAD has no
   eviction at all and renders 1 raster over 29 loads. The rendered frame must NOT be a function of real elapsed
   time. Fix direction (verifier): give one-shots the same `active[fig]` protection loops have, keyed by the
   one-shot record's own cellW, OR never drop any record used inside the current paint. NOT a longer
   S41_DISP_RETAIN_MS (changes the rate, not the property). Whatever you pick, the eviction DECISION must not read
   wall time for a record that can be painted this frame; ageing of genuinely idle records may.
2. MAJOR `:1756` reads `d.demanded` without `d.img`. Add `d.img &&` at the gate so the class dies at the reader,
   not only at the writers.
3. MAJOR `optimization/REVISIT-BOUND.md` §2 and §3.2 are false (horizon derived not measured; cadence P95 measured
   33.6 not 20.3). Rewrite the note to the verifier's measurements (verify-r7/primary/lru-new.json, gaps-s38-4x.json):
   TOUCH_REVISIT_MS = 64 stays as a BATCH-SIZING TARGET, and label it as such in the source comment.
4. MINOR `:3944` comment: "no wall time, no arrival order" → "no wall time, no arrival ORDER; membership at a
   pinned clock still follows image arrival (touchWarmReset :3960)".
NOT yours (pre-existing at HEAD, note only): visible-actor throw residue ~9.4k px; ±1 LSB resample scatter on the
s38 warden 1/17 identical-pair HEAD reps.

## PASS CONDITION (the verifier's, ~4x more sensitive than the pixel loop)
`output/perf-s45-20260913/verify-r7/primary/ghostpath.mjs`: 1 distinct raster AND 1 distinct disp signature over
≥24 fresh loads of cell 111, both casts (HEAD already achieves this). Plus: cell 111 NEW vs HEAD ≥17 reps with a
max |Δ| ≥ 2 floor for s41 (the ±1 LSB HEAD scatter is pre-existing), s38 cam0 md5 3162599807729f39773c3412faac84f4
on EVERY rep with NO floor, cell 010 24/24, touch ON vs OFF 0 px, cache projection ≤ 60 MiB Table D PASS,
building/oneShotQueued/syncBuilds 0, forced throws paintDepth 0/0/0, warm 12/12, gates green, no CRLF, node --check,
delta-only reverse-apply of task-only-r8.diff → 27c284fe…

## Laws
No `performance.now` in any decision that selects WHICH sheet/record is drawn or dropped for the current paint.
One server at a time, gates sequential from the game dir, ports ≥ 5200, hygiene, kill own PID. Edit ONLY js/xlplay.js
and the REVISIT-BOUND.md note. Never commit. Retain failed attempts.

## Deliverables
`diff/task-only-r8.diff` + `full-vs-head-r8.diff` with sha256, final md5, `BUILD-LOG-R8.md` (per item file:line,
proof numbers with folder, honest residuals), proof folders `ghostpath-r8/`, `visual-r8-fresh17/`, `proof-r8/`.
