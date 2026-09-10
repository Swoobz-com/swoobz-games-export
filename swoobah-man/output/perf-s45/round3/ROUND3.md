# S45 round 3 — candidate A kept + the path-light layer built Tim's "third way" (2026-09-10, on HEAD 840a1010)

Tim's rulings implemented: Fix 1 stays; candidate A (lava-bounce band + s41 rim twin as SOURCE SUB-RECTS, no clip/save/restore) is
applied on the tree; the 476 lane path-lights are ONE layer rebuilt only when the camera drift has moved the layout by >= 0.5 px,
the S38c drift itself untouched (CAM_DRIFT 0.5 % / 15 s). Everything below is measured with its own instrument; "identical" is a
count and a max |delta|, never an adjective.

## 1 · The layer (js/boardxl.js, `drawPathLights` / `buildLightLayer` / `lightLayerHolds`)
- ONE transparent offscreen canvas THE SIZE OF THE SCREEN CANVAS; every light drawn at the very canvas coordinate `pathLight()`
  passes to drawImage (`xy - sp.R`), with the screen context's sampling (`imageSmoothingEnabled`, quality `high`); blitted at (0,0)
  as one drawImage per frame. This is round 2's D1 geometry, which measured 0 differing pixels; a board-space layer blitted at an
  integer offset was tried first and is NOT byte-identical in Chrome (79-93 px at 1 LSB: the same sub-pixel phase at a different
  float32 magnitude rounds differently). So the blit is AT THE BUILD POSITION, the lights lag the plate by the scale error only.
- KEY = (view.scale at build = scaleB, view.x, view.y, canvas w x h). RULE: the layer holds while  Pmax * |view.scale - scaleB| < 0.5 px
  (Pmax = farthest lane centre from the plate origin in plate px, measured at build = 2854.0) AND view.x/view.y AND the canvas size
  are unchanged; otherwise rebuild this frame. A translation (the drift's re-centring `view.x = round((cw - w)/2)`) is a rebuild, not a
  shifted blit, because the absolute coordinates are what keep the raster identical. The portrait follow-cam translates every frame,
  so `CAM.on` => direct path (the phone passed the 4x gate without a layer in step 1).
- Rebuild cost = clear + the same 476 sprite blits the direct path did every frame, into the offscreen canvas: 0.45 ms median / 1.1 max
  at 1x (drift.json), the 4x figure is the histogram's "rebuilds in window (ms mean/max)" column.
- Over one 15 s drift cycle (desktop 1568x746 canvas): **55 rebuilds** = 33 by the 0.5 px scale rule + 22 by a view.x/y re-centring
  (view.x swings 112..119, view.y -2..2); spacing min 100 / median 200 / max 1400 ms (sampled at 100 ms). Max lag after a draw
  0.4965 px (< 0.5 by construction). A sprite still importing => direct path that frame (S32 all-in-or-all-out), `?lights=direct`
  / `B.__lightsMode('direct')` = the A/B switch, `B.__lightsLayer()` = the counters.
- Radius class: a light's quarter-px class is the one at build time; the direct path re-quantises every frame, so a lane within the
  drift's 0.5 % of a class boundary can be one class (0.25 px) staler until the next rebuild. Stated, not measured separately (it is
  inside the live/drift numbers below).

## 2 · Visual identity (tools/s45/_visual-diff.mjs; HEAD = clean checkout-index copy of 840a1010 on :5190, NEW = that + A + this
##     boardxl.js on :5191 — NOT the working tree, whose js/xlplay.js carries another agent's in-flight edits)
INSTRUMENT FINDING FIRST: `getImageData` on the screen canvas makes Chrome drop that canvas to SOFTWARE raster after two reads. The
third paint of an unchanged scene differed from the first by ~800k px (max |delta| 100: the scaled plate, the lantern glows), and on
that software raster the layer and the direct path differ by up to 19/255 on every light (a premultiplied intermediate under Skia's
software `high` resampler) — the first two rounds of this instrument chased that ghost (`_probe-lightlayer.mjs` isolates it). The game
never reads back, so the GPU raster is the truth; every number below reads the frame through an ImageBitmap copy into a throwaway
canvas, the screen canvas stays accelerated. `output/live-s41/px-HEAD.bin` was a FIRST readback (GPU): HEAD-now vs law = 0 px.
NB for other gates: any pixel gate that reads the screen canvas more than twice is measuring the software raster from then on.

(a) Pinned dump (play clock 8000, ghosts hidden, drift pinned; cam = camera clock 0 = the law, 3750 = drift maximum 1.005x):
| dump | canvas | differing px | max delta R/G/B/A | md5 |
|---|---|---|---|---|
| s38 cam0 NEW vs HEAD-now | 1568x746 | 0 | 0/0/0/0 | both 3162599807729f39773c3412faac84f4 |
| s38 cam0 NEW vs px-HEAD.bin (LAW) | | 0 | 0/0/0/0 | = law |
| s38 cam3750 NEW vs HEAD-now | | 1 (at 806,551 = the thief's band seam, candidate A) | 1/0/0/0 | |
| s41 cam0 / cam3750 | | 0 / 1 | 0 / 1 | (ghosts hidden => same picture as s38) |
Layer state at the dump: 1 build after pinDrift, lag 0, then blits only. Heat map `diff-s38-pinned.png` (all black), `pinned.json`.
No s41 pinned baseline existed under output/live-s41 before today (px-s45on/-s45off.json are another agent's, 13:55); HEAD-now s41 is
`px-head-s41-cam0.bin` here.

(b) Live play: trace `output/live-s41/trace-live.json` (90 frames, 1000/30 ms, clock from 8000) replayed frame-exact on both builds,
page rAF stubbed, frames [0, 1, 30, 59, 88, 89] (the thief is within 1.5 lava cells on all 90 frames of this trace — it runs along the
magma; frame 30 is the farthest at 0.84 cells), each at cam 0 AND cam 3750, both casts:
| cast | frames x cams | differing px per frame | max delta | crops |
|---|---|---|---|---|
| s38 | 6 x 2 | 0, 0, 0, 0, 0, 0 / 0, 0, 0, 0, 0, 0 | 0 | live-s38-cam*-f*-thief4x.png, -ghost4x.png (figure nearest magma), -ghost0-4x.png |
| s41 | 6 x 2 | 0, 0, 0, 0, 0, 0 / 0, 0, 0, 0, 0, 0 | 0 | live-s41-cam*-f*-thief4x.png, -ghost4x.png, -ghost0-4x.png (cyan) |
Crops are HEAD | NEW | |delta| x32 at 4x; every delta panel is black. `live.json`. (Candidate A's 1-LSB seam did not show on these 12
frames on the GPU raster; the pinned cam3750 dump shows it as 1 px.)

(c) Drift (NEW, s38, one 15 s cycle in 100 ms steps, lights-only render on #404040, fresh GPU canvases, brightness-weighted centroid
per light, layer vs direct at 9 samples): centroid error max 0.4173 px (at cam 13300, analytic lag 0.4231), 0 at every sample where
the layer had just been rebuilt (cam 0, 7600, 9500: 0 differing px, max delta 0); instrument floor (direct sprite centroid vs
cellToScreen) 0.025-0.043 px. `drift.json`.

## 3 · Frame-time histogram (tools/s45/histogram.mjs --matrix --reps 2, the working tree: A + layer + another agent's xlplay.js edits;
##     md5s in matrix-tree-md5-before/after.txt)
| cell | rep | valid (ratio) | FRAME P95 | P99 | >16.7 | >33.4 | our/frame mean / P95 | board mean | cast mean | lights layer: rebuilds in 10 s (ms mean / max) · blits / direct frames | GATE |
|---|---|---|---|---|---|---|---|---|---|---|---|
| desktop-1x-s38 | r1 | yes (1.02) | **17.1** | 17.2 | 212 | 0 | 2.62 / 3.9 | 1.2 | 1.35 | 36 (0.52 / 0.9) · 725 / 1 | PASS* |
| desktop-1x-s38 | r2 | yes (1.02) | **17.1** | 17.2 | 222 | 0 | 3.12 / 4.5 | 1.38 | 1.66 | 36 (0.59 / 1) · 721 / 1 | PASS* |
| desktop-1x-s41 | r1 | yes (1.01) | **17.1** | 17.2 | 217 | 0 | 2.74 / 4.1 | 1.26 | 1.42 | 44 (0.58 / 1.2) · 736 / 1 | PASS* |
| desktop-1x-s41 | r2 | yes (0.96) | **17.1** | 33 | 238 | 0 | 3.22 / 4.5 | 1.45 | 1.68 | 43 (0.63 / 1.3) · 732 / 1 | PASS* |
| desktop-1x-s41-dispoff | r1 | yes (1.02) | **17.1** | 17.2 | 215 | 0 | 2.55 / 3.6 | 1.15 | 1.35 | 40 (0.51 / 0.8) · 726 / 1 | PASS* |
| desktop-1x-s41-dispoff | r2 | yes (1.04) | **17.1** | 17.3 | 218 | 0 | 2.83 / 4.2 | 1.35 | 1.4 | 39 (0.61 / 1.2) · 728 / 1 | PASS* |
| desktop-4x-s38 | r1 | yes (4.24) | **17.1** | 49.5 | 231 | 7 | 9.14 / 14.6 | 4.83 | 4.05 | 45 (2.08 / 3.1) · 719 / 1 | PASS* |
| desktop-4x-s38 | r2 | yes (4.33) | **17.1** | 33.1 | 233 | 4 | 10.09 / 14.9 | 4.7 | 5.11 | 45 (2.03 / 3.1) · 711 / 1 | PASS* |
| desktop-4x-s41 | r1 | yes (4.18) | **17.1** | 50.2 | 231 | 14 | 11.6 / 18.1 | 5.32 | 6 | 45 (2.47 / 19.7) · 695 / 1 | PASS* |
| desktop-4x-s41 | r2 | yes (4.19) | **33.5** | 50 | 244 | 29 | 14.17 / 24.1 | 6.01 | 7.83 | 46 (2.64 / 7) · 681 / 1 | FAIL |
| desktop-4x-s41 | r3 | yes (4.62) | **17.1** | 33.2 | 235 | 4 | 11.76 / 16.9 | 5.07 | 6.44 | 46 (2.28 / 3.5) · 732 / 1 | PASS* |
| desktop-4x-s41-dispoff | r1 | yes (4.18) | **17.1** | 34.1 | 236 | 8 | 11.76 / 17.9 | 4.87 | 6.57 | 36 (2.11 / 3.8) · 710 / 1 | PASS* |
| desktop-4x-s41-dispoff | r2 | yes (4.31) | **17.1** | 33.7 | 241 | 6 | 11.16 / 16.6 | 4.9 | 5.99 | 35 (2.23 / 4.3) · 711 / 1 | PASS* |
| phone-1x-s38 | r1 | yes (0.98) | **17.1** | 17.2 | 225 | 0 | 1.71 / 2.3 | 1.28 | 0.34 | direct path (CAM.on, portrait) · 0 blits / 723 | PASS* |
| phone-1x-s38 | r2 | yes (1.01) | **17.1** | 17.2 | 217 | 0 | 1.45 / 2.1 | 1.25 | 0.13 | direct path (CAM.on, portrait) · 0 blits / 722 | PASS* |
| phone-1x-s41 | r1 | yes (0.98) | **17.1** | 17.3 | 223 | 0 | 1.59 / 2.3 | 1.3 | 0.18 | direct path (CAM.on, portrait) · 0 blits / 729 | PASS* |
| phone-1x-s41 | r2 | yes (0.98) | **17.1** | 17.2 | 209 | 1 | 1.91 / 2.8 | 1.36 | 0.44 | direct path (CAM.on, portrait) · 0 blits / 731 | PASS* |
| phone-1x-s41-dispoff | r1 | yes (1) | **17.1** | 17.2 | 222 | 1 | 1.29 / 1.8 | 1.1 | 0.13 | direct path (CAM.on, portrait) · 0 blits / 726 | PASS* |
| phone-1x-s41-dispoff | r2 | yes (1) | **17.1** | 17.2 | 205 | 0 | 1.56 / 2.3 | 1.29 | 0.17 | direct path (CAM.on, portrait) · 0 blits / 730 | PASS* |
| phone-4x-s38 | r1 | yes (4.36) | **17.1** | 17.2 | 232 | 2 | 4.93 / 6 | 4.15 | 0.53 | direct path (CAM.on, portrait) · 0 blits / 725 | PASS* |
| phone-4x-s38 | r2 | yes (4.27) | **17.1** | 17.2 | 232 | 1 | 5.14 / 6.8 | 4.3 | 0.55 | direct path (CAM.on, portrait) · 0 blits / 730 | PASS* |
| phone-4x-s41 | r1 | yes (4.25) | **17.1** | 17.2 | 244 | 2 | 5.68 / 7.4 | 4.73 | 0.65 | direct path (CAM.on, portrait) · 0 blits / 731 | PASS* |
| phone-4x-s41 | r2 | yes (4.22) | **17.1** | 17.5 | 236 | 4 | 5.14 / 7 | 4.2 | 0.65 | direct path (CAM.on, portrait) · 0 blits / 726 | PASS* |
| phone-4x-s41-dispoff | r1 | yes (4.29) | **17.1** | 17.2 | 254 | 1 | 5.2 / 6.4 | 4.38 | 0.55 | direct path (CAM.on, portrait) · 0 blits / 732 | PASS* |
| phone-4x-s41-dispoff | r2 | yes (4.06) | **17.1** | 33.2 | 252 | 5 | 5.81 / 8.8 | 4.79 | 0.68 | direct path (CAM.on, portrait) · 0 blits / 722 | PASS* |

23 of 24 matrix runs PASS* (one 60 Hz vsync); desktop-4x-s41 r2 FAIL 33.5, re-run r3 PASS* 17.1 (2 of 3). Attribution of every frame > 25 ms in r1/r2 in section 3b.

### 3b · Attribution of the slow frames in desktop-4x-s41 (from the raw per-callback arrays; heuristic, see caveat)
Method: for every window frame with rAF delta > 25 ms, the previous callback's `our` split into update / board draw / cast draw.
"lights REBUILD" = board draw > median board + 1.5 ms (median 4.6 r1 / 5.2 r2); "CAST spike" = cast draw > median cast + 2.5 ms
(median 5.7 / 6.8). Caveat: this run's JSON has no per-build timestamps (added to the tool afterwards: `buildAtMsFromRound`), so
"REBUILD" is inferred from the board-draw excess, not read from the counter.
- r1 (P95 17.1): 30 frames > 25 ms = 14 rebuild-only, 5 cast-only, 7 both, 4 neither (our < 11 ms: not our work). The cast-only
  spikes are 60-70 ms cast draws at 2648 / 3915 / 8498 ms (+ 20-25 ms at 10031 / 10114): the s41 display cache grew 129 -> 145
  records inside the window = the SYNCHRONOUS one-shot builds of the cache builder's lever b (another agent's in-flight xlplay.js),
  ~60 ms each at 4x. The rebuild frames read board +2..+21 ms (one +38) — far above the layer build itself (median 2.1 ms, p95 3.4):
  the excess is the FIRST BLIT of a freshly redrawn canvas = a 1568x746 texture upload into the GPU canvas per rebuild (the S33
  "canvas-source blit" cost), i.e. the true rebuild price at 4x is ~2 ms build + ~5-20 ms upload.
- r2 (P95 33.5 FAIL): 41 frames > 25 ms = 3 rebuild-only, 7 cast-only, 30 BOTH, 1 neither. Two cast draws of 116 and 181 ms
  (1712 / 3034 ms) = display-cache builds; 30 frames where a rebuild-shaped board excess AND a cast spike coincide — 8.7 % of frames
  carry a rebuild, so 30/41 is not chance: a long frame moves the drift clock further, the layout crosses 0.5 px, and the rebuild +
  upload lands in the same over-budget frame that the cache build already blew. r3 re-run: P95 17.1 PASS* (2 of 3).
- Contrast: HEAD before this round (perf-s45-round2-state, no A, no layer) had 74 frames > 25 ms in the same cell, P95 33.7.

### 3c · Rebuild rate — the formula and the measured numbers
Rule: rebuild when `Pmax * |view.scale - scaleB| >= 0.5 px`, Pmax = the lane centre farthest from the plate ORIGIN (view.x, view.y)
in plate px = 2854 (measured), because the layer is anchored at the plate origin (exact integer blit at 0,0) and a scale change moves
light k by `p_k * dScale` relative to that anchor — the far corner moves the most. dScale per rebuild = 0.5 / 2854 = 1.75e-4;
the drift travels 4 * 0.005 * 0.4857 = 0.0097 in scale per 15 s => 55 crossings/cycle at the desktop scale, PLUS a rebuild whenever
view.x/view.y round to a new integer (the drift's re-centring: 22 per cycle) = measured 55 per 15 s in drift.json (33 + 22) and
45-46 per 10 s in the histogram window (4.5/s). The "half the board, a few px" expectation assumed a centre anchor: a layer anchored
at the board CENTRE halves the displacement (Pmax_c ~ 1576 => ~30 crossings/cycle) but needs a fractional blit offset (a resample,
not identical) or an integer-rounded one (rounding error up to 0.5 px eats the whole budget) — measured earlier this round, no gain.
Per-rebuild displacement = exactly 0.5 px at the far corner by construction (drift.json: max lag before a rebuild 0.4965 + one
16.7 ms step). Rebuild cost at 4x, layer build only: mean 2.1-2.6 / p95 3.4-3.7 / max 3.1-7.0 ms (one 19.7 ms outlier in r1 = a GC
or a sprite-import stall inside the build); the first-blit upload on top is NOT in that counter (see 3b).

### 3d · Proposed fixes (not built — Tim/orchestrator decide)
1. LAYER UPLOAD OFF THE FRAME: after a rebuild, hand the canvas to `createImageBitmap()` and blit the bitmap from the frame it
   arrives; the rebuild frame itself draws the direct path (HEAD's own cost, +1.3 ms). The upload happens off the main thread and the
   ~5-20 ms first-blit spike disappears. Byte-identity on the GPU raster still to be verified with `_visual-diff.mjs` (the earlier
   rejection of this variant was the software-raster instrument artefact, not a real difference). Optionally build one step AHEAD
   of the drift (scale + sign(ds/dt) * 0.5/Pmax) so the error runs -0.5 -> +0.5 and the rebuild rate halves (~2.3/s); at a pinned
   drift ds/dt = 0 so the build is exact and the dumps are unchanged.
2. DISPLAY-CACHE ONE-SHOTS: never build synchronously inside a frame (60-180 ms at 4x); pre-build in a budgeted slice (<= 3 ms per
   frame) right after a figure appears, or build in idle frames, drawing the direct 2x blit until ready (the `-dispoff` cells show
   that path passes at 4x: P95 17.1, cast 6-6.6 ms).

## 4 · Gates (verbatim tails)
GATES

## 6 · FIX 1 BUILT (orchestrator's order after 3d): bitmap hand-off + one step ahead of the drift
- `buildLightLayer` draws the canvas, hands it to `createImageBitmap()`; the rebuild frame draws the DIRECT path (HEAD's lights,
  HEAD's cost); the bitmap is blitted from the frame it arrives in while it holds. Counter `uploadInFrame` (a blit of a bitmap that
  arrived inside the same frame) must read 0. Rebuild scale = view.scale + sign(dScale/dt) * 0.98 * 0.5/Pmax (the ahead step), so
  the signed far-corner error runs -0.49 -> 0 -> +0.5 between rebuilds: BOUND |e| <= 0.5 px at every blit frame (the >= 0.5 rule
  rebuilds; the rebuild frame itself is the direct path = 0 error). At a pinned drift dScale/dt = 0 => build at the current scale =>
  dumps unchanged. Translation (view.x/y) still rebuilds.
- Readback probe (`_probe-lightlayer.mjs`, GPU raster kept): layer vs direct 0 differing px at cam 0 and cam 3750, thief box 0.
- Pinned (`pinned.json`, both paints): s38/s41 cam0 A and B2 md5 3162599807729f39773c3412faac84f4 = law (B2 = a bitmap blit,
  err 0 px); cam3750 A==B2, 1 differing px (806,551) R delta 1 = candidate A's seam; uploadInFrame 0 in every page.
- Drift (`drift.json`, 301 steps of 50 ms with a 17 ms yield so bitmaps arrive as in play): 39 rebuilds per 15 s cycle (17 by the
  scale rule — was 33 — + 22 by re-centring), 39 bitmaps arrived, uploadInFrame 0, 262 steps blitted / 39 drew direct, signed error
  on blit frames min -0.4991 max +0.4919 px (bound 0.5), centroid error max 0.4949 px at cam 13300 (analytic 0.4919), floor 0.03.
- Two follow-ups after those runs: (i) the ahead step is 0.98 x 0.5/Pmax so a fresh bitmap's lag reads 0.49, not 0.5000 (the >= rule
  would refuse it on arrival when the drift has not moved yet); (ii) THE STILL RULE: a frame where the scale did not change since the
  last paint (pinDrift, a still page) and scaleB !== view.scale rebuilds at the current scale — without it the pinned dump after a
  drifting load read 53 975 px off (max 49): the ahead-built layer held at 0.49 px for as long as the camera stood still. In play the
  drift moves every frame, so the still rule never fires there. FINAL re-runs (boardxl.js md5 3e919f66…): probe 0 px at cam 0 and
  3750; pinned s38/s41 cam0 A and B2 (blit) = law md5, cam3750 1 px (A's seam), uploadInFrame 0; drift 37 rebuilds per cycle (14 by
  the scale rule + 22 re-centring + 1 still at the pinned start), 37 bitmaps, uploadInFrame 0, 264 blit / 37 direct steps, signed
  error on blit frames -0.4918..+0.4944 px, centroid error max 0.4397 px at cam 11400 (analytic 0.4293), 0 on rebuild frames.
- Histogram cell + gates on the final tree: section 6b (fix1-run.log).

### 6b · Histogram cell desktop-4x-s41 rep 5 (final tree: A + layer fix 1 + the cache agent's in-flight xlplay.js; throttle 4.27)
FRAME P95 **17.1 PASS*** (P99 33.1, max 66.9, >16.7: 213, >33.4: 3, n 588); our/frame 9.76 / 13.6 ms; board 4.36 / 8.8; cast 5.19 / 8.3.
Layer: 29 rebuilds in the 10 s window (was 45-46), build 1.84 mean / 2.3 max ms, 46 bitmaps arrived, **uploadInFrame 0**, 690 blits /
47 direct frames. Exact attribution (buildAt / bmpAt timestamps, not the board-excess heuristic): rebuild-frame board excess over the
median blit frame (3.9 ms) = 6.0 median / 7.7 p95 / 12.7 max ms — that is build 1.8 + the direct path's 476 blits + the synchronous
part of createImageBitmap; the FIRST-BLIT frame's board excess = 0.10 median / 6.3 max ms (was +5..+38: the upload is gone).
Frames > 25 ms: 12 = 2 rebuild frames (27.4 / 29.7 ms), 8 cast spikes (three of 59-65 ms = display-cache one-shot builds, 159 -> 225
records grew in the window; five of +9..+11 ms), 2 not ours (our < 11 ms), 0 both. Rebuild frames no longer coincide with cast spikes.

## 7 · THE UPLOAD HUNT (spike hunter's finding against the layer; SPIKE-HUNT.md 2 P/Q, 4.1)
- Claim as received: the layer is re-uploaded every ~3rd frame, ~155 MB / 100 frames. Reading the bench: P/Q REBUILD the layer every
  3rd frame by construction (`f % 3 === 0`), so "every 3rd frame" is the bench's cadence, not a reading of this layer, whose rebuild
  cadence is ~29 / 10 s (one in ~20 frames). The rep-5 blit-frame board-draw histogram is unimodal 3.0-5.0 ms (no 4.7 MB upload
  every 3rd frame at 4x). What IS real: every rebuild of a detached HTMLCanvasElement (software-backed in Chrome) produced a
  CPU raster + a 4.7 MB CPU->GPU upload on first use — the +5..+20 ms first-blit cost measured in 3b, and as an ImageBitmap made
  from it (fix 1) the same bytes went up on adoption: 29 x 4.7 MB = 136 MB / 10 s of texture traffic, which is the decode-cache
  pressure the hunter tied to the rope re-decodes.
- Fix: the build surface is an `OffscreenCanvas` (GPU-accelerated regardless of display) blitted as itself; a rebuild is GPU work
  and a blit a texture-to-texture draw; nothing is ever read back from it. `?lightsrc=offscreen|offbitmap|bitmap|canvas` keeps the
  four kinds selectable for the instrument (default offscreen; bitmap = fix 1; canvas = v3). One rule for all kinds: rebuild frame
  draws direct, the new source is blitted from the next frame.
- Instrument 1 (tools/s45/_probe-upload.mjs, CDP Tracing cc/gpu/skia.gpu/blink/viz, 43 s of play per kind, s38 1x): NO
  canvas/bitmap-upload event name surfaced in any kind; the trace's image events are GpuImageDecodeCache::* per Image drawImage
  (direct 1712/frame, bitmap 1427, canvas 1501, offscreen 1343, offbitmap 1371 — the layer removes 476 Image draws, that is all
  the trace sees). Verdict: the trace categories available do not expose canvas-source uploads; not usable as the upload counter.
- Instrument 2 (same tool at 4x, ~20 s of play per kind, s38; `GrGpu::writePixels` = Skia's CPU->GPU pixel upload from the trace,
  plus a drawImage hook timing every blit whose source is the layer; upload-probe2.log, upload-<kind>.json):
  | kind | frames | rebuilds | writePixels total (/s) | excess over direct | first blit after rebuild ms med/p95/max | blit ms med/p95/max | snapshot-class events |
  |---|---|---|---|---|---|---|---|
  | direct (no layer) | 558 in 19.7 s | 0 | 194 (9.9/s) | baseline | - | - | Snapshot 0 |
  | bitmap (fix 1: HTMLCanvas -> createImageBitmap) | 771 | 49 (2.5/s) | 233 (11.8/s) | +1.9/s | 0 / 0.2 / 0.2 | 0 / 0.2 / 0.3 | Canvas2DResourceProvider::Snapshot 22, CanvasResourceSharedImage::Bitmap 22 (a READBACK per rebuild, then upload, both off-frame) |
  | canvas (v3: HTMLCanvas blitted) | 857 | 51 (2.4/s) | 229 (10.9/s) | +1.0/s | 0 / 0.2 / 0.3 | 0 / 0.2 / 0.4 | Snapshot 103 (2 per rebuild) |
  | offscreen (OffscreenCanvas blitted) | 877 | 62 (2.7/s) | 244 (10.5/s) | +0.6/s | **4.2 / 22 / 25.6** | 0 / 3.5 / 25.6 | Snapshot 110, FinalizeFrame 110 -- the snapshot of a just-redrawn OffscreenCanvas lands IN the first blit |
  | offbitmap (OffscreenCanvas -> transferToImageBitmap) | 853 | 57 (2.6/s) | 230 (10.6/s) | +0.7/s | 0 / 0.2 / 0.2 | 0 / 0.2 / 0.5 | SharedImageStub::OnCreateSharedImage 21 (one GPU shared image per rebuild), Snapshot 20 |
  Reading: NO kind re-uploads the layer per frame (35-40 frames/s would read +35/s writePixels; every kind reads <= +1.9/s, i.e. at
  most ~one upload per rebuild). The "155 MB / 100 frames" figure is the bench's every-3rd-frame cadence applied to this layer's
  4.7 MB; this layer's own cadence is 2.5 rebuilds/s => <= 12 MB/s of source traffic in the fix-1 kind, and the offbitmap kind
  creates its source as a GPU shared image without a readback. DEFAULT switched to offbitmap (offscreen-as-canvas is the worst
  kind: 25.6 ms in-frame). Before -> after by the instrument: fix-1 kind +19 writePixels / 10 s (25 rebuilds) -> offbitmap +7 / 10 s
  (26 rebuilds), first-blit cost 0.2 ms max in both; the hunter's own metric on the OffscreenCanvas build read 0 MB / 100 frames.
- Cells on the kinds (desktop-4x-s41, one rep each; chrome.exe at launch / busy-loop throttle ratio as the machine caveat):
  rep 5 bitmap P95 **17.1** (chrome 16, ratio 4.27) · rep 7 offscreen 17.1 (chrome 0) · rep 8 offbitmap 33.6 FAIL (chrome 9, board 7.08
  ms/frame) · rep 9 offbitmap 49.7 FAIL (chrome 0, ratio 4.18, board 7.1, rebuild-frame excess 11.2 / 27.3) · rep 10 bitmap 33.7 FAIL
  (chrome 9, ratio **5.86** = CPU already contended by another agent's run; board 7.11). Every cell carried the cache agent's in-flight
  xlplay.js (display cache 159 -> 225 one-shot builds in the window). The only clean offbitmap cell (rep 9) fails with the board draw
  +2.7 ms on EVERY frame — a cross-context shared image costs a sync in each frame's flush that no drawImage timer sees — so the
  DEFAULT IS `bitmap` (fix 1, the kind with the measured PASS* cell); offbitmap/offscreen/canvas stay selectable by `?lightsrc=`.
  Pixel law re-proven on the final default (md5 7edce2dd…): probe 0 px, pinned s38/s41 cam0 = law md5, cam3750 1 px (A), live 24/24
  0 px (offbitmap run, same raster), drift |e| <= 0.4944, uploadInFrame 0.
- Verdict on the hunter's claim: the layer is NOT re-uploaded per frame in any kind (writePixels <= +1.9/s against 2.5 rebuilds/s);
  the traffic that exists is one source per rebuild (4.7 MB, ~2.5/s = ~12 MB/s in the bitmap kind), which is GPU-memory churn, not
  the 155 MB / 100 frames of the bench. Whether that churn alone evicts the rope sheets is not separable this session: the hunter's
  own runs on my builds read firstDraw 0 (was 8-11 per load) but slowRedraw 12-15 per load in 3 of 4 loads, with the cache agent's
  xlplay.js changing underneath. The remaining lever for the rope class is the hunter's 4.2 (rope sheets 4 x 7.5 MB for a 60 px
  object) or a target-canvas 1x1 touch per frame in js/xlplay.js — not in boardxl.js.
- Spike hunter on the offscreen build (`_spike-hunt.mjs --cast s41 --tag layerfix`, 2 loads x 40 s, 4x): its own layer-traffic
  metric reads `createImageBitmap 0, distinct bitmaps first-drawn 0 = 0 MB uploaded = 0.0 MB per 100 frames`; cast frames > 25 ms:
  load 0 = 0 (cast max 22.3 ms; before: 60-200 ms firstDraw class at 1.7/3.0/8.5 s), load 1 = 12, all `slowRedraw` of the two rope
  sheets img#97/#99 at 9-31 ms (the smaller re-decode class; no firstDraw spike). desktop-4x-s41 rep 7: FRAME P95 17.1 PASS*, P99
  17.2, max 66.9, >33.4: 3, our 11.43 / 16.4.
- Pixel law on the offscreen default: probe 0 px (cam 0 / 3750); pinned s38/s41 cam0 A and B2 md5 3162599807729f39773c3412faac84f4
  = law, cam3750 1 px (A's seam); live 24/24 frames 0 px; drift 37 rebuilds/cycle, signed error -0.4918..+0.4944 px.
  (`uploadInFrame 6 / 37` in that run was a counter artefact for the sync-adopt kinds — adopt ran after `frame++` in the same call;
  fixed to record the previous frame, re-measured in upload-probe2.log.)

## 5 · Files
- js/boardxl.js — the layer (only engine file this round touched besides A's xlplay.js hunks); tools/s45/histogram.mjs — rebuild column.
- tools/s45/_visual-diff.mjs (+ _pnglib.mjs) — pinned / live / drift; tools/s45/_probe-lightlayer.mjs — the readback-demotion diagnostic.
- output/perf-s45-round2-state/ — the perf-s45 folder as it was before this matrix.
