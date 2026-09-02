# MOBILE V2 CHROME PREVIEW

`node _preview-mobile-v2.mjs` injects CSS + an overlay into the live `boardxl.html` in a throwaway
tab on its own in-process server (port 20000 + pid % 20000, closed in the finally). No tracked file
was touched.

## 1 - Keying (`python tools/keygreen.py <in> <out> --crop`)
```
{"src": "output/hf-raw/panel.png", "dst": "output/mobile-v2/panel.png", "screen_rgb": [0, 202, 1],
 "size": [3120, 1328], "alpha_bbox": [358, 144, 2762, 1183], "out_size": [2408, 1043],
 "green_dominant_band_px": 0, "edge_max_alpha_corner": 0}
{"src": "output/hf-raw/pad.png", "dst": "output/mobile-v2/pad.png", "screen_rgb": [0, 210, 3],
 "size": [1536, 1536], "alpha_bbox": [233, 231, 1305, 1310], "out_size": [1076, 1083],
 "green_dominant_band_px": 0, "edge_max_alpha_corner": 0}
```

Both keys clean: `green_dominant_band_px` 0. Web copies `panel-web.png` 1200x520, `pad-web.png`
420x423. The panel's flat inner recess measures L 10.0% R 13.1% T 19.5% B 18.4%, so the money
block's padding is that rim and the content lands in the recess.

## 2 - The ten-point product-reactive checklist

On the real renders here, S1 `bet-entry` against S2 `playing` (phase `runup`).

| # | Check | Y/N | Looked at |
|---|---|---|---|
| 1 | skeleton pixel-identical across states | YES | `DIFF-pixel7.png` + `DIFF-pixel7.json`: best_offset [0,0] for header, `#mk-top`, `#mk-pad`, `header b`; all 16 changed regions are spec section 2 skin channels |
| 2 | every accent traceable to the product | NO | the board's player token is still `PLAYER_FILL = '#00f0ff'` (`js/xlplay.js:173`), visible at css (203, 475) in both shots. It is 0.025% of the frame and it is the one hex on screen the plate does not own. Every CHROME surface built here is basalt + `#ffd166` |
| 3 | all chrome surfaces in one material | YES | `V2-pixel7-bet-entry.png`: `#mk-top`, `-`, `+`, PLAY and `#mk-pad` all paint `panel-web.png` / `pad-web.png`; `V2-desktop-bet-entry.png` footer is the same plate 9-sliced |
| 4 | type face + hierarchy identical, fill only reacts | YES | Geist (`output/font/geist.woff2`) injected for header, HUD and overlay; between the two captures only value strings and the METER colour rule change |
| 5 | selection wears the state colour | YES | `#mk-down` / `#mk-up` / `#mk-go` drop to `opacity .35` the moment betting is forbidden (diff regions 1-4). Caveat: a fresh round opens at 0.000x, so the meter is dead `#5a6070` in BOTH captures and the live `#ffd166` meter is not photographed here |
| 6 | backdrop reacts, stage constant | NO | the stage is constant (offset [0,0]), but the letterbox layer is the same cavern wall in both states. Spec section 5 defines the backdrop as non-reactive ("no reaction. Backdrop, not chrome"), so this is by contract, not by accident |
| 7 | neutral base at least half the canvas | YES | measured on `V2-pixel7-bet-entry.png`: neutral 85.6%, ember 14.4%, cyan 0.025%. Playing: 85.7 / 14.3 / 0.024. Gold owns the money, the PLAY seam and the pad seams; nothing else competes |
| 8 | anchors visually identical | YES | `header b` and `#mk-pad` residual 0.000 at offset [0,0]; the BALANCE label is untouched and only its digits change |
| 9 | props tell this product's story | YES | the props are the plate's own lava pools, tunnel mouths and ember growths (`characterpacman/board-plate-XL.png`), reused blurred as the letterbox. No particle or sparkle layer exists |
| 10 | Frankenstein test, same game | YES | `V2-pixel7-bet-entry.png` beside `V2-pixel7-playing.png`: one stone frame, two skins |

## 3 - Diff numbers (CHECK 1)
`V2-pixel7-bet-entry.png` vs `V2-pixel7-playing.png`, 1082x2402 at dsf 2.625, threshold 12/255.
Changed 25,775 device px = 0.992% of the frame, in 16 regions of 60 px or more. Largest, in CSS px:

| region | px | what it is |
|---|---|---|
| 281.9, 126.9, 366.1, 171.0 | 8324 | PLAY tile, opacity 1 to .35 |
| 41.9, 127.2, 86.1, 171.0 | 5131 | `-` tile, same |
| 229.7, 127.2, 272.0, 171.0 | 3061 | `+` tile, same (two components) |
| 42.3, 97.9, 99.8, 109.3 | 2308 | BALANCE digits, 1000.00 to 990.00 (three components) |
| 305.1, 143.6, 341.7, 153.1 | 1088 | the letters of PLAY (three components) |
| 203.0, 475.4, 214.1, 484.6 | 480 | the player token, `PLAYER_IDLE_ALPHA` 0.55 to 1.00 |

Skeleton motion, best gradient alignment over offsets in [-6, +6] px: `header [0,0] r=0.000`,
`#mk-top [0,0] r=0.477`, `#mk-pad [0,0] r=0.000`, `header b [0,0] r=0.000`. Nothing moved; the
panel's non-zero residual is the tiles dimming inside it, not motion.

## 4 - Three changes that were not pure skin
1. **The black band under the board was the ENGINE, not the CSS.** `js/boardxl.js:341` fills the
   whole canvas with `BEZEL '#0b0a0e'` and contains the plate inside it, so any canvas box that is
   not 2752:1536 grows a black bar no page background can reach. The preview gives the canvas the
   plate's exact aspect, so contain fits edge to edge, then centres it in the free band between the
   panel and the hint. A build fixes this in the loader or in `resize()`.
2. **Three equal money columns instead of `space-between`.** 990.00 being narrower than 1000.00
   dragged the METER label 16 px sideways. A real check-1 failure in the first run; now gone.
3. **The identity strip is now actually 44 px.** At the dev page's type sizes the wordmark, tag and
   counts wrapped onto three lines and slid under the money panel. One line, nowrap, 44 px.

## 5 - Files
`panel.png` `pad.png` (keyed, cropped), `panel-web.png` `pad-web.png` (web sizes),
`V2-{pixel7,iphone14pro,desktop}-{bet-entry,playing}.png` (6 renders), `DIFF-pixel7.png`,
`DIFF-pixel7.json`, `_diff.py` and `_regions.json` (written by the run).
