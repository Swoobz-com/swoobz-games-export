# VERIFY S42 — independent adversarial verdict on the `?cast=s41` engine work

Verifier: verotty role (VERIFY-LOOP: default FAIL, judge only, never edit the artifact). 2026-09-09.
Under verification: commits `2ebc882e` (engine switch + castset-s41 + tools), `a4b5931b` (install + live test), `7b9b0059` (docs), diffed against `d9dee474` (S41 CLOSE).
Written to `output/verify-s42/` only. Nothing under `js/`, `assets/`, `tools/` or the rest of `output/` was edited.

Working tree: HEAD `7b9b0059`; `git status` shows ONE uncommitted change, `tools/s41/build-artifact-cyan-s42.py` (2 lines, the artifact page's gloss-check image; not engine). `js/`, `assets/`, `boardxl.html` clean.

Files in this folder: `gate-*.txt` (every gate's full output), `probe-*.txt` (the s38 dump, the s41 and gloss shots, fps), `px-verify.bin/json` (the s38 byte dump), `desktop-*.png` (14 s41/gloss shots), `montage-*.png`, `blink-sim-*.png`, `_probe-verify.mjs` (my copy of the maker's probe — same dump method verbatim, plus request/console/`__s41Drawn` instrumentation; it writes here instead of `output/live-s41/`).

---

## 0 · Verdict per axis

| axis | verdict | one line |
|---|---|---|
| A · spec conformance | **FAIL** (3 findings, all inside the s41 branch; none touches s38) | A1/A5/A6/A7/A8/A9 + manifest PASS. A2 FAIL: the `turn` clip is chosen from a paint-side memo, not from clock + state. A4 FAIL: no clip is paced off `rec.fps`/`rec.loop`; `power` (manifest: loop @ 30 fps) is stretched as a one-shot over 500/1000 ms. A3: frame pick PASS, but the engine stacks its own 3 % breath on the keyed idle, in phase. |
| B · regression, default path | **PASS** | play 72/72 (713.4 s, EXIT 0) · player-art 13/13 · hit-visible 5/5 · blink 5/5 · breath 5/5 · ghost-trace 6/6 · `?cast=s38` dump md5 `3162599807729f39773c3412faac84f4` = `px-HEAD.bin`, 0 of 4,678,912 bytes differ |
| C · the s41 path | **PASS** | cyan draws from the s41 sheets (record + pixels), the other three ghosts stay S38 (`__s41Drawn(1..3)` null, S38 art in the shot), blink cells 0/1/2 at u = 20/60/100 ms, `&variant=gloss` → `cyan-gloss`; 0 page errors, 0 failed requests (the only 404 is `favicon.ico`, pre-existing and also reported by the play gate) |
| D · performance | **PASS with 2 notes** | no per-frame decode or canvas; sheets and ember copies are Images; fps avg 1.91 ms (s38) vs 1.93 ms (s41), p95 2.60 vs 2.50. Notes: the base s41 load also fetches + lights the whole `cyan-gloss` figure; a QC record + 3 arrays are allocated per cyan draw |
| E · security / hygiene | **PASS** | no eval / Function / innerHTML; `cast` and `layers` exact-matched, `variant` charset-restricted and resolved only through the manifest with fallback; script src is a constant; every fetch is `assets/cast-s41/…` (32 requests listed) |

**Overall: FAIL on axis A.** The shipped default (s38) is untouched to the byte and every gate is green, so nothing here blocks the current build; the three A findings are defects of the s41 branch that the maker's commit message and the S41 CLOSE §4.3 contract describe as done and that the code does not do. They should be fixed before the other five figures inherit this loader.

---

## 1 · Axis A — spec conformance (static; `git diff d9dee474..HEAD -- swoobah-man/js/`)

Diff scope: `js/castset-s41.js` (+239, new) and `js/xlplay.js` (+354 / −1). Money files: `git diff d9dee474..HEAD --stat -- swoobah-man/js/xlround.js swoobah-man/js/xlmath.js` printed **nothing** (A9 PASS). Line numbers below are HEAD.

### A1 · switch off ⇒ no s41 code path — PASS (runtime proof §2.2, §3.0)
Every s41 branch sits behind `s41()` (`castSet === 's41'`, `xlplay.js:1296`):
- loader: `:2950` `if (s41()) s41Load();` — the only path that injects `js/castset-s41.js` (`:1323`, `:1338`, constant src) and the only path to `SwoobahCastS41.load()`, hence to the only `fetch` (`castset-s41.js:75`, `:130`) and `new Image()` (`:107`).
- draw: `:4586-4587` `var s41fig = s41() ? s41Figure(i) : null; if (s41fig && s41Ready(s41fig)) { drawGhostS41(...); continue; }` — off, `s41fig` is null and the S38 body runs unchanged in the same order.
- `drawLavaBounce` (`:3307`, `:3334`): `box` may now be `[w,h]`; a NUMBER has no `.length`, so `boxW = boxH = box` exactly as before.
- `draw()` (`:4662`) `if (layersOff)` reads a var that is false unless `?layers=off` / `__layersOff(true)`.
- The URL parse (`:1288-1292`) runs at module load and only assigns three module vars. No existing constant is re-valued anywhere in the diff (the only modified pre-existing lines are the `drawLavaBounce` `box` handling, the `drawGhosts` loop insertion, the `draw()` head, the init line and the export block). `boardxl.html` has no `castset-s41` tag (its script tags: xlmath, xlround, boardxl-map, boardxl, xlplay, xlmobile).

### A2 · every drawn s41 layer a pure function of `play.clockMs` + actor state — **FAIL (the turn beat)**
- PASS parts: no `Date.now` / `performance.now` / `Math.random` / `new Date` in either file (grep hits are comments only). idle → `s41IdleFrame` (`:1416`) = `loopFrame(rec, play.clockMs/1000, hz, phase)`; move → the odometer (`:4503`); blink → `ghostBlinkClosed(i, t)` + `onceFrame(brec, u, 120)` with `u` from the clock (`:4548-4553`); power → `onceFrame(rec, t − gw.strikeAtMs|spookAtMs, span)` (`:4507-4509`); lava bounce → `lavaBounceAt(cell)` × `lavaBounceFlicker(clock)`, unchanged.
- **FAIL:** `s41Turn` (`:1424-1430`) selects the `turn` clip from a **paint-side memo** `s41TurnGhost[i] = {face, at}` (`:1308`) stamped with `play.clockMs` on the frame the paint first *sees* a facing change (`:1426` `memo.at = play.clockMs`). What is drawn at clock T therefore depends on which clocks were painted before T, not on T and the walker. The maker hit exactly this and documented it (HANDOFF S42 CLOSE learning 8; `output/live-s41/README.md` §3: "59 of 90 posed frames came out `turn`") and answered with a harness hook, `__s41ResetBeats` (`:4917`), instead of removing the state. The walker already records the turn purely — `g.pdir` + `g.prog`, which R4's `ghostTurnLean` (`:4179`) reads and `_qa-ghost-trace` gates — so a pure `turn` has its inputs on hand. Consequence: a 13k-style two-trace pixel comparison on the s41 set diverges whenever the two traces' paint cadences differ; reduced motion does not pin it; a hidden `__s41ResetBeats` call becomes a requirement of every future harness. Observed live: the "walking" shot recorded `clip: "turn", frame 0` (§3), i.e. the memo path is the one that runs.

### A3 · idle phase = clock × 0.9 Hz + per-ghost phase — frame pick PASS; **finding: a second breath is stacked on the keyed idle**
- `:4511` `n = s41IdleFrame(rec, ALIVE_BREATH_HZ, i * GHOST_BREATH_PHASE_RAD)` → `castset-s41.js:202` `t = seconds·hz + phase/2π; f = floor(t·frames) mod frames`; `ALIVE_BREATH_HZ = 0.9` (`:423`), `GHOST_BREATH_PHASE_RAD = 1.7` (`:1626`), cyan i = 0. Matches brief §2 and ENGINE-S40 §4; reduced motion pins frame 0 (`:1418`).
- **Finding (medium):** `:4530-4537` `br = breathSine(0.9 Hz, phase)`; `hsq = 1 + ALIVE_BREATH·br`, `wsq = 1 − 0.6·ALIVE_BREATH·br`; `ctx.scale(wsq, hsq)` about the root is applied to EVERY s41 blit, idle and move included. The rig's idle already carries the bob: on `assets/cast-s41/cyan/idle-front.png` (alpha ≥ 32) the head-top row per frame is `[4,2,2,1,2,2,4,5,6,6,6,5]` — **5 board px peak-to-peak on the sheet alone** (Tim's ruling is ±1.5 board px = 3 p-p; that excess is the rig round's, not the engine's). The engine breath uses the SAME `t` as the frame pick, so `sin(2πt) > 0` over exactly the frames the rig is UP (1–5): **in phase, additive**, +3 % of ~48 px above the root ≈ ±1.4 board px more at the head → ≈ 8 board px p-p on the live board. The file's own R7 rule ("a keyed clip already carries its own deformation, so the shorthand squash stands down") is applied to `sqz` but not to the breath, on a set whose idle sheet IS the breath. Live proof the engine breath is active on s41: `__breath().ghosts[0] = 0.951` at the clock-8000 shot, `0.493` at 16020 (§3), and the s41 transform multiplies it in.

### A4 · move distance-driven, 2 tiles/loop; per-sheet fps honoured for time-driven clips — move PASS, **fps FAIL**
- PASS: `:4503` `C.walkFrame(rec, gw.step + gw.prog, S41_WALK_TILES_PER_CYCLE[…])` → `castset-s41.js:210` `floor(tiles / 2 · frames) mod frames`; `g.step`/`g.prog` are the walker's odometer (`updateGhosts`, `:4098-4120`), the same source S38's `ghostWalkFrame` uses; `S41_WALK_TILES_PER_CYCLE = { cyan: 2 }`.
- **FAIL:** `rec.fps`, `rec.loop`, `rec.seconds` are written into the record (`castset-s41.js:103`) and **read by nothing in the draw path** — the only read of `rec.fps` is the QC record (`xlplay.js:4565`); `.loop` and `.seconds` are never read. Pacing is: turn = `onceFrame` over the constant `S41_TURN_MS = 120` (3 cells → 25 fps, equal to the sheet by coincidence); blink = `onceFrame` over `BLINK_CLOSED_MS = 120` (same coincidence); **power = `onceFrame` over `GHOST_STRIKE_CLIP_MS = 500` (strike) or `GHOST_SPOOK_MS = 1000` (spook)** (`:4507-4509`) while the manifest declares `power` as `loop: true, fps: 30, loop_seconds: 0.4`, 12 cells. So the authored 10 Hz "bang" tremble plays once at 24 fps (strike) or 12 fps (spook) and never loops, and a later figure that ships a 5-cell turn or 4-cell blink at 25 fps would be squeezed into 120 ms. The commit message's "per-sheet fps" is not implemented. (ENGINE-S40 §5 does list "power (one-shot)" for strike/spook — but even that path ignores the fps, and the manifest + rig contract say loop.)
- Note (low, design consequence): during the tik sprint (`TIK_RUN_CELLS_PER_S = 28`) the odometer-driven move runs 14 cycles/s = 224 sheet-frames/s and strobes at 60 Hz; S38 paces its sprint sheet off `GHOST_SPRINT_LOOP_MS` for this reason, the S40 table chose the odometer. Visible only during the ~0.2 s chase.
- Note (low, inherited): `updateGhosts` adds `g.step += 1` when a ghost picks a direction from standstill (`:4110`) with no distance travelled; at 2 tiles/cycle that is an 8-of-16-frame jump in the move phase on every restart (init, after a strike). S38 has the same odometer at 4 tiles/cycle (a 3-frame jump).

### A5 · facing → skin, left = side + flipX; move-front/back/side by facing — PASS
`castset-s41.js:49` `SKIN_OF_FACING = { D: ['front', false], U: ['back', false], R: ['side', false], L: ['side', true] }`; `:4494` `sk = C.skinFor(g.dir)`; `pick(fig, 'move', skin)` resolves `move-front` / `move-back` / `move-side` (manifest `anim`: `move-front`, `move-back`, `move`). Flip mirrors about the root's x (`:1370`, `:1385`). Live: `skin "front"` while walking down, `skin "side", flip false` while chasing right (§3).

### A6 · blink: engine-triggered every 3.2 s, 3 cells at 40 ms, lids suppressed for cyan on s41 — PASS
- `BLINK_PERIOD_MS = [3200, 4000, 4800, 3600]`, `BLINK_OFFSET_MS = [0, 400, 800, 200]`, `BLINK_CLOSED_MS = 120` (`:4344-4346`); `ghostBlinkClosed(i,t)`: `u = ((t−offset) mod p) < 120` (`:4436-4441`); the overlay recomputes the same `u` (`:4552`) and `onceFrame(brec, u, 120)` on 3 cells → cell 0 at 0–40, 1 at 40–80, 2 at 80–120 ms. **Live: u = 20 / 60 / 100 → `blinkFrame` 0 / 1 / 2** (§3), and the three cells are visibly closing / closed / opening (`montage-cyan-s41.png`).
- `drawGhostLids` has ONE call site (`:4649`), inside the S38 loop body, after the `continue` at `:4587`; it cannot run for an s41 index.
- Overlay geometry re-derived: front lids union x 10.196..34.283, y 8.272..15.815 board px in the 45-px box; box top-left in the 60×56 cell = (30−22.5, 52−3−45) = (7.5, 4); ± pad 3 → `[14.696, 9.272, 30.087, 13.543]` ✓; side `[16.446, …]` ✓ (`eyes-setup.json` → manifest `blink_clip`). Installed `assets/cast-s41/cyan/eyes.json` is byte-identical to `output/spine-s41/cyan/eyes-setup.json`; gloss identical to base.
- Simulated the exact composite (closed cell clipped to the rect over all 56 idle/move front/side frames; `blink-sim-*.png`): no open-eye sclera survives inside the rect on any frame; the pale rim highlight is the only "white" outside it. The head's ±3 px sheet bob stays inside the 3-px pad — for THIS figure; the pad is a constant, so a figure with a taller bob or a lean at eye height would not.

### A7 · shadow top edge on the root; lava bounce through litSprite — PASS
- `s41Shadow` (`:1404-1411`): centre `y + RY·f·s`, radius `RY·s·f` → top edge at `y` = the root = the lane midpoint; ink `PLAYER_SHADOW_FILL` = `rgba(0,0,0,0.42)` = `GHOST_SHADOW_ALPHA 0.42` (`:1174`), so cyan's shadow matches the other three ghosts'. Visible under the root in every shot.
- Ember copy: `castset-s41.js:111` `opts.lit(im, warmColour, 1, 'source-atop', …)` with `lit = litSprite`, `warmColour = LAVA_BOUNCE_RGB` (`xlplay.js:1330`), the same call shape as the S38 ghosts (`:2891`); `litSprite` → decode → prove → `exportSprite` → **Image** (`:3022-3036`). Drawn by the same `drawLavaBounce` in the same bands (`:1372-1373`), loops only (`WARM_CLIPS = ['idle','move']`). The warm hem bands are visible on the chase shot over open lava.

### A8 · `?layers=off` changes nothing unless set — PASS
`layersOff` is read in exactly three paint places (`:1372`, `:4525`, `:4662`) and set only by the URL regex (`:1292`) or `__layersOff(v)`. Default false; `__castS41().layersOff` reported `false` on every run.

### A9 · money files untouched — PASS (empty stat).

### Manifest vs sheets.json — PASS
All 14 cyan sheets: cell 60×56, root (30,52), cells/fps/loop/loop_seconds identical between `output/spine-s41/cyan/sheets/sheets.json` and `assets/cast-s41/manifest.json` (blink 3 @ 25 once · idle 12 @ 12 loop 1.0 s · move 16 @ 20 loop 0.8 s · power 12 @ 30 loop 0.4 s · turn 3 @ 25 once). PNGs on disk match (`idle-* 720×56`, `move-* 960×56`, `power-* 720×56`, `turn-*/blink-* 180×56`, RGBA), both variants. `walk_cycle_tiles: 2`, `tile_board_px: 27.5`, `hover_board_px: 3.0`.

---

## 2 · Axis B — regression on the DEFAULT path (s38)

Dev-server hygiene: `netstat -ano | findstr LISTENING` showed nothing on 5188 and no node process whose command line points at swoobah-man (the six node PIDs were spine-mcp ×5 and Adobe); nothing was killed. The gates in 2.0 and 2.1 use their own in-process ephemeral-port servers. For 2.2/§3 I started `node serve.mjs 5188` (PID 26240) and killed that PID at the end.

### 2.0 · fast gates (foreground; full logs `gate-*.txt`)
- `node _qa-ghost-trace.mjs` → `6/6  GREEN` (1 trace identical over 2000 steps · 2 with a tik · 3 ghostPeek 960 turns · 4 turn-lean writes only pose keys · 5 ghostClip pure · 6 `{"taunt":1875,"sprint":254,"strike":150,"spook":294}`).
- `node _qa-blink.mjs` → `5 ok · 0 failed` (K1 cyan 81→15 px · K2 0 of 12000 ms with two lids down · K3 cyan 120 ms ×4 @ 3200 · K4 lid only when no clip · K5 byte-identical at the same clock).
- `node _qa-breath-phase.mjs` → `5 ok · 0 failed` (worst pair warden/ghost0 46.9 ms > 40; ghosts 209.2 ms apart).
- `node _qa-hit-visible.mjs` → `VERDICT  5 of 5 passed · GREEN` (H1a 26.1 % of box · H1b 0 corner px · H2a struck after 56 ticks · H2b 117 cyan px · H3 clean).
- `node _qa-player-art.mjs` → `VERDICT  13 of 13 passed · GREEN` (3a IoU 0.9950 · 4a/4b 42 % darker · 6a 3.51–4.45:1 · 5c clean).

### 2.1 · the play gate — `node _qa-xl-play.mjs` → **72 of 72 · GREEN**
```
  PASS  9f   no page errors and no failed requests anywhere in the run   clean · 1 console 404s, all favicon
  10 · the must-fail controls — each runs this gate again against a broken tree
  PASS  101  CONTROL "wallwalk" …  RED as required · 9 assertions failed (1c,2a,2b,6f,6g,6h) · every one it was aimed at (2a/2b) went red
  …
  PASS  1018 CONTROL "tintfake" — the fake Buster is drawn one green unit off the real one   RED as required · 1 assertions failed (13k) · every one it was aimed at (13k) went red

  72 of 72 assertions ran
  72 passed · 0 failed · 713.4s
EXIT=0
```
Method note (a deviation from the brief, stated): the brief asked for a foreground run. The previous two runs on disk took 589.6 s and 655.4 s and this one took **713.4 s**, all straddling or exceeding the tool's hard 600 s foreground ceiling, and a run killed mid-gate is by the gate's own rule a FAILURE, not a quiet exit. So it ran through the harness's detached runner (not a shell `&`), stdout+stderr to `gate-xl-play.txt`, ONE headless Chrome, nothing else touching Chrome while it ran, foreground-polled every 30 s (log line count + mtime + process count) until `EXIT=` appeared. The log is complete (98 lines, `72 of 72 assertions ran`, `EXIT=0`).

### 2.2 · byte-identity of `?cast=s38` — PASS
`node output/verify-s42/_probe-verify.mjs dump s38 verify` (server 5188, headed Chrome, the maker's dump method verbatim: `pinDrift(0)`, `__pinClock(8000)`, ghosts hidden, repaint through `B.draw` + `P.draw`, `getImageData` in the same tick):
```
__castS41() {"set":"s38","variant":null,"on":false,"ghosts":{"0":"cyan"},"ready":false,"layersOff":false,"progress":null,"blinkRect":null}
window.SwoobahCastS41 present: undefined
requests total 305 · s41-related 0
canvas 1568x746 idle-stable=true
3162599807729f39773c3412faac84f4 *output/live-s41/px-HEAD.bin
3162599807729f39773c3412faac84f4 *output/verify-s42/px-verify.bin
sizes 4678912 4678912 · differing bytes: 0 of 4678912
```
On s38 the page loaded nothing of the s41 set: 0 of 305 requests match `castset-s41|cast-s41`, the module global is undefined, the loader never ran.

---

## 3 · Axis C — the s41 path itself (`probe-shots-s41.txt`, `probe-shots-s41-gloss.txt`, `desktop-*.png`, `montage-cyan-s41.png`, `montage-board-s41-idle.png`)

`?cast=s41`:
```
__castS41() {"set":"s41","variant":null,"on":true,"ghosts":{"0":"cyan"},"ready":true,"layersOff":false,
             "progress":{"manifest":"ok","want":28,"got":28,"failed":0,"ready":true,"figures":["cyan","cyan-gloss"]},
             "blinkRect":[14.696,9.272,30.087,13.543]}
window.SwoobahCastS41 present: object
requests total 340 · s41-related 32   (js/castset-s41.js · assets/cast-s41/manifest.json · cyan/eyes.json · cyan-gloss/eyes.json · 14 cyan/*.png · 14 cyan-gloss/*.png)
bad responses: 1 404 http://127.0.0.1:5188/favicon.ico        (pre-existing; identical on s38 and in the play gate's 9f)
pageerrors+console errors: 1  (that same favicon 404 echoed to the console) — no page errors
```
The paint's own record, `__s41Drawn(0..3)` per shot (index 1..3 are `null` on every shot = the other three ghosts never entered `drawGhostS41`):
```
1-idle    clock 8000    [{"figure":"cyan","clip":"move","skin":"front","frame":3,"fps":20,"blink":false,"rect":[649.7,246.8,35.4,33.1]}, null, null, null]
2-walking clock 9050    [{"figure":"cyan","clip":"turn","skin":"front","frame":0,"fps":25,"blink":false,"rect":[656.1,221.2,35,32.7]}, null, null, null]
3-blink   clock 16020   [{"figure":"cyan","clip":"move","skin":"front","frame":7, "blink":true,"blinkFrame":0, …}]   __blink().closed [true,false,false,false]
3-blink   clock 16060   [{… "frame":9,  "blink":true,"blinkFrame":1 …}]
3-blink   clock 16100   [{… "frame":12, "blink":true,"blinkFrame":2 …}]
4-chase   clock 16900   [{"figure":"cyan","clip":"move","skin":"side","frame":15,"flip":false, …,"rect":[811.2,499.3,41.8,39]}]
4b-after  clock 17879   [{"figure":"cyan","clip":"power","skin":"front","frame":3,"fps":30, …}]     (the strike → power one-shot)
```
Pixels (`montage-cyan-s41.png`): cyan is the S41 art — bell silhouette with the 45-px face, closing → closed → opening lids on the three blink shots, eyes open + mouth O on `power`, the contact shadow's top edge under the root, ember bands on the hem over open lava. `montage-board-s41-idle.png`: violet, pink and white beside it are the S38 sheets. Cell/rect arithmetic checks: cellPx 15.99 → k = 0.5816 → 60×56 → 34.9×32.6 (the recorded rects are 35.0–36.4 × 32.7–34.0 as the breath scale moves them).

`?cast=s41&variant=gloss`: `__castS41()` → `"variant":"gloss","ghosts":{"0":"cyan-gloss"}`; every `__s41Drawn(0)` reports `"figure":"cyan-gloss"`; same clips/cells/rects as the base run at the same clocks (e.g. blink u60: `move/front frame 9, blinkFrame 1` on both). 0 page errors, same single favicon 404.

---

## 4 · Axis D — performance

fps probe (240 frames of `update(16.7)` + full repaint, headed Chrome, `probe-fps-*.txt`):
```
s38  {"n":240,"avg":1.910,"p50":1.800,"p95":2.600,"max":15.6}
s41  {"n":240,"avg":1.925,"p50":1.900,"p95":2.500,"max":5.6}
```
No measurable per-frame cost from the s41 branch (+0.015 ms avg).

Static, per cyan draw (`drawGhostS41`, `:4487-4567`):
- No per-frame Image decode and no per-frame canvas: sheets are `Image` objects loaded once (`castset-s41.js:107`), ember copies are `Image`s via `litSprite`/`exportSprite` (S33's lesson honoured). `prefersReducedMotionXL()` is cached (`:4425-4433`).
- **Note 1 (low):** the base `?cast=s41` load fetches and lights EVERY figure in the manifest — `castset-s41.js:104` `each(man.figures, …)` — so the 14 `cyan-gloss` sheets + `cyan-gloss/eyes.json` are downloaded (request list above) and their 6 loop sheets go through `litSprite` (6 more lit canvases → 6 more Images in the cache) on a page that will never draw them; `figureFor` (`:156-160`) also requires the variant to be fully `figureReady` before it can resolve. The module header's "a gloss re-render … costs the base path nothing" is not true; today it is ~300 KB and 6 lit sprites, and it grows with every variant folder installed.
- **Note 2 (low):** per-frame allocations the S38 path does not make: `[gw.col, gw.row]` (`:4538`), the `[dx,dy,w,h]` return of `s41Blit` (`:1376`), and the QC record `s41Drawn[i] = {…, cell: rec.cell.slice(), root: rec.root.slice(), …}` (`:4563-4567`) — one object + three arrays per cyan frame, written for a measurement tool, read by nothing in the game. `createRadialGradient` per frame only while striking (`:4517`), as on S38 (`:4603`). `ctx.save/clip/restore` once per blink frame.

---

## 5 · Axis E — security / hygiene — PASS
- No `eval`, `new Function`, `innerHTML`, `document.write` in either file.
- URL inputs (`:1288-1292`): `cast` — exact `s41`, else the default; `layers` — exact `off`; `variant` — `[A-Za-z0-9_-]+`, then ONLY used as `fig + '-' + variant` looked up in the manifest table with fallback to the base figure (`castset-s41.js:156-160`), so no value can select a file or a path (`cyan-__proto__` etc. resolve to `undefined` → base).
- Script injection: `sc.src = S41_MODULE_SRC` (`:1338`), a constant `'js/castset-s41.js'`.
- Network: `fetch('assets/cast-s41/manifest.json')`, `fetch('assets/cast-s41/' + F.eyes)`, `Image.src = 'assets/cast-s41/' + s.file` — relative, under `assets/cast-s41/`, paths from the repo's own manifest; the live request list (32 URLs, §3) confirms nothing outside `js/castset-s41.js` and `assets/cast-s41/`.
- Dev exports (`__castSet`, `__castVariant`, `__layersOff`, `__s41ResetBeats`, `__castS41`, `__s41Drawn`) touch presentation vars only; no money field is referenced in the diff.
- Hygiene: one uncommitted file (`tools/s41/build-artifact-cyan-s42.py`); the favicon 404 is pre-existing.

---

## 6 · Ranked findings

| # | sev | axis | finding | evidence |
|---|---|---|---|---|
| 1 | **medium** | A2 | The `turn` clip is chosen from a paint-side memo (`s41TurnGhost`), so the drawn frame at clock T depends on paint history, not on T + walker state; a harness must call `__s41ResetBeats` or it reads `turn` forever (the maker's own 59/90). The walker's `g.pdir`/`g.prog` already carry the turn purely. | `js/xlplay.js:1308`, `:1424-1430`, `:4917`; live shot 2 `clip:"turn"`; README §3 |
| 2 | **medium** | A4 | "Per-sheet fps" is not implemented: `rec.fps/loop/seconds` are never read by the draw path. `power` (manifest loop @ 30 fps, 0.4 s) is played once over 500 ms (strike) / 1000 ms (spook); turn and blink match the sheet only because 3 cells @ 25 fps happens to equal the engine's 120 ms constants. | `js/castset-s41.js:103`; `js/xlplay.js:4507-4509`, `:4565` (only read of `rec.fps`); manifest `power … "loop": true, "fps": 30.0` |
| 3 | **medium** | A3 | The engine's own 0.9 Hz breath scale (`ALIVE_BREATH` 3 %) is multiplied into every s41 blit, in phase with the rig's keyed bob, ≈ +1.4 board px at the head on top of the sheet's own 5 px p-p (Tim's ruling: ±1.5 board px). R7's "keyed clip stands the shorthand down" is not applied to the breath on a set whose idle sheet is the breath. | `js/xlplay.js:4530-4537`; `idle-front.png` head-top rows `[4,2,2,1,2,2,4,5,6,6,6,5]`; `__breath().ghosts[0]=0.951` at 8000 ms on s41 |
| 4 | low | D | The base s41 load fetches + lights every manifest figure: 14 `cyan-gloss` sheets + eyes.json + 6 lit sprites on a page that never draws them; the header's "costs the base path nothing" is false and it scales with variants. | `js/castset-s41.js:104`, `:156-160`; request list §3 |
| 5 | low | D | Per-frame garbage on the s41 path: QC record + 3 arrays per cyan draw. Not measurable in the fps probe today. | `js/xlplay.js:1376`, `:4538`, `:4563-4567` |
| 6 | low | A4 | Odometer-driven move during the 28 cells/s sprint runs 14 cycles/s and strobes; the restart `g.step += 1` jumps the move phase by 8 of 16 frames (inherited, more visible at 2 tiles/cycle). | `js/xlplay.js:4503`, `:4110`, `:1572` |
| 7 | info | E | `tools/s41/build-artifact-cyan-s42.py` is modified and uncommitted (artifact page only). | `git status` |
| — | — | A6 | The blink pad (3 px, constant) covers cyan's bob; it is not a rule that survives a taller bob or a lean at eye height — re-check per figure. | `tools/s41/cast-s41-install.py:41`; `blink-sim-*.png` |

What is NOT a finding: s38 is byte-identical and every gate on it is green; no 404s, no page errors, no fetch outside `assets/cast-s41/`, no time source but `play.clockMs` (the turn memo excepted), shadow rule and ember pipe match S38, facing/skin/flip mapping and blink timing match the brief, and the manifest is a faithful copy of `sheets.json`.
