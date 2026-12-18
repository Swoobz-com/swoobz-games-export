# BUILD-LOG — living environment motion preview, light C r3 + obsidian warden (codotty, claude-opus-5-5)
Started 2026-09-28T23:10Z. Brief: BRIEF-MOTION-PREVIEW.md; decisions: output/env-light-20260928/USER-DECISIONS-2026-09-29.md; laws: docs/S47-ALIVE-BRIEF.md §0/§1/§4.
Writes only in output/env-motion-20260929/. Reads (never writes) output/env-light-20260928/ (r3 stills, masks, figures, pipeline) and output/cast-s49-sheets-r4/ (sheets + the s49_sim engine emulator).
## Start md5
546b89d6c02bd12c95f62058bf3257a5 *js/xlplay.js
a22e946b82a50fdab16510217fd0b4f9 *js/boardxl.js
b1d51d8b7d3be695056cda058806c7c5 *js/boardxl-map.js
- output/cast-s49-sheets-r4/sheets.json 1fba4bfc9bf4ac25c3cb3fe1158f9455
- r3 C stills: 45dba2d24235b0640f63cec3de97a51a 27af1198559d2f098469f1a9ed869a29 
- stop flags at start: none
## Stages
### stage setup — DONE: 55 pools, hotspot threshold L* 64.9, 16 spark sites / 8 events per loop; thief route 52 cells, cyan 34 cells.
- frames desktop: 720 x 2 (full + reduced) in frames/desktop-*
### stage gates — DONE in 435 s: all laws pass = False, all must-fail controls fail = False (build/gates.json)
### stage setup — DONE: 55 pools, hotspot threshold L* 64.9, 16 spark sites / 8 events per loop; thief route 52 cells, cyan 34 cells.
- r2 of the ambient (after the first gates run): vein flow faded out on/below the hotspots, hot clamp still+0.6, 6 period pairs; all frames re-rendered (old chunks deleted).
- frames desktop: 720 x 2 (full + reduced) in frames/desktop-*
- frames phone: 720 x 2 (full + reduced) in frames/phone-*
### stage gates — DONE in 417 s: all laws pass = False, all must-fail controls fail = True (build/gates.json)
### stage setup — DONE: 55 pools, hotspot threshold L* 64.9, 16 spark sites / 8 events per loop; thief route 52 cells, cyan 34 cells.
- r3 of the ambient: wavelengths 60/40 -> 36/24 px, phases spread evenly per period group; speed instrument re-validated (250 ms step; 500 ms aliased). Frames re-rendered.
- frames desktop: 720 x 2 (full + reduced) in frames/desktop-*
- frames phone: 720 x 2 (full + reduced) in frames/phone-*
### stage gates — DONE in 505 s: all laws pass = True, all must-fail controls fail = True (build/gates.json)
- encode: 4 MP4 (H.264 high, yuv420p, crf 16, 60 fps) in video/
- inspect clips: {"pool": [1180, 400, 1320, 500], "pass": [1160, 250, 1310, 380]}
- encode: 4 MP4 (H.264 high, yuv420p, crf 16, 60 fps, faststart); decoded-vs-PNG check: pool motion field correlation 0.93, mean |dL| 0.81.
- inspect clips + stills + MOTION-PREVIEW.html written.
- housekeeping: phone + inspect PNG frames (5.1 GB) deleted after encoding (deterministic: rerun 'frames --view phone' re-creates them byte-identically); desktop frames kept (4 GB, read by gates).

## End md5 — 2026-09-29T00:17Z
546b89d6c02bd12c95f62058bf3257a5 *js/xlplay.js
a22e946b82a50fdab16510217fd0b4f9 *js/boardxl.js
b1d51d8b7d3be695056cda058806c7c5 *js/boardxl-map.js
- xlplay.js -> UNCHANGED
- env-light r3 stills unchanged: 45dba2d24235b0640f63cec3de97a51a 27af1198559d2f098469f1a9ed869a29 

## Output md5
    e0fc3767a2ab14b937f1da78b36f2064 *MOTION-PREVIEW.html
    606af1be2325336a984de72e4254268b *build-motion-preview.py
    2d9862a581603df2c087eca96d6c42ee *tools/gates.py
    08498dd12e070036556def1567111227 *tools/make_html.py
    dbdf574202a9ad21ecf8d9c1614f89d1 *build/chunk-desktop-0000.json
    a8cd2d4c930be996fc9356f45cd3eafc *build/chunk-desktop-0060.json
    7537f17150bf49ff489caaa64df6a62c *build/chunk-desktop-0120.json
    b8bd80ffbb628275b0aaf72127677f8c *build/chunk-desktop-0180.json
    a8ed40cf6465e34d70be53f858e26e3f *build/chunk-desktop-0240.json
    c4e02ebe6291d6254b4a12beb2aded79 *build/chunk-desktop-0300.json
    1194dad45bfff563aac81ea0b77b9eb3 *build/chunk-desktop-0360.json
    3bc7407da62b37139b59a0926eb7d7e7 *build/chunk-desktop-0420.json
    9084da3dbb49285c1e97160565aec8df *build/chunk-desktop-0480.json
    299496096d1204d9629e892929c4d63c *build/chunk-desktop-0540.json
    147b49dfa9faa11ed02dfb10ccba82d1 *build/chunk-desktop-0600.json
    a3a18e7f066c464619678267fe6a9ae7 *build/chunk-desktop-0660.json
    16cbc7eb9185ebab561c2bb8e10ba386 *build/gates.json
    d9c7e7bf0cdcd7947c0edafb2180a32b *build/setup.json
    dfa586a89b40f7a7c89830127cc4ed44 *video/desktop-full.mp4
    effccf52e15efd5b43e8bf90f6685837 *video/desktop-reduced.mp4
    db9bd948050f68b89424a83e24deea24 *video/inspect-pass-3x.mp4
    ef602f10378dc875aefa5f06479adb93 *video/inspect-pool-3x.mp4
    01a1553387d3c182cf15ffeefb932a09 *video/phone-full.mp4
    c90f91e7fa3651b01584a764a916f185 *video/phone-reduced.mp4
    3363a8ed9563cf1e2d911003e0f54aeb *img/cast-k110-1x.png
    cd65523b5dd71fde9544b6f0c6d8a422 *img/cast-k110-3x.png
    2095672a86804a4acd4d222ca570eaf0 *img/cast-k190-1x.png
    43325c936b5369f2c4f99120b0da0481 *img/cast-k190-3x.png
    a732352c7480830b334152fa9ec8adee *img/cast-k300-1x.png
    12247fe950a5df341b9a012f12fb8f71 *img/cast-k300-3x.png
    a2f957e26da64789dc5bf8d2924af897 *img/cast-k620-1x.png
    1a6a9e97c1a60c855fb606f06b0a5053 *img/cast-k620-3x.png
    ff57f22069f3241fcf2107da3defcf05 *img/spark-0-k7-1x.png
    2eb76ab529bb49e1d2667e21ade2662f *img/spark-0-k7-3x.png
    edaa26beaba1111f55aed2f29ae26ccd *img/spark-1-k108-1x.png
    a0e164e87c04cdccfc9e8320cadd763b *img/spark-1-k108-3x.png
    d77736931cd193eda582b451961332ef *img/spark-2-k196-1x.png
    139fbd1727b20f7cc898aa393e1e3742 *img/spark-2-k196-3x.png
    b88634eea6709923a9d08023426da7f0 *img/spark-3-k297-1x.png
    921282415726e0b40e01134de7ddf066 *img/spark-3-k297-3x.png
