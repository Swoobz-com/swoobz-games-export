# BRIEF ROUND 13 — S45 perf patch, EIGHTH builder attempt (opus tier; escalated because this class resisted seven rounds)
Written 2026-09-15 by the orchestrator from verify-r12/VERDICT.md (primary, opus) + verify-r12/second-opinion/VERDICT-fable.md (fable). Both FAIL, both agree. Read those two first, then BUILD-LOG-R12.md, then BRIEF-R12.md. Nothing older unless a finding cites it.

Start state: js/xlplay.js md5 1438f96f0e81fba94c5cfc3a5d05308b (round 12). Back it up FIRST as optimization/_xlplay-r12-backup.js. HEAD cdbd5b88 (product identical to 54c74e25). Do not commit. Bounded: one attempt, write BUILD-LOG-R13.md + proof-r13/ + diff/task-only-r13.diff (vs r12 backup) + diff/full-vs-head-r13.diff.

## Pass line (the verifier's successor set — builds/s ≤ 1.0 is RETIRED pending Tim's confirmation)
1. read-back ≤ 0.05 Mpx/s idle 1x (r12: 0.000)
2. PNG exports ≤ HEAD (r12: 0)
3. ink proofs ≤ builds
4. **in-paint kernel cells/s ≤ HEAD** (r12 FAIL: 92 lazy fills/s land inside blits; HEAD's resamples ran OFF-paint in decode().then)
5. **desktop-4x AND phone-4x s41 P95 ≤ HEAD within the inert-cast (s38) floor, ≥ 3 interleaved reps, chrome.exe count + Hz reported** (r12 FAIL: desktop +3.3 ms our/vsync, castDraw +3.8, 3/3; phone +5.60 vs +2.10 floor, 6/6 — the phone law verify-r11 closed is BROKEN)
6. agreement cached == direct all cells body + rim both casts max |Δ| 0 (or ≤ 1 with the max|Δ| ≥ 2 floor written), 4 controls RED, phone reporting arm
7. s38 pin 3162599807729f39773c3412faac84f4, cell 111 17 reps; s41 delta = the SAME 12 ghost-only frames
8. cache Table D ≤ 60 MB; play gate; lavabounce 5/0 + control; blink; ticks; s44 H

## Fix list, ranked
BLOCKER — the tail cost is the lazy fill INSIDE the paint (xlplay :2928 / :2960 / :3084). Move the fill OFF the paint: fill cells in decode().then / an idle slice the way HEAD's s41Resample did, blit only cells already filled, kernel-direct fallback for an unfilled cell (which keeps the agreement law: same kernel, 1:1). Budget the off-paint fill per slice so it never lands in a vsync. Prove with the verifier's in-paint kernel-cells/s instrument (verify-r12/primary/) and the interleaved P95 pairs, desktop AND phone.
MAJOR 2 — :2973 third s41DispLandRim inside the blit, unguarded, inside drawGhosts' save/restore with no finally (injection: 315 throws → 298 escaped page errors). Guard it like :2478/:2885 or move the rim land off the blit; and it runs with s41DispInBlit already false (reset :2907) so syncBuilds is blind to its getImageData — account it.
MAJOR 3 — docblocks :1617 / :1740 / :7030 say the paint no longer prewarms; :6755 keeps it (prewarmKeys 3). Make text and code agree: either delete the prewarm (measure P95 both ways, the r12 builder claimed a P95 reason to keep it) or rewrite the three docblocks and :6744.
MAJOR 4 — tools/s41/_probe-s44.mjs:363-365 does not gate what :1626/:2507 claim: GREEN with rebuilt 0→11, builtEver +38, cellFills +85 unbounded; kernelByBuilds counts one cell per sheet because :2735 charges blit fills to cellFills and :2192-2196 skips them. Restate H on IN-PAINT cell fills (must be RED on r12, GREEN on r13) and fix the accounting.
MINORS — :2648-2651 vs :2681 willReadFrequently contradiction (KEEP the flag; the verifier's no-flag tree was slower 3/3; fix the text and note the all-cells 0 is flag-dependent); _probe-dispagree.mjs:245 reads two deleted census fields + duplicate `building:` key; ship the verifier's `vr12nomask` mutant as a control in _probe-dispagree; stale citations :1569-1570 (real :2940/:3067), :2965; REVISIT-BOUND.md:35 literal <MD5> + stale line refs; write the max|Δ| ≥ 2 floor into the s38 criterion; async build retries LIT_RETRIES on an already-evicted record before releasing (fable: waste) — early-out; s41DispWantFrame docblock claim "never of wall time" is false for the async path — fix text or make the first-fill choice deterministic.

## Boundaries
Read-only outside js/xlplay.js, tools/s41/_probe-s44.mjs, tools/s45/_probe-dispagree.mjs, optimization/REVISIT-BOUND.md, optimization/proof-r13/. `_evict-cancel-r10.mjs` stays RED on this tree by construction (boundary 6 → -r12; orchestrator amends in the commit series). Dev-server law: kill only PIDs whose command line points at THIS folder, --strictPort, own PID killed in finally. Quiet machine for timing (report chrome.exe count + Hz; if not met say so, do not launder). No pasted file contents in the log: file:line + quoted numbers.
