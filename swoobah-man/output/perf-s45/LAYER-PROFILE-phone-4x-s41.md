# LAYER PROFILE — phone-4x-s41 r1 (read-only; no game file edited)

A/B with the engine's own toggles, same collector, same policy seed. Each row is a fresh page. rAF = frame time (rAF delta), our = wall ms inside the callback.

| variant | valid | frames | FRAME P95 | FRAME mean | >16.7 | cb/vsync | our/callback mean | our/callback P95 | update mean | board draw mean | cast draw mean |
|---|---|---|---|---|---|---|---|---|---|---|---|
| base | true | 516 | 33.6 | 19.32 | 271 | 1.95 | 6.35 | 9 | 0.03 | 5.27 | 0.81 |
| layersOff | true | 430 | 33.7 | 23.22 | 270 | 3.06 | 5.13 | 7.1 | 0.03 | 4.66 | 0.25 |
| ghostsHidden | true | 393 | 50.1 | 25.32 | 256 | 2.72 | 6.49 | 9.6 | 0.03 | 5.54 | 0.71 |
| lavaBounceOff | true | 550 | 33.2 | 18.15 | 269 | 2.06 | 5.22 | 7 | 0.02 | 4.44 | 0.57 |
| lavaFlickerOff | true | 463 | 33.5 | 21.49 | 272 | 1.92 | 7.05 | 11.1 | 0.03 | 5.79 | 0.93 |

## CDP Profiler (sampling 1000 us) self-time, 8 s of play, phone-4x-s41, total sampled 8127.02 ms

| self ms | % | function | file:line |
|---|---|---|---|
| 2365.4 | 29.11 | (program) | :0 |
| 2258.4 | 27.79 | drawImage | :0 |
| 531.59 | 6.54 | closePath | :0 |
| 500.04 | 6.15 | (idle) | :0 |
| 284.9 | 3.51 | pelletShadowSprite | js/boardxl.js:422 |
| 259.19 | 3.19 | cellSize | js/boardxl.js:324 |
| 174.77 | 2.15 | (garbage collector) | :0 |
| 139.45 | 1.72 | drawSign | js/xlplay.js:4345 |
| 127.58 | 1.57 | drawBoardMarks | js/boardxl.js:585 |
| 102.34 | 1.26 | unitToCanvas | js/boardxl.js:307 |
| 97.59 | 1.2 | pellet | js/boardxl.js:543 |
| 90.66 | 1.12 | renderHud | 127.0.0.1:5188/boardxl.html?cast=s41:317 |
| 85.83 | 1.06 | pelletSprite | js/boardxl.js:440 |
| 84.01 | 1.03 | pelletRise | js/boardxl.js:534 |
| 70.61 | 0.87 | restore | :0 |
| 57.36 | 0.71 | pathLight | js/boardxl.js:511 |
| 53.39 | 0.66 | drawLavaBreath | js/boardxl.js:638 |
| 48.99 | 0.6 | fill | :0 |
| 47.67 | 0.59 | pathLightSprite | js/boardxl.js:401 |
| 46.66 | 0.57 | laneAt | js/boardxl.js:97 |
| 45.34 | 0.56 | draw | js/xlplay.js:5405 |
| 37.49 | 0.46 | drawGhosts | js/xlplay.js:5317 |
| 34.23 | 0.42 | save | :0 |
| 29.16 | 0.36 | applyH | js/boardxl.js:146 |
| 29.1 | 0.36 | lineTo | :0 |
| 23.1 | 0.28 | moveToCanvas | js/boardxl.js:313 |
| 20.27 | 0.25 | pelletAt | js/boardxl.js:101 |
| 19.07 | 0.23 | clip | :0 |
| 18.85 | 0.23 | ghostScreen | js/xlplay.js:4923 |
| 17.13 | 0.21 | ellipse | :0 |

| self ms by file | ms | % |
|---|---|---|
| (native/idle/program) | 6157.29 | 75.76 |
| js/boardxl.js | 1372.7 | 16.89 |
| js/xlplay.js | 425.99 | 5.24 |
| 127.0.0.1 | 126.13 | 1.55 |
| js/xlmobile.js | 19.71 | 0.24 |
| js/castset-s41.js | 16.54 | 0.2 |
| js/xlmath.js | 7.86 | 0.1 |
| js/xlround.js | 0.8 | 0.01 |
