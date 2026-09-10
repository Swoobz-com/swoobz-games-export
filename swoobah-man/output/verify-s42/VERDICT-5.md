# VERIFY S42 · ROUND 5 — the S44 "smoothness round": bake `2d9dd554` + engine `2d2eb42f` (HEAD)

Verifier: verotty role (VERIFY-LOOP: default FAIL, judge only, never edit the artifact). 2026-09-10.
Under verification: the rig bake (30 fps / 2×, curves, move_in/move_out, violet +12 L*, contrast rule) and the engine (base-size display cache, manifest fps honoured, walker stamps, rim under the flip, installer schema, LB4 restatement, old-vs-new evidence). Read first: HANDOFF 🟪 SESSION 44 (Tim's rulings), 🟪 SESSION 43 CLOSE, VERDICT-2..4, both commit messages, README-CAST-CONFIG, cast-config.json, cyan/violet README + `_gates.json` + `_contrast.json`, live-s41 README, the maker's `_probe-s44.mjs` / `_probe-rim-flip.mjs` / `_probe-disp-diag.mjs` (read, not used for any number below).
Tree at HEAD `2d2eb42f`: `js/`, `assets/`, `tools/`, `_qa-*.mjs`, `boardxl.html` clean (`git status --short` → 0 lines); only tracked gate-output PNG/JSON under `output/` are modified by the gate runs. Money: `git diff 5531b868..HEAD --stat -- swoobah-man/js/xlround.js swoobah-man/js/xlmath.js swoobah-man/boardxl.html` printed nothing. `assets/cast-s41/{cyan,violet}/*.png` md5 == `output/spine-s41/<fig>/sheets/*.png` 40/40.
Dev-server hygiene: `netstat` showed nothing on 5188 and no node process pointing at swoobah-man (the running node PIDs are spine-mcp servers and a site-watch, none this game); my `node serve.mjs 5188 --host 127.0.0.1` was PID 35252, killed by PID at the end (command line checked), port free, 0 stray Chrome/node of mine.

Own instruments this round (all under `output/verify-s42/`): `_axisA_verify.py` (the bake, on the shipped sheets + the 8× frames after PROVING they BOX-downsample to the shipped cells byte-for-byte), `_probe-s44-verify.mjs` (modes `cache · beats · rim · tik · fps · alloc · allocprof · stone`), `_qa-ghost-trace-verify.mjs` (the committed gate with one line made comment-blind, see C), plus the predecessor's `_probe-verify.mjs dump`. Outputs `r5-*.txt`, `r5-axisA-*.json`, `r5/probe-*.json`, `px-verify5{a,b,c}.bin`.

---

## 0 · Verdict per axis

| axis | verdict | one line |
|---|---|---|
| A · the bake | **PASS** (own instrument, 13/13 both figures) | schema 2× exact; idle 30 @ 30 = 1.000 s; 0 px below or on the ground row on 20 + 3 sheets × 2 figures at 2× and 1×; 8× frames == shipped cells (maxdiff 0/255 on all 30); crown amp 3.023 / 4.028 (bob 3 / 4), tau 0.0 / 0.2 ms, cell 0 = mean (0.000 / −0.007); squash dips 3.62–3.64 / 3.55–3.64 on exactly 2 cells per reversal; wave lag **101.7 / 80.3 ms** (config 100 / 80); eye drag **59.3 / 40.1 ms** (config 60 / 40) with the face amplitude = the bob (3.004 / 3.987); violet jerk 0 / 2.77 / 2.95 / 0.73 / 0.10 (ease-out settle); darts eased (see A9); move_in lean-back +2.3° → −4.4°, move_out overshoot −6.7° → −0.2°, front/back squash ×1.03–1.04 / ×0.97–0.98, handoff seams 0 px; silhouettes 30/30 × 3 × 2; IoU 0.9977 / 0.9977; blink 3 distinct; contrast 2.279 / **2.0425**; violet +12 L*: alpha byte-identical, ΔL* +11.93 / +11.68, a*/b* held to 0.005 mean on the unpulled 78 % / 95 %, hue p99 0.97° |
| B · the engine | **PASS with 2 findings for Tim** | cache: 640 records = 70.77 MB decoded (cyan 33.65 + violet 37.12) built ONCE (200 paints → built unchanged; resize → +320 records, 24 keys = the LRU cap exactly, then 100 paints → unchanged); every copy and rim an HTMLImageElement (640 + 192); integer landing flipped and unflipped; scale-1 → direct path (proved in-page); `?disp=off` → off, 0 built, direct rect 34.941 = 60 × 0.58236; idle 30 in +1 order, move 24 by odometer clock-independent, power 12 @ 30 wraps 2×/s, blink 0/1/2 @ 40 ms (periods 3200 / 4000); move_in on the first pick after ghostsInit (stamp == that update's clock) cells 0/1/2 then move; rim under the flip: warm third = magma side in down / right / **left (flipped)** / up on both squares, both figures (near +5.1…6.0 L*, far 0.00–0.19); purity 12/12 × 2; LB 5/5 + three controls each exactly their line; s38 plain the standing 2-red with the thief row byte-identical; old-vs-new halves proven distinct (0/90 identical, traces md5-identical), smoother by **55 → 85 / 59 → 84 distinct consecutive frames of 89** (posed), violet body **42.9 → 52.8 L*** on the crops. FINDINGS: **move_out is never drawn in play and move_in only at a round's first step** (both stamps fire around a tik and both sit under 1.5 s of `power`) — Tim's ruling says the engine plays them at departure and arrival; the "Tim's call" is not in his verbatim rulings. **LB4's restatement removes the last counted warmth assertion** on the s41 rim (honest about a 21°-capped rim on cyan, but "lava bounce" now asserts lightness only) |
| C · regression on s38 | **FAIL on one item** — otherwise PASS | byte-identity 3/3 md5 `3162599807729f39773c3412faac84f4`; play **72/72** (663.0 s, EXIT 0); player-art 13/13; blink 5/5; breath 5/5; hit-visible 5/5; money untouched. **`node _qa-ghost-trace.mjs` → EXIT 1 at HEAD: `Error: _qa-ghost-trace: a pdir write survived the BEFORE strip`** — the S44 comment inside `updateGhosts` contains the word `pdir`; the gate's survival test does not strip comments. The walker is unchanged (comment-blind copy 6/6 GREEN at HEAD; the original gate 6/6 GREEN on the pre-S44 engine). A committed gate that cannot run is not passed |
| D · performance | **PASS** (parity within noise) | 4 interleaved pairs, 240 frames each: s38 avg 3.47 / 3.68 / 3.69 / 3.72 ms, p50 1.7 / 1.9 / 1.9 / 1.9; s41 avg 3.65 / 4.53 / 4.17 / 3.46, p50 1.8 / 2.1 / 2.1 / 1.8 — +0.1 ms at p50 against an s38 run-to-run spread of 0.2 ms; no per-frame JS allocation by the cache code (sampling heap profiler: s41 98 B/frame total vs 68 with `?disp=off`, no S44 function present); a +7 KB/frame `Runtime.getHeapUsage` delta with the cache on is Blink-side, not JS (info #7) |

**Overall: REVISE (one line).** The bake and the engine mechanics are verified by my own instruments on every number the maker claimed; the two Axis-B findings are decisions for Tim, not engine bugs. What blocks a clean PASS is a committed regression gate that the S44 engine commit made unrunnable and did not report — a one-word fix (move `pdir` out of the comment, or make the gate strip comments), then re-run `_qa-ghost-trace.mjs` and this verdict's C axis is PASS.

---

## 1 · Axis A — THE BAKE, measured on the shipped sheets (`r5-axisA.txt`, `r5-axisA-{cyan,violet}.json`, `r5-axisA-extra.txt`, `r5-axisA-lean-fit.txt`, `r5-violet-levels.txt`)

### A1 · schema and the installer — PASS
`sheets.json` (both): top `scale 2`, `cell_px` = 2 × `cell` (cyan 120×112 / 60×56, violet 120×124 / 60×62), `root_in_cell_px` = 2 × `root_in_cell` ((60,104) / (60,116)), `ground_row_px` == root y, PNG size == cells × cell_px on all 20 sheets, `cells / sheet_fps == loop_seconds` on all 20; board cell/root == cast-config (`defaults.sheet` / `figures.violet.sheet`). `per_sheet_bad = []` × 2. `sheets-move50/`: 3 sheets × 40 cells @ 50 fps = 0.8 s, PNG 4800 × 112 / 124.
Installed manifest (`r5-manifest-check.txt`): `cell` = px [120,112]/[120,124], `cell_board` = [60,56]/[60,62], `root` [60,104]/[60,116], `root_board` [30,52]/[30,58], `scale 2.0`, per clip `frames/fps/loop/secs` = the rig's (idle 30@30 loop 1.0 · move 24@30 loop 0.8 · power 12@30 loop 0.4 · turn/blink 3@25 once 0.12 · move_in/move_out 3@30 once 0.1); `blink_clip` positive boxes inside the board cell (front [14.696, 9.272, 30.087, 13.543] / [16.082, 11.941, 26.933, 16.732]).
Timing: idle **30 cells @ 30 fps = 1.000 s** both.

### A2 · nothing below the ground line — PASS
Own count, alpha ≥ 1, on every 2× sheet (all cells) and on every cell BOX-downsampled to 1×: **0 px below the ground row and 0 px on it, 20/20 sheets × 2 figures, and 3/3 move50 sheets × 2**. Smallest clearance at 2×: cyan 2 rows (idle-*, move-front/back: lowest ink row 102 vs ground 104), violet **1 row** (idle-*, move-front/back: 115 vs 116). At 8× (rig sub-pixel, own root derivation): cyan hem alpha ≥ 1 minimum **+1.125 rig** (idle-front cell 24), violet **+0.125 rig** (cell 26) = one device pixel at 8× = 0.06 board px. Inside the rule; thin by the arithmetic of hover 6 / bob 4 / wave 2, as the maker states (config `_wave_amp_note`).

### A3 · the 8× frames are the shipped pixels — PROVEN
Origin search (own): cyan crop origin (0, 55) → root device (480, 887); violet (0, −9) → (480, 919). BOX-downsampled 8× frames reproduce **every one of the 30 idle-front cells with max |Δ| = 0** on RGBA (both figures). Every sub-pixel number below is therefore a number about the shipped sheets.

### A4 · t = 0 mean pose, hover, head-top travel, squash — PASS
- crown fit (kept cells, sinusoid at the bob frequency): cyan **amp 3.023** (bob 3.0) tau 0.0 ms, mean 96.000, rms 0.014, **crown(cell 0) − mean = 0.000**; violet **amp 4.028** (bob 4.0) tau 0.2 ms, mean 96.007, **cell 0 − mean = −0.007**. Max |residual| on kept cells 0.027 / 0.014 rig. Kept-cell p-p 5.75 / 6.50; all cells incl. squash 9.50 / 11.25. JSON: `hover` bone y 6.0 both; idle `hover.translatey` 61 keys, first and last 0.0, range ±3.0 / ±3.978.
- hover as ink: hem lowest (alpha ≥ 32) at cell 0 4.75 / 5.00 rig, loop mean 5.68 / 6.11 (the hem sits under the 6.0 bone by the wave trough, as the maker says).
- squash: cyan cells {7, 8, 22, 23} dips **3.632 / 3.632 / 3.618 / 3.618** rig; violet {3, 4, 11, 12, 18, 19, 26, 27} **3.585 / 3.639 / 3.627 / 3.549 …** (law 3.6; = 2 cells per reversal, the neighbours on the curve within 0.03).
- violet jerk (cells 6–10, 21–25): hop **−0.006 / 2.772 / 2.947 / 0.728 / 0.102** rig — a 1-cell rise, 1-cell hold, 2-cell settle whose deltas (−2.22, −0.63) decelerate = ease-out. The rig JSON's `lean.translatey` and `brow-L.translatey` keys carry `curve` control points on the rise and settle keys.

### A5 · wave lag — PASS
(hem-centre − crown) fitted at the wave frequency on kept cells: cyan **tau 101.7 ms rel. crown (config 100)**, amp 1.838, rms 0.045; violet **80.3 ms (config 80)**, amp 1.834, rms 0.040. Cross-check on the left/right hem controls (phase ±120° removed): cyan 115.9 / 86.3, violet 90.0 / 72.6 — symmetric about the centre value (the ±2 % breath moves the side controls under a fixed sampling column; their mean 101 / 81 agrees with the centre).

### A6 · eye drag — PASS (own tracker: the eye's lowest dark-ink row, a face-bone edge the lids never cover)
Absolute eye y fitted at the bob frequency: cyan **tau 59.3 ms rel. crown (config 60)**, amp **3.004** (= the bob), rms 0.030; violet **40.1 ms (config 40)**, amp **3.987**, rms 0.044. The maker's isolation-render numbers (60.1 / 39.9) are reproduced without the isolation render. Mean face lift vs cell 0: +0.77 / +1.65 rig (the maker: 0.74 / 1.61).

### A7 · move_in / move_out — PASS (with the deviations the maker flagged)
Lean by rotation registration of the idle pose about the lean pivot (root + 45 rig), head rows only, both figures identical to 0.1°:
```
side   idle c0 0.0 | move c0 -4.9/-5.0 | move_in c0 0.0  c1 +2.3/+2.2 (config +3 back)  c2 -4.4/-4.3 (eased toward -6)
       move_out c0 -4.9/-5.0  c1 -6.7 (overshoot beyond the move lean, config -8)  c2 -0.2/-0.3 (settled to idle)
front  theta 0.0 on every cell; c1 dy +2 (the crown drops 2 rig) · alpha bbox c1 93-94 x 89-90 vs c0 90 x 92 = x1.033-1.044 / x0.967-0.978 (config 1.03 / 0.97; 1-px granularity)
```
Handoff seams (px differing > 8 RGB): move_in c0 vs idle c0 **0**, move_out c0 vs move c0 **0**; the exits (move_in c2 → move c0 624–1394 px, move_out c2 → idle c0 632–1461 px) are smaller than an ordinary consecutive-cell step inside the clip (2400–5500 px) — no pop at either seam. The maker's flagged deviation (front/back move_out = the anticipation squash reused as a settle) is what the sheets show.

### A8 · silhouette, IoU, blink — PASS
32-px silhouettes (1× BOX → alpha ≥ 32 → 32×32): **30/30 front, side, back, both figures**; one component, no holes; min bbox-aligned IoU vs cell 0 0.879 (cyan) / 0.854 (violet, the squash cells). Setup vs tile (own: 8× setup render scaled by 1/(S·8) against `output/cast-s40r/final/<fig>.png`, bbox-aligned, alpha ≥ 32): **0.99773 / 0.99767** (maker 0.99840 / 0.99668; both ≥ 0.98). Blink cells differ by 511 / 478 / 415 px (cyan) and 564 / 559 / 459 (violet).

### A9 · the darts (violet) — eased, not stepped; near-step at 30 fps (info)
Rig JSON `eye-R.translatex`: 10 keys, the beat keys at 0.15 / 0.40 / 0.65 / 0.90 carry `curve` control points, the arrivals 67 ms later hold flat (`stepped: false`). Own eye-x series (dark ink inside the eye box, 8× frames): beats land at cells 12→13 (−2.84 then −0.10), 19→20→21 (+2.94 then +0.69), 27→28 (−3.43 then −0.08) — i.e. **81–97 % of the travel in the first cell, the rest in the second**. That is exactly the ease-out Bezier `[0, 0.7, 0.3, 1]` sampled at 30 fps over a 67 ms ramp: y(0.25) = 0.775, y(0.5) = 0.926, y(0.75) = 0.985 (a linear ramp would read 0.25 / 0.5 / 0.75, a step 1 / 1 / 1). Not linear, not stepped; but at this frame rate the eased dart reads as a snap plus a one-frame settle. For Tim to look at, not a defect against the ruling ("no linear steps").

### A10 · contrast ≥ 2.0 — PASS on the reference stone; the margin is 0.04 and the reference is not the board's lightest lane (finding #4)
Own WCAG (mean ink of the alpha-255 px of idle-front cell 0 at 2×): cyan ink rgb(69.95, 142.45, 151.0) L* 55.08 → **2.2787** vs the lighter posed plate rgb(107.3, 63.2, 79.5), 2.9644 vs the darker; violet rgb(134.83, 111.53, 184.64) L* 51.96 → **2.0425** / 2.6570. The number moves with the mask convention: alpha-weighted over every alpha > 0 px (the anti-aliased dark outline in) **1.984**; the 1× BOX cell 2.117. The plate luminance that puts violet's ink exactly at 2.0 is Y 0.0755 against the reference's 0.0729.
Is the reference honest? The maker's reasoning is right for the two plates it had (every ghost is lighter than both stones, so the LIGHTER stone is the stricter reference). But "a floor that must hold on ANY lane stone" is not what the board says (`r5-probe-stone.txt`, ghost layer hidden, the 60×56-board-px footprint on all 476 walkable squares): plate L* under the footprint min 21.5, p50 29.1, **p95 36.5, max 46.2** — the reference (L* 32.5) is about the board's 80th percentile. Violet reads < 2.0 on 90/476 squares, **29/476 (6.1 %) after the 6a magma cut**; cyan 29 / **7 (1.5 %)**. The lightest magma-free squares (col 49–50, row 11: L* 41.1 / 37.4) read violet 1.49 / 1.70 and **cyan 1.66 / 1.90** — the approved figure fails them too. So the rule as gated means "≥ 2.0 against the reference stone", and it holds by 0.04. Tim should carry that number, not "clears the floor".

### A11 · violet +12 L* — PASS
Body and hem layers vs `git show 6270a243:…/violet/images/{body,bottom-wave}.png` (== `*-preS44.png`, md5 identical): **alpha byte-identical** on both, RGB untouched where alpha = 0. ΔL* mean **+11.934** (body, a255 px; p1 +10.14, p99 +12.16) / **+11.68** (hem). On the pixels whose chroma was NOT pulled (77.8 % of the body's a255 px, 94.5 % of the hem's): Δa* mean −0.004 (max |.| 0.64), Δb* −0.005 (max 0.56), Δhue mean −0.017° p99 0.97° max 5.9°. On the gamut-pulled 22.2 % (rim-light at L* 66 → 78): chroma 50 → 39 with hue held (p99 1.9°); 7133 body px go below C* 5 (whitened). Mean body chroma 53.4 → 51.0 (maker 53.46 → 51.03). Shipped-sheet ink L* **42.33 → 51.96**. On the posed crops, sprite-alpha mask eroded 1 px: **42.9 → 52.8** (maker 41.1 → 51.9).

---

## 2 · Axis B — THE ENGINE (`r5-probe-cache.txt`, `-beats`, `-rim`, `-tik`, `-stone`, `r5-gate-lavabounce-*`, `r5-oldnew-*`)

### B1 · the display cache — PASS
- Census after warm at 1600×900: **cyan 20 sheets × 16 sizes = 320 records, 33.65 MB; violet 320 records, 37.12 MB; total 640 = 70.77 MB decoded RGBA** (sources 20.15 + 22.31 MB). Sizes 31…46 px wide (the plate's perspective), one key per integer width, height from the cell aspect.
- Built once: after warm `built 640`; **200 paints** at a fixed size across idle / move / power → `built 640, building 0, queued 0`; the paint's own record says `disp {key 35x33, rim true}` on every one. A **resize 1600×900 → 1280×720**: built 640 → 654 on the first paint (12 in flight, 294 queued = the board scan) → 960 after warm: **+320 = 8 new widths (23…30) per sheet, every old record kept, 24 keys = `S41_DISP_KEYS` exactly** (a third layout starts evicting); 87.43 MB; **100 paints after → built 960**, unchanged.
- Types: every cached copy is `[object HTMLImageElement]` (640/640), every display rim too (192), the loader's sources and rims too (40 + 12).
- Integer landing: unflipped rect `[685, 221, 35, 33]`, flipped (left-facing side skin) `[678, 221, 35, 33]` — whole pixels, w × h = the display cell.
- Direct path on scale 1: forced `rec.scale = 1` on one sheet in-page → the paint's record `disp null`, rect `[684.619, 221.626, 34.941, 32.612]` = HEAD's blit shape; restored → cached again. `?disp=off`: census `off true, built 0`, both idle and move records `disp null`, rect w 34.941 = 60 × (16.0148/27.5) = 34.9413 (my probe's own 1e-6 compare failed on its 3-decimal rounding; the arithmetic is exact).
- Smoothing: `s41Resample` sets `imageSmoothingEnabled = true, quality 'high'` on the resample context (code, `xlplay.js:1731-1732`); the screen context reads `{enabled: true, quality: "low"}` — that is the direct path's (HEAD's) downscale. The cached path blits 1:1, so the screen quality no longer matters for the sprite.
- Cache-vs-direct on the same trace (`r5-disp-vs-dispoff.txt`): 90/90 frames the same clip/skin/cell; rects `[656,221,35,33]` vs `[656.323,221.201,34.986,32.654]`; mean |Δ| 4.8 per canvas px on the crop. A static high-frequency measure cannot judge shimmer; the temporal evidence is B6.

### B2 · frame pick — PASS (both figures)
- idle: 30 cells @ 30 fps, sampled every 10 ms over 1200 ms: all 30 visited, strictly +1 with one wrap (cyan `18…29,0…20`, violet `26…29,0…28`) — one engine period is 1112 ms (the 0.9 Hz pacing, VERDICT-4 #4).
- move: `floor((step+prog)/2·24) mod 24` on an 80-step prog sweep, 0 mismatches, 24 distinct; the same walker state at two clocks 777 ms apart → the same cell 18 (odometer, not clock).
- power: 12 @ 30 fps, `clipMs 400`, 100 samples over 1 s → 0 mismatches vs `floor(dt/400·12) mod 12`, **2 wraps**, phase from `spookAtMs`.
- blink: cells `0,0,0,1,1,1,2,2,2,-1` at +0/20/39/40/60/79/80/100/119/120 ms; period ~3200 (cyan) / ~4000 (violet) at 20 ms sampling.

### B3 · move_in / move_out and the walker stamps — mechanics PASS; visibility in play is a FINDING (#2)
- move_in: `play.ghosts = null` → one `update(33.3)` → `ghostsInit` + the first pick; **`moveInAtMs == that update's clock (30033.33)`**, `pdir null`, dir set; the paint at +0/33/34/66/67/99/100 ms → `move_in#0 #0 #1 #1 #2 #2` then `move#…` — 3 cells over 100 ms from the sheet's own fps.
- move_out from the record (dir null + stamp): `move_out#0 #0 #1 #1 #2 #2` then `idle`.
- strike arrival: the ghost placed beside the thief, `tik` set, one update → `onThief true, dir null, moveOutAtMs == strikeAtMs == clock`; the paint shows **`power`** through the strike with `moveOutMs 17 / 67` in the record — the maker's "hidden under power" is what happens.
- **Stepping the game through a tik** (`r5-probe-tik.txt`, 40 × 33 ms updates, both figures identical): `33:power#0 [out 0] 67:power#1 [out 33] 100:power#2 [out 67] … 233:power#6 [in 0] 267:power#7 [in 33] 300:power#8 [in 67] … 433:power#0 … 533:power#1 … 1333:power#1`. Both transition stamps fire (arrival at the strike, departure 200 ms later when the tik ends), **neither is ever drawn**: the 500 ms strike clip outranks them and the R7 spook (1000 ms of `power`, fired as the ghost walks off the thief's square) follows it. In play a standstill only happens at `ghostsInit` and at a strike, so **move_out is never visible and move_in plays once per round**.
- Purity: 12 states (idle ×3, move ×3, power ×2, move_in ×2, move_out ×2) painted forward / reversed / forward after a warm-up: identical whole-canvas hashes 12/12, both figures.

### B4 · the rim under the flip — PASS (own thirds measure, `r5-probe-rim.txt`)
Two squares beside magma (bounce s = 1.0, horizontal): (4,24) magma on the ghost's screen right, (6,23) magma on its left; four facings each (down = front, right = side, **left = side FLIPPED**, up = back); Δ(on − off) in Lab per screen third of the body's own pixels, flicker off:
```
cyan   (4,24)  down R: dL +5.51  right R: +6.03  LEFT(flip) R: +5.69  up R: +5.41   · far (L) 0.16-0.19 · middle 0.88-0.96
cyan   (6,23)  down L: dL +5.36  right L: +5.50  LEFT(flip) L: +5.66  up L: +5.35   · far (R) 0.00
violet (4,24)  down R: +5.60     right R: +5.29  LEFT(flip) R: +5.76  up R: +5.59   · far 0.14-0.18
violet (6,23)  down L: +5.50     right L: +5.62  LEFT(flip) L: +5.13  up L: +5.51   · far 0.00
```
The warm third is the magma side in every facing including the mirrored one; the far third moves ≤ 0.19 L*; the two squares warm opposite sides. The pre-existing bug the maker fixed (a left-facing ghost lit on the wrong side) is gone. Note what the "warmth" is on this bake: near-third **Δb* −1.22 … +0.54 (cyan), −0.87 … −0.03 (violet)**; Δa* −2.0 … −3.3 on cyan (greener), +4.7 … +7.3 on violet (redder). The rim is a lightness rim; b* does not carry it (see B5).

### B5 · the lava-bounce gate and the LB4 restatement (`r5-gate-lavabounce-*.txt`, server 5188 via `CAM_PORT`)
```
--cast=s41          5 assertions · 0 failed · GREEN   LB4: dL* +2.8 (floor +1.9) · db* 0.247 (guard >= 0.0) · hue turned -0.1 deg (guard >= -0.5) · da* -0.9
                                                        LB5: swing 0.52 (floor 0.35) · far 0.08 (ceiling 0.10) · LB6: centre dL* +0.1 · hue drift +0.1 deg
--control           2 failed · CORRECT · ["LB4","LB5"]   (dL* +0.0, db* 0.000, swing 0.00)
--control=flat      1 failed · CORRECT · ["LB5"]
--control=fill      1 failed · CORRECT · ["LB6"]         (centre rgb(89,142,139) -> rgb(152,125,98), da* +24.5 db* +22.6, hue drift -104.8 deg)
(plain, s38)        5 assertions · 2 failed · RED — LB3 (da* +5.7 / db* +6.9 vs +16 / +26) and LB4 red; the thief row rgb(163,125,110) -> rgb(168,123,105) da* +2.7 db* +3.0 byte-for-byte VERDICT-4's; LB5 0.74 / 0.03 pinned at 113
```
Judgement of the restatement (`_qa-lavabounce.mjs:98-108`, `LB4_B = 0.20 → LB4_B_GUARD = 0.0`, `toEmber > 0 → >= -0.5`): on this run the OLD b* floor (0.20) would still have passed (0.247); the OLD hue term (`> 0`) would have FAILED on −0.1° — 8-bit rounding noise, exactly as the maker says. So the hue guard is the part that was needed and it is honest. The b* term is another matter: with it demoted to "≥ 0", **no counted assertion asks the s41 rim to be warmer than the body any more** — LB3 (the only warmth measurement) is informational and LB6 is a ceiling. On a cyan body under a 21° hue cap that is the truth of the bake (target hue 167.5°, sin 0.22 — VERDICT-4 residual 3 said so), and my thirds measure (B4) confirms b* ≈ 0 on the near third. Not a hidden loosening — the row prints the measured b* beside the words — but "lava bounce" now means "lava LIGHT", and the README / gate title should say it. Low-medium, finding #3.

### B6 · old-vs-new evidence — PASS
- Traces: `trace-live.json`, `trace-live-g1.json`, `trace-posed.json`, `trace-posed-g1.json` md5-identical between `old-1x12fps/` and the new capture (4/4) → same walker states, same clocks.
- Crops: old vs new **0/90 identical frames** on all four sets (no null run); the maker's `old-vs-new-*.json` says `null_run false`, mean |diff| 5.84 / 6.55 / 1.14 / 3.03.
- Smoothness, my number: **distinct consecutive frames in the posed trace (89 pairs): cyan 55 → 85, violet 59 → 84** (repeated frames 34 → 4 and 30 → 5: the 12 / 16 fps bake repeated cells on a 30 fps capture, the 30 fps bake does not; the 4–5 that remain are the 0.9 Hz pacing). In the live traces the crop window follows a walking ghost over a scrolling board, so the inter-frame |Δ| is the board's (12.7 vs 13.0) — no signal there by construction.
- Violet body L* on the posed crops under the sprite's own alpha (eroded 1 px): **OLD 42.9 (min 42.3 max 43.8) → NEW 52.8 (52.0–54.1)** over 30 frames; the maker's 41.1 → 51.9 stands.
- The strip `old-vs-new-violet-posed-crop4x.png` (viewed): OLD labelled "1× / 16 fps" (violet's old idle was 16 fps — correct), NEW "2× / 30 fps", same 8 frames, the new visibly lighter with a softer edge.

---

## 3 · Axis C — REGRESSION on s38

- Byte identity (`_probe-verify.mjs dump s38 verify5a/b/c`): `requests total 305 · s41-related 0`, `idle-stable=true` × 3; md5 **`3162599807729f39773c3412faac84f4` × 3 = `px-HEAD.bin`** (`r5-byte-identity.txt`).
- `node _qa-xl-play.mjs` (detached runner, one headless Chrome, foreground-polled): **`72 of 72 assertions ran · 72 passed · 0 failed · 663.0s · EXIT=0`**, 13k and the 18 controls as before (`r5-gate-xl-play.txt`).
- `_qa-player-art.mjs` → `VERDICT 13 of 13 passed · GREEN` · `_qa-blink.mjs` → `5 ok · 0 failed` (K1–K5) · `_qa-breath-phase.mjs` → `5 ok · 0 failed` · `_qa-hit-visible.mjs` → `VERDICT 5 of 5 passed · GREEN`.
- **`_qa-ghost-trace.mjs` → CANNOT RUN at HEAD, `EXIT=1`** (`r5-gate-ghost-trace.txt`):
  ```
  Error: _qa-ghost-trace: a pdir write survived the BEFORE strip
      at build (file:///.../swoobah-man/_qa-ghost-trace.mjs:107:13)
  ```
  Cause, read in the gate (`_qa-ghost-trace.mjs:99-108`): the BEFORE variant strips the three pdir writes and then asserts `!/pdir/.test(body.slice(0, indexOf('function ghostTurnLean')))` on the extracted function text — comments included. The S44 engine commit added a comment inside `updateGhosts` (`js/xlplay.js:4767-4772`, "`g.pdir` is null for BOTH …"), so the word survives. Proof that it is the comment and not the walker: (a) my copy of the gate with that one test made comment-blind (`_qa-ghost-trace-verify.mjs`, the only change) at HEAD → **`6/6 GREEN`** (2000 steps identical before/after, 400 with a tik, 960 turns, ghostTurnLean/ghostClip pure, every clip reachable `{"taunt":1875,"sprint":254,"strike":150,"spook":294}`); (b) the ORIGINAL gate on the pre-S44 engine (`git show 5531b868:…/js/xlplay.js`) → `6/6 GREEN`. The maker's commit message lists "player-art 13/13 + blink 5/5 on s38" and no other s38 gate; HANDOFF commit `8eafcda3` recorded ghost-trace green at S43. A committed gate is red at HEAD and unreported: **finding #1**. The fix is the maker's (one word in a comment, or a comment strip in the gate's test), not mine.
- Money: `git diff 5531b868..HEAD --stat -- swoobah-man/js/xlround.js swoobah-man/js/xlmath.js swoobah-man/boardxl.html` → empty. Files changed under `js/` since 5531b868: `castset-s41.js` (+11/−…), `xlplay.js` (+437/−…) only.

---

## 4 · Axis D — PERFORMANCE (`r5-probe-fps-*.txt`, `r5-probe-alloc*.txt`, `r5-probe-allocprof-*.txt`)

fps: 240 frames of `update(16.7)` + board draw + play draw after a 60-frame warm, headed Chrome, rAF stubbed, four interleaved pairs, s41 with the cache warm (640 records):
```
s38  avg 3.472  p50 1.7  p95 8.6  |  3.675 / 1.9 / 9.2  |  3.692 / 1.9 / 8.5  |  3.723 / 1.9 / 8.8     mean avg 3.64  p50 1.85
s41  avg 3.647  p50 1.8  p95 8.4  |  4.533 / 2.1 / 9.9  |  4.172 / 2.1 / 9.4  |  3.463 / 1.8 / 7.9     mean avg 3.95  p50 1.95
```
+0.1 ms at p50 against an s38 run-to-run spread of 0.2 ms; the best s41 run beats every s38 run. The machine is about twice as noisy as in round 2 (avg 1.7 then, 3.6 now; p95 2.3 then, 8–10 now — other Chrome renderers and OneDrive on this session), so the honest statement is parity within noise, and the claim that matters — the cache costs no frame time — holds.
Allocation on the hot path: V8 sampling heap profiler (256-byte interval) over 600 painted frames: **s41 cache-on 57 KB total = 98 B/frame; `?disp=off` 40 KB = 68 B/frame**; every allocating site is `boardxl.js` (`applyH`, `unitToCanvas`, `cellSize`) or the pre-existing `lavaBounceAt xlplay.js:3894` (~10 B/frame both ways); `drawGhostS41` 0 B/frame, `s41Blit` / `s41Display` / `s41LavaRim` absent. No per-frame JS allocation by the S44 code. `Runtime.getHeapUsage` after a forced GC (300 frames, no GC between): s38 ≈ 5.1 KB/frame, s41 `disp=off` ≈ 5.2, **s41 cache-on ≈ 11.7–13.5 KB/frame** — the +7 KB is not attributable to any JS function and is most likely Blink-side bookkeeping for `drawImage` from 640 distinct data-URL Images; p95 shows no GC hitch difference. Info #7.
Code read of the cached path (`xlplay.js:1800-1835`, `1612-1625`): primitives and reused scratch (`s41DispCellScratch`, `s41RectScratch`), `s41DispFind` a linear scan with no key string; `s41DispScan` allocates only on a lazy miss.

---

## 5 · Refuted-first, and what survived

- "wave lag 101.7 / 80.5, eye drag 60.1 / 39.9" — attacked with a different tracker (the eye's dark bottom edge instead of an isolation render) on frames first PROVEN to be the shipped pixels: 101.7 / 80.3 and 59.3 / 40.1. Survived.
- "crown = bob, squash 3.6 on 2 cells" — attacked by fitting the bob on the kept cells and reading the squash cells as residuals: 3.62–3.64 / 3.55–3.64, neighbours within 0.03. Survived.
- "darts eased" — the keys carry curves, the pixels show 81–97 % in the first cell: eased by the Bezier's own shape; visually near-step (A9).
- "0 rows below ground on 20 + 3 sheets" — counted on the 2× strips and on every 1× cell: survived, with violet's idle at 1 row (0.5 board px) / 0.125 rig at 8×.
- "contrast 2.042 vs the lighter plate, worst case" — the number survived (2.0425); "worst case" did not: 6 % of magma-free squares are lighter than the reference and cyan fails them too (A10).
- "+12 L*, alpha identical, hue fixed" — survived on the unpulled 78 % (Δa*/Δb* ≤ 0.005 mean); the pulled 22 % lose chroma with hue held, which is the method as described.
- "cache built once, Image at the blit, 70.8 MB, direct on scale 1 / disp=off, integer landing" — all survived under 200 + 100 paints, a resize, an in-page scale flip.
- "rim side fixed under the flip" — survived on my own thirds in four facings on two squares.
- "no per-frame allocation" — survived on the sampling profiler; the getHeapUsage delta is real but not JS.
- "move_in / move_out from walker stamps, hidden under power" — the stamps survived; the consequence (never / once per round) is stated in B3 for Tim.
- "s38 byte-identical, play 72/72, player-art 13/13, blink 5/5" — survived; "all s38 gates green" was not claimed and is not true: ghost-trace cannot run.

---

## 6 · Ranked findings

| # | sev | finding | evidence |
|---|---|---|---|
| 1 | **medium** | `_qa-ghost-trace.mjs` is unrunnable at HEAD (`EXIT=1`, "a pdir write survived the BEFORE strip"): the S44 comment in `updateGhosts` (`js/xlplay.js:4767-4772`) contains `g.pdir` and the gate's survival test (`_qa-ghost-trace.mjs:106`) does not strip comments. Walker proven unchanged (comment-blind copy 6/6; original gate 6/6 on 5531b868). Unreported in the commit. Fix: reword the comment or strip comments in the gate's test; re-run. | `r5-gate-ghost-trace.txt`, `r5-gate-ghost-trace-verifycopy.txt` |
| 2 | **medium (decision for Tim)** | `move_out` is never drawn in play and `move_in` only at a round's first step: the only standstills are `ghostsInit` and a strike, and around a strike both stamps sit under 500 ms of strike `power` + 1000 ms of spook `power`. Tim's ruling: "the engine plays them at departure from and arrival on a tile". The commit's "hidden under power, Tim's call" is not in the verbatim rulings. Either the precedence changes (a transition clip outranks the spook, or the strike clip yields for 100 ms) or Tim accepts that the arrival clip exists only in the sheets. | `r5-probe-tik.txt`, `r5-probe-beats.txt` |
| 3 | low-medium | LB4's restatement leaves no counted assertion that the s41 rim is warmer than the body (b* is a ≥ 0 guard, LB3 informational, LB6 a ceiling); my thirds measure reads near-third Δb* −1.2 … +0.5 (cyan), −0.9 … 0 (violet). Honest about a 21°-capped rim on cyan, and the hue guard was needed (−0.1° rounding) — but the gate and README should call it a lightness rim. | `r5-gate-lavabounce-casts41.txt`, `r5-probe-rim.txt` |
| 4 | low (for Tim) | Contrast rule: violet 2.0425 on the reference stone (margin 0.04; 1.984 alpha-weighted; 2.117 at 1×). The reference (L* 32.5) is the lighter of two posed samples, ≈ the board's p80: 29/476 magma-free squares (6.1 %) are lighter and read violet < 2.0 (min 1.49); cyan, approved, reads < 2.0 on 7 of them (min 1.66). The rule as gated is "≥ 2.0 against the reference stone". | `r5-axisA.txt`, `r5-probe-stone.txt` |
| 5 | low | Violet's idle hem clears the lane by 1 row at 2× (0.5 board px) and 0.125 rig at 8× (cell 26); cyan 2 rows / 1.125 rig. Inside the rule, no margin for a re-render that moves the wave 0.1 rig. | `r5-axisA.txt` |
| 6 | info | The eased darts sample as 81–97 % of the travel in one 33 ms cell (Bezier `[0,0.7,0.3,1]`: y(0.25) 0.775, y(0.5) 0.926). Not linear, not stepped; a snap-and-settle at 30 fps. | `r5-axisA-violet.txt`, `r5-axisA-extra.txt` |
| 7 | info | `Runtime.getHeapUsage` grows ≈ +7 KB/frame with the cache on vs off, with no JS allocator on the sampling profiler (98 vs 68 B/frame total) — Blink-side; fps parity holds. Worth one look by the maker (640 distinct data-URL Images as `drawImage` sources). | `r5-probe-alloc*.txt`, `r5-probe-allocprof-*.txt` |
| 8 | info | Cache memory: 70.8 MB for two figures at one desktop layout, 87.4 MB after one resize (24 keys = the LRU cap, exactly two layouts); six figures ≈ 210 MB; a phone follow-cam zoom produces more widths. | `r5-probe-cache.txt` |
| 9 | info | move_in front/back c1 squash measures ×1.033–1.044 / ×0.967–0.978 (config 1.03 / 0.97; 1-px granularity on a 90-px body); side lean by registration −4.9/−5.0° for the −6° key (the head rows only; the wave-free part of the figure). | `r5-axisA-lean-fit.txt` |
| 10 | info | The left/right hem-control wave lags read ±15 ms about the centre value (the ±2 % breath moves the side controls under a fixed sampling column); the centre control is the lag. Instrument note. | `r5-axisA.txt` |

Not a residual any more: the rim side under the flip (B4), the installer's board/px schema (A1), the eye-drag and wave-lag claims (A5/A6), the display-cache build discipline (B1), the null-run trap on old-vs-new (B6).
