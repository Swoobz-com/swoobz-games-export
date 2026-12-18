# S45 step 1 â€” frame-time histogram of 10 s of PLAY (boardxl.html), headed Chrome

Generated 2026-09-13T18:05:33.431Z by tools/s45/histogram.mjs. Frame time = the delta between distinct rAF timestamps, 10 s after a 1 s warm-up, real round, seeded steering policy. PASS: P95 <= 16.7 ms. PASS*: 16.7 < P95 <= the measured display period x 1.05. FAIL: above that allowance or any unattributed gap > 250 ms. A run is INVALID if either throttle check fails, the page reports an error, or the collector drops a sample.

Display refresh measured on about:blank at rate 1 (median rAF delta): 238 Hz. PASS* uses each run's own measured period x 1.05 and prints that run's measured Hz.

FRAME = delta between DISTINCT rAF timestamps (what the display shows). CALLBACK = delta between consecutive rAF callbacks. GATE reads FRAME P95 and the run's measured display cadence; long gaps remain listed and force FAIL because lifecycle attribution is not collected yet.

| cell | rep | valid | display Hz | frames | FRAME mean | FRAME P95 | P99 | max | >16.7 | >33.4 | cb/vsync (first2s->last2s) | callbacks | CB mean | CB P95 | our/frame mean / P95 | warm-up CB P95 (n cb) | pauses | restarts | lights-layer rebuilds in window (ms mean/max) | GATE |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| desktop-1x-s38 | r1 | yes | 238.1 | 2193 | 4.56 | **8.3** | 8.4 | 37.6 | 1 | 1 | 1 (1->1) | 2194 | 4.56 | 5.9 | 2.28 / 3.4 | 5 (235) | 0 | 0 | 27 (0.54/1) Â· start-frame board excess 1.32/2.2, slice-frame 1.32/2.1/2.2 (40 slices), arrival-frame 0.03/0.7, direct-while-drift 0, uploadInFrame 0 Â· layer, 40 builds / 6 direct frames total | PASS (238.1 Hz; limit applied 16.7 ms) |
| desktop-1x-s38 | r2 | yes | 238.1 | 1762 | 5.67 | **8.4** | 12.6 | 50 | 9 | 4 | 1 (1->1) | 1763 | 5.67 | 7.3 | 3.04 / 4.6 | 8.5 (167) | 0 | 0 | 33 (0.69/1.4) Â· start-frame board excess 1.93/3.7, slice-frame 1.93/3/3.7 (42 slices), arrival-frame 0.12/1.7, direct-while-drift 2, uploadInFrame 0 Â· layer, 41 builds / 10 direct frames total | PASS (238.1 Hz; limit applied 16.7 ms) |
| desktop-1x-s41 | r1 | yes | 238.1 | 1894 | 5.28 | **8.4** | 8.5 | 41.6 | 1 | 1 | 1 (1->1) | 1895 | 5.27 | 6.7 | 2.74 / 3.8 | 7.8 (176) | 0 | 0 | 34 (0.62/1) Â· start-frame board excess 1.82/4.3, slice-frame 1.82/2.9/4.3 (48 slices), arrival-frame 0.08/0.7, direct-while-drift 4, uploadInFrame 0 Â· layer, 48 builds / 13 direct frames total | PASS (238.1 Hz; limit applied 16.7 ms) |
| desktop-1x-s41 | r2 | yes | 238.1 | 1893 | 5.28 | **8.4** | 8.5 | 45.6 | 2 | 1 | 1 (1->1) | 1894 | 5.28 | 6.4 | 2.63 / 3.7 | 6.7 (184) | 0 | 0 | 33 (0.54/0.8) Â· start-frame board excess 1.6/5.1, slice-frame 1.6/3.1/5.1 (43 slices), arrival-frame 0/0.3, direct-while-drift 4, uploadInFrame 0 Â· layer, 42 builds / 14 direct frames total | PASS (238.1 Hz; limit applied 16.7 ms) |
| desktop-1x-s41-dispoff | r1 | yes | 238.1 | 1886 | 5.3 | **8.4** | 8.5 | 41.7 | 2 | 1 | 1 (1->1) | 1887 | 5.3 | 6.9 | 2.86 / 3.8 | 8.8 (168) | 0 | 0 | 33 (0.61/1) Â· start-frame board excess 1.62/3.3, slice-frame 1.62/2.4/3.3 (44 slices), arrival-frame 0.14/1.3, direct-while-drift 4, uploadInFrame 0 Â· layer, 44 builds / 13 direct frames total | PASS (238.1 Hz; limit applied 16.7 ms) |
| desktop-1x-s41-dispoff | r2 | yes | 238.1 | 1676 | 5.96 | **8.5** | 12.6 | 87.7 | 10 | 1 | 1 (1->1) | 1677 | 5.96 | 7.8 | 3.21 / 5.1 | 7.4 (173) | 0 | 0 | 33 (0.74/1.6) Â· start-frame board excess 2.59/17.1, slice-frame 2.59/4.1/17.1 (42 slices), arrival-frame 0.36/5, direct-while-drift 6, uploadInFrame 0 Â· layer, 42 builds / 16 direct frames total | PASS (238.1 Hz; limit applied 16.7 ms) |
| desktop-4x-s38 | r1 | yes | 238.1 | 459 | 21.76 | **37.4** | 45.8 | 54.1 | 346 | 29 | 1 (1->1) | 460 | 21.73 | 35.8 | 17.1 / 27.2 | 56.5 (33) | 0 | 0 | 31 (3.27/5.6) Â· start-frame board excess 2.17/6.8, slice-frame 2.99/8/10.5 (94 slices), arrival-frame 0.71/5, direct-while-drift 12, uploadInFrame 0 Â· layer, 42 builds / 26 direct frames total | FAIL (238.1 Hz; limit applied 4.41 ms; P95 37.4 ms) |
| desktop-4x-s38 | r2 | yes | 238.1 | 387 | 25.16 | **50** | 79.1 | 128.9 | 294 | 68 | 1 (1->1) | 388 | 25.14 | 53.9 | 19.72 / 41.5 | 51.4 (46) | 1 | 0 | 27 (3.92/13.3) Â· start-frame board excess 8.66/81.7, slice-frame 7.05/21.5/81.7 (91 slices), arrival-frame 1.89/11.7, direct-while-drift 22, uploadInFrame 0 Â· layer, 40 builds / 44 direct frames total | FAIL (238.1 Hz; limits: PASS <= 16.7 ms; PASS* <= 4.41 ms; 1 unattributed gap > 250 ms) |
| desktop-4x-s41 | r1 | yes | 238.1 | 536 | 18.63 | **29.2** | 41.8 | 91.8 | 290 | 16 | 1 (1->1) | 537 | 18.64 | 29.7 | 14.61 / 20.9 | 25.8 (57) | 0 | 0 | 29 (2.85/4) Â· start-frame board excess 2.32/5.1, slice-frame 2.36/4.7/5.5 (95 slices), arrival-frame 0.7/10, direct-while-drift 5, uploadInFrame 0 Â· layer, 46 builds / 32 direct frames total | FAIL (238.1 Hz; limit applied 4.41 ms; P95 29.2 ms) |
| desktop-4x-s41 | r2 | yes | 238.1 | 406 | 23.86 | **45.7** | 116.6 | 233.3 | 290 | 42 | 1 (1->1) | 406 | 23.31 | 40.7 | 16.7 / 28.8 | 26 (57) | 2 | 0 | 28 (3.14/5.7) Â· start-frame board excess 3.84/23, slice-frame 3.92/10.4/23 (92 slices), arrival-frame 1.01/6.4, direct-while-drift 17, uploadInFrame 0 Â· layer, 43 builds / 39 direct frames total | FAIL (238.1 Hz; limits: PASS <= 16.7 ms; PASS* <= 4.41 ms; 2 unattributed gaps > 250 ms) |
| desktop-4x-s41-dispoff | r1 | yes | 238.1 | 668 | 14.93 | **29** | 45.8 | 58.4 | 165 | 14 | 1 (1->1) | 669 | 14.93 | 27.4 | 11.82 / 20.5 | 26 (62) | 0 | 0 | 35 (3.12/12.9) Â· start-frame board excess 3.86/14.7, slice-frame 4.08/11.2/16.6 (87 slices), arrival-frame 1.53/14.7, direct-while-drift 12, uploadInFrame 0 Â· layer, 41 builds / 27 direct frames total | FAIL (238.1 Hz; limit applied 4.41 ms; P95 29 ms) |
| desktop-4x-s41-dispoff | r2 | yes | 238.1 | 331 | 30.13 | **62.4** | 91.7 | 133.4 | 296 | 84 | 1 (1->1) | 332 | 30.12 | 59.8 | 23.12 / 41.2 | 31.6 (46) | 0 | 0 | 32 (4.48/16.1) Â· start-frame board excess 5.58/44.6, slice-frame 4.36/12/44.6 (107 slices), arrival-frame 1.23/10.3, direct-while-drift 20, uploadInFrame 0 Â· layer, 42 builds / 34 direct frames total | FAIL (238.1 Hz; limit applied 4.41 ms; P95 62.4 ms) |
| phone-1x-s38 | r1 | yes | 238.1 | 2384 | 4.19 | **4.3** | 4.3 | 20.9 | 3 | 0 | 1 (1->1) | 2385 | 4.19 | 4.3 | 1.39 / 2.1 | 4.3 (238) | 0 | 1 | 0 Â· layer, 0 builds / 2868 direct frames total | PASS (238.1 Hz; limit applied 16.7 ms) |
| phone-1x-s38 | r2 | yes | 238.1 | 2357 | 4.24 | **4.3** | 4.3 | 66.6 | 3 | 1 | 1 (1->1) | 2358 | 4.24 | 4.3 | 1.58 / 2.3 | 4.3 (237) | 0 | 0 | 0 Â· layer, 0 builds / 2811 direct frames total | PASS (238.1 Hz; limit applied 16.7 ms) |
| phone-1x-s41 | r1 | yes | 238.1 | 2365 | 4.23 | **4.3** | 4.3 | 41.8 | 3 | 1 | 1 (1->1) | 2366 | 4.23 | 4.3 | 1.41 / 2.1 | 4.3 (238) | 0 | 0 | 0 Â· layer, 0 builds / 2835 direct frames total | PASS (238.1 Hz; limit applied 16.7 ms) |
| phone-1x-s41 | r2 | yes | 238.1 | 2370 | 4.22 | **4.3** | 4.3 | 33.4 | 2 | 0 | 1 (1->1) | 2371 | 4.22 | 4.3 | 1.47 / 2.2 | 4.5 (238) | 0 | 0 | 0 Â· layer, 0 builds / 2859 direct frames total | PASS (238.1 Hz; limit applied 16.7 ms) |
| phone-1x-s41-dispoff | r1 | yes | 238.1 | 2368 | 4.22 | **4.3** | 4.3 | 29.3 | 4 | 0 | 1 (1->1) | 2369 | 4.22 | 4.3 | 1.33 / 1.9 | 4.3 (238) | 0 | 0 | 0 Â· layer, 0 builds / 2853 direct frames total | PASS (238.1 Hz; limit applied 16.7 ms) |
| phone-1x-s41-dispoff | r2 | yes | 238.1 | 2354 | 4.25 | **4.3** | 4.5 | 37.8 | 5 | 1 | 1 (1->1) | 2355 | 4.25 | 4.6 | 1.61 / 2.5 | 4.9 (237) | 0 | 0 | 0 Â· layer, 0 builds / 2841 direct frames total | PASS (238.1 Hz; limit applied 16.7 ms) |
| phone-4x-s38 | r1 | yes | 238.1 | 1048 | 9.53 | **16.7** | 21 | 46.6 | 48 | 5 | 1 (1->1) | 1049 | 9.54 | 15.5 | 6.38 / 10.7 | 15.2 (106) | 0 | 1 | 0 Â· layer, 0 builds / 1278 direct frames total | PASS (238.1 Hz; limit applied 16.7 ms) |
| phone-4x-s38 | r2 | yes | 238.1 | 868 | 11.45 | **16.8** | 29.2 | 158.4 | 75 | 3 | 1 (1->1) | 869 | 11.54 | 18.2 | 7.64 / 11.8 | 15.4 (92) | 0 | 0 | 0 Â· layer, 0 builds / 1066 direct frames total | FAIL (238.1 Hz; limit applied 4.41 ms; P95 16.8 ms) |
| phone-4x-s41 | r1 | yes | 238.1 | 723 | 13.8 | **25.1** | 45.8 | 133.3 | 140 | 19 | 1 (1->1) | 724 | 13.8 | 27.5 | 9.15 / 18.2 | 18.8 (97) | 0 | 0 | 0 Â· layer, 0 builds / 913 direct frames total | FAIL (238.1 Hz; limit applied 4.41 ms; P95 25.1 ms) |
| phone-4x-s41 | r2 | yes | 238.1 | 1079 | 9.25 | **16.6** | 24.9 | 79.3 | 39 | 7 | 1 (1->1) | 1080 | 9.26 | 14.5 | 5.99 / 9.8 | 14.1 (101) | 0 | 0 | 0 Â· layer, 0 builds / 1307 direct frames total | PASS (238.1 Hz; limit applied 16.7 ms) |
| phone-4x-s41-dispoff | r1 | yes | 238.1 | 687 | 14.54 | **25** | 37.6 | 233.3 | 131 | 10 | 1 (1->1) | 688 | 14.54 | 23.7 | 9.93 / 16 | 24.7 (68) | 0 | 0 | 0 Â· layer, 0 builds / 856 direct frames total | FAIL (238.1 Hz; limit applied 4.41 ms; P95 25 ms) |
| phone-4x-s41-dispoff | r2 | yes | 238.1 | 1088 | 9.18 | **12.7** | 20.8 | 83.3 | 31 | 3 | 1 (1->1) | 1089 | 9.18 | 13.8 | 6.12 / 9.8 | 17.4 (85) | 0 | 0 | 0 Â· layer, 0 builds / 1285 direct frames total | PASS (238.1 Hz; limit applied 16.7 ms) |

Verdict: FAIL â€” at least one requested valid run exceeded its measured one-vsync allowance or contained an unattributed gap > 250 ms.

## Per-run component times (ms PER CALLBACK inside the rAF callback; references wrapped at runtime, no game file edited)
| cell | rep | update mean/P95 | board draw mean/P95 | cast draw mean/P95 | our total mean/P95 | loop pauses (>250 ms gaps; at ms:gap) | cache MB before->after (s41) |
|---|---|---|---|---|---|---|---|
| desktop-1x-s38 | r1 | 0/0 | 1/1.4 | 1.25/2 | 2.28/3.4 | - | - |
| desktop-1x-s38 | r2 | 0.02/0.1 | 1.25/2 | 1.73/2.6 | 3.03/4.6 | - | - |
| desktop-1x-s41 | r1 | 0/0 | 1.15/1.7 | 1.54/2.3 | 2.74/3.8 | - | 19.61->19.85 |
| desktop-1x-s41 | r2 | 0.01/0 | 1.11/1.5 | 1.47/2.3 | 2.63/3.7 | - | 19.61->19.85 |
| desktop-1x-s41-dispoff | r1 | 0.01/0.1 | 1.12/1.5 | 1.69/2.4 | 2.86/3.8 | - | 0->0 |
| desktop-1x-s41-dispoff | r2 | 0.01/0 | 1.35/2.1 | 1.81/2.8 | 3.21/5.1 | - | 0->0 |
| desktop-4x-s38 | r1 | 0.06/0.2 | 6.34/11.3 | 10.28/16.5 | 17.1/26.8 | - | - |
| desktop-4x-s38 | r2 | 0.15/0.5 | 7.15/17 | 12.16/27.8 | 19.96/41.5 | 6607:253.6 | - |
| desktop-4x-s41 | r1 | 0.08/0.4 | 5.46/8.2 | 8.78/13.2 | 14.6/20.9 | - | 19.61->19.85 |
| desktop-4x-s41 | r2 | 0.05/0.2 | 5.89/9.8 | 10.33/18 | 16.69/28.8 | 6995.4:250.5 8736.3:281.2 | 13.61->18.64 |
| desktop-4x-s41-dispoff | r1 | 0.04/0.2 | 4.78/8.2 | 6.76/12.1 | 11.82/20.5 | - | 0->0 |
| desktop-4x-s41-dispoff | r2 | 0.18/0.4 | 8.62/16.3 | 13.81/27.6 | 23.12/41.2 | - | 0->0 |
| phone-1x-s38 | r1 | 0/0 | 1.16/1.6 | 0.19/0.6 | 1.39/2.1 | - | - |
| phone-1x-s38 | r2 | 0.01/0.1 | 1.28/1.7 | 0.24/0.8 | 1.58/2.3 | - | - |
| phone-1x-s41 | r1 | 0/0 | 1.14/1.6 | 0.22/0.8 | 1.41/2.1 | - | 0->0 |
| phone-1x-s41 | r2 | 0.01/0.1 | 1.18/1.6 | 0.24/0.8 | 1.47/2.2 | - | 0->0 |
| phone-1x-s41-dispoff | r1 | 0.01/0.1 | 1.02/1.5 | 0.26/0.7 | 1.33/1.9 | - | 0->0 |
| phone-1x-s41-dispoff | r2 | 0.01/0.1 | 1.3/1.8 | 0.25/0.8 | 1.61/2.5 | - | 0->0 |
| phone-4x-s38 | r1 | 0.03/0.2 | 4.61/7 | 1.49/3.9 | 6.37/10.7 | - | - |
| phone-4x-s38 | r2 | 0.03/0.2 | 4.85/6.6 | 2.48/5 | 7.64/11.8 | - | - |
| phone-4x-s41 | r1 | 0.08/0.3 | 5.95/10.2 | 2.82/7.9 | 9.16/18.2 | - | 0->0 |
| phone-4x-s41 | r2 | 0.05/0.2 | 4.5/6.5 | 1.22/3.5 | 6/9.8 | - | 0->0 |
| phone-4x-s41-dispoff | r1 | 0.07/0.4 | 5.89/8.9 | 3.63/6.5 | 9.93/16 | - | 0->0 |
| phone-4x-s41-dispoff | r2 | 0.03/0.2 | 4.42/6.3 | 1.47/3.6 | 6.12/9.8 | - | 0->0 |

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
