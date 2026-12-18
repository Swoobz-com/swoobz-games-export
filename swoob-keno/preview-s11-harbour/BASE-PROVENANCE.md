# preview-s11-harbour — base provenance (2026-09-29)

BASE-HASHES.txt = md5 of every file copied into this folder at creation (80 files). Check: `cd preview-s11-harbour && md5sum -c BASE-HASHES.txt`.

- 48 files = byte copies of `output/s10-m3g-snapshot/` (TREE-HASHES.txt not copied); all 48 match `output/s10-m3g-tree-hashes.txt`.
- 32 files the snapshot does not hold (the M3g harness serves them from the live root as fallback), copied from the live root. Found by logging every request of a desktop 1920x1080 + Pixel 7 load and one played round against the snapshot (`C:/Users/Erstr/swoobz-archive/keno-s11-art/discover.tsv`), plus js/keno-audio-data-aac.js (the non-opus branch) and serve.mjs. Every one has an mtime BEFORE the M3g snapshot (2026-09-28 23:03:04); the three audio files are also named OK in output/s10-m3g/gates/freeze-check-after.txt (that list's hashes file is not on disk, so their M3g identity is inferred from mtime, not proven by hash):

| mtime | file | md5 |
|---|---|---|
| 2026-09-20 22:33:39 | art/r3/backdrop/desktop-d14.png | d9a9cc2ebf8cf8ff067c471d75defb79 |
| 2026-09-21 00:02:43 | art/r3/deck/chest_coins.png | c2e3f84c049b75d7d4c4f6835f2917b8 |
| 2026-09-18 21:10:08 | art/r3/fx/shell_0.png | 336357723a5c2b29f9c7e1eae1ddd965 |
| 2026-09-23 17:43:20 | art/r3/rig/v2/swoob_rig_v2.png | 06429d1b3a5d1c8241155398679fcde8 |
| 2026-09-24 19:33:33 | art/s8/crop/boat_foam.png | 28510e624467ec5d99a7e4425de6143c |
| 2026-09-24 19:33:34 | art/s8/crop/boat_hull.png | 731b2301e182abb948b977e27765a43e |
| 2026-09-24 19:33:34 | art/s8/crop/boat_rig.png | 6792ba72055e48bdfed5b2c21d3c47e3 |
| 2026-09-24 19:33:34 | art/s8/crop/boat_ripple.png | 735dcb1c8adb31b2fb2e286c592596bf |
| 2026-09-24 19:33:34 | art/s8/crop/boat_water_shadow.png | 7492eefb2b781c9f981d11830ff293e9 |
| 2026-09-24 19:33:34 | art/s8/crop/boat_wreck_strip.png | 5eba3102613c5a878a18d3961a5fd74a |
| 2026-09-24 19:33:34 | art/s8/crop/chest_foam.png | 270c15bce858741017295d681b0a824d |
| 2026-09-24 19:33:35 | art/s8/crop/chest_lid_open_strip.png | 5e07ff81c07c4a56c75ee2125b40a58b |
| 2026-09-24 19:33:35 | art/s8/crop/chest_surface_foam_strip.png | 1040da8d3d862f6671cbff104e351cfe |
| 2026-09-24 19:33:35 | art/s8/crop/chest_water_shadow.png | 9ac788db532a503abf57110d7e853f44 |
| 2026-09-24 19:33:35 | art/s8/crop/pick_splash_strip.png | 6dd529aef7cba174dc8a64640083eda3 |
| 2026-09-24 19:33:36 | art/s8/crop/raft_a_break_strip.png | 09db2007e34784186496e42fd6e90c60 |
| 2026-09-24 19:33:36 | art/s8/crop/raft_a_foam.png | 982fe9cd4ef686ed3e0aca53e3ad8217 |
| 2026-09-24 19:33:36 | art/s8/crop/raft_a_idle.png | 21c3f3144cf8ae2d759ec165841a8d49 |
| 2026-09-24 19:33:37 | art/s8/crop/raft_b_break_strip.png | 946e5070d4d8ef70d8737cde2742d325 |
| 2026-09-24 19:33:37 | art/s8/crop/raft_b_foam.png | 8ffca3b65272b4dbf1f9f391675cfbd2 |
| 2026-09-24 19:33:37 | art/s8/crop/raft_b_idle.png | 354a895b91cd9a922b0df82fbf189f9f |
| 2026-09-24 19:33:38 | art/s8/crop/raft_c_break_strip.png | f4ee78f59b7df992de3fad4d06ed448d |
| 2026-09-24 19:33:38 | art/s8/crop/raft_c_foam.png | 769ffd5e000fbf7968a9d9a3a5219040 |
| 2026-09-24 19:33:38 | art/s8/crop/raft_c_idle.png | 8ad823e98a9da065f4b194cae879f92d |
| 2026-09-24 02:47:53 | art/s8/font/LilitaOne-Regular.ttf | 0d4e1383accd17a50bcc7d69f5ac7582 |
| 2026-09-24 17:03:23 | art/s8/v4/out/ambient_crab_strip.png | 73b4141e0dbbfa935f2d83c9d04edb34 |
| 2026-09-24 17:03:23 | art/s8/v4/out/ambient_flag_strip.png | 6eec1677be9f3a5b17ca8f8a87925d54 |
| 2026-09-28 08:20:21 | js/keno-audio-data-opus.js | fb0ffc2f9198254ca0531de61f5e3f35 |
| 2026-09-28 21:15:53 | js/keno-audio.js | 83ec1b625ed5fcb1c192a7109f04f12a |
| 2026-09-23 16:01:44 | vendor/spine-canvas-4.3.13/spine-canvas.min.js | 2e00d7803360baa77c4faabdd0e70cd5 |
| 2026-09-28 08:20:21 | js/keno-audio-data-aac.js | ae7aaec892355baaeca64d90c90b2da1 |
| 2026-09-17 21:29:33 | serve.mjs | 2ae256de0c4d156107592c6401fdc483 |

Run: `node serve.mjs 5341` inside this folder → http://localhost:5341/ .
