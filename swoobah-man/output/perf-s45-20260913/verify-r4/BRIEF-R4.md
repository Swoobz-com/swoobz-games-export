# S45 perf patch — verifier round 4 brief (2026-09-14)

Engine HEAD: 01c3068a. Artefact under test: the UNCOMMITTED working-tree patch to
`js/xlplay.js`, `js/boardxl.js`, `boardxl.html` in `swoobah-man/`.
Full diff vs HEAD: `output/perf-s45-20260913/optimization/diff/task-full-r4-vs-HEAD.diff`
(sha256 e680b23429c30b459bc852885cace8d94a5c441b2460a8ea655716b7f584591c, 526 lines).
Round-3 → round-4 delta only: `optimization/diff/task-only-r4.diff`
(sha256 bc69b4273633c67b4f49d3f1a8bd8c82b616f9fefa94a2291bc4974e9541a57c).
Working-tree xlplay.js md5 must be 08243203e3735dc61628cc43772107d6 at the start of your run; if not, STOP and report.

## Round-3 verdict of record (verotty, verify-r3-independent/)
FAIL on one blocker: cell 111 (live, touch ON) `s41-cam0-f30` at clock 9033.33 ms:
616 differing px, max |delta| 90, localised to the cyan ghost. 23/24 frames zero. Everything else passed.

## Builder claim, round 4 (sol)
Root cause: at 9033.33 ms HEAD had cyan `turn/side 36x34` in the display cache; NEW had evicted it
(1 s TTL on a prewarm record) and took the direct fractional 2x path. Fix: split retention into
S41_DISP_RETAIN_MS=250 (unused prewarm) and S41_DISP_DEMAND_RETAIN_MS=1000 (records actually
demanded, flag `demanded`), keep the active loop bucket family pinned, skip in-flight records.
Claim: cell 111 reproduced twice 24/24 zero on s38 AND s41; exact s41-cam0-f30 = 0 px both runs.

## What round 4 must PROVE (default verdict FAIL)
1. Cell 111 live, touch ON, 24 frames, s38 AND s41: 0 px on every frame, reproduced TWICE in your own
   runs with `verify-r3-independent/visual.mjs` (HEAD_DIR = `git archive HEAD`, NEW_DIR = working tree copy,
   own ports). The exact frame `s41-cam0-f30` must read 0. Count every frame; never summarise from the tail.
2. Cell 010 still 24/24 zero (regression of the round-3 pass).
3. Pinned s38 dump md5 still 3162599807729f39773c3412faac84f4.
4. Cache: post-play desktop budget ≤ 60 MiB six-figure projection (builder reports 58.485), Table D coverage
   PASS with ≥3 distinct cached squares; `building 0 · oneShotQueued 0 · syncBuilds 0` after play.
5. Eviction correctness of the NEW policy: (a) a demanded one-shot survives ≥1 s idle, (b) an undemanded prewarm
   record is gone after 250 ms + sweep, (c) an in-flight (`building`) record is never dropped, (d) the active
   loop bucket one-shot family is never evicted while that loop bucket is current. Write your own probe;
   run the builder `_evict-cancel-test.mjs` too, but only as a control, not as the evidence.
6. The `demanded` flag cannot leak across figures/sizes and is reset on a fresh record (check the record
   constructor in the diff: `demanded: false`).
7. `_probe-s44` purity 24/24, `_qa-blink` 5/5, `_probe-ticks` callbacks/vsync 1.00 both casts. Run them
   sequentially, from the game dir, one server at a time (the builder saw a false failure running them concurrently).
8. No CRLF in the three touched files; `node --check` on both js files.

## Rules
- Read + run only. Do NOT edit any file under `swoobah-man/` except your own output dir
  `output/perf-s45-20260913/verify-r4/`.
- DEV-SERVER HYGIENE: before starting a server, kill only node PIDs whose command line points at swoobah-man; kill
  your own in a finally. Use ports ≥ 5200.
- Retain failed attempts; a retry after a transient (connection refused, wait timeout) is allowed once, labelled.
- Verdict file: `output/perf-s45-20260913/verify-r4/VERDICT.md` with per-item PASS/FAIL, the exact commands,
  and every non-zero frame listed. Timing (P95) is NOT in scope this round; desktop-4x is a known red pending Tim.
