# VERIFY S42 · ROUND 3 — the S43 engine change: the lava bounce as a RIM (HEAD `0437ce4a`)

Verifier: verotty role (VERIFY-LOOP: default FAIL, judge only, never edit the artifact). 2026-09-09.
Under verification: `0437ce4a` (rim on the s41 path + `_qa-lavabounce --cast=s41` + gate 6a magma cut), diffed against `cebb7df6`. Tim's S43 ruling (HANDOFF 🟪 SESSION 43): on opaque sprites the bounce is a RIM on the lava-facing edge (outer ~30 % of the radius), warm in hue but chroma-bounded so cyan stays cyan, centre body L* shift ≤ 3; gate 6a measures against lane STONE with magma out of the denominator. The maker's claims were read from the commit message, `output/live-s41/README.md` §0.1–0.4, `head-lstar.json`, and refuted first with my own instruments (`_probe-rim.mjs`, `_rim_analyse.py`, `_probe-verify.mjs`), then the real gates.
Tree at `0437ce4a`: clean for `js/`, `assets/`, `boardxl.html`, `tools/`, `_qa-*.mjs`. Money files: `git diff cebb7df6..HEAD --stat -- js/xlround.js js/xlmath.js` printed nothing.

Files from this round in `output/verify-s42/`: `r3-gate-*.txt` (every gate incl. the 4 lava-bounce modes, 3 blink runs on HEAD and 2 complete runs on the pre-S43 tree), `r3-probe-*.txt`, `r3-rim-analysis*.txt`, `rim/` (the six baked rim copies dumped from the engine, live on/off/flicker-off crops, `live.json`), `px-verify3{a,b,c}.bin`, `magma-mask-over-plate.png`, `gif-before-after-f{20,56,60}.png`.

---

## 0 · Verdict per axis

| axis | verdict | one line |
|---|---|---|
| A · the RIM | **PASS** (one soft-bound note) | baked once per sheet through `exportSprite` → `HTMLImageElement` ×6, no per-frame allocation; alpha exactly 0 wherever distance-to-silhouette > 1.8 band (core max 0.000), full weight at the edge; centre (inner 40 %) ΔL* **0.00** on both live squares; rim per-pixel hue drift p95 23°, hue stays ≥ 44° from the ember, chroma rises (9.1 min, 24.4 mean vs 21.1 off); rim only on the lava-facing third (Δb* +2.4/ΔL* +10.3 vs +0.2/+0.5 on the far third, mirrored on the opposite square); flicker (on − flat, same clock) swings 0.34–0.44 b* on the near rim, ≤ 0.09 far |
| B · gates | **PASS with findings** | `--cast=s41` 6/6; `--control` → LB4+LB5 red (CORRECT); `--control=flat` → LB5 red (CORRECT); plain s38 → the standing S37h state (LB3/LB4 red, LB1/LB2/LB5 green). LB4/LB5 floors ARE ≈ ⅔ of the shipped pass (0.67/0.62/0.67); **LB3's are not (0.46/0.20) and LB3 does not isolate the pass** (green under the control, by the maker's own admission). player-art 13/13, 6a ratios unchanged (U 4.45 / D 3.99 / L 3.51 / R 4.02), the a*≥40 & b*≥35 cut selects magma cores only (0.15 % of the plate) and no warm stone (overlay). **`measure-live.py` cannot run on what is committed** (needs the trimmed full frames); the committed `measure.json` says the 7 frames are f50–53 + f55–57 at 76.9–89.9 % magma — two of the seven are BELOW 85 %, and the README's "51–57 / 88–91 %" is wrong on both counts |
| C · regression | **PASS, one pre-existing red** | play 72/72 (691.7 s, EXIT 0) · byte-identity 3/3 md5 `3162599807729f39773c3412faac84f4`, 0 s41 requests · ghost-trace 6/6 · hit-visible 5/5 · breath 5/5 · **blink 4/5 (K1, pink) on HEAD ×3 — and 4/5 on the pre-S43 tree ×2** → a position-dependent instrument weakness that predates S43, not a regression |
| D · proof artefacts | **PASS** | my own head measurement (top 30 % of the sprite's alpha at the recorded cell/rect, mean colour → Lab) reproduces `head-lstar.json` within method noise: before chroma min 5.09 (maker 4.61), hue-from-ember min 7.1° (7.3°); after chroma min 14.2 (11.5), hue min 144° (133°); L* mean 49.45→50.89 (49.47→51.01); GIF frame 56 shows the brown-grey head on the left and a cyan head with a warm edge on the right |

**Overall: PASS** for the S43 engine change itself. The ranked residuals (§6) are gate/instrument/documentation items; the one red gate line (blink K1) is reproduced on the tree BEFORE this change.

---

## 1 · Axis A — the rim, measured

### A1 · baked once, Image pipe, no per-frame allocation — PASS
- Bake: `castset-s41.js:124-131` calls `opts.rim(im, cellW, cellH, label, assign)` from each warm sheet's `onload`, once (`ensure()` guards per figure); `xlplay.js:3190-3308` `s41RimSprite` → decode → build → prove ink → `exportSprite(c, label, assign)` (`:3308`) → the record's `rim` is an **Image**. Runtime: `Object.prototype.toString.call(rec.rim)` = `[object HTMLImageElement]` for all six (`idle-{front,side,back} 720×56`, `move-* 960×56`), `want/got 14/14`.
- Blit: `s41LavaRim` (`:1487-1513`) — same `lavaBounceAt` / `planeAxes` / three bands / `lavaBounceFlicker` as `drawLavaBounce`; per band `save / rect / clip / globalAlpha / drawImage / restore`; **no object, array or string is allocated** (the only per-frame work is arithmetic and the clipped `drawImage` of the Image). `__lavaBounceOff` / `__lavaFlickerOff` honoured (`:1488`, `:1498`).

### A2 · the mask — PASS (with the footprint stated)
Measured on the six dumped rim copies against the base sheets (`_rim_analyse.py` §1), per cell: silhouette = base alpha ≥ 32, `dist` = Euclidean distance to the outside, mean radius Rm = 14.8 px, band = 0.30·Rm = 4.45 px.
- **core (dist > 1.8·band) alpha max = 0.000** on every cell of every sheet — the centre carries nothing, by construction as claimed.
- **inner-40 %-of-Rmax disc alpha max**: 0.03 (idle), 0.03 (move-front/back), **0.20 (move-side)** — the leaning bell's arm/body notch brings "outside" within 10 px of the centroid; visible only as a faint warm notch, and the live centre still measures 0.00 (A4).
- edge band (dist ≤ band): rim alpha / base alpha mean **1.000** — full weight at the silhouette.
- footprint: alpha > 8 on **59 %** of silhouette pixels; the deepest alpha sits 7.2–7.8 px in = 1.62–1.74 band = **~52 % of the mean radius**. So "outer 30 %" is the full-weight zone and the smoothstep fades to zero by ~54 % — the inner 46 % is untouched.

### A3 · the chroma / hue bound — PASS on the live frame; soft after rounding on the bake
- Live (pass on vs off, same clock, same square, rim pixels with chroma ≥ 8 both on and off, 1-px fringe excluded): right square 98 px: **|Δhue| max 28.8°, p95 23.2°, mean 14.6°**; hue-from-ember **min 65.1°**; chroma on min/mean 9.1/24.4 vs off 9.0/21.1. Left square 91 px: |Δhue| max 25.2°, p95 23.8°; hue-from-ember min 44.4°; chroma 9.5/24.1 vs 8.6/20.8. Band-mean drift −9.6° / −20.9°, within 25° of the body's own hue (−150.7°). Cyan stays cyan; chroma goes UP, not down (the S42 complaint was chroma 4.6 / 7° from the ember on the head).
- Baked copies, opaque body pixels only (base alpha 255, chroma ≥ 8): |hue rotation| **mean 24.8°, p95 27.0°, p99 29.3°, max 43.9° (idle) / 34.8° (move-side)**; **21 % of pixels land 0.5–19° past 25.5°**; chroma ratio 0.93–1.73 (17 % above 1.31); ΔL* −0.3…+18.3 (223 px above 14.5). The over-cap pixels have base chroma median 23.6 and only 13 % are RGB-clipped — this is the 8-bit rounding of `s41FromLab` (one RGB step is 2–15° at chroma 8–24), so "the baked pixel IS the bound" holds on average and to ±3° at p95, not per pixel (§6 #5).
- Near-neutral pixels (chroma < 6: the head glint, the outline) take the ember hue outright (`:3283 h1 = hE`) — by design, small area; the glint's rim pixel clips to white (chroma 0).

### A4 · centre ΔL* — PASS
Inner 40 % of Rmax about the silhouette centroid, pass on − off, at the same pinned clock: **mean +0.00, max |Δ| 0.00** (149 px) on both squares. Stronger than the gate's +0.1 and than Tim's ≤ 3.

### A5 · direction — PASS
Square (4,24), lava to the right (`vx +21.15`; plate magma px left/right of the sprite 296/3527): edge band **right third Δb* +2.43 / ΔL* +10.27**, left third +0.22 / +0.49. Square (6,23), lava to the left (`vx −20.61`; 3022/475): **left third +1.61 / +8.69**, right third +0.11 / +0.42.

### A6 · 5aad383a flicker on the rim alpha — PASS
Same state, clock swept 0…700 ms in 35 ms steps, pass-on minus flicker-off **at each clock** (a plain sweep confounds the idle animation — the flat sweep alone swings 2.16 b*): near rim Δb* swing **0.44** (right) / **0.34** (left), L* swing 1.76 / 1.49, a smooth +0.16 → −0.28 → +0.16 breath; far rim swing 0.09 / 0.04 (my far third overlaps the engine's 0.45 middle band by a few px; the gate's box-thirds read 0.00). The gate's LB5 on the same mechanism: rim b* swing 0.15 (floor 0.10), far 0.00, sign tracks the multiplier (mul 1.000 / 1.150 / 1.046 / 0.948).

---

## 2 · Axis B — the gates

### 2.1 · `_qa-lavabounce.mjs` (server 5188 via `CAM_PORT`)
```
--cast=s41                 6 assertions · 0 failed · GREEN  [cast=s41, cyan]
   LB1 rim copies 6 of 14 · alpha 0.85 · inner undefined · hue cap 25 deg · body mask 811px (rim 199 / centre 270 / far 87) · pass moved 328px max 108 · mean R 11.2px, band 3.4px
   LB3 db* +10.8 (floor +5, margin +5.8) · dL* +9.8 (floor +2, margin +7.8)
   LB4 db* +0.6 (floor +0.4, margin +0.2) · dL* +2.9 (floor +1.8, margin +1.1) · hue turned +4.0 deg toward the ember · far-side rim db* -0.0
   LB5 rim b* swing 0.15 (floor 0.10) · far-third swing 0.00 (ceiling 0.05) · sign tracks the multiplier: true
   LB6 centre 270px dL* +0.1 (ceiling 3.0) · rim hue 162.1 -> 158.1 = drift -4.0 deg (ceiling 25)
--cast=s41 --control       6 assertions · 2 failed · RED  · control verdict: CORRECT · failures ["LB4","LB5"]
--cast=s41 --control=flat  6 assertions · 1 failed · RED  · control=flat verdict: CORRECT · failures ["LB5"]
(plain, s38)               5 assertions · 2 failed · RED   LB3 FAIL (da* +5.7 floor +16 · db* +6.9 floor +26) · LB4 FAIL (cast mean da* +4.7 db* +4.1) · LB1/LB2/LB5 PASS
```
- s38 mode: the gate's s38 branch is untouched in the diff (the only s38-visible change is the URL suffix under `S41`); the run is the standing S37h two-red state and nothing else moved.
- Floors vs the shipped pass: LB4 0.40/0.6 = **0.67**, 1.8/2.9 = **0.62**; LB5 0.10/0.15 = **0.67** — derived as claimed. **LB3 +5/+10.8 = 0.46 and +2/+9.8 = 0.20** — not ⅔; and LB3 compares near-rim vs far-rim on two different squares, so most of it is the plate: the maker's own note says "LB3 stays green under this control (db* +10.5 with the pass off)". In s41 mode LB3 is therefore an assertion about the board's lighting, not about the rim, and its floors are not derived from the pass (§6 #2).
- Controls bite where the maker says (LB4, LB5) and only there. LB6 has no must-fail in the gate — its natural control (the S38 fill on cyan) is argued from `head-lstar.json`, not run (§6 #3).
- LB1 prints `inner undefined`: `__castS41().rim` has no `inner` field (the fields are `frac/fade/hueDeg/chromaMul/chromaAdd/dL/alpha/bands`, `xlplay.js:5218`) (§6 #7).

### 2.2 · `_qa-player-art.mjs` (s38) — 13 of 13 · GREEN
```
PASS 6a … vs the bare LANE (open magma excluded, a* >= 40 and b* >= 35 on the plate) >= 2.0 …
     U 4.45:1 (0 of 314 annulus px were magma) · D 3.99:1 · L 3.51:1 · R 4.02:1
     the cut, on the plate: 24 of 15876 px are magma, mean rgb(130,20,10) Lab a* +45 b* +36 · lane mean rgb(63,26,53) a* +22 b* -10
```
Ratios identical to rounds 1 and 2 (U 4.45 / D 3.99 / L 3.51 / R 4.02). My own cut on the gate's `still-plate.png` (504×504): **384 of 254,016 px (0.15 %)**, mean rgb(131,21,11) Lab a* 44.7 / b* 35.8 — the magma cores; the warm population just under the cut (a* 25–40, b* ≥ 20: the lava's lit rim and warm stone, 1,776 px) is NOT selected; lane mean a* 22 / b* −10. a* histogram on the plate: 1,408 px in [40,45), 144 in [45,50), 0 above — the cut sits in the gap. Overlay: `magma-mask-over-plate.png` (green = selected, yellow = the near-cut warm population).

### 2.3 · `tools/s41/measure-live.py output/live-s41/frames-live` — CANNOT RUN
```
FileNotFoundError: … output/live-s41/frames-live/f000.png
```
The tool needs the full-canvas frames and `frames-plate/`, which the maker trims after measuring (README §10); only `frames-live/crop/` is committed. So the "7 frames" claim is not reproducible from the repository. The committed `measure.json` (the maker's own run) says:
```
frames < 2.0: 7 = f50 f51 f52 f53 f55 f56 f57
  f50 1.914 (with magma 1.325) magma 410 / lane 123 -> 76.9 %      f51 1.806 · 81.6 %
  f52 1.912 · 86.5 %   f53 1.937 · 87.4 %   f55 1.625 · 89.9 %   f56 1.612 · 88.7 %   f57 1.737 · 89.0 %
```
The README says "frames 51–57, 88–91 % magma": it is f50–53 + f55–57, and the shares run 76.9–89.9 % with **two of the seven below 85 %**. The conclusion (the residual is the lava under the sprite) still holds — f50/f51 are 77–82 % magma with the rest being the lava's own lit rim — but the numbers in the README are not the numbers in its own JSON (§6 #4).

---

## 3 · Axis C — regression on s38

- `node _qa-xl-play.mjs` (detached runner as before, foreground-polled): `72 of 72 assertions ran · 72 passed · 0 failed · 691.7s · EXIT=0`.
- byte identity, three dumps with my probe (`dump s38 verify3a/b/c`): all `idle-stable=true`, `requests total 305 · s41-related 0`, md5 **`3162599807729f39773c3412faac84f4` ×3 = `px-HEAD.bin`**.
- `_qa-ghost-trace.mjs` 6/6 GREEN · `_qa-hit-visible.mjs` 5 of 5 GREEN · `_qa-breath-phase.mjs` 5 ok · 0 failed.
- **`_qa-blink.mjs`: 4 ok · 1 failed — K1**, three runs on HEAD, identical:
  ```
  FAIL K1  every ghost is visibly closed on the canvas at its own closed instant (bright eye ink collapses)
           cyan 90->13 px | violet 55->7 px | pink 244->157 px | white 87->25 px  (bright = L > 170 in the sprite own top 45 %)
     strip pink ts 5260/5660/6060 closed false/true/false rect 885.3,322.8,63.9,67.0
  ```
  (rounds 1 and 2 on this session's earlier HEADs: `pink 98->12`, rect `887.0,353.1` — a different square.) Attribution: I extracted `cebb7df6` (js, assets, boardxl.html, characterpacman, the font and sign plate — everything the page loads) into a scratch checkout and ran the same gate there: **`pink 249->178 px` (rect y 316.2) and `pink 264->225 px` (rect y 308.1) — 4 ok · 1 failed, both runs**. K1 reads `L > 170` over the top 45 % of `__ghostRect(i)` — the BOX, on an opaque canvas — so when pink's per-load patrol phase parks him beside magma at the sampled clock, the lava-lit plate and the S38 fill inside the box are counted as "bright eye ink" and the lid cannot collapse it below 55 %. Pre-existing, position-dependent, and RED on the tree before S43. Not an S43 regression; it is a red gate today and it needs an instrument fix (§6 #1).

---

## 4 · Axis D — the proof artefacts for Tim

`live-cyan-bounce-before-after.gif` (560×221, 90 frames; before left / after right, same trace) — frame 56: left, the head is brown-grey with the mouth barely readable; right, a cyan head with a thin warm edge on the lava side. Frames 20 and 60 consistent.
`head-lstar.json` vs my own recomputation on the same crops (`_prefix/crop-live` = before, `frames-live/crop` = after; head = top 30 % of the sprite's alpha at the cell the paint recorded, placed at the recorded rect in the crop window; mean colour → Lab):

| | maker before | mine before | maker after | mine after |
|---|---|---|---|---|
| L* min / mean / max | 45.88 / 49.47 / 54.14 | 47.08 / 49.45 / 52.98 | 45.88 / 51.01 / 59.63 | 47.08 / 50.89 / 56.89 |
| chroma min / mean / max | **4.61** / 14.27 / 30.97 | **5.09** / 14.04 / 29.75 | **11.53** / 17.24 / 21.47 | **14.20** / 17.29 / 18.54 |
| hue-from-ember min / mean / max | **7.3** / 126.8 / 170.1 | **7.1** / 130.2 / 168.1 | **133.0** / 158.5 / 170.1 | **144.1** / 160.0 / 168.1 |

Means agree to 0.2 L* / 0.3 chroma; the extremes differ by the mask edge (I resample the cell into the crop with a different order/filter). Frame 56: before L* 52.8, chroma 27.8, hue 9.0° from the ember; after L* 56.9, chroma 18.5, hue 145° from the ember. The README's two headline numbers (chroma floor ~4.6 → ~11.5, hue distance 7° → 133°) are what the frames show.

---

## 5 · What was refuted-first and survived / did not
- "rim copy baked once as an Image, nothing per frame" — survived (runtime type + code).
- "alpha 0 inside so centre ΔL* = 0 by construction" — survived (core alpha 0.000; live centre 0.00).
- "hue capped at 25°, chroma bounded, cyan stays cyan" — survived on the live frame (p95 23°, ≥ 44° from the ember, chroma up); on the bake the cap is soft after 8-bit rounding (mean 24.8°, p95 27°, 21 % of pixels past 25.5°).
- "direction + flicker reused from S37" — survived (mirrored squares; on−flat swing near 0.34–0.44 / far ≤ 0.09).
- "LB3/LB4 floors derived ≈ ⅔" — LB4/LB5 yes; **LB3 no** (0.46 / 0.20), and LB3 measures the plate.
- "6a on stone; s38 13/13 unchanged; the 7 frames are 88–91 % magma" — 6a and 13/13 yes; the magma cut selects magma; **"88–91 %" no** (76.9–89.9 %, two below 85 %), and the tool cannot be re-run on the committed folder.
- "s38 byte-identical 3/3 + every gate green" — byte-identity yes; **blink K1 is red**, on HEAD and on the pre-S43 tree alike.

---

## 6 · Ranked residuals

| # | sev | residual | evidence |
|---|---|---|---|
| 1 | **medium** | `_qa-blink.mjs` K1 is red on s38 today (pink, 3/3 on HEAD, 2/2 on the pre-S43 tree). Instrument: "bright = L > 170 in the top 45 % of the ghost BOX" counts lava-lit plate and the S38 bounce fill; the outcome depends on the ghost's per-load patrol phase. Not S43's doing, but the s38 gate set is no longer "all green" and the maker's "every gate green" claim is one gate short. Fix the instrument (sprite's own alpha, or exclude plate/fill pixels), not the game. | `_qa-blink.mjs:124-161`; `r3-gate-blink*.txt`, `r3-gate-blink-preS43-run{5,6}.txt` |
| 2 | low | LB3 in s41 mode: floors +5 / +2 are 0.46 / 0.20 of the shipped pass, not ⅔, and the assertion compares two squares' rendered rims (plate included) — it is green with the pass suppressed. Either drop it from the s41 mode or restate it as (near − far) of (on − off). | `_qa-lavabounce.mjs` LB3 block + the `--control` comment; `r3-gate-lavabounce-casts41control.txt` |
| 3 | low | LB6 (the ceiling that "stops a rim becoming a wash again") has no must-fail control in the gate; the S38 fill forced onto cyan would be one. | `_qa-lavabounce.mjs` control block |
| 4 | low | `measure-live.py` is not reproducible from the committed folder (full frames trimmed), and the README's "frames 51–57, 88–91 % magma" contradicts its own `measure.json` (f50–53 + f55–57; 76.9–89.9 %; f50 and f51 under 85 %). | `measure.json`; README §0.3 |
| 5 | low | The 25° hue cap is enforced in Lab before 8-bit rounding; on the baked copies 21 % of opaque rim pixels exceed 25.5° (p95 27°, p99 29.3°, max 44–55°), chroma ratio up to 1.73 (cap 1.30) and ΔL* up to 18.3 (cap 14) on a few hundred px per sheet. Invisible on the live band means (drift −4…−21°), but "the baked pixel IS the bound" is true only to ±3° at p95. | `r3-rim-analysis-2.txt` §1b |
| 6 | info | Rim footprint: full weight over the outer 30 % of the mean radius, fading to zero at ~54 %; 59 % of silhouette pixels carry some rim alpha; on `move-side` the arm/body notch puts alpha 0.20 inside the inner-40 % disc. Centre still 0.00 on the board. | `r3-rim-analysis.txt` §1 |
| 7 | info | LB1 prints `inner undefined` (`__castS41().rim` has no `inner`). | `r3-gate-lavabounce-casts41.txt` line 2 |
| 8 | info | Near-neutral pixels (chroma < 6: the head glint, the outline) are given the ember hue outright; the glint clips to white. By design, small. | `xlplay.js:3283` |
| 9 | info | The 6a magma cut removes magma CORES (a* ≥ 40 & b* ≥ 35, 0.15 % of the plate); the lava's bright lit rim (a* 25–40) stays in the denominator — which is exactly why 7 frames still read < 2.0. Consistent with the maker's explanation, worth saying plainly. | `magma-mask-over-plate.png` |

Hygiene: nothing was listening on 5188 before; my `serve.mjs 5188` was killed at the end (command line checked), port free, no stray Chrome/node; the pre-S43 scratch checkout (~230 MB) was removed, its logs kept.
