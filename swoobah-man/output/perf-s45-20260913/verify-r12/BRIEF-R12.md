# VERIFY ROUND 12 — S45 perf patch (xlplay display cache, eviction clock, resident touch)
Written 2026-09-15 by the orchestrator. Shape = verify-r11/BRIEF-R11.md (read it for the method and item format).
Verdict of record for the previous round = verify-r11/VERDICT.md. Builder write-up = optimization/BUILD-LOG-R12.md,
proof = optimization/proof-r12/. Tree: HEAD cdbd5b88 (docs-only past 54c74e25); js/xlplay.js UNCOMMITTED md5
1438f96f0e81fba94c5cfc3a5d05308b (round 12); round-11 state = optimization/_xlplay-r11-backup.js md5 eaabec48…;
diffs optimization/diff/task-only-r12.diff (sha256 abd6b105…) and full-vs-head-r12.diff.

Default verdict FAIL. Refute the builder's claims first; never approve from BUILD-LOG numbers. Read-only on the product.
Every timing number carries chrome.exe count + display Hz; this box runs 182 Hz so our/vsync is the number.

## Items
1. CHURN TABLE on YOUR instrument: HEAD (git show 54c74e25:js/xlplay.js) / r11 backup / r12, idle 1x 55 s: builds/s,
   rebuilds/s, PNG exports/s, ink proofs/s, read-back Mpx/s, kernel cells/s, records MB, lru evictions.
2. RULING (yours, not the builder's): is "idle builds/s ≤ 1.0" still the right pass proxy now that a build is
   createElement + object? State the criterion you rule on (kernel-cells/s, read-back, P95) and why, then apply it.
3. Quiet-machine desktop-4x s41 P95: HEAD vs r12, ≥ 3 INTERLEAVED reps, chrome.exe = 0 (Tim's browser closed or
   report the machine rule NOT met). Pass = r12 ≤ HEAD within noise AND ≤ 16.7 ms/vsync-equivalent. Also s38 floor both trees.
4. Agreement law: cached == direct, ALL cells body + rim, both casts, via tools/s45/_probe-dispagree.mjs AND your own
   reference; the four must-fail controls RED; ?dispstrip=on still catches r10 (85/128); phone reporting arm.
5. Dead-decode injection → `building` returns to 0, no record left; rim-reject injection bounded (retry stops, dead count).
6. tools/s41/_probe-s44.mjs H: RED on r11 backup, GREEN on r12 — run both.
7. Cell 111, 17 reps s38 + s41: s38 0 px + pin md5 3162599807729f39773c3412faac84f4 (allow the pre-existing ±1 LSB
   warden wall-time class only via a max|Δ| ≥ 2 floor, never a widened px count); s41 delta = the same 12 ghost-only
   frames as r10/r11 to the pixel.
8. optimization/proof-r12/_evict-cancel-r12.mjs GREEN + its three controls RED; confirm _evict-cancel-r10.mjs is RED
   on r12 by construction (anchors s41DispStrip) so boundary 6 must be amended -r10 → -r12.
9. The d.evicted latent fix in s41DispCellFill: construct the case, show it bites on r11-minus-fix and not on r12.
10. All CLOSED laws re-run on r12 (PAUSE-2026-09-15.md §2): paintDepth 0/0/0 on 7 forced-throw sites, eviction
    lattice-invariant, rim 1:1 blits + lavabounce 5/0 both casts + control, phone P95 kept, cache Table D ≤ 60 MB,
    play gate, blink 5/5, ticks 1.00, s44 H purity.
11. Minors from r11: phone docblocks :1550-1561, stale citations :2633-2643, per-size cyan/violet MB vs 1 MB.

## Hygiene (bit us before)
Copy every reused harness into verify-r12/primary/ and repoint its output BEFORE running. Never copy game trees under
primary/ (git archive to %TEMP%, delete in finally). One server pair at a time; gates collide when concurrent.
Dev-server law: kill only PIDs whose command line points at THIS folder, --strictPort, kill your own PID in finally.
`git checkout --` tracked gate outputs (output/xlplay/XLPLAY-*.png, output/live-s41/s44-probe/s44-probe.json,
output/blink-s38, output/lanterns-s38, output/perf-s45/*) is the ORCHESTRATOR's job — do not commit anything.

## Deliverable
verify-r12/VERDICT.md: per-item PASS/FAIL with the quoted output, file:line for every finding, ranked backlog
(blocker/major/minor) with the expected effect of each fix, and a one-line overall verdict. No pasted file contents.
