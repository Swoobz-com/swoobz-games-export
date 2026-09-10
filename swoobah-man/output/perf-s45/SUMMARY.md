# S45 step 1 — frame-time histogram of 10 s of PLAY (boardxl.html), headed Chrome

Generated 2026-09-10T12:38:20.146Z by tools/s45/histogram.mjs. Frame time = rAF delta (performance.now() between consecutive requestAnimationFrame callbacks of the page's own loop), 10 s window after a 1 s warm-up, real round, seeded steering policy. "our" = wall time inside the rAF callback (update + paint). Gate: P95(rAF delta) <= 16.7 ms. 4x = CDP Emulation.setCPUThrottlingRate 4 applied before navigation, verified by a busy-loop ratio (>= 2.5 required, else INVALID). 1x = no throttle (ratio ~1 by construction).

Display refresh measured on about:blank at rate 1 (median rAF delta): 60 Hz — so a frame delta of ~16.67 ms is one vsync here; > 16.7 ms is the 60 Hz budget missed regardless of the monitor.

FRAME = delta between DISTINCT rAF timestamps (what the display shows). CALLBACK = delta between consecutive rAF callbacks (the page runs its tick more than once per display frame - see cb/vsync). GATE reads the FRAME P95: PASS <= 16.7; PASS* = 16.7 < P95 <= 17.5 (exactly one 60 Hz vsync plus timestamp jitter - a 60 Hz display cannot read lower); FAIL above.

| cell | rep | valid (throttle ratio) | frames | FRAME mean | FRAME P95 | P99 | max | >16.7 | >33.4 | cb/vsync (first2s->last2s) | callbacks | CB mean | CB P95 | our/frame mean / P95 | warm-up CB P95 (n cb) | pauses | restarts | lights-layer rebuilds in window (ms mean/max) | GATE |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| desktop-1x-s38 | r1 | yes (1.02) | 598 | 16.69 | **17.1** | 17.2 | 33.2 | 212 | 0 | 1 (1->1) | 599 | 16.69 | 17.1 | 2.62 / 3.9 | 17 (59) | 0 | 0 | 36 (0.52/0.9) · layer, 48 builds / 1 direct frames total | PASS* |
| desktop-1x-s38 | r2 | yes (1.02) | 598 | 16.69 | **17.1** | 17.2 | 33.1 | 222 | 0 | 1 (1->1) | 599 | 16.69 | 17.1 | 3.12 / 4.5 | 17.1 (59) | 0 | 0 | 36 (0.59/1) · layer, 47 builds / 1 direct frames total | PASS* |
| desktop-1x-s41 | r1 | yes (1.01) | 598 | 16.69 | **17.1** | 17.2 | 32.9 | 217 | 0 | 1 (1->1) | 599 | 16.69 | 17.1 | 2.74 / 4.1 | 17.1 (58) | 0 | 0 | 44 (0.58/1.2) · layer, 54 builds / 1 direct frames total | PASS* |
| desktop-1x-s41 | r2 | yes (0.96) | 593 | 16.84 | **17.1** | 33 | 33.4 | 238 | 0 | 1 (1->1) | 594 | 16.83 | 17.1 | 3.22 / 4.5 | 17.1 (58) | 0 | 0 | 43 (0.63/1.3) · layer, 56 builds / 1 direct frames total | PASS* |
| desktop-1x-s41-dispoff | r1 | yes (1.02) | 599 | 16.67 | **17.1** | 17.2 | 17.4 | 215 | 0 | 1 (1->1) | 600 | 16.67 | 17.1 | 2.55 / 3.6 | 17.2 (59) | 0 | 0 | 40 (0.51/0.8) · layer, 49 builds / 1 direct frames total | PASS* |
| desktop-1x-s41-dispoff | r2 | yes (1.04) | 599 | 16.67 | **17.1** | 17.3 | 17.8 | 218 | 0 | 1 (1->1) | 600 | 16.67 | 17.1 | 2.83 / 4.2 | 17.1 (58) | 0 | 0 | 39 (0.61/1.2) · layer, 50 builds / 1 direct frames total | PASS* |
| desktop-4x-s38 | r1 | yes (4.24) | 581 | 17.18 | **17.1** | 49.5 | 66.7 | 231 | 7 | 1 (1->1) | 582 | 17.18 | 19.4 | 9.14 / 14.6 | 21.9 (61) | 0 | 1 | 45 (2.08/3.1) · layer, 60 builds / 1 direct frames total | PASS* |
| desktop-4x-s38 | r2 | yes (4.33) | 580 | 17.24 | **17.1** | 33.1 | 133.8 | 233 | 4 | 1 (1->1) | 581 | 17.22 | 19.2 | 10.09 / 14.9 | 23.2 (60) | 0 | 0 | 45 (2.03/3.1) · layer, 59 builds / 1 direct frames total | PASS* |
| desktop-4x-s41 | r1 | yes (4.18) | 565 | 17.73 | **17.1** | 50.2 | 66.8 | 231 | 14 | 1 (1->1) | 566 | 17.74 | 25.1 | 11.6 / 18.1 | 68.9 (42) | 0 | 0 | 45 (2.47/19.7) · layer, 61 builds / 1 direct frames total | PASS* |
| desktop-4x-s41 | r2 | yes (4.19) | 528 | 18.88 | **33.5** | 50 | 182.9 | 244 | 29 | 1 (1->1) | 529 | 18.88 | 30.2 | 14.17 / 24.1 | 24 (59) | 0 | 0 | 46 (2.64/7) · layer, 63 builds / 1 direct frames total | FAIL |
| desktop-4x-s41 | r3 | yes (4.62) | 583 | 17.12 | **17.1** | 33.2 | 83.5 | 235 | 4 | 1 (1->1) | 584 | 17.12 | 20.2 | 11.76 / 16.9 | 21.6 (60) | 0 | 0 | 46 (2.28/3.5) · layer, 64 builds / 1 direct frames total | PASS* |
| desktop-4x-s41 | r4 | yes (4.3) | 539 | 18.46 | **33.3** | 33.7 | 83.5 | 246 | 23 | 1 (1->1) | 540 | 18.47 | 28.9 | 13.77 / 23 | 26.1 (56) | 0 | 0 | 35 (2.54/4) · layer, 60 builds / 1 direct frames total | FAIL |
| desktop-4x-s41 | r5 | yes (4.27) | 588 | 16.98 | **17.1** | 33.1 | 66.9 | 213 | 3 | 1 (1->1) | 589 | 16.98 | 21.1 | 9.76 / 13.6 | 20.6 (61) | 0 | 0 | 29 (1.84/2.3) · rebuild-frame board excess 6.41/12.8, arrival-frame 6.41/12.8, uploadInFrame 0 · layer, 46 builds / 47 direct frames total | PASS* |
| desktop-4x-s41-dispoff | r1 | yes (4.18) | 574 | 17.36 | **17.1** | 34.1 | 67.1 | 236 | 8 | 1 (1->1) | 575 | 17.38 | 22.4 | 11.76 / 17.9 | 25 (59) | 0 | 0 | 36 (2.11/3.8) · layer, 52 builds / 1 direct frames total | PASS* |
| desktop-4x-s41-dispoff | r2 | yes (4.31) | 570 | 17.51 | **17.1** | 33.7 | 150.3 | 241 | 6 | 1 (1->1) | 571 | 17.51 | 21.1 | 11.16 / 16.6 | 27.2 (56) | 0 | 0 | 35 (2.23/4.3) · layer, 54 builds / 1 direct frames total | PASS* |
| phone-1x-s38 | r1 | yes (0.98) | 596 | 16.75 | **17.1** | 17.2 | 33.2 | 225 | 0 | 1 (1->1) | 597 | 16.75 | 17.1 | 1.71 / 2.3 | 17.1 (59) | 0 | 0 | 0 · layer, 0 builds / 723 direct frames total | PASS* |
| phone-1x-s38 | r2 | yes (1.01) | 598 | 16.69 | **17.1** | 17.2 | 33.3 | 217 | 0 | 1 (1->1) | 599 | 16.69 | 17.1 | 1.45 / 2.1 | 17.1 (58) | 0 | 0 | 0 · layer, 0 builds / 722 direct frames total | PASS* |
| phone-1x-s41 | r1 | yes (0.98) | 599 | 16.67 | **17.1** | 17.3 | 17.7 | 223 | 0 | 1 (1->1) | 600 | 16.67 | 17.1 | 1.59 / 2.3 | 17.1 (58) | 0 | 0 | 0 · layer, 0 builds / 729 direct frames total | PASS* |
| phone-1x-s41 | r2 | yes (0.98) | 598 | 16.69 | **17.1** | 17.2 | 33.5 | 209 | 1 | 1 (1->1) | 599 | 16.69 | 17.1 | 1.91 / 2.8 | 17.1 (58) | 0 | 0 | 0 · layer, 0 builds / 731 direct frames total | PASS* |
| phone-1x-s41-dispoff | r1 | yes (1) | 597 | 16.72 | **17.1** | 17.2 | 33.4 | 222 | 1 | 1 (1->1) | 598 | 16.72 | 17.1 | 1.29 / 1.8 | 17.2 (58) | 0 | 0 | 0 · layer, 0 builds / 726 direct frames total | PASS* |
| phone-1x-s41-dispoff | r2 | yes (1) | 599 | 16.67 | **17.1** | 17.2 | 17.3 | 205 | 0 | 1 (1->1) | 600 | 16.67 | 17.1 | 1.56 / 2.3 | 17.1 (59) | 0 | 0 | 0 · layer, 0 builds / 730 direct frames total | PASS* |
| phone-4x-s38 | r1 | yes (4.36) | 593 | 16.84 | **17.1** | 17.2 | 66.5 | 232 | 2 | 1 (1->1) | 594 | 16.83 | 17.2 | 4.93 / 6 | 19.1 (60) | 0 | 0 | 0 · layer, 0 builds / 725 direct frames total | PASS* |
| phone-4x-s38 | r2 | yes (4.27) | 595 | 16.78 | **17.1** | 17.2 | 50.1 | 232 | 1 | 1 (1->1) | 596 | 16.78 | 17.1 | 5.14 / 6.8 | 17.8 (60) | 0 | 0 | 0 · layer, 0 builds / 730 direct frames total | PASS* |
| phone-4x-s41 | r1 | yes (4.25) | 596 | 16.75 | **17.1** | 17.2 | 50 | 244 | 2 | 1 (1->1) | 597 | 16.75 | 17.3 | 5.68 / 7.4 | 20.5 (60) | 0 | 0 | 0 · layer, 0 builds / 731 direct frames total | PASS* |
| phone-4x-s41 | r2 | yes (4.22) | 590 | 16.92 | **17.1** | 17.5 | 66.9 | 236 | 4 | 1 (1->1) | 591 | 16.92 | 17.5 | 5.14 / 7 | 17 (60) | 0 | 1 | 0 · layer, 0 builds / 726 direct frames total | PASS* |
| phone-4x-s41-dispoff | r1 | yes (4.29) | 597 | 16.72 | **17.1** | 17.2 | 50.1 | 254 | 1 | 1 (1->1) | 598 | 16.72 | 17.2 | 5.2 / 6.4 | 17.4 (60) | 0 | 0 | 0 · layer, 0 builds / 732 direct frames total | PASS* |
| phone-4x-s41-dispoff | r2 | yes (4.06) | 586 | 17.04 | **17.1** | 33.2 | 83.2 | 252 | 5 | 1 (1->1) | 587 | 17.04 | 17.7 | 5.81 / 8.8 | 17.4 (60) | 0 | 0 | 0 · layer, 0 builds / 722 direct frames total | PASS* |

Verdict: at least one valid run has P95 > 16.7 ms -> by Tim's rule the DRAW LOOP is the work, no bake round (see LAYER-PROFILE.md).

## Per-run component times (ms PER CALLBACK inside the rAF callback; references wrapped at runtime, no game file edited)
| cell | rep | update mean/P95 | board draw mean/P95 | cast draw mean/P95 | our total mean/P95 | loop pauses (>250 ms gaps; at ms:gap) | cache MB before->after (s41) |
|---|---|---|---|---|---|---|---|
| desktop-1x-s38 | r1 | 0.02/0.1 | 1.2/2 | 1.35/2.2 | 2.62/3.9 | - | - |
| desktop-1x-s38 | r2 | 0.02/0.1 | 1.38/2.3 | 1.66/2.4 | 3.12/4.5 | - | - |
| desktop-1x-s41 | r1 | 0.01/0.1 | 1.26/2.2 | 1.42/2.2 | 2.74/4.1 | - | 19.11->19.35 |
| desktop-1x-s41 | r2 | 0.01/0.1 | 1.45/2.4 | 1.68/2.6 | 3.22/4.5 | - | 19.11->19.33 |
| desktop-1x-s41-dispoff | r1 | 0.01/0.1 | 1.15/1.9 | 1.35/1.9 | 2.55/3.6 | - | 0->0 |
| desktop-1x-s41-dispoff | r2 | 0.01/0.1 | 1.35/2.3 | 1.4/2.1 | 2.83/4.2 | - | 0->0 |
| desktop-4x-s38 | r1 | 0.06/0.3 | 4.83/8.3 | 4.05/7.6 | 9.14/14.6 | - | - |
| desktop-4x-s38 | r2 | 0.08/0.4 | 4.7/8.4 | 5.11/8.2 | 10.09/14.9 | - | - |
| desktop-4x-s41 | r1 | 0.04/0.2 | 5.32/9.5 | 6/10 | 11.6/18.1 | - | 19.11->19.36 |
| desktop-4x-s41 | r2 | 0.07/0.3 | 6.01/11.7 | 7.83/13 | 14.18/24.1 | - | 19.11->19.34 |
| desktop-4x-s41 | r3 | 0.03/0.2 | 5.07/8.9 | 6.44/9.4 | 11.76/16.9 | - | 19.11->19.34 |
| desktop-4x-s41 | r4 | 0.03/0.2 | 5.86/10.2 | 7.61/14.3 | 13.8/23 | - | 19.61->20.77 |
| desktop-4x-s41 | r5 | 0.03/0.2 | 4.36/8.8 | 5.19/8.3 | 9.76/13.6 | - | 19.61->20.77 |
| desktop-4x-s41-dispoff | r1 | 0.05/0.3 | 4.87/8.7 | 6.57/10.1 | 11.76/17.9 | - | 0->0 |
| desktop-4x-s41-dispoff | r2 | 0.06/0.3 | 4.9/8.1 | 5.99/9.2 | 11.16/16.6 | - | 0->0 |
| phone-1x-s38 | r1 | 0.02/0.1 | 1.28/1.8 | 0.34/0.8 | 1.71/2.3 | - | - |
| phone-1x-s38 | r2 | 0.01/0.1 | 1.25/1.8 | 0.13/0.3 | 1.45/2.1 | - | - |
| phone-1x-s41 | r1 | 0.03/0.1 | 1.3/1.9 | 0.18/0.3 | 1.59/2.3 | - | 0->0 |
| phone-1x-s41 | r2 | 0.02/0.1 | 1.36/2 | 0.44/1.1 | 1.9/2.8 | - | 0->0 |
| phone-1x-s41-dispoff | r1 | 0.01/0.1 | 1.1/1.6 | 0.13/0.2 | 1.29/1.8 | - | 0->0 |
| phone-1x-s41-dispoff | r2 | 0.02/0.1 | 1.29/1.9 | 0.17/0.3 | 1.55/2.3 | - | 0->0 |
| phone-4x-s38 | r1 | 0.04/0.2 | 4.15/5.1 | 0.53/0.9 | 4.93/6 | - | - |
| phone-4x-s38 | r2 | 0.05/0.3 | 4.3/5.7 | 0.55/0.9 | 5.14/6.8 | - | - |
| phone-4x-s41 | r1 | 0.05/0.2 | 4.73/6.1 | 0.65/1 | 5.68/7.4 | - | 0->0 |
| phone-4x-s41 | r2 | 0.06/0.3 | 4.2/5.7 | 0.65/1.1 | 5.14/7 | - | 0->0 |
| phone-4x-s41-dispoff | r1 | 0.04/0.3 | 4.38/5.3 | 0.55/0.8 | 5.21/6.4 | - | 0->0 |
| phone-4x-s41-dispoff | r2 | 0.06/0.3 | 4.79/7.2 | 0.68/1.2 | 5.81/8.8 | - | 0->0 |

## Ticks (rAF callbacks) per display frame, per second from round start (second 0 = warm-up). 1.0 = one paint per frame.
| cell | rep | s0 | s1 | s2 | s3 | s4 | s5 | s6 | s7 | s8 | s9 | s10 | s11 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| desktop-1x-s38 | r1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| desktop-1x-s38 | r2 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| desktop-1x-s41 | r1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| desktop-1x-s41 | r2 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| desktop-1x-s41-dispoff | r1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| desktop-1x-s41-dispoff | r2 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| desktop-4x-s38 | r1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| desktop-4x-s38 | r2 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| desktop-4x-s41 | r1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| desktop-4x-s41 | r2 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| desktop-4x-s41 | r3 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| desktop-4x-s41 | r4 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| desktop-4x-s41 | r5 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| desktop-4x-s41-dispoff | r1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| desktop-4x-s41-dispoff | r2 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| phone-1x-s38 | r1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| phone-1x-s38 | r2 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| phone-1x-s41 | r1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| phone-1x-s41 | r2 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| phone-1x-s41-dispoff | r1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| phone-1x-s41-dispoff | r2 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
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

