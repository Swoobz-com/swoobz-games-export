# ROPE v2 — three candidates keyed, landed, and photographed on the real board
No project file touched. `js/xlplay.js` still points at `output/rope-preview/rope-C2-hang-landed.png` with anchor 0.4971/0.8651 and `ROPE_ART_COIL_CELLS` 1.35; candidates are placed by PADDING their own file, and `_preview-rope.mjs` swaps the bytes at the server so the game's own loader, scaling and lighting draw them unchanged.
## 1 · Keying — `python tools/keygreen.py <in> <out> --crop`
| | source | screen RGB | alpha bbox | keyed out | `green_dominant_band_px` |
|---|---|---|---|---|---|
| R1 | 1760x2352 | 1,194,49 | 553,0,1285,2098 | 736x2100 | **0** |
| R2 | 1760x2352 | 0,196,57 | 553,0,1284,2092 | 735x2094 | **0** |
| R3 | 1760x2352 | 0,195,60 | 553,0,1285,2098 | 736x2100 | **0** |
## 2 · Landing — `rope-R<n>-landed.png`, full JSON in `rope-R<n>.json`
**Coil centre, method.** Row-extent profile over the file's own alpha bbox → shaft width = median extent over the TOP 40% (pure shaft there) → the coil is the contiguous run of rows wider than 1.6x that shaft containing the LAST such row, extended down through the ring's own taper to the last row with alpha → centre = the alpha-weighted centroid of that block. **Validated on the shipped C2 file: it recovers 0.4928/0.8619 against the engine's 0.4971/0.8651 — 0.7px and 1.6px on a 172x493 file.** Scale is then `k = min(85.50/cx, 86.50/(W−cx))`, so the file stays exactly 172 wide with the coil centre on 85.50; one transparent pad per axis moves the vertical fraction onto 0.8651.
| | tight keyed | coil centre | scale | pad L/R/T/B | final | achieved anchor | coil w/h | bytes |
|---|---|---|---|---|---|---|---|---|
| R1 | 732x2098 | 361.1, 1816.0 | 0.2332 | 1/0/0/1 | 172x490 | 0.4941 / 0.8627 | 1.357 | 101,316 |
| R2 | 731x2092 | 361.0, 1813.5 | 0.2338 | 1/0/0/1 | 172x490 | 0.4948 / 0.8643 | 1.368 | 99,156 |
| R3 | 732x2098 | 362.3, 1823.6 | 0.2340 | 1/0/0/2 | 172x493 | 0.4958 / 0.8649 | 1.379 | 102,858 |
Residual (≤0.7px x, ≤1.2px y) is the re-measurement after LANCZOS + integer padding, not a placement error; the pad is solved on the pre-scale measurement.
## 3 · Camera runs — `node _preview-rope.mjs <TAG> <file> dead`
All four ran, 4 of 4 directions each. **All 16 shots are in the DEAD light.** The first sweep was not: `_qa-rope-edges.mjs` takes whatever light the round it finds happens to be in, and returned C2/R1/R2 dead and R3 live. The live sprite is `ROPE_LIVE_FILL` source-atop at 0.78 — four fifths gold paint, under which no braid survives — so three rows of art and one row of gold is not a comparison. `_preview-rope.mjs` takes the light as an argument and reads `hud().ropeLive`, which is what `draw()` hands `drawRope()`; `R.ropeIsLive()` disagrees with it below 1.00x.
| | runtime | rope cells (up / down / left / right) |
|---|---|---|
| C2 | 3.4s | [34,0] [34,28] [0,24] [56,6] |
| R1 | 3.3s | [54,0] [5,28] [0,10] [56,23] |
| R2 | 3.3s | [9,0] [33,28] [0,17] [56,2] |
| R3 | 3.2s | [25,0] [38,28] [0,22] [56,8] |
The squares differ per row. `_preview-rope.mjs` accepts a pins file to force them; tried and abandoned — every sweep round is a real wager off the page's bankroll and the page stops at `bet-entry` near 100-200 rounds, while one named square out of 154 needs several hundred.
## 4 · Strand frequency
Three horizontal scanlines through the shaft on the 1x `-edge-up` pixels, 20/32/44px above the coil; the run is taken around the strongest departure from the stone WITHIN 3px of the rope's own column (an earlier window latched onto the gold pellet one square over and made a 5px shaft measure 13px).
| | `shaft_px` screen | `strands_across` screen | shaft in the 172px file | strands there | plaits per shaft width, native |
|---|---|---|---|---|---|
| C2 | 4 | 1 | 40px | 3 | **3.29** |
| R1 | 5 | 1 | 46px | 3 | 2.81 |
| R2 | 5 | 1 | 45px | 3 | 2.59 |
| R3 | 5 | 1 | 46px | 3 | 2.81 |
At the size it is drawn the shaft is 4-6px and resolves ONE luminance lobe for all four — the horizontal count cannot separate them at 5px. What does separate them is the VERTICAL plait pitch measured at native 1760px (`NATIVE-STRANDS.json`): C2 packs 3.29 braid repeats into one shaft width, the candidates 2.59-2.81.
## 5 · Dot occlusion — measured
`_qa-xl-play.mjs` has no callable page-side routine (its `census()` lives inside an injected string and counts the whole board, where at a rope moment most squares are eaten). `_preview-rope.mjs` does it as a DIFFERENCE instead: the same frame painted twice, once with `play.ropeCell` set and once with it nulled, counting pellets in a 4-cell box that are lit without the rope and not lit with it (the gate's own lit test and levitation rise, re-derived). Must-fail control = the 5x5-cell footprint, which has to differ by ≥24 on ≥20 pixels. The FIRST version sampled the rope's own square — on a hanging rope that is the ring's HOLE — and read 0.0 on three of four edges; that zero would have been read as "nothing darkened" and agreed with the truth for the wrong reason.
Pellets darkened, up/down/left/right: **C2 0/0/0/0 · R1 0/0/0/0 · R2 0/1/0/0 · R3 0/1/0/0.** Both hits are on a `down` cell, where the un-faded shaft runs up into the board; the count depends on which square the sweep found, so it is not purely a property of the file.
## 6 · Files
`output/rope-v2/` — `rope-R{1,2,3}-keyed.png` (full res) · `rope-R{1,2,3}-landed.png` (shippable) · `rope-R{1,2,3}.json` · `{C2,R1,R2,R3}-edge-{up,down,left,right}.png` + `-full.png` · `{C2,R1,R2,R3}-actual-size-4x.png` (150x200 of screen, nearest 4x) · `{TAG}-shots.json` · `MEASURE.json` · `NATIVE-STRANDS.json` · `ROPE-V2-BOARD.png` (2480x1714) · this file. New script: `_preview-rope.mjs`.
