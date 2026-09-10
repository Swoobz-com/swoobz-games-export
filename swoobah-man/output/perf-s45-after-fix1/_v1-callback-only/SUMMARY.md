# S45 step 1 — frame-time histogram of 10 s of PLAY (boardxl.html), headed Chrome

Generated 2026-09-10T10:22:19.083Z by tools/s45/histogram.mjs. Frame time = rAF delta (performance.now() between consecutive requestAnimationFrame callbacks of the page's own loop), 10 s window after a 1 s warm-up, real round, seeded steering policy. "our" = wall time inside the rAF callback (update + paint). Gate: P95(rAF delta) <= 16.7 ms. 4x = CDP Emulation.setCPUThrottlingRate 4 applied before navigation, verified by a busy-loop ratio (>= 2.5 required, else INVALID). 1x = no throttle (ratio ~1 by construction).

Display refresh measured on about:blank at rate 1 (median rAF delta): 60 Hz — so a frame delta of ~16.67 ms is one vsync here; > 16.7 ms is the 60 Hz budget missed regardless of the monitor.

| cell | rep | valid (throttle ratio) | frames | mean ms | median | P95 ms | P99 | max | >16.7 | >33.4 | Hz | our mean / P95 | warm-up P95 (n) | pauses | restarts | GATE |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| desktop-1x-s38 | r1 | yes (0.98) | 1424 | 7.03 | 2.3 | **15.6** | 17 | 31.5 | 30 | 0 | 142.25 | 3.35 / 10.8 | 17.3 (57) | 0 | 0 | PASS |
| desktop-1x-s38 | r2 | yes (0.97) | 2041 | 4.91 | 3.3 | **14** | 15.2 | 32 | 8 | 0 | 203.67 | 2.96 / 5.9 | 17.1 (73) | 0 | 0 | PASS |
| desktop-1x-s41 | r1 | yes (1.03) | 1335 | 7.49 | 2.4 | **15.3** | 16.7 | 33.1 | 20 | 0 | 133.51 | 2.46 / 6.5 | 17.1 (61) | 0 | 0 | PASS |
| desktop-1x-s41 | r2 | yes (1.02) | 1660 | 6.02 | 2.4 | **14.4** | 15 | 28.8 | 6 | 0 | 166.11 | 3.52 / 8.8 | 17 (92) | 0 | 0 | PASS |
| desktop-1x-s41-dispoff | r1 | yes (1) | 1707 | 5.87 | 4.5 | **12.7** | 16.9 | 34.8 | 29 | 1 | 170.36 | 3.61 / 5.2 | 17.1 (59) | 0 | 0 | PASS |
| desktop-1x-s41-dispoff | r2 | yes (0.95) | 1590 | 6.29 | 4.2 | **14.4** | 16.8 | 26.7 | 23 | 0 | 158.98 | 3.34 / 5.3 | 17.1 (59) | 0 | 0 | PASS |
| desktop-4x-s38 | r1 | yes (4.06) | 511 | 19.59 | 17.6 | **39.3** | 58.3 | 143 | 280 | 46 | 51.05 | 14.76 / 33.9 | 45.1 (38) | 0 | 1 | FAIL |
| desktop-4x-s38 | r2 | yes (3.59) | 357 | 28.01 | 19 | **77.2** | 107.7 | 157.4 | 220 | 85 | 35.7 | 20.56 / 64 | 31.5 (49) | 0 | 0 | FAIL |
| desktop-4x-s41 | r1 | yes (3.87) | 349 | 22.72 | 19.4 | **45.3** | 100.1 | 162 | 268 | 38 | 44.01 | 17.97 / 34.6 | 179.9 (1) | 4 | 0 | FAIL |
| desktop-4x-s41 | r2 | yes (4.12) | 356 | 25.12 | 23.1 | **64.8** | 92.6 | 120.9 | 188 | 97 | 39.81 | 11.65 / 34 | 885.2 (2) | 2 | 0 | FAIL |
| desktop-4x-s41-dispoff | r1 | yes (4.29) | 491 | 20.37 | 17.5 | **41.2** | 54.3 | 93.4 | 277 | 54 | 49.09 | 15.62 / 36.6 | 31.8 (48) | 0 | 1 | FAIL |
| desktop-4x-s41-dispoff | r2 | yes (4.26) | 450 | 22.22 | 20.8 | **35.8** | 50.2 | 106.4 | 384 | 27 | 45 | 18.7 / 30.4 | 40.3 (37) | 0 | 0 | FAIL |
| phone-1x-s38 | r1 | yes (1.02) | 1231 | 8.11 | 2.5 | **15.9** | 16.9 | 32.1 | 20 | 0 | 123.3 | 1.41 / 2.2 | 17.1 (59) | 0 | 0 | PASS |
| phone-1x-s38 | r2 | yes (0.97) | 1578 | 6.34 | 1.8 | **15.6** | 16.9 | 33.5 | 27 | 1 | 157.73 | 1.47 / 2.3 | 17.2 (59) | 0 | 1 | PASS |
| phone-1x-s41 | r1 | yes (1) | 1557 | 6.43 | 1.8 | **15.4** | 16.8 | 30.2 | 30 | 0 | 155.52 | 1.37 / 2.1 | 17 (58) | 0 | 0 | PASS |
| phone-1x-s41 | r2 | yes (1.05) | 1745 | 5.73 | 1.9 | **14.4** | 16.7 | 32.5 | 22 | 0 | 174.52 | 1.58 / 2.4 | 17.1 (58) | 0 | 0 | PASS |
| phone-1x-s41-dispoff | r1 | yes (0.99) | 1379 | 7.25 | 1.8 | **16.5** | 17 | 17.3 | 39 | 0 | 137.93 | 1.34 / 1.9 | 17.1 (58) | 0 | 0 | PASS |
| phone-1x-s41-dispoff | r2 | yes (1.01) | 1385 | 7.22 | 2.2 | **16.5** | 17 | 31.6 | 47 | 0 | 138.5 | 1.59 / 2.6 | 17.1 (59) | 0 | 0 | PASS |
| phone-4x-s38 | r1 | yes (3.66) | 1147 | 8.71 | 8.8 | **14.8** | 17.6 | 33.5 | 33 | 1 | 114.81 | 4.97 / 6.5 | 17.4 (61) | 0 | 0 | PASS |
| phone-4x-s38 | r2 | yes (4.67) | 1380 | 7.25 | 5.8 | **12.6** | 17.2 | 81.9 | 15 | 4 | 137.93 | 5.05 / 6.7 | 19.9 (66) | 0 | 0 | PASS |
| phone-4x-s41 | r1 | yes (4.31) | 1376 | 7.27 | 5.7 | **13.1** | 17.3 | 85.2 | 16 | 1 | 137.55 | 5.19 / 6.7 | 17.8 (77) | 0 | 0 | PASS |
| phone-4x-s41 | r2 | yes (5.51) | 768 | 13.02 | 10.6 | **28.9** | 48.3 | 104.3 | 161 | 20 | 76.8 | 8.91 / 16.1 | 21.1 (59) | 0 | 0 | FAIL |
| phone-4x-s41-dispoff | r1 | yes (4.52) | 982 | 10.18 | 8.5 | **18.8** | 34.2 | 140 | 95 | 11 | 98.23 | 6.87 / 12.2 | 17.3 (61) | 0 | 0 | FAIL |
| phone-4x-s41-dispoff | r2 | yes (4.2) | 766 | 13.07 | 10.6 | **25.6** | 52.8 | 163.8 | 167 | 19 | 76.51 | 9.42 / 19.6 | 17.6 (60) | 0 | 0 | FAIL |

Verdict: at least one valid run has P95 > 16.7 ms -> by Tim's rule the DRAW LOOP is the work, no bake round (see LAYER-PROFILE.md).

## Per-run component times (ms inside the rAF callback; references wrapped at runtime, no game file edited)
| cell | rep | update mean/P95 | board draw mean/P95 | cast draw mean/P95 | our total mean/P95 | cache MB after (s41) |
|---|---|---|---|---|---|---|
| desktop-1x-s38 | r1 | 0/0 | 3.15/10.5 | 0.15/0.3 | 3.35/10.8 | – |
| desktop-1x-s38 | r2 | 0.01/0 | 1.74/5.3 | 1.18/2.7 | 2.96/5.9 | – |
| desktop-1x-s41 | r1 | 0.01/0.1 | 2.25/6.4 | 0.16/0.3 | 2.46/6.5 | 70.77 |
| desktop-1x-s41 | r2 | 0.01/0.1 | 3.13/8.5 | 0.35/1.9 | 3.52/8.8 | 70.77 |
| desktop-1x-s41-dispoff | r1 | 0.01/0 | 1.76/3.2 | 1.81/3.1 | 3.61/5.2 | 0 |
| desktop-1x-s41-dispoff | r2 | 0.01/0.1 | 1.52/2.2 | 1.77/2.9 | 3.34/5.3 | 0 |
| desktop-4x-s38 | r1 | 0.05/0.2 | 9.5/32.5 | 4.98/14.9 | 14.76/33.9 | – |
| desktop-4x-s38 | r2 | 0.05/0.2 | 15.19/58.1 | 5/21.6 | 20.56/64 | – |
| desktop-4x-s41 | r1 | 0.04/0.2 | 8.14/11.8 | 9.5/15.2 | 17.97/34.6 | 70.77 |
| desktop-4x-s41 | r2 | 0.07/0.3 | 10.14/32.3 | 1.18/2.3 | 11.65/34 | 70.77 |
| desktop-4x-s41-dispoff | r1 | 0.04/0.2 | 9.1/32.7 | 6.22/13.7 | 15.62/36.6 | 0 |
| desktop-4x-s41-dispoff | r2 | 0.06/0.3 | 7.76/10.4 | 10.61/19.8 | 18.7/30.4 | 0 |
| phone-1x-s38 | r1 | 0.01/0.1 | 1.09/1.6 | 0.27/0.8 | 1.41/2.2 | – |
| phone-1x-s38 | r2 | 0.01/0.1 | 1.14/1.6 | 0.28/0.9 | 1.47/2.3 | – |
| phone-1x-s41 | r1 | 0.01/0 | 1.16/1.8 | 0.15/0.3 | 1.37/2.1 | 0 |
| phone-1x-s41 | r2 | 0/0 | 1.04/1.5 | 0.5/1 | 1.58/2.4 | 0 |
| phone-1x-s41-dispoff | r1 | 0/0 | 1.14/1.7 | 0.14/0.3 | 1.34/1.9 | 0 |
| phone-1x-s41-dispoff | r2 | 0.01/0.1 | 1.18/1.7 | 0.35/1 | 1.59/2.6 | 0 |
| phone-4x-s38 | r1 | 0.01/0.1 | 4.31/5.6 | 0.48/0.8 | 4.97/6.5 | – |
| phone-4x-s38 | r2 | 0.03/0.2 | 4.34/5.8 | 0.51/0.9 | 5.05/6.7 | – |
| phone-4x-s41 | r1 | 0.02/0.1 | 4.43/5.7 | 0.59/1 | 5.19/6.7 | 0 |
| phone-4x-s41 | r2 | 0.05/0.2 | 7.39/13.3 | 1.15/2.5 | 8.91/16.1 | 0 |
| phone-4x-s41-dispoff | r1 | 0.04/0.2 | 5.54/9.5 | 1.02/2.2 | 6.87/12.2 | 0 |
| phone-4x-s41-dispoff | r2 | 0.04/0.2 | 6.51/10.9 | 2.54/8.2 | 9.42/19.6 | 0 |
