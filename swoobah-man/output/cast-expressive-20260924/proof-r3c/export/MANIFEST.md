# EXPORT MANIFEST · Swoobah Man thief + cyan · proof round 3c (rigotty, 2026-09-26)

These are the Spine files the game will load or bake (spec v4 §1.5 "the files the game will use"). Every R3c proof frame in
`../PROOF.html` was rendered from exactly these bytes with no post-pass (tolerance vs an independent renderer: gateotty r3, <= 6/255 on AA
seam px at 12x, <= 0.06/255 at 1x); plates-v4b + plates-v4c (front/stub-L rim) wired, far arm (S_stub-R) dropped (R1), cyan byte-identical to r3b; the ground lift, the drape and every per-pose
correction are keys inside the json. Runtime: Spine 4.2 json (header 4.2.43), one single-key animation `p_<pose id>` per
distinct pose (the bake reads the pose id per engine cell from `../build/timeline.json`).

| file | md5 | bytes |
|---|---|---|
| `thief/thief-proof.json` | `06d90288ce0cf7aad10ff69a35c83571` | 512124 |
| `cyan/cyan-proof.json` | `59a8409b4edd5381ed200c85be523181` | 2820874 |

**Scale (write once, never per frame):**

- thief: **0.818182 game px per rig unit** (45 / 55, unchanged)
- cyan: **cyan_px_per_rig = 0.500000 game px per rig unit** = 45.0 / H_rest, H_rest = 90.0000 rig units (front REST, alpha >= 128, raw json, 2160 rows at 24 px per rig unit); the rest then reads 45.000 game px at the proof scale.

**Engine rules:** no ground / bob / squash offset on top of the json (the json carries it); 60 fps engine frame selection as
in the proof; look-ahead start = max(want, turn - 8 frames, first plain-walk frame), lead 2..8 frames (<= 133 ms).

## Images

| file | md5 |
|---|---|
| `thief/images/back/body.png` | `6b8d2ae712e67d8cfb32b3fd2169682f` |
| `thief/images/back/cloak.png` | `f67807278c3ad2a473fcb7d08823e588` |
| `thief/images/back/hood.png` | `ff072cdd321995e4e3f74735dd9db17e` |
| `thief/images/back/stub-L.png` | `d8f67be1068a204f800024de7d00e36b` |
| `thief/images/back/stub-R.png` | `be6df66f8849f6c4b6baeb1404c01b4f` |
| `thief/images/bounds_anchor.png` | `9ffe0a8357cde11daa0f3c5a0dd53292` |
| `thief/images/front/body.png` | `cabddc6c5c36a2a2bf4e749320fea742` |
| `thief/images/front/cloak-L.png` | `5ee37f5fffa953043a5904ef52262533` |
| `thief/images/front/cloak-R.png` | `a2cf26c716aa151a0b1f556f8f17a935` |
| `thief/images/front/hood-34-left.png` | `3df37e133440d80f2c9d87bc3fb7a6b9` |
| `thief/images/front/hood-34.png` | `e0544552b4031af3278daea3541acc01` |
| `thief/images/front/hood.png` | `e8f5ce20ac01e38104e1e43d79afe518` |
| `thief/images/front/stub-L.png` | `07c9cc053246a749c68a56cee41c4727` |
| `thief/images/front/stub-R.png` | `e652700fb8cbcca2d8e1dd869c2e5a3f` |
| `thief/images/front/visor-34-left.png` | `28730530c074808a4aace7652a49dc65` |
| `thief/images/front/visor-34.png` | `8819776dd2a16f4bed39c55cba32d7cf` |
| `thief/images/front/visor.png` | `4fb1962c2e92b440d8e4adc05878acd3` |
| `thief/images/side/body.png` | `5e666e59aadf47d7709312d6afee33f4` |
| `thief/images/side/cloak-L.png` | `c0e7dbd8c1e876c2766a532a38526c12` |
| `thief/images/side/cloak-R.png` | `e1285a25006be8ab3328fce50628a5da` |
| `thief/images/side/hood-34-notip.png` | `1ae5754fd5186e3875859b6b70a2f51b` |
| `thief/images/side/hood-notip.png` | `4055b64d57a68454cf75e0de7e6853cb` |
| `thief/images/side/hood-tip.png` | `87755561d0acff23e215043ce7752a06` |
| `thief/images/side/hood.png` | `2d21c9c18ed5158037095b770d3e2a18` |
| `thief/images/side/stub-L.png` | `6aeaa7f1d55a36e5a2aff1cb850efa2a` |
| `thief/images/side/visor-34.png` | `9feb66201a4adec3696e2c24eb6c7e22` |
| `thief/images/side/visor.png` | `c96160f6a924e3c9f3c2f16f2168baf1` |
| `cyan/images/body-skirt.png` | `f10bf4a67169505961c685d179e81a00` |
| `cyan/images/body.png` | `4b13de5a78dbb4a719948c110fe9bf5d` |
| `cyan/images/bottom-wave.png` | `1a29c9258ac00c73aea84edce16836c0` |
| `cyan/images/bounds_anchor.png` | `b26cc069430ebb83c77cadb45805883e` |
| `cyan/images/eye-L.png` | `39d35bea371bcaa93a7ca09e5ab19c8a` |
| `cyan/images/eye-R.png` | `54dc3f302aee6c3b928b5a932d48efc5` |
| `cyan/images/eyelid-L.png` | `21b621f854bd6596e40cc3d4e12291df` |
| `cyan/images/eyelid-R.png` | `8e5fc23abe0d8438baa21da8101ab1ca` |
| `cyan/images/highlight.png` | `d275b2db5ee99d8dcbae9c56abe689f7` |
| `cyan/images/mouth-grin-side.png` | `9dc4158bcf559edb36d3f6b004f5a43b` |
| `cyan/images/mouth-grin.png` | `b7a8951b0db1e2dae27d00929b76f669` |
| `cyan/images/mouth-o-side.png` | `43d0768a0fc4672be698175baf2528df` |
| `cyan/images/mouth-o.png` | `6ddb7e7b9ed5dc0a49d642a68cc8c309` |
| `cyan/images/mouth-smile-side.png` | `05106fe5ff4eeaf74bdab0d3c9066630` |
| `cyan/images/mouth-smile.png` | `6980b5fe911a091f00b877e26f933d3e` |
| `cyan/images/mouth.png` | `ab56f76442f2d6c2bce8b64812f723cc` |
| `cyan/images/pupil-L.png` | `8fc9872303b7873e2c923fa70d1662a3` |
| `cyan/images/pupil-R.png` | `8fc9872303b7873e2c923fa70d1662a3` |
