# BUILD-LOG — env light compare A / B / C (codotty, claude-opus-5-5)

Started 2026-09-28T14:05Z. Brief: BRIEF-LIGHT-COMPARE.md. Writes only inside output/env-light-20260928/.

## Start md5 (read-only engine files)
546b89d6c02bd12c95f62058bf3257a5 *js/xlplay.js
a22e946b82a50fdab16510217fd0b4f9 *js/boardxl.js
b1d51d8b7d3be695056cda058806c7c5 *js/boardxl-map.js
- xlplay.js expected 546b89d6c02bd12c95f62058bf3257a5 -> MATCH
- cast source: output/cast-s49-sheets-r4/sheets.json 1fba4bfc9bf4ac25c3cb3fe1158f9455 (brief: 1fba4bfc9bf4ac25c3cb3fe1158f9455)
- stop flags at start: none present

## Stages
### stage 1 capture-desktop — DONE
- tools/capture.mjs desktop: own server 127.0.0.1:5477 (checked free; 5391 was taken by another session and left alone), own headless Chrome (profile in %TEMP%), both closed in finally; chrome pid 48192 / node pid 53628 verified gone after exit.
- Board layer = engine paint with `SwoobahXLPlay.draw` replaced by a no-op at runtime (no file edit) -> plate + lights + pellets exactly as the engine draws them, no actors. pinDrift(1300) + __pinClock(0). Repaint is byte-identical (determinism check).
- Also captured marks-off (pellet mask = on-vs-off diff) and marks-off at drift t=2600-wrap phase 0 (lava-breath diff = lava pool mask).
- canvas 1568x846 at rect (16,56.4) in the 1600x1000 viewport.
### stage 2 placement — DONE (build/placement.json)
### stage masks — DONE
- zones per view in masks/zones-<view>.png (lane blue, pool orange, seam yellow, mass grey, wall violet, pellets white); lava grid (B.MAP.grid_rows) vs the engine's own lava-breath pixels IoU 0.9833.
### stage masks — DONE
- zones per view in masks/zones-<view>.png (lane blue, pool orange, seam yellow, mass grey, wall violet, pellets white); lava grid (B.MAP.grid_rows) vs the engine's own lava-breath pixels IoU 0.9833.
### stage figures — DONE
- r4 thief/cyan idle-front n=0 at s/27.5 (s41Blit root rule) + s41Shadow; S38 ghosts + warden at engine box radius/lift + shadowDrop() ellipse + the engine lava bounce for S38 sheets from the engine's own __lavaBounce answer (build/probe-bounce.json).
- variants desktop now written
- variants desktop A written
- variants desktop B written
- variants desktop C written
- variants phone now written
- variants phone A written
- variants phone B written
- variants phone C written
### stage variants — DONE
- variants desktop now written
- variants desktop A written
- variants desktop B written
- variants desktop C written
### stage variants — DONE
- variants desktop now written
- variants desktop A written
- variants desktop B written
- variants desktop C written
### stage variants — DONE
- variants desktop now written
- variants desktop A written
- variants desktop B written
- variants desktop C written
- variants phone now written
- variants phone A written
- variants phone B written
- variants phone C written
### stage variants — DONE
### stage crops — DONE (boxes {"a_dark_lane": [1159, 268, 1363, 391], "b_bright_lava": [270, 521, 621, 657], "c_busy_crossing": [969, 143, 1157, 317]})
### stage measure — DONE (controls: old option ii brown check pass=False [must be False]; blown cast clip pass=False [must be False])
### stage measure — DONE (controls: old option ii brown check pass=False [must be False]; blown cast clip pass=False [must be False])
- variants desktop now written
- variants desktop A written
- variants desktop B written
- variants desktop C written
- variants phone now written
- variants phone A written
- variants phone B written
- variants phone C written
### stage variants — DONE
### stage crops — DONE (boxes {"a_dark_lane": [1159, 268, 1363, 391], "b_bright_lava": [270, 521, 621, 657], "c_busy_crossing": [969, 143, 1157, 317]})
### stage measure — DONE (controls: old option ii brown check pass=False [must be False]; blown cast clip pass=False [must be False])

### stage html — DONE (LIGHT-COMPARE.html, 54 relative refs, all present; self-check screenshot via tools/shot-html.mjs, own Chrome closed)
- brown check recalibrated after the first run (documented in the script, measurements.json and the page): first definition 30%/L*45/C*62 failed the SHIPPED lava at L* 44.9; moved to midpoints 45%/30/60 between shipped (good) and old option ii (bad). Both results recorded (pass_first_definition).
- pixel-sized grade parameters scale with the view's cell size (desktop k=1, phone ~2.9) so desktop and phone get the same grade.
- processes: every Chrome/node started by this run exited (verified by command line); a headless Chrome of another session (swoob-keno-simphone profile) was left alone.

## End md5 (read-only engine files) — 2026-09-28T14:25Z
546b89d6c02bd12c95f62058bf3257a5 *js/xlplay.js
a22e946b82a50fdab16510217fd0b4f9 *js/boardxl.js
b1d51d8b7d3be695056cda058806c7c5 *js/boardxl-map.js
- xlplay.js 546b89d6c02bd12c95f62058bf3257a5 -> UNCHANGED

## Output md5
    6e0eed930eb5b625ed25b65920fd32f1 *LIGHT-COMPARE.html
    16e84df8adf9fada249e82ee360ab745 *build-light-compare.py
    e85b06dc08322178e84f6d55085c0c65 *tools/capture.mjs
    5c6ccbd640ea7b210d1ea477f96f6d13 *tools/shot-html.mjs
    c4ad8954a01e5d41572d4c27eb8f4d66 *tools/make_html.py
    46abdf9249f97a6e445ff4e186ede3eb *build/capture-desktop.json
    b7b98e722aa3d46242175b50bf585455 *build/crops.json
    c3df2e78dd843a7a73e18c092aa40260 *build/figures.json
    ca46aef184bed93c1936457efde649d1 *build/geometry-desktop.json
    86e372e08814643d4067ccbc2f23da7d *build/geometry-phone.json
    0d3f592e081121b22124dfca7c48291e *build/html.json
    ce40714fd51a70afc27dd9b2ccbc8d95 *build/masks.json
    38e0f6ad7442af2cf76916cf651a2f77 *build/measure.json
    ae0465dd5af04c03a3e0adc887a1fb1b *build/measurements.json
    337a3a702cfdf45bb3c01b79fca832b4 *build/placement.json
    d09b907b9e8eb24e9afa1c4a785e3e49 *build/placement-stage.json
    37191d8fb665e738c701f256c026fc2e *build/probe-bounce.json
    693d91af378a35c8548040464f440c84 *build/variants.json
    af1398db19612ed2dd2d549c1c9fc9a0 *img/board-desktop-A.png
    0e076d23a7b0067ce4d4632a89e1ec6a *img/board-desktop-B.png
    a967cb9a2f6828c113296676c7885f55 *img/board-desktop-C.png
    58c3d5857033b17be900b7c438c7b25b *img/board-desktop-now.png
    69603fa26b25a471630400b9515b611f *img/board-phone-A.png
    ff7145e98094dac03cfe1b0ba059c0f9 *img/board-phone-B.png
    06b75f57b621b4fe5667b98f8191eea8 *img/board-phone-C.png
    074ad4eff9e9f9e6da76201f51901bcb *img/board-phone-now.png
    18bb1bad49d2ffdd53aee284913707ce *img/ctx-a_dark_lane-A-bronze-1x.png
    ed4023b9f346772d25de750a146e2a59 *img/ctx-a_dark_lane-A-bronze-3x.png
    a3f9ca0d9af908bad4421644fa5f4f58 *img/ctx-a_dark_lane-A-obsidian-1x.png
    1b7067ba036ec443fb06dbf8aabaf5bd *img/ctx-a_dark_lane-A-obsidian-3x.png
    dc5849ff9f3b9fb070a40e07be34aafd *img/ctx-a_dark_lane-B-bronze-1x.png
    1988af1f96258e26952238ca242ca197 *img/ctx-a_dark_lane-B-bronze-3x.png
    a376471e95164c571e0f91174d09354c *img/ctx-a_dark_lane-B-obsidian-1x.png
    b0bb917d713b681f4d602db928c15aef *img/ctx-a_dark_lane-B-obsidian-3x.png
    ae79d78b4f1626cfd64c8c24a8850ed9 *img/ctx-a_dark_lane-C-bronze-1x.png
    f2e57a74b32aa2acdc096363d145ef9f *img/ctx-a_dark_lane-C-bronze-3x.png
    6bbfd4465dcaf405ea7f1db860291aed *img/ctx-a_dark_lane-C-obsidian-1x.png
    ca75b031afe5a57e7a553b5b40ecc473 *img/ctx-a_dark_lane-C-obsidian-3x.png
    459283722ffbb5f124323efa7463324b *img/ctx-a_dark_lane-now-bronze-1x.png
    20ffe25e7d991801b360362b11dd551c *img/ctx-a_dark_lane-now-bronze-3x.png
    93ae0a6dfda660be11ba6a4926babc27 *img/ctx-a_dark_lane-now-obsidian-1x.png
    8a44f8094105539c63252b5dbe7edc3c *img/ctx-a_dark_lane-now-obsidian-3x.png
    84e6f20a9926f6c977b80a1a386b1d2c *img/ctx-b_bright_lava-A-bronze-1x.png
    ebe7b858a66fe668d3ac4bc8c4dcec06 *img/ctx-b_bright_lava-A-bronze-3x.png
    84e6f20a9926f6c977b80a1a386b1d2c *img/ctx-b_bright_lava-A-obsidian-1x.png
    ebe7b858a66fe668d3ac4bc8c4dcec06 *img/ctx-b_bright_lava-A-obsidian-3x.png
    0004ef51411ada34035fb709c8f8a18b *img/ctx-b_bright_lava-B-bronze-1x.png
    b66fcb2b0c6ffa2f43923de60843e60b *img/ctx-b_bright_lava-B-bronze-3x.png
    0004ef51411ada34035fb709c8f8a18b *img/ctx-b_bright_lava-B-obsidian-1x.png
    b66fcb2b0c6ffa2f43923de60843e60b *img/ctx-b_bright_lava-B-obsidian-3x.png
    7ec727ec1877f3a712a87ebdda16a069 *img/ctx-b_bright_lava-C-bronze-1x.png
    28914b0f9fc81cf2da6c09ef63e01cb4 *img/ctx-b_bright_lava-C-bronze-3x.png
    7ec727ec1877f3a712a87ebdda16a069 *img/ctx-b_bright_lava-C-obsidian-1x.png
    28914b0f9fc81cf2da6c09ef63e01cb4 *img/ctx-b_bright_lava-C-obsidian-3x.png
    9e8e00aac7b12f72a5bd714f90e83a21 *img/ctx-b_bright_lava-now-bronze-1x.png
    f213cd83ec42eaafc17e0c9a864c708d *img/ctx-b_bright_lava-now-bronze-3x.png
    9e8e00aac7b12f72a5bd714f90e83a21 *img/ctx-b_bright_lava-now-obsidian-1x.png
    f213cd83ec42eaafc17e0c9a864c708d *img/ctx-b_bright_lava-now-obsidian-3x.png
    7f60f98707619b1186bf9990add36af3 *img/ctx-c_busy_crossing-A-bronze-1x.png
    75158c4048e8e92bdb62e70c22f60beb *img/ctx-c_busy_crossing-A-bronze-3x.png
    7f60f98707619b1186bf9990add36af3 *img/ctx-c_busy_crossing-A-obsidian-1x.png
    75158c4048e8e92bdb62e70c22f60beb *img/ctx-c_busy_crossing-A-obsidian-3x.png
    b7ff9333538317a5f7151963e0d3dead *img/ctx-c_busy_crossing-B-bronze-1x.png
    c544f68d175e1cd5243f5099aa98161e *img/ctx-c_busy_crossing-B-bronze-3x.png
    b7ff9333538317a5f7151963e0d3dead *img/ctx-c_busy_crossing-B-obsidian-1x.png
    c544f68d175e1cd5243f5099aa98161e *img/ctx-c_busy_crossing-B-obsidian-3x.png
    82bc1321148d5eb1712ea1e6c95c0668 *img/ctx-c_busy_crossing-C-bronze-1x.png
    d2af926c07d26ae47a2d1d27d032b1b5 *img/ctx-c_busy_crossing-C-bronze-3x.png
    82bc1321148d5eb1712ea1e6c95c0668 *img/ctx-c_busy_crossing-C-obsidian-1x.png
    d2af926c07d26ae47a2d1d27d032b1b5 *img/ctx-c_busy_crossing-C-obsidian-3x.png
    4d8b000a7b6fc440318558c1fd1e101e *img/ctx-c_busy_crossing-now-bronze-1x.png
    30e0324afee7244bec43a452ad847916 *img/ctx-c_busy_crossing-now-bronze-3x.png
    4d8b000a7b6fc440318558c1fd1e101e *img/ctx-c_busy_crossing-now-obsidian-1x.png
    30e0324afee7244bec43a452ad847916 *img/ctx-c_busy_crossing-now-obsidian-3x.png
    b443ffa606974b074abbf43ad9116f02 *img/full-desktop-A-bronze.png
    f18d74e5adcdd11117a92b0cc8ea720d *img/full-desktop-A-obsidian.png
    35e69130558fa3ad3e27dc05ecb78580 *img/full-desktop-B-bronze.png
    ac782c0af2c464a85980bc9ebc21aad8 *img/full-desktop-B-obsidian.png
    9d30d1e80d34c860b2da00467a07763c *img/full-desktop-C-bronze.png
    83c65375158e267c42786a31dc07ceac *img/full-desktop-C-obsidian.png
    aaa2f68732e41ea67147e81e77cbf657 *img/full-desktop-now-bronze.png
    cc7d61b6fdd50c56bd091bf465db2b0f *img/full-desktop-now-obsidian.png
    f323841a62db8ac84d093d0c85a8a2c6 *img/full-phone-A-bronze.png
    61ebf99930fc9c600d3090493abcbc43 *img/full-phone-A-obsidian.png
    68ff3933076014e2c2f16f010d65382c *img/full-phone-B-bronze.png
    ee443cd4dc2d6b0a462db0066e57877b *img/full-phone-B-obsidian.png
    c9a28bd020ed42e97737a44bee70f5e9 *img/full-phone-C-bronze.png
    53a1b5b89abadca3eb7676dacf8dd860 *img/full-phone-C-obsidian.png
    bffda2798bd99f9bee5cff7d1817346f *img/full-phone-now-bronze.png
    48e67abd78d358f1759e24503becd94c *img/full-phone-now-obsidian.png
    91f0c7b991540518e18a2c8f2f5a242b *img/phone-A-bronze-css.png
    4443b0f19be6f47b07b05e2cd53d9668 *img/phone-A-bronze-css3x.png
    02d1aed7f1c80f4615fb9ab1e77c0f1f *img/phone-A-bronze-dev1x.png
    b1ea907a704bebb2f16ca3355b17e4b4 *img/phone-A-bronze-device.png
    ada12fde770d75e34d0daf6794cb2fab *img/phone-A-obsidian-css.png
    4443b0f19be6f47b07b05e2cd53d9668 *img/phone-A-obsidian-css3x.png
    02d1aed7f1c80f4615fb9ab1e77c0f1f *img/phone-A-obsidian-dev1x.png
    9d88d59ad03f25904f187d9c1f3266f9 *img/phone-A-obsidian-device.png
    cd627b4b19df38fee14679c10aa68b3d *img/phone-B-bronze-css.png
    e6ff6c7bb67f77bc975143fb45565d54 *img/phone-B-bronze-css3x.png
    28ddd2db91224d5cf46ccd7c272c3bd8 *img/phone-B-bronze-dev1x.png
    bb00cdf1529c9d25594fa7c234f796da *img/phone-B-bronze-device.png
    6775d0ad988e9a8039aa31e08ce1dede *img/phone-B-obsidian-css.png
    e6ff6c7bb67f77bc975143fb45565d54 *img/phone-B-obsidian-css3x.png
    28ddd2db91224d5cf46ccd7c272c3bd8 *img/phone-B-obsidian-dev1x.png
    f735a5afc22f1a08a4d88a3e1e71a915 *img/phone-B-obsidian-device.png
    b9c75d6ca063cf9efe95ef55b800c1cf *img/phone-C-bronze-css.png
    8e04a872796c717e49041ca741e2de5d *img/phone-C-bronze-css3x.png
    226ee96328e769016a318b22a11a825a *img/phone-C-bronze-dev1x.png
    707cc33770799c7f9a9df0ba367909f6 *img/phone-C-bronze-device.png
    b4c20b4f1e657541164db749759e2654 *img/phone-C-obsidian-css.png
    8e04a872796c717e49041ca741e2de5d *img/phone-C-obsidian-css3x.png
    226ee96328e769016a318b22a11a825a *img/phone-C-obsidian-dev1x.png
    3f044e33f5182cd9625f13143b7ad848 *img/phone-C-obsidian-device.png
    0107af8ee1096761ee405c1df17f80b7 *img/phone-now-bronze-css.png
    0491e2a280d11d11da66f587669dd453 *img/phone-now-bronze-css3x.png
    7a37028c4cb4727d5fd4b67330408ad7 *img/phone-now-bronze-dev1x.png
    f28e305e8012602ef83afe0a9fad9a4b *img/phone-now-bronze-device.png
    56b38c4e14c73601f9b256914dd6c687 *img/phone-now-obsidian-css.png
    0491e2a280d11d11da66f587669dd453 *img/phone-now-obsidian-css3x.png
    7a37028c4cb4727d5fd4b67330408ad7 *img/phone-now-obsidian-dev1x.png
    6c99a61091e74c62dfc307dc885a3532 *img/phone-now-obsidian-device.png
    f5aacef1114f7df25f41733ec79e27bd *img/warden-A-bronze-1x.png
    27dd2a98cedf8dc50960e9d2068f275e *img/warden-A-bronze-3x.png
    00f6b7932fa6fd52d2c327a5c45c356b *img/warden-A-obsidian-1x.png
    1f03e98f24bc7ea0c21e723ee8f777e6 *img/warden-A-obsidian-3x.png
    2c44344de0ecfbdec49fa26945a17ca1 *img/warden-B-bronze-1x.png
    f362aaeda3f06517ae5f9a23429d0fad *img/warden-B-bronze-3x.png
    204e16394607d0743078179fb675f6f9 *img/warden-B-obsidian-1x.png
    933843104967c7277334f3ec45b08616 *img/warden-B-obsidian-3x.png
    5aa9154d366a7e79a4c32d225aa1e268 *img/warden-C-bronze-1x.png
    ad81f5f65bfb59a3440b08968b7fc8de *img/warden-C-bronze-3x.png
    7ba28fe83ddab926e4d54d1fab68d2cd *img/warden-C-obsidian-1x.png
    5720ce9fa356fa440d4012b3cbbd52a5 *img/warden-C-obsidian-3x.png
    479fb9bf5e198f8ac1be05635da9097f *img/warden-now-bronze-1x.png
    289a146bb5f9ad2c288d07d1961ded19 *img/warden-now-bronze-3x.png
    9ff5a8bcda913e1b3e5f301d1f2b7786 *img/warden-now-obsidian-1x.png
    9ca98af6cd65b44dbd5848bfb69d1a36 *img/warden-now-obsidian-3x.png
    31593558b676feb7b094c4081d3603ee *masks/lane-desktop.png
    d8d15d5f58d0a699061f2e1def875392 *masks/lane-phone.png
    2565187f9e9f5c644eb2dae7d0b225a4 *masks/lava-breath-engine-desktop.png
    54af72fdfda86db23209021ed8f0276c *masks/mass-desktop.png
    b84925fa13aedac3d1d3d5993ccde467 *masks/mass-phone.png
    f0e7be2c18f270505b303d5942b0e447 *masks/pellets-desktop.png
    93b5d57457d98f3aa79b6b70a0589be1 *masks/pellets-phone.png
    26185261538973044107a7e786de81ac *masks/pool-desktop.png
    b79d2d8ffb872876b094506160b918bc *masks/pool-phone.png
    69749597c9c101409717d3c7046d053b *masks/seam-desktop.png
    cdbf0f0a043699711e9b16f6543bf0b3 *masks/seam-phone.png
    7d63946bdabef97484bf03447e1a5caa *masks/wall-desktop.png
    b82ac985e8003cf28634091668ef1472 *masks/wall-phone.png
    e3ddafc5b9e61d3245c1aa2823b6681f *masks/zones-desktop.png
    e817c02428f78da02291dec99425b6f8 *masks/zones-phone.png
