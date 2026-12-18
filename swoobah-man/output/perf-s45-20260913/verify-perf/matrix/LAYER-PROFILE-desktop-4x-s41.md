# LAYER PROFILE — desktop-4x-s41 r1 (read-only; no game file edited)

A/B with the engine's own toggles, same collector, same policy seed. Each row is a fresh page. rAF = frame time (rAF delta), our = wall ms inside the callback.

| variant | valid | frames | FRAME P95 | FRAME mean | >16.7 | cb/vsync | our/callback mean | our/callback P95 | update mean | board draw mean | cast draw mean |
|---|---|---|---|---|---|---|---|---|---|---|---|
| base | true | 512 | 33.5 | 19.47 | 243 | 1 | 13.76 | 24 | 0.08 | 5.61 | 7.77 |
| preTask1 | true | 358 | 50 | 27.77 | 312 | 1 | 21.86 | 41.7 | 0.1 | 8.42 | 12.76 |
| postTask2 | true | 696 | 24.9 | 14.33 | 162 | 1 | 11.39 | 17.6 | 0.06 | 4.5 | 6.61 |
| preTask2 | true | 497 | 37.3 | 20.09 | 324 | 1 | 15.93 | 29.2 | 0.05 | 6.63 | 8.92 |
| postTask3 | true | 371 | 58.4 | 26.19 | 284 | 1 | 18.31 | 32.2 | 0.09 | 6.55 | 11.25 |
| preTask3 | true | 538 | 29.1 | 18.54 | 299 | 1 | 14.14 | 21.8 | 0.08 | 6.28 | 7.48 |
| touchOff | true | 249 | 104.2 | 38.81 | 210 | 1 | 23.96 | 77.8 | 0.15 | 10.94 | 11.88 |
| lightsDirect | true | 299 | 67.6 | 31.65 | 269 | 1 | 23.95 | 42.2 | 0.09 | 8.39 | 14.98 |
| dispOff | true | 494 | 41.6 | 20.2 | 286 | 1 | 16.08 | 29.8 | 0.05 | 6.22 | 9.49 |
| layersOff | true | 486 | 33.4 | 19.94 | 267 | 1 | 13.28 | 22.5 | 0.05 | 5.77 | 7.15 |
| ghostsHidden | true | 564 | 25.2 | 17.72 | 306 | 1 | 13.55 | 20.3 | 0.08 | 5.6 | 7.55 |
| marksOff | true | 2089 | 8.4 | 4.78 | 13 | 1 | 2.16 | 3.6 | 0.02 | 1.07 | 0.9 |
| lavaBounceOff | true | 735 | 21 | 13.58 | 149 | 1 | 9.11 | 17 | 0.03 | 4.46 | 4.38 |
| lavaFlickerOff | true | 766 | 20.9 | 13.03 | 114 | 1 | 10.6 | 16.7 | 0.05 | 4.11 | 6.24 |

## CDP Profiler (sampling 1000 us) self-time, 8 s of play, desktop-4x-s41, total sampled 8110.99 ms

| self ms | % | function | file:line |
|---|---|---|---|
| 2276.87 | 28.07 | restore | :0 |
| 1913.18 | 23.59 | drawImage | :0 |
| 1485.46 | 18.31 | (program) | :0 |
| 284.51 | 3.51 | closePath | :0 |
| 258.45 | 3.19 | build | js/xlplay.js:4012 |
| 228.79 | 2.82 | getImageData | :0 |
| 185.14 | 2.28 | toDataURL | :0 |
| 132.76 | 1.64 | (idle) | :0 |
| 101.12 | 1.25 | s41FromLab | js/xlplay.js:3976 |
| 97.75 | 1.21 | cellSize | js/boardxl.js:324 |
| 85.04 | 1.05 | (garbage collector) | :0 |
| 78.87 | 0.97 | renderHud | 127.0.0.1:5197/boardxl.html?cast=s41:332 |
| 71.4 | 0.88 | pellet | js/boardxl.js:545 |
| 56.25 | 0.69 | createImageBitmap | :0 |
| 48.68 | 0.6 | drawBoardMarks | js/boardxl.js:946 |
| 41.04 | 0.51 | t | js/xlplay.js:3972 |
| 39.31 | 0.48 | applyH | js/boardxl.js:146 |
| 38.36 | 0.47 | drawLavaBreath | js/boardxl.js:994 |
| 36.82 | 0.45 | s41ToLab | js/xlplay.js:3966 |
| 36.65 | 0.45 | f | js/xlplay.js:3967 |
| 30.29 | 0.37 | exportSprite | js/xlplay.js:3948 |
| 30.14 | 0.37 | draw | js/xlplay.js:5828 |
| 29.65 | 0.37 | drawSign | js/xlplay.js:4765 |
| 28.66 | 0.35 | pelletRise | js/boardxl.js:536 |
| 27.2 | 0.34 | fill | :0 |
| 16.58 | 0.2 | touchResident | js/xlplay.js:3917 |
| 15.23 | 0.19 | drawGhosts | js/xlplay.js:5737 |
| 14.56 | 0.18 | s41DispScan | js/xlplay.js:1957 |
| 13.95 | 0.17 | requestAnimationFrame | :0 |
| 13.04 | 0.16 | drawPlayer | js/xlplay.js:4520 |

| self ms by file | ms | % |
|---|---|---|
| (native/idle/program) | 6795.01 | 83.78 |
| js/xlplay.js | 790.97 | 9.75 |
| js/boardxl.js | 399.26 | 4.92 |
| 127.0.0.1 | 97.35 | 1.2 |
| js/xlmath.js | 9.29 | 0.11 |
| js/castset-s41.js | 9.17 | 0.11 |
| pptr | 8.09 | 0.1 |
| js/xlround.js | 1.85 | 0.02 |
