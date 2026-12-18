# S45 step 1 — frame-time histogram of 10 s of PLAY (boardxl.html), headed Chrome

Generated 2026-09-13T18:19:27.777Z by tools/s45/histogram.mjs. Frame time = the delta between distinct rAF timestamps, 10 s after a 1 s warm-up, real round, seeded steering policy. PASS: P95 <= 16.7 ms. PASS*: 16.7 < P95 <= the measured display period x 1.05. FAIL: above that allowance or any unattributed gap > 250 ms. A run is INVALID if either throttle check fails, the page reports an error, or the collector drops a sample.

Display refresh measured on about:blank at rate 1 (median rAF delta): 238 Hz. PASS* uses each run's own measured period x 1.05 and prints that run's measured Hz.

FRAME = delta between DISTINCT rAF timestamps (what the display shows). CALLBACK = delta between consecutive rAF callbacks. GATE reads FRAME P95 and the run's measured display cadence; long gaps remain listed and force FAIL because lifecycle attribution is not collected yet.

| cell | rep | valid | display Hz | frames | FRAME mean | FRAME P95 | P99 | max | >16.7 | >33.4 | cb/vsync (first2s->last2s) | callbacks | CB mean | CB P95 | our/frame mean / P95 | warm-up CB P95 (n cb) | pauses | restarts | lights-layer rebuilds in window (ms mean/max) | GATE |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| desktop-4x-s38 | r1 | yes | 238.1 | 601 | 16.6 | **29** | 41.8 | 100 | 221 | 15 | 1 (1->1) | 602 | 16.59 | 27.1 | 13.3 / 21.2 | 18.5 (74) | 0 | 0 | 26 (3/6.2) · start-frame board excess 3.31/23.4, slice-frame 3.21/7.8/23.4 (83 slices), arrival-frame 0.41/4.2, direct-while-drift 12, uploadInFrame 0 · layer, 40 builds / 20 direct frames total | FAIL (238.1 Hz; limit applied 4.41 ms; P95 29 ms) |
| desktop-4x-s38 | r2 | yes | 238.1 | 451 | 22.16 | **40** | 66.5 | 101.7 | 311 | 40 | 1 (1->1) | 452 | 22.16 | 40.5 | 17.78 / 31.3 | 33.8 (42) | 0 | 0 | 27 (3.71/7.9) · start-frame board excess 3.5/9.1, slice-frame 4.18/9.1/14.9 (91 slices), arrival-frame 1.36/7.8, direct-while-drift 16, uploadInFrame 0 · layer, 39 builds / 31 direct frames total | FAIL (238.1 Hz; limit applied 4.41 ms; P95 40 ms) |
| desktop-4x-s38 | r3 | yes | 238.1 | 477 | 20.93 | **33.4** | 50 | 83.3 | 341 | 20 | 1 (1->1) | 478 | 20.93 | 35.3 | 16.6 / 24.4 | 35.7 (44) | 0 | 0 | 27 (3.27/4.6) · start-frame board excess 2.33/6.2, slice-frame 3.2/7.4/18.3 (82 slices), arrival-frame 1.06/6.4, direct-while-drift 11, uploadInFrame 0 · layer, 39 builds / 26 direct frames total | FAIL (238.1 Hz; limit applied 4.41 ms; P95 33.4 ms) |
| desktop-4x-s41 | r1 | INVALID RESULT | | | | | | | | | | | | | | | | | | INVALID: measurement.callbacksPerVsync summary missing/non-finite |
| desktop-4x-s41 | r2 | yes | 238.1 | 348 | 27.93 | **54.2** | 179.2 | 246 | 303 | 44 | 1 (1->1) | 348 | 27.21 | 44.2 | 19.33 / 28.9 | 32.6 (48) | 2 | 0 | 27 (3.49/6.9) · start-frame board excess 2.8/8, slice-frame 3.37/7.7/15.4 (103 slices), arrival-frame 0.74/4.2, direct-while-drift 13, uploadInFrame 0 · layer, 45 builds / 37 direct frames total | FAIL (238.1 Hz; limits: PASS <= 16.7 ms; PASS* <= 4.41 ms; 2 unattributed gaps > 250 ms) |
| desktop-4x-s41 | r3 | yes | 238.1 | 611 | 16.34 | **25.2** | 79 | 199.9 | 153 | 20 | 1 (1->1) | 612 | 16.33 | 25.3 | 11.75 / 18 | 20.4 (67) | 0 | 0 | 37 (2.31/3.6) · start-frame board excess 3.35/7.8, slice-frame 2.88/5.6/7.8 (91 slices), arrival-frame 0.85/6.6, direct-while-drift 10, uploadInFrame 0 · layer, 51 builds / 29 direct frames total | FAIL (238.1 Hz; limit applied 4.41 ms; P95 25.2 ms) |
| desktop-4x-s41-dispoff | r1 | yes | 238.1 | 546 | 18.25 | **29.2** | 41.9 | 62.5 | 298 | 14 | 1 (1->1) | 547 | 18.29 | 30.3 | 14.8 / 21.8 | 39.6 (44) | 0 | 0 | 33 (3.13/6.2) · start-frame board excess 2.73/17.7, slice-frame 2.76/8/17.7 (95 slices), arrival-frame 0.29/6.9, direct-while-drift 6, uploadInFrame 0 · layer, 44 builds / 21 direct frames total | FAIL (238.1 Hz; limit applied 4.41 ms; P95 29.2 ms) |
| desktop-4x-s41-dispoff | r2 | yes | 238.1 | 467 | 21.37 | **33.5** | 58.3 | 100 | 352 | 24 | 1 (1->1) | 468 | 21.36 | 34.9 | 16.73 / 23.4 | 39.7 (48) | 0 | 0 | 34 (3.43/5.1) · start-frame board excess 2.18/6.9, slice-frame 2.74/6.7/7.6 (101 slices), arrival-frame 0.19/3, direct-while-drift 14, uploadInFrame 0 · layer, 44 builds / 32 direct frames total | FAIL (238.1 Hz; limit applied 4.41 ms; P95 33.5 ms) |
| desktop-4x-s41-dispoff | r3 | yes | 238.1 | 580 | 17.15 | **29.2** | 41.8 | 83.4 | 247 | 18 | 1 (1->1) | 581 | 17.15 | 29.2 | 13.66 / 22.2 | 26.4 (65) | 0 | 0 | 28 (2.79/4.6) · start-frame board excess 2.77/5.5, slice-frame 3.32/7.4/8.3 (72 slices), arrival-frame 0.7/4.5, direct-while-drift 12, uploadInFrame 0 · layer, 38 builds / 25 direct frames total | FAIL (238.1 Hz; limit applied 4.41 ms; P95 29.2 ms) |
| phone-4x-s38 | r1 | yes | 238.1 | 959 | 10.42 | **16.7** | 25.1 | 76 | 48 | 5 | 1 (1->1) | 960 | 10.41 | 15.1 | 7.02 / 10.8 | 23.4 (66) | 0 | 0 | 0 · layer, 0 builds / 1136 direct frames total | FAIL (238.1 Hz; limit applied 4.41 ms; P95 16.7 ms) |
| phone-4x-s38 | r2 | yes | 238.1 | 863 | 11.56 | **20.7** | 29.2 | 66.6 | 76 | 4 | 1 (1->1) | 864 | 11.56 | 18.9 | 7.52 / 12.8 | 13.8 (97) | 0 | 0 | 0 · layer, 0 builds / 1074 direct frames total | FAIL (238.1 Hz; limit applied 4.41 ms; P95 20.7 ms) |
| phone-4x-s38 | r3 | yes | 238.1 | 907 | 11.02 | **16.9** | 25.1 | 62.7 | 73 | 1 | 1 (1->1) | 908 | 11.02 | 17.7 | 7.5 / 13.1 | 15.8 (98) | 0 | 0 | 0 · layer, 0 builds / 1132 direct frames total | FAIL (238.1 Hz; limit applied 4.41 ms; P95 16.9 ms) |
| phone-4x-s41 | r1 | yes | 238.1 | 935 | 10.68 | **16.8** | 25.1 | 79.1 | 63 | 5 | 1 (1->1) | 936 | 10.68 | 17.5 | 7.05 / 11.7 | 18.9 (89) | 0 | 0 | 0 · layer, 0 builds / 1133 direct frames total | FAIL (238.1 Hz; limit applied 4.41 ms; P95 16.8 ms) |
| phone-4x-s41 | r2 | yes | 238.1 | 769 | 12.99 | **20.8** | 33.4 | 158.4 | 96 | 7 | 1 (1->1) | 770 | 12.99 | 20.2 | 8.65 / 13.9 | 28.4 (59) | 0 | 0 | 0 · layer, 0 builds / 930 direct frames total | FAIL (238.1 Hz; limit applied 4.41 ms; P95 20.8 ms) |
| phone-4x-s41 | r3 | yes | 238.1 | 1021 | 9.78 | **16.6** | 24.9 | 137.5 | 37 | 3 | 1 (1->1) | 1022 | 9.78 | 14.4 | 6.45 / 10 | 9.8 (126) | 0 | 0 | 0 · layer, 0 builds / 1289 direct frames total | PASS (238.1 Hz; limit applied 16.7 ms) |
| phone-4x-s41-dispoff | r1 | yes | 238.1 | 825 | 12.12 | **20.7** | 33.3 | 79.1 | 86 | 8 | 1 (1->1) | 826 | 12.12 | 19.6 | 8 / 13.7 | 27 (64) | 0 | 0 | 0 · layer, 0 builds / 995 direct frames total | FAIL (238.1 Hz; limit applied 4.41 ms; P95 20.7 ms) |
| phone-4x-s41-dispoff | r2 | yes | 238.1 | 870 | 11.48 | **16.7** | 29.1 | 100.1 | 47 | 7 | 1 (1->1) | 871 | 11.48 | 15.8 | 7.76 / 11.1 | 17.6 (90) | 0 | 1 | 0 · layer, 0 builds / 1068 direct frames total | FAIL (238.1 Hz; limit applied 4.41 ms; P95 16.7 ms) |
| phone-4x-s41-dispoff | r3 | yes | 238.1 | 865 | 11.49 | **20.9** | 41.6 | 116.7 | 101 | 11 | 1 (1->1) | 866 | 11.52 | 21.8 | 7.55 / 14.3 | 13.2 (116) | 0 | 0 | 0 · layer, 0 builds / 1089 direct frames total | FAIL (238.1 Hz; limit applied 4.41 ms; P95 20.9 ms) |

Verdict: INVALID — desktop-4x-s41-r1: measurement.callbacksPerVsync summary missing/non-finite. The matrix cannot PASS; another requested attempt also failed.

## Per-run component times (ms PER CALLBACK inside the rAF callback; references wrapped at runtime, no game file edited)
| cell | rep | update mean/P95 | board draw mean/P95 | cast draw mean/P95 | our total mean/P95 | loop pauses (>250 ms gaps; at ms:gap) | cache MB before->after (s41) |
|---|---|---|---|---|---|---|---|
| desktop-4x-s38 | r1 | 0.05/0.2 | 5.22/8.6 | 7.75/12.5 | 13.3/21.2 | - | - |
| desktop-4x-s38 | r2 | 0.06/0.3 | 6.76/12.2 | 10.45/18.7 | 17.77/31.3 | - | - |
| desktop-4x-s38 | r3 | 0.07/0.3 | 6.29/10.1 | 9.85/14.8 | 16.59/24.4 | - | - |
| desktop-4x-s41 | r2 | 0.08/0.4 | 6.73/10.5 | 12.08/18.5 | 19.29/28.9 | 5409.2:260.5 8870.4:266 | 13.61->18.64 |
| desktop-4x-s41 | r3 | 0.08/0.3 | 4.46/7.2 | 6.98/11.1 | 11.76/18 | - | 13.61->18.64 |
| desktop-4x-s41-dispoff | r1 | 0.04/0.2 | 5.67/8.3 | 8.78/13.1 | 14.8/21.8 | - | 0->0 |
| desktop-4x-s41-dispoff | r2 | 0.09/0.4 | 6.3/9.1 | 10/14.2 | 16.73/23.4 | - | 0->0 |
| desktop-4x-s41-dispoff | r3 | 0.06/0.2 | 5.18/8.7 | 8.15/13.7 | 13.67/22.2 | - | 0->0 |
| phone-4x-s38 | r1 | 0.03/0.2 | 5.04/6.6 | 1.71/4 | 7.02/10.6 | - | - |
| phone-4x-s38 | r2 | 0.05/0.2 | 5.01/7.3 | 2.15/5.2 | 7.52/12.8 | - | - |
| phone-4x-s38 | r3 | 0.04/0.2 | 5.14/7.7 | 2.04/5.1 | 7.5/13.1 | - | - |
| phone-4x-s41 | r1 | 0.06/0.3 | 4.71/6.8 | 2.02/4.8 | 7.06/11.7 | - | 0->0 |
| phone-4x-s41 | r2 | 0.04/0.2 | 5.53/8 | 2.77/5.4 | 8.65/13.9 | - | 0->0 |
| phone-4x-s41 | r3 | 0.05/0.3 | 4.3/5.9 | 1.88/4.2 | 6.45/10 | - | 0->0 |
| phone-4x-s41-dispoff | r1 | 0.08/0.4 | 5.63/8.3 | 1.98/4.8 | 8/13.7 | - | 0->0 |
| phone-4x-s41-dispoff | r2 | 0.05/0.2 | 5.46/6.9 | 2.01/4.3 | 7.77/11.1 | - | 0->0 |
| phone-4x-s41-dispoff | r3 | 0.06/0.2 | 5.1/8.4 | 2.13/5.7 | 7.59/14.4 | - | 0->0 |

## Ticks (rAF callbacks) per display frame, per second from round start (second 0 = warm-up). 1.0 = one paint per frame.
| cell | rep | s0 | s1 | s2 | s3 | s4 | s5 | s6 | s7 | s8 | s9 | s10 | s11 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| desktop-4x-s38 | r1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| desktop-4x-s38 | r2 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| desktop-4x-s38 | r3 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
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
