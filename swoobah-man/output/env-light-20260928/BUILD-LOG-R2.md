# BUILD-LOG-R2 — env light compare, fix round r2 (codotty, claude-opus-5-5)

Started 2026-09-28T14:41Z. Inputs: verify-verotty/VERDICT.md (FAIL 1B/2M/3m), judge-gad/JUDGEMENT.md (C recommended, not showable unfixed).
r1 outputs kept untouched; r2 writes build-r2/, img-r2/, masks-r2/, LIGHT-COMPARE-R2.html, build-light-compare-r2.py, tools/make_html_r2.py.
Board captures reused read-only from build/ (same engine paint; no new browser run needed).

## Start md5
546b89d6c02bd12c95f62058bf3257a5 *js/xlplay.js
a22e946b82a50fdab16510217fd0b4f9 *js/boardxl.js
b1d51d8b7d3be695056cda058806c7c5 *js/boardxl-map.js
- stop flags at start: none

## Stages
### stage probe — DONE
- lavaBounceAt ported to Python; equals the engine's own answers on the 8 r1 cells (max |diff| 2.2e-16), used for the new warden spot (28,23).
### stage masks — DONE
- painted lava 163426 px desktop (r1 pool 214951); boulders 3664; stone rim band (<= 7 px) 85160; tunnel playfield 30822. Debug: masks-r2/zones-*.png, zones-over-*.png.
### stage figures — DONE (r1 placement + wardenlava at (28,23), both colours)
- variants desktop now written
- variants desktop A written
- variants desktop B written
- variants desktop C written
- variants phone now written
- variants phone A written
- variants phone B written
- variants phone C written
### stage variants — DONE
### stage crops — DONE (boxes {"a_dark_lane": [1159, 268, 1363, 391], "b_bright_lava": [270, 521, 621, 657], "c_busy_crossing": [969, 143, 1157, 317], "d_warden_lava": [707, 532, 885, 669]})
### stage measure — DONE
- variants desktop now written
- variants desktop A written
- variants desktop B written
- variants desktop C written
- variants phone now written
- variants phone A written
- variants phone B written
- variants phone C written
### stage variants — DONE
### stage crops — DONE (boxes {"a_dark_lane": [1159, 268, 1363, 391], "b_bright_lava": [270, 521, 621, 657], "c_busy_crossing": [969, 143, 1157, 317], "d_warden_lava": [707, 532, 885, 669]})
### stage measure — DONE
- variants desktop now written
- variants desktop A written
- variants desktop B written
- variants desktop C written
- variants phone now written
- variants phone A written
- variants phone B written
- variants phone C written
### stage variants — DONE
### stage crops — DONE (boxes {"a_dark_lane": [1159, 268, 1363, 391], "b_bright_lava": [270, 521, 621, 657], "c_busy_crossing": [969, 143, 1157, 317], "d_warden_lava": [707, 532, 885, 669]})
### stage measure — DONE
### stage measure — DONE

### stage html — DONE (LIGHT-COMPARE-R2.html, 65 relative refs all present, 0 literal '%%'; self-check screenshot via tools/shot-html.mjs HTML_NAME=..., own Chrome closed)
- iterations inside r2 (all logged in the script): (1) edge-band gate first read C 1.56 / B 1.28 points -> the instrument counted dark veins INSIDE the painted pools as stone; stone now = outside the painted pool (disclosed on the page). Before that: warm crack edges excluded from the lane lift (seam rule), rim-edge pixels not lava-coloured in now barred from the lava grade, tunnels kept at now pixels, C cast amplitude 5 -> 4 (white ghost spread 0.90 -> 0.92).
- tools/shot-html.mjs: one-line change (env HTML_NAME) so it can shoot the r2 page; r1 behaviour unchanged by default.

## End md5 — 2026-09-28T14:58Z
546b89d6c02bd12c95f62058bf3257a5 *js/xlplay.js
a22e946b82a50fdab16510217fd0b4f9 *js/boardxl.js
b1d51d8b7d3be695056cda058806c7c5 *js/boardxl-map.js
- xlplay.js -> UNCHANGED

## r2 output md5
    4b9196dff391bd6936b5b3ff7e1cfff8 *LIGHT-COMPARE-R2.html
    22c171e4add95d83b5deda85a9c7dde5 *build-light-compare-r2.py
    33ae09dccd6e749b8856a0ef7124ea6d *tools/make_html_r2.py
    a16aa3eacc680ff9339a5b65cf637e6f *tools/shot-html.mjs
    1140d53cccdcf3420487a31a064942c4 *build-r2/crops.json
    0d0ac84b0ef4b4e5c38abad652f4e2c5 *build-r2/figures.json
    781b911e3c2d75d8796a3cf7d439a5e4 *build-r2/html.json
    baad08cadc01ee4f007c30853080a773 *build-r2/masks.json
    1a16c81ffefafe03af84cebccefb04e8 *build-r2/measure.json
    f0cb998a2959c97c961977909a964137 *build-r2/measurements.json
    51e50f20d7e4d0180c7ebb7363eef677 *build-r2/placement-r2.json
    a12a420b2581cdd2fb02cf2e972cdeec *build-r2/probe.json
    ff2cccb0c8c8795c26a139af6c163dea *build-r2/probe-bounce.json
    250effe651ef74173c0160f88315f931 *build-r2/variants.json
    09652565f23af20cbc74c40e5c2d342e *img-r2/board-desktop-A.png
    4c73cb0ffb886442ba93080f59cce488 *img-r2/board-desktop-B.png
    845aa73d915ef8c2d3e9994d91ca944f *img-r2/board-desktop-C.png
    58c3d5857033b17be900b7c438c7b25b *img-r2/board-desktop-now.png
    2a9ffccaa079fa94b5a91111de80c832 *img-r2/board-phone-A.png
    1f1d4e77b7f4d27f6fa733e62f4ce264 *img-r2/board-phone-B.png
    39a1c1a932dbd8ae489ad5dd4fc900ec *img-r2/board-phone-C.png
    074ad4eff9e9f9e6da76201f51901bcb *img-r2/board-phone-now.png
    c2236afb83142bd2b9ad99f878daed50 *img-r2/ctx-a_dark_lane-A-bronze-1x.png
    e8f41e5efbd9be03b91e649ac7e21081 *img-r2/ctx-a_dark_lane-A-bronze-3x.png
    878a0b28f1b6f7854e7d11f02284a747 *img-r2/ctx-a_dark_lane-A-obsidian-1x.png
    e5c5ddbbe346a8641c80767e3ef002c8 *img-r2/ctx-a_dark_lane-A-obsidian-3x.png
    f5ca809bd64498f979a55db6e75f09ee *img-r2/ctx-a_dark_lane-B-bronze-1x.png
    dce132df9b74d8763fe270d6e0d5bce9 *img-r2/ctx-a_dark_lane-B-bronze-3x.png
    2887253aa48052860136bd7b87ae8d56 *img-r2/ctx-a_dark_lane-B-obsidian-1x.png
    d5b020e5509d6f7e0b463a77cf0fec1f *img-r2/ctx-a_dark_lane-B-obsidian-3x.png
    a0131e9f043e0c2942bf6981fd8d381f *img-r2/ctx-a_dark_lane-C-bronze-1x.png
    b334bcd3e38906242025b455d27e4cd0 *img-r2/ctx-a_dark_lane-C-bronze-3x.png
    faa5b01dc128d21cea513be8526ebc6d *img-r2/ctx-a_dark_lane-C-obsidian-1x.png
    e45d8b15bce5748b1c28c738fffaf9d1 *img-r2/ctx-a_dark_lane-C-obsidian-3x.png
    459283722ffbb5f124323efa7463324b *img-r2/ctx-a_dark_lane-now-bronze-1x.png
    20ffe25e7d991801b360362b11dd551c *img-r2/ctx-a_dark_lane-now-bronze-3x.png
    93ae0a6dfda660be11ba6a4926babc27 *img-r2/ctx-a_dark_lane-now-obsidian-1x.png
    8a44f8094105539c63252b5dbe7edc3c *img-r2/ctx-a_dark_lane-now-obsidian-3x.png
    0781eb4c1b2825ee423eaccd09b6ea92 *img-r2/ctx-b_bright_lava-A-bronze-1x.png
    c69fab764f61b34a8977f41e70d5fc73 *img-r2/ctx-b_bright_lava-A-bronze-3x.png
    0781eb4c1b2825ee423eaccd09b6ea92 *img-r2/ctx-b_bright_lava-A-obsidian-1x.png
    c69fab764f61b34a8977f41e70d5fc73 *img-r2/ctx-b_bright_lava-A-obsidian-3x.png
    28a2c589695493d7bbb2aacdb489957c *img-r2/ctx-b_bright_lava-B-bronze-1x.png
    223cf5e6ff6a64d24fc49db3fe93acde *img-r2/ctx-b_bright_lava-B-bronze-3x.png
    28a2c589695493d7bbb2aacdb489957c *img-r2/ctx-b_bright_lava-B-obsidian-1x.png
    223cf5e6ff6a64d24fc49db3fe93acde *img-r2/ctx-b_bright_lava-B-obsidian-3x.png
    c710ea2a1763d0520fdaa3e3174f0097 *img-r2/ctx-b_bright_lava-C-bronze-1x.png
    db0f851e6d13d43ca0b73ed97c97279e *img-r2/ctx-b_bright_lava-C-bronze-3x.png
    c710ea2a1763d0520fdaa3e3174f0097 *img-r2/ctx-b_bright_lava-C-obsidian-1x.png
    db0f851e6d13d43ca0b73ed97c97279e *img-r2/ctx-b_bright_lava-C-obsidian-3x.png
    9e8e00aac7b12f72a5bd714f90e83a21 *img-r2/ctx-b_bright_lava-now-bronze-1x.png
    f213cd83ec42eaafc17e0c9a864c708d *img-r2/ctx-b_bright_lava-now-bronze-3x.png
    9e8e00aac7b12f72a5bd714f90e83a21 *img-r2/ctx-b_bright_lava-now-obsidian-1x.png
    f213cd83ec42eaafc17e0c9a864c708d *img-r2/ctx-b_bright_lava-now-obsidian-3x.png
    0736b4b914cfb6b2785ab6f921225ebe *img-r2/ctx-c_busy_crossing-A-bronze-1x.png
    4080765e02f136efa7ca3c7ec0392a1b *img-r2/ctx-c_busy_crossing-A-bronze-3x.png
    0736b4b914cfb6b2785ab6f921225ebe *img-r2/ctx-c_busy_crossing-A-obsidian-1x.png
    4080765e02f136efa7ca3c7ec0392a1b *img-r2/ctx-c_busy_crossing-A-obsidian-3x.png
    aa8bdd6059a0978e427f1676c2a71103 *img-r2/ctx-c_busy_crossing-B-bronze-1x.png
    576d1d9727eed4ca2922c3bb5ec05393 *img-r2/ctx-c_busy_crossing-B-bronze-3x.png
    aa8bdd6059a0978e427f1676c2a71103 *img-r2/ctx-c_busy_crossing-B-obsidian-1x.png
    576d1d9727eed4ca2922c3bb5ec05393 *img-r2/ctx-c_busy_crossing-B-obsidian-3x.png
    b0fca413554e22e09c4b7a03bd18e7cd *img-r2/ctx-c_busy_crossing-C-bronze-1x.png
    58f87dd148c71a6fe28d287507e06c1b *img-r2/ctx-c_busy_crossing-C-bronze-3x.png
    b0fca413554e22e09c4b7a03bd18e7cd *img-r2/ctx-c_busy_crossing-C-obsidian-1x.png
    58f87dd148c71a6fe28d287507e06c1b *img-r2/ctx-c_busy_crossing-C-obsidian-3x.png
    4d8b000a7b6fc440318558c1fd1e101e *img-r2/ctx-c_busy_crossing-now-bronze-1x.png
    30e0324afee7244bec43a452ad847916 *img-r2/ctx-c_busy_crossing-now-bronze-3x.png
    4d8b000a7b6fc440318558c1fd1e101e *img-r2/ctx-c_busy_crossing-now-obsidian-1x.png
    30e0324afee7244bec43a452ad847916 *img-r2/ctx-c_busy_crossing-now-obsidian-3x.png
    de5ae8575cbf01b732418d63939cea72 *img-r2/ctx-d_warden_lava-A-bronze-1x.png
    752a307d40d14932d1d3e1dcc6e9e187 *img-r2/ctx-d_warden_lava-A-bronze-3x.png
    4f39da7493b81938390318c7d47ad354 *img-r2/ctx-d_warden_lava-A-obsidian-1x.png
    2a191ca41920dd12e104dd53c4bcc77b *img-r2/ctx-d_warden_lava-A-obsidian-3x.png
    25d041a6857b6d008ee35fd25a611cbd *img-r2/ctx-d_warden_lava-B-bronze-1x.png
    f1279e866841ed8c2543ec9793b002c5 *img-r2/ctx-d_warden_lava-B-bronze-3x.png
    56d23492a44140c11ff14878774db57b *img-r2/ctx-d_warden_lava-B-obsidian-1x.png
    1589f252d3b3b15f0657b0173140be4e *img-r2/ctx-d_warden_lava-B-obsidian-3x.png
    b82cc711e0b90efb436fd87d83985fdd *img-r2/ctx-d_warden_lava-C-bronze-1x.png
    791236147195e410b2d309840614b0fc *img-r2/ctx-d_warden_lava-C-bronze-3x.png
    a3987de67d78b47d3762e21ab5178e42 *img-r2/ctx-d_warden_lava-C-obsidian-1x.png
    8ac126d8a32ee4dc480212281897a084 *img-r2/ctx-d_warden_lava-C-obsidian-3x.png
    c646a82d7f11f80f9f5beb1b6a1719ca *img-r2/ctx-d_warden_lava-now-bronze-1x.png
    7d3c4a4cd1f02699b688a26107598044 *img-r2/ctx-d_warden_lava-now-bronze-3x.png
    3e583b46be094b0be56f34c2cb4dbf44 *img-r2/ctx-d_warden_lava-now-obsidian-1x.png
    a90be2a102fc082ef64308b90fed058f *img-r2/ctx-d_warden_lava-now-obsidian-3x.png
    0e628855edf3aced7fb8fb22cf90a2f3 *img-r2/full-desktop-A-bronze.png
    84d8c6f7602d5ca40867c9b10cbcf6ae *img-r2/full-desktop-A-obsidian.png
    0caa0181d846f5d7f2d557dfe1ec0e7e *img-r2/full-desktop-B-bronze.png
    51a46b628dab58437479803a57f987ac *img-r2/full-desktop-B-obsidian.png
    58f5ddaf20afc83beb05ac43b0935cbc *img-r2/full-desktop-C-bronze.png
    4ea1e691846d9a5681ee66d8336c98ea *img-r2/full-desktop-C-obsidian.png
    584ee9a87cf4bdf96eece2c82687b759 *img-r2/full-desktop-now-bronze.png
    1630033a0132a85f7a869fb44b78d222 *img-r2/full-desktop-now-obsidian.png
    ebfcf2b9afd89363138845662a13973b *img-r2/full-phone-A-bronze.png
    e88ef1f970c847287f086efad9c639d3 *img-r2/full-phone-A-obsidian.png
    5b70b435869ca5af517e9bc66935bed7 *img-r2/full-phone-B-bronze.png
    8616bec9a29bfdf997cd8b48cd17b676 *img-r2/full-phone-B-obsidian.png
    cda65b8345758d49816e15abc0d31a27 *img-r2/full-phone-C-bronze.png
    e7a6d9ad7f7311da7885ebdcc235fd0d *img-r2/full-phone-C-obsidian.png
    bffda2798bd99f9bee5cff7d1817346f *img-r2/full-phone-now-bronze.png
    48e67abd78d358f1759e24503becd94c *img-r2/full-phone-now-obsidian.png
    8cc34ebaae69fcc6f1ee31b4df9408b2 *img-r2/phone-A-bronze-css.png
    d4b09af95e23a7b7dce14f341914d214 *img-r2/phone-A-bronze-dev1x.png
    d885c6853e2e19d2ffde6e568e6c1a9e *img-r2/phone-A-bronze-device.png
    f4c1730eae5b8aafa33e056b40dd9ba0 *img-r2/phone-A-obsidian-css.png
    d4b09af95e23a7b7dce14f341914d214 *img-r2/phone-A-obsidian-dev1x.png
    edb6f7a1bde940e66a1ac978b0194d74 *img-r2/phone-A-obsidian-device.png
    9d8f096b0ae7324d24861f77e21cfc72 *img-r2/phone-B-bronze-css.png
    e007a21525db4dcf8cfa2ddbea40a4ea *img-r2/phone-B-bronze-dev1x.png
    e3d65d270efc0c112f5b510ad6277229 *img-r2/phone-B-bronze-device.png
    67f3e5f17af25fd28eed4c1c39ed6de8 *img-r2/phone-B-obsidian-css.png
    e007a21525db4dcf8cfa2ddbea40a4ea *img-r2/phone-B-obsidian-dev1x.png
    029bac13f43e4ddbd03c4edc50e6231b *img-r2/phone-B-obsidian-device.png
    526eab08bf1a3fab87ac290bb59f53d1 *img-r2/phone-C-bronze-css.png
    df644c7aa7a57fd32bfe94e879d78be7 *img-r2/phone-C-bronze-dev1x.png
    2aa30cb0d9ed115202c9756d80c3c144 *img-r2/phone-C-bronze-device.png
    906b3b469112df384319940c772ed6c5 *img-r2/phone-C-obsidian-css.png
    df644c7aa7a57fd32bfe94e879d78be7 *img-r2/phone-C-obsidian-dev1x.png
    7dd980fbebb79f6807a60b9eaf2f46fe *img-r2/phone-C-obsidian-device.png
    0107af8ee1096761ee405c1df17f80b7 *img-r2/phone-now-bronze-css.png
    7a37028c4cb4727d5fd4b67330408ad7 *img-r2/phone-now-bronze-dev1x.png
    f28e305e8012602ef83afe0a9fad9a4b *img-r2/phone-now-bronze-device.png
    56b38c4e14c73601f9b256914dd6c687 *img-r2/phone-now-obsidian-css.png
    7a37028c4cb4727d5fd4b67330408ad7 *img-r2/phone-now-obsidian-dev1x.png
    6c99a61091e74c62dfc307dc885a3532 *img-r2/phone-now-obsidian-device.png
    49dbff95e1aecab688c4c5201e81ec4f *img-r2/warden-A-bronze-1x.png
    efdc4ae48d74e2d0ec4782d711204ce3 *img-r2/warden-A-bronze-3x.png
    0c57e0e1c6e23d5f8d85f99838c03773 *img-r2/warden-A-obsidian-1x.png
    2dd0913924deaf18fcb4c2ffe28ad03e *img-r2/warden-A-obsidian-3x.png
    481d8b816fcb77c26c12cdb9105e9d88 *img-r2/warden-B-bronze-1x.png
    e2559bc851eaf80c8ccfbfe45a374a5d *img-r2/warden-B-bronze-3x.png
    18aab6db07d42202839f1467ced6e065 *img-r2/warden-B-obsidian-1x.png
    ec842e178ddc4ad4f9ba6c1fbd0ac1c2 *img-r2/warden-B-obsidian-3x.png
    1f2b93f0dbe1ea8edf586a458c674f01 *img-r2/warden-C-bronze-1x.png
    a3309378cf23f4e612719f2ae96e6403 *img-r2/warden-C-bronze-3x.png
    49a445d81a9ce9a6e2f1c47b88b77a2f *img-r2/warden-C-obsidian-1x.png
    619038a1b3a51332e8e3b9b876710f51 *img-r2/warden-C-obsidian-3x.png
    ed5d6101a6ddea47cc9086fd1c4e673a *img-r2/wardenlava-A-bronze-1x.png
    b9e2765e461850b726149d55540752cc *img-r2/wardenlava-A-bronze-3x.png
    c9020d8bd08c59d7194e814fdd1b7b2b *img-r2/wardenlava-A-obsidian-1x.png
    2ea81e346b1fb1a9190e428bc1495443 *img-r2/wardenlava-A-obsidian-3x.png
    6c6d3518eda4495cc1fdbfecd3017638 *img-r2/wardenlava-B-bronze-1x.png
    588d67a491c4bfe5dfed382759c18f2a *img-r2/wardenlava-B-bronze-3x.png
    c4633dee2e489ca146d428905589ba3f *img-r2/wardenlava-B-obsidian-1x.png
    7a176c46422fc2cc705bd46ca0a103a5 *img-r2/wardenlava-B-obsidian-3x.png
    0cfa5d4702102e0c255a20e260cef16b *img-r2/wardenlava-C-bronze-1x.png
    d165afc2021018707061872dfef999b4 *img-r2/wardenlava-C-bronze-3x.png
    05f2f45c986035f879a49512833f6fef *img-r2/wardenlava-C-obsidian-1x.png
    9d8e2dcef7d8e57ccdabca9c8bd75e5d *img-r2/wardenlava-C-obsidian-3x.png
    ba0ed3bfc91359a5320d275687116ec1 *img-r2/wardenlava-now-bronze-1x.png
    90edc4e298488226ae0ca5eb9dece6d6 *img-r2/wardenlava-now-bronze-3x.png
    7ccc83c899a1e1ba73d06d085680a24d *img-r2/wardenlava-now-obsidian-1x.png
    10fa2375d404b668aeadb4c91680caa4 *img-r2/wardenlava-now-obsidian-3x.png
    e7a8a80219144f98ef46b6be42c8e1e9 *img-r2/warden-now-bronze-1x.png
    a084aa1c89e0dc26a77c25c8537caa69 *img-r2/warden-now-bronze-3x.png
    ab4b571f4e5726a6baf3672450fac137 *img-r2/warden-now-obsidian-1x.png
    13c74f16505e642df0adca5dd7cf50b8 *img-r2/warden-now-obsidian-3x.png
    a729b4bee4a8b4873762a89ec0be90bc *masks-r2/zones-desktop.png
    8f042af2d937981606dcadbb56070abe *masks-r2/zones-over-desktop.png
    dabc210434b9cea2fe05ae2ef37ea79d *masks-r2/zones-over-phone.png
    19155e7994b3876e1a5fd874ab2beb8f *masks-r2/zones-phone.png
