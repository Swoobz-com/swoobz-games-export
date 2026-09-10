# S45 step 1 — frame-time histogram of 10 s of PLAY (boardxl.html), headed Chrome

Generated 2026-09-10T10:50:52.287Z by tools/s45/histogram.mjs. Frame time = rAF delta (performance.now() between consecutive requestAnimationFrame callbacks of the page's own loop), 10 s window after a 1 s warm-up, real round, seeded steering policy. "our" = wall time inside the rAF callback (update + paint). Gate: P95(rAF delta) <= 16.7 ms. 4x = CDP Emulation.setCPUThrottlingRate 4 applied before navigation, verified by a busy-loop ratio (>= 2.5 required, else INVALID). 1x = no throttle (ratio ~1 by construction).

Display refresh measured on about:blank at rate 1 (median rAF delta): 60 Hz — so a frame delta of ~16.67 ms is one vsync here; > 16.7 ms is the 60 Hz budget missed regardless of the monitor.

FRAME = delta between DISTINCT rAF timestamps (what the display shows). CALLBACK = delta between consecutive rAF callbacks (the page runs its tick more than once per display frame - see cb/vsync). GATE reads the FRAME P95: PASS <= 16.7; PASS* = 16.7 < P95 <= 17.5 (exactly one 60 Hz vsync plus timestamp jitter - a 60 Hz display cannot read lower); FAIL above.

| cell | rep | valid (throttle ratio) | frames | FRAME mean | FRAME P95 | P99 | max | >16.7 | >33.4 | cb/vsync (first2s->last2s) | callbacks | CB mean | CB P95 | our/frame mean / P95 | warm-up CB P95 (n cb) | pauses | restarts | GATE |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| desktop-1x-s38 | r1 | yes (1.01) | 598 | 16.69 | **17.1** | 17.1 | 33.1 | 217 | 0 | 1 (1->1) | 599 | 16.69 | 17.1 | 3.06 / 4.6 | 17.2 (58) | 0 | 0 | PASS* |
| desktop-1x-s38 | r2 | yes (0.99) | 596 | 16.72 | **17.1** | 17.2 | 33.4 | 225 | 0 | 2.21 (1.64->3) | 1322 | 7.57 | 14.7 | 7.95 / 12.9 | 17.2 (58) | 0 | 0 | PASS* |
| desktop-1x-s41 | r1 | yes (0.97) | 599 | 16.67 | **17.1** | 17.2 | 17.5 | 225 | 0 | 1 (1->1) | 600 | 16.67 | 17.1 | 1.93 / 2.5 | 17.1 (59) | 0 | 0 | PASS* |
| desktop-1x-s41 | r2 | yes (1.04) | 583 | 17.12 | **17.1** | 33.4 | 33.8 | 233 | 5 | 3.13 (1.99->4) | 1828 | 5.47 | 14.3 | 10.23 / 15.8 | 17.2 (60) | 0 | 0 | PASS* |
| desktop-1x-s41-dispoff | r1 | yes (1.02) | 581 | 17.18 | **17.2** | 33.5 | 49.8 | 220 | 8 | 2.95 (1.64->4.21) | 1719 | 5.83 | 12.4 | 10.25 / 14.9 | 17.1 (58) | 0 | 1 | PASS* |
| desktop-1x-s41-dispoff | r2 | yes (1) | 542 | 18.42 | **33.3** | 33.7 | 49.8 | 223 | 16 | 3.26 (1.78->5) | 1770 | 5.66 | 12.5 | 11.91 / 19.4 | 17.4 (58) | 0 | 0 | FAIL |
| desktop-4x-s38 | r1 | yes (3.91) | 540 | 18.49 | **33.3** | 33.7 | 99.6 | 252 | 21 | 1 (1->1) | 541 | 18.49 | 25.4 | 10.27 / 19.1 | 39.2 (46) | 0 | 0 | FAIL |
| desktop-4x-s38 | r2 | yes (4.06) | 422 | 23.66 | **49.7** | 66.4 | 100 | 270 | 67 | 1 (1->1) | 423 | 23.64 | 40.7 | 10.75 / 19.6 | 28.8 (49) | 0 | 0 | FAIL |
| desktop-4x-s41 | r1 | yes (4.4) | 457 | 21.81 | **33.7** | 66.7 | 149.9 | 255 | 51 | 1 (1->1) | 458 | 21.82 | 36.6 | 15.33 / 24.2 | 549.1 (5) | 0 | 0 | FAIL |
| desktop-4x-s41 | r2 | yes (4.14) | 534 | 18.7 | **33.4** | 33.7 | 133.5 | 244 | 29 | 1 (1->1) | 535 | 18.69 | 25.6 | 12.4 / 20.4 | 274.9 (13) | 0 | 0 | FAIL |
| desktop-4x-s41-dispoff | r1 | yes (5.9) | 492 | 20.32 | **33.5** | 50 | 166.5 | 263 | 32 | 1 (1->1) | 493 | 20.3 | 28.2 | 16.89 / 23.5 | 41.9 (35) | 0 | 0 | FAIL |
| desktop-4x-s41-dispoff | r2 | yes (4.18) | 429 | 23.27 | **33.7** | 50.4 | 183.2 | 248 | 60 | 1 (1->1) | 430 | 23.28 | 34.2 | 18.66 / 27.9 | 24.9 (52) | 0 | 0 | FAIL |
| phone-1x-s38 | r1 | yes (1) | 599 | 16.67 | **17.1** | 17.2 | 17.4 | 228 | 0 | 2.58 (1.65->3.73) | 1550 | 6.45 | 15.4 | 4.24 / 6.8 | 17.3 (59) | 0 | 0 | PASS* |
| phone-1x-s38 | r2 | yes (0.98) | 598 | 16.69 | **17** | 17.1 | 33.3 | 228 | 0 | 1.93 (1.64->2) | 1155 | 8.66 | 15.8 | 3.24 / 4.7 | 17.1 (58) | 0 | 0 | PASS* |
| phone-1x-s41 | r1 | yes (0.97) | 595 | 16.78 | **17.1** | 17.3 | 33.8 | 225 | 3 | 2.48 (1.6->3.23) | 1479 | 6.76 | 15.7 | 3.63 / 5.5 | 17.4 (58) | 0 | 0 | PASS* |
| phone-1x-s41 | r2 | yes (1.01) | 597 | 16.72 | **17.1** | 17.2 | 33.2 | 227 | 0 | 1.93 (1.65->2) | 1154 | 8.68 | 15.9 | 2.53 / 3.3 | 17.1 (57) | 0 | 0 | PASS* |
| phone-1x-s41-dispoff | r1 | yes (0.98) | 596 | 16.75 | **17.1** | 17.2 | 33.5 | 235 | 2 | 3.33 (1.99->4.74) | 1987 | 5.03 | 14.4 | 4.13 / 5.8 | 17.3 (58) | 0 | 0 | PASS* |
| phone-1x-s41-dispoff | r2 | yes (1.02) | 595 | 16.78 | **17.1** | 17.3 | 33.8 | 229 | 1 | 2.17 (1.25->3) | 1296 | 7.72 | 16.5 | 3.19 / 4.7 | 17.2 (56) | 0 | 0 | PASS* |
| phone-4x-s38 | r1 | yes (4.41) | 594 | 16.81 | **17.1** | 17.4 | 50.1 | 225 | 2 | 1 (1->1) | 595 | 16.8 | 17.2 | 5.13 / 7.3 | 18.5 (60) | 0 | 0 | PASS* |
| phone-4x-s38 | r2 | yes (4.25) | 589 | 16.95 | **17.1** | 17.4 | 133.5 | 244 | 2 | 1 (1->1) | 590 | 16.95 | 17.2 | 5.69 / 7.1 | 21.5 (59) | 0 | 0 | PASS* |
| phone-4x-s41 | r1 | yes (4.31) | 595 | 16.81 | **17.1** | 17.3 | 66.7 | 246 | 1 | 1 (1->1) | 596 | 16.81 | 17.1 | 5.23 / 6.8 | 18.8 (58) | 0 | 1 | PASS* |
| phone-4x-s41 | r2 | yes (4.11) | 593 | 16.78 | **17.1** | 17.4 | 50.4 | 229 | 2 | 1 (1->1) | 594 | 16.84 | 17.6 | 6.02 / 7.7 | 17.1 (60) | 0 | 0 | PASS* |
| phone-4x-s41-dispoff | r1 | yes (4.84) | 580 | 17.21 | **17.1** | 33.4 | 133 | 226 | 5 | 1 (1->1) | 581 | 17.21 | 17.9 | 6.58 / 9.4 | 17.3 (60) | 0 | 0 | PASS* |
| phone-4x-s41-dispoff | r2 | yes (3.89) | 589 | 16.92 | **17.1** | 33.3 | 66.2 | 252 | 4 | 1 (1->1) | 590 | 16.98 | 18.4 | 6.24 / 8.9 | 19.4 (59) | 0 | 0 | PASS* |

Verdict: at least one valid run has P95 > 16.7 ms -> by Tim's rule the DRAW LOOP is the work, no bake round (see LAYER-PROFILE.md).

## Per-run component times (ms PER CALLBACK inside the rAF callback; references wrapped at runtime, no game file edited)
| cell | rep | update mean/P95 | board draw mean/P95 | cast draw mean/P95 | our total mean/P95 | loop pauses (>250 ms gaps; at ms:gap) | cache MB before->after (s41) |
|---|---|---|---|---|---|---|---|
| desktop-1x-s38 | r1 | 0.02/0.1 | 1.76/2.3 | 1.23/2.6 | 3.06/4.6 | - | - |
| desktop-1x-s38 | r2 | 0.01/0.1 | 2.35/7.3 | 1.21/2.9 | 3.61/7.5 | - | - |
| desktop-1x-s41 | r1 | 0.01/0.1 | 1.72/2.3 | 0.15/0.3 | 1.93/2.5 | - | 54.6->70.77 |
| desktop-1x-s41 | r2 | 0.01/0.1 | 2.9/8.8 | 0.33/2.2 | 3.27/9 | - | 50.83->70.77 |
| desktop-1x-s41-dispoff | r1 | 0.01/0 | 1.97/6.1 | 1.46/3 | 3.47/6.6 | - | 0->0 |
| desktop-1x-s41-dispoff | r2 | 0/0 | 1.65/2.3 | 1.96/2.9 | 3.65/5.3 | - | 0->0 |
| desktop-4x-s38 | r1 | 0.07/0.3 | 6.19/8 | 3.77/11.5 | 10.27/19.1 | - | - |
| desktop-4x-s38 | r2 | 0.08/0.3 | 8/12.8 | 2.33/10.4 | 10.75/19.6 | - | - |
| desktop-4x-s41 | r1 | 0.12/0.4 | 6.97/9.6 | 7.96/14.8 | 15.31/24.2 | - | 35.05->70.77 |
| desktop-4x-s41 | r2 | 0.03/0.2 | 6.3/8.8 | 5.83/12.4 | 12.39/20.4 | - | 35.05->70.77 |
| desktop-4x-s41-dispoff | r1 | 0.05/0.2 | 6.57/9.2 | 10.01/14.1 | 16.89/23.5 | - | 0->0 |
| desktop-4x-s41-dispoff | r2 | 0.07/0.2 | 7.65/10.9 | 10.63/17.6 | 18.66/27.9 | - | 0->0 |
| phone-1x-s38 | r1 | 0.01/0.1 | 1.29/1.9 | 0.29/0.9 | 1.64/2.6 | - | - |
| phone-1x-s38 | r2 | 0.01/0.1 | 1.17/1.7 | 0.46/1 | 1.68/2.5 | - | - |
| phone-1x-s41 | r1 | 0.03/0.1 | 1.22/1.8 | 0.17/0.3 | 1.46/2.2 | - | 0->0 |
| phone-1x-s41 | r2 | 0.01/0.1 | 1.13/1.5 | 0.13/0.2 | 1.31/1.8 | - | 0->0 |
| phone-1x-s41-dispoff | r1 | 0.01/0 | 1.08/1.7 | 0.12/0.2 | 1.24/1.9 | - | 0->0 |
| phone-1x-s41-dispoff | r2 | 0.01/0.1 | 1.24/1.8 | 0.16/0.3 | 1.47/2.2 | - | 0->0 |
| phone-4x-s38 | r1 | 0.04/0.2 | 4.33/6 | 0.54/0.9 | 5.13/7.3 | - | - |
| phone-4x-s38 | r2 | 0.06/0.3 | 4.64/6 | 0.76/0.9 | 5.69/7.1 | - | - |
| phone-4x-s41 | r1 | 0.03/0.2 | 4.41/5.7 | 0.57/0.9 | 5.23/6.8 | - | 0->0 |
| phone-4x-s41 | r2 | 0.06/0.3 | 4.96/6.4 | 0.74/1.1 | 6.02/7.7 | - | 0->0 |
| phone-4x-s41-dispoff | r1 | 0.07/0.3 | 4.68/6.8 | 1.57/3.3 | 6.58/9.4 | - | 0->0 |
| phone-4x-s41-dispoff | r2 | 0.06/0.3 | 5.09/7.2 | 0.78/1.2 | 6.23/8.9 | - | 0->0 |

## Ticks (rAF callbacks) per display frame, per second from round start (second 0 = warm-up). 1.0 = one paint per frame.
| cell | rep | s0 | s1 | s2 | s3 | s4 | s5 | s6 | s7 | s8 | s9 | s10 | s11 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| desktop-1x-s38 | r1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| desktop-1x-s38 | r2 | 1 | 1.29 | 2 | 2 | 2 | 2 | 2 | 2 | 2.85 | 3 | 3 | 3.56 |
| desktop-1x-s41 | r1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| desktop-1x-s41 | r2 | 1 | 1.98 | 2 | 2.83 | 3 | 3 | 3 | 3.61 | 4 | 4 | 4 | 4 |
| desktop-1x-s41-dispoff | r1 | 1 | 1.28 | 2 | 2.63 | 3 | 3 | 3 | 3 | 3.34 | 4 | 4.45 | 5 |
| desktop-1x-s41-dispoff | r2 | 1 | 1.28 | 2.31 | 3 | 3 | 3 | 3 | 3.86 | 4.67 | 5 | 5 | 5 |
| desktop-4x-s38 | r1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| desktop-4x-s38 | r2 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| desktop-4x-s41 | r1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| desktop-4x-s41 | r2 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| desktop-4x-s41-dispoff | r1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| desktop-4x-s41-dispoff | r2 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| phone-1x-s38 | r1 | 1 | 1.3 | 2 | 2 | 2 | 2.05 | 3 | 3 | 3 | 3.48 | 4 | 4 |
| phone-1x-s38 | r2 | 1 | 1.28 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 |
| phone-1x-s41 | r1 | 1 | 1.22 | 2 | 2 | 2 | 2.15 | 3 | 3 | 3 | 3 | 3.47 | 4 |
| phone-1x-s41 | r2 | 1 | 1.3 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 |
| phone-1x-s41-dispoff | r1 | 1 | 1.28 | 2.74 | 3 | 3 | 3 | 3 | 3.73 | 4 | 4.5 | 5 | 5 |
| phone-1x-s41-dispoff | r2 | 1 | 1 | 1.5 | 2 | 2 | 2 | 2 | 2.23 | 3 | 3 | 3 | 3 |
| phone-4x-s38 | r1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| phone-4x-s38 | r2 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| phone-4x-s41 | r1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| phone-4x-s41 | r2 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| phone-4x-s41-dispoff | r1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| phone-4x-s41-dispoff | r2 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |

## Notes and caveats (S45 step 1 builder)

### Finding A — the page paints the board 2-5 times per display frame, and the count only grows
Every run records the rAF timestamp of every callback. Callbacks sharing one timestamp ran in the same display frame. The count of callbacks per vsync starts at 1 and steps up 1 -> 2 -> 3 -> 4 -> 5 during a 10 s round (smoke run desktop-1x-s38: steps at 1.46 s, 2.71 s, 5.61 s, 7.47 s; see `_smoke/desktop-1x-s38-r0.json` `callbacksPerVsync.first2s` 1.94 -> `last2s` 5). Each extra callback is a FULL `tick()` — `P.update(dt)` with a near-zero dt plus a complete `paint()` of the board.

Mechanism, read in `boardxl.html` lines 275-291 (not edited): `tick(ts)` sets `raf = 0` at entry, then runs `P.update(dt)`. Anything inside update that calls `needsPaint()` -> `sync()` (js/xlplay.js:2541 `REPAINT_ON` round events: commit / rope-drop / whole / relight / buster / cashout / bust / reset; also art `onload` callbacks) sees `!raf` and requests a rAF; `tick` then requests its own at the end. From then on two ticks run every frame, each re-requesting itself; every further in-tick `sync()` adds one more, permanently, until the loop stops entirely (`live()` false). The `sync()` guard `if (!raf)` is defeated because `raf` was zeroed one line before update.

Consequence for the numbers: the per-CALLBACK delta (what a naive rAF collector reports, and what the first pass of this matrix reported — archived in `_v1-callback-only/`) understates the frame time: at 1x desktop it showed P95 14-15.6 ms and 142-204 "Hz", while the FRAME (distinct-timestamp) P95 of the same kind of run is 33.4 ms with ~40 % of frames at 2 vsyncs. The table in SUMMARY.md therefore reports FRAME statistics and the gate is read on them; the callback statistics stay in the table as the second column pair.

This is a draw-loop defect in the page, not in the cast sheets, and it is the first thing to fix before any layer is optimised: ~55-70 % of all paint work at steady state is duplicate paints of the same frame. Fixing it changes no pixel of `?cast=s38` (same frame, painted once) but it is a game-file edit and is NOT done here.

### Finding B — the s41 display-cache build blocks the main thread at round start on 4x desktop
`desktop-4x-s41` runs show 2-4 main-thread gaps of 330-1030 ms inside the first 3.5 s of the round (`loopPauses` in the JSON; cache 34 MB -> 70.8 MB during the round). Real, one-off per page, and excluded from the histogram as "pauses" — but on a mid-range phone proxy it is 2-3 s of stutter at the start of every fresh page load. `&disp=off` has no such gaps (cache 0 MB).

### Caveats
- Another Chrome (20-32 `chrome.exe` processes, not launched by this tool) was running on the machine throughout; count per run is in each JSON as `chromeExeBeforeLaunch`. It was not killed. Repeats differ by up to 2x on the 4x desktop cells (e.g. r1 vs r2), so treat the 4x numbers as a range, not a point.
- 4x throttle ratios measured 3.59-5.51 (busy loop on about:blank before navigation); all >= 2.5, all runs valid. Rate-1 cells measure 0.95-1.05 by construction. The `throttleCheckAfter` field repeats the busy loop in the game page after the run.
- The display is 60 Hz (median idle rAF delta 16.7 ms). A FRAME P95 of 16.7-17.5 is one vsync plus timestamp jitter and is marked PASS*; a 60 Hz display cannot read lower.
- Round ends: the seeded policy restarted a round in a few runs (`restarts` column, `roundEndsAtMs` in JSON); the collector kept running across the restart. Between-round loop stops longer than 250 ms would appear as pauses; none did on desktop 1x.
- The steering policy is seeded (LCG 20260910) but the round itself uses the game's own RNG and the wall clock, so s38 and s41 runs walk the same first squares but not an identical route; equal seeds make the policy comparable, not the frames.
- "our" time = wall ms inside the rAF callback, measured by wrapping `window.requestAnimationFrame` plus `SwoobahXLPlay.update`, `SwoobahBoardXL.draw`, `SwoobahXLPlay.draw` at runtime in the page (no game file edited). `renderHud()` and `M.beforeDraw()` are page-internal and fall in the remainder (our - update - boardDraw - castDraw). Compositor/raster time after the callback is NOT in "our"; it is in the frame delta.
- Frames of the first 1000 ms after `roundRunning()` are the warm-up and are excluded; their per-callback stats are in `warmupBurst`.

### Finding C — where the paint time goes (LAYER-PROFILE-desktop-4x-s38.md, LAYER-PROFILE-phone-4x-s41.md; read-only)
Read the PER-CALLBACK columns of the A/B tables (our/callback, board draw, cast draw): the frame-level columns are confounded because the ticks-per-vsync count differs between variants (Finding A).
- desktop-4x-s38: base our/callback 19.6 ms = board draw 8.1 + cast draw 11.1. `__lavaBounceOff(true)` alone drops cast draw 11.1 -> 0.9 ms (the S37 `drawLavaBounce` band pass in js/xlplay.js:3958 on every drawn sprite: per band a clip + drawImage of the pre-baked warm copy, under save/restore); `__layersOff(true)` (which also suppresses it, plus contact shadows) drops it to 0.35. `__ghostsVisible(false)` does NOT reduce cast draw (9.6) - the bounce cost is on the thief/warden path, not the ghosts. Board draw stays 6.5-8.5 ms whatever is toggled: the pellet field (`pellet`, `pelletShadowSprite`, `pelletSprite`, `pelletRise`, `pathLight`, `cellSize`, `unitToCanvas` in js/boardxl.js) is the fixed S38 floor. CDP self-time: drawImage 21 %, `restore` 14 % + `save` 8 % (a save/restore pair per small blit), (program) 38 %, idle 0.4 % - the main thread is saturated at 4x.
- phone-4x-s41: base our/callback 6.35 ms = board draw 5.3 + cast draw 0.8; no toggle changes it materially (lavaBounceOff 5.2, layersOff 5.1). The phone's cost is the board draw at DPR 2.625 plus compositing the 1081x2401 canvas, multiplied by 2-6 ticks per vsync; the s41 cast draw is negligible (0.8 ms) and `&disp=off` is not different at frame level.
- Ordering for the draw-loop step (measurement only, nothing changed): (1) one tick per display frame in boardxl.html - removes 50-80 % of all paint work everywhere; (2) the S38 lava-bounce band pass on the thief/warden (~10 ms per paint at 4x desktop); (3) the pellet field's per-pellet save/restore + drawImage count (board draw floor 5-8 ms at 4x on both platforms). Any change to (2) or (3) must keep `?cast=s38` byte-identical; (1) changes no pixel.

