# S45 step 1 — frame-time histogram of 10 s of PLAY (boardxl.html), headed Chrome

Generated 2026-09-13T17:50:33.186Z by tools/s45/histogram.mjs. Frame time = the delta between distinct rAF timestamps, 10 s after a 1 s warm-up, real round, seeded steering policy. PASS: P95 <= 16.7 ms. PASS*: 16.7 < P95 <= the measured display period x 1.05. FAIL: above that allowance or any unattributed gap > 250 ms. A run is INVALID if either throttle check fails, the page reports an error, or the collector drops a sample.

Display refresh measured on about:blank at rate 1 (median rAF delta): 238 Hz. PASS* uses each run's own measured period x 1.05 and prints that run's measured Hz.

FRAME = delta between DISTINCT rAF timestamps (what the display shows). CALLBACK = delta between consecutive rAF callbacks. GATE reads FRAME P95 and the run's measured display cadence; long gaps remain listed and force FAIL because lifecycle attribution is not collected yet.

| cell | rep | valid | display Hz | frames | FRAME mean | FRAME P95 | P99 | max | >16.7 | >33.4 | cb/vsync (first2s->last2s) | callbacks | CB mean | CB P95 | our/frame mean / P95 | warm-up CB P95 (n cb) | pauses | restarts | lights-layer rebuilds in window (ms mean/max) | GATE |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| desktop-1x-s38 | r1 | yes | 238.1 | 1869 | 5.35 | **8.4** | 8.5 | 49.9 | 3 | 1 | 1 (1->1) | 1870 | 5.35 | 6.5 | 2.82 / 3.8 | 7 (174) | 0 | 0 | 30 (0.65/1.5) · start-frame board excess 1.72/2.4, slice-frame 1.72/2.4/2.4 (41 slices), arrival-frame 0.1/0.6, direct-while-drift 4, uploadInFrame 0 · layer, 41 builds / 10 direct frames total | PASS (238.1 Hz; limit applied 16.7 ms) |
| desktop-1x-s38 | r2 | yes | 238.1 | 1661 | 6.02 | **8.4** | 12.6 | 57.6 | 6 | 2 | 1 (1->1) | 1662 | 6.02 | 8.2 | 3.5 / 5.2 | 7.4 (168) | 0 | 0 | 31 (0.77/1.4) · start-frame board excess 2.09/3.2, slice-frame 2.09/3.1/3.2 (44 slices), arrival-frame 0.32/3.1, direct-while-drift 3, uploadInFrame 0 · layer, 43 builds / 11 direct frames total | PASS (238.1 Hz; limit applied 16.7 ms) |
| desktop-1x-s41 | r1 | yes | 238.1 | 1836 | 5.44 | **8.4** | 8.6 | 33.3 | 4 | 0 | 1 (1->1) | 1837 | 5.44 | 6.7 | 2.82 / 4 | 6.7 (176) | 0 | 0 | 34 (0.6/1.3) · start-frame board excess 1.75/2.9, slice-frame 1.75/2.8/2.9 (46 slices), arrival-frame 0.15/0.7, direct-while-drift 3, uploadInFrame 0 · layer, 46 builds / 9 direct frames total | PASS (238.1 Hz; limit applied 16.7 ms) |
| desktop-1x-s41 | r2 | yes | 238.1 | 1975 | 5.06 | **8.4** | 8.4 | 45.7 | 3 | 2 | 1 (1->1) | 1976 | 5.06 | 6.2 | 2.66 / 3.7 | 6.4 (193) | 0 | 0 | 34 (0.59/1.6) · start-frame board excess 1.64/3.2, slice-frame 1.64/3.1/3.2 (48 slices), arrival-frame 0.08/1, direct-while-drift 2, uploadInFrame 0 · layer, 48 builds / 13 direct frames total | PASS (238.1 Hz; limit applied 16.7 ms) |
| desktop-1x-s41-dispoff | r1 | yes | 238.1 | 1871 | 5.32 | **8.4** | 8.5 | 33.4 | 1 | 0 | 1 (1->1) | 1872 | 5.32 | 6.9 | 2.91 / 4.1 | 8.5 (155) | 0 | 0 | 34 (0.59/1) · start-frame board excess 1.68/3, slice-frame 1.68/2.9/3 (44 slices), arrival-frame 0.19/0.7, direct-while-drift 6, uploadInFrame 0 · layer, 44 builds / 14 direct frames total | PASS (238.1 Hz; limit applied 16.7 ms) |
| desktop-1x-s41-dispoff | r2 | yes | 238.1 | 1853 | 5.39 | **8.4** | 8.5 | 33.3 | 3 | 0 | 1 (1->1) | 1854 | 5.39 | 6.8 | 2.93 / 4 | 7.4 (173) | 0 | 0 | 33 (0.65/1) · start-frame board excess 1.75/3.4, slice-frame 1.75/2.6/3.4 (40 slices), arrival-frame 0.11/1.5, direct-while-drift 4, uploadInFrame 0 · layer, 40 builds / 12 direct frames total | PASS (238.1 Hz; limit applied 16.7 ms) |
| desktop-4x-s38 | r1 | yes | 238.1 | 604 | 16.53 | **25** | 37.3 | 58.3 | 231 | 9 | 1 (1->1) | 605 | 16.56 | 25.4 | 13.23 / 18.3 | 47.7 (38) | 0 | 0 | 28 (2.53/3.8) · start-frame board excess 2.84/7.7, slice-frame 2.68/6.7/7.7 (76 slices), arrival-frame 0.74/6.3, direct-while-drift 9, uploadInFrame 0 · layer, 39 builds / 27 direct frames total | FAIL (238.1 Hz; limit applied 4.41 ms; P95 25 ms) |
| desktop-4x-s38 | r2 | yes | 238.1 | 458 | 21.81 | **33.4** | 45.6 | 54.1 | 367 | 24 | 1 (1->1) | 459 | 21.81 | 34.4 | 17.54 / 26 | 41.9 (42) | 0 | 0 | 27 (3.18/5.7) · start-frame board excess 2.56/8.1, slice-frame 2.95/6.6/11.3 (85 slices), arrival-frame 0.34/4.2, direct-while-drift 8, uploadInFrame 0 · layer, 41 builds / 18 direct frames total | FAIL (238.1 Hz; limit applied 4.41 ms; P95 33.4 ms) |
| desktop-4x-s41 | r1 | yes | 238.1 | 379 | 25.56 | **45.9** | 125 | 241.7 | 327 | 33 | 1 (1->1) | 380 | 25.48 | 43.1 | 18 / 25.1 | 36.8 (44) | 1 | 0 | 25 (2.81/4.2) · start-frame board excess 2.06/5.5, slice-frame 2.41/5.2/9.7 (91 slices), arrival-frame 0.98/9.3, direct-while-drift 12, uploadInFrame 0 · layer, 43 builds / 35 direct frames total | FAIL (238.1 Hz; limits: PASS <= 16.7 ms; PASS* <= 4.41 ms; 1 unattributed gap > 250 ms) |
| desktop-4x-s41 | r2 | yes | 238.1 | 275 | 33.02 | **70.7** | 141.6 | 241.6 | 243 | 87 | 1 (1->1) | 277 | 33.8 | 70.6 | 23.35 / 45.3 | 120 (16) | 2 | 0 | 28 (3.55/6.3) · start-frame board excess 3.19/11.5, slice-frame 3.03/9.4/11.5 (108 slices), arrival-frame 0.99/11.5, direct-while-drift 17, uploadInFrame 0 · layer, 43 builds / 43 direct frames total | FAIL (238.1 Hz; limits: PASS <= 16.7 ms; PASS* <= 4.41 ms; 2 unattributed gaps > 250 ms) |
| desktop-4x-s41-dispoff | r1 | yes | 238.1 | 395 | 25.23 | **50** | 70.9 | 137.7 | 336 | 52 | 1 (1->1) | 396 | 25.29 | 52 | 19.61 / 34.7 | 44.7 (36) | 0 | 0 | 30 (3.76/7.8) · start-frame board excess 3.86/16.8, slice-frame 4.76/15.6/29.3 (104 slices), arrival-frame 0.68/14.4, direct-while-drift 20, uploadInFrame 0 · layer, 44 builds / 42 direct frames total | FAIL (238.1 Hz; limit applied 4.41 ms; P95 50 ms) |
| desktop-4x-s41-dispoff | r2 | yes | 238.1 | 440 | 22.67 | **37.6** | 54.2 | 112.7 | 344 | 34 | 1 (1->1) | 441 | 22.66 | 38.8 | 18.04 / 29.8 | 33.8 (53) | 0 | 0 | 32 (3.08/7.5) · start-frame board excess 2.99/17.1, slice-frame 3.54/8.7/17.1 (78 slices), arrival-frame 1.79/19, direct-while-drift 13, uploadInFrame 0 · layer, 40 builds / 27 direct frames total | FAIL (238.1 Hz; limit applied 4.41 ms; P95 37.6 ms) |
| phone-1x-s38 | r1 | yes | 238.1 | 2369 | 4.22 | **4.3** | 4.4 | 29.9 | 3 | 0 | 1 (1->1) | 2370 | 4.22 | 4.4 | 1.61 / 2.4 | 4.3 (237) | 0 | 0 | 0 · layer, 0 builds / 2848 direct frames total | PASS (238.1 Hz; limit applied 16.7 ms) |
| phone-1x-s38 | r2 | yes | 238.1 | 2334 | 4.28 | **4.3** | 8.3 | 59.3 | 3 | 1 | 1 (1->1) | 2335 | 4.28 | 4.8 | 1.76 / 2.7 | 5.5 (225) | 0 | 0 | 0 · layer, 0 builds / 2803 direct frames total | PASS (238.1 Hz; limit applied 16.7 ms) |
| phone-1x-s41 | r1 | yes | 238.1 | 2354 | 4.25 | **4.3** | 8.3 | 47.5 | 2 | 1 | 1 (1->1) | 2355 | 4.25 | 4.8 | 1.83 / 2.7 | 5.1 (235) | 0 | 0 | 0 · layer, 0 builds / 2856 direct frames total | PASS (238.1 Hz; limit applied 16.7 ms) |
| phone-1x-s41 | r2 | yes | 238.1 | 2377 | 4.21 | **4.3** | 4.4 | 25 | 3 | 0 | 1 (1->1) | 2378 | 4.21 | 4.3 | 1.52 / 2.3 | 4.5 (237) | 0 | 0 | 0 · layer, 0 builds / 2856 direct frames total | PASS (238.1 Hz; limit applied 16.7 ms) |
| phone-1x-s41-dispoff | r1 | yes | 238.1 | 2346 | 4.26 | **4.3** | 7.6 | 33.3 | 7 | 0 | 1 (1->1) | 2347 | 4.26 | 4.5 | 1.59 / 2.3 | 4.5 (236) | 0 | 0 | 0 · layer, 0 builds / 2816 direct frames total | PASS (238.1 Hz; limit applied 16.7 ms) |
| phone-1x-s41-dispoff | r2 | yes | 238.1 | 2313 | 4.32 | **4.3** | 8.3 | 87.4 | 5 | 2 | 1 (1->1) | 2314 | 4.32 | 5.1 | 1.83 / 2.7 | 5.1 (240) | 0 | 0 | 0 · layer, 0 builds / 2818 direct frames total | PASS (238.1 Hz; limit applied 16.7 ms) |
| phone-4x-s38 | r1 | NO: after-run throttle ratio 2.29 < 2.5 | 238.1 | 698 | 14.29 | **20.9** | 29.3 | 50 | 141 | 5 | 1 (1->1) | 699 | 14.29 | 21.3 | 9.8 / 15 | 20.4 (69) | 0 | 0 | 0 · layer, 0 builds / 855 direct frames total | INVALID |
| phone-4x-s38 | r2 | yes | 238.1 | 683 | 14.62 | **25** | 37.6 | 179.2 | 160 | 12 | 1 (1->1) | 684 | 14.62 | 24.8 | 10.01 / 16.6 | 25.6 (61) | 0 | 0 | 0 · layer, 0 builds / 830 direct frames total | FAIL (238.1 Hz; limit applied 4.41 ms; P95 25 ms) |
| phone-4x-s41 | r1 | yes | 238.1 | 652 | 15.29 | **25.1** | 41.9 | 79.2 | 201 | 14 | 1 (1->1) | 653 | 15.32 | 25.3 | 10.61 / 19.2 | 29.9 (58) | 0 | 0 | 0 · layer, 0 builds / 795 direct frames total | FAIL (238.1 Hz; limit applied 4.41 ms; P95 25.1 ms) |
| phone-4x-s41 | r2 | yes | 238.1 | 1023 | 9.77 | **16.6** | 25 | 71 | 42 | 3 | 1 (1->1) | 1024 | 9.77 | 14.9 | 6.55 / 10.4 | 21.9 (72) | 0 | 0 | 0 · layer, 0 builds / 1213 direct frames total | PASS (238.1 Hz; limit applied 16.7 ms) |
| phone-4x-s41-dispoff | r1 | yes | 238.1 | 670 | 14.89 | **24.9** | 41.7 | 91.8 | 201 | 12 | 1 (1->1) | 671 | 14.89 | 24.3 | 10.24 / 17.7 | 26.8 (63) | 0 | 0 | 0 · layer, 0 builds / 825 direct frames total | FAIL (238.1 Hz; limit applied 4.41 ms; P95 24.9 ms) |
| phone-4x-s41-dispoff | r2 | yes | 238.1 | 1102 | 9.06 | **12.6** | 24.9 | 54.1 | 33 | 3 | 1 (1->1) | 1103 | 9.06 | 13.6 | 6.21 / 9.8 | 12.5 (115) | 0 | 0 | 0 · layer, 0 builds / 1345 direct frames total | PASS (238.1 Hz; limit applied 16.7 ms) |

Verdict: INVALID — phone-4x-s38-r1: after-run throttle ratio 2.29 < 2.5. The matrix cannot PASS; another requested attempt also failed.

## Per-run component times (ms PER CALLBACK inside the rAF callback; references wrapped at runtime, no game file edited)
| cell | rep | update mean/P95 | board draw mean/P95 | cast draw mean/P95 | our total mean/P95 | loop pauses (>250 ms gaps; at ms:gap) | cache MB before->after (s41) |
|---|---|---|---|---|---|---|---|
| desktop-1x-s38 | r1 | 0.01/0.1 | 1.25/1.7 | 1.52/2.2 | 2.82/3.8 | - | - |
| desktop-1x-s38 | r2 | 0.01/0.1 | 1.59/2.6 | 1.86/2.8 | 3.5/5.2 | - | - |
| desktop-1x-s41 | r1 | 0.01/0.1 | 1.29/1.7 | 1.48/2.3 | 2.82/4 | - | 19.61->19.85 |
| desktop-1x-s41 | r2 | 0/0 | 1.19/1.7 | 1.43/2.1 | 2.66/3.7 | - | 19.61->19.85 |
| desktop-1x-s41-dispoff | r1 | 0.01/0.1 | 1.28/1.8 | 1.58/2.3 | 2.91/4.1 | - | 0->0 |
| desktop-1x-s41-dispoff | r2 | 0.01/0.1 | 1.31/1.8 | 1.56/2.3 | 2.93/4 | - | 0->0 |
| desktop-4x-s38 | r1 | 0.05/0.2 | 5.66/8.5 | 7.27/10.5 | 13.23/18.3 | - | - |
| desktop-4x-s38 | r2 | 0.05/0.2 | 7.03/10.7 | 10.11/15.4 | 17.54/26 | - | - |
| desktop-4x-s41 | r1 | 0.09/0.3 | 6.79/10 | 10.72/16.4 | 18/24.9 | 8684.4:303.1 | 13.61->18.64 |
| desktop-4x-s41 | r2 | 0.14/0.5 | 8.9/17.1 | 13.87/28.8 | 23.4/45.3 | 7712.3:315.9 9479.4:315.6 | 13.61->18.64 |
| desktop-4x-s41-dispoff | r1 | 0.1/0.4 | 7.6/13.6 | 11.45/20.2 | 19.62/34.7 | - | 0->0 |
| desktop-4x-s41-dispoff | r2 | 0.08/0.3 | 7.23/12.3 | 10.34/17.1 | 18.03/29.8 | - | 0->0 |
| phone-1x-s38 | r1 | 0.01/0 | 1.33/1.8 | 0.23/0.8 | 1.61/2.4 | - | - |
| phone-1x-s38 | r2 | 0.01/0.1 | 1.48/2.1 | 0.22/0.8 | 1.76/2.7 | - | - |
| phone-1x-s41 | r1 | 0.01/0 | 1.51/2 | 0.26/0.9 | 1.83/2.7 | - | 0->0 |
| phone-1x-s41 | r2 | 0.01/0.1 | 1.25/1.7 | 0.23/0.8 | 1.52/2.3 | - | 0->0 |
| phone-1x-s41-dispoff | r1 | 0.01/0 | 1.31/1.8 | 0.23/0.7 | 1.59/2.3 | - | 0->0 |
| phone-1x-s41-dispoff | r2 | 0.01/0.1 | 1.53/2.2 | 0.24/0.7 | 1.83/2.7 | - | 0->0 |
| phone-4x-s38 | r1 | 0.04/0.2 | 6.85/9.4 | 2.49/5.4 | 9.8/15 | - | - |
| phone-4x-s38 | r2 | 0.06/0.3 | 6.37/9.8 | 3.2/6.1 | 10/16.6 | - | - |
| phone-4x-s41 | r1 | 0.04/0.2 | 7.23/12 | 2.93/7.1 | 10.63/19.2 | - | 0->0 |
| phone-4x-s41 | r2 | 0.05/0.2 | 4.64/6.6 | 1.65/3.9 | 6.55/10.4 | - | 0->0 |
| phone-4x-s41-dispoff | r1 | 0.08/0.3 | 6.95/10.9 | 2.8/6.6 | 10.26/18 | - | 0->0 |
| phone-4x-s41-dispoff | r2 | 0.05/0.2 | 4.53/6.3 | 1.43/3.6 | 6.22/9.8 | - | 0->0 |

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
