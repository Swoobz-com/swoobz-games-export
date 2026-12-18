# S45 step 1 — frame-time histogram of 10 s of PLAY (boardxl.html), headed Chrome

Generated 2026-09-13T16:55:50.561Z by tools/s45/histogram.mjs. Frame time = the delta between distinct rAF timestamps, 10 s after a 1 s warm-up, real round, seeded steering policy. PASS: P95 <= 16.7 ms. PASS*: 16.7 < P95 <= the measured display period x 1.05. FAIL: above that allowance or any unattributed gap > 250 ms. A run is INVALID if either throttle check fails, the page reports an error, or the collector drops a sample.

Display refresh measured on about:blank at rate 1 (median rAF delta): 238 Hz. PASS* uses each run's own measured period x 1.05 and prints that run's measured Hz.

FRAME = delta between DISTINCT rAF timestamps (what the display shows). CALLBACK = delta between consecutive rAF callbacks. GATE reads FRAME P95 and the run's measured display cadence; long gaps remain listed and force FAIL because lifecycle attribution is not collected yet.

| cell | rep | valid | display Hz | frames | FRAME mean | FRAME P95 | P99 | max | >16.7 | >33.4 | cb/vsync (first2s->last2s) | callbacks | CB mean | CB P95 | our/frame mean / P95 | warm-up CB P95 (n cb) | pauses | restarts | lights-layer rebuilds in window (ms mean/max) | GATE |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| desktop-1x-s38 | r1 | yes | 238.1 | 2272 | 4.4 | **8.2** | 8.4 | 37.4 | 1 | 1 | 1 (1->1) | 2273 | 4.4 | 5.3 | 2.31 / 3.1 | 5.5 (217) | 0 | 0 | 27 (0.49/0.7) · start-frame board excess 1.3/2.3, slice-frame 1.3/1.9/2.3 (41 slices), arrival-frame 0.06/0.5, direct-while-drift 0, uploadInFrame 0 · layer, 41 builds / 8 direct frames total | PASS (238.1 Hz; limit applied 16.7 ms) |
| desktop-1x-s38 | r2 | yes | 238.1 | 2111 | 4.74 | **8.4** | 8.4 | 66.7 | 4 | 3 | 1 (1->1) | 2112 | 4.74 | 6 | 2.45 / 3.4 | 5.9 (213) | 0 | 0 | 27 (0.49/0.7) · start-frame board excess 1.33/2.5, slice-frame 1.33/2.3/2.5 (38 slices), arrival-frame 0.09/0.8, direct-while-drift 2, uploadInFrame 0 · layer, 38 builds / 10 direct frames total | PASS (238.1 Hz; limit applied 16.7 ms) |
| desktop-1x-s41 | r1 | yes | 238.1 | 2251 | 4.44 | **8.3** | 8.4 | 16.6 | 0 | 0 | 1 (1->1) | 2252 | 4.44 | 5.4 | 2.37 / 3.1 | 5.9 (223) | 0 | 0 | 33 (0.46/1) · start-frame board excess 1.33/2.5, slice-frame 1.33/2/2.5 (47 slices), arrival-frame 0.2/1.6, direct-while-drift 0, uploadInFrame 0 · layer, 47 builds / 9 direct frames total | PASS (238.1 Hz; limit applied 16.7 ms) |
| desktop-1x-s41 | r2 | yes | 238.1 | 2137 | 4.68 | **8.3** | 8.4 | 41.7 | 2 | 1 | 1 (1->1) | 2138 | 4.68 | 5.6 | 2.44 / 3.2 | 5.5 (216) | 0 | 0 | 33 (0.48/0.7) · start-frame board excess 1.38/2.2, slice-frame 1.38/2.2/2.2 (46 slices), arrival-frame 0.28/8, direct-while-drift 3, uploadInFrame 0 · layer, 46 builds / 13 direct frames total | PASS (238.1 Hz; limit applied 16.7 ms) |
| desktop-1x-s41-dispoff | r1 | yes | 238.1 | 2159 | 4.63 | **8.3** | 8.4 | 41.6 | 3 | 1 | 1 (1->1) | 2160 | 4.63 | 6.2 | 2.59 / 3.9 | 9.6 (172) | 0 | 0 | 33 (0.58/1.2) · start-frame board excess 1.5/2.7, slice-frame 1.5/2.5/2.7 (44 slices), arrival-frame 0.03/0.4, direct-while-drift 3, uploadInFrame 0 · layer, 44 builds / 8 direct frames total | PASS (238.1 Hz; limit applied 16.7 ms) |
| desktop-1x-s41-dispoff | r2 | yes | 238.1 | 2063 | 4.85 | **8.4** | 8.5 | 58.5 | 8 | 1 | 1 (1->1) | 2064 | 4.85 | 6.1 | 2.57 / 3.5 | 5.8 (212) | 0 | 0 | 30 (0.47/0.7) · start-frame board excess 1.21/2.1, slice-frame 1.21/1.9/2.1 (42 slices), arrival-frame 0.03/0.6, direct-while-drift 1, uploadInFrame 0 · layer, 42 builds / 9 direct frames total | PASS (238.1 Hz; limit applied 16.7 ms) |
| desktop-4x-s38 | r1 | yes | 238.1 | 828 | 12.06 | **16.9** | 29.2 | 75.2 | 70 | 4 | 1 (1->1) | 829 | 12.06 | 18.7 | 9.98 / 13.8 | 26.9 (66) | 0 | 0 | 33 (1.94/3.7) · start-frame board excess 3.63/8, slice-frame 3.3/7.8/9.7 (71 slices), arrival-frame 0.32/3.4, direct-while-drift 9, uploadInFrame 0 · layer, 46 builds / 26 direct frames total | FAIL (238.1 Hz; limit applied 4.41 ms; P95 16.9 ms) |
| desktop-4x-s38 | r2 | yes | 238.1 | 687 | 14.53 | **21** | 29.4 | 87.5 | 165 | 5 | 1 (1->1) | 688 | 14.53 | 22 | 11.9 / 16.8 | 27.1 (57) | 0 | 0 | 32 (2.31/3.6) · start-frame board excess 2.69/9.6, slice-frame 2.51/5.4/9.6 (81 slices), arrival-frame 0.25/5.1, direct-while-drift 7, uploadInFrame 0 · layer, 43 builds / 20 direct frames total | FAIL (238.1 Hz; limit applied 4.41 ms; P95 21 ms) |
| desktop-4x-s41 | r1 | yes | 238.1 | 845 | 11.83 | **16.8** | 25.1 | 37.4 | 66 | 2 | 1 (1->1) | 846 | 11.82 | 17.3 | 9.82 / 13.6 | 15.6 (85) | 0 | 0 | 35 (1.85/3.1) · start-frame board excess 4.2/8.3, slice-frame 4/6.2/8.3 (68 slices), arrival-frame 0.5/8.4, direct-while-drift 9, uploadInFrame 0 · layer, 49 builds / 28 direct frames total | FAIL (238.1 Hz; limit applied 4.41 ms; P95 16.8 ms) |
| desktop-4x-s41 | r2 | yes | 238.1 | 489 | 20.43 | **37.5** | 66.6 | 104.2 | 302 | 33 | 1 (1->1) | 490 | 20.43 | 36.4 | 16.63 / 26.9 | 26.1 (53) | 0 | 0 | 35 (3.17/6.2) · start-frame board excess 3.3/20.1, slice-frame 3.36/7.7/20.1 (111 slices), arrival-frame 0.66/6.2, direct-while-drift 11, uploadInFrame 0 · layer, 55 builds / 35 direct frames total | FAIL (238.1 Hz; limit applied 4.41 ms; P95 37.5 ms) |
| desktop-4x-s41-dispoff | r1 | yes | 238.1 | 740 | 13.47 | **20.9** | 33.3 | 71.1 | 112 | 6 | 1 (1->1) | 741 | 13.47 | 20.3 | 11.12 / 16.1 | 15.3 (84) | 0 | 0 | 26 (2.09/3.2) · start-frame board excess 3.6/8, slice-frame 3.46/5.7/8 (65 slices), arrival-frame 0.35/2.6, direct-while-drift 9, uploadInFrame 0 · layer, 40 builds / 23 direct frames total | FAIL (238.1 Hz; limit applied 4.41 ms; P95 20.9 ms) |
| desktop-4x-s41-dispoff | r2 | yes | 238.1 | 591 | 16.9 | **29.1** | 41.8 | 108.3 | 222 | 17 | 1 (1->1) | 592 | 16.89 | 29.1 | 13.6 / 18.5 | 20.9 (66) | 0 | 0 | 32 (2.96/5.3) · start-frame board excess 2.32/7.7, slice-frame 2.99/6.7/11.2 (83 slices), arrival-frame 0.57/4.3, direct-while-drift 11, uploadInFrame 0 · layer, 41 builds / 28 direct frames total | FAIL (238.1 Hz; limit applied 4.41 ms; P95 29.1 ms) |
| phone-1x-s38 | r1 | yes | 238.1 | 2384 | 4.19 | **4.3** | 4.4 | 20.9 | 1 | 0 | 1 (1->1) | 2385 | 4.19 | 4.3 | 1.61 / 2.2 | 4.3 (237) | 0 | 0 | 0 · layer, 0 builds / 2867 direct frames total | PASS (238.1 Hz; limit applied 16.7 ms) |
| phone-1x-s38 | r2 | yes | 238.1 | 2388 | 4.19 | **4.3** | 4.4 | 16.7 | 0 | 0 | 1 (1->1) | 2389 | 4.19 | 4.3 | 1.49 / 2.1 | 4.3 (238) | 0 | 0 | 0 · layer, 0 builds / 2846 direct frames total | PASS (238.1 Hz; limit applied 16.7 ms) |
| phone-1x-s41 | r1 | yes | 238.1 | 2372 | 4.21 | **4.3** | 4.4 | 33.3 | 3 | 0 | 1 (1->1) | 2373 | 4.21 | 4.3 | 1.5 / 2 | 4.3 (238) | 0 | 0 | 0 · layer, 0 builds / 2851 direct frames total | PASS (238.1 Hz; limit applied 16.7 ms) |
| phone-1x-s41 | r2 | yes | 238.1 | 2390 | 4.18 | **4.3** | 4.3 | 20.9 | 2 | 0 | 1 (1->1) | 2391 | 4.18 | 4.3 | 1.51 / 2.2 | 4.3 (238) | 0 | 0 | 0 · layer, 0 builds / 2889 direct frames total | PASS (238.1 Hz; limit applied 16.7 ms) |
| phone-1x-s41-dispoff | r1 | yes | 238.1 | 2381 | 4.2 | **4.3** | 4.4 | 29.2 | 2 | 0 | 1 (1->1) | 2382 | 4.2 | 4.3 | 1.47 / 2.1 | 4.3 (238) | 0 | 1 | 0 · layer, 0 builds / 2866 direct frames total | PASS (238.1 Hz; limit applied 16.7 ms) |
| phone-1x-s41-dispoff | r2 | yes | 238.1 | 2395 | 4.17 | **4.3** | 4.3 | 20.7 | 1 | 0 | 1 (1->1) | 2396 | 4.17 | 4.3 | 1.44 / 2 | 4.3 (237) | 0 | 0 | 0 · layer, 0 builds / 2881 direct frames total | PASS (238.1 Hz; limit applied 16.7 ms) |
| phone-4x-s38 | r1 | yes | 238.1 | 1092 | 9.15 | **16.6** | 20.9 | 70.8 | 38 | 1 | 1 (1->1) | 1093 | 9.15 | 15.2 | 7.09 / 10.4 | 12.6 (117) | 0 | 1 | 0 · layer, 0 builds / 1359 direct frames total | PASS (238.1 Hz; limit applied 16.7 ms) |
| phone-4x-s38 | r2 | yes | 238.1 | 1014 | 9.83 | **16.7** | 20.9 | 41.6 | 55 | 1 | 1 (1->1) | 1015 | 9.84 | 16.1 | 7.75 / 12.3 | 12.2 (110) | 0 | 0 | 0 · layer, 0 builds / 1248 direct frames total | FAIL (238.1 Hz; limit applied 4.41 ms; P95 16.7 ms) |
| phone-4x-s41 | r1 | yes | 238.1 | 939 | 10.64 | **12.7** | 20.9 | 71 | 29 | 3 | 1 (1->1) | 940 | 10.64 | 13.9 | 8.59 / 10.8 | 15.5 (91) | 0 | 0 | 0 · layer, 0 builds / 1148 direct frames total | PASS (238.1 Hz; limit applied 16.7 ms) |
| phone-4x-s41 | r2 | yes | 238.1 | 885 | 11.28 | **16.7** | 24.9 | 70.9 | 44 | 4 | 1 (1->1) | 886 | 11.28 | 15.9 | 8.86 / 11.6 | 17.3 (91) | 0 | 0 | 0 · layer, 0 builds / 1089 direct frames total | PASS (238.1 Hz; limit applied 16.7 ms) |
| phone-4x-s41-dispoff | r1 | yes | 238.1 | 867 | 11.53 | **16.7** | 25 | 96 | 43 | 3 | 1 (1->1) | 868 | 11.53 | 16.1 | 8.6 / 10.9 | 13.9 (117) | 0 | 0 | 0 · layer, 0 builds / 1125 direct frames total | PASS (238.1 Hz; limit applied 16.7 ms) |
| phone-4x-s41-dispoff | r2 | yes | 238.1 | 1083 | 9.23 | **12.6** | 16.7 | 33.4 | 10 | 1 | 1 (1->1) | 1084 | 9.23 | 12.2 | 7.41 / 9.4 | 13.6 (93) | 0 | 0 | 0 · layer, 0 builds / 1293 direct frames total | PASS (238.1 Hz; limit applied 16.7 ms) |

Verdict: FAIL — at least one requested valid run exceeded its measured one-vsync allowance or contained an unattributed gap > 250 ms.

## Per-run component times (ms PER CALLBACK inside the rAF callback; references wrapped at runtime, no game file edited)
| cell | rep | update mean/P95 | board draw mean/P95 | cast draw mean/P95 | our total mean/P95 | loop pauses (>250 ms gaps; at ms:gap) | cache MB before->after (s41) |
|---|---|---|---|---|---|---|---|
| desktop-1x-s38 | r1 | 0/0 | 0.97/1.3 | 1.3/1.8 | 2.31/3.1 | - | - |
| desktop-1x-s38 | r2 | 0/0 | 1.06/1.6 | 1.35/1.8 | 2.45/3.4 | - | - |
| desktop-1x-s41 | r1 | 0.01/0.1 | 0.98/1.4 | 1.34/1.8 | 2.37/3.1 | - | 19.61->20.77 |
| desktop-1x-s41 | r2 | 0/0 | 1.03/1.4 | 1.37/1.8 | 2.44/3.2 | - | 19.61->20.77 |
| desktop-1x-s41-dispoff | r1 | 0.01/0.1 | 1.15/1.7 | 1.4/2.1 | 2.59/3.9 | - | 0->0 |
| desktop-1x-s41-dispoff | r2 | 0.01/0 | 1.1/1.6 | 1.43/1.9 | 2.57/3.5 | - | 0->0 |
| desktop-4x-s38 | r1 | 0.04/0.2 | 4.36/6.5 | 5.4/7.9 | 9.97/13.8 | - | - |
| desktop-4x-s38 | r2 | 0.04/0.2 | 5.12/7.6 | 6.53/9.4 | 11.9/16.8 | - | - |
| desktop-4x-s41 | r1 | 0.03/0.2 | 4.25/6.4 | 5.38/7.5 | 9.82/13.6 | - | 19.61->20.77 |
| desktop-4x-s41 | r2 | 0.07/0.2 | 6.73/11.1 | 9.5/15.9 | 16.62/26.9 | - | 19.61->20.77 |
| desktop-4x-s41-dispoff | r1 | 0.04/0.2 | 4.75/7 | 6.14/9.1 | 11.12/16.1 | - | 0->0 |
| desktop-4x-s41-dispoff | r2 | 0.05/0.2 | 5.9/8.3 | 7.42/10 | 13.6/18.5 | - | 0->0 |
| phone-1x-s38 | r1 | 0/0 | 1.06/1.5 | 0.51/0.8 | 1.61/2.2 | - | - |
| phone-1x-s38 | r2 | 0/0 | 0.98/1.4 | 0.48/0.8 | 1.49/2.1 | - | - |
| phone-1x-s41 | r1 | 0.01/0 | 1.01/1.3 | 0.45/0.7 | 1.5/2 | - | 0->0 |
| phone-1x-s41 | r2 | 0/0 | 1/1.4 | 0.47/0.8 | 1.51/2.2 | - | 0->0 |
| phone-1x-s41-dispoff | r1 | 0/0 | 0.96/1.4 | 0.47/0.7 | 1.47/2.1 | - | 0->0 |
| phone-1x-s41-dispoff | r2 | 0/0 | 1.02/1.4 | 0.39/0.6 | 1.44/2 | - | 0->0 |
| phone-4x-s38 | r1 | 0.03/0.2 | 4.42/6.4 | 2.45/3.9 | 7.09/10.4 | - | - |
| phone-4x-s38 | r2 | 0.02/0.2 | 4.78/7.2 | 2.73/4.8 | 7.75/12.3 | - | - |
| phone-4x-s41 | r1 | 0.04/0.2 | 5.42/6.7 | 2.91/4.1 | 8.59/10.8 | - | 0->0 |
| phone-4x-s41 | r2 | 0.06/0.3 | 5.52/6.8 | 3.05/4.6 | 8.86/11.6 | - | 0->0 |
| phone-4x-s41-dispoff | r1 | 0.05/0.2 | 5.63/7 | 2.7/4 | 8.6/10.9 | - | 0->0 |
| phone-4x-s41-dispoff | r2 | 0.02/0.2 | 4.98/6.3 | 2.2/3.2 | 7.41/9.4 | - | 0->0 |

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
