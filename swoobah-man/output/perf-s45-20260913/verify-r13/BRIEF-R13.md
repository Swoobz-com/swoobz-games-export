# VERIFY ROUND 13 — S45 perf patch (xlplay display cache, eviction clock, resident touch)
Written 2026-09-15 by the orchestrator. Shape = verify-r12/BRIEF-R12.md (read it for the method and item format).
Verdict of record for the previous round = verify-r12/VERDICT.md. Builder write-up = optimization/BUILD-LOG-R13.md,
proof = optimization/proof-r13/. Tree: HEAD cdbd5b88 (docs-only past 54c74e25); js/xlplay.js UNCOMMITTED md5
a3ede3a5d6ca78d48c2cb6d6d68e81be (round 13); round-12 state = optimization/_xlplay-r12-backup.js md5 1438f96f…;
diffs optimization/diff/task-only-r13.diff (sha256 d0534c0e…) and full-vs-head-r13.diff.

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
8. optimization/proof-r13/_evict-cancel-r12.mjs GREEN + its three controls RED; confirm _evict-cancel-r10.mjs is RED
   on r12 by construction (anchors s41DispStrip) so boundary 6 must be amended -r10 → -r12.
9. The d.evicted latent fix in s41DispCellFill: construct the case, show it bites on r11-minus-fix and not on r12.
10. All CLOSED laws re-run on r12 (PAUSE-2026-09-15.md §2): paintDepth 0/0/0 on 7 forced-throw sites, eviction
    lattice-invariant, rim 1:1 blits + lavabounce 5/0 both casts + control, phone P95 kept, cache Table D ≤ 60 MB,
    play gate, blink 5/5, ticks 1.00, s44 H purity.
11. Minors from r11: phone docblocks :1550-1561, stale citations :2633-2643, per-size cyan/violet MB vs 1 MB.

## Hygiene (bit us before)
Copy every reused harness into verify-r13/primary/ and repoint its output BEFORE running. Never copy game trees under
primary/ (git archive to %TEMP%, delete in finally). One server pair at a time; gates collide when concurrent.
Dev-server law: kill only PIDs whose command line points at THIS folder, --strictPort, kill your own PID in finally.
`git checkout --` tracked gate outputs (output/xlplay/XLPLAY-*.png, output/live-s41/s44-probe/s44-probe.json,
output/blink-s38, output/lanterns-s38, output/perf-s45/*) is the ORCHESTRATOR's job — do not commit anything.

## Deliverable
verify-r13/VERDICT.md: per-item PASS/FAIL with the quoted output, file:line for every finding, ranked backlog
(blocker/major/minor) with the expected effect of each fix, and a one-line overall verdict. No pasted file contents.

## Round-13 specifics (override the item list above where they conflict; the pass line is BRIEF-R13.md § "Pass line" = the r12 verifier's successor set, builds/s ≤ 1.0 RETIRED)
A. THE BUILDER'S OWN CONFESSION FIRST: `_probe-s44` H purity is RED on r13 (r12 24/24): state `0 idle+0` differs whole-canvas 821 315 px max |Δ| 100, `0 move_out+10` 81 px max 1. Isolate it (per-layer census, `?layers=off`, first pinned paint through the kernel fallback vs a later one from the record). RULE: is this a real raster difference the player can see, or the pinned forward/reverse sequence drawing the same cell through two equal-by-law paths? If the first pinned paint must be fill-complete, say so; if purity takes the ≥ 2 floor, say so. Default FAIL.
B. In-paint kernel cells: lazy fills inside a paint 0 (r12 92/s) but off-screen draws still +45.6/s over HEAD (r12 +178). Rule whether "≤ HEAD" is met within noise or FAIL as an absolute, and what the residual +0.76/paint is.
C. P95: builder's machine rule NOT met (chrome.exe 22–34). Desktop-4x s41 HEAD 25.85 / r13 29.60 our/vsync on an s38 floor of +7.50 → floor-corrected −3.75; castDraw +0.70 net. Phone-4x quiet window −0.30 net, PASS 6/6, busy window FAIL 3/3 where HEAD passed. Run YOUR interleaved pairs; if the machine is not quiet, say so and report the floor-corrected numbers explicitly labelled as such.
D. MAJOR 2 fix = site REMOVED (blit marks the want, slice lands the rim in its own try): injection 587 → 0 escaped. Re-inject with your own harness; also confirm the rIC-with-timeout slice cannot starve (busy thread) and that fillSliceMsMax stays under a vsync.
E. `?dispnomask=on` fifth control RED; `S38_MAX_DELTA_FLOOR` + `lsbNotes`; LIT_RETRIES early-out; cell 111 at 17 reps (builder did 6).
F. Diffs: task-only-r13.diff vs the r12 backup; full-vs-head-r13.diff vs 54c74e25 must reproduce all four shipped md5s (xlplay a3ede3a5…, _probe-s44 8d886ba4…, _probe-dispagree 7b056223…, REVISIT-BOUND aac4cbbc…).
