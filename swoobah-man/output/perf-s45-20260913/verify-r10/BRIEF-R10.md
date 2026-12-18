# S45 perf patch — verifier round 10 brief (2026-09-15)

HEAD 35e7a62a (boundaries 1/2/6 committed). UNCOMMITTED: js/xlplay.js md5 MUST be 08b20f4b3d329d407c2ad43c670c8510
at start (else STOP), plus NEW tools/s45/_probe-dispagree.mjs and tools/s45/_evict-cancel-r10.mjs, and
REVISIT-BOUND.md. Delta r9→r10: `optimization/diff/task-only-r10.diff` (698 lines, sha256 adc1cea5…, reverse-apply
→ 7a121a8e…). Full vs HEAD: `diff/full-vs-head-r10.diff` sha256 b463f79d…. Builder write-up (read, do not trust):
`optimization/BUILD-LOG-R10.md`, `proof-r10/` (kernel-probe.json, for-tim/, INDEX.json).

## Verdict of record: verify-r9 FAIL — cached blit (:2310) and direct blit (:2297) of the same record differed by up
to 173/255; HEAD flips the same frame on a decode delay. Ruling: agreement ≤ 1 LSB by construction (option ii).

## What the builder did (opus, fifth attempt) — a DESIGN change, larger than the brief assumed
Measured first (proof-r10/_kernel-probe.mjs): NO shape reaches ≤1 LSB while a blit resamples — integer vs fractional
dest rect max |Δ| 195–235; one vs two resamples 85–89; canvas-source vs exported-PNG-source at any shrink 85
(undiagnosed until now: HEAD's cached raster depends on whether the record is still the build canvas or the exported
PNG); only 1:1 integer blits agree (0/0). So: THE BLIT NEVER RESAMPLES. Exact-width records, 1:1 integer blit, direct
fallback resamples the source cell ONCE into a reused scratch at the same size and blits 1:1 into the same rect; the
7 % bucket collapse retired (BUCKET_RATIO=1); the rim moved off the record onto the sheet's own S43 bake on both paths
(rim-bearing records were the only differing keys pre-fix). Levers (a)+(c) retired, DEMAND_PER_PAINT=1, KEYS=8,
PREWARM_KEYS=4, one-shot family prewarm removed, decode-reject handler, narrowed syncBuilds exemption, s41Blit under
try/finally, blink overlay rewritten (:2465-2500), `__s41DispOff` hook.
Builder numbers: `_probe-dispagree` s41 12/12 + s38 12/12 keys at 0 px max |Δ| 0 (cached arm vs forced-direct, same
load); three must-fail controls RED (rounding 3935–4153 px; shotsync 89; demandstick). ghostpath s41 24 loads 1 raster
all 12 keys; s38 1/1. budgetstall 0/12 keys differ both arms. s38 cell 111 12/12 at 0 px, pin 3162… both trees. Cache
peak 13.768 MB, six-figure projection 41.303 MiB. Builds 66→115 (was 443), prewarm slice 5.5→1.5 ms, demandMsMax 2.1,
demandFailed/syncBuilds/oneShotAsync 0. Blink 5/0, ticks 1.00, lavabounce s38 5/0 AND s41 5/0, throws 7 sites 0/0/0,
evict-cancel-r10 GREEN, play gate 71/72 (9c reproduced on HEAD at 183 calls/s; display 182 Hz).
**THE S41 REFERENCE MOVES ON ALL 12 FRAMES** (cell 111 NEW vs HEAD, deterministic in 4 reps, identical-pair 0/24):
cam0 f00 1319 px/max 70, f01 1329/88, f30 654/58, f59 1260/61, f88 1265/172, f89 1233/77; cam3750 twins. Confined
to the two ghost sprites; board/lava/pellets/thief byte-identical. Crops in proof-r10/for-tim/. Builder: "not the
≤1 LSB shape the brief predicted; HEAD's cached raster cannot survive because it IS a 7 % bucket shrink of an
exported PNG".
Residuals: `_probe-s44` RED on 3 assertions (2× "drawn from the display cache with its rim", 1× "size keys per
figure unchanged") = expectation breaks of the retired design, H purity 24/24 passes; the COMMITTED
`tools/s45/_evict-cancel-test.mjs` can no longer run (all four races were rim races) → replacement
`_evict-cancel-r10.mjs`; tracked `cache-breakdown.mjs` still waits on "record carries a rim" (needs a one-line
removal, builder not allowed); histogram desktop-4x on this machine is noise (byte-identical s38 gave 27.6 vs 17.7);
`?disp=off` now means "no retained record"; `s41RimSprite.cancelled` param orphaned; four commit hunks are MIXED
between boundaries 3/4/5; `_xlplay-r9-backup.js` written outside proof-r10/.

## What round 10 must PROVE (default FAIL)
1. AGREEMENT LAW, your run: `tools/s45/_probe-dispagree.mjs` both casts → 12/12 keys 0 px; all three controls RED.
   Then the stronger form: for ≥3 fresh loads per cast, cached-forced vs direct-forced vs a THIRD arm with a 4 s decode
   delay (the r9 flip) — all three rasters identical per key. If any key differs by ≥ 2 on any arm: FAIL.
2. THE RASTER IS CORRECT, not merely consistent: render the same ghost cell from the sheet at the same integer size
   with ONE clean reference resample (PIL/Lanczos, or the browser's own drawImage 1:1 from the exact-width strip) and
   diff against the live raster. Rule whether the new raster is the sheet drawn faithfully (≤ 1 LSB vs one clean
   resample) and whether HEAD's was the degraded one (a 7 % shrink of an exported PNG). Include the rim: is the S43
   sheet-bake rim what the S37/S38 lava-bounce law specifies (proximity bands, alpha 0.45, ±15 % flicker), measured by
   `_qa-lavabounce` on s41 (builder: 5/0) with `--control=fill` RED?
3. The s41 delta: cell 111 NEW vs HEAD ≥17 reps, every frame's px/max|Δ|/bbox, confined to the ghost sprites
   (prove: mask the two ghost bboxes → 0 px elsewhere), deterministic (identical numbers every rep), identical-pair
   0 px. Then LOOK at proof-r10/for-tim/ crops yourself and describe, per frame, what changed to the eye (sharper /
   softer / rim / edge halo / colour) — Tim decides on your description plus the crops.
4. s38 UNTOUCHED: cell 111 s38 ≥17 reps 0 px, cam0 md5 3162599807729f39773c3412faac84f4 every rep, cell 010 24/24,
   `_qa-lavabounce` s38 5/0 with `--control=fill` RED, play gate 72/72 (or 71/72 with 9c reproduced on HEAD at your
   display Hz — state it).
5. Determinism of the new design at pinned clock: ghostpath ≥24 loads per cast, 1 raster all 12 keys; the "2 disp
   signatures, same raster" key — confirm the raster is identical and explain the two signatures.
6. Cost on a QUIET machine (MACHINE RULE in HANDOFF 🟥 S45 §2: no other agent's Chrome/node; record the chrome.exe
   count and display Hz): histogram desktop-4x s38 AND s41, ≥2 runs each, NEW vs HEAD interleaved, P95 and spike
   count; `_probe-calls` Canvas2D calls/frame NEW vs HEAD; scratchBlits per frame (the direct fallback resamples per
   draw — how often does it fire in real play, and is a scratch resample per draw the S45 "no fractional 2x blits on
   phone" concern reintroduced?). Phone-4x one cell. Cache ≤ 60 MiB Table D PASS after the cache-breakdown one-line
   fix (make a COPY under verify-r10/primary/, do not edit the tracked file).
7. Closed laws: budgetstall PLAYMS=250 both arms; touch on/off 0 px; warm 12/12 + give-up; forced throws 7 sites
   paintDepth 0/0/0 + composite/alpha/smoothing baseline; `?shotsync=on` and `?demandstick=on` must-fails;
   evict-cancel-r10 GREEN + control; `_probe-s44` H purity 24/24 and a RULING on its 3 red assertions (expectation of a
   retired design → the gate must be restated, not deleted: list the exact assertion changes the owner must make);
   `_probe-ticks` 1.00.
8. Gate integrity: the committed `_evict-cancel-test.mjs` can no longer run — rule whether boundary 6 must be amended
   (replace with -r10) in the same commit series; `cache-breakdown.mjs` one-line change; `_probe-s44` restatement.
9. No CRLF, node --check, reverse-apply → 7a121a8e… exact; full diff `git apply --check` on a `git archive 35e7a62a`
   in %TEMP% (delete in finally). Diff touches ONLY js/xlplay.js + the two new tools + REVISIT-BOUND.md.
10. Commit boundaries: the builder says four hunks are MIXED between (3)/(4)/(5). Rule whether line-level surgery is
    worth it or whether (3)+(4)+(5) should be ONE commit ("S45 perf 3-5/6: xlplay display cache (agreement law),
    eviction clock, resident touch") — Tim's one-commit-per-item rule is about agreed ITEMS; state which reading you
    recommend and why. If PASS: the exact commit list.

## Rules
Read + run only. Write NOTHING under swoobah-man/ except verify-r10/primary/ and verify-r10/VERDICT.md; copy every
harness you reuse into verify-r10/primary/ and repoint output BEFORE running; never into verify-r7/8/9. No game-tree
copies under primary/. Hygiene, ports ≥ 5200, one server pair, gates sequential. Never widen a tolerance. Verdict:
VERDICT.md per item, commands.json, frame-census.json, the per-frame eye description for Tim, ranked findings.
