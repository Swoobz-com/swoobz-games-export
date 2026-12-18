# S45 perf patch — verifier round 7 brief (2026-09-14)

Engine HEAD 01c3068a. Under test: the UNCOMMITTED working tree. `js/xlplay.js` md5 MUST be
27c284fe46fa193085ea5be633762eab at your start (print it; if it differs, STOP and report). `js/boardxl.js`,
`boardxl.html` unchanged since round 4. Round-6 → round-7 delta: `optimization/diff/task-only-r7.diff`
(sha256 b01848698d9abb9e8d850044cfd65b84f94b1e0f44cd12a0a900d2d4af6d6828; reverse-apply must give
637af74f7e7abf5421b352bbc7ba8a30). Full diff vs HEAD: `optimization/diff/full-vs-head-r7.diff`
(sha256 c9c01e05fcec6f2399b28744eff33d6e63a57f12db9ea8494a255952dcd59c4b).
Builder write-up (read, do not trust): `optimization/BUILD-LOG-R7.md`, `optimization/REVISIT-BOUND.md`,
proof under `optimization/proof-r7/`, `visual-r7-*`, `flake-identical-*`.

## Round-6 verdict of record: verify-r6/VERDICT.md — FAIL, both passes. Six findings, ranked:
(1) BLOCKER :1835 demanded-before-null evicts the painted bucket; (2) BLOCKER :3968/:3976 warm-up counts draws
not distinct sheets; (3) MAJOR blocker-3 revisit bound re-scoped to game clock (LRU ages on wall time; 64 ms
unreachable at 60 Hz with 4 quarters); (4) MAJOR pre-existing visible-actor throw residue (HEAD too);
(5) MINOR :3981 restore failure leaves destination-over; (6) MINOR :1757 dead max-used.

## Builder round-7 claims (opus tier; second attempt)
1 fixed at :1842 (`if (d.img) d.demanded = true`), readers :1756/:1778 re-checked; proof: survivor 11/11 at W1 vs
r6 control 11→0 via a real lookup (bucket change + 270 ms synchronous stall). 2 fixed: warm tracks a covered
set keyed by label, cursor over the sorted roster, 2-sweep give-up (:3938-3945, :3992, :4009, :4019-4023);
proof: 4 paints in one slot cover 12/12 (r6 control 3/12); real play 1x/4x warmCovered 12, warmSweeps 1.
3: TOUCH_PER_CADENCE 3→4, windows = ceil(sheets/batch), window advances on a per-touched-paint cursor;
desktop-4x game median 50.0 all 12 sheets, wall gaps >64 ms 15 of 2140 (r6: 832), wall P95 56.4 / P99 63.0,
15/15 residual misses are paint-cadence stalls not schedule; measured decode-LRU horizon 9.5 s at 4x / 54 s at
1x → REVISIT-BOUND.md says no hard wall-clock bound exists and the constant (keep 64 ms as batch-sizing target
vs re-derive ~450 ms) is a decision for you then Tim. 4 fixed :4017 (re-assert source-over + alpha 1 on restore
failure; r7 0 px vs r6 control 201675 px never recovering). 5: dead value removed, key set kept, one-shot
ranking keeps no demanded gate on purpose.
Closed laws re-measured by the builder: cell 010 24/24, s38 md5 3162…, touch ON vs OFF 24/24 in 2 of 3 runs,
cache 58.485 projected Table D PASS, s44 24/24, blink 5/0, ticks 1/frame, evict-cancel GREEN, histogram
desktop-4x P95 17.1 (P95 remains out of scope), spike firstDraw 0/0.

## THE BUILDER RESIDUAL THAT CHANGES THE QUESTION — you must rule on it
The 17-rep cell-111 law: 406/408 zero, 2 non-zero both s41-cam3750-f88 657 px max Δ 93. The builder then ran
the instrument on an IDENTICAL PAIR (r7 served on both ports): 283/288 zero, one 657-px frame and four ±1-LSB
frames; the r6 tree on an identical pair 284/288 with ±1 LSB on s38 too. Claim: the harness has a ~1-in-6 per-rep
flake INDEPENDENT of the code, the r6 18/18 was luck, the 657-px box is 29×31 px OUTSIDE both actor crops on
frames where the boardxl light-layer census varies per load, and "the criterion as written cannot be met by any
tree with this instrument". Evidence: visual-r7-fresh17/, flake-identical-new-r7/, flake-identical-r6ctl/.
This is the round-6 second-pass warning inverted (determinism is not absence; now: nondeterminism is not the
patch). Default stance: FAIL until YOU reproduce the identical-pair flake with YOUR OWN loop and rule where it lives.

## What round 7 must PROVE (default FAIL)
1. Identical-pair control, YOUR loop: serve the SAME working tree on two ports, cell 111, ≥17 reps. Record every
   non-zero frame (px, max |Δ|, bbox, cast, cam). Then HEAD-vs-HEAD identical pair, same loop, ≥17 reps. If both
   identical pairs flake at a similar rate with the same shapes, the flake is the instrument or the board light
   layer, NOT xlplay.js — rule so, and identify the layer (actor crop vs light layer vs full frame) by masking:
   re-diff the same captured frames with the light layer masked; if the residue vanishes, name the layer.
   If the r7 tree flakes and identical HEAD does NOT, the patch is still guilty.
2. Cell 111 NEW vs HEAD ≥17 reps in one loop, same census, classified against item 1 (a frame that also flakes
   identical-pair is instrument; a frame that only flakes NEW-vs-HEAD is the patch). s38 must stay byte-pinned
   (cam0 md5 3162599807729f39773c3412faac84f4) on EVERY rep — s38 is not covered by any instrument excuse.
3. Round-6 item 1 (demanded-before-null): reproduce the two-width scenario through the real lookup with your own
   harness, r7 vs the r6 tree as must-fail control; grep all `.demanded` readers and rule on :1778.
4. Warm-drain: pinned clock, 4 paints in one slot, `touch.labels`/warmCovered across paints: 12/12 distinct
   before warmRemaining reads 0; r6 control 3/12. Real play 1x and 4x warmCovered/warmSweeps. Probe the 2-sweep
   give-up: force one sheet undrawable and confirm warm terminates (the builder had no positive test).
5. Revisit gaps desktop-4x, all 12 sheets, game AND wall (median/max/P95/P99, count > 64 ms), your run. Then RULE
   on REVISIT-BOUND.md: is "no hard wall-clock bound; 64 ms stays a batch-sizing target; measured LRU horizon
   9.5 s at 4x" sound? How was decode-LRU eviction detected, and is that measurement valid? State what Tim must
   decide, in one sentence, or that nothing is left to decide.
6. Forced throws: restore-throw r7 0 px and recovers; save-throw, drawImage-throw, visible-actor-throw: paintDepth
   0/0/0; composite/alpha back to source-over/1 after each. Confirm nothing escapes touchResident.
7. touch ON vs OFF, cell 111, 24/24 0 px both casts, ≥3 runs (the builder reports 2 of 3 — find the third).
8. Cache: projection ≤ 60 MiB, Table D PASS, building/oneShotQueued/syncBuilds 0. Spike: firstDraw 0/0, cast max.
   `touch.maxMs` at 4x (builder: 136–142 ms load-time first decodes) — regression vs HEAD first-draw or not?
9. Gates sequential: _probe-s44 24/24, _qa-blink 5/5, _probe-ticks 1.00 both casts, _evict-cancel GREEN.
10. No CRLF, node --check both files, delta-only reverse-apply md5 637af74f… exact. No `performance.now` in any
    sheet-selection decision (grep the touch section and rule).

## Rules
Read + run only; write NOTHING under swoobah-man/ except output/perf-s45-20260913/verify-r7/primary/ and
verify-r7/VERDICT.md. Dev-server hygiene (kill only node PIDs pointing at swoobah-man; ports ≥ 5200; kill own PID
in finally). One server pair at a time; gates sequential from the game dir. Never widen a tolerance; if you rule
the instrument flaky, the s38 byte-pin still applies in full. Retain failed attempts.
Verdict: VERDICT.md per item PASS/FAIL, commands.json, frame-census.json with per-frame classification
(instrument / light layer / patch), the revisit table, the REVISIT-BOUND ruling, ranked blockers, file:line refs.
