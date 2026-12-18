# EXPORT MANIFEST · Swoobah Man thief + cyan · S49 r3 export (rigotty, 2026-09-26)

Source: `output/cast-s49-sheets-r2/export` (thief `e717e87e0c2b1d7299579f2c31c6d02a`, cyan `1c47967f6c21d63ee5b2ecae9e4ee253`), read-only. This export = the r2 json with every r2 animation byte-identical and in the same order EXCEPT `p_6d483fad14cf` (the D4 cell look_f_l front wf4, replaced), plus the new actions of `KEY-POSES-THIEF-CYAN-v5-NEW-ACTIONS.md` (G7 idle-break A / B + move_in_from_b; G8 hit + move_hit, strike + spook; the optional caught). The r3 json minus the new animations re-serialises to the r2 json minus p_6d483fad14cf byte for byte. Images are byte copies.

| file | md5 | bytes | poses |
|---|---|---|---|
| `thief/thief-proof.json` | `bbf6cf1daa91a734d5e212f2cceecf69` | 980211 | r3c 282 + r2 85 + r3 224 |
| `cyan/cyan-proof.json` | `46dfe6e08627ff5e0a7655f995938e9e` | 3658114 | r3c 197 + r2 126 + r3 119 |

Scale unchanged (proof-r3c MANIFEST): thief 45/55 game px per rig unit; cyan_px_per_rig 0.5. Spine 4.2 json, one single-key animation `p_<pose id>` per distinct pose; the pose id per engine cell is in `../sheets.json` (`s49.cells`).

## New cells by gap

| gap | record | cells |
|---|---|---|
| D4 | thief look_f_l/front | 1 |
| G7 | thief idle_break_a/back | 29 |
| G7 | thief idle_break_a/front | 29 |
| G7 | thief idle_break_a/side | 29 |
| G7 | thief idle_break_b/front | 29 |
| G7 | thief idle_break_b/side | 29 |
| G7 | thief move_in_from_b/front | 5 |
| G7 | thief move_in_from_b/side | 5 |
| G8 | cyan spook/back | 28 |
| G8 | cyan spook/front | 28 |
| G8 | cyan spook/side | 28 |
| G8 | cyan strike/back | 15 |
| G8 | cyan strike/front | 15 |
| G8 | cyan strike/side | 15 |
| G8 | thief hit/front | 30 |
| G8 | thief move_hit/back | 14 |
| G8 | thief move_hit/front | 16 |
| G8 | thief move_hit/side | 16 |
| G8 (optional) | thief caught/front | 12 |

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
