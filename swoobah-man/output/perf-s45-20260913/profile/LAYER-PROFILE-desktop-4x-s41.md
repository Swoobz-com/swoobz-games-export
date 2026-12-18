# LAYER PROFILE — desktop-4x-s41 r3 (read-only; no game file edited)

A/B with the engine's own toggles, same collector, same policy seed. Each row is a fresh page. rAF = frame time (rAF delta), our = wall ms inside the callback.

| variant | valid | frames | FRAME P95 | FRAME mean | >16.7 | cb/vsync | our/callback mean | our/callback P95 | update mean | board draw mean | cast draw mean |
|---|---|---|---|---|---|---|---|---|---|---|---|
| base | true | 681 | 25 | 14.65 | 180 | 1 | 11.75 | 17 | 0.08 | 4.94 | 6.52 |
| layersOff | true | 713 | 20.9 | 14.01 | 137 | 1 | 12 | 16 | 0.04 | 5.44 | 6.32 |
| ghostsHidden | true | 723 | 20.9 | 13.81 | 139 | 1 | 11.62 | 17.1 | 0.05 | 5.19 | 6.17 |
| lavaBounceOff | true | 574 | 25.1 | 17.38 | 226 | 1 | 14.45 | 19.8 | 0.04 | 6.27 | 7.91 |
| lavaFlickerOff | true | 751 | 20.9 | 13.3 | 120 | 1 | 11.01 | 15.6 | 0.05 | 4.55 | 6.22 |

## CDP Profiler (sampling 1000 us) self-time, 8 s of play, desktop-4x-s41, total sampled 8166.99 ms

| self ms | % | function | file:line |
|---|---|---|---|
| 3155.08 | 38.63 | drawImage | :0 |
| 1612.29 | 19.74 | (program) | :0 |
| 1530.22 | 18.74 | restore | :0 |
| 266.87 | 3.27 | closePath | :0 |
| 150.07 | 1.84 | pelletShadowSprite | js/boardxl.js:422 |
| 124.33 | 1.52 | (idle) | :0 |
| 106.09 | 1.3 | cellSize | js/boardxl.js:324 |
| 93.38 | 1.14 | drawBoardMarks | js/boardxl.js:940 |
| 74.3 | 0.91 | pellet | js/boardxl.js:543 |
| 71.56 | 0.88 | (garbage collector) | :0 |
| 71.47 | 0.88 | renderHud | 127.0.0.1:5188/boardxl.html?cast=s41:332 |
| 48.25 | 0.59 | applyH | js/boardxl.js:146 |
| 48.18 | 0.59 | toDataURL | :0 |
| 46.89 | 0.57 | pelletSprite | js/boardxl.js:440 |
| 44.77 | 0.55 | createImageBitmap | :0 |
| 44.58 | 0.55 | drawSign | js/xlplay.js:4679 |
| 41.03 | 0.5 | pelletRise | js/boardxl.js:534 |
| 40.3 | 0.49 | drawLavaBreath | js/boardxl.js:988 |
| 36.36 | 0.45 | getImageData | :0 |
| 30.89 | 0.38 | draw | js/xlplay.js:5741 |
| 30.24 | 0.37 | fill | :0 |
| 29.68 | 0.36 | drawGhosts | js/xlplay.js:5651 |
| 20.22 | 0.25 | buildSlice | js/boardxl.js:837 |
| 19.52 | 0.24 | lineTo | :0 |
| 18.99 | 0.23 | touchResident | js/xlplay.js:3842 |
| 16.78 | 0.21 | save | :0 |
| 15.36 | 0.19 | drawGhostS41 | js/xlplay.js:5487 |
| 14.83 | 0.18 | paint | 127.0.0.1:5188/boardxl.html?cast=s41:264 |
| 13.95 | 0.17 | tick | 127.0.0.1:5188/boardxl.html?cast=s41:281 |
| 13.77 | 0.17 | lu | js/boardxl.js:996 |

| self ms by file | ms | % |
|---|---|---|
| (native/idle/program) | 7033.46 | 86.12 |
| js/boardxl.js | 695.33 | 8.51 |
| js/xlplay.js | 310.18 | 3.8 |
| 127.0.0.1 | 103.33 | 1.27 |
| js/castset-s41.js | 10.77 | 0.13 |
| js/xlround.js | 7.71 | 0.09 |
| pptr | 3.14 | 0.04 |
| js/xlmath.js | 3.08 | 0.04 |
