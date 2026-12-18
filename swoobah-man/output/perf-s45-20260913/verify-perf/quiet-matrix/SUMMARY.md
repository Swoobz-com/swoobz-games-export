# S45 step 1 — frame-time histogram of 10 s of PLAY (boardxl.html), headed Chrome

Generated 2026-09-13T18:36:26.568Z by tools/s45/histogram.mjs. Frame time = the delta between distinct rAF timestamps, 10 s after a 1 s warm-up, real round, seeded steering policy. PASS: P95 <= 16.7 ms. PASS*: 16.7 < P95 <= the measured display period x 1.05. FAIL: above that allowance or any unattributed gap > 250 ms. A run is INVALID if either throttle check fails, the page reports an error, or the collector drops a sample.

Display refresh measured on about:blank at rate 1 (median rAF delta): 238 Hz. PASS* uses each run's own measured period x 1.05 and prints that run's measured Hz.

FRAME = delta between DISTINCT rAF timestamps (what the display shows). CALLBACK = delta between consecutive rAF callbacks. GATE reads FRAME P95 and the run's measured display cadence; long gaps remain listed and force FAIL because lifecycle attribution is not collected yet.

| cell | rep | valid | display Hz | frames | FRAME mean | FRAME P95 | P99 | max | >16.7 | >33.4 | cb/vsync (first2s->last2s) | callbacks | CB mean | CB P95 | our/frame mean / P95 | warm-up CB P95 (n cb) | pauses | restarts | lights-layer rebuilds in window (ms mean/max) | GATE |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| desktop-4x-s38 | r1 | yes | 238.1 | 570 | 17.52 | **28.9** | 37.5 | 95.7 | 273 | 7 | 1 (1->1) | 571 | 17.52 | 26.5 | 13.79 / 19 | 27.6 (51) | 0 | 0 | 29 (2.46/4.5) · start-frame board excess 2.68/7.3, slice-frame 2.59/6.3/7.3 (83 slices), arrival-frame 1.01/7.3, direct-while-drift 6, uploadInFrame 0 · layer, 43 builds / 19 direct frames total | FAIL (238.1 Hz; limit applied 4.41 ms; P95 28.9 ms) |
| desktop-4x-s38 | r2 | yes | 238.1 | 397 | 25.13 | **45.8** | 66.7 | 141.8 | 317 | 60 | 1 (1->1) | 398 | 25.11 | 45.1 | 19.95 / 34.1 | 51.4 (37) | 0 | 0 | 36 (3.79/8.5) · start-frame board excess 4.32/14, slice-frame 4.62/10.9/19.6 (103 slices), arrival-frame 2.79/49.6, direct-while-drift 19, uploadInFrame 0 · layer, 47 builds / 30 direct frames total | FAIL (238.1 Hz; limit applied 4.41 ms; P95 45.8 ms) |
| desktop-4x-s38 | r3 | yes | 238.1 | 505 | 19.76 | **33.3** | 45.7 | 87.5 | 335 | 20 | 1 (1->1) | 506 | 19.78 | 32.2 | 15.91 / 25.8 | 37.2 (45) | 0 | 1 | 25 (3.29/6.3) · start-frame board excess 2.14/9.1, slice-frame 3.45/9.1/20 (88 slices), arrival-frame 0.81/4.5, direct-while-drift 10, uploadInFrame 0 · layer, 40 builds / 22 direct frames total | FAIL (238.1 Hz; limit applied 4.41 ms; P95 33.3 ms) |
| desktop-4x-s41 | r1 | yes | 238.1 | 448 | 22.2 | **33.4** | 50 | 95.8 | 351 | 27 | 1 (1->1) | 449 | 22.18 | 34.2 | 17.36 / 25.9 | 24.5 (50) | 0 | 0 | 29 (3.24/7.7) · start-frame board excess 2.35/5.8, slice-frame 2.52/5.8/7.4 (95 slices), arrival-frame 0.52/5, direct-while-drift 9, uploadInFrame 0 · layer, 43 builds / 35 direct frames total | FAIL (238.1 Hz; limit applied 4.41 ms; P95 33.4 ms) |
| desktop-4x-s41 | r2 | yes | 238.1 | 320 | 29.35 | **58.2** | 141.7 | 216.6 | 302 | 56 | 1 (1->1) | 321 | 29.29 | 49.8 | 20.72 / 33.4 | 56.7 (37) | 2 | 0 | 35 (4.01/5.5) · start-frame board excess 2.44/10.9, slice-frame 3.25/8.2/23.5 (112 slices), arrival-frame 1/10.9, direct-while-drift 20, uploadInFrame 0 · layer, 46 builds / 40 direct frames total | FAIL (238.1 Hz; limits: PASS <= 16.7 ms; PASS* <= 4.41 ms; 2 unattributed gaps > 250 ms) |
| desktop-4x-s41 | r3 | yes | 238.1 | 562 | 17.76 | **25.2** | 37.5 | 83.3 | 277 | 8 | 1 (1->1) | 563 | 17.76 | 26.4 | 14.12 / 19.7 | 23.3 (62) | 0 | 0 | 32 (3.04/4.9) · start-frame board excess 2.22/5.5, slice-frame 2.88/5.8/15.1 (104 slices), arrival-frame 0.28/9.6, direct-while-drift 9, uploadInFrame 0 · layer, 51 builds / 36 direct frames total | FAIL (238.1 Hz; limit applied 4.41 ms; P95 25.2 ms) |
| desktop-4x-s41-dispoff | r1 | yes | 238.1 | 473 | 21.05 | **41.5** | 54.2 | 70.8 | 329 | 32 | 1 (1->1) | 474 | 21.05 | 37.7 | 16.7 / 29.1 | 37.8 (45) | 0 | 0 | 38 (3.05/7.1) · start-frame board excess 3.48/15.7, slice-frame 3.96/14.5/18.3 (103 slices), arrival-frame 0.24/5.8, direct-while-drift 16, uploadInFrame 0 · layer, 50 builds / 38 direct frames total | FAIL (238.1 Hz; limit applied 4.41 ms; P95 41.5 ms) |
| desktop-4x-s41-dispoff | r2 | yes | 238.1 | 505 | 19.76 | **29.2** | 54.2 | 79 | 350 | 17 | 1 (1->1) | 506 | 19.78 | 29.4 | 15.55 / 20.7 | 34.3 (42) | 0 | 1 | 33 (2.91/4.3) · start-frame board excess 2.28/6, slice-frame 2.54/5.7/6.6 (103 slices), arrival-frame 0.47/5.6, direct-while-drift 12, uploadInFrame 0 · layer, 49 builds / 35 direct frames total | FAIL (238.1 Hz; limit applied 4.41 ms; P95 29.2 ms) |
| desktop-4x-s41-dispoff | r3 | yes | 238.1 | 550 | 18.11 | **29.3** | 41.6 | 87.4 | 291 | 17 | 1 (1->1) | 551 | 18.11 | 30 | 14.57 / 20.6 | 26.3 (55) | 0 | 0 | 35 (3.03/6) · start-frame board excess 1.95/4.8, slice-frame 2.5/7.4/8.8 (89 slices), arrival-frame 0.55/4.1, direct-while-drift 10, uploadInFrame 0 · layer, 41 builds / 25 direct frames total | FAIL (238.1 Hz; limit applied 4.41 ms; P95 29.3 ms) |
| phone-4x-s38 | r1 | yes | 238.1 | 833 | 11.99 | **20.7** | 25 | 37.5 | 91 | 1 | 1 (1->1) | 834 | 11.99 | 18.6 | 7.96 / 13.2 | 18 (83) | 0 | 0 | 0 · layer, 0 builds / 1027 direct frames total | FAIL (238.1 Hz; limit applied 4.41 ms; P95 20.7 ms) |
| phone-4x-s38 | r2 | yes | 238.1 | 848 | 11.78 | **20.9** | 41.6 | 166.7 | 104 | 13 | 1 (1->1) | 849 | 11.78 | 21.9 | 7.63 / 14 | 16 (100) | 0 | 0 | 0 · layer, 0 builds / 1077 direct frames total | FAIL (238.1 Hz; limit applied 4.41 ms; P95 20.9 ms) |
| phone-4x-s38 | r3 | yes | 238.1 | 896 | 11.14 | **16.7** | 25 | 70.9 | 50 | 4 | 1 (1->1) | 897 | 11.15 | 15.8 | 7.43 / 10.6 | 15.8 (81) | 0 | 0 | 0 · layer, 0 builds / 1088 direct frames total | FAIL (238.1 Hz; limit applied 4.41 ms; P95 16.7 ms) |
| phone-4x-s41 | r1 | yes | 238.1 | 588 | 16.97 | **41.7** | 83.3 | 170.8 | 173 | 41 | 1 (1->1) | 589 | 17.02 | 40.3 | 11.22 / 29.4 | 80 (30) | 0 | 0 | 0 · layer, 0 builds / 720 direct frames total | FAIL (238.1 Hz; limit applied 4.41 ms; P95 41.7 ms) |
| phone-4x-s41 | r2 | yes | 238.1 | 1151 | 8.68 | **12.6** | 16.8 | 141.7 | 21 | 2 | 1 (1->1) | 1152 | 8.68 | 12.8 | 5.92 / 8.9 | 12.9 (114) | 0 | 0 | 0 · layer, 0 builds / 1397 direct frames total | PASS (238.1 Hz; limit applied 16.7 ms) |
| phone-4x-s41 | r3 | yes | 238.1 | 1238 | 8.07 | **12.5** | 16.6 | 125.1 | 8 | 1 | 1 (1->1) | 1239 | 8.07 | 11.4 | 5.45 / 8.1 | 12.9 (113) | 0 | 1 | 0 · layer, 0 builds / 1492 direct frames total | PASS (238.1 Hz; limit applied 16.7 ms) |
| phone-4x-s41-dispoff | r1 | yes | 238.1 | 480 | 20.77 | **45.9** | 70.8 | 137.5 | 257 | 56 | 1 (1->1) | 481 | 20.8 | 45.9 | 14.47 / 33.8 | 55.1 (39) | 0 | 1 | 0 · layer, 0 builds / 607 direct frames total | FAIL (238.1 Hz; limit applied 4.41 ms; P95 45.9 ms) |
| phone-4x-s41-dispoff | r2 | yes | 238.1 | 978 | 10.21 | **12.7** | 20.9 | 158.3 | 30 | 2 | 1 (1->1) | 979 | 10.21 | 13.8 | 7.12 / 9.8 | 19.3 (85) | 0 | 0 | 0 · layer, 0 builds / 1165 direct frames total | PASS (238.1 Hz; limit applied 16.7 ms) |
| phone-4x-s41-dispoff | r3 | yes | 238.1 | 705 | 14.15 | **25** | 45.9 | 237.5 | 150 | 16 | 1 (1->1) | 706 | 14.15 | 25.9 | 9.09 / 18.1 | 24.6 (68) | 0 | 0 | 0 · layer, 0 builds / 870 direct frames total | FAIL (238.1 Hz; limit applied 4.41 ms; P95 25 ms) |

Verdict: FAIL — at least one requested valid run exceeded its measured one-vsync allowance or contained an unattributed gap > 250 ms.

## Per-run component times (ms PER CALLBACK inside the rAF callback; references wrapped at runtime, no game file edited)
| cell | rep | update mean/P95 | board draw mean/P95 | cast draw mean/P95 | our total mean/P95 | loop pauses (>250 ms gaps; at ms:gap) | cache MB before->after (s41) |
|---|---|---|---|---|---|---|---|
| desktop-4x-s38 | r1 | 0.08/0.4 | 5.17/7.6 | 8.21/11.7 | 13.79/19 | - | - |
| desktop-4x-s38 | r2 | 0.08/0.3 | 7.6/14.3 | 11.85/21.8 | 19.93/34.1 | - | - |
| desktop-4x-s38 | r3 | 0.08/0.2 | 6.19/11 | 9.31/15.8 | 15.91/25.8 | - | - |
| desktop-4x-s41 | r1 | 0.12/0.4 | 6.12/9.9 | 10.76/16.2 | 17.37/25.9 | - | 19.61->19.85 |
| desktop-4x-s41 | r2 | 0.08/0.3 | 7.6/12.6 | 12.59/20.9 | 20.72/33.4 | 5419.6:273.4 8911.1:340.9 | 13.61->18.64 |
| desktop-4x-s41 | r3 | 0.09/0.3 | 5.38/7.7 | 8.37/12.5 | 14.12/19.7 | - | 19.61->20.04 |
| desktop-4x-s41-dispoff | r1 | 0.08/0.3 | 6.27/12.4 | 10.01/17.1 | 16.7/29.1 | - | 0->0 |
| desktop-4x-s41-dispoff | r2 | 0.09/0.4 | 5.84/8.3 | 9.27/12.3 | 15.53/20.7 | - | 0->0 |
| desktop-4x-s41-dispoff | r3 | 0.04/0.2 | 5.6/8 | 8.65/12 | 14.58/20.6 | - | 0->0 |
| phone-4x-s38 | r1 | 0.04/0.2 | 5.33/7.5 | 2.29/5.5 | 7.95/13.2 | - | - |
| phone-4x-s38 | r2 | 0.07/0.3 | 5.14/8.6 | 2.12/5.4 | 7.63/14 | - | - |
| phone-4x-s38 | r3 | 0.06/0.3 | 5.14/6.4 | 1.98/4.3 | 7.43/10.6 | - | - |
| phone-4x-s41 | r1 | 0.06/0.2 | 6.96/14.5 | 3.74/13.6 | 11.22/29.4 | - | 0->0 |
| phone-4x-s41 | r2 | 0.04/0.2 | 4.1/5.7 | 1.57/3.4 | 5.92/8.9 | - | 0->0 |
| phone-4x-s41 | r3 | 0.03/0.2 | 3.9/5.3 | 1.31/3 | 5.45/8.1 | - | 0->0 |
| phone-4x-s41-dispoff | r1 | 0.17/0.5 | 8.51/17.1 | 5.16/14.4 | 14.45/33.8 | - | 0->0 |
| phone-4x-s41-dispoff | r2 | 0.05/0.2 | 4.95/6.2 | 1.89/3.7 | 7.12/9.8 | - | 0->0 |
| phone-4x-s41-dispoff | r3 | 0.07/0.4 | 5.98/10.5 | 2.71/7.1 | 9.09/18.1 | - | 0->0 |

## Ticks (rAF callbacks) per display frame, per second from round start (second 0 = warm-up). 1.0 = one paint per frame.
| cell | rep | s0 | s1 | s2 | s3 | s4 | s5 | s6 | s7 | s8 | s9 | s10 | s11 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| desktop-4x-s38 | r1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| desktop-4x-s38 | r2 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| desktop-4x-s38 | r3 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| desktop-4x-s41 | r1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| desktop-4x-s41 | r2 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| desktop-4x-s41 | r3 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| desktop-4x-s41-dispoff | r1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| desktop-4x-s41-dispoff | r2 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| desktop-4x-s41-dispoff | r3 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| phone-4x-s38 | r1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| phone-4x-s38 | r2 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| phone-4x-s38 | r3 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| phone-4x-s41 | r1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| phone-4x-s41 | r2 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| phone-4x-s41 | r3 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| phone-4x-s41-dispoff | r1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| phone-4x-s41-dispoff | r2 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| phone-4x-s41-dispoff | r3 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
