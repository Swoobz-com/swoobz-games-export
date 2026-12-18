# Stage B repair r2 — build log (codotty)
Model: session runtime reports claude-opus-5-5[1m] (environment string; no separate attestation). Jev repair routing: codotty .99 / opus .99 conf .98 (jev-proof-repair-response.json).
- 14:44 start. Game md5: 546b89d6… a22e946b… b1d51d8b… (match brief). STOP/QUIET markers: none.
- Read STAGE-B-REPAIR.md, verify-proof/VERDICT.md, judge-proof/JUDGEMENT.md. Accepted: my r1 tracker/cross-correlation numbers (spark rise, cap lag) were instrument errors; the r1 hotspot check excluded its own layers.
- 14:44 note: I briefly created+moved a stamp file through r1 build/ (its directory mtime changed; no r1 file content touched).
- 14:48 site: E1 [1126.0, 363.0] -> [1149, 411] (53.2 px), margins {'hot': 1.71, 'walk': 23.12, 'nonpool_incl_boulders': 3.47, 'actor_all_720': 13.27, 'ring_hot': 2.21, 'ring_nonpool': 1.67}, phone-visible True, 1364 feasible candidates
- 14:49 site DONE (build-r2/e1-site.json). STOP check before poses: none
- 14:49 poses DONE: proof/extremes.png + proof/stills/ (1x and zoomed; source, naked plate, poses, unrepaired controls); build/poses.json
- 14:49 poses r2 DONE: proof-r2/extremes.png, stills/, rock-*-source-r1-r2-underplate-x6.png, f*-source-r1-r2-extremes-x4.png
- 14:50 poses DONE: proof/extremes.png + proof/stills/ (1x and zoomed; source, naked plate, poses, unrepaired controls); build/poses.json
- 14:50 poses r2 DONE: proof-r2/extremes.png, stills/, rock-*-source-r1-r2-underplate-x6.png, f*-source-r1-r2-extremes-x4.png
- 14:50 poses DONE: proof/extremes.png + proof/stills/ (1x and zoomed; source, naked plate, poses, unrepaired controls); build/poses.json
- 14:50 poses r2 DONE: proof-r2/extremes.png, stills/, rock-*-source-r1-r2-underplate-x6.png, f*-source-r1-r2-extremes-x4.png
- 14:50 poses r2 viewed (rock R-c r1/r2/underplate x6, fE r1/r2 extremes x4). Fixes inside this pass before any frame: rock plate inpainted from lava only (satellite stone marked unknown), fB stems seeded from the row with most separate stem runs, fE tendrils normalised by their own length, per-stem phase spread 1.6 rad. STOP check before frames: none
- 14:54 steam viewed mid-render: puffs at a0 0.34 in the dark median colour read as faint haze (mean alpha 0.14 vs bake 0.69). Set a0 0.70, width growth 0.18/0.11 px per px of height, colour = 80th percentile of the bake's unmixed colour (mean alpha 0.33). Desktop frames will be re-rendered after the running pass (phone frames unaffected: P1 is not in the phone camera).
- 14:54 frames-r2 desktop: 300 frames + reduced
- 14:58 frames-r2 phone: 300 frames
- 14:58 phone frames done; r2 desktop chunks/frames deleted for the steam change; STOP check: none. Re-render desktop.
- 15:02 frames-r2 desktop: 300 frames + reduced
- 15:02 poses DONE: proof/extremes.png + proof/stills/ (1x and zoomed; source, naked plate, poses, unrepaired controls); build/poses.json
- 15:02 poses r2 DONE: proof-r2/extremes.png, stills/, rock-*-source-r1-r2-underplate-x6.png, f*-source-r1-r2-extremes-x4.png
- 15:02 desktop frames + poses r2 done; STOP check before encode: none
- 15:02 encode: -c:v libx264 -preset slow -crf 1 -x264-params aq-mode=0:psy-rd=0.0,0.0 -g 720 -keyint_min 720 -sc_threshold 0 -bf 2 -vf scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -profile:v high -movflags +faststart
- 15:03 encode r2 done (6 MP4). STOP check before checks: none
- 15:33 checks r2 DONE: build-r2/proof-checks-r2.json (1801 s)
- 15:34 checks pass 1 (build-r2/checks-pass1/) found in MY r2: (a) the opaque-rock exclusion used the whole moved sprite incl. the carried lit ring, hiding +16.5 L* hotspot raises (guard skipped them); (b) steam puffs overlapped into a near-static column (feature rise -0.26 px/s vs r1 -3.4). Fix in the same pass: exclusion = moved rock BODY only (guard now clamps the carried ring on hotspots, counted); steam spawn 800 ms, a0 0.80, higher texture contrast. Checks sped up (Lab only on sampled px). Frames/videos re-rendered. STOP check: none.
- 15:42 frames-r2 desktop: 300 frames + reduced
- 15:49 frames-r2 phone: 300 frames
- 15:49 poses DONE: proof/extremes.png + proof/stills/ (1x and zoomed; source, naked plate, poses, unrepaired controls); build/poses.json
- 15:49 poses r2 DONE: proof-r2/extremes.png, stills/, rock-*-source-r1-r2-underplate-x6.png, f*-source-r1-r2-extremes-x4.png
- 15:51 encode: -c:v libx264 -preset slow -crf 1 -x264-params aq-mode=0:psy-rd=0.0,0.0 -g 720 -keyint_min 720 -sc_threshold 0 -bf 2 -vf scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -profile:v high -movflags +faststart
- 15:55 frames/poses/encode r2-final done; checks running. STOP check: 0 markers
- 15:58 checks r2 DONE: build-r2/proof-checks-r2.json (385 s)
- 15:59 browser playback (headless Chrome, fixed-crop-5s.mp4, requestVideoFrameCallback + getVideoPlaybackQuality): rc 0, build-r2/browser-playback.json
- 16:00 checks r2-final DONE (build-r2/proof-checks-r2.json; pass-1 numbers kept in build-r2/checks-pass1/). Browser: headless Chrome (puppeteer-core, own profile, closed in finally) played proof-r2/fixed-crop-5s.mp4 once: 286 frame callbacks, 3 dropped of 300, max callback gap 33.8 ms (desktop headless, not a phone). Scope: no r1 file and no file outside this folder newer than the r2 start stamp; game md5 unchanged at end.

## r2 checkpoint (not a 24 s render)
1 hotspots  MET WITH A CAVEAT. The r1 reproduction fails as it should (+25.2 L*, 71 px). In r2 no hotspot px exceeds still+0.9 from a new layer (guard). Decoded: desktop max +5.08 (same as r3), px over +1 per frame 45 vs r3 41; phone 193 vs r3 186. The guard is ACTIVE on up to 24 px/frame (the carried lit rock ring, clamped by up to 15.6 L*). E1 moved 53 px to (1149,411): margin 1.71 px, not the requested 2 px; no site in the phone+crop view reaches 2 px.
2 rocks     VISUAL ONLY. The x6 crops (R-c 2717 ms, R-a 1000 ms) show no second rim, and the ring rides with the rock. The exposed-band metric is INCONCLUSIVE because the moving lava enters the feathered edge: r2 1.6/3.9/4.1 vs r1 2.9/6.4/7.1.
3 plants    PARTLY. Per-stem apex timing is differentiated, and emitted matches the model within 30-120 ms (fA spread 1002-1848 ms). REGRESSION: the fA root band now moves (max dL 18.2; fB 2.9; fE 0.0). The fE orb-rigidity metric is broken (0.0 for r1 and r2), so there is visual evidence only.
4 eruption  MET. The dome is lit, 4 distinct cores show on phone CSS decoded (>=3 cores in 54 frames, r1 44; >=4 in 32), and the desktop rise is 24-31 px.
5 steam     NOT PROVEN. Wisps are visible in stills, but IoU(1 s) is 0.81 and feature rise is -1.6 px/s against r1's -3.4. The motion-off control behaves correctly.
Resume: set PYTHONDONTWRITEBYTECODE=1; python build-cave-life-r2.py frames poses encode checks browser (finished chunks and MP4s are skipped).
