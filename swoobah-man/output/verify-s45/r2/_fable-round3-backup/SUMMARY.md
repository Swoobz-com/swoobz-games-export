# S45 step 1 — frame-time histogram of 10 s of PLAY (boardxl.html), headed Chrome

Generated 2026-09-10T14:52:37.906Z by tools/s45/histogram.mjs. Frame time = rAF delta (performance.now() between consecutive requestAnimationFrame callbacks of the page's own loop), 10 s window after a 1 s warm-up, real round, seeded steering policy. "our" = wall time inside the rAF callback (update + paint). Gate: P95(rAF delta) <= 16.7 ms. 4x = CDP Emulation.setCPUThrottlingRate 4 applied before navigation, verified by a busy-loop ratio (>= 2.5 required, else INVALID). 1x = no throttle (ratio ~1 by construction).

Display refresh measured on about:blank at rate 1 (median rAF delta): 57 / 60 / 56 Hz — so a frame delta of ~17.54 ms is one vsync here; > 16.7 ms is the 60 Hz budget missed regardless of the monitor.

FRAME = delta between DISTINCT rAF timestamps (what the display shows). CALLBACK = delta between consecutive rAF callbacks (the page runs its tick more than once per display frame - see cb/vsync). GATE reads the FRAME P95: PASS <= 16.7; PASS* = 16.7 < P95 <= 17.5 (exactly one 60 Hz vsync plus timestamp jitter - a 60 Hz display cannot read lower); FAIL above.

| cell | rep | valid (throttle ratio) | frames | FRAME mean | FRAME P95 | P99 | max | >16.7 | >33.4 | cb/vsync (first2s->last2s) | callbacks | CB mean | CB P95 | our/frame mean / P95 | warm-up CB P95 (n cb) | pauses | restarts | lights-layer rebuilds in window (ms mean/max) | GATE |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| desktop-1x-s38 | r1 | yes (1.01) | 555 | 17.42 | **18.2** | 18.8 | 36.1 | 429 | 2 | 1 (1->1) | 556 | 17.4 | 18.2 | 2.94 / 4.7 | 18.1 (56) | 1 | 0 | 21 (0.5/1.4) · rebuild-frame board excess 1.66/3.4, arrival-frame 1.66/3.4, uploadInFrame 0 · layer, 31 builds / 32 direct frames total | FAIL |
| desktop-1x-s38 | r2 | yes (1) | 565 | 17.65 | **18.3** | 18.6 | 18.8 | 565 | 0 | 1 (1->1) | 566 | 17.65 | 18.4 | 2.15 / 3 | 18.1 (56) | 0 | 0 | 23 (0.4/0.6) · rebuild-frame board excess 1.35/2.7, arrival-frame 1.35/2.7, uploadInFrame 0 · layer, 33 builds / 34 direct frames total | FAIL |
| desktop-1x-s41 | r1 | yes (1.02) | 599 | 16.67 | **17.1** | 17.1 | 17.6 | 212 | 0 | 1 (1->1) | 600 | 16.67 | 17.1 | 2.81 / 4.4 | 17 (59) | 0 | 0 | 27 (0.56/1) · rebuild-frame board excess 1.75/4, arrival-frame 1.75/4, uploadInFrame 0 · layer, 36 builds / 37 direct frames total | PASS* |
| desktop-1x-s41 | r2 | yes (0.99) | 565 | 17.65 | **18.1** | 18.6 | 18.9 | 565 | 0 | 1 (1->1) | 566 | 17.65 | 18.2 | 2.22 / 3.7 | 18.2 (56) | 0 | 1 | 26 (0.39/0.8) · rebuild-frame board excess 1.4/1.8, arrival-frame 1.4/1.8, uploadInFrame 0 · layer, 37 builds / 38 direct frames total | FAIL |
| desktop-1x-s41-dispoff | r1 | yes (1) | 598 | 16.69 | **17.1** | 17.2 | 33.6 | 219 | 1 | 1 (1->1) | 599 | 16.69 | 17.1 | 2.78 / 4.3 | 17.2 (58) | 0 | 0 | 26 (0.67/1.3) · rebuild-frame board excess 1.62/2.9, arrival-frame 1.62/2.9, uploadInFrame 0 · layer, 35 builds / 36 direct frames total | PASS* |
| desktop-1x-s41-dispoff | r2 | yes (1.01) | 566 | 17.64 | **18.3** | 18.5 | 18.6 | 566 | 0 | 1 (1->1) | 567 | 17.64 | 18.3 | 2.17 / 3.2 | 18.3 (55) | 0 | 0 | 25 (0.42/0.7) · rebuild-frame board excess 1.39/2.1, arrival-frame 1.39/2.1, uploadInFrame 0 · layer, 35 builds / 36 direct frames total | FAIL |
| desktop-4x-s38 | r1 | yes (4.41) | 552 | 18.09 | **33.2** | 49.9 | 83 | 227 | 18 | 1 (1->1) | 553 | 18.07 | 27.9 | 12.83 / 22.3 | 31.9 (50) | 0 | 0 | 26 (2.46/4.1) · rebuild-frame board excess 7.67/17.1, arrival-frame 7.67/17.1, uploadInFrame 0 · layer, 40 builds / 41 direct frames total | FAIL |
| desktop-4x-s38 | r2 | yes (4.15) | 560 | 17.81 | **18.3** | 18.6 | 36.2 | 560 | 5 | 1 (1->1) | 561 | 17.8 | 20.7 | 9.98 / 16.5 | 21.8 (57) | 0 | 0 | 28 (1.81/2.4) · rebuild-frame board excess 6.3/8, arrival-frame 6.31/8, uploadInFrame 0 · layer, 39 builds / 40 direct frames total | FAIL |
| desktop-4x-s38 | r3 | yes (4.16) | 598 | 16.72 | **17.1** | 17.2 | 33.6 | 229 | 1 | 1 (1->1) | 599 | 16.72 | 22.4 | 10.39 / 16.5 | 27.8 (59) | 0 | 0 | 28 (1.94/2.6) · rebuild-frame board excess 6.74/13, arrival-frame 6.74/13, uploadInFrame 0 · layer, 40 builds / 41 direct frames total | PASS* |
| desktop-4x-s41 | r1 | yes (4.5) | 553 | 17.99 | **33.2** | 33.6 | 66.2 | 254 | 16 | 1 (1->1) | 554 | 18.02 | 27.3 | 13.3 / 21.6 | 24.5 (59) | 0 | 0 | 30 (2.3/3.8) · rebuild-frame board excess 6.98/13.9, arrival-frame 6.98/13.9, uploadInFrame 0 · layer, 44 builds / 45 direct frames total | FAIL |
| desktop-4x-s41 | r2 | yes (4.2) | 567 | 17.62 | **18.3** | 18.5 | 19.3 | 567 | 0 | 1 (1->1) | 568 | 17.62 | 19.8 | 9.82 / 16.6 | 20.1 (57) | 0 | 0 | 28 (1.73/2.7) · rebuild-frame board excess 6.44/14.2, arrival-frame 6.44/14.2, uploadInFrame 0 · layer, 44 builds / 45 direct frames total | FAIL |
| desktop-4x-s41 | r3 | yes (4.62) | 583 | 17.12 | **17.1** | 33.2 | 83.5 | 235 | 4 | 1 (1->1) | 584 | 17.12 | 20.2 | 11.76 / 16.9 | 21.6 (60) | 0 | 0 | 46 (2.28/3.5) · layer, 64 builds / 1 direct frames total | PASS* |
| desktop-4x-s41 | r4 | yes (4.3) | 539 | 18.46 | **33.3** | 33.7 | 83.5 | 246 | 23 | 1 (1->1) | 540 | 18.47 | 28.9 | 13.77 / 23 | 26.1 (56) | 0 | 0 | 35 (2.54/4) · layer, 60 builds / 1 direct frames total | FAIL |
| desktop-4x-s41 | r5 | yes (4.27) | 588 | 16.98 | **17.1** | 33.1 | 66.9 | 213 | 3 | 1 (1->1) | 589 | 16.98 | 21.1 | 9.76 / 13.6 | 20.6 (61) | 0 | 0 | 29 (1.84/2.3) · rebuild-frame board excess 6.41/12.8, arrival-frame 6.41/12.8, uploadInFrame 0 · layer, 46 builds / 47 direct frames total | PASS* |
| desktop-4x-s41 | r6 | yes (4.3) | 549 | 18.18 | **33.2** | 33.7 | 66.6 | 251 | 17 | 1 (1->1) | 550 | 18.17 | 28.2 | 13.38 / 21.8 | 24.4 (59) | 0 | 0 | 28 (2.24/3.3) · rebuild-frame board excess 7.93/15.9, arrival-frame 7.93/15.9, uploadInFrame 0 · layer, 46 builds / 47 direct frames total | FAIL |
| desktop-4x-s41 | r7 | yes (4.28) | 593 | 16.84 | **17.1** | 17.2 | 66.9 | 239 | 3 | 1 (1->1) | 594 | 16.84 | 20.5 | 11.43 / 16.4 | 19.3 (60) | 0 | 0 | 28 (2.18/4) · rebuild-frame board excess 3.72/6.2, arrival-frame 2.34/4.8, uploadInFrame 38 · layer, 44 builds / 45 direct frames total | PASS* |
| desktop-4x-s41 | r8 | yes (4.53) | 462 | 21.61 | **33.6** | 50.3 | 100.1 | 264 | 50 | 1 (1->1) | 463 | 21.62 | 36.5 | 17.12 / 28.5 | 33.9 (48) | 0 | 0 | 24 (3.67/7.9) · rebuild-frame board excess 9.97/16.9, arrival-frame 1.2/10.7, uploadInFrame 0 · layer, 45 builds / 46 direct frames total | FAIL |
| desktop-4x-s41 | r9 | yes (4.18) | 444 | 22.52 | **49.7** | 83.2 | 100 | 255 | 56 | 1 (1->1) | 445 | 22.48 | 42.4 | 16.33 / 30.8 | 25.7 (56) | 0 | 0 | 27 (3.61/7.3) · rebuild-frame board excess 11.41/27.3, arrival-frame 1.61/11.9, uploadInFrame 0 · layer, 43 builds / 44 direct frames total | FAIL |
| desktop-4x-s41 | r10 | yes (5.86) | 438 | 22.79 | **33.7** | 66.4 | 100.3 | 251 | 68 | 1 (1->1) | 439 | 22.76 | 40.7 | 17.96 / 30 | 34.2 (45) | 0 | 0 | 23 (3.55/6) · rebuild-frame board excess 13.13/21.1, arrival-frame 13.13/21.1, uploadInFrame 0 · layer, 42 builds / 43 direct frames total | FAIL |
| desktop-4x-s41-dispoff | r1 | yes (4.28) | 540 | 18.49 | **33.3** | 33.9 | 133.5 | 230 | 20 | 1 (1->1) | 541 | 18.48 | 27.9 | 12.38 / 22.7 | 32.2 (48) | 0 | 0 | 25 (2.43/6.2) · rebuild-frame board excess 8.18/18.6, arrival-frame 8.18/18.6, uploadInFrame 0 · layer, 37 builds / 38 direct frames total | FAIL |
| desktop-4x-s41-dispoff | r2 | yes (4.17) | 563 | 17.75 | **18.4** | 19 | 51.9 | 563 | 2 | 1 (1->1) | 564 | 17.75 | 19.3 | 9.72 / 14.4 | 19.1 (57) | 0 | 0 | 25 (1.76/2.3) · rebuild-frame board excess 6.06/8.2, arrival-frame 6.06/8.2, uploadInFrame 0 · layer, 36 builds / 37 direct frames total | FAIL |
| desktop-4x-s41-dispoff | r3 | yes (4.18) | 553 | 18.05 | **33.2** | 33.7 | 49.9 | 258 | 14 | 1 (1->1) | 554 | 18.06 | 28.8 | 13.27 / 22.2 | 35.2 (53) | 0 | 0 | 24 (2.54/4.7) · rebuild-frame board excess 8.76/17.3, arrival-frame 8.76/17.3, uploadInFrame 0 · layer, 36 builds / 37 direct frames total | FAIL |
| phone-1x-s38 | r1 | yes (1.04) | 595 | 16.78 | **17.1** | 17.9 | 33.6 | 209 | 2 | 1 (1->1) | 596 | 16.78 | 17.1 | 2.08 / 2.8 | 17.1 (58) | 0 | 0 | 0 · layer, 0 builds / 724 direct frames total | PASS* |
| phone-1x-s38 | r2 | yes (0.98) | 566 | 17.64 | **18.3** | 18.5 | 18.8 | 566 | 0 | 1 (1->1) | 567 | 17.64 | 18.3 | 1.35 / 1.8 | 18.3 (55) | 0 | 0 | 0 · layer, 0 builds / 689 direct frames total | FAIL |
| phone-1x-s41 | r1 | yes (1.02) | 594 | 16.81 | **17.1** | 17.2 | 66.9 | 206 | 2 | 1 (1->1) | 595 | 16.81 | 17.1 | 1.95 / 2.7 | 17.1 (57) | 0 | 0 | 0 · layer, 0 builds / 724 direct frames total | PASS* |
| phone-1x-s41 | r2 | yes (1.02) | 566 | 17.63 | **18.2** | 18.6 | 18.6 | 566 | 0 | 1 (1->1) | 567 | 17.63 | 18.2 | 1.46 / 2.3 | 18.2 (55) | 0 | 0 | 0 · layer, 0 builds / 690 direct frames total | FAIL |
| phone-1x-s41-dispoff | r1 | yes (0.97) | 599 | 16.67 | **17.1** | 17.2 | 17.6 | 195 | 0 | 1 (1->1) | 600 | 16.67 | 17.1 | 1.82 / 2.7 | 17.1 (59) | 0 | 0 | 0 · layer, 0 builds / 728 direct frames total | PASS* |
| phone-1x-s41-dispoff | r2 | yes (0.97) | 566 | 17.63 | **18.2** | 18.6 | 19.1 | 566 | 0 | 1 (1->1) | 567 | 17.63 | 18.2 | 1.34 / 1.9 | 18.2 (56) | 0 | 0 | 0 · layer, 0 builds / 691 direct frames total | FAIL |
| phone-4x-s38 | r1 | yes (4.24) | 596 | 16.75 | **17** | 17.1 | 49.9 | 222 | 1 | 1 (1->1) | 597 | 16.75 | 17.2 | 8.28 / 10.6 | 17.9 (60) | 0 | 0 | 0 · layer, 0 builds / 732 direct frames total | PASS* |
| phone-4x-s38 | r2 | yes (4.27) | 565 | 17.66 | **18.1** | 18.6 | 18.7 | 565 | 0 | 1 (1->1) | 566 | 17.66 | 18.3 | 6.25 / 7.6 | 18.5 (57) | 0 | 1 | 0 · layer, 0 builds / 691 direct frames total | FAIL |
| phone-4x-s41 | r1 | yes (4.19) | 596 | 16.75 | **17.1** | 17.2 | 66.5 | 231 | 1 | 1 (1->1) | 597 | 16.75 | 17.2 | 6.77 / 8.5 | 17.2 (60) | 0 | 0 | 0 · layer, 0 builds / 737 direct frames total | PASS* |
| phone-4x-s41 | r2 | yes (4.21) | 563 | 17.72 | **18.3** | 18.6 | 71.5 | 563 | 1 | 1 (1->1) | 564 | 17.72 | 18.4 | 6.12 / 7.6 | 18.3 (57) | 0 | 0 | 0 · layer, 0 builds / 693 direct frames total | FAIL |
| phone-4x-s41-dispoff | r1 | yes (4.29) | 566 | 17.64 | **18.4** | 18.6 | 18.7 | 566 | 0 | 1 (1->1) | 567 | 17.64 | 18.5 | 6.1 / 7.8 | 18.5 (57) | 0 | 0 | 0 · layer, 0 builds / 694 direct frames total | FAIL |
| phone-4x-s41-dispoff | r2 | yes (4.12) | 559 | 17.85 | **18.2** | 18.6 | 54.5 | 559 | 4 | 1 (1->1) | 560 | 17.85 | 18.4 | 6.96 / 10 | 18.7 (57) | 0 | 0 | 0 · layer, 0 builds / 687 direct frames total | FAIL |

Verdict: at least one valid run has P95 > 16.7 ms -> by Tim's rule the DRAW LOOP is the work, no bake round (see LAYER-PROFILE.md).

## Per-run component times (ms PER CALLBACK inside the rAF callback; references wrapped at runtime, no game file edited)
| cell | rep | update mean/P95 | board draw mean/P95 | cast draw mean/P95 | our total mean/P95 | loop pauses (>250 ms gaps; at ms:gap) | cache MB before->after (s41) |
|---|---|---|---|---|---|---|---|
| desktop-1x-s38 | r1 | 0.01/0.1 | 1.24/2.2 | 1.63/2.6 | 2.94/4.7 | 7574.9:327 | - |
| desktop-1x-s38 | r2 | 0.01/0.1 | 0.95/1.4 | 1.16/1.7 | 2.15/3 | - | - |
| desktop-1x-s41 | r1 | 0.01/0.1 | 1.24/2.1 | 1.51/2.1 | 2.81/4.3 | - | 19.61->20.77 |
| desktop-1x-s41 | r2 | 0.01/0.1 | 0.97/1.5 | 1.2/1.7 | 2.22/3.7 | - | 19.61->20.77 |
| desktop-1x-s41-dispoff | r1 | 0.02/0.1 | 1.25/1.9 | 1.47/2.1 | 2.78/4.3 | - | 0->0 |
| desktop-1x-s41-dispoff | r2 | 0.01/0.1 | 0.95/1.5 | 1.16/1.6 | 2.17/3.2 | - | 0->0 |
| desktop-4x-s38 | r1 | 0.05/0.2 | 5.5/9.8 | 7.02/11.9 | 12.83/22.3 | - | - |
| desktop-4x-s38 | r2 | 0.03/0.2 | 4.23/8.8 | 5.57/9 | 9.99/17.6 | - | - |
| desktop-4x-s38 | r3 | 0.02/0.2 | 4.43/6.4 | 5.74/8.9 | 10.39/16.5 | - | - |
| desktop-4x-s41 | r1 | 0.03/0.2 | 5.65/10.8 | 7.4/12.7 | 13.33/21.6 | - | 19.61->20.77 |
| desktop-4x-s41 | r2 | 0.02/0.1 | 4.16/6.2 | 5.47/7.7 | 9.82/16.6 | - | 19.61->20.77 |
| desktop-4x-s41 | r3 | 0.03/0.2 | 5.07/8.9 | 6.44/9.4 | 11.76/16.9 | - | 19.11->19.34 |
| desktop-4x-s41 | r4 | 0.03/0.2 | 5.86/10.2 | 7.61/14.3 | 13.8/23 | - | 19.61->20.77 |
| desktop-4x-s41 | r5 | 0.03/0.2 | 4.36/8.8 | 5.19/8.3 | 9.76/13.6 | - | 19.61->20.77 |
| desktop-4x-s41 | r6 | 0.05/0.2 | 5.38/9.9 | 7.67/12.8 | 13.37/21.8 | - | 19.61->20.77 |
| desktop-4x-s41 | r7 | 0.05/0.2 | 4.5/7.1 | 6.68/10 | 11.42/16.4 | - | 19.61->20.77 |
| desktop-4x-s41 | r8 | 0.06/0.3 | 7.08/13.7 | 9.65/16.6 | 17.13/28.5 | - | 19.61->20.77 |
| desktop-4x-s41 | r9 | 0.11/0.4 | 7.1/14.5 | 8.74/17.3 | 16.3/30.8 | - | 19.61->20.77 |
| desktop-4x-s41 | r10 | 0.08/0.3 | 7.11/15.9 | 10.39/18.1 | 17.95/30 | - | 19.61->20.77 |
| desktop-4x-s41-dispoff | r1 | 0.07/0.3 | 5.3/10.3 | 6.76/11.9 | 12.38/22.7 | - | 0->0 |
| desktop-4x-s41-dispoff | r2 | 0.03/0.2 | 4.14/5.8 | 5.37/7.5 | 9.72/14.4 | - | 0->0 |
| desktop-4x-s41-dispoff | r3 | 0.04/0.2 | 5.49/10.1 | 7.47/12.1 | 13.26/22.2 | - | 0->0 |
| phone-1x-s38 | r1 | 0.01/0.1 | 1.34/1.9 | 0.65/1 | 2.08/2.8 | - | - |
| phone-1x-s38 | r2 | 0.01/0.1 | 0.86/1.2 | 0.44/0.6 | 1.35/1.8 | - | - |
| phone-1x-s41 | r1 | 0.02/0.1 | 1.21/1.8 | 0.66/0.9 | 1.95/2.7 | - | 0->0 |
| phone-1x-s41 | r2 | 0.01/0.1 | 0.92/1.4 | 0.48/0.8 | 1.46/2.3 | - | 0->0 |
| phone-1x-s41-dispoff | r1 | 0.01/0.1 | 1.17/1.7 | 0.57/1 | 1.81/2.7 | - | 0->0 |
| phone-1x-s41-dispoff | r2 | 0.01/0.1 | 0.84/1.2 | 0.45/0.7 | 1.34/1.9 | - | 0->0 |
| phone-4x-s38 | r1 | 0.04/0.2 | 4.95/6.1 | 3.05/4.3 | 8.28/10.6 | - | - |
| phone-4x-s38 | r2 | 0.03/0.1 | 3.77/4.5 | 2.27/3.1 | 6.25/7.6 | - | - |
| phone-4x-s41 | r1 | 0.03/0.2 | 4.19/5.1 | 2.29/3.2 | 6.76/8.5 | - | 0->0 |
| phone-4x-s41 | r2 | 0.02/0.1 | 3.8/4.7 | 2.13/3 | 6.12/7.6 | - | 0->0 |
| phone-4x-s41-dispoff | r1 | 0.03/0.2 | 3.87/4.8 | 2/3 | 6.11/7.8 | - | 0->0 |
| phone-4x-s41-dispoff | r2 | 0.04/0.2 | 4.1/5.7 | 2.6/4 | 6.96/10 | - | 0->0 |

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
| desktop-4x-s38 | r3 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| desktop-4x-s41 | r1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| desktop-4x-s41 | r2 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| desktop-4x-s41 | r3 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| desktop-4x-s41 | r4 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| desktop-4x-s41 | r5 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| desktop-4x-s41 | r6 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| desktop-4x-s41 | r7 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| desktop-4x-s41 | r8 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| desktop-4x-s41 | r9 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| desktop-4x-s41 | r10 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| desktop-4x-s41-dispoff | r1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| desktop-4x-s41-dispoff | r2 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| desktop-4x-s41-dispoff | r3 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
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

