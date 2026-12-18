# BUILD-LOG-R3 — one narrow push on C (codotty, claude-opus-5-5)
Started 2026-09-28T15:07Z. Inputs: verify-verotty-r2/VERDICT.md (PASS), judge-gad-r2/JUDGEMENT.md (C > A > now > B; C too close to now).
now/A/B copied from img-r2; only C rebuilt. r1/r2 untouched.
## Start md5
546b89d6c02bd12c95f62058bf3257a5 *js/xlplay.js
a22e946b82a50fdab16510217fd0b4f9 *js/boardxl.js
b1d51d8b7d3be695056cda058806c7c5 *js/boardxl-map.js
- stop flags at start: none
## Stages
### stage setup — DONE
- copied 110 now/A/B images byte-for-byte from img-r2; r2 masks/figures reused; wardenlava_obsidian rebuilt with the PROPOSED thin-rim bounce (desktop: rim 3.26 px, 31 % of the engine warm coverage).
- variants desktop C written
- variants phone C written
### stage variants — DONE
### stage crops — DONE (boxes {"a_dark_lane": [1159, 268, 1363, 391], "b_bright_lava": [270, 521, 621, 657], "c_busy_crossing": [969, 143, 1157, 317], "d_warden_lava": [707, 532, 885, 669]})
### stage measure — DONE
- variants desktop C written
- variants phone C written
### stage variants — DONE
### stage crops — DONE (boxes {"a_dark_lane": [1159, 268, 1363, 391], "b_bright_lava": [270, 521, 621, 657], "c_busy_crossing": [969, 143, 1157, 317], "d_warden_lava": [707, 532, 885, 669]})
### stage measure — DONE
### tuning (tools/tune_r3.py on the desktop board layer, grids in build-r3/tune-grid.json; outputs quoted here)
- FINDING: r1/r2 `rgb_safe` was dead code — skimage.lab2rgb clips to [0,1] internally, so no pixel was ever flagged out of gamut and every
  out-of-gamut colour was a per-channel clip (a requested L* 72 hot orange came out at L* 68.3). r3 uses an unclipped Lab->linear-sRGB and
  bisects chroma on it (round-trip error 3.6e-5); patched in at runtime for the C render only. r1/r2 images were made with the clip.
- sRGB limit that shapes the push: max C* at hue 62 is 76 at L* 60, 58 at L* 75, 43 at L* 80 -> a hotspot above ~L* 77 turns white and
  stops counting as lava-coloured; the hotspot level is capped softly at 72 on the LOW band only.
- trade-off measured (IoU / crack corr / gap hot / gap top-10 %):
  sharp hotspot weight, boost 9.5: 0.951 / 0.918 / 24.1 / 23.4 | sharp, IoU fixed (pool never takes a stone grade): 0.984 / 0.931 / 23.3 / 22.8
  smooth glow sigma 2.5: 0.960 / 0.914 / 27.0 / 27.2 | sigma 6, broad 47: 0.972 / 0.963 / 23.2 / 24.0
  CHOSEN sigma 6, broad 45.5, boost 10: 0.973 / 0.953 / 24.3 / 25.2 | broad 45, gain 3.5: 0.972 / 0.942 / 25.6 / 26.7 (crack gate fails)
  -> all four r3 gates can only be met together at the margin; the hotspot is a 6 px glow on the painting's own brightest cells.
- variants desktop C written
- variants phone C written
### stage variants — DONE
### stage crops — DONE (boxes {"a_dark_lane": [1159, 268, 1363, 391], "b_bright_lava": [270, 521, 621, 657], "c_busy_crossing": [969, 143, 1157, 317], "d_warden_lava": [707, 532, 885, 669]})
### stage measure — DONE
- variants desktop C written
- variants phone C written
### stage variants — DONE
### stage crops — DONE (boxes {"a_dark_lane": [1159, 268, 1363, 391], "b_bright_lava": [270, 521, 621, 657], "c_busy_crossing": [969, 143, 1157, 317], "d_warden_lava": [707, 532, 885, 669]})
### stage measure — DONE
### stages variants / crops / measure / html — DONE (final P3 in the script header; now/A/B img-r3 files verified byte-identical to img-r2)
- C cast pixels differ slightly from r2 C: the cast pass now goes through the corrected gamut mapping (same curve L+4 sin(pi L/95), C* x1.06).
- r2 files touched: none. tools/tune_r3.py + build-r3/tune-grid.json = tuning aid (probe only, no image output).

## End md5 — 2026-09-28T15:24Z
546b89d6c02bd12c95f62058bf3257a5 *js/xlplay.js
a22e946b82a50fdab16510217fd0b4f9 *js/boardxl.js
b1d51d8b7d3be695056cda058806c7c5 *js/boardxl-map.js
- xlplay.js -> UNCHANGED

## r3 output md5
    d3be6ba54255c1bc754423ddc6ec12c7 *LIGHT-COMPARE-R3.html
    ace2fed657d1589bb5cf834b25bb7f5a *build-light-compare-r3.py
    ef3cf89bbc9e7c1c1e812dad8c7e92d6 *tools/make_html_r3.py
    d6355f956f70072abc4d48f2eebf484c *tools/tune_r3.py
    e7bdb99245c1a372b88028527ef73c9d *build-r3/crops.json
    3457d19cfd91e8205e1073205e8dde32 *build-r3/crops-C.json
    0d0ac84b0ef4b4e5c38abad652f4e2c5 *build-r3/figures.json
    400e3d735c686e89af7c6b9d004da8cd *build-r3/html.json
    7c470e9845e1d1be3ca313aaa702b71c *build-r3/measure.json
    d587558f585f69361573f9df16df7268 *build-r3/measurements.json
    51e50f20d7e4d0180c7ebb7363eef677 *build-r3/placement-r2.json
    ff2cccb0c8c8795c26a139af6c163dea *build-r3/probe-bounce.json
    efa6bb8591cd106ed306e718186d101c *build-r3/setup.json
    5892f43fe67630d07f12967c9c40221d *build-r3/tune-grid.json
    2ab0e65225cabc08b42064c15dcffd7b *build-r3/variants.json
    be955bd5542941b04b13d6891ea03f45 *build-r3/variants-C.json
    3b5defaf7b02535194a7b8ac1bcfc1bc *img-r3/ctx-a_dark_lane-C-bronze-1x.png
    c80b64537f51122627f1e5f3a298e4a0 *img-r3/ctx-a_dark_lane-C-bronze-3x.png
    ddfec0f09bd17a11d3ba4e4dd9ee2f68 *img-r3/ctx-a_dark_lane-C-obsidian-1x.png
    973a7d8560bae5fd9934ef81e65dc1b4 *img-r3/ctx-a_dark_lane-C-obsidian-3x.png
    4de5f2e4abecc8fe85f546bf4929c27f *img-r3/ctx-b_bright_lava-C-bronze-1x.png
    fe83313a370f8f9140f73a86f7cab31b *img-r3/ctx-b_bright_lava-C-bronze-3x.png
    4de5f2e4abecc8fe85f546bf4929c27f *img-r3/ctx-b_bright_lava-C-obsidian-1x.png
    fe83313a370f8f9140f73a86f7cab31b *img-r3/ctx-b_bright_lava-C-obsidian-3x.png
    a1a29eade6eb8e607e9f2fa0f1849299 *img-r3/ctx-c_busy_crossing-C-bronze-1x.png
    f677471cf0e843b88431987b7191175f *img-r3/ctx-c_busy_crossing-C-bronze-3x.png
    a1a29eade6eb8e607e9f2fa0f1849299 *img-r3/ctx-c_busy_crossing-C-obsidian-1x.png
    f677471cf0e843b88431987b7191175f *img-r3/ctx-c_busy_crossing-C-obsidian-3x.png
    69e8f19573f1d0fc1553399d84661169 *img-r3/ctx-d_warden_lava-C-bronze-1x.png
    93202fd6852525ff86b04be8484f3fdc *img-r3/ctx-d_warden_lava-C-bronze-3x.png
    ee92aecaff49fc35fc924f06c975b76a *img-r3/ctx-d_warden_lava-C-obsidian-1x.png
    d7520d12b72a78b217ac49df085a8233 *img-r3/ctx-d_warden_lava-C-obsidian-3x.png
    dc890ac5c55ed3ee4b8d1f5cc3472b76 *img-r3/full-desktop-C-bronze.png
    5a9a6769ab9b21731244ad9e76c72588 *img-r3/full-desktop-C-obsidian.png
    72fab130c1a4f13284d9529d0f2bf325 *img-r3/full-phone-C-bronze.png
    d84345b1bdade45bb2faf268c316b259 *img-r3/full-phone-C-obsidian.png
    c3167fb01867ac2ea6a3f09363aa51bd *img-r3/phone-C-bronze-css.png
    55bbdd6d6f9df816927398b43239ac73 *img-r3/phone-C-bronze-dev1x.png
    e6fdac24de6c4d29cc6fec1fef7536da *img-r3/phone-C-bronze-device.png
    97f90194c4266225ce5ec0366cb72c47 *img-r3/phone-C-obsidian-css.png
    55bbdd6d6f9df816927398b43239ac73 *img-r3/phone-C-obsidian-dev1x.png
    76ff03a497d7c6d696ee231cd005205b *img-r3/phone-C-obsidian-device.png
    056a0a580bfd2a4d582a9f8a91877558 *img-r3/warden-C-bronze-1x.png
    78cc7427453fc7bf51df100ad5b12193 *img-r3/warden-C-bronze-3x.png
    5cc5174cba30511984fa160c1c39eeee *img-r3/warden-C-obsidian-1x.png
    97c310b5d91933a53b5e916323ca3f5b *img-r3/warden-C-obsidian-3x.png
    759cd561ea4fc86507ad6651678d8306 *img-r3/wardenlava-C-bronze-1x.png
    efdcdce9217ec46a3c0ce744b49e3aaa *img-r3/wardenlava-C-bronze-3x.png
    6420daf215b444668f5976f161ea36fb *img-r3/wardenlava-C-obsidian-1x.png
    fb7546faada6b2c46e59f2350ac1055c *img-r3/wardenlava-C-obsidian-3x.png
- 2026-09-28T15:29:37Z orchestrator: status box of LIGHT-COMPARE-R3.html updated to the r3 verdicts (verotty PASS, game-art-director SHOW C, obsidian); pre-edit copy build-r3/LIGHT-COMPARE-R3.pre-status.html; md5 ad18599cc60428c7a298c0c04f0f1763
