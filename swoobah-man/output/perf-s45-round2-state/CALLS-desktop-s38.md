# CANVAS CALLS PER FRAME — ?cast=s38, desktop 1600x900, 10 s of play, 659 rAF frames, 0 round restarts (read-only probe tools/s45/_probe-calls.mjs)

Counts are per rAF callback (one paint per display frame since fix 1). board = inside SwoobahBoardXL.draw, cast = inside SwoobahXLPlay.draw. On s38 clip() has one caller (drawLavaBounce), so cast.clip = lava-bounce band blits.

| scope | call | mean | min | median | P95 | max |
|---|---|---|---|---|---|---|
| board | drawImage | 1387.95 | 1334 | 1386 | 1436 | 1438 |
| board | save | 3 | 3 | 3 | 3 | 3 |
| board | restore | 3 | 3 | 3 | 3 | 3 |
| board | fill | 1 | 1 | 1 | 1 | 1 |
| board | beginPath | 1 | 1 | 1 | 1 | 1 |
| cast | drawImage | 13.55 | 9 | 14 | 18 | 18 |
| cast | save | 14.65 | 7 | 15 | 18 | 21 |
| cast | restore | 14.65 | 7 | 15 | 18 | 21 |
| cast | clip | 7.69 | 4 | 8 | 12 | 12 |
| cast | fill | 9.45 | 6 | 10 | 13 | 14 |
| cast | beginPath | 17.89 | 10 | 19 | 21 | 25 |
| cast | createRadialGradient | 1.24 | 1 | 1 | 2 | 4 |

Figures polled per frame (thief + ghosts + warden when present): mean 5, max 5; frames with a warden: 90/659.
Figures on a square with lavaBounceAt().s > 0: mean 4.86, median 5, P95 5, max 5.
cast.clip / figures-on-lava (bands actually blitted per bounce call): 1.58 mean, 2.4 max.
