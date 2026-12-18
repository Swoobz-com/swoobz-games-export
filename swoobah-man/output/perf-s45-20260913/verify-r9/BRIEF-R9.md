# S45 perf patch — verifier round 9 brief (2026-09-14)

HEAD 01c3068a. UNCOMMITTED tree. `js/xlplay.js` md5 MUST be 7a121a8ef1437e04c408b7e9e49d510a at start (print; else
STOP). boardxl.js a22e946b…, boardxl.html 664c71f7… unchanged. Delta r8→r9: `optimization/diff/task-only-r9.diff`
(sha256 af43d3f4f2be58e9838332150623e8c1382bed3a6e6cb56a872e1a850d4058c8; reverse-apply → 08361acc…).
Full from the repo root: `diff/full-vs-head-r9.diff` sha256 513b7017…. Builder write-up (read, do not trust):
`optimization/BUILD-LOG-R9.md`, `REVISIT-BOUND.md`, `proof-r9/`.

## Verdict of record: verify-r8/VERDICT.md FAIL 0 blockers 2 majors. MAJOR 1 = one-shot build budget on
performance.now decides image-or-null for a demanded lookup (:1935-1967 → :1887 → :2238), constructed by
budgetstall.mjs. MAJOR 2 = five doc defects. Everything else closed.

## Builder round-9 claims (opus, fourth attempt)
New `s41DispBuildDemanded` (:1949-2001) builds a QUEUED one-shot on the paint that asks (:1902-1909), gated only on
decode readiness (`d.ready`), non-throwing, inside draw()'s try/finally, refuses while draining; counters
demandSync/demandMsMax/demandFailed (:1535-1538, census :1631-1633); syncBuilds still trips on every other nested
build (:2050). Budget sizes PREWARM only (:1492-1503). budgetstall PLAYMS=250: r9 keeps disp [38,35], 0/24 direct;
r8 control null. Cost max 1.6–1.7 ms at desktop-4x (worst case ~3 ms = a prewarm build). ghostpath 24 s41 + 24 s38:
1 disp signature on all 12 keys; raster variance = the warden ±1 class on one load each, reproducing on s38 which
has NO display cache (built 0) — a stronger control than r8's. s38 pin 24/24. Throws 7/7 paintDepth 0. Cache
58.446 MiB projection. Gates green; histogram desktop-4x-s38 P95 12.7 at 238.1 Hz. Doc defects (a)–(e) fixed;
full diff regenerated from the repo root and git-apply-checked on an archive.

## THE RESIDUAL THAT DECIDES THE ROUND (builder residual 1 + 8)
`rasterab.mjs`: r9 vs the r8 bytes, `cam0-f88` differs by **675 px, max |Δ| 173, bbox [532,281,560,311]** — cyan
`turn` goes from disp null (direct blit) to disp [38,35] (cached). The other 11 keys 0 px. Builder's reading: under
a frozen-rAF instrument r8 could never build a record queued during capture, so its direct blit was an artifact; in
live play r8 converges to r9 a paint later. **verify-r8 item 1's "patched disp signature equals HEAD on all 12
keys" is no longer true at cam0-f88.** And the builder did NOT re-run cell 111 NEW vs HEAD.
The s41 law (HANDOFF 🟥 S45): s41 pixel-identical to HEAD except the accepted cache levers (a resample delta ≤ the
accepted lever). A 675-px / Δ173 frame is NOT a lever. So the question is: which raster is HEAD's at cam0-f88 —
the direct blit or the cached blit? If HEAD draws direct there and r9 draws cached, the r9 fix broke the s41 pixel
law on that frame and round 9 FAILS regardless of budgetstall. If HEAD draws cached (or HEAD has no such path and
its raster equals the r9 cached one within the accepted lever), r9 is the correct raster and the r8 verdict's
item 1 was measured on an artificial state.

## What round 9 must PROVE (default FAIL)
1. Cell 111 NEW (r9) vs HEAD, ≥17 reps one loop, both cams, s41 AND s38: every non-zero frame with px, max |Δ|,
   bbox, classification (patch / warden ±1 pre-existing / lever). s38 md5 3162… every rep. THEN the direct question:
   dump cam0-f88 raw on HEAD and on r9 (and r8 for the record), diff pairwise, and say which of the three HEAD
   matches within the accepted lever. If r9 ≠ HEAD beyond the lever on ANY frame → FAIL, name the frame.
2. ghostpath your own ≥24 loads s41 + s38: 1 disp signature all 12 keys; raster variance classified.
3. budgetstall PLAYMS=250 your run (copy the harness to verify-r9/primary/, repoint output): r9 keeps disp [38,35];
   r8 control null. Then the LAZY (no warm) arm of every pixel instrument you use — the r8 finding was that warm-first
   instruments are blind; run at least cell 111 once WITHOUT __s41DispWarm and compare.
4. The synchronous build: demandFailed path and the unproved-ink path were NOT executed by the builder — execute
   them (force a build throw inside s41DispBuildDemanded; force a record whose ink is unproven): paintDepth 0/0/0,
   no exception escapes, the paint falls back to the direct blit and the NEXT paint recovers. Measure demandMsMax at
   desktop-4x over a 20 s round; report the worst paint and whether any frame > 16.7 ms is attributable to it.
5. No wall time in any image-or-null decision on the demand path: grep the demand path and s41DispBuildDemanded;
   rule on `d.ready` (decode readiness) — is THAT load-timing dependent on a captured frame? Construct it: pin the
   clock, delay one image's decode, capture; if the raster differs by load, say so (it may be pre-existing at HEAD —
   test HEAD too).
6. Closed laws: cell 010 24/24; touch on/off 0 px; warm 12/12 + give-up; cache ≤ 60 MiB Table D PASS,
   building/oneShotQueued/syncBuilds 0 after play; `?shotsync=on` must-fail bites.
7. Gates sequential: _probe-s44 24/24, _qa-blink 5/5, _probe-ticks 1.00 both, _evict-cancel GREEN, _qa-lavabounce
   5/0, histogram desktop-4x-s38 one cell (report Hz; spikes).
8. Docs: REVISIT-BOUND.md (a)–(e) each verified against the files they cite; docblock :4056-4073 honest; line refs
   current. full-vs-head-r9.diff: `git apply --check` on a `git archive 01c3068a` tree in %TEMP%, all four paths under
   swoobah-man/, reconstructs byte-exact; delete the tree in finally.
9. No CRLF, node --check, task-only-r9.diff reverse-apply → 08361acc… exact; the delta touches only js/xlplay.js
   and REVISIT-BOUND.md.
10. If PASS: restate the six commit boundaries from full-vs-head-r9.diff with hunk headers, and state for each
    that it is READY. If FAIL on item 1: state whether the correct fix is (ii) gate direct-vs-cached agreement to
    ≤1 LSB (so the raster never depends on cache state) or a re-recorded s41 reference under Tim's ruling.

## Rules
Read + run only. Write NOTHING under swoobah-man/ except verify-r9/primary/ and verify-r9/VERDICT.md. NEVER
write into verify-r7/ or verify-r8/ (round 8 overwrote 31 r7 artifacts by reusing harnesses with hardcoded paths —
copy every harness you reuse into verify-r9/primary/ and repoint its output BEFORE running). No game-tree copies
under primary/ (git archive to %TEMP%, delete in finally). Hygiene, ports ≥ 5200, one server pair, gates sequential.
Never widen a tolerance. Verdict: VERDICT.md per item, commands.json, frame-census.json classified, ranked findings.
