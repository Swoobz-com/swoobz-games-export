# Living cave: direction and feasibility (stage A), motion-director, 2026-09-29
Scope: direction only. Nothing rendered, no game or prior-output files changed. Numbers and ROIs are in `placement.json`; the map is `annotated-board.png`.
Source still: `env-light-20260928/img-r3/board-desktop-C.png` (1568x846) and `board-phone-C.png` (1170x1641). Masks: `build-r3/masks-{view}.npz`.
Game md5 before and after this pass: xlplay 546b89d6…, boardxl a22e946b…, boardxl-map b1d51d8b… (unchanged). No STOP or quiet marker found at the start or end.
Model: the runtime reports claude-opus-5-5[1m]. Jev routing is in `../jev-response.json` (direction = opus, p .81, conf .75).

## 1. What moves (the user's GO overrides older doctrine; see section 7)
| id | layer | ROI (desktop px) | motion | period / timing |
|---|---|---|---|---|
| fA | stalked mushrooms on the back ledge | 398,40-472,92; root row y 86 | root fixed, stems bend, caps follow with a lag | 4.8 s, tip 2.4 px |
| fB | stalked mushrooms in front of plume P1 | 1288,78-1350,148; root y 142 | same, different phase | 6.0 s, tip 2.8 px |
| fE | orb stack plus tendrils, left wall | 28,532-145,670; roots along y 650-665 | spine bends; the orbs ride the spine as rigid caps; each tendril bends on its own | 8.0 s, tip 3.2 px |
| R-a | boulder #3, pool 23 (visible on phone) | 1138,421-1155,438 | bobs 1.4 px, tilts ±3°, tilt leads the bob by 90° | 8.0 s |
| R-b | boulder #2, pool 18 (visible on phone) | 994,290-1010,301 | bobs 1.2 px, tilts ±3.5° | 12.0 s |
| R-c | boulders #10 and #11 as one raft | 286,645-332,689 | bobs 1.6 px, tilts ±2°; edge bubble at 5.2 s and 17.2 s | 6.0 s |
| E1 | eruption site in pool 23 (visible on phone) | (1126,363); 46 px of clear lava straight up | swell, burst, 4 then 3 sparks | t0 2.4 s and 13.3 s |
| E2 | eruption site in pool 20 | (786,298); 59 px of clear lava straight up | swell, burst, 5 then 6 sparks | t0 7.6 s and 18.9 s |
| P1 | baked wall steam behind fB | 1318,40-1350,96; vent (1330,94) | curls upward along a flow map | rises 7 px/s, 3 s flow cycle, sway 1.5 px over 8 s |
| P2 | baked wall steam from the top vent | 528,40-568,96; vent (545,94) | animated above y 96 only; the tail that reaches the lane stays baked | rises 6 px/s, sway 1.2 px over 12 s |

**Why the rocks count as detached.** The boulders mask is the set of holes inside the painted pool (`env-light-20260928/build-light-compare-r2.py:130`). For every chosen component, a 3 px ring around it is 100 % painted lava, and the nearest walkable pixel is ≥ 25 px away. The touching twins #4 and #5, all walls, all lanes and all other stones stay still.

**Left still:** fC and fD are soft blobs with no readable stem. pl2 at (1190,310) is REJECTED because the baked smoke lies on lanes and pellets (2 533 route px and 871 pellet px). Animating it would break the hard rule that lanes stay still.

All periods divide 24 s, so the file loops and no event crosses the wrap. The cast and the r3 pellet refill loop (12 s each) play twice, unchanged. The page labels this.

## 2. Anchored motion model (every layer is a pure function of clockMs, so it can be rebuilt one frame at a time)
- **Rooted bend.** Backward warp of a premultiplied RGBA sprite (use `R.premul_resize`/`R2.cast_pass` conventions): `dx(y) = A·s²·sin(ωt + φ + φ_stem − λ·s)`, where `s = (y_root − y)/h` and s is clamped to 0..1.
  - The root row has dx = 0 exactly.
  - λ (the top lag, 0.35-0.5 rad) delays the caps behind the stems.
  - A small vertical term `dy = −dx²/(2h)` keeps stem length.
  - Each stem gets its own pivot, found from the mask's bottom pixel per connected stem.
  - Caps move rigidly with their stem tip, with no squash.
- **Rock.** Rigid rotation about the silhouette centroid plus a vertical offset, sub-pixel with a bicubic premultiplied resample.
  - Contact cue: a lava-lip ring 1.2 px wide on the moved silhouette. Its L* lift is +6 × max(0, −bob), so the lip brightens as the rock sinks.
  - The lift is capped at the still maximum L* within 6 px of that rock.
- **Plume.** Build de-smoked wall B (section 3) and alpha α.
  - Render `I = B·(1 − α') + S·α'`, where α' is α advected upward by a two-phase flow map (phases 0.5 apart, triangular weights, 3 s cycle).
  - Displacement is 0 at the vent and grows with height. Sway is a slow lateral sine that grows with height. α' stays ≤ 0.35.
- **Eruption** (ms from t0):

| window | what happens |
|---|---|
| swell 0-900 | dome r 0.8→3.5 px: dark rim −10 L*, dome +6 L* |
| tension 900-1050 | ±0.3 px wobble |
| burst 1050-1170 | ring expands 3.5→6 px with a +18 L* lift that fades |
| crust settle 1170-1570 | the surface calms |
| sparks | launch from 1050, staggered 35 ms, each lives 1100-1400 ms; total event ≤ 2 700 |

  - Spark path: `x = v0·sin a·q`, `y = −v0·cos a·q`, with `q = (1 − e^(−kt))/k` and k = 2.3/s. That gives a rise of 25-37 px that visibly slows toward the top.
  - Core σ 0.8 px desktop (×3.2157 on phone). Colour cools yellow 75° → orange 50° → red 35°.
  - Brightness holds full to 45 % of life, then eases to 0. No trails.
  - Checked on the still: 200 samples per path over 1.4 s, with a ±3 px window. 0 samples touch walk, pellet, hotspot or non-pool pixels (`annotated-board.png`, yellow).

## 3. Clean underplates (the main feasibility risk)
cv2 4.13 and skimage 0.25 are available locally.
- **Fungi.** Soft alpha is `smoothstep(25,55,C*)·[L*>30]`, kept only on connected parts ≥ 6 px inside the ROI.
  - The hole is the alpha region dilated by the maximum displacement + 2 px (fA 5 px, fB 5 px, fE 6 px).
  - Fill: `cv2.inpaint` (Telea), then re-grain with the high-pass of a donor wall strip offset horizontally by the hole width, because the wall streaks run vertically or diagonally.
  - The soft far glow on the wall stays in the plate as static light, since the light source moves ≤ 3 px.
  - fA hard limit: the ledge is 3 px from the board edge, so the hole and the warp must stay at y ≤ 88.
- **Rocks.** Hole = the boulder dilated by 3 px. Fill with `cv2.inpaint` from the surrounding lava.
  - Exposed pixels are ≤ 2 px slivers. They stay at their fill value (no ambient warp), and the fill L* is capped at the ring median.
- **Plumes.** B = inpaint of the plume mask, then restore the painted diagonal highlight streaks (P1) from the original by taking a per-pixel max along the streak mask.
  - `α = clip(((I − B)·(S − B))/|S − B|², 0, 0.8)`, where S is the median colour of the plume core.
  - Check: B must match the wall statistics in a 20 px band next to the plume, with a median ΔE00 ≤ 3.
  - Fallback if B fails: keep the baked plume and add only a thin advected wisp on top at α ≤ 0.2, and report it as the fallback.
- **Must-fail controls:**
  - (a) Motion OFF: the visibility check must fail.
  - (b) Unrepaired plate, meaning the original still under the moved sprite: the double-silhouette check must fail at the extreme pose.
  - (c) A plume with α' = α (not advected): the plume-travel check must fail.

## 4. Draw order and occlusion
lava ambient (r3 unchanged) → rock underplate → rocks and contact lip → eruption → wall underplates → plumes → fungi (fB covers P1) → cast shadow, ring and sprites (r1 `composite`, `build-motion-preview.py:443`).
- The cast always draws on top. If a cast mask plus 6 px comes within 3 tiles of E1 during [t0, t0 + 2 700], shift that t0 by up to ±1 500 ms and log the shift.
- Occlusion masks per frame: the moving-layer union, the spark cores, and the cast. The gates use them to separate legitimate occlusion from ambient change.

## 5. Crops and deliverable views
- **Phone camera** (focus 42,6 = the existing phone view): contains R-a, R-b, E1 and the thief. It has NO rooted group and NO animated plume.
- **Desktop fixed preview crop** 1000,40-1390,440 (390x400 at 1:1 desktop px): fB, P1, R-a, R-b, E1, the thief corner (55,1) and route (49,9-14). It must be labelled "fixed preview crop, not a follow camera, desktop pixel scale".
- **Detail crops** (placement.json → crops.details_desktop): extreme poses at ×4, taken from decoded video, not PNG.
- **Comparator:** old = r3 frames (12 s played twice) against new, with the same cast frames. Reduced motion (RM): all new layers at rest = the still pixels, byte for byte. There are no eruptions, no plume travel and no crossfade.

## 6. Maker entry points (stage B)
- **New file** `output/env-cave-life-20260929/build-cave-life.py`.
  - Run with `PYTHONDONTWRITEBYTECODE=1`, because r1 imports `build-light-compare-r3.py` before it sets `dont_write_bytecode` (`build-motion-preview.py:43-50`).
  - Load r3 through importlib exactly as r3 loads r2 (`build-motion-preview-r3.py:23-30`).
  - Read the caches `phases-r3.json` and `pellet-schedule-r3.json` from `env-motion-20260929/build-r3/` without writing to them. Then point `B2.BUILD/FRAMES/VIDEO/IMGD/LOG` at cave-life dirs. Caution: `build_pools3` and `refill_schedule` write to BUILD when a cache is missing (`:101`, `:246`).
  - Hook: wrap `Ambient2.frame` (the board) to add the section 4 layers before `composite`, then extend NF to 1 440. Reuse the r3 encode args (`:32-35`) and `stop_check` per frame.
- **Stages:** setup (masks, plates, hashes) → poses (the extremes of every layer) → proof (5 s: E1 event #1 plus fA bend, both views) → STOP for inspection at game size → frames (chunks of 60, resumable) → encode → gates → decodecheck → html.

## 7. Conflict rulings needed before tuning (old gates that no longer fit)
1. **Spark caps are superseded by the user.** Affected: r1 `SPK` (`build-motion-preview.py:190`: one dot, 380 ms, alpha ≤ 0.35, 3 px rise), r2 `SPK2` (`build-motion-preview-r2.py:50`), and the pool-max cap (`build-motion-preview-r3.py:167-168`; gate `tools/gates_r2.py:200,224`). E2's pool maximum is only L* 64.1 against a surround of 49, so a pool-max cap turns the sparks into an invisible glint. Proposal: spark core L* = min(surround + 28, 80). 80 is below the board's hotspot p99 of 80.3, and sparks never enter the hotspot set.
2. **Speed gate.** `gates_r2.py:151-162` block-matches pool L*, so sparks moving 25-37 px in about 0.6 s will fail it. Exclude the spark-core mask from that gate and gate sparks on their own: 3-6 per event, upward, slowing, fading, off walk and characters.
3. **Flash.** `tools/gates.py:37-39` counts flashes per pixel without WCAG's area threshold. Report both the legacy count and the correct area-thresholded general-flash result: a combined area > 25 % of any 10° field, i.e. about 341x256 px at 1024x768 scaling. A spark is not a flash.
4. **Hotspot.** The MP4 hotspot peak of 0.778 L* leaves 0.22 L* under the +1 L* cap (`gates_r2.py:126`). Pixels covered or uncovered by a moving rock count as occlusion and are excluded via the rock-union mask + 1 px. That area gets its own gate: never above the still maximum within 6 px of the rock.
5. **Doctrine.** "≤ 1 named ambient per scene" and "sparkle only on a win" from the motion-director doctrine are overruled by the user's GO of 2026-09-29 for this environment. The overrule is recorded, not silently dropped.
6. **Phone.** No phone-resolution source exists for fA, fB, fE, P1 or P2. They sit outside the captured phone camera, which covers desktop x 858-1222 and y 0-510. Showing them phone-sized means either an upscaled desktop render (soft, must be labelled) or a new game capture (gameplay and camera work, out of scope). Proposal: phone view + desktop fixed crop as in section 5.
7. **Headroom.** The existing area-in-motion is 1.04 % (PNG) and 1.92 % (MP4) against the 4 % cap. My estimate of what the new layers add is < 0.7 %; this is guessed, not measured. The band and pulse gates should stay green because the new motion is small and out of phase.

## 8. Not done in this pass
No masks, plates, poses or proof were made. Thief proximity to E1 at t0 was NOT checked against the cast timeline. P1 streak restoration and B quality are unproven. fE multi-root pivots still need per-tendril extraction. The real-phone look is unknown.
