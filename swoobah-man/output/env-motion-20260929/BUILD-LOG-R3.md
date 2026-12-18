# BUILD-LOG-R3 — motion preview last narrow round (codotty, claude-opus-5-5)
Started 2026-09-29T02:18Z. Inputs: verify-verotty-r2 (PASS, 3 minors), judge-aliveness-r2 (3/5, show after one fix), rulings M-R3b + M-R5.
r1/r2 kept. r3 writes build-r3/, video-r3/, frames-r3/, img-r3/, BUILD-LOG-R3.md, MOTION-PREVIEW-R3.html.
## Start md5
546b89d6c02bd12c95f62058bf3257a5 *js/xlplay.js
a22e946b82a50fdab16510217fd0b4f9 *js/boardxl.js
b1d51d8b7d3be695056cda058806c7c5 *js/boardxl-map.js
- stop flags at start: none
## Stages
### stage setup — DONE: M-R5 {"iter": 3, "moved": [36, "ph1", 0.618], "worst_corr": 0.837, "pair": [39, 17], "coherence": 0.315}; pellets fade 317 ms, min start gap 150 ms, min thief distance during a fade 4.53 tiles
- frames-r2 desktop: 720 x 2 (full + reduced)
- encode-r2: -c:v libx264 -preset slow -crf 1 -g 720 -keyint_min 720 -sc_threshold 0 -bf 2 -vf scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -profile:v high -movflags +faststart
### stage gates — DONE: png laws True / controls fail True; mp4 laws False / controls fail True; function-level controls fail True
- setup: M-R5 worst pair of the 20 largest pools 0.956 -> 0.837 in 3 golden-ratio phase moves (coherence 0.44 -> 0.315); pellet refill
  schedule: 52 dots, 320 ms fade each, min start gap 150 ms, min thief distance during a fade 4.53 tiles (build-r3/pellet-schedule-r3.json).
- first r3 MP4 gates: hotspot 1.035 L* (> 1; PNG 0.00, pure codec noise). Tested: crf 0.5 = lossless (not High profile), -tune film 1.08,
  aq-mode=0 + psy-rd=0 -> 0.778 hotspot / 2.36 lane at 13.4 MB. Adopted for all r3 videos (keyframes, crf 1 and BT.709 tags unchanged).
- frames-r2 phone: 720 x 2 (full + reduced)
- encode-r2: -c:v libx264 -preset slow -crf 1 -x264-params aq-mode=0:psy-rd=0.0,0.0 -g 720 -keyint_min 720 -sc_threshold 0 -bf 2 -vf scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -profile:v high -movflags +faststart
### stage gates — DONE: png laws True / controls fail True; mp4 laws True / controls fail True; function-level controls fail True
### stage decodecheck — DONE: max median dE00 (decoded + Chrome vs PNG) 0.861 -> pass True
- inspect-r2: 3x pool + pass clips, and pool-r1-vs-r2-1x.mp4 (left r1 as the user saw it = decoded r1 MP4, right r2 PNG source)
- final r3: PNG + MP4 laws pass, all controls fail (PNG, MP4, function level); decoded/Chrome vs PNG max median dE00 0.861; 1 keyframe per video, bt709 tags.

## End md5 — 2026-09-29T02:50Z
546b89d6c02bd12c95f62058bf3257a5 *js/xlplay.js
a22e946b82a50fdab16510217fd0b4f9 *js/boardxl.js
b1d51d8b7d3be695056cda058806c7c5 *js/boardxl-map.js
- xlplay.js -> UNCHANGED
- env-light untouched: hot-desktop.npy 09-28_17:22, __pycache__: build-light-compare.cpython-310.pyc build-light-compare-r2.cpython-310.pyc 

## Output md5
    e5506bb6fe1b021192345bf346d356bd *MOTION-PREVIEW-R3.html
    6d642013874218f8a2745e57e0432d0b *build-motion-preview-r3.py
    6f0689d1bea5f72e4df77739b870b39f *tools/make_html_r3.py
    84605494f782d944a6bda36f4f793771 *build-r3/chunk-desktop-0000.json
    f0bab0bc1db29587b8f134f2db04bf86 *build-r3/chunk-desktop-0060.json
    a4789f044cb072cf28d59d3d706b18ad *build-r3/chunk-desktop-0120.json
    c34285ce486459bb2d67313ad2cb77d6 *build-r3/chunk-desktop-0180.json
    482cfde72a80bdfb8391ceddc723ad94 *build-r3/chunk-desktop-0240.json
    dce1e22de5ed6b350e2135433b1aca3e *build-r3/chunk-desktop-0300.json
    702f02e0d9e74401c320d6c0fb47df88 *build-r3/chunk-desktop-0360.json
    881b226276c35b8fac16f56be09d6c1f *build-r3/chunk-desktop-0420.json
    c21c061640c8a772881fec7b143e4a83 *build-r3/chunk-desktop-0480.json
    cd0ba6c7149be08842f8f61a9fb21637 *build-r3/chunk-desktop-0540.json
    b3b6ee1136f6722a9699f2dbf9354016 *build-r3/chunk-desktop-0600.json
    15440e4a5811c3cfa7393c3f46b37efc *build-r3/chunk-desktop-0660.json
    1a88b5ab01f081483ecf41c905555928 *build-r3/chunk-phone-0000.json
    7b6d97961c6ee1d50da93b30dce565f3 *build-r3/chunk-phone-0060.json
    bbfafea9dc7f5209038bda70d0a624f7 *build-r3/chunk-phone-0120.json
    424f41096bc369cb8f0694950bbb64c6 *build-r3/chunk-phone-0180.json
    a2ac5c58865924faf9f330374b96cc07 *build-r3/chunk-phone-0240.json
    84bc6fc29c48bb96c96fa9c5e1ea9fc7 *build-r3/chunk-phone-0300.json
    aa319b41341544da19e2b86554ac69dc *build-r3/chunk-phone-0360.json
    d57e986f3a77fa1927308d588b761f8a *build-r3/chunk-phone-0420.json
    eb9cd59c265dbdd6ddd2fcbc940e7210 *build-r3/chunk-phone-0480.json
    79d484b01abe58fbdddcaa892690eb79 *build-r3/chunk-phone-0540.json
    d1753bf71e1fa7ae952d11bd6105a402 *build-r3/chunk-phone-0600.json
    0df59bcdb800bb491d18529e130799ec *build-r3/chunk-phone-0660.json
    a15f6c5e0e2372b68ad50c0b39723cb9 *build-r3/decodecheck.json
    9fb46e2266c4ce5eebbeb85e916186af *build-r3/gates.json
    ba2350d5dff85b6269b1d27910d28d66 *build-r3/pellet-schedule-r3.json
    5eb9bbbd8a29ae25f8e8899b73243084 *build-r3/phases-r3.json
    734262de7e78f682fa9fc5ca656c2b31 *build-r3/setup.json
    43038f734722e06a8d9ff84267a5e0e6 *video-r3/desktop-full.mp4
    b66da71929c01b53fb739ecc277fce9b *video-r3/desktop-reduced.mp4
    1844b5ca1448ea82b2116ad3d3a85985 *video-r3/inspect-pass-3x.mp4
    4e6fbd11ba12364b2a7b987ec04e1199 *video-r3/inspect-pool-3x.mp4
    e4f2ea3c42cad1390e4434e36d030e13 *video-r3/phone-full.mp4
    33c331260bea498fdfb14501b26d10f5 *video-r3/phone-reduced.mp4
    731f9855a08fcb8b389fc2fe3f4a423f *video-r3/pool-r1-vs-r2-1x.mp4
    f708bbbbc6356d859d43bb6f549d9f7d *img-r3/ev0-1x.png
    3b8740e0d1edfeed475177db41ae78b9 *img-r3/ev0-4x.png
    31fd9f073f10af7d8d52e6a6dcceb970 *img-r3/ev1-1x.png
    82eafc67a818d9e74e3dac5ba01f466f *img-r3/ev1-4x.png
    69a6724ebd73318e4c9aa8583649e492 *img-r3/ev2-1x.png
    2cbc71698740f5dfeeb12f482cb903b5 *img-r3/ev2-4x.png
    b0b7bd5e9e64670bd9581f591dc80138 *img-r3/ev3-1x.png
    553ed29effd48570834fbdecafe0f7f0 *img-r3/ev3-4x.png
4578fe708257a09384fce4696be66599 *MOTION-PREVIEW-R3.html
d652acedf3f3e2de14a4f3107f3c9a3c *tools/make_html_r3.py
- page re-built: the wrap-jump row now counts dot pixels only (outside every cast box); the first count (556) included the thief's idle->start change at the seam.
- 2026-09-29T03:03:19Z orchestrator: speed row relabelled (median + fastest pool 6.7 px/s = 0.79 %, verotty r3 minor); pre-edit copy build-r3/MOTION-PREVIEW-R3.pre-label.html; md5 df9fc88b3765b44f089f1ce841921888. verotty r3 PASS.
