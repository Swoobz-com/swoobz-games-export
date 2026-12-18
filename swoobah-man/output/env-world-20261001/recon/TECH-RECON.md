# TECH-RECON: render pipeline, camera, board, caches, seam for a modular env (Swoobah Man XL board)

Read-only recon, 2026-10-01. Model: claude-sonnet-5-5. Tree state read: `js/xlplay.js` md5 546b89d6 (mtime 2026-09-24 02:08), `js/boardxl.js` a22e946b, `js/boardxl-map.js` b1d51d8b, `js/xlmobile.js` 17987e3b, `boardxl.html` 664c71f7, `js/castset-s41.js` 3230b94f. The first three match the "protected hashes" in `output/env-world-20261001/routing/RUN-LOG.md:7`.

Convention: `file:line` is relative to `swoobah-man/`. "READ" = taken from the code. "RAN" = a node one-liner I executed (no browser, no server). "INFERRED" = reasoning not checked at runtime.

Entry point is `boardxl.html` (XL board). `index.html` is the old 25x50 game (`js/game.js`) and is not on this path (`js/boardxl.js:11-16`; entry-point note).

---------------------------------------------------------------------------------------------------

## 1. Render pipeline

### 1.1 Canvas and frame loop

- ONE on-screen canvas: `<canvas id="screen">` (`boardxl.html:175`), 2D context with no options (`boardxl.html:237`). All HUD is DOM, never on the canvas (`boardxl.html:44-47`, `js/xlmobile.js:13-16`).
- Offscreen canvases exist only as sprite builders or surfaces: path-light layer surfaces (`js/boardxl.js:804-822`), lantern/pellet/shadow sprite builders (`js/boardxl.js:401-456,1115-1135`), s41 kernel pads (`js/xlplay.js:2245,2273-2291`). They are exported to `Image`/`ImageBitmap` and blitted (law, `js/boardxl.js:359-383`; `js/xlplay.js:5367-5386`).
- The frame loop exists only while something moves (`boardxl.html:244-262`): `live()` = tab visible AND (`P.animating()` OR `M.animating()` OR `driftLive()`); `driftLive()` = `MAP.pellet_render.drift` (true, `js/boardxl-map.js:116`) AND not frozen AND not pinned (`boardxl.html:253`). So in production the loop runs permanently (drift always live). With the drift pinned and no round, ZERO rAF calls are issued (`boardxl.html:249-251`).
- ONE rAF chain, ONE pending frame: `tick(ts)` (`boardxl.html:281-302`). Order inside tick: `dt = ts - tLast` (284) -> if drift live: `tNow = (ts - t0) % 2600` (287) and `B.camClock(ts - t0)` (290) -> `P.update(dt)` (292) -> `B.driftLive(...)` (295) -> `paint()` (298) -> `finally` reschedule (300). `sync()` (303-310) starts/stops the chain and does one still paint when stopped; stopping resets `tNow=0`, `camClock(0)` (306-307).
- `paint()` is the frame function (`boardxl.html:264-270`): `M.beforeDraw()` (265) -> `B.draw(ctx, canvas.width, canvas.height, {grid, gridLava, marks, t: tNow, eaten})` (266-267) -> `P.draw(ctx)` only if `showMarks` (268) -> `renderHud()` (DOM, 269).

### 1.2 Draw order, in the order the code executes it

Frame function: `paint()` (`boardxl.html:264`).

1. `M.beforeDraw()` (`boardxl.html:265` -> `js/xlmobile.js:161-183`): portrait follow-cam focus step; no canvas draw.
2. `B.draw` (`js/boardxl.js:960-978`): `layout(cw,ch)` incl. camera drift (963); `ctx.save`, `setTransform(1,0,0,1,0,0)` (964-965);
   1. bezel fill `#0b0a0e` over the whole canvas (966-967; `BEZEL` 507) -> board canvas is fully opaque each frame;
   2. map plate `drawImage(plate, 0,0,2752,1536 -> view.x,view.y,view.w,view.h)` with smoothing 'high' (968-971);
   3. `drawLavaBreath(ctx,t)` (972 -> 994-1013): additive 'lighter' orange quads on the 252 lava cells of the 40x22 grid;
   4. `drawLanternBreath(ctx,t)` (973 -> 1160-1173): 21 additive glow sprites at frozen plate positions (`LANTERNS` 1076-1084), plate-space coordinates through `view`;
   5. `drawBoardMarks(ctx,t,eaten)` (975 -> 946-958): `warmSprites()`, then `drawPathLights` (896-943: one ImageBitmap blit while drift live and not portrait, else 476 direct blits), then one pass over the 57x29 grid drawing each uneaten pellet with its contact shadow (950-957; `pellet()` 545-588);
   6. optional debug `drawGrid` (976); `ctx.restore` (977).
3. `P.draw(ctx)` (`js/xlplay.js:7273-7328`), cast order exactly:
   1. `hud()` snapshot (7290);
   2. `drawGhosts(ctx,'idle')` (7291; all ghosts not currently striking; each draws its own contact shadow, sprite, lava-bounce warm blit, blink lids: 7183-7258);
   3. if a rope cell exists (7293): `drawAppendixGlow` if live (7301) -> `drawRope` (7302) -> `drawSign` (7303);
   4. `drawPlayer` (thief; 7306-7308): spotlight ring (5971-5977), contact shadow (5980-5984), sprite (5995), lava bounce (5999-6002), hit flash (6007-6016);
   5. `drawGhosts(ctx,'strike')` (7309): the chasing ghost over the thief;
   6. `drawHunter` (warden/Buster; 7311-7319), last of the actors;
   7. in `finally`: `touchResident(ctx)` (7326): `destination-over` draws of 64x64 under the opaque plate (invisible by construction, 5335-5344).
   8. s41 only, inside `drawGhosts`: display-cache housekeeping (7263-7267).
4. `renderHud()` (`boardxl.html:269,332-362`): DOM text.

There is NOTHING between plate and pellets except lava breath and lanterns, and no hook anywhere (READ).

### 1.3 DPR

Handled once, in `resize()` (`boardxl.html:384-403`): `dpr = devicePixelRatio` (390); `canvas.width = round(availW*dpr)` (397-398); CSS size = `availW` (399-400). There is no `ctx.scale(dpr)`: every draw works in device pixels with `canvas.width/height` (266). `dpr` is also handed to `M.afterResize` (401) for the phone zoom (`js/xlmobile.js:105-111`). Resize triggers: `window resize` (`boardxl.html:436`) and `orientationchange` (`js/xlmobile.js:246`).

### 1.4 Every clock source (this is the list for the virtual-clock trap)

| Clock | Where | Used by |
|---|---|---|
| rAF `ts`, wrapped at 2600 ms -> `tNow` | `boardxl.html:287` -> `B.draw` opts.t (267) | pellet bob (`js/boardxl.js:536-543`), lava breath (990-993), lanterns (1106-1112) |
| rAF `ts - t0`, UNWRAPPED -> `camClock` | `boardxl.html:290` -> `js/boardxl.js:246-256` | camera idle drift, 0.5 % over 15 s |
| `play.clockMs += min(dt, 50)` | `js/xlplay.js:4844` (cap `MAX_FRAME_MS` 3879/4843); pin: `__pinClock` 7672 | actor breath (478), sign blink (5865), thief spotlight (5971), lava-bounce rim flicker (3717,5821), ghost blink (6953), idle/clip schedules (525-527), s41 idle/loop frames |
| `performance.now()` | `js/xlmobile.js:166` (cam ease dt, cap 64) | portrait follow-cam |
| `performance.now()` | `js/boardxl.js:830,845,855,857,890,934` | build slices of the path-light layer (budget 2 ms), counters |
| `performance.now()` | `js/xlplay.js:2065,2602-2670,2971,3168,5332` | s41 cache slice budgets, touch cost |
| paint ordinal `s41DispPaintSeq` at a nominal 60 Hz | `js/xlplay.js:1754-1757,7277` | s41 cache eviction (deliberately NOT wall time, 1746-1753) |
| `requestIdleCallback` / `setTimeout` | `js/xlplay.js:3155-3158,3331,5191,5460` | off-paint cell fills, lit-sprite retries |
| `matchMedia(reduce)` | three separate readers: `js/boardxl.js:1093-1103`, `js/xlplay.js:6941-6950`, `js/xlmobile.js:81-83` | see section 7 |

`document.timeline`: not used anywhere in the 8 runtime js files (grep, 0 hits); `boardxl.html` has no CSS animation/transition/keyframes (grep, 0 hits). So a harness that virtualises rAF + `performance.now` covers every clock, but the three-way split above (rAF ts vs `play.clockMs` vs `performance.now`) means "which clock a layer reads" decides whether a pinned/replayed run is reproducible. Pin entry points: `window.pinDrift(ms)` (`boardxl.html:312`) pins `tNow` and `camClock`; `P.__pinClock` (`js/xlplay.js:7672`) pins `play.clockMs`; `P.__setManual` (7605) makes `animating()` false (4856).

---------------------------------------------------------------------------------------------------

## 2. Camera

- ONE struct drives every projected coordinate: `view` (`js/boardxl.js:191`). Camera = a change to `view` and nothing else (196-205). Every draw function reads `B.cellToScreen/cellSize/unitToCanvas` or `B.view`; none knows a camera exists (`js/xlmobile.js:18-22`).
- Desktop framing: contain-fit centred, no camera (`js/boardxl.js:258-283`: `s = min(cw/2752, ch/1536)`, origin `round((cw-view.w)/2)`). RAN at 1600x900 dpr1: `view` x=0 y=3 w=1600 h=893 scale 0.5814; at 1568x846: x=26 w=1516 h=846 scale 0.5508. The 2752x1536 plate is therefore always DOWNSCALED on desktop (`ctx.drawImage` with 'high' smoothing every frame, 971).
- Camera drift ("breath"): one scale multiplier `1 + 0.005*sin(camClock/15000*2pi)` (`js/boardxl.js:241-256`, applied 264-275). Scale only, no shake. Equals exactly 1 when pinned or under reduced motion (254). Sprite caches key on the DRIFT-FREE size `view.baseW/baseH` (261-263,464,1140): any env cache must do the same or it rebuilds every frame (warning 231-239).
- Phone portrait: `PORTRAIT_MAX_W=900` and height>width (`js/xlmobile.js:43,85-87`). Follow-cam: `B.camera({on, zoom, fx, fy})` in plate pixels (`js/boardxl.js:206,296-304`); zoom derived so a centre cell is `TARGET_CELL_CSS=20.5` CSS px (`js/xlmobile.js:50,105-111`), floored to cover the window (119); focus = thief position in plate space (131-136), dead zone 22 % of window (54,138-146), exponential ease half-life 110 ms (56,176), cut instead of slide above 55 % of the larger side (60,171), plate clamped to the window so there is never a letterbox (`js/boardxl.js:284-290`). The thief position is read from `P.__pos()` (`js/xlmobile.js:132`; export `js/xlplay.js:7607`).
- World -> screen: board unit square (0..1) -> plate px through the homography `H_FWD` of four hand-traced corners (`js/boardxl.js:46-51,128-168,307-310`): `canvas = view.xy + H(u,v) * view.scale`. Cell centre: `cellToScreen(col,row)` = `moveToCanvas(col+.5,row+.5)` (313-316). Inverse `screenToCell` (318-321).
- Board perspective: the top edge of the floor quad is 1648 plate px wide, the bottom 2463 (`CORNERS` 46-51), so y down = nearer the camera. `cellSize(col,row)` returns projected [w,h] of one movement cell (324-328); `cellPx` = min(w,h) (`js/xlplay.js:4044-4047`). RAN at 1600x900: cell size 16.6-17.2 x 16.9-17.9 px on the top row, 20.1x24.0 mid, 24.3-25.5 x 36.7-39.1 on the bottom row. So the bottom row is ~1.5x wider and ~2.2x taller than the top row. Depth key for anything standing on the floor = its row (larger = nearer), or equivalently its projected y.

---------------------------------------------------------------------------------------------------

## 3. Board coordinate system, collision data, plate

- Two grids over the SAME traced floor quad (unit space, both map through `H_FWD`):
  - MOVEMENT 57 x 29 (`js/boardxl-map.js:47-50`): walking route + dots. Lane test `laneAt(i,j)` reads `route_rows` char '1' (`js/boardxl.js:97-100`, data `js/boardxl-map.js:51-81`). 476 lane cells, 466 dots, 4 power (`js/boardxl-map.js:238-243`; boot self-check re-derives them, `js/boardxl.js:111-125`).
  - LAVA/STONE 40 x 22 (`js/boardxl-map.js:19-22`): `grid_rows` (23-46), char '0' = lava, '1' = everything else (RAN: only these two chars; 252 lava cells of 880, 21 connected pools). One lava cell is ~1.43 x 1.32 movement cells (`js/xlplay.js:5763-5766`).
- Collision/walkability: `B.isWalkable(col,row)` = lane test, plus tunnel wrap on tunnel rows (`js/boardxl.js:331-335`, tunnel derivation 87-95; `js/xlplay.js:3962-3970` states rows 13-15). `nextCell` uses it (`js/xlplay.js:4052-4063`). One exception, the rope appendix (`js/xlplay.js:4065-4096`). The map is a GENERATED file (`js/boardxl-map.js:1-4`, `tools/build-boardmap.mjs`, source `characterpacman/route-xl-tim-57x29.json`), "do not edit". Spawn (28,23) (`js/xlplay.js:3958-3960`).
- How art aligns to cells: it does not snap; the plate is a painting and the four corners (measured from Tim's hand-traced edge, `js/boardxl.js:36-51`) define the quad; grids are projected onto it. A 29x19 grid that did not match the paint was dropped (`js/boardxl.js:66-75`).
- Plate: ONE image, `characterpacman/board-plate-XL.png`, 2752 x 1536, RGB colour type 2 = opaque (RAN: header read; 6.16 MB on disk; ~16.1 MiB decoded). Loaded in `B.load` (`js/boardxl.js:33-34,488-505`), drawn at `js/boardxl.js:971`. `board-plate-XL-ungraded.png` and `-traced.png` are not loaded by the page. A resolution mismatch only warns (492-499).
- Pellet art: `assets/pellets/dot.png`, `power.png` (`js/boardxl.js:345-348`), loaded by `loadPellets` (478-486).
- RAN: the lava grid is COARSE (cells ~24-35 px on screen at desktop); `drawLavaBreath` fills whole cell rectangles (`js/boardxl.js:1007-1010`). INFERRED: any pool shaped from this grid shows cell edges; painted lava edges need a pixel mask (see section 4).

---------------------------------------------------------------------------------------------------

## 4. Existing environment / aliveness code

| What | Function (file:line) | Clock | Notes |
|---|---|---|---|
| Lava breath | `drawLavaBreath` `js/boardxl.js:994-1013`; consts 986-989 | `tNow` (wrapped 2600) | alpha 0.03-0.11, rgb 255,110,40, 'lighter'. 4200 ms period on a 2600 ms wrapped clock = a JUMP every 2.6 s. RAN: alpha 0.0994 at t=2599 -> 0.0300 at t=0, jump 0.069. Acknowledged in `js/boardxl.js:1043-1046`. The quad corners are recomputed with 4 `applyH` per lava cell per frame (no cache, 1002-1010). |
| Lantern flicker | `lanternAlpha` 1106-1112, `drawLanternBreath` 1160-1173, table 1076-1084 | `tNow`; periods 2600 + 1300 = seamless at the wrap | 21 stencilled glows from `characterpacman/lanterns-xl.json`, made by `tools/stencil-lanterns.py`; kept outside the floor quad on purpose so the play gate cannot see them (1028-1042) |
| Camera breath | `camDriftZoom` 253-256 | `camClock` (unwrapped) | see section 2 |
| Pellet levitation bob | `pelletRise` 536-543 | `tNow` | |
| Actor breath | `breathSine` `js/xlplay.js:478`; phases 472-473; rates 423, 1117 | `play.clockMs` | six actors |
| Thief spotlight ring | `js/xlplay.js:494-499,5971-5977` | `play.clockMs` | 1 Hz warm ring under the thief |
| Lava bounce on actors | `lavaBounceAt` 5743-5791, `buildLavaMask` 5735-5742, `drawLavaBounce` 5807-5841; reach 3726, bands 3744 | static per square | reads the 40x22 grid; per-actor pre-baked warm copies blitted as 3 source sub-rect bands (5834-5838) |
| Rim flicker on the bounce | `lavaBounceFlicker` `js/xlplay.js:3717-3724`, applied at 5821 | `play.clockMs`, harmonic 6 of 4200 ms | deliberately NOT on `tNow` to avoid the wrap jump (3694-3697) |
| Sign blink / ghost blink | 5865-5867 / 6953-6958 | `play.clockMs` | |
| Rope appendix glow | `drawAppendixGlow` 6174, under the rope | state | |

`tools/map-grade.py` (922 lines): the plate's colour grade of record (`tools/map-grade.py:1-37`). Reads ALWAYS `characterpacman/board-plate-XL-ungraded.png` (line 50) and writes the graded plate IN PLACE to `characterpacman/board-plate-XL.png` (49) plus `output/art-qc/board-plate-XL-graded.provenance.json` (895). Idempotent. Stage B = colour only (gamma/lift/black floor, saturation x1.55, hue -6 deg, warm key on lit faces, cool fill on shadows, grout AO, directional sheen, highlight shoulder, +lane lift; params 55-80ff). Stage C = repaints the ghost-house slab top in the plate's own material. Two colour stencils, not geometry: LAVA (HSL H<=45, S>=0.45, L>=0.20, feathered 6 px; `lava_stencil` 201) is excluded from the grade, and PALE PLATE (`pale_stencil` 209). Nothing is warped, so corners/lane mask stay valid (20-23). Consequence (READ): the PIXEL-accurate lava mask lives only in that colour rule (and in the offline masks below), not in the game's 40x22 grid.

Offline experiment data (not in-game, skim only): `output/env-warmth-20260930/masks/new-own-union-12s.npz` (bool rock/erupt/plume/fungi/spark, 846x1568) and `masks/warm-field.npz` (float W/recv/walk_free/static_gain/ev_field, 846x1568), `reuse/hot-desktop.npy`. INFERRED: 1568x846 is the desktop capture size of those videos (`output/env-motion-20260929/tools/decodecheck_r2.py:20` lists desktop 1568x846 and phone 1170x2532), so these masks are in capture pixels, not plate pixels; reuse needs a mapping through `B.layout` at that size. Note `B.layout(1568,846)` gives view x=26, w=1516 (RAN), so the capture is NOT the full-width plate.

---------------------------------------------------------------------------------------------------

## 5. Asset loading and caches

### 5.1 What loads
- Page scripts, in order: `xlmath, xlround, boardxl-map, boardxl, xlplay, xlmobile` (`boardxl.html:224-229`). No network/server dependency in the round code (RAN: grep for fetch/WebSocket in `xlround.js`/`xlmath.js`: none).
- Order of kick-off: `P.init` -> `loadArt()` (`boardxl.html:439`, `js/xlplay.js:7395-7404`) BEFORE `B.load` (440) so the cast is in flight before the plate.
- `loadArt` (`js/xlplay.js:5049-5149`): rope x4, hunter walk + loom x4 facings each, hunter clips x4, thief clips x3, ghosts x4 colours (walk + 4 clips x 4 facings), sign plate (`output/rope-preview/sign-plate.png`, 891), Geist font (`output/font/geist.woff2`, 892,5132). Image loader pattern: `new Image`, `onload` -> `needsPaint()`, `onerror` names the file (5038-5047). Lit/warm copies go through `litSprite`/`exportSprite` to `Image` (5155-5386).
- RAN (PNG headers): the default s38 runtime image set is 39.8 MB on disk and ~252 MiB decoded RGBA arithmetic (excluding lit copies); ghost clips alone 114 MiB, plate 16.1 MiB. INFERRED: Chrome decodes lazily, so this is not resident memory.

### 5.2 The s41 display/character cache (default is OFF: `?cast=s41` needed)
- Switch: `CAST_SET_DEFAULT='s38'` (`js/xlplay.js:1278`), `?cast=s41` parsed at 1313-1329. s41 module `js/castset-s41.js` is INJECTED, not `<script>`-tagged, because a static tag moved 694 rope-coil pixels in 2 of 8 s38 runs (`js/xlplay.js:1808-1815`; "an idle second sprite set is NOT a no-op", 1264-1267). Loader: `s41Load` 1817-1842; module loader pattern `js/castset-s41.js:77-154` (manifest `assets/cast-s41/manifest.json`, only figures cyan + violet are built).
- Only 2 figures are on s41: `S41_GHOST_FIGURES = {0:'cyan', 1:'violet'}` (`js/xlplay.js:1347`).
- Caps: `S41_DISP_RECORDS_MAX = 2` full records globally, `S41_DISP_KEYS = 1` width per sheet (1740-1742); retained-set evicts nothing after warm-up (`s41DispEvictStale` 2121-2128).
- Late (bitmap) pool: `S41_DISP_LATE_BYTES_PER_FIGURE = 12 MiB` (2269) x `s41BaseFigures().length` (2343-2346) minus record bytes; LRU on a paint-ordinal stamp, `ImageBitmap` closed on eviction (`s41DispLateReserve` 2382-2405, `s41DispLateRemove` 2371-2381). At 2 figures that is a 24 MiB cap (comment 2257-2260 states it saturates and binds).
- The "72 MiB" line: Tim's/the user's 2026-09-23 ruling "12 MiB/figure stays, desktop A4 line = 72.0 MiB" = 12 MiB x 6 figures projection (`HANDOFF.md:85`; comment `js/xlplay.js:1731-1732` "60 MB desktop for SIX figures" is the older budget). `HANDOFF.md:85` also ruled phone A4 "permanent N-A".
- Phone does not cache (READ): `s41DispWants` requires `cw <= cell*0.5` and `scale>1` (`js/xlplay.js:2182-2184`), and on a phone every width is above that (explained 2211-2221). Phone gets one kernel resample per blit, zero records.
- Census: `s41DispCensus()` (1845-1974) -> `__castS41().dispCache` (7565-7579), `__s41DispWarm()` (7521). `totalBytes` (1965-1967) and `observedBytes` (1920) sum the cast cache only.

### 5.3 Texture-cache pressure shared with everything (READ, important for env)
`js/xlplay.js:5219-5247`: an `Image` is decoded/uploaded on its FIRST draw on the on-screen canvas; Chrome's decode LRU is "~170 MB" and the round's own traffic (path-light layer re-uploads of 4.7 MB, the 16 MB plate) cycles through it in seconds. The cast sheets that matter are kept warm by `touchResident` (5300-5365, set = 4 rope sheets + 8 `hit` sheets, `TOUCH_LABEL` 5248). The comment itself says the eviction benefit "has never been shown to earn" (5260-5266). INFERRED consequence: big env textures draw from the same LRU and can push cast sheets out, which shows up as 60-200 ms cast-draw spikes (5225-5229).

### 5.4 Where a NEW, SEPARATE environment memory pool sits
- A new module `js/envworld.js` owning its own `Image`/`ImageBitmap` registry and a byte ledger, loaded the same way as s41: dynamic `<script>` injected by the page only when `?env=new` (precedent `js/xlplay.js:1808-1842`), assets under a new folder (e.g. `assets/env-world/`), its own manifest, its own `__census()` (decoded bytes = w*h*4 per surface, per layer, plus load ms, draw ms, builds). It must NOT feed `s41DispLateBytes`, `s41DispRecordBytesCached`, `observedBytes` or `totalBytes`; then the 72 MiB A4 line and `cache-breakdown.mjs` (which reads `SwoobahCastS41.__sheets()` only, `tools/s45/cache-breakdown.mjs:11-13`) stay untouched and the env pool is reported apart by construction.
- Existing shape to copy for readiness: all-in/all-out, nothing half-swapped (`js/boardxl.js:378-383,663-666`; `js/castset-s41.js:163-175`).
- Existing no-evict risk I found (READ): `lightCache/pelletCache/shadowCache/lanternCache` are never cleared on a size change (declared `js/boardxl.js:384,1086`; no reset anywhere), so each resize/rotation adds sprite classes. Env pool should own an explicit evict-on-layout-change.

---------------------------------------------------------------------------------------------------

## 6. Perf instruments zone-1 can reuse

| Instrument | What it gives | Notes |
|---|---|---|
| `tools/s45/histogram.mjs` (888 lines) | rAF delta (frame time), `ourMs`, split `updateMs / boardDrawMs / castDrawMs` by wrapping `P.update`, `B.draw`, `P.draw` as object properties (`tools/s45/histogram.mjs:17-18,141-148`); warm-up 1000 ms reported apart; CPU-throttle check; cells desktop/phone x 1x/4x x s38/s41 | URL is hard-coded `boardxl.html?cast=..` (517,802): needs `&env=new` in a copy. A new env draw outside `B.draw`/`P.draw` lands in the unnamed remainder, so wrap the env entry points the same way (add `envMs`). |
| `tools/s45/_probe-calls.mjs` | canvas call counts per rAF (drawImage, save, fill...) split board vs cast | `tools/s45/_probe-calls.mjs:1-13` |
| `tools/s45/_probe-ticks.mjs` | rAF callbacks per vsync; catches a second rAF chain | must read <= 1.00 |
| `tools/s45/cache-breakdown.mjs` | per-figure/size decoded bytes of the s41 cache | cast only; port 5189 |
| `tools/s45/_visual-diff.mjs`, `_probe-lightlayer.mjs`, `_probe-upload.mjs` | pixel identity of two builds; GPU upload trace | use to prove env-off == HEAD |
| `tools/s41/_probe-s44.mjs` | pinned-clock probe incl. forward/reverse/forward whole-canvas hash (purity) | modified, uncommitted |
| `_qa-xl-play.mjs` (3541 lines) | the play gate: counts rAF calls (820-829), 13k fake-vs-real byte compare; port 5340+pid%180 (345) | modified, uncommitted |
| `_qa-lanterns.mjs`, `_qa-lavabounce.mjs`, `_qa-xl-drawcost.mjs`, `_fps-s37.mjs` | lantern/lava gates; draw cost at device canvas sizes; quick avg/p95 with M (marks), D (drift), ghosts toggles | `_qa-perf.mjs` targets the OLD index.html, not this page |
| in-page counters | `B.__lightsLayer()` (`js/boardxl.js:1229-1242`), `P.__artReady()` incl. `touch` counters (`js/xlplay.js:7697-7713`), `P.__castS41().dispCache` (7565-7579), `window.BOARD_XL_READY` (`boardxl.html:440`) | |
| heap | only `tools/s45/_spike-hunt.mjs:198` reads `performance.memory.usedJSHeapSize` | no GPU-memory instrument exists; census = decoded-bytes arithmetic |

Gaps for zone-1 (READ): no load-time instrument (only the readiness flags), no env byte census, no env draw-cost split. All three are new and belong in `envworld.js` (`__census()`, `performance.mark` around load, wrapped entry points).

---------------------------------------------------------------------------------------------------

## 7. Reduced motion, URL params, toggles

### 7.1 Reduced motion (READ, each by its own reader)
- Honoured: camera drift -> multiplier 1 (`js/boardxl.js:254`); lanterns -> mean alpha (1107); follow-cam smoothing off (`js/xlmobile.js:121,173`); lava-bounce flicker -> 1 (`js/xlplay.js:3718`); ghost blink -> eyes open (6954); s41 blink -> none (2024); s41 idle -> frame 0 (3625).
- NOT honoured (no check in the function): lava breath (`js/boardxl.js:990-1013`), pellet bob (536-543), the page loop's `live()` (`boardxl.html:254-262`), actor breath (`js/xlplay.js:478`), thief spotlight (5971), sign blink (5865). INFERRED consequence: under reduced motion the loop keeps running and these keep moving.
- Comment/code disagreement: `js/xlmobile.js:157-158` says the follow-cam is "the only place in this build that honours" reduced motion; boardxl.js and xlplay.js honour it in at least 7 places (above). Stale cite: `js/boardxl.js:1044` says the 2600 wrap is at `boardxl.html:277`; it is at 287.
- Env rule that follows: the env module needs ONE reduced-motion reader of its own (cached + change listener, like `js/boardxl.js:1093-1103`) and a stated rule: reduce = freeze to the mean pose (what the lanterns do, `js/boardxl.js:1056-1057`), never remove the light.

### 7.2 URL params that exist (READ)
`?cast=s41`, `?variant=<name>`, `?layers=off`, `?drawn=on`, `?rimfill=on`, `?disp=off`, `?shotsync=on`, `?levers=...` (`js/xlplay.js:1313-1329`), `?touch=off` (5286-5287), `?lights=direct` (`js/boardxl.js:671-676`), `?lightsrc=<kind>` (697-704). Runtime seams: `__castSet('s38'|'s41')` (`js/xlplay.js:7505-7513`), `window.pinDrift/unpinDrift` (`boardxl.html:312-313`), keys G/L/M/D (`boardxl.html:430-435`).
- `?cast=s49` does NOT exist in this tree (grep "s49" in js/ and boardxl.html: 0 hits). Only s38 and s41.

### 7.3 How `?env=new` hooks in
- Parse in the page script before `B.load` (pattern `/[?&]env=new\b/` on `location.search`, like `js/xlplay.js:1316`), default old. Mirror `__castSet` with `window.__envSet('old'|'new')` that injects the module on first 'new' and calls `P.repaint()` (`js/xlplay.js:7463`) or `sync()`.
- In `?env` absent mode the page must execute the SAME single `B.draw` call as today (see section 8 "must not change").

---------------------------------------------------------------------------------------------------

## 8. Integration seam proposal (all PROPOSAL / INFERRED, nothing tried)

### 8.1 Preferred: page-level seam, ZERO edits to `boardxl.js` / `xlplay.js` / `boardxl-map.js`
`B.draw` already has the switches needed (READ): `opts.breath=false` skips lava breath (`js/boardxl.js:972`), `opts.lanterns=false` skips lanterns (973), `opts.marks=false` skips pellets+lights (975), and `B.drawBoardMarks(ctx,t,eaten)` is exported (1217). So in the COPY's `boardxl.html` `paint()` (264-270), when env is ON only:

1. `B.draw(ctx,cw,ch,{marks:false, breath:false, lanterns:false, t, grid, gridLava, eaten})` = layout + camera + bezel + plate only.
2. BACK layers (E.drawBack): lava pools with flow, glow, lanterns (replacing 994-1013 and 1160-1173), floating-stone shadows on the plate, contact shadows of rooted plants' bases, warm local light on stone ('lighter' additive). All coordinates via `B.view`/`B.unitToCanvas`/`B.cellToScreen` (camera/DPR/portrait for free).
3. Re-establish the state `draw()` would have (`save`, `setTransform(1,0,0,1,0,0)`, smoothing true/'high', 964-970) and call `B.drawBoardMarks(ctx,t,eaten)`. Pellets and lights stay byte-for-byte the same code.
4. MID layers (E.drawMid), between marks and cast: steam, plant stems and lagging tips whose base is BEHIND the lane band, floating stones that sit below actors, additive light on the floor. This is "between map and cast" for everything except what must be under the pellets.
5. `P.draw(ctx)` (unchanged).
6. FRONT layers (E.drawFront) after `P.draw`: sparks, rising steam, foreground rim fronds/stalactites in front of the actors, eruption glow bloom.
7. `renderHud()` (unchanged).
Env clock: one `E.update(dt)` fed from the page tick next to `P.update(dt)` (`boardxl.html:292`), with the same 50 ms cap and an explicit pin so `pinDrift` still gives reproducible stills. Do not use `tNow` (wrapped at 2600) for anything with a longer period; do not create another rAF chain.

### 8.2 Depth occlusion by real objects
- Facts (READ): the plate is opaque; actors are drawn over it in a fixed order, no depth sort (7291-7318); `source-atop` cannot clip to an actor on this canvas because the destination alpha is 1 everywhere (`js/xlplay.js:481-491`); actors only ever stand on lane cells (`laneAt`), and depth = row (section 2).
- Method A (no source edit): each env object has a plate-space sprite, a base row (float) and a precomputed footprint = the lane cells its sprite overlaps. Static classification per (object, cell): the object is BEHIND that cell (base row < cell row: draw in MID) or IN FRONT (draw in FRONT). Objects with no lane overlap need no logic. For the straddling case, the FRONT pass draws the object through an even-odd clip that excludes the rects of actors standing in front of it (actor cells from `P.playerCell()` 7462 / `P.__ghostScreen(i)` 7715 / `P.__hunter` 7673; drawn ghost rect from `P.__ghostRect(i)` 7657 where the s38 branch writes it, 7245). Rect-not-silhouette = approximate; INFERRED, needs a spike, and s41 ghosts may not publish a rect through the same field (s41 path writes `s41Drawn`, 7600-7603).
- Method B (2-line hook in the COPY's `xlplay.js`): call an optional `window.SwoobahEnvWorld.actorPass(ctx, stage)` between the actor draws in `draw()` (7291/7309/7318) so each actor can be drawn, then the env objects that are in front of it. Exact, but it is an edit to a protected file and it forks from the S45 tree; use only if A fails visually.
- Sparks clipped by a hotspot mask (the offline lesson): occlusion must come only from the object classification above, never from a luminance/hotspot mask; sparks go in FRONT with no mask (matches `output/env-warmth-20260930/KNOWN-LIMITATIONS.md` "foreground on purpose").
- Warm light on ACTORS: not possible from outside the cast (see `source-atop` fact). Options: use the existing per-square weights through `P.__lavaBounce(c,r)` (`js/xlplay.js:7719`: s, dx, dy) to drive env floor light consistent with the actors' rim; or tune the existing constants (3670,3744); or a later hook inside `drawLavaBounce`.

### 8.3 What must NOT change for the S45 measurements
- Do not edit the protected files in the S45 tree: `js/xlplay.js` 546b89d6, `js/boardxl.js` a22e946b, `js/boardxl-map.js` b1d51d8b (`RUN-LOG.md:7`). Work only in the isolated copy. `HANDOFF.md:85` still cites xlplay md5 ade7362d (r19) while the file is 546b89d6 (mtime 2026-09-24): the HANDOFF line is stale against the file (INFERRED: a later round edited it; I did not read further).
- Default URL (no `?env`) must keep the identical resource graph and draw call: no new `<script>`, no new image, no extra `drawImage` (13k/byte-identity findings: `js/xlplay.js:1264-1267,1808-1815,5238-5247`; `js/boardxl.js:359-377`).
- One rAF chain, zero rAF when pinned and idle (`boardxl.html:244-251,272-280`); env must not add a `live()` reason unless env is ON.
- Env code reads no round state, no `__sealedFake`, no balance/meter/win; eruptions and every amplitude on a fixed clock schedule (RG-C5 constants rule, `js/xlplay.js:125-130`; 13k compares fake vs real Buster bytes).
- No S45 ports: 5187-5191, 5194-5195, 5199 (`_qa-lavabounce.mjs:107`), 5340-5519 (`_qa-xl-play.mjs:345`), 5354, 5637, 5820-5889 (`_qa-lanterns.mjs:43`). Use a clearly separate port (e.g. 5400s: INFERRED free, check netstat) and `--strictPort`. No Chrome/dev server while a quiet-box measurement runs. Kill only own PIDs (DEV-SERVER HYGIENE LAW).
- Do not write to `output/perf-s45/` or `optimization/`.

---------------------------------------------------------------------------------------------------

## 9. Files an isolated copy needs

Git facts (RAN, read-only): repo root is the OUTER folder `swoobz-games-export` (`git rev-parse --show-toplevel`), HEAD 7cef96ee; inside `swoobah-man/` the only uncommitted modified file in the runtime set is `js/xlplay.js` (`git diff --stat`: +1842/-274). All 185 runtime files are tracked (`git ls-files` = 185), none ignored. So: worktree at HEAD + overlay the working-tree `js/xlplay.js`. Also modified/untracked and needed ONLY if the S45 gates are to run in the copy: `_qa-xl-play.mjs` (M), `tools/s41/_probe-s44.mjs` (M), `tools/s45/_probe-dispagree.mjs` (untracked).

Runtime set for `boardxl.html` (RAN: 185 files, 43.49 MiB on disk):

| Path | Files / why | MiB |
|---|---|---|
| `boardxl.html` | page (serve.mjs also handy) | 0.02 |
| `js/` xlmath, xlround, boardxl-map, boardxl, xlplay, xlmobile (+ castset-s41 for `?cast=s41`) | `boardxl.html:224-229`; `js/xlplay.js:1816` | 0.71 |
| `characterpacman/board-plate-XL.png` | the plate | 5.87 |
| `assets/pellets/` | dot.png, power.png | 0.03 |
| `assets/rope/` | drop/hang x dead/live (`js/xlplay.js:664-671`) | 4.85 |
| `assets/player/`, `assets/player-clips/{idle_break,hit,celebrate}/` | `js/xlplay.js:269-270,524` | 0.43 + 4.16 |
| `assets/hunter/`, `assets/hunter-loom/`, `assets/hunter-clips/{search,lunge,caught,withdraw}/` | 972-973,1052-1053,1104 | 0.41 + 0.41 + 5.11 |
| `assets/ghosts-small/`, `assets/ghost-clips/<cyan,violet,pink,white>/{taunt,sprint,strike,spook}/` incl. 4 `manifest.json` | 1130,3846-3857,5113 | 1.66 + 15.95 |
| `assets/cast-s41/` (manifest, eyes json, cyan + violet sheets) | only for `?cast=s41` | 3.68 |
| `output/rope-preview/sign-plate.png` (ONLY this file of a 162 MB folder) and `output/font/geist.woff2` (ONLY this file of an 8 MB folder) | `js/xlplay.js:891-892` | 0.20 |

Do NOT copy: `assets/skins`, `assets/player-lavaball`, `assets/player-raw`, `assets/player-proc`, `assets/ghost-cyan*`, `assets/ghost-{pink,white,violet}` (not loaded by this page), `shots*`, `output/*` otherwise, `characterpacman/*` other than the plate (the other PNGs are 4-8 MB each, not loaded).

For tools/gates in the copy: `puppeteer-core` resolves from the OUTER repo's `node_modules` (gitignored); a worktree outside the repo needs `NODE_PATH` or a link. `tools/s45` 456 KB, `tools/s41` 284 KB. `file://` also runs the page but cannot export canvases or fetch manifests (`js/xlplay.js:5215-5218,5109-5116`); use `node serve.mjs <port>` (`serve.mjs:1-5`).

---------------------------------------------------------------------------------------------------

## Known vs guessed, and open risks (summary)

1. RISK, byte identity: ANY extra script/image in the default URL can shift rope-coil pixels (`js/xlplay.js:1808-1815`); env must be injected only with `?env=new`.
2. RISK, texture LRU: env textures compete with the cast for Chrome's ~170 MB decode cache (`js/xlplay.js:5233`); needs its own touch/budget and a spike measuring cast-draw spikes with env ON (INFERRED effect).
3. RISK, light on actors: not reachable from outside the cast (`source-atop` on an opaque canvas, `js/xlplay.js:481-491`); only floor/plant light, or a hook in xlplay.
4. RISK, occlusion method A is rect-approximate; method B edits a protected file.
5. RISK, clocks: three different clocks; env must use its own pinned clock and never `tNow` for periods > 2.6 s (the lava breath already jumps 0.069 alpha at every wrap).
6. RISK, lava pools from the 40x22 grid will be blocky; pixel-accurate pools need a plate-derived mask (`tools/map-grade.py:201` rule or offline masks; coordinate mapping needed).
7. RISK, reduced motion is inconsistent across the three existing readers; env must define its own.
8. RISK, sprite caches never evict on resize (`js/boardxl.js:384`); env must not copy that.
9. NOT VERIFIED: any runtime number beyond the three RAN node one-liners (view sizes, cell sizes, lava jump, grid component counts, PNG header sizes). No browser or server was started.
