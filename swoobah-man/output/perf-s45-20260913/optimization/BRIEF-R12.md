# S45 perf patch — builder round 12 brief (2026-09-15) — THE CHURN

HEAD 54c74e25 (boundary 6 amended + cache-breakdown committed). Uncommitted: js/xlplay.js md5 MUST be
eaabec481f08fa5dd58f853121325ef9 at start (else STOP); tools/s41/_probe-s44.mjs (M), tools/s45/_probe-dispagree.mjs
(new), REVISIT-BOUND.md. Escalation: SEVENTH attempt on the s41 display-cache class, `opus` tier, stated. Bounded to
THREE findings; the pixel law is CLOSED and must not move.

## Verdict of record: verify-r11/VERDICT.md — FAIL 1 blocker 2 majors. CLOSED FOR GOOD (do not touch): agreement over
every body + rim cell max |Δ| 0 against the verifier's own reference (1350+702 cells, 81 records, 40 sheets); live
board 0/79 two loads; four controls RED and the old 12-key blindness executable under ?dispstrip=on; s41 delta the
same 12 ghost-only frames deterministic 17/17; s38 0 px + pin 17/17; rim stable (2.67–3.16 % vs HEAD 2.63/9.79),
lavabounce 5/0 both casts; phone path KEPT (NEW 8.5 vs HEAD 9.0 median; the builder's +3 ms did not reproduce);
forced throws 7 sites 0/0/0; all committed gates green.

## THE BLOCKER — the churn IS the desktop-4x P95 cost (quiet machine, chrome.exe 0, 181.82 Hz, interleaved)
Idle board 1x, 55 s: HEAD 0.40 builds/s · r10 tree 4.46 · r11 code at KEYS 8/PREWARM 4 4.43 (ink proofs 7.39/s, the
rim strip's second getImageData) · r11 SHIPPED at 4/3 **7.19 builds/s, 12.90 proofs/s, 0.43 Mpx/s read-back, evict
lru 314 / stale 77**. Desktop-4x s41: NEW P95 19.05 [13.7 … 39.9], 3 of 6 reps over 16.7, vs HEAD 14.5, 0 of 6;
castDraw P95 11.95 vs 8.95; s38 (patch inert) 15.6 vs 14.7. The same tree with the churn halved lands at 15.7.
Ruling: fix the churn BEFORE commit — and NOT by restoring KEYS 8 (13.4 → 28 MB, still 11× HEAD): **make a 1-px width
hop stop costing a 40-cell rebuild.**
Attribution (verifier + second pass): exact-width records + camera drift/walk moving cw by 1 px across the 16 integer
widths a figure spans on the plate (:1622 note) + LRU cap 4 fed by 3 prewarm widths/scan (:1642-1643) → LRU drop at
:2386 → rebuild = 40 kernel cells + full-strip ink proof + PNG export + rim strip 40 cells + second getImageData.

FIX DIRECTION (pick by measurement, state why; the law "no resample at blit, cached == direct ≤ 1 LSB every cell"
is inviolable):
  (a) Build LAZILY per CELL, not per strip: a record is a strip of cells that fill on demand (kernel cell i when
      cell i is first asked), so a width hop costs ONE kernel cell (the frame being drawn) not 40, the ink proof is
      per cell (or dropped for cells the kernel produced — the kernel's own drawImage on a decoded source cannot
      be blank; keep the proof only where the source may be undecoded), and the PNG export goes (keep the record as
      its build canvas — term B0 already proved 1:1 canvas ≡ 1:1 PNG; that also removes the export churn that
      pushed past networkidle0 in r11). Rim strip likewise per cell.
  (b) Width QUANTISATION WITHOUT resample: snap the DRAW size to the record width when |cw − record.cw| ≤ 1 px
      (draw the 36-px record at 36 into a 36-px rect even when geometry says 35 or 37). One pixel of figure size is
      below the S46 per-frame-step law (< 0.5 % of figure height ≈ 0.6 px at 130 px) — but it MOVES the s41 raster
      on those frames (cell 111 delta will change) and Tim has not yet approved the current delta; so (b) only with
      the before/after crops and a stated pixel-size argument.
  (c) Both.
Whatever you pick: PASS = idle board 1x 60 s builds/s ≤ 1.0 (HEAD 0.40) AND ink proofs/s ≤ builds/s AND read-back
≤ 0.05 Mpx/s; desktop-4x s41 quiet-machine P95 ≤ HEAD's within noise over ≥ 3 interleaved reps (report the display
Hz and our/vsync); cache ≤ 60 MiB Table D PASS; agreement all cells 0 STILL (rerun the full gate); s38 pin every rep;
cell 111 s41 delta = the SAME 12 frames as r10/r11 unless you chose (b), in which case the new delta table + crops.

## MAJOR 2 — `js/xlplay.js:2345-2352` dead-decode path leaks one `building` claim per dead sheet forever (proved: 6
dead sheets → building 6 and static; control 0), because :2351 returns before :2366 and s41DispDrop (:1898) only
releases while the record is still queued. FIX: release the claimed one-shot's building on the dead path (and on
every early return of the sync build); s41DispDrop must release for a CLAIMED one-shot too. PASS = the verifier's
injection (ink-less sheet, 3 rejections + LIT_RETRIES): building 0 after quiesce, rec.dispDecodeDead, no record for
that width. Also give the RIM decode the same bounded retry + hand-off as the body (:2541-2547) so one rim rejection
does not mean rim-scratch per frame forever; and guard s41DispLandRim at :2356 (a rim-strip throw must not re-queue a
landed body).

## MAJOR 3 — `tools/s41/_probe-s44.mjs` H: the restatement no longer bounds builds from above (GREEN with builtEver
58→96 and lazyBuilt 7 = blind to the churn). FIX: assert the builtEver DELTA over the probe (an upper bound derived
from the states it paints), not net `built`. Must go RED on the r11 churn and GREEN on your fix — show both runs.

## MINORS: docblocks :1550-1553 / :1560-1561 state a law the phone path breaks — rewrite to say exactly which draws
resample on phone (the body blit is the single resample on an uncacheable width; the rim goes through the kernel);
:2633-2643 cites JSONs that now say something else — re-point; `_probe-dispagree` phone arm: `__s41DispOff` changes
0 px on phone (coverage 0 cells) — add a phone arm that compares the raw phone body cell against the kernel scratch
for the same cell and REPORTS max |Δ| (not gated ≤ 1: the phone body is a screen-ctx resample by decision; gate it
at a stated bound after measuring); per-size cyan 1.579 / violet 1.198 MB vs Tim's 1 MB — report what (a) does to it.

## Laws
No wall time in any selection. s38 pinned every rep (no display cache on s38). Agreement ≤ 1 LSB every cell both
arms both casts rim included — RERUN THE FULL GATE. Cache ≤ 60 MiB. paintDepth 0/0/0. Edit ONLY js/xlplay.js,
tools/s41/_probe-s44.mjs, tools/s45/_probe-dispagree.mjs, REVISIT-BOUND.md. Never commit. Proof under
optimization/proof-r12/ only; the play gate writes into output/xlplay/ → git checkout the PNGs + delete control-*.txt
after; `_probe-s44` overwrites output/live-s41/s44-probe/s44-probe.json → restore it after. One server, ports ≥ 5200,
hygiene, kill own PID, gates sequential. QUIET MACHINE for any timing run (HANDOFF 🟥 S45 §2 MACHINE RULE).

## Deliverables
`diff/task-only-r12.diff` (sha256; reverse-apply → eaabec48…), `diff/full-vs-head-r12.diff` from the repo root
against 54c74e25 (xlplay + _probe-s44 + _probe-dispagree + REVISIT-BOUND), final md5, `BUILD-LOG-R12.md`, proof-r12/:
churn table (HEAD / r11 / r12, idle 1x 60 s + desktop-4x play), quiet-machine histogram ≥ 3 interleaved reps s38+s41,
agreement all cells, dead-decode injection, rim-reject injection, _probe-s44 RED-on-r11 / GREEN-on-r12, cell 111
17 reps s38+s41 (+ crops if the delta moved), cache-breakdown, forced throws, blink, ticks, lavabounce both,
evict-cancel-r10, ghostpath 24+24. The ONE-commit hunk list for "S45 perf 3-5/6" + `_probe-dispagree` inside it +
`_probe-s44` as its own commit.
