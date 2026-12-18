# BUILD-LOG-R2 — motion preview fix round (codotty, claude-opus-5-5)
Started 2026-09-29T00:40Z. Inputs: verify-verotty/VERDICT.md (FAIL, 2 MAJOR encode), judge-aliveness/JUDGEMENT.md (aliveness 1/5), ORCHESTRATOR-RULINGS-M1.md (M-R1..M-R4).
r1 kept (video/, build/, frames/, MOTION-PREVIEW.html). r2 writes build-r2/, video-r2/, img-r2/, frames-r2/, BUILD-LOG-R2.md, MOTION-PREVIEW-R2.html.
## Start md5
546b89d6c02bd12c95f62058bf3257a5 *js/xlplay.js
a22e946b82a50fdab16510217fd0b4f9 *js/boardxl.js
b1d51d8b7d3be695056cda058806c7c5 *js/boardxl-map.js
- stop flags at start: none
## Stages
- deleted output/env-light-20260928/__pycache__/build-light-compare-r3.cpython-310.pyc (my r1 import side effect; folder kept: it still holds the r1/r2 .pyc written during the light rounds, inside that round's own work folder). Deleted my own output/env-motion-20260929/__pycache__/.
### stage setup — DONE (per-pool axis/wave/period table in build-r2/setup.json)
- probe (pool subset, float): {"band_0.5_3Hz_screen_pct": 0.85, "area_250ms_pct": 1.034, "pool_mean_abs_dL_1s": 1.47, "pool_mean_abs_dL_3s": 2.74, "hot_peak_float": 0.6}
### stage setup — DONE (per-pool axis/wave/period table in build-r2/setup.json)
- probe (pool subset, float): {"band_0.5_3Hz_screen_pct": 1.003, "area_250ms_pct": 1.171, "pool_mean_abs_dL_1s": 1.55, "pool_mean_abs_dL_3s": 2.89, "hot_peak_float": 0.6}
- frames-r2 desktop: 720 x 2 (full + reduced)
- encode-r2: -c:v libx264 -preset slow -crf 10 -g 720 -keyint_min 720 -sc_threshold 0 -bf 2 -vf scale=out_color_matrix=bt709:out_range=tv,format=yuv420p -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -profile:v high -movflags +faststart
- frames-r2 phone: 720 x 2 (full + reduced)
- encode-r2: -c:v libx264 -preset slow -crf 10 -g 720 -keyint_min 720 -sc_threshold 0 -bf 2 -vf scale=out_color_matrix=bt709:out_range=tv,format=yuv420p -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -profile:v high -movflags +faststart
### stage gates — DONE: png laws True / controls fail True; mp4 laws None / controls fail None; function-level controls fail False
- probe D 2.75 -> 3.0: band 0.5-3 Hz 1.00 % of screen, area(250 ms) 1.17 %, pool mean |dL| 1 s 1.55 / 3 s 2.89 (r1 decoded 1.0 / 1.7).
- first r2 render + PNG gates: laws pass, but (a) broad-wave phase speed could reach 15 px/s (lam 60 at P 4 s) -> periods bumped so every
  travelling pattern <= 10 px/s; (b) sparks averaged +15.4 L* vs surround -> spark +26 / core r 3 px, bubble pop +22 / r 2.4 px (still capped
  at the pool's brightest still L*); (c) the speed instrument (phase correlation of whole-pool D) read 0.6 px/s - it locks on static texture;
  replaced by block matching of L* (see gates); (d) the reduced-video step metric included cast + pellets -> codec pops now measured as
  decoded-minus-PNG error steps in decodecheck.
- colour drift: loop-mean pool C* -1.05 (r1 -0.7). Sources measured: broad wave alone -0.64, vein warp alone -0.56 (chroma clipped at the
  sRGB edge when L* moves). Tried: pulling out-of-gamut targets toward the still colour -> dC -0.45 but 44 % of pool pixels hit the gamut edge
  and the visible motion fell ~35 % (|dL| over 3 s 2.89 -> 1.87). NOT cheap -> kept the chroma clip; the drift is ~0.3 dE00, never more saturated.
- frames re-rendered after these changes (old r2 chunks deleted).
### stage setup — DONE (per-pool axis/wave/period table in build-r2/setup.json)
- frames-r2 desktop: 720 x 2 (full + reduced)
- encode-r2: -c:v libx264 -preset slow -crf 10 -g 720 -keyint_min 720 -sc_threshold 0 -bf 2 -vf scale=out_color_matrix=bt709:out_range=tv,format=yuv420p -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -profile:v high -movflags +faststart
### stage gates — DONE: png laws True / controls fail True; mp4 laws False / controls fail True; function-level controls fail True
- frames-r2 phone: 720 x 2 (full + reduced)
- decoded-MP4 gates (crf 10) FAILED on lanes (max 9.4 L*: codec noise round the MOVING CAST, which full and reduced encode differently) and on
  hotspots (max 5.2, p99 2.0). Diagnosis with the cast masked out: crf 10 lane 3.32 / hotspot max 2.65 p99 1.37; crf 4 3.12 / 2.50 / 1.17;
  crf 1 1.93 / 2.87 / 1.11 (sizes 4.9 / 10.3 / 13.5 MB). The hotspot residue is 4:2:0 chroma sharing with the moving lava right next to it.
  Fix: a 3 px quiet zone round every hotspot (no vein flow, hotspot-sized swell) + crf 2. The lane/hotspot gates now mask the cast
  (static figures' alpha + the movers' box + 8 px) - the cast is gameplay, identical in full and reduced, only its codec noise differs.
### stage setup — DONE (per-pool axis/wave/period table in build-r2/setup.json)
- probe (pool subset, float): {"band_0.5_3Hz_screen_pct": 0.917, "area_250ms_pct": 1.016, "pool_mean_abs_dL_1s": 1.4, "pool_mean_abs_dL_3s": 2.65, "hot_peak_float": 0.6}
- frames-r2 desktop: 720 x 2 (full + reduced)
- encode-r2: -c:v libx264 -preset slow -crf 2 -g 720 -keyint_min 720 -sc_threshold 0 -bf 2 -vf scale=out_color_matrix=bt709:out_range=tv,format=yuv420p -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -profile:v high -movflags +faststart
- frames-r2 phone: 720 x 2 (full + reduced)
### stage gates — DONE: png laws True / controls fail True; mp4 laws False / controls fail True; function-level controls fail True
- crf 2 + quiet zone: MP4 lane max 2.94 (pass), hotspot max 1.91 / p99 1.48 (fail); PNG hotspot +0.716. -> hotspots + ring now fully still (swell 0); gates also report the codec floor (decoded reduced vs PNG on the same pixels). Frames re-rendered.
- frames-r2 desktop: 720 x 2 (full + reduced)
- encode-r2: -c:v libx264 -preset slow -crf 2 -g 720 -keyint_min 720 -sc_threshold 0 -bf 2 -vf scale=out_color_matrix=bt709:out_range=tv,format=yuv420p -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -profile:v high -movflags +faststart
- frames-r2 phone: 720 x 2 (full + reduced)
### stage gates — DONE: png laws True / controls fail True; mp4 laws False / controls fail True; function-level controls fail True
- encode-r2: -c:v libx264 -preset slow -crf 1 -g 720 -keyint_min 720 -sc_threshold 0 -bf 2 -vf scale=out_color_matrix=bt709:out_range=tv,format=yuv420p -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -profile:v high -movflags +faststart
### stage gates — DONE: png laws True / controls fail True; mp4 laws True / controls fail True; function-level controls fail True
### stage decodecheck — DONE: max median dE00 (decoded + Chrome vs PNG) 0.859 -> pass True
- inspect-r2: 3x pool + pass clips, and pool-r1-vs-r2-1x.mp4 (left r1 as the user saw it = decoded r1 MP4, right r2 PNG source)
- encode-r2: -c:v libx264 -preset slow -crf 1 -g 720 -keyint_min 720 -sc_threshold 0 -bf 2 -vf scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -profile:v high -movflags +faststart
- inspect-r2: 3x pool + pass clips, and pool-r1-vs-r2-1x.mp4 (left r1 as the user saw it = decoded r1 MP4, right r2 PNG source)
### stage gates — DONE: png laws True / controls fail True; mp4 laws True / controls fail True; function-level controls fail True
### stage decodecheck — DONE: max median dE00 (decoded + Chrome vs PNG) 0.859 -> pass True
- crf 1 re-encode: MP4 lane 2.64 (pass), hotspot 0.985 (pass, p99 0.47; static codec floor on those pixels: max 5.45 / p99 2.25). Primary/transfer tags were missing (scale filter dropped them) -> setparams added, all 7 videos re-encoded; ffprobe tv/bt709/bt709/bt709, 1 keyframe each.
- decodecheck: decoded (bt709) vs PNG max median dE00 0.86; Chrome screenshots vs PNG median 0.69-0.70; codec pops: max step of the reduced-video error 0.001 L* (wrap 0.001).
- disk: 354 GB free, nothing deleted; r1 desktop PNG frames kept (4 GB), r2 frames kept (frames-r2, 9 GB, re-creatable). build-r2/crf2 test encodes deleted (mine).

## End md5 — 2026-09-29T02:06Z
546b89d6c02bd12c95f62058bf3257a5 *js/xlplay.js
a22e946b82a50fdab16510217fd0b4f9 *js/boardxl.js
b1d51d8b7d3be695056cda058806c7c5 *js/boardxl-map.js
- xlplay.js -> UNCHANGED
- env-light r3 hot-*.npy untouched: 09-28_17:22
- env-light __pycache__: build-light-compare.cpython-310.pyc build-light-compare-r2.cpython-310.pyc 

## Output md5
    b7c5558a3cb8c19b6e6bc0fa0e6fbfa2 *MOTION-PREVIEW-R2.html
    12a025c227692179c6b66a8ecd6d9106 *build-motion-preview-r2.py
    f82c7e90eb76e27f6f0389077ab5a5da *tools/gates_r2.py
    e70dc92a44e611e3d3b01343ad1e6a61 *tools/decodecheck_r2.py
    aef6a064194aebc0fdfd42eacb258c01 *tools/make_html_r2.py
    32c981f65996d279a29fc1f8f970af8e *tools/browser_frame.mjs
    3fdf0c685e33af53cc037535c797379e *build-r2/chunk-desktop-0000.json
    c0c2a62d05fcae8cb2069941650efc7f *build-r2/chunk-desktop-0060.json
    e44bc377e35b98957792919115982f40 *build-r2/chunk-desktop-0120.json
    79ba05f8b7087432eb7e53dbfd92e1ed *build-r2/chunk-desktop-0180.json
    92d2c4203cadf99842bf0fcda1029f72 *build-r2/chunk-desktop-0240.json
    b3b281a87aedcf8410d411157ff615d8 *build-r2/chunk-desktop-0300.json
    982c41bd2cd963e3be95987ec4478a19 *build-r2/chunk-desktop-0360.json
    71b6ece9d2bfb839c694fb23a4bd3267 *build-r2/chunk-desktop-0420.json
    b878049f75911598badf40fa3457ebdd *build-r2/chunk-desktop-0480.json
    c379dc1069a11fca19e258fe4b11587e *build-r2/chunk-desktop-0540.json
    af1c761ac24a2365d57476a9d5311d2f *build-r2/chunk-desktop-0600.json
    d1e80ade91140f5766aa67e7cc5930b7 *build-r2/chunk-desktop-0660.json
    250fb6e6f083b3bfd65fcb1135f2c916 *build-r2/chunk-phone-0000.json
    01a198b44653d8e856e8b5f8923d1c93 *build-r2/chunk-phone-0060.json
    daafcfc5b38f99a14d077a3b5170f539 *build-r2/chunk-phone-0120.json
    ea2a0de0fee7653cb4e444912019eec3 *build-r2/chunk-phone-0180.json
    a3dc5741b516e109533fb06bc6d180fc *build-r2/chunk-phone-0240.json
    ed74557bb771ea66a39cd264ef0cf932 *build-r2/chunk-phone-0300.json
    aa319b41341544da19e2b86554ac69dc *build-r2/chunk-phone-0360.json
    c254c9efd1c78d55613c292b8f00d337 *build-r2/chunk-phone-0420.json
    391305bcab5f0247aa1ff66fa34eb727 *build-r2/chunk-phone-0480.json
    4b36fc114a72818d15111afe0706e540 *build-r2/chunk-phone-0540.json
    53421ebe65d76b9e892cba28cded5ebf *build-r2/chunk-phone-0600.json
    c9ab3fd999bbf7690113ac5471c7462f *build-r2/chunk-phone-0660.json
    7622328ce74164bed74bb9c3be4c22e4 *build-r2/decodecheck.json
    1dfb71eb04293fc9fee58b983ef80ee4 *build-r2/gates.json
    567989acac1c8c32d422d7fc68d8443a *build-r2/probe.json
    8943aa9071dd45c2105b1393b4aa09c1 *build-r2/setup.json
    a57d40c9baa35a63e99a3d1dc4769b3b *video-r2/desktop-full.mp4
    e4a2ae2ed6a5b533ec535f43eef465b3 *video-r2/desktop-reduced.mp4
    226b27efff6d2d3c2316cd931218e763 *video-r2/inspect-pass-3x.mp4
    6aae243a993e547438960fb0dfec419a *video-r2/inspect-pool-3x.mp4
    be7c4ef8a7293255bd37e8a506cc7778 *video-r2/phone-full.mp4
    3b0749b851f69939cd9682f397faede2 *video-r2/phone-reduced.mp4
    48a3f824de384d10e1cc9406e875714c *video-r2/pool-r1-vs-r2-1x.mp4
    f708bbbbc6356d859d43bb6f549d9f7d *img-r2/ev0-1x.png
    3b8740e0d1edfeed475177db41ae78b9 *img-r2/ev0-4x.png
    31fd9f073f10af7d8d52e6a6dcceb970 *img-r2/ev1-1x.png
    82eafc67a818d9e74e3dac5ba01f466f *img-r2/ev1-4x.png
    bb4edce64901c6ce929c77aa4c21d5ea *img-r2/ev2-1x.png
    d56e5d06ac2429ac328869edf53e9fbe *img-r2/ev2-4x.png
    16fd456546c3abde17b4da905a678e02 *img-r2/ev3-1x.png
    cc2e6fccdcda3e8f068a6e69a59c0629 *img-r2/ev3-4x.png
