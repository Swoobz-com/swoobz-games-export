# MOBILE V3 - THUMB-SIZED CONTROLS

`node _preview-mobile-v3.mjs` injects CSS + an overlay into the live `boardxl.html` in a throwaway
tab on its own in-process server (port 20000 + pid % 20000, closed in the finally). No tracked file
was touched. V2 geometry, only control sizes changed: steppers 60x60, PLAY 60 high at full panel
width, bet amount 22px, two pad variants. PLAY sits on its own line because 60 + 60 + 150 + gaps
exceeds a 393px phone's 305px inner panel width. Arcs are r = 0.72 x viewport width from each
bottom corner; "in arc" = the rect CENTRE is inside it. Taps are real `page.touchscreen.tap()` at
each rect centre, confirmed by BOTH `elementFromPoint` and a capture-phase pointer listener.

## pixel7 / pad288
Board 328 -> 558 = 230 css px, 25.1% of the 915px viewport. Pad top 607; clearance 49 px, no overlap.

| control | CSS size | >=44 | >=60 | in R arc | in L arc | tap |
|---|---|---|---|---|---|---|
| pad up | 96x96 | Y | Y | N | N | PASS |
| pad down | 96x96 | Y | Y | Y | Y | PASS |
| pad left | 96x96 | Y | Y | N | Y | PASS |
| pad right | 96x96 | Y | Y | Y | N | PASS |
| minus | 60x60 | Y | Y | N | N | PASS |
| plus | 60x60 | Y | Y | N | N | PASS |
| play | 326x60 | Y | Y | N | N | PASS |
| board (swipe) | 412x230 | Y | Y | N | N | PASS |

## pixel7 / pad330
Board 311 -> 541 = 230 css px, 25.1% of the 915px viewport. Pad top 573; clearance 32 px, no overlap.

| control | CSS size | >=44 | >=60 | in R arc | in L arc | tap |
|---|---|---|---|---|---|---|
| pad up | 110x110 | Y | Y | N | N | PASS |
| pad down | 110x110 | Y | Y | Y | Y | PASS |
| pad left | 110x110 | Y | Y | N | Y | PASS |
| pad right | 110x110 | Y | Y | Y | N | PASS |
| minus | 60x60 | Y | Y | N | N | PASS |
| plus | 60x60 | Y | Y | N | N | PASS |
| play | 326x60 | Y | Y | N | N | PASS |
| board (swipe) | 412x230 | Y | Y | N | N | PASS |

## iphone14pro / pad288
Board 305 -> 524.3 = 219.3 css px, 25.7% of the 852px viewport. Pad top 544; clearance 19.7 px, no overlap.

| control | CSS size | >=44 | >=60 | in R arc | in L arc | tap |
|---|---|---|---|---|---|---|
| pad up | 96x96 | Y | Y | N | N | PASS |
| pad down | 96x96 | Y | Y | Y | Y | PASS |
| pad left | 96x96 | Y | Y | N | Y | PASS |
| pad right | 96x96 | Y | Y | Y | N | PASS |
| minus | 60x60 | Y | Y | N | N | PASS |
| plus | 60x60 | Y | Y | N | N | PASS |
| play | 307x60 | Y | Y | N | N | PASS |
| board (swipe) | 393x219 | Y | Y | N | N | PASS |

## iphone14pro / pad330
Board 305 -> 524.3 = 219.3 css px, 25.7% of the 852px viewport. Pad top 510; PAD OVERLAPS THE BOARD BY 14.3 px.

| control | CSS size | >=44 | >=60 | in R arc | in L arc | tap |
|---|---|---|---|---|---|---|
| pad up | 110x110 | Y | Y | N | N | PASS |
| pad down | 110x110 | Y | Y | Y | Y | PASS |
| pad left | 110x110 | Y | Y | N | Y | PASS |
| pad right | 110x110 | Y | Y | Y | N | PASS |
| minus | 60x60 | Y | Y | N | N | PASS |
| plus | 60x60 | Y | Y | N | N | PASS |
| play | 307x60 | Y | Y | N | N | PASS |
| board (swipe) | 393x219 | Y | Y | N | N | PASS |

## Files
`V3-{pixel7,iphone14pro}-{pad288,pad330}-{bet-entry,playing,targets}.png` (12 renders), `_targets.json`
(every measured rect, arc radius, board band, tap detail), `_targets.py` (the map renderer, written by
the run). Assets reused unchanged from `output/mobile-v2/`: `panel-web.png`, `pad-web.png`.
