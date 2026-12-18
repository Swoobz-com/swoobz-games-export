# LAYER PROFILE — desktop-4x-s41 r1 (read-only; no game file edited)

A/B with the engine's own toggles, same collector, same policy seed. Each row is a fresh page. rAF = frame time (rAF delta), our = wall ms inside the callback.

| variant | valid | frames | FRAME P95 | FRAME mean | >16.7 | cb/vsync | our/callback mean | our/callback P95 | update mean | board draw mean | cast draw mean |
|---|---|---|---|---|---|---|---|---|---|---|---|
| base | true | 540 | 25.3 | 18.5 | 325 | 1 | 14.74 | 20.7 | 0.05 | 6.04 | 8.35 |
| layersOff | true | 735 | 20.8 | 13.58 | 116 | 1 | 9.02 | 15.4 | 0.07 | 4.95 | 3.77 |
| ghostsHidden | true | 782 | 16.9 | 12.78 | 80 | 1 | 9.76 | 14 | 0.03 | 4.71 | 4.81 |
| lavaBounceOff | true | 566 | 25.2 | 17.64 | 277 | 1 | 13.14 | 20.3 | 0.07 | 6 | 6.81 |
| lavaFlickerOff | true | 605 | 25.1 | 16.52 | 234 | 1 | 12.91 | 18.4 | 0.05 | 5.29 | 7.29 |

## CDP Profiler (sampling 1000 us) self-time, 8 s of play, desktop-4x-s41, total sampled 8141.47 ms

| self ms | % | function | file:line |
|---|---|---|---|
| 2820.55 | 34.64 | drawImage | :0 |
| 1493.98 | 18.35 | (program) | :0 |
| 1236.46 | 15.19 | restore | :0 |
| 236.32 | 2.9 | build | js/xlplay.js:4012 |
| 235.8 | 2.9 | closePath | :0 |
| 233.05 | 2.86 | getImageData | :0 |
| 183.2 | 2.25 | toDataURL | :0 |
| 152.59 | 1.87 | (idle) | :0 |
| 143.53 | 1.76 | pelletShadowSprite | js/boardxl.js:422 |
| 98.61 | 1.21 | (garbage collector) | :0 |
| 92.83 | 1.14 | drawBoardMarks | js/boardxl.js:940 |
| 79.05 | 0.97 | pellet | js/boardxl.js:543 |
| 71.71 | 0.88 | cellSize | js/boardxl.js:324 |
| 71.07 | 0.87 | s41FromLab | js/xlplay.js:3976 |
| 64.08 | 0.79 | renderHud | 127.0.0.1:5188/boardxl.html?cast=s41:332 |
| 52.32 | 0.64 | s41ToLab | js/xlplay.js:3966 |
| 52.25 | 0.64 | pelletSprite | js/boardxl.js:440 |
| 49.36 | 0.61 | createImageBitmap | :0 |
| 41.75 | 0.51 | t | js/xlplay.js:3972 |
| 40.79 | 0.5 | applyH | js/boardxl.js:146 |
| 39.92 | 0.49 | drawLavaBreath | js/boardxl.js:988 |
| 33.88 | 0.42 | f | js/xlplay.js:3967 |
| 30.46 | 0.37 | pelletRise | js/boardxl.js:534 |
| 29.21 | 0.36 | fill | :0 |
| 27.23 | 0.33 | drawSign | js/xlplay.js:4765 |
| 23.8 | 0.29 | drawGhosts | js/xlplay.js:5737 |
| 19.44 | 0.24 | lineTo | :0 |
| 18.13 | 0.22 | draw | js/xlplay.js:5828 |
| 16.82 | 0.21 | requestAnimationFrame | :0 |
| 16.77 | 0.21 | exportSprite | js/xlplay.js:3948 |

| self ms by file | ms | % |
|---|---|---|
| (native/idle/program) | 6681.61 | 82.07 |
| js/xlplay.js | 713.07 | 8.76 |
| js/boardxl.js | 640.48 | 7.87 |
| 127.0.0.1 | 83.77 | 1.03 |
| js/xlround.js | 11.57 | 0.14 |
| js/castset-s41.js | 6.52 | 0.08 |
| js/xlmath.js | 2.98 | 0.04 |
| pptr | 1.48 | 0.02 |
