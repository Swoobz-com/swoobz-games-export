# S45 spike hunt — the 60-200 ms cast-draw spikes (2026-09-10, HEAD 9b55681a, desktop 1600x900, CDP CPU 4x)

Instruments: `tools/s45/_spike-hunt.mjs` (hooks installed before the game scripts: every 2D op timed inside
the rAF callback, first draw of every Image recorded, decode() counted, heap per frame, game events per frame),
`tools/s45/_decode-bench.mjs` + `bench.html` (isolated canvas, unique 1536x1280 lit sheets per variant),
`tools/s45/_decode-budget.mjs` (per-canvas decoded-image budget). JSONs beside this file.

## 1 · Attribution (every cast frame > 25 ms, all three configs, before any change)

| config | spike frames | what the instrument shows |
|---|---|---|
| s41 disp=off (2 loads, 40 s) | 10 + 11 | 60-71 ms at t≈1.7 s (rope drops) = first raster of the lit **dead rope drop sheet** (1536x1280 data-URL Image from exportSprite: 62.6 ms in ONE drawImage, or in the `ctx.restore()` right after it when the flush lands there); 62-64 ms at ≈3.0 s = the **hang sheet** takes over (frame 30); 64 ms at ≈8.4 s = the **live sheet** (rope goes live). Then 24-37 ms re-draws of the SAME live sheet at new source rows (re-decode after eviction). heap delta −1.5..+1.9 MB every spike frame: no GC. decode() never called on these (decoded=0). |
| s41 default (40 s) | 8 | 116 / 118 ms at 2.7 / 4.0 s = `op:restore` right after drawRope = the dead + live rope pair decoded in one flush (2 × ~58); 55-98 ms restores at 4.5-4.9 s (re-decodes); 24 ms one disp record. |
| s38 (40 s) | 5 | 57 ms img 1536x1280 at 3.0 s (hang sheet, in the drawImage), 75.7 ms `op:restore` at 8.9 s (live sheet), 24-27 ms restores later (re-decodes). |

The event columns: the ≈1.7 s spike is `rope:0->1` in every run; the others coincide with nothing (sheet swap by
frame count). No spike coincides with a hunter/tik/clip change except the 30-42 ms first draws of a
768x1536 ghost strike sheet at `tik:chase->strike` (a second, smaller class of the same kind).

## 2 · Mechanism, measured on the bench (4x, each variant a unique image)

- Data-URL Image onload only: first draw pays 52-58 ms at the flush; repeats and new sub-rects 3 ms. Raw file Image: same 48 ms.
- `img.decode()` awaited: still 54 / 52 ms (the HTML decode cache is not the canvas's).
- Warm draw on an OFFSCREEN canvas (64x64, 512x512, or 1536x1280 full, with readback): still 47-53 ms (the cache is per canvas).
- Warm 1x1 draw on the TARGET canvas (source-over α .001 or destination-over): 3.6-4.3 ms — works; survives 3 s idle, a canvas
  resize, 150 MB of other sheets, 60 frames of a 16 MB plate.
- Budget: 24 sheets x 7.5 MB drawn once, the oldest 2 re-decode = the canvas keeps ≈170 MB of decoded images.
- **P/Q: warm, then 100 frames of plate + the path-light layer re-uploaded every 3rd frame (new ImageBitmap, or the same canvas
  redrawn in place) → the warmed sheet is EVICTED: 71 / 62 ms again.** 33 uploads x 4.7 MB = 155 MB of texture traffic in 100 frames.

## 3 · The loader fix, tried and reverted (`rope-warm-v2.patch`, js/xlplay.js only)

v1 warmed every landed sheet on the target canvas: s38 dump md5 3162599807729f39773c3412faac84f4 = law (identity holds), but
the rope still cost 77 ms at 2.5 s — the 64 ghost clip sheets (~225 MB) warmed after the ropes evicted them (probe: warmed 172).
v2 warmed only the four rope sheets, on every paint outside a round: rope drop still 59-75 ms, hang 58-76 ms in all 6 loads
(warmed 700-940 times before the round, last idle paint 1.3-8 s before it). The round's own texture traffic — the light layer's
re-upload every ~3 frames (boardxl.js, round 3) plus the 16 MB plate — evicts the 7.5 MB rope sheets within the first 1.7 s,
exactly as bench P/Q predicts. A loader-side warm cannot hold against that; the working tree is back at HEAD.

## 4 · What would fix it (not built — outside this brief's edit scope)

1. Stop the light layer's per-rebuild texture upload (boardxl.js): it is the eviction pressure (155 MB / 100 frames) that also
   re-decodes the live rope sheet and the plate mid-round (the 25-40 ms `op:restore` class and the 36 ms board spike).
2. Or make the rope sheets cheap to decode: 4 x 1536x1280 (7.5 MB each) for a ~60 px object — a half-res sheet or per-frame
   256x256 cells (drawRope + assets; pixels change → Tim).
With either, the target-canvas warm in `rope-warm-v2.patch` holds (bench F/G/K/L/M/N/O) and the ≈1.7 / 3.0 / 8.5 s spikes go.

## 5 · The light layer's texture traffic — the instrument reading (for the lights builder)

Measured in the game by `tools/s45/_spike-hunt.mjs` (hooks installed with `evaluateOnNewDocument` before any game
script): `window.createImageBitmap` wrapped to count calls; `CanvasRenderingContext2D.prototype.drawImage` wrapped, and every
ImageBitmap source seen for the first time (WeakSet) counted with `width*height*4` bytes = one GPU upload; canvas sources
>= 0.5 Mpx counted the same way. Readings on HEAD 9b55681a's boardxl.js (scratchpad checkout, 4x, desktop 1600x900):
- s38, 1100 frames / 30 s: createImageBitmap 87, distinct bitmaps first-drawn 72 = 321.3 MB = **29.2 MB per 100 frames**
- s41 disp=off, 1139 frames: createImageBitmap 87, 70 distinct = 312.4 MB = 27.4 MB / 100 frames
- s38 (touch arm), 1165 frames: 87 / 70 / 312.4 MB = 26.8 MB / 100 frames
Each bitmap is 1568x746x4 = 4.68 MB; ~7 per 100 frames at ~37 fps under 4x = the 0.5 px drift crossings. The working tree's
boardxl.js at 16:01-16:20 read 0 createImageBitmap but 66-73 distinct bitmaps (transferToImageBitmap kind, 24-32 MB / 100
frames) — same traffic through another door; and in the s41 run createImageBitmap 90 again (the builder's variants were in
flux; those runs are contended and not measurable). Bench P/Q (`bench.html`): after a target-canvas warm, 100 frames of plate
+ one new 1568x746 bitmap (or the same canvas redrawn) every 3rd frame = 33 x 4.68 = 155 MB evicts the warmed rope sheet
(71 / 62 ms first draw again); 60 plate frames without the layer keep it (3.7 ms).

## 6 · THE RESIDENT TOUCH (built, js/xlplay.js only, +67/-2)

Every paint, `draw(ctx)` first draws THREE of the twelve big sheets (round-robin, so each is touched every 4th paint): the
four lit rope sheets (`dead|live rope drop|hang`, 1536x1280) and the eight lit/hot player `hit` sheets (768x1536) — keyed by
label in exportSprite's onload, so a rebuilt copy replaces its predecessor and dead sheets are not kept resident. One draw =
source box (0,0,256,256) -> destination (0,0,64,64), `destination-over`, alpha 1, smoothing high: under the opaque plate
dst + src * (1 - dstA) = dst exactly. Proof: `_probe-s41.mjs dump s38 s45touch3` md5 3162599807729f39773c3412faac84f4 = law;
`_visual-diff.mjs live` HEAD 9b55681a vs tree: 24/24 frames (s38 + s41, cam 0 + cam 3750) 0 differing px, max |delta| 0.
`?touch=off` disables it (dev only). Cost: __artReady().touch.lastMs reads 3.5-10 ms a paint at 4x, but that number contains the
flush of the board's ops recorded before it (ctx.restore is where Chrome flushes — see §1), so it is not the touch's own cost;
the A/B on the HEAD layer read P95 50.1 -> 49.9 (s38) and 50.0 -> 49.8 (disp=off), i.e. no measurable frame cost — both arms
on a machine shared with the layer builder's Chrome, so the absolute P95s there are contended.
A/B on the HEAD layer (touch=off vs touch, 1 load x 30 s): s38 rope drop 70.4 / hang 80.1 / round-2 rope 66.6+67.3 / hit 74.4 ms
-> none (max 44.6); disp=off rope 84.7 / 81.9 / 75.1 / 83.5 -> none at 1.7/3.0 s (one 111 ms at a strike remained). Earlier
variants that did NOT hold: touch everything every paint (the 64 ghost clip sheets evict the ropes), 1x1 source pixel (scale 1).

## 7 · Gate incident — CRLF (2026-09-10 16:20)

The first full `_qa-xl-play.mjs` run on the touch tree read 72/72 ran, 66 passed, 6 FAILED — all six were CONTROLS that
"threw (exit 1)": norelight, doubleeat, grabonpass, searchseal, camowarden, tintfake. Bisected on the scratchpad copy: HEAD
xlplay + tree boardxl -> control RED as required; touch xlplay + HEAD boardxl -> 0 of 54 ran (30 s wait timeout). Cause: my
Python text-mode edits had rewritten js/xlplay.js with CRLF line endings (6121 lines); the gate's multi-line mutation anchors
are LF, `anchor not found` threw inside the in-process server, xlplay.js was never served, `__artReady().all` never came.
Fixed by restoring LF (node, `\r\n` -> `\n`; diff stat unchanged +67/-2); `--control=norelight` then RED as required
(51 passed · 3 failed). Lesson for every Windows edit of a gated file: write with `newline=''` / node, never Python text mode.
