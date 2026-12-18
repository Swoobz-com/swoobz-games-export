# S45 perf patch — verifier round 8 brief (2026-09-14)

Engine HEAD 01c3068a. Under test: UNCOMMITTED tree. `js/xlplay.js` md5 MUST be 08361acccca8fbdf52b8dd41af4fb515
at start (print; if different STOP). boardxl.js a22e946b…, boardxl.html 664c71f7… unchanged since round 4.
Delta r7→r8: `optimization/diff/task-only-r8.diff` (197 lines, sha256 bca96a076c0ea57a18b98f7d087f378bb75265ec469196af5ce9156a4c8a107d;
reverse-apply → 27c284fe46fa193085ea5be633762eab). Full: `diff/full-vs-head-r8.diff` sha256 38d68ca7…
Builder write-up (read, do not trust): `optimization/BUILD-LOG-R8.md`, `REVISIT-BOUND.md` (rewritten), `ghostpath-r8/`,
`visual-r8-fresh17/`, `proof-r8/`.

## Verdict of record: verify-r7/VERDICT.md FAIL — blocker = wall-clock one-shot eviction (:1744/:1721) drops the
cyan `turn` one-shot at width 38 (loop painted at 36, different 1.07 bucket) on ~1 load in 12 → direct blit, 657 px.
Round-6 items 1/2/4/5 closed with controls; s38 pinned 136/136; revisit-bound decision void (no LRU eviction in 15 s).

## Builder round-8 claims (opus tier, third attempt)
Eviction clock = `s41DispPaintSeq` (one tick per top-level paint; :1553, :1781-1783, :1887, :2006-2012, :5985);
`usedPaint` replaces `used` in every decision incl. the 24-cap LRU victim; protection set keyed by the record's OWN
cellW incl. one-shots (`served[fig/rw]`, `touched[fig/rw]`, :1796-1806); per-record cutoff removed (family goes whole
or not at all, :1819-1821); ms constants derive 15/15/60 paints at 60 Hz (:1535-1546); S41_DISP_RETAIN_MS not
lengthened; `used` is write-only (reader = cache-breakdown.mjs). `d.img` at the reader :1796. REVISIT-BOUND.md
rewritten with the verifier's numbers (horizon DERIVED, bound holds to ≈P73), TOUCH_REVISIT_MS labelled batch-sizing
target :3982-3990. Comment :3996-4000 fixed.
Proof: ghostpath s41 3×24 loads 1 raster/1 disp on all 12 keys; `final-s41` 24 loads 2 rasters on 4 keys from ONE
load (residual 1: unquantified, pre-instrument); s38 24 loads 1/12; HEAD 24 loads 1/1; patched disp signature equals
HEAD on 288/288; the once-vanishing record present 96/96. Cell 111 NEW vs HEAD 408 comparisons 0 px max |Δ| 0;
s38 md5 34/34; identical pair 8/408 non-zero all the pre-existing s38 warden ±1 class, 657-px shape 0 times; touch
on/off 408 0 px; cell 010 24/24. Positive control: real 10 s round evictedRecords 0→88 (lever still fires).
Item 2: fabricated-state harness r8 evicts 0 vs r7 control 132. Closed laws re-measured green; cache 58.869 MiB.
Residuals: (1) the one outlier load; (2) one-shot build BUDGET still reads performance.now (:1935-1967, sizes work
not selection); (3) ageing in paints = longer wall windows on a slow page, phone unmeasured; (4) paint ordinality
drifts a few paints per load (exportSprite onload repaints) against a 60-paint window; (5) pre-existing throw
residue + s38 ±1; (6) onoff-17 harness died once at startup, undiagnosed; (7) verify-r7 item 12 still open.

## What round 8 must PROVE (default FAIL)
1. ghostpath.mjs, YOUR run: ≥24 fresh loads cell 111, both casts → 1 distinct raster AND 1 distinct disp
   signature on all 12 keys. Any load that differs: px count, max |Δ|, bbox, which key, and classification
   (patch / pre-existing s38 warden ±1 / other). Then HEAD control 24 loads. RULE on the builder's residual 1: is
   the outlier the pre-existing class or not — measure it, do not infer.
2. Cell 111 NEW vs HEAD ≥17 reps one loop: s41 0 px with NO floor if achievable (builder claims 408/408 0 px), s38
   cam0 md5 3162599807729f39773c3412faac84f4 every rep. Identical-pair ≥17 reps: every non-zero frame classified.
3. The eviction is FREE of wall time for anything paintable: grep every `performance.now`/`s41DispNow` reader in the
   s41 disp section and rule on each (selection vs budget); prove the paint-seq clock is what ages records (pin the
   clock, paint N times, watch usedPaint advance; a wall-clock stall of 2 s with no paint must evict NOTHING;
   must-fail control on the r7 tree evicts).
4. Residual 4 (paint ordinality drift): measure paintSeq at the first cell-111 capture across 24 loads (min/max
   spread); rule whether a spread of a few paints against 15/15/60-paint windows can ever cross a window boundary
   on a captured frame. Residual 3: at 30 Hz (CDP throttle) the windows double in wall time — does cache projection
   stay ≤ 60 MiB and does anything visible change? Measure one phone-4x cell.
5. Item 2 of round 7 (d.img at the reader) with your own fabricated-state harness, r8 vs r7 control.
6. Positive control: real 10 s round, evictedRecords must advance (lever alive), built steady; cache-breakdown
   projection ≤ 60 MiB, Table D PASS, building/oneShotQueued/syncBuilds 0.
7. Closed laws: warm 12/12 pinned + give-up positive test; forced throws paintDepth 0/0/0 (7 sites) + composite,
   alpha AND imageSmoothing back to baseline (verify-r7 addendum 13); touch on/off 0 px; cell 010 24/24.
8. REVISIT-BOUND.md as rewritten: do its numbers match verify-r7/primary/gaps-s38-4x.json and lru-new.json? Is the
   source label at :3982-3990 honest? verify-r7 item 12 (coverage ≠ residency: first real draw cost per sheet after
   warm, <1 ms vs 55–85 ms) — close it now, either way.
9. Gates sequential: _probe-s44 24/24, _qa-blink 5/5, _probe-ticks 1.00 both casts, _evict-cancel GREEN, histogram
   desktop-4x-s38 one cell (spikes in scope, P95 out of scope pending Tim), _qa-lavabounce (state LB3/LB4 as-is).
10. No CRLF, node --check both files, delta-only reverse-apply of task-only-r8.diff → 27c284fe… exact; the diff
    touches ONLY js/xlplay.js among product files.

## Rules
Read + run only; write NOTHING under swoobah-man/ except output/perf-s45-20260913/verify-r8/primary/ and
verify-r8/VERDICT.md. Do NOT copy full game trees into primary/ (round 7 left 8.4 GB); serve HEAD from a `git archive`
into %TEMP% and delete it in a finally. Dev-server hygiene, ports ≥ 5200, one server pair at a time, gates sequential.
Never widen a tolerance. Retain failed attempts (small files only).
Verdict: VERDICT.md per item PASS/FAIL, commands.json, frame-census.json classified, ranked blockers, file:line refs.
If PASS: say explicitly which items are commit-ready and list the per-item commit boundaries you would draw from
full-vs-head-r8.diff (Tim's rule: one commit per agreed item).
