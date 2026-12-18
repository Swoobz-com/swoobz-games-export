# isolated-r3: final bounded ROI-only correction (codotty, 2026-09-29, 16:13–16:28)

Model: the session runtime reports claude-opus-5-5[1m]. This is an environment string, not an attestation. Jev routing: codotty .88 / opus .93, conf .91.

Scope:
- ROI renders plus 7 complete single-frame composites only.
- Not done: no 300-frame, four-view or 24 s render; no decoded-video pass; no phone/crop red-flash check.
- Earlier outputs are untouched: no file outside isolated-r3/ is newer than the start stamp.
- Game md5 is unchanged: 546b89d6… / a22e946b… / b1d51d8b…
- STOP/QUIET markers were absent at every stage.

Script: `build-isolated-r3.py`. It patches the r2 namespace in memory only. Stages: assets roots orb wisps hotspot clips.

## 1 Roots — MET at the anchors
- Cause (triage confirmed): below the seed row, height was measured from the GROUP bottom.
- Fix: each stem's own bottom 2 rows are its anchors, with s = 0 there, and height is measured from that stem's bottom.
  - Anchors saved: `masks/f{A,B,E}.npz` (`anchors`, `stem_anchor`, `s`, `stem_id`, `roi`).
  - Overlay: `evidence/*-anchors-yellow-pieces-blue-x5.png`.
- Result over a full period, 60 samples (`evidence/roots.json`):

| group | stems / anchor px | worst anchor displacement, candidate | worst anchor RGB delta, candidate | old r2 group-origin control |
|---|---|---|---|---|
| fA | 6 / 23 | 0.000 px | 0 | 0.714 px, RGB 64 (FAILS, as required) |
| fB | 4 / 26 | 0.000 px | 0 | 2.797 px, RGB 109 (FAILS, as required) |
| fE | 14 / 89 | 0.000 px | 16 | 0 / 0 |

- The fE RGB delta of 16 comes from a rigid orb edge overlapping an anchor pixel, not from root displacement. The old control never failed on fE.
- Per-stem phase is kept (model field, `candidate_per_stem_apex`):
  - fA tops peak at 1040–1960 ms.
  - Stem mid-points peak 80–200 ms before their tips (fE 70–270 ms).
- Emitted-frame lag was not re-measured this round.

## 2 fE orbs — PARTLY MET
- How it works now:
  - The orbs are split at their necks by a watershed on the distance map.
  - Each orb is grown back to its full painted outline, beak included (core pixels within 4 px).
  - Each orb is drawn as its own source RGBA sprite, translated as a whole with no per-row warp.
  - Overlaps with differently moving neighbours are alpha-normalised, so colours no longer add past 1.
- Visual evidence: `evidence/fE-source-r2-candidate-extremes-{1x,x4}.png`.
  - The top orb keeps its beak and notch at both extremes.
  - The r2 ghost stripes beside the small ring are gone.
- Numbers (`evidence/orb.json`): inverse-rigid RGB error on each orb's outline ring (±1 px), candidate vs r2.
  - Top orb: max 23 / p95 15.0 vs r2 30 / 16.2.
  - Other orbs: 15 vs 78, 8 vs 50, 19 vs 40; the rest are equal.
- The metric is weak. The static plate behind the moving edge leaves about 15 RGB of p95 floor, and my first two metric versions gave identical numbers for r2 and the candidate. The x4 sheet is the stronger evidence.

## 3 P1 steam — MET on tracks, visually faint
- Wisps: 3 at a time, spawned every 1.7 s, rising 7 px/s with lateral sway 0.12·h. They fade out 22–35 px above the vent. The texture rides with each wisp, and the tint is the bake's 80th-percentile colour.
- Tracking at 500 ms samples, rendered ROI, alpha projected against the wall plate (`evidence/wisps.json`):

| run | rising tracks (vy < −3 px/s) | wisp tracks (y start → end, speed) | top outline change per 0.5 s |
|---|---|---|---|
| candidate | 3 | 76→60 at −6.4 px/s, 76→62 at −5.6, 80→75 at −5.0 | 3.34 px |
| r2 texture scroll | 0 | best −3.0 px/s | 1.57 px |
| static bake | 0 | 0 px/s | 0 |

- Evidence: `evidence/P1-wisps-vs-r2-500ms-{1x,x4}.png` and clip `evidence/P1-wisps-6s-1x-and-x3.mp4` (ROI over the still, no cast).
- The wall plate is saved in `plates/P1-wall-plate.png`. The baked plume is fully removed, so there is no doubled plume.
- Open: at 1:1 the wisps are low-contrast (mean alpha about 0.1 vs the bake's 0.11 over the whole ROI). They are readable at ×4; whether they read in playback at 1:1 is not judged.

## 4 Hotspots — MET for new additive changes; the rock class is separate
Rules (`Cave3.apply`, applied after sRGB conversion and uint8 quantisation):
- **(b) New layers, outside rock physical occlusion:** any changed source-hotspot pixel gets the exact same-clock baseline pixel back.
- **(c) Physical occlusion = the moving rock:** the moved or source rock sprite alpha > 0.5, dilated 1 px. There, changed pixels are capped at still +0.7 L* after quantisation and counted.

Results from full composites against the exact r3 PNG at the same clock (`evidence/hotspot.json`). Frames: 34, 41, 43, 44, 172, 295, and the prior worst event frame 169 (r1 there: +25.2 L*). Baseline board vs r3 PNG = 0 RGB difference on every frame.

- **(b) New vs same-clock r3, outside the cast and outside class (c):**
  - Candidate: max dL 0.000, 0 px changed, max dE 0.0.
  - r2 control: +1.46 to +6.16 dL, up to 100 RGB, dE up to 44 (FAILS, as required).
- **(a) Absolute vs still, baseline included:** 2.66–5.63. This equals r3 at those pixels (for example f295 +5.633 = r3), so these are not new.
- **(c) Physical class:**
  - 293–325 hot px per frame in the class; 174–179 of them changed.
  - Before the cap: max +16.5 L* over still, dE 47. That is the carried lit ring landing on a hotspot.
  - The cap resets 4–26 px per frame to baseline.
  - After the cap: the max over r3 is +6.16 (f172, rock uncover = previously dark rock pixels, as the triage said).
- Evidence: `evidence/hotspot-f{041,043,172}-r3-vs-candidate-x6.png`. Visually clean at ×6 (f041). No chopped ring was seen in those three crops; other frames were not inspected.
- These are PNG composites only. The decoded-video pass is still missing.

## 5 Reproducibility — MET
- `masks/` (fungi, rocks desktop+phone, P1) and `plates/` hold 21 files, md5-hashed in `asset-manifest.json`, together with the transforms, E1 site and wisp parameters.
- Note: `masks-r2/` and `clean-plates-r2/` stay empty (r2 artefacts are unchanged). The masks now live here.

## Resume (PYTHONDONTWRITEBYTECODE=1 first)
`python isolated-r3/build-isolated-r3.py assets roots orb wisps hotspot clips`
Run it from `output/env-cave-life-20260929/`. The clip frames are cached in `isolated-r3/frames/`.

## Still open / not verified
- Decoded MP4 hotspot, lanes and flash for the composed candidate.
- Phone/crop red flash.
- A composed 5 s or 24 s render with these fixes (not authorised).
- Live playback.
- 1:1 readability of the wisps.
- The orb metric's floor.
- fB has only 4 stem seeds.
- Per-stem lag measured on emitted frames (model field only).
