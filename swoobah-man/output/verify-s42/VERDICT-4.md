# VERIFY S42 · ROUND 4 — violet on the s41 path + the instrument fixes (HEAD `0bfca7ce`)

Verifier: verotty role (VERIFY-LOOP: default FAIL, judge only, never edit the artifact). 2026-09-10.
Under verification: `0bfca7ce` (violet wired at ghost index 1; per-figure blink table; tile from the manifest; rim bake figure-generic; LB3 informational; `--control=fill`; bake hue cap 21°; LB5 on L*; `_qa-blink` K1 = the lid's own footprint on a parked ghost), diffed against `19a0e2a3`. The maker's claims were read from the commit message, `output/live-s41/README.md` §0 (round 5), `beats-s44.json`, `measure-g1-posed.json`, then refuted first with my own instruments.
Tree at `0bfca7ce`: `js/`, `assets/`, `boardxl.html`, `_qa-*.mjs` clean; one uncommitted file, `tools/s41/build-artifact-cast-s43.py` (artifact page builder, 14/−5 lines, not engine). Money files: `git diff 19a0e2a3..HEAD --stat -- js/xlround.js js/xlmath.js` printed nothing.

Files from this round in `output/verify-s42/`: `r4-gate-*.txt` (play, lava-bounce ×5 modes, blink ×3 loads + 2 controls, player-art, hit-visible, breath, ghost-trace), `r4-probe-*.txt` (violet beats, violet rim, violet turn-repeat, both-figure shots), `r4-rim-analysis-violet*.txt`, `r4-violet-visibility.txt`, `rim-violet/` (the six violet rim bakes dumped from the engine + live crops), `px-verify4{a,b,c}.bin`, `desktop-s41-*.png`, `montage-board-s41-r4.png`; probes `_probe-beats-verify-g.mjs`, `_probe-rim-g.mjs`, `_probe-turn-repeat-g.mjs`, `_rim_analyse.py` (figure-parametrised).

---

## 0 · Verdict per axis

| axis | verdict | one line |
|---|---|---|
| A · violet on s41 | **PASS** | `__s41Drawn(0)` = cyan 60×56 root (30,52), `__s41Drawn(1)` = violet 60×62 root (30,58), indices 2–3 null and S38 in pixels; idle 16 cells @ 16 fps visited 0…15 once, in +1 order, inside one engine idle period (1112 ms; 15 of 16 inside a literal 1000 ms because the engine paces the rig's 1.0 s loop at 0.9 Hz, the brief's rule); blink on the 4000/400 schedule → cells 0/1/2 at 40 ms; power 0…11 wrap at 400 ms inside one 500 ms strike; turn pure (fwd/bwd/fwd identical 21/21 on whole-canvas hash, 5× one hash); violet rim: hue drift p95 ≤ 22.6° on the bake and ≤ 20° per pixel live, centre ΔL* 0.00, lava-facing only |
| B · instrument fixes | **PASS** | `--cast=s41` 5/5 (LB3 printed as INFO, counted nowhere); `--control` → LB4+LB5 red only; `--control=flat` → LB5 red only; `--control=fill` → LB6 red only (centre da* +24.3 / db* +22.5, hue −104°); plain s38 = the standing S37h LB3/LB4 red, thief row byte-for-byte the same as round 3; LB5 on L* with ⅔ floors (0.35/0.53); `_qa-blink` 5/5 on three loads, `--control=never` → K1 red, `--control=sync` → K2 red; player-art 13/13, 6a ratios unchanged |
| C · regression | **PASS** | play 72/72 (737.5 s, EXIT 0) · byte-identity 3/3 md5 `3162599807729f39773c3412faac84f4`, 0 s41 requests on s38 · hit-visible 5/5 · breath 5/5 · ghost-trace 6/6 |
| D · violet visibility | **CONFIRMED, it is the figure** | my own mask on the posed frames: violet ink L* 41.2 vs its plate L* 25.1 → WCAG 1.72–1.86 (maker 1.73–1.88); cyan L* 54.7 vs plate L* 32.5 → 2.15–2.35. +8 L* on the body layer (from the sheet, Lab) → 2.36 on violet's own posed plate but only 1.81 on cyan's lighter stone; +12 L* clears 2.0 on both |

**Overall: PASS.** Residuals in §6 are low/info; none is a defect of the change under test.

---

## 1 · Axis A — violet on the s41 path

### A1 · both figures drawn from the manifest — PASS
Shots probe on `?cast=s41&drawn=on` (`r4-probe-shots-s41.txt`): `__castS41()` → `ghosts {"0":"cyan","1":"violet"}`, `built {"cyan":true,"violet":true}`, `want 28 got 28`; 32 s41 requests = module + manifest + 15 `cyan/` + 15 `violet/` (0 `cyan-gloss/`). Per shot:
```
__s41Drawn(0..3): [{"figure":"cyan","clip":"move","skin":"front","frame":4,…,"rect":[649.1,249.2,35.9,33.5]},
                   {"figure":"violet","clip":"move","skin":"back","frame":12,…,"rect":[638.1,341.6,38,39.2]}, null, null]
```
The paint's own record for index 1 (beats probe): `figure violet cell [60,62] root [30,58] frames 16 clip idle` — the manifest's `violet: cell [60,62] root [30,58]`, not cyan's; rects are cell × k exactly (`w 35.92 == cellW·k`). Pixels (`montage-board-s41-r4.png`): cyan and violet are the s41 art (the S43-cut faces, contact shadows on the root), pink and white beside them are the S38 sheets. Code: `S41_GHOST_FIGURES = {0:'cyan', 1:'violet'}` (`xlplay.js:1326`) against `GHOST_COLOURS = ['cyan','violet','pink','white']` (`:1129`); no `'cyan'` literal remains on the s41 path except that table; `s41TileBoardPx()` reads `manifest().tile_board_px` (`:1315`; a two-property lookup per blit, no allocation).

### A2 · violet's beats, my own probe (`_probe-beats-verify-g.mjs`, G=1, whole-canvas FNV hash, 10 ms sampling) — PASS
```
IDLE  figure violet cell [60,62] root [30,58] frames 16 clip idle
      cell sequence over 1120 ms: 4,5,6,7,8,9,10,11,12,13,14,15,0,1,2,3,4 · monotone +1 wrap: true
      distinct cells in 1000 ms: 0,1,2,4,5,…,15 (15 of 16) · in one 0.9 Hz period (1112 ms): 0…15 (all 16)
BLINK idle true  0:0 … 30:0 40:1 … 70:1 80:2 … 110:2 120:-1 … 200:-1     (period 4000, offset 400)   · move: identical
POWER strike: 50/50 power, 12 distinct, reached 11, 1 wrap at dt 400, 0 mismatches vs 30 fps · spook: 2 wraps (400, 800)
TURN  window 0…110 ms turn (cells 0/1/2 at 40 ms), 120 ms → move · no pdir → move
SPRINT cap: frames == floor(dt·1.8·16/1000) mod 16 on every sample · WALK odometer-driven (prog 0.5 → cell 4 at any clock)
HISTORY turn/idle/power/blink/moveSprint: same after 30 unrelated paints, 5/5 (whole-canvas hash)
```
The beats probe's un-warmed first sweep read `fwd==bwd false` on its first two paints (the page-warm-up effect traced in round 2); the warmed `_probe-turn-repeat-g.mjs` on ghost 1: `fwd1 vs bwd: identical (21/21 records + canvas)`, `fwd1 vs fwd2: identical`, `bwd vs fwd2: identical`, prog=0 painted 5× → 1 hash (`467b363c`).
Blink table: `S41_BLINK_MS = {cyan:3200, violet:4000, pink:4800, white:3600}` (`:1331`) equals `BLINK_PERIOD_MS = [3200,4000,4800,3600]` index for index; the schedule I measured on violet is 4000/400.

### A3 · the rim on violet (`_probe-rim-g.mjs` FIG=violet, `_rim_analyse.py violet`) — PASS
- Six violet rim bakes dumped from the engine: `[object HTMLImageElement]` 960×62 each (figure-generic bake on the sheet's own 60×62 cell: Rm 14.8, band 4.43 px).
- Mask: **core (dist > 1.8 band) alpha max 0.000** on all 16 cells of all six sheets; edge rel-alpha 1.000; inner-40 % disc alpha max 0.08 (0.00 on move-side); footprint 60 % of silhouette px, deepest 7.2 px = 1.63–1.65 band.
- Bound on opaque body pixels (alpha 255, chroma ≥ 8): |hue rot| **mean 20.7–20.8°, p95 21.8°, p99 27.2–31.5°**, 1.3–1.5 % of pixels past 25.5° (was 21 % on cyan at the 25° cap); the 21° bake cap + 8-bit rounding lands under the 25° contract at p95. 368 px per sheet LOSE chroma (ratio 0.25–0.29): all are the pale rim-light pixels at base L* 75–92 whose L+14 clips to white (RGB clipped 368/368) — the glint goes white, not grey-brown.
- Live, pass on vs off at one clock on the two mirrored squares: **inner 40 % ΔL* mean 0.00 (max 0.10)**; right square (lava right, plate magma L/R 310/3695): edge band right third **Δb* +2.46 / ΔL* +9.72**, left third +0.03 / +0.64; left square mirrored (+8.61 L* on the left third, +0.64 on the right). Per-pixel rim drift (chroma ≥ 8 both frames, 1-px fringe out): **|Δhue| p95 20.0° / 19.6°, max 23.0° / 20.2°**, mean drift +13° TOWARD the ember, chroma up (40.5 → 46.7 mean). Band-mean drift from the body hue +18.7° / +21.2° (≤ 25).
- Flicker (on − flat, same clock, 0…700 ms): near-rim L* swing **1.88 / 1.55**, far rim 0.08 / 0.12 — a smooth +0.7 → −1.0 → +0.8 breath.

---

## 2 · Axis B — the instrument fixes

### 2.1 · `_qa-lavabounce.mjs` (server 5188 via `CAM_PORT`)
```
--cast=s41                5 assertions · 0 failed · GREEN
   LB1 rim copies 6 of 14 · alpha 0.85 · band 0.3 of mean R, fading to 1.8x · hue cap 21 deg (bake) · body mask 811px …   (the `inner undefined` print is gone)
   INFO LB3 near rim rgb(113,125,118) vs far rgb(66,103,111) · db* +10.5 · dL* +9.8 · da* +5.2          (printed, counted nowhere)
   LB4 at s=1 db* +0.3 (floor +0.2) · dL* +2.9 (floor +1.9) · hue turned +0.7 deg toward the ember · far-side rim db* -0.0
   LB5 rim L* swing 0.53 (floor 0.35) · far-third 0.00 (ceiling 0.10) · sign tracks the multiplier
   LB6 centre dL* +0.1 (ceiling 3.0) · rim hue 162.1 → 161.5 = drift -0.7 deg (ceiling 25)
--control                 2 failed · CORRECT · failures ["LB4","LB5"]     (LB4 db* +0.0 / dL* +0.0; LB5 swing 0.00)
--control=flat            1 failed · CORRECT · failures ["LB5"]
--control=fill            1 failed · CORRECT · failures ["LB6"]           (centre rgb(90,142,139) → rgb(153,125,99), da* +24.3 db* +22.5, hue drift -104.4°)
(plain, s38)              5 assertions · 2 failed · RED  — LB3 FAIL (da* +5.7 / db* +6.9 vs floors +16/+26), LB4 FAIL, LB1/LB2/LB5 PASS
```
- Each control turns exactly its own line(s) red and nothing else; LB3 is informational and counts toward nothing (the `ok` counter reads `5 assertions`).
- Floors: LB4 0.2/0.3 = 0.67 and 1.9/2.9 = 0.66; LB5 0.35/0.53 = 0.66 — ⅔-derived on the shipped pass, on L* as claimed. LB4's b* floor (+0.2 on a measured +0.3) is thin by construction of the 21° cap on a cyan body (the maker's §0.1 explains why); it is a floor against reversal, not a warmth claim.
- s38 mode "nothing else moved": the thief row is byte-for-byte round 3's (`rgb(163,125,110) → rgb(168,123,105), da* +2.7 db* +3.0`), LB3 identical (`+7.6 / +5.7 / +6.9`), LB5 identical (`0.74 / 0.03 / pinned at 113`). The cast MEAN differs (+4.7/+4.1 → +3.8/+8.2) because the four ghosts' squares differ per load (`ghost0 @[17,13] s=0.99` → `@[13,13] s=0.03` …) — the known per-load patrol phase, not a code change (the byte dumps and the play gate say the s38 draw is unchanged).

### 2.2 · `_qa-blink.mjs` on s38
```
load 1 · 2 · 3:  ok K1 … · 5 ok · 0 failed           (three page loads)
--control=never: FAIL K1 · 4 ok · 1 failed  [expects K1 RED]
--control=sync:  FAIL K2 · 4 ok · 1 failed  [expects K2 RED]
```
The new K1 (read in the diff, `_qa-blink.mjs:123-195`): the ghost is parked (`dir = null`, the `ghostsInit()` state), painted at its open and closed instants with the ghost layer on and off; a pixel counts only if it is the ghost's own ink (on − bare ≥ 30 RGB) AND differs between open and closed (the lid's footprint); within those, `openBright > 0` and `closedBright < 0.55·openBright`, plus the schedule flags. Judgement: **it still measures a blink** — a lid that never closes leaves open and closed identical → footprint 0 → `openBright 0` → red (proved by `--control=never`); a lid drawn in the wrong colour (bright) → `closedBright ≥ openBright` → red. What it no longer measures is that the lid lands **on the eyes**: the region is defined by the lid itself, so a lid drawn at a wrong sheet's eye box would pass as long as it covers something bright (a body highlight) and lands dark — on these sheets most misplacements land on body pixels under L 170 and fail on `openBright > 0`, but a lid over the head glint would pass. The eye claim now lives only in the stencil data (`GHOST_EYES`); a cheap tightening is "the footprint's centroid lies inside the stencilled eye box" (§6 #2).

### 2.3 · `_qa-player-art.mjs` (s38) — `VERDICT 13 of 13 passed · GREEN`; 6a `U 4.45 / D 3.99 / L 3.51 / R 4.02` (0 of 314 annulus px magma) — unchanged from rounds 1–3.

---

## 3 · Axis C — regression on s38
- `node _qa-xl-play.mjs` (detached runner as before, foreground-polled): `72 of 72 assertions ran · 72 passed · 0 failed · 737.5s · EXIT=0`.
- byte identity, three dumps (`verify4a/b/c`): `requests total 305 · s41-related 0`, `idle-stable=true`, md5 **`3162599807729f39773c3412faac84f4` ×3 = `px-HEAD.bin`**.
- `_qa-hit-visible.mjs` 5 of 5 GREEN · `_qa-breath-phase.mjs` 5 ok · `_qa-ghost-trace.mjs` 6/6 GREEN.

---

## 4 · Axis D — the violet visibility finding, re-measured (`r4-violet-visibility.txt`)
Method: the sprite's own alpha at the cell/rect the paint recorded, placed in the crop window (`frames-live-g1-posed/crop`, `frames-live-posed/crop`), ink = mean RGB under the mask; the plate is the maker's per-frame `plate_rgb` (full plate frames are trimmed); WCAG per frame, 30 sampled frames each.
```
VIOLET posed: ink rgb(107.9,84.7,154.1) L* 41.2 · plate rgb(91,44,65) L* 25.1 · WCAG 1.722 / 1.796 / 1.863   (maker 1.731 / 1.802 / 1.879)
CYAN   posed: ink rgb(72.2,141.2,149.6) L* 54.7 · plate rgb(107,63,80) L* 32.5 · WCAG 2.153 / 2.252 / 2.348  (maker 2.122 / 2.217 / 2.329)
cross: violet ink vs cyan's plate 1.380 · cyan ink vs violet's plate 2.929
```
- **It is the figure: yes.** On stone with no magma (`magma_px 0` on every posed frame) violet reads 1.72–1.86 while cyan reads 2.15–2.35, and swapping plates makes violet worse (1.38 on cyan's lighter stone). Violet's ink is only 8.7 L* above cyan's plate; cyan's is 22 L* above it. Note the README's "lane at L* 31.9" is the lane RING; the denominator plate under violet is L* 25.1 and under cyan L* 32.5 — the two posed squares are not the same stone, which is why the cross-check matters.
- **+8 L* on the body layer** (every alpha px of `violet/idle-front.png` cell 0 lifted +8 L* in Lab, Δa*/Δb* 0): ink `rgb(126.5,103.1,174.9)` L* 48.6 → **WCAG 2.36 on violet's own posed plate, 1.81 on cyan's**. Ladder: +4 → 2.05 / 1.57; +8 → 2.36 / 1.81; **+12 → 2.70 / 2.08**; +16 → 3.08 / 2.37. So +8 L* clears the floor only on the darker stone; a figure that must read ≥ 2.0 on any lane stone needs ≈ +12 L* (or the outline the README mentions). The rim is not the cause and not the cure (Δ on the head is +1.5 L* mean).

---

## 5 · Refuted-first, and what survived
- "violet 60×62 root (30,58), idle 16 @ 16 fps, blink 4000, power wraps, turn pure" — all survived my own instruments (§1).
- "rim figure-generic, hue p95 23.5–24.0° after the 21° cap" — survived and is tighter on violet (p95 21.8° opaque, 20° live per pixel); the chroma-losing pixels are the white-clipping glint, not a wash.
- "LB3 informational, controls one-line-each, LB5 on L* at ⅔" — survived; the s38 mode's actor rows explain the cast-mean drift as ghost squares.
- "K1 5/5 on ≥ 3 loads, controls bite" — survived; the eye-location claim has moved out of the instrument (§2.2).
- "violet needs ~+8 L*" — half survives: +8 clears 2.0 on the stone it was posed on, not on cyan's; ≈ +12 for both.

---

## 6 · Ranked residuals (none is a defect of `0bfca7ce`)

| # | sev | residual | evidence |
|---|---|---|---|
| 1 | low | Violet's visibility: 1.72–1.86 on plain stone against a 2.0 floor — a rig/art decision as the maker says, but the number to carry is **≈ +12 L*** on the body (or an outline), not +8: +8 clears 2.0 only on the darker of the two posed stones. | `r4-violet-visibility.txt` |
| 2 | low | K1 v2 no longer asserts the lid is on the eyes (the region is the lid's own footprint); a misplaced lid over a bright highlight would pass. Add "footprint centroid inside the stencilled eye box". | `_qa-blink.mjs:123-195` |
| 3 | low | LB4's b* floor (+0.2 vs measured +0.3) is a reversal guard, not a warmth claim, on a cyan body at a 21° cap; on violet the same pass moves b* +2.5 on the near third. If the gate is meant to run per figure, its floors need a per-figure derivation. | `r4-gate-lavabounce-casts41.txt`; `r4-rim-analysis-violet.txt` |
| 4 | info | The engine paces the rig's 1.0 s idle at 0.9 Hz, so "all 16 cells within 1.0 s" is true per engine period (1112 ms), not per wall second (15 of 16). Consistent with the brief; stated so nobody reads 15/16 as a skipped cell. | `r4-probe-beats-violet.txt` |
| 5 | info | Rim bake on violet: 368 px per sheet (the pale rim-light at L* 75–92) clip to white under L+14 — chroma ratio down to 0.25. Visually the glint whitens; not a wash. | `r4-rim-analysis-violet-2.txt` |
| 6 | info | The plain-s38 lava-bounce cast mean moves between loads because the ghosts' squares do (per-load patrol phase); only the thief row is load-stable. Worth a note in the gate so a future reader does not read it as drift. | §2.1 |
| 7 | info | `tools/s41/build-artifact-cast-s43.py` is modified and uncommitted (artifact page only). | `git status` |

Hygiene: nothing was listening on 5188 before; my `serve.mjs 5188` was killed at the end (command line checked), port free, no stray Chrome/node.
