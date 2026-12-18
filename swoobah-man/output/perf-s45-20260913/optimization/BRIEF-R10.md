# S45 perf patch — builder round 10 brief (2026-09-15) — TIM CHOSE OPTION A

HEAD is now 35e7a62a (boundaries 1/2/6 + gates/tools/briefs committed 2026-09-15). `js/xlplay.js` is the ONLY
uncommitted product file; md5 at start MUST be 7a121a8ef1437e04c408b7e9e49d510a (round 9). Backups:
`optimization/_xlplay-r8-backup.js` (08361acc…), `_xlplay-r7-backup.js`. Escalation: FIFTH attempt on the s41
display-cache class and a DESIGN change → `opus` tier, stated.

## The root cause (verify-r9/VERDICT.md, both passes): the s41 display cache's CACHED blit (:2310) and the DIRECT
blit (:2297) of the SAME one-shot record differ by up to 173/255 (675 px, bbox [532,281,560,311], cyan `turn`
w38 at s41-cam0-f88). HEAD draws that record DIRECT at cam 0 and CACHED at cam 3750 in one capture; a 4 s decode
delay flips the frame between those two rasters on HEAD and on r9. Every "flake" since round 3 was this gap made
visible by timing. Round 8 (paint-clock eviction) stays. Round 9 (synchronous demanded build) is the right LIVE
behaviour but is not HEAD's raster at cam0-f88.

## THE FIX (verifier's ruling, brief-r9 item 10 ii): direct-vs-cached agreement ≤ 1 LSB.
Make the raster independent of cache state by construction: the direct path and the cached path must produce
the same bytes for the same record (same resample kernel, same rounding of the destination rect, same
imageSmoothing, same alpha/composite, same sub-pixel origin handling). Two acceptable shapes — pick by measurement,
state why:
  (1) route the DIRECT path through the same copy the cache builds (build-on-demand is already there from r9), so
      there is only ONE resample; or
  (2) make the cached copy's build identical to what the direct drawImage would do (same source subrect, same
      destination size, integer-aligned identically) so both paths converge within ≤ 1 LSB.
Whichever you pick: after the change, dump every one of the 12 ghostpath keys on both casts with the cache FORCED
direct (`?disp=off` or equivalent) and FORCED cached, same load, same pinned clock, and diff: max |Δ| ≤ 1 on every
key, and report px counts. That is the new LAW and it gets a GATE.

## Then, in this order
1. NEW GATE `tools/s45/_probe-dispagree.mjs`: for both casts, all 12 keys, direct vs cached same load → max |Δ| ≤ 1;
   with a must-fail control (`--control` reintroduces one rounding difference and must go RED). Runs from the game dir,
   one server, kills own PID.
2. Re-derive the ACCEPTED s41 LEVER: after the agreement fix, cell 111 NEW vs HEAD will differ where HEAD drew direct
   and the new tree draws the converged raster (or vice versa). Report every differing frame with px / max |Δ| /
   bbox; the expected shape is ≤ 1 LSB everywhere. If any frame differs by more, that is a defect, not a lever.
   Tim's eye then approves the s41 reference (NOT re-recorded by you; you deliver the before/after crops).
3. Round-9 findings, all: cost 2.5 ms at 4x (MAJOR — slice the demanded build or cap it per paint, measure again);
   demandSync/demandFailed/demandMsMax get a GATE (extend _evict-cancel-test or the new probe; MAJOR);
   `decode().then(arm, arm)` arms ready on REJECTION (:1938-1939, fix: reject → not ready, record stays direct,
   count it); unproven-ink retry burns 2 attempts/paint (:1994-1996 + LIT_RETRIES: retry on a later DRAIN only, as
   the comment says); syncBuilds exemption narrowed to `(paintDepth > 1) || (inBlit && !inDemandBuild)` (:2050);
   s41DispInBlit set/clear under try/finally (:2293-2295, :2385-2387); catch body at :1985ff must not throw;
   REVISIT-BOUND §5 label relapse + §3.2 windows claim (cited JSON records windows 3, batch 4).
4. Everything that is closed stays closed and is re-measured: ghostpath 24+24 (1 disp signature all 12 keys), s38
   cam0 md5 3162599807729f39773c3412faac84f4 every load (s38 has NO display cache: any s38 change = FAIL),
   budgetstall PLAYMS=250, cell 010 24/24, touch on/off 0 px, warm 12/12 + give-up, forced throws 7 sites
   paintDepth 0/0/0, cache ≤ 60 MiB Table D PASS, _probe-s44, _qa-blink, _probe-ticks, _evict-cancel, _qa-lavabounce
   5/0, histogram desktop-4x-s38 one cell (report Hz), `?shotsync=on` must-fail.

## Laws
No wall time in any decision that selects a record, a sheet, or image-vs-null for a paintable frame. s38 pinned.
Edit ONLY js/xlplay.js, REVISIT-BOUND.md, and NEW files under tools/s45/ (the gate). Never commit. Write proof only
under optimization/proof-r10/; never into verify-r*/ . One server, ports ≥ 5200, hygiene, kill own PID, gates
sequential.

## Deliverables
`diff/task-only-r10.diff` (sha256; reverse-apply → 7a121a8e…), `diff/full-vs-head-r10.diff` from the repo root
against 35e7a62a (now only xlplay.js + the new gate), final md5, `BUILD-LOG-R10.md` (per item file:line, the
agreement numbers per key, the lever table, the cost after slicing, residuals), before/after crops of every
differing cell-111 frame for Tim's eye under `proof-r10/for-tim/`, and the hunk boundaries for THREE xlplay commits:
(4) eviction clock, (5) resident touch, (3) display cache + agreement gate + r9/r10 deltas.
