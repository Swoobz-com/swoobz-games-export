# PERF — zone 1 env OFF vs ON  (INDICATIVE: a non-quiet PC, headless + headed Chrome, 1x CPU)

Model claude-sonnet-5-5, 2026-10-02 (version 4: after the orchestrator's dual verification FAIL of v3). Code measured in the v4 section below: `js/envworld.js` md5 9309b9df (the A/B ran one comment-only edit earlier), `boardxl.html` md5 d561bc29, manifest md5 3c79f074 (30 layers, 3 patches, 2 masks). The older sections below are v3 (envworld 969990ae, manifest e5b0b66b) and are kept as history.
The quiet-box marker `output/perf-s45-20260913/round20/QUIET-BOX-CONFIRMED.txt` did NOT exist when I started and was never created. The machine was NOT quiet (other agents rendering): the same code measured +0.8 ms an hour earlier and +0.16 ms later, see below. Every number is indicative.


## Version 4 (fix round, 2026-10-02 05:40, headless, desktop 1600x900 dpr1 and phone 390x844 dpr3, 1x CPU, a non-quiet PC)

What changed on the draw path since v3: the five-cobble overlay bitmap and its draw are gone (-1 draw), the flow layer is drawn with a ramp alpha (same one blit), steam and SN1 draw a second bitmap/frame ONLY while fading in (first 3.5 s after load or after un-reduce), plants are 14 sheared slices in the 30 Hz group raster (the raster is cached, the blit is unchanged), `E.update` now also runs while the old path is shown (one clock add per frame).
Quiet-box marker `output/perf-s45-20260913/round20/QUIET-BOX-CONFIRMED.txt` did not exist; the machine was not quiet. `tools/perf.cjs --reps 3 --sec 18 --cells desktop-ab,phone-ab` (same-page A/B, `__envSet` every 1.5 s) and `--reps 3 --sec 10` (default URL vs `?env=new` pages): raw in `perf-raw-r3/`, tables in `perf-summary-headless-r3.md`.

| same-page A/B frame interval (mean, ms) | OLD path | NEW path | delta | P95 old -> new |
|---|---|---|---|---|
| desktop, 3 reps | 5.55 / 5.55 / 5.56 | 5.61 / 5.65 / 5.61 | **+0.06 / +0.10 / +0.05** (median +0.06) | 6.1-6.2 -> 6.4-6.5 |
| phone, 3 reps | 5.55 / 5.55 / 5.57 | 5.61 / 5.57 / 5.57 | **+0.06 / +0.02 / 0.00** (median +0.02) | 6.1 -> 6.1-6.2 |

| separate pages, median [min-max] over 3 x 10 s | frame P50 | frame P95 | our ms/frame | env ms (back+mid+front+update) | decoded MiB | env ready after load |
|---|---|---|---|---|---|---|
| desktop default URL | 5.5 | 6.1 | 1.98 | - | - | - |
| desktop `?env=new` | 5.5 | 6.3 [6.2-11] | 2.38 | 0.47 [0.46-0.52] | 6.899 | 2.0 s |
| phone default URL | 5.5 | 6.1 | 1.12 | - | - | - |
| phone `?env=new` | 5.5 | 6.1 | 1.39 | 0.51 [0.51-0.55] | 21.53 | 1.76 s |

The display runs at about 180 Hz (idle rAF 5.5 ms), so the 60 Hz budget of 16.7 ms is far away in these numbers; one desktop rep had a P95 of 11 ms (an occasional 30 Hz raster frame). No real-phone number exists. Not re-run: the headed (real window) series of v3 (`perf-summary-headed.md` is v3).

## What round 1 found, and what changed

verotty round 1 re-ran my A/B and showed that my first headline ("env +1 ms/frame") measured the JS callback only. The same-page A/B of the **frame interval** (wall time between rAF callbacks: what the viewer sees as frame rate) said the new path delivered about half the frames on desktop.
I measured that properly (frame interval, per-effect bisect) and fixed it:

| desktop, same-page A/B, headless (frame interval, mean) | OLD path | NEW path | delta |
|---|---|---|---|
| first build (every effect drawn every frame, ~700 draw calls) | 6.29 ms | 10.27 ms | **+4.0 ms** (the JS callback only showed +1.2) |
| flow / plants / steam rastered into small canvases at 30/30/20 Hz and blitted | 5.4 | 7.55 | +2.2 |
| + blend-mode runs reordered (one additive run, one source-over run, lanterns last) | 4.6 | 6.0 | +1.4 |
| + update phases staggered (3 reps, 02:00) | 5.61 [5.59-5.70] | 6.42 [6.25-7.02] | **+0.8 (+0.66 .. +1.32)** |
| final code, 3 reps (02:55, quieter PC) | 5.57 [5.55-5.67] | 5.73 [5.58-5.93] | **+0.16 (-0.09 .. +0.38)** |
| verotty round 2, its own runs | | | +1.28 / +0.40 |

So the cost on desktop is **+0.2 .. +1.3 ms of frame interval depending on what else the machine is doing**, against +4.0 ms before the caches. On the phone emulation: +0.03 ms in every run.
Bisect that drove it (first build; delta of new minus old frame interval with ONE effect on, base with everything off = -1.6): flow +1.4, plants +1.35, steam +1.0, stones +0.6, halo +0.5, patches +0.6, lantern/lava-breath redraw +1.7 (HEAD pays the same work, but alternating `lighter` / `source-over` runs made it expensive).
Cost per effect was **draw-call and state-change count in the canvas, not JS time**.

## Method (reproducible)

Server `node serve.mjs 5450` in the worktree (port checked free first; only my own PID was ever killed). Puppeteer with `NODE_PATH=<repo>/node_modules`, CommonJS tools in `engine/tools/`.

```
node tools/perf.cjs --reps 3 --sec 10 --headed   --out perf-raw/headed
node tools/perf.cjs --reps 3 --sec 18 --cells desktop-ab,phone-ab --out perf-raw/ab      # same-page A/B, frame interval
python tools/perf-summary.py perf-raw/headed
```
Definitions as tools/s45/histogram.mjs (frame time = delta between DISTINCT rAF timestamps after a 1 s warm-up; `ourMs` = wall time inside one rAF callback; split by wrapping `SwoobahXLPlay.update`, `SwoobahBoardXL.draw`, `drawBoardMarks`, `SwoobahXLPlay.draw`, and `SwoobahEnvWorld.update/drawBack/drawMid/drawFront`),
plus the **A/B frame interval**: the draw path alternates old/new every 1.5 s in ONE page (`__envSet`), 300 ms after each toggle dropped; `frameInterval` is `now[i]-now[i-1]` within a mode.
Scenario (same script off and on): a REAL round, the thief on (42,6) walking the ZONE-1 route in a loop (`setWant`), real rAF, nothing pinned. OFF = the default URL (HEAD's resource graph), ON = `?env=new`.
Viewports: desktop 1600x900 dpr1 (canvas 1568x746, plate scale 0.4857); phone 390x844 dpr3 isMobile (canvas 1170x1641, plate scale 1.77, follow-cam).
Display: the idle rAF median is 5.5 ms (about 180 Hz), so frame times sit on that grid. At 60 Hz the budget is 16.7 ms: see the P95.

## Headed (real window), 3 reps each, final code, median [min-max]

| cell | frame P50 ms | frame P95 ms | our ms/frame (JS) | board draw | marks | cast draw | ENV ms (back+mid+front+update) | env decoded MiB |
|---|---|---|---|---|---|---|---|---|
| desktop OFF | 5.5 [5.5-5.5] | 6.1 [6.1-6.1] | 2.10 [1.85-2.60] | 0.93 [0.80-1.10] | 0 | 1.13 [1.01-1.46] | - | - |
| desktop ON | 5.5 [5.5-5.5] | 6.5 [6.1-11.1] | 2.65 [2.24-2.87] | 0.01 | 0.76 [0.68-0.81] | 1.32 [1.07-1.46] | 0.51 [0.43-0.54] | 7.445 |
| phone OFF | 5.5 | 6.1 | 1.36 [1.36-1.41] | 1.06 [1.04-1.08] | 0 | 0.27 [0.25-0.28] | - | - |
| phone ON | 5.5 | 6.1 | 1.58 [1.49-1.66] | 0.01 | 0.70 [0.70-0.80] | 0.25 [0.22-0.28] | 0.53 [0.51-0.55] | 22.056 |

Desktop ON P95: 6.1-6.5 in two reps, 11.1 in one: the occasional double-length frame is a 30 Hz raster update (one pool, one plant group or the steam per frame, phases staggered); an earlier run on the same code had P95 11.3-12.1 in all three reps.
Both are inside a 16.7 ms budget. One rAF callback per vsync with the env ON in every run (`callbacksPerVsync` 1.00); zero rAF when pinned and idle (CHECKS.json).

## Same-page A/B on the final code (frame interval = what the viewer gets), 3 reps x 18 s, median [min-max]

| | OLD path | NEW path | delta |
|---|---|---|---|
| desktop: frame interval | 5.57 [5.55-5.67] | 5.73 [5.58-5.93] | **+0.16 ms** (per rep +0.16, +0.38, -0.09) |
| desktop: frame interval P95 | 6.1 | 7.3 [6.4-8.4] | +1.2 |
| desktop: frames delivered in the same window | 1292 / 1297 / 1268 | 1255 / 1211 / 1291 | -3 % |
| desktop: our ms/frame (JS) | 2.30 | 2.57 | +0.27 |
| desktop: board (old) vs board+marks (new) | 0.96 | 0.75 | -0.2 |
| desktop: cast draw | 1.31 | 1.30 | 0 |
| desktop: env (back+mid+front+update) | - | 0.47 | |
| phone: frame interval | 5.58 | 5.61 | **+0.03 ms** |
| phone: our ms/frame (JS) | 1.17 | 1.45 | +0.28 |
| phone: cast draw | 0.22 | 0.22 | 0 |
| phone: env | - | 0.47 | |

The cast-draw rise of round 1 (+0.5 ms desktop, x2 phone) is gone. It vanished when the ~700 per-frame draws collapsed into a few blits, which fits "canvas op count / state changes before `P.draw`"; I did not measure texture eviction.
**Not measured:** a real phone, a 60 Hz display, GPU time.

## Load

| | desktop | phone |
|---|---|---|
| page ready OFF (BOARD_XL_READY, ms, median [min-max]) | 1904 [1723-2038] | 2023 [1936-2053] |
| page ready ON (same flag) | 2158 [2043-2221] | 2069 [1958-2200] |
| env ready (`__envReady`) | within 0-5 ms of board ready | same |
| `E.loadMs` (manifest + 93 image loads incl. 48 SN1 frames + plate crop + masks + sprites, parallel to B.load) | 1.0-1.7 s | 1.1-2.1 s |
| `assemble` (masks, lane cut, native crops, static layers, sprites) | 24-39 ms | 27-39 ms |
| first cache build (S canvases, halos, group canvases) once and on each layout change | 39-60 ms | 1-2 ms or 47 ms (the GPU runs it lazily at the first draw; the first-frame env cost is 2.6-3.9 ms) |

Page-ready ON is later than OFF by 0.05-0.25 s median, inside the run-to-run spread.

## Memory: env decoded bytes (`__envCensus()`, w*h*4; kept apart from the s41 cache, whose `__castS41` was never touched; default cast s38)

| | MiB |
|---|---|
| desktop total | **7.445** (static-layer 1.57, pool-native 1.06, pool-inner 0.83, pool-full 0.83, SN1 frames 0.42 + rings 0.42, clean patches 0.30, sprites 0.26, pool surface/scratch/output 0.25 each, masks 0.21, plants' layers 0.34, plant+steam group canvases 0.18 + outputs 0.18, halo 0.09) |
| phone total | **22.056** (pool surface/scratch/output 3.32 each, plant+steam group canvases 2.35 + outputs 2.35, halo 1.14, on top of the same ~7 MiB of resolution-independent surfaces) |
| after a desktop resize 1568->1280 | 6.934, `evictions` 0 -> 1, surfaces 123 -> 123; back at 1600x900 the key is restored, evictions 2, surfaces 123 |

The caches that took the draw count down cost memory (desktop 4.4 -> 7.4 MiB, phone 11.6 -> 22.1 MiB). Reducing the phone figure (half-resolution flow output, shared scratch) is possible and not done.
Not in the census: the whole 16.1 MiB plate is decoded once at load to cut the pool crops and dropped (`S.plateImg = null`); Chrome may keep its own copy.

## Caveats

1. Non-quiet PC, one machine, 3 reps; frame times sit on a 5.5 ms grid; no claim about a real phone (a desktop emulation's CPU is not a phone's), a 60 Hz panel, or GPU memory (no instrument exists, TECH-RECON 6).
2. The route keeps all of zone 1 on screen; elsewhere on the board the env costs only the lantern/lava-breath redraw (the same work HEAD does).
3. `boardDrawMs` of the env path is meaningless alone (plate only, 0.01 ms: the blit is queued; the pellets are `drawBoardMarks`). The A/B compares like with like.
4. The flow, plants and steam update at 30/30/20 Hz: every update is a pure function of the quantised clock (a pinned still is reproducible: CHECKS.json), but the motion is sampled, not continuous. At the designed speeds (peak ~2 plate px/s) a 33 ms step is 0.07 px.
