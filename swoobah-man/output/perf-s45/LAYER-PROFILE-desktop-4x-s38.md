# LAYER PROFILE — desktop-4x-s38 r1 (read-only; no game file edited)

A/B with the engine's own toggles, same collector, same policy seed. Each row is a fresh page. rAF = frame time (rAF delta), our = wall ms inside the callback.

| variant | valid | frames | FRAME P95 | FRAME mean | >16.7 | cb/vsync | our/callback mean | our/callback P95 | update mean | board draw mean | cast draw mean |
|---|---|---|---|---|---|---|---|---|---|---|---|
| base | true | 154 | 100.2 | 64.72 | 154 | 2.74 | 19.6 | 32.5 | 0.03 | 8.11 | 11.14 |
| layersOff | true | 293 | 50.2 | 34.02 | 262 | 1.76 | 7.23 | 10.2 | 0.05 | 6.55 | 0.35 |
| ghostsHidden | true | 155 | 100.4 | 64.19 | 146 | 3.18 | 17.06 | 26 | 0.05 | 7.16 | 9.57 |
| lavaBounceOff | true | 233 | 66.9 | 42.63 | 204 | 1.7 | 9.65 | 14.9 | 0.04 | 8.43 | 0.87 |
| lavaFlickerOff | true | 154 | 100.1 | 62.77 | 153 | 2.38 | 24.18 | 40.3 | 0.05 | 8.48 | 15.28 |

## CDP Profiler (sampling 1000 us) self-time, 8 s of play, desktop-4x-s38, total sampled 8146.04 ms

| self ms | % | function | file:line |
|---|---|---|---|
| 3075.81 | 37.76 | (program) | :0 |
| 1718.04 | 21.09 | drawImage | :0 |
| 1165.08 | 14.3 | restore | :0 |
| 655.13 | 8.04 | save | :0 |
| 206.05 | 2.53 | closePath | :0 |
| 125.48 | 1.54 | cellSize | js/boardxl.js:324 |
| 113.7 | 1.4 | (garbage collector) | :0 |
| 103.3 | 1.27 | pelletShadowSprite | js/boardxl.js:422 |
| 65.99 | 0.81 | pelletSprite | js/boardxl.js:440 |
| 63.88 | 0.78 | renderHud | 127.0.0.1:5188/boardxl.html?cast=s38:317 |
| 62.11 | 0.76 | drawSign | js/xlplay.js:4345 |
| 61.48 | 0.75 | pellet | js/boardxl.js:543 |
| 58.78 | 0.72 | unitToCanvas | js/boardxl.js:307 |
| 49.29 | 0.61 | drawBoardMarks | js/boardxl.js:585 |
| 41.23 | 0.51 | draw | js/xlplay.js:5405 |
| 35.98 | 0.44 | pelletRise | js/boardxl.js:534 |
| 34.32 | 0.42 | pathLight | js/boardxl.js:511 |
| 33.9 | 0.42 | drawLavaBreath | js/boardxl.js:638 |
| 30.82 | 0.38 | laneAt | js/boardxl.js:97 |
| 29.53 | 0.36 | fill | :0 |
| 29.36 | 0.36 | (idle) | :0 |
| 24.43 | 0.3 | pathLightSprite | js/boardxl.js:401 |
| 18.39 | 0.23 | drawGhosts | js/xlplay.js:5317 |
| 17.49 | 0.21 | draw | js/boardxl.js:604 |
| 16.99 | 0.21 | moveToCanvas | js/boardxl.js:313 |
| 15.35 | 0.19 | addColorStop | :0 |
| 12.2 | 0.15 | lu | js/boardxl.js:646 |
| 11.09 | 0.14 | pelletAt | js/boardxl.js:101 |
| 10.8 | 0.13 | requestAnimationFrame | :0 |
| 10.78 | 0.13 | lineTo | :0 |

| self ms by file | ms | % |
|---|---|---|
| (native/idle/program) | 7087.85 | 87.01 |
| js/boardxl.js | 721.43 | 8.86 |
| js/xlplay.js | 245.28 | 3.01 |
| 127.0.0.1 | 80.6 | 0.99 |
| js/xlround.js | 4.7 | 0.06 |
| js/xlmath.js | 4.67 | 0.06 |
| pptr | 1.51 | 0.02 |
