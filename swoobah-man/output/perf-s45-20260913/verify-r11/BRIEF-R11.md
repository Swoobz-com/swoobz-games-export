# S45 perf patch — verifier round 11 brief (2026-09-15)

HEAD 35e7a62a. UNCOMMITTED: js/xlplay.js md5 MUST be eaabec481f08fa5dd58f853121325ef9 at start (else STOP);
tools/s41/_probe-s44.mjs (M), tools/s45/cache-breakdown.mjs (M), tools/s45/_evict-cancel-test.mjs (DELETED),
tools/s45/_evict-cancel-r10.mjs + _probe-dispagree.mjs (new), REVISIT-BOUND.md. Delta r10→r11:
`optimization/diff/task-only-r11.diff` (33 hunks, sha256 8c2a82dc…, reverse-apply → 08b20f4b…). Full vs HEAD:
`diff/full-vs-head-r11.diff` sha256 4352ba30… (six files incl. the deletion). Builder write-up (read, do not trust):
`optimization/BUILD-LOG-R11.md`, `proof-r11/` (dispagree.json, boardtarget-final2-rep*.json, decodereject11.json,
calldump-*/callclass-*, rimstable-new-f.json, phonecensus-*, histogram-*, vis111-r1…r17, for-tim/, netidle-new.log).

## Verdict of record: verify-r10 FAIL 1 blocker 3 majors; design CONFIRMED (scratch path = clean reference at 0 over
1719 cells; HEAD's chain median worst 96 / max 255). Blocker = two kernels (strip vs cell, 281 cells ≥ 2, live 46/79
paints max |Δ| 10). Majors = terminal decode reject; rim resampled per frame; phone on the fractional path.

## Builder's round-11 claims (opus, sixth attempt)
1. ONE kernel `s41DispKernel` (:2047-2072); scratch :2066 and rim-scratch :2070 wrap it; `s41DispStrip` :2483 builds
   records by calling it per cell 1:1 (`s41DispDrawCopy` :2504). Gate walks EVERY cell through the product's own
   kernel via hooks `__s41DispScratch`/`__s41DispRimScratch`. Proof: 1356 body + 678 rim cells over 76 records /
   32 sheets, max 0 record-vs-kernel, 0 vs clean reference, 0 cells ≥ 2; live board 0/79 violations two loads (r10:
   46/79). New must-fail `?dispstrip=on` rebuilds round-10's way → RED at max 85/128 on 196/66 cells while the 12
   painted keys stay green (coverage point made executable). rounding/shotsync/demandstick RED.
2. Decode reject non-terminal (:2152-2166, :2136, :2345-2353), S41_DISP_DECODE_TRIES 3, last attempt hands to the ink
   proof. Injection: decodeRejected 18, oneShotQueued 0 at 13 samples, building 0, scratch/paint 1.0× (r10 stuck 31,
   7.2×). Without the ink-proof step it converged only to 4.6×.
3. Rim baked once per (sheet, width) through the same kernel (:2541, :2548, drain/warm), blit picks it :2653-2670,
   `s41LavaRim` :2712 draws bands as integer 1:1 sub-rects. Six ghost screen blits 6/6 exact 1:1 (HEAD 6/6 resampling);
   total drawImage 15-19 → 24-28 is entirely +9 resident-touch calls, not rim. lavabounce s38 5/0, s41 5/0, control
   RED on LB6 only. 60 walking frames: rim step 2.78 % / 2.71 % vs HEAD 2.95 % / 5.23 %. RIM KEPT AS BUILD CANVAS,
   not exported PNG (exporting it timed out `_qa-lavabounce --cast=s41` 3/3 by pushing past networkidle0).
4. Phone: measured the brief's option (body through the pad) phone-4x P95 13.0 vs HEAD 8.6 → REJECTED; shipped:
   uncacheable width = the blit IS the single resample into the integer rect; rim through the kernel once, bands 1:1.
   Phone census one paint: drawImage 30→24, resampling 30→16, fractional-dest 24→12, exact 1:1 0→8; records held 0
   both trees. Phone-4x P95 medians HEAD 10.3 vs NEW 13.5 (reps 14.9/10.4/13.5). Retreat = one line at :2658.
Minors: _evict-cancel-test.mjs deleted, -r10 GREEN + control + evictions-by-cause; cache-breakdown rim wait removed,
Table D PASS, projection 40.206 MB; _probe-s44 restated, GREEN, H purity 24/24 (declared deviation: built==builtEver
replaced by a monotone form because r8's LRU evicts during the probe); demandLeft restored; `cancelled` removed;
S41_DISP_KEYS 8→4, PREWARM 4→3 (rim bytes: 29.8 MB at KEYS 8 vs 13.4-15.9 now); per-size cyan 1.579 / violet 1.198 MB
vs Tim's < 1 MB (reported). Cell 111 17 reps: s38 12/12 0 px every rep, pin 17/17; s41 the same 12 ghost-only frames
as r10 (f88 1265/172 etc.), NO new frame; one rep adds 702 px max 24 at x1163-1191/y519-558 = the LIGHTS LAYER
warming (layerNew blits 21 vs 191), tree-independent (landed on HEAD in an earlier batch).
**NEW UNFIXED FINDING (builder residual 4): exact-width records CHURN — builtEver climbs ~7 records/s at 1x on an
IDLE board (netidle-new.log), each build = 40 kernel cells + full-strip ink proof + PNG export. Builder names it the
strongest candidate for the unattributed desktop-4x cost.** Also: 19 of ~125 records carry no rim at any moment
(decode race, "cost never a hole"); ghostpath disp-signature red on 4 keys (rim flag lands a paint later), raster
green 12/12 over 24 loads; `s41Resample` unproved-blank for LOOP records pre-existing; docblock :2633-2643 cites
JSONs the final re-run replaced; `_probe-s44` overwrote tracked output/live-s41/s44-probe/s44-probe.json (already
modified before; copy in proof-r11/tracked-artifacts-touched/).

## What round 11 must PROVE (default FAIL)
1. AGREEMENT over EVERY cell, your run: `tools/s45/_probe-dispagree.mjs` both casts → all body + rim cells max |Δ| ≤ 1
   (expect 0), record-vs-kernel AND record-vs-YOUR-OWN clean one-pass reference (do not trust the product's kernel as
   the reference: re-implement one Lanczos/high-quality drawImage 1:1 from the exact-width strip yourself, as in r10
   item 2); live board ≥ 79 targeted paints two loads 0 violations; all FOUR controls RED (dispstrip, rounding,
   shotsync, demandstick) and under `?dispstrip=on` confirm the 12 painted keys stay green (proves the old gate was
   blind and the new one is not).
2. THE CHURN (builder residual 4): on an IDLE board at 1x AND under real play at desktop-4x, count builtEver/s,
   evictBy{lru,stale,decode,other}/s, kernel cells/s, PNG exports/s for NEW vs HEAD over ≥ 60 s. Attribute: WHY does an
   idle board rebuild (width hop from camera drift? the r8 family sweep with RATIO=1 superseding on every 1-px change?
   KEYS 4 too small for the widths in play?). Then the desktop-4x histogram NEW vs HEAD s38 AND s41 ≥ 3 interleaved
   reps on a QUIET machine (MACHINE RULE: chrome.exe count, display Hz recorded; if the display is not 60 Hz say so and
   report our/vsync at the measured Hz). RULE whether the churn is the S45 P95 cost, and whether round 12 must fix it
   before commit (it is the builder's own candidate; do not let it slide as "noise" without attribution).
3. Cell 111 NEW vs HEAD ≥ 17 reps: s38 0 px every rep + pin every rep; s41 the same 12 ghost-only frames as r10 (mask
   the two ghost rects → 0 px outside on EVERY rep) — classify the lights-layer 702-px event: reproduce it on HEAD
   identical-pair, and if it is the path-light layer warming (boardxl.js layer adoption) say so and whether the S45
   light-layer rule (adopt only when the new slot holds) is being violated by the capture harness or by the product.
4. Decode reject: your own injection (≥ 18 rejections across ≥ 3 sheets): queue drains, building 0, scratch ratio ≤ 1.5×,
   S41_DISP_DECODE_TRIES honoured, the ink-proof hand-off on the last try does not cache a blank (dump the record after
   the third rejection). Also the 19-of-125 "no rim at any moment" decode race: measure how long a ghost draws without
   rim after load and after a width hop (frames), and whether the eye sees a rim pop (60-frame capture at a width hop).
5. Rim: your own 60-frame walking capture, per-frame rim ΔL* within ±15 % (flicker law), no pop at band boundaries;
   rim drawImage count per paint NEW vs HEAD (the +9 must be resident-touch calls and nothing else — verify by label);
   `_qa-lavabounce` s38 5/0 + s41 5/0 + control RED; the rim kept as build canvas: confirm B0 (1:1 canvas ≡ 1:1 PNG)
   holds on the rim cells in item 1.
6. Phone-4x: your own ≥ 3 interleaved reps NEW vs HEAD P95 (our/vsync), scratchBlits and kernel calls per paint, and
   the census (drawImage total / resampling / fractional / exact). Rule on the builder's choice (blit-is-the-resample)
   vs the retreat (one line at :2658): cost vs the agreement law on phone. The S45 "phone source 2.5×, one source for
   both platforms" answer — does the shipped path honour it?
7. Closed laws: budgetstall PLAYMS=250 both arms; ghostpath 24+24 raster 12/12 (explain the 4 red disp-signature keys:
   is "rim flag lands a paint later" a determinism hole on a captured frame?); s38 pin; cell 010 24/24; touch on/off
   0 px; warm 12/12 + give-up; forced throws 7 sites paintDepth 0/0/0 + composite/alpha/smoothing baseline (r10 verifier
   did NOT re-run these; you must); `?shotsync=on`/`?demandstick=on`/`?dispstrip=on` must-fails; `_evict-cancel-r10`
   GREEN + control + evictions-by-cause; `_probe-s44` GREEN + H purity 24/24 and a RULING on the declared deviation
   (built==builtEver → monotone form): is the new assertion still a must-fail against the r6 defect it was written for?
   `_qa-blink` 5/5, `_probe-ticks` 1.00 both casts, cache-breakdown Table D PASS ≤ 60 MiB, per-size table.
8. Gate integrity + tree: `git apply --check` of full-vs-head-r11.diff on a `git archive 35e7a62a` in %TEMP% (six files,
   deletion carries; delete the tree in finally); reverse-apply task-only-r11 → 08b20f4b…; no CRLF; node --check; the
   tracked output/live-s41/s44-probe/s44-probe.json state (was it modified before this round? `git diff --stat` it);
   docblock :2633-2643 citations vs the JSONs on disk.
9. Commit list: the builder proposes ONE commit "S45 perf 3-5/6" with the hunk list in BUILD-LOG-R11 + boundary 6
   amended (delete _evict-cancel-test, add -r10, cache-breakdown, _probe-s44) + _probe-dispagree INSIDE 3-5. If PASS,
   restate it exactly with every file. If FAIL, say which finding blocks and whether the rest could commit first.

## Rules
Read + run only. Write NOTHING under swoobah-man/ except verify-r11/primary/ and verify-r11/VERDICT.md; copy every
reused harness into verify-r11/primary/ and repoint output BEFORE running; never into verify-r7/8/9/10. No game-tree
copies under primary/. If you run the play gate: `git checkout -- output/xlplay/XLPLAY-*.png` after and delete its
control-*.txt. Hygiene, ports ≥ 5200, one server pair, gates sequential. Never widen a tolerance.
Verdict: VERDICT.md per item, commands.json, frame-census.json, the churn attribution table, ranked findings.
