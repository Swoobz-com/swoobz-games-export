# VERIFY S42 · ROUND 2 — re-verification of the maker's fixes (HEAD `035f039a`)

Verifier: verotty role (VERIFY-LOOP: default FAIL, judge only, never edit the artifact). 2026-09-09, after round 1 (`VERDICT.md`, now committed).
Under verification: `035f039a` (engine fixes for round-1 findings A2/A3/A4/D/5/6) on top of `bdb42c37` (idle squash width-only), `9255be40` (installer fix), `415d0776` (inpaint v3). Diffed against `7b9b0059`. Maker's claims read from the commit message, `output/live-s41/README.md` §0 and `output/live-s41/beats-s42.json` — then refuted first with my own instruments.
Working tree at `035f039a`: `git status` clean for `js/`, `assets/`, `boardxl.html`, `tools/`. Money files: `git diff 7b9b0059..035f039a --stat -- js/xlround.js js/xlmath.js` printed nothing.

Files in this folder from this round: `r2-gate-*.txt` (all six gates, full output), `r2-probe-*.txt` (dump, load counts, shots, beats, turn-repeat, first-paint, fps), `px-verify2.bin/json`, `beats-verify.json`, `turn-repeat.json`, `desktop-*.png` (re-shot), and my own probes `_probe-verify.mjs` (extended), `_probe-beats-verify.mjs`, `_probe-turn-repeat.mjs`, `_probe-firstpaint.mjs`. The maker's `tools/s41/_probe-beats.mjs` was read but not used for any number below.

---

## 0 · Verdict per axis

| axis | verdict | one line |
|---|---|---|
| A · spec conformance | **PASS** | A2 turn is pure (memo + hook gone; fwd/bwd/fwd sweeps identical on whole-canvas hash; 5 states unchanged after 30 unrelated paints); A3 no engine deformation on any s41 blit (drawn rect == cell × k to 0.01 px on every shot; S38 breath untouched); A4 power loops at the sheet's 30 fps and wraps at 400 ms inside one 500 ms strike, turn window 0–119 ms, blink cells 0/1/2 at 40 ms — all from cells × fps, sampled every 10 ms; sprint cycle capped at 1.8 cycles/s off `tik.atMs`; `g.step += 1` jump documented in HANDOFF and README |
| B · regression (s38 default) | **PASS** | play 72/72 (697.0 s, EXIT 0) · player-art 13/13 · hit-visible 5/5 · blink 5/5 · breath 5/5 · ghost-trace 6/6 · `?cast=s38` dump md5 `3162599807729f39773c3412faac84f4` = `px-HEAD.bin`, 0 of 4,678,912 bytes differ |
| C · the s41 path | **PASS** | base page: 17 s41 requests = module + manifest + **15 under `cyan/` (14 sheets + eyes.json), 0 under `cyan-gloss/`**, `want 14 got 14`, `built {"cyan":true}`; gloss page: 15 under `cyan-gloss/`, 0 under `cyan/`, figure `cyan-gloss`; `__s41Drawn(1..3)` null on every shot; blink cells 0/1/2; no page errors, only the pre-existing favicon 404 |
| D · performance | **PASS** | hot path allocates nothing by default (scratch cell/rect, record only when armed, `ghostRectDrawn` copied in place); fps parity — s38 1.73 / 1.63 ms avg vs s41 1.71 / 1.74 ms over two runs each (the maker's "s41 cheaper" is not reproduced; there is no cost either) |
| E · security / hygiene | **PASS** | unchanged from round 1 plus one new dev URL flag `drawn=on` (exact match `\b`); `ensure(fig)` is bounded by `man.figures[fig]`; script src still a constant; all fetches under `assets/cast-s41/` |

**Overall: PASS.** All six round-1 findings are closed by the code and by my own measurements; the residuals in §6 are low/info and none reopens a finding.

---

## 1 · Axis A — static (`git diff 7b9b0059..035f039a -- swoobah-man/js/`: `castset-s41.js` +85/−…, `xlplay.js` +217/−…)

### A2 · turn is a pure function of the walker's state — PASS
- Gone: `grep -n "s41TurnGhost\|__s41ResetBeats\|S41_TURN_MS\|s41Turn(" js/xlplay.js js/castset-s41.js` → **empty**. No other paint-side memo replaced it: the module-level s41 state is `castSet`, `castVariant`, `layersOff`, `s41DrawnOn`, `S41_*` constants, `castS41Started`, `s41Drawn` (QC record, write-only), `s41CellScratch`, `s41RectScratch` (`xlplay.js:1279-1317`) — none is read to choose a clip or a cell.
- New: `s41TurnMs(i)` (`:1390-1394`) = `g.prog * s41MsPerCell(i)` when `g.pdir && g.dir`, else −1; `g.pdir` is written by `updateGhosts` at the junction (`:4159`, `:4166`) and `g.prog` is distance into the new square — the same inputs R4's `ghostTurnLean` reads and `_qa-ghost-trace` gates (6/6 this round). Window: `if (turnT >= C.clipMs(turnRec)) turnT = -1` (`:4546`) — the sheet's own length.
- **My proof (whole-canvas, not record-only)** — `_probe-beats-verify.mjs` / `_probe-turn-repeat.mjs`, server 5188, headed Chrome, rAF stubbed, ghost 0's walker state forced, clock pinned at 24000, FNV-1a hash of every pixel:
  - `turn-repeat`: after a warm-up, the 0…200 ms sweep (10 ms steps of walker travel) painted **forward, backward, forward**: `fwd1 vs bwd: identical (21/21 records + canvas)` · `fwd1 vs fwd2: identical` · `bwd vs fwd2: identical`; the prog = 0 state painted 5× in a row → **1 distinct hash** (`4b9da946 ×5`).
  - history independence, five states (turn 36 ms · idle · power · blink · move-while-chasing), paint A → 30 unrelated paints (other clocks, headings, pdirs, strikes, spooks, tiks) → paint B: **same on all five** (`98c27205`, `3815244`, `fb36d647`, `d28f9800`, `e330c236`).
  - with `pdir` null at the same clock the paint draws `move`, not `turn`.
- Caveat on my own first run (`beats-verify.json` `identicalRecordsAndCanvas: false`): only sweep indices 0 and 1 (ms 0, 10) differed, hash only, records identical; `_probe-firstpaint.mjs` shows a fresh page's first two paints hash `afb4bf84` and every later paint of the SAME state `53526542`, with `s41warm 6/6`, `s38ghostWarm 16`, art ready from paint #1. The flip sits ~0.5 s after `pinDrift(0)`+`startRound()` — `pinDrift` calls `sync()` which keeps the live tick/camera clock running under a live round (`boardxl.html:297`), and the maker's dump method sleeps 400 ms after `pinDrift(0)` for that reason; my first beats run did not. Page-level warm-up, outside the s41 branch; not a purity defect (§6 #5).

### A3 · no engine breath/squash/stretch/lean on any s41 blit — PASS
- `drawGhostS41` (`:4534-4653`) contains no `breathSine`, no `ctx.scale/rotate/translate` (grep inside the function: only comment lines and the shockwave ring's `g.squash` for its radius/alpha at `:4585-4586`, which is engine work on the board, not the sprite). `s41Blit` (`:1417-1436`) has only the flip mirror about the root's x.
- Runtime, every shot: drawn rect **== cell × k exactly** — e.g. `{"k":0.5987,"w":35.92,"h":33.53,"cellW_k":35.92,"cellH_k":33.53}`, `{"k":0.6966,"w":41.79,"h":39.01,"cellW_k":41.79,"cellH_k":39.01}` (`r2-probe-shots-s41.txt`, all 7 shots, both variants).
- S38 still breathes: `:4687` `var br = breathSine(ALIVE_BREATH_HZ, i * GHOST_BREATH_PHASE_RAD)` in the S38 body, `__breath` export at `:5049`, `_qa-breath-phase.mjs` 5/5 on s38, and `__breath().ghosts[0] = −0.588` at T0 while the s41 canvas hash is independent of it.
- Sheets: `assets/cast-s41/{cyan,cyan-gloss}/*.png` md5-identical to `output/spine-s41/cyan/sheets{,-gloss}/` (28/28); idle head-top rows on the installed `idle-front.png` now `[4,3,2,2,2,3,4,4,5,5,5,4]` = **3 board px p-p** (was 5), 0 rows below ground on idle/move.

### A4 · manifest pacing — PASS
- `castset-s41.js:222-267`: `clipMs(rec)` = `loop_seconds × 1000` else `frames / fps × 1000`; `cycleFrame`, `loopFrameAt(rec, tMs)`, `onceFrameAt(rec, tMs)`. `xlplay.js:4565-4584`: power → `loopFrameAt(rec, t − at)`; turn → `onceFrameAt(rec, turnT)`; blink → `onceFrameAt(brec, u)` with `closedMs = max(BLINK_CLOSED_MS, clipMs(brec))`.
- **Sampled every 10 ms myself** (`beats-verify.json`):
  - strike (`strikeAtMs = T0`, 0…500 ms): 50/50 samples `power`, cells `0,0,0,0,1,1,1,2,2,2,3,3,3,3,…,11,11,11,0,0,0,0,1,1,1,2,2,2` — 12 distinct, reaches 11, **1 wrap at dt 400**, `mismatchesVs30fps: []` against `floor(dt/400·12) mod 12`; the record says `fps 30 loop true clipMs 400`; at dt 500 the clip is `idle` (strike over).
  - spook (0…1000 ms): 100/100 `power`, 12 distinct, **2 wraps** (400, 800), 0 mismatches vs 30 fps.
  - turn window (walker travel 0…200 ms): `0:0 10:0 20:0 30:0 40:1 50:1 60:1 70:1 80:2 90:2 100:2 110:2 120:move …` — 3 cells × 40 ms = 25 fps, first non-turn at 120 ms = `clipMs` of the 3-cell/25-fps sheet.
  - blink (cyan period 3200 / offset 0, u 0…200): idle `0:0 … 30:0 40:1 … 70:1 80:2 … 110:2 120:-1 … 200:-1` and identically while walking (`move`) — both `true` against the 40-ms cell expectation.
- Sprint cap (round-1 low #6): chaser with the odometer FROZEN (`prog 0.3, step 7`, odometer cell would be 10) and the clock advancing 0…600 ms: cells `0,0,0,0,1,1,1,2,2,2,2,3,…,15,15,15,0,0,0,0,1` = **floor(dt·1.8·16/1000) mod 16 on every sample** — 1.8 cycles/s off `tik.atMs`, pure in the clock; ordinary walk still odometer-driven (`prog 0 → 0`, `prog 0.5 → 4`, `prog 0.5 at +5 s → 4`).
- `g.step += 1` restart jump (round-1 low #6b): documented, not hidden — `HANDOFF.md:213` "Residual (documented, not fixed)…" and `output/live-s41/README.md` §0 "Not fixed, documented instead" + §9.

### D static — PASS
- Loader builds only the resolved figures: `load({figures: s41BaseFigures(), variant: castVariant})` (`xlplay.js:1339-1343`) → `ensure(figureFor(base, variant))` (`castset-s41.js:88-91`); `figureFor` answers from `man.figures` (`:175-179`); `ensure` is idempotent per figure (`built[fig]`).
- Hot path: `s41Cell(gw)` and `s41RectScratch` reused (`:1316-1317`, `:1434-1435`, `:4649-4652`); `drawLavaBounce` gets `rec.cell` (read-only); `ghostRectDrawn[i]` copied in place (`:4633-4637`); the QC record only when `s41DrawnOn` (`:4646`), armed by `__s41Drawn(i)` or `?drawn=on` (`:1289`, `:1298`, declared above the parser).

### E — PASS (unchanged + `drawn=on` exact match; `__castVariant(v)` → `ensure` bounded by the manifest; no eval/innerHTML; request list confirms only `js/castset-s41.js` and `assets/cast-s41/…`).

---

## 2 · Axis B — regression on the DEFAULT path (s38), all re-run on `035f039a`

Hygiene: `netstat` showed nothing on 5188 and no node process pointing at swoobah-man before I started; my server (`node serve.mjs 5188`, PID 13664) was killed at the end; port free; 0 stray Chrome.

- `node _qa-xl-play.mjs` (detached runner, one headless Chrome, foreground-polled every 30 s; ceiling reason as in round 1 — this run took 697.0 s):
```
  PASS  1018 CONTROL "tintfake" — the fake Buster is drawn one green unit off the real one   RED as required · 1 assertions failed (13k) · every one it was aimed at (13k) went red
  72 of 72 assertions ran
  72 passed · 0 failed · 697.0s
EXIT=0
```
- `node _qa-player-art.mjs` → `VERDICT  13 of 13 passed · GREEN`
- `node _qa-hit-visible.mjs` → `VERDICT  5 of 5 passed · GREEN`
- `node _qa-blink.mjs` → `5 ok · 0 failed`
- `node _qa-breath-phase.mjs` → `5 ok · 0 failed`
- `node _qa-ghost-trace.mjs` → `6/6  GREEN`
- byte-identity (`_probe-verify.mjs dump s38 verify2`, the maker's dump method verbatim):
```
__castS41() {"set":"s38",…,"on":false,…,"built":null,"progress":null}
window.SwoobahCastS41 present: undefined
per-figure requests: cyan/ = 0 · cyan-gloss/ = 0 · module = 0        requests total 305 · s41-related 0
canvas 1568x746 idle-stable=true
3162599807729f39773c3412faac84f4 *output/live-s41/px-HEAD.bin
3162599807729f39773c3412faac84f4 *output/verify-s42/px-verify2.bin
differing bytes: 0 of 4678912
```

---

## 3 · Axis C — the s41 path (`r2-probe-load-*.txt`, `r2-probe-shots-*.txt`, `desktop-*.png`)

`?cast=s41` (no variant):
```
__castS41() {"set":"s41","variant":null,"on":true,"ghosts":{"0":"cyan"},"ready":true,"drawnArmed":false,"built":{"cyan":true},
             "progress":{"manifest":"ok","want":14,"got":14,"failed":0,"ready":true,"figures":["cyan","cyan-gloss"]}}
per-figure requests: cyan/ = 15 · cyan-gloss/ = 0 · manifest = 5 (s38 page: 4) · module = 1     requests total 325 · s41-related 17
```
`?cast=s41&variant=gloss`: `"ghosts":{"0":"cyan-gloss"}`, `"built":{"cyan-gloss":true}`, `want 14 got 14`, `cyan/ = 0 · cyan-gloss/ = 15`.
Shots (`&drawn=on`), the paint's own record for index 0 / 1..3:
```
1-idle    8000  {"figure":"cyan","clip":"move","skin":"front","frame":5,"fps":20,"loop":true,"clipMs":800,"turnMs":-1,…}  null null null
3-blink  16020  {… "clip":"move","frame":7, "blink":true,"blinkFrame":0 …}   16060 → blinkFrame 1   16100 → blinkFrame 2
4-chase  16875  {… "clip":"move","skin":"side","frame":4 …}
4b       17871  {… "clip":"power","skin":"front","frame":9,"fps":30,"loop":true,"clipMs":400,"turnMs":31.9 …}   (strike outranks a turn in progress — the S40 table's precedence)
```
Gloss shots: `"figure":"cyan-gloss"` on every record, same clips/skins at the same clocks. 0 page errors on every run; the only 4xx is `favicon.ico` (identical on s38 and in the play gate's 9f).

---

## 4 · Axis D — fps (`_probe-verify.mjs fps`, 240 frames of `update(16.7)` + full repaint, headed Chrome, two runs each, interleaved)
```
s38  avg 1.733 p50 1.80 p95 2.30 max 2.8      s38 (2nd)  avg 1.627 p50 1.60 p95 2.40 max 3.0
s41  avg 1.707 p50 1.70 p95 2.30 max 2.9      s41 (2nd)  avg 1.742 p50 1.70 p95 2.30 max 3.0
```
Parity within run-to-run noise (±0.1 ms). The maker's "s41 1.56 vs s38 1.88" is a single-run ordering effect, not a property; the claim that matters — no per-frame cost from the branch — holds.

---

## 5 · What was refuted-first and survived
- "turn is pure" — attacked with whole-canvas hashing, reversed order, 30-paint histories, 5× repeats: survived (after the page-warm-up caveat was traced to `pinDrift`/`sync`, outside s41).
- "power loops at 30 fps and wraps inside one strike" — attacked with 10-ms sampling on strike AND spook: survived, 0 mismatches.
- "base page loads only the selected variant" — attacked by counting per-figure requests on three page loads: 15/0 (base), 0/15 (gloss), 0/0 (s38).
- "no engine deformation" — attacked by comparing every drawn rect to cell × k: equal to 0.01 px on all 14 shots.
- "s38 untouched" — six gates + a byte dump: unchanged to the byte.

---

## 6 · Ranked residual list (none reopens a finding)

| # | sev | residual | evidence |
|---|---|---|---|
| 1 | low | The sprint cap switches the move phase from the odometer to `tik.atMs` and back: at chase start the cell jumps from the odometer's (10 in my probe) to 0, and at chase end back — a one-frame pop at each boundary, ~0.2 s apart. Pure, but not mentioned in the maker's note ("the feet slide"). | `xlplay.js:4571-4575`; `beats-verify.json` `sprintCheck.odometerFrame 10` vs cells starting at 0 |
| 2 | low | `g.step += 1` on a travel-free restart jumps the move phase 8 of 16 cells — documented residual, unchanged (shared `updateGhosts`). | `HANDOFF.md:213`; README §0/§9 |
| 3 | info | `s41BlinkMs` closes for `max(BLINK_CLOSED_MS, clipMs(brec))`: a future blink sheet longer than 120 ms would make the s41 lid disagree with `__blink()`/`ghostBlinkClosed` (which the blink gate reads). Identical today (both 120). | `xlplay.js:1404-1410`, `:4622` |
| 4 | info | `figureReady` needs `rec.img` only; the ember copy (`rec.warm`) lands later through `litSprite`, so cyan's first frames after load draw without the lava bounce — parity with S38 (`__warmReady` is separate there). Both were 6/6 and 16 by my first paint, so it is a sub-second window. | `castset-s41.js:150-158`; `r2-probe-firstpaint.txt` |
| 5 | info | Page warm-up: a fresh page's first ~0.5 s of paints after `pinDrift(0)`+`startRound()` differ from later paints of the same state (camera/drift clock still settling via `sync()`); the maker's dump sleeps 400 ms for this, any new pixel-comparing harness must too. Not s41. | `boardxl.html:297`; `r2-probe-firstpaint.txt` (`afb4bf84` → `53526542` between 341 and 686 ms) |
| 6 | info | Runtime `__castVariant('gloss')` loads gloss on demand; until its 14 sheets + 6 ember copies are in, `s41Ready('cyan-gloss')` is false and cyan shows the **S38** sprite (not the loaded base cyan) for the load window — the S32 rule as designed, but worth knowing for A/B toggles in a live page. | `xlplay.js:4976-4984`; `castset-s41.js:150-158` |
| 7 | info | fps: parity, not the claimed advantage (see §4). | `r2-probe-fps-*.txt` |

What is NOT a residual any more: the paint-side turn memo, the unread `rec.fps/loop`, the stacked engine breath, the 28-sheet base load, the per-frame QC allocations, the sprint strobe, the `s41DrawnOn` hoisting bug (declared at `:1289` above the parser; `drawnArmed:true` reported on `?drawn=on`).
