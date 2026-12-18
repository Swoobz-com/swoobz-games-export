# Stage B build log — cave-life 5 s prototype (codotty)

Model metadata: session runtime reports model id `claude-opus-5-5[1m]` (from the environment block of this agent session; no separate runtime attestation supplied by the orchestrator). Jev stage-b routing: codotty + opus p1.0/conf1.0 (jev-stage-b-response.json).

## 13:42 start
- Game md5 at start: xlplay.js 546b89d6c02bd12c95f62058bf3257a5, boardxl.js a22e946b82a50fdab16510217fd0b4f9, boardxl-map.js b1d51d8b7d3be695056cda058806c7c5 (all match BRIEF).
- STOP check: output/env-cave-life-20260929/STOP absent, ../env-motion-20260929/STOP absent, perf-s45 round20/QUIET-BOX-CONFIRMED.txt absent.
- 13:51 STOP check before setup: none present
- 13:51 setup DONE: masks/, clean-plates/, build/asset-manifest.json
- 13:55 setup v1 inspected at x4-x6 (build/inspect/sheet-*.png). Defects found BEFORE any render: (1) fungus alpha from C*/L* thresholds missed thin stems -> stems inside the inpaint hole would vanish at rest; (2) inpaint hole = dilated alpha erased nearby wall cracks; (3) R-c seam + satellite stone; (4) P1 wall plate kept a pink plume residual (would read as a doubled static plume).
- Correction (the one internal correction): plate hole = the cutout support only (plate == source elsewhere); alpha = max(threshold seed, |I - plate| / D) with exact unmixing F = plate + (I - plate) / a, so the rest pose reproduces the source exactly; R-c = largest boulder only (satellite stone stays fixed); P1 hole widened (ellipse 19 x 34 px, L* 11-20 ramp).
- 13:56 setup DONE: masks/, clean-plates/, build/asset-manifest.json
- 13:58 STOP check before setup v3 + poses: none
- 13:58 setup DONE: masks/, clean-plates/, build/asset-manifest.json
- 13:58 poses DONE: proof/extremes.png + proof/stills/ (1x and zoomed; source, naked plate, poses, unrepaired controls); build/poses.json
- 13:58 poses v1 viewed (proof/extremes.png): cutouts complete incl. stems, plates clean at 1:1 x4, rocks keep paint/shadow; E1 sparks visible at x4. Cleanliness threshold metric corrected (rock alpha includes the dark rim, so uncovered = source silhouette with moved alpha < 0.5). STOP check before frames: none.
- 14:02 frames desktop: 300 frames (clock 0-4983 ms) + reduced
- 14:02 desktop frames done (300 full + 300 reduced, 3m40s); STOP check before phone frames: none
- 14:06 frames phone: 300 frames (clock 0-4983 ms)
- 14:07 phone frames done (4m22s); STOP check before encode: none
- 14:07 encode: -c:v libx264 -preset slow -crf 1 -x264-params aq-mode=0:psy-rd=0.0,0.0 -g 720 -keyint_min 720 -sc_threshold 0 -bf 2 -vf scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -profile:v high -movflags +faststart
- 14:09 encode done (5 MP4 in proof/); STOP check before poses-rerun + checks: none
- 14:09 poses DONE: proof/extremes.png + proof/stills/ (1x and zoomed; source, naked plate, poses, unrepaired controls); build/poses.json
- 14:15 checks DONE: build/proof-checks.json (247 s)
- 14:16 checks pass 1 DONE (build/proof-checks.json); ambiguous items -> addenda stage (lane metric vs codec baseline, plume travel by dense flow, eruption on hotspots, flash within new-layer px). STOP check: none
- 14:26 addenda DONE (5m20s). Scope check: no file outside output/env-cave-life-20260929/ newer than the start stamp (find over the whole game folder), no __pycache__ created. Game md5 at end: xlplay 546b89d6..., boardxl a22e946b..., boardxl-map b1d51d8b... (unchanged).

## Stage B result (checkpoint for orchestrator inspection; NOT a 24 s preview)
Deliverables: proof/desktop-5s.mp4, phone-5s.mp4, fixed-crop-5s.mp4 (labelled, 390 CSS px wide), reduced-5s.mp4, current-vs-new-pool-or-site.mp4 (1:1, left = approved r3 PNG frames), proof/extremes.png, proof/stills/ (1x + zoomed: source, naked plate, poses, unrepaired controls, E1 growth..end desktop+phone, P1 t0..1800), masks/, clean-plates/, build/asset-manifest.json, build/poses.json, build/proof-checks.json (+ addenda).
Verified from emitted pixels: identity with r3 outside new layers <= 1 LSB over 300 frames; reduced == r3 reduced (0 diff), board static at two clocks outside cast+pellets (0 px); roots 0.0 dL*, caps move 3.4-4.3 px range; motion-OFF controls fail (0 px); unrepaired-plate controls fail (r 0.63-1.13) vs repaired r 0.12-0.27 (fungi); rock centroid bob 2.7 px (R-a, R-c) / 0.94 (R-b, 12 s period partial); E1 4 simultaneous spark blobs, slowing, fading, actor clearance 42.7 px, lane margin 34.8 px; P1 dense-flow rise -2.4 px/s (static control 0.0); hotspot peak (decoded, outside cast/new layers) 0.236 L*; lane full-vs-reduced decoded 1.73 max (r3 same frames 1.92); flash below area allowance.
OPEN DEFECTS (not fixed: the one internal correction was spent on the plates):
  1. E1 burst ring + spark glow reach up to 27 hotspot pixels (max 15 L*); the placement's +-3 px clearance ignored the 6 px glow/AA footprint. Proposed fix: move E1 <= 4 px away from the hotspot set or shrink glow_sigma, then re-check.
  2. Spark tracking recovers only 1.8-15 px of the ~21-30 px authored rise (blobs fade below 3 dL* / merge); rise at 1:1 reads small - visual judgement needed.
  3. Rock uncovered-pixel counts are 0-5 px (sub-2 px motion, soft alpha): numeric seam test unreliable for rocks; see stills. Rock axis-angle ranges (4.9-11.8 deg) are noisy estimates, not the tilt.
  4. Cap-lag measurement unreliable over partial periods (fA 450 ms vs model 134; fE 0 vs 318; fB 167 vs 191).
  5. P1 wall plate keeps a faint diffuse pink glow where the plume sat (inpaint from a lit boundary); P2 not built; R-c edge bubble and E2 not in the 5 s proof.
Not verified: real-phone playback/perf, phone-viewport flash, playback watched in a player (only decoded frames inspected), artistic quality.
Resume: set PYTHONDONTWRITEBYTECODE=1; python build-cave-life.py setup poses frames encode checks addenda (finished chunks and existing MP4s are skipped; delete build/chunks/* and proof/*.mp4 to re-render).

## 14:43 repair round requested (STAGE-B-REPAIR.md). All r2 work is logged in BUILD-LOG-R2.md; r1 files/outputs are left untouched from here on.
