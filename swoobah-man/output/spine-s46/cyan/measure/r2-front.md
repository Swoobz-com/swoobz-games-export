# S46 idle measurement: unknown / front

Overall verdict: **FAIL**

Evidence: `C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man\output\spine-s46\cyan\idle-front.png`

Figure height H: **113 source px** / **45.200 board px** (alpha > 0.5).

| Metric | Measured | Target | Verdict |
|---|---:|---:|:---:|
| Declared period | 1.700s | absolute error <= 150 ms | PASS |
| Measured period | 1.700s | 1.70 s +/- 0.15 s | PASS |
| Hip amplitude, source | 2.549 px | diagnostic | INFO |
| Hip amplitude, board | 1.019 px | diagnostic | INFO |
| Hip amplitude, normalized | 2.255% H | 2.7% +/- 0.5% H | PASS |
| Head amplitude, source | 1.634 px | diagnostic | INFO |
| Head amplitude, board | 0.654 px | diagnostic | INFO |
| Head amplitude, normalized | 1.446% H | 1.5% +/- 0.4% H | PASS |
| Head lag vs body hip | 95.351ms | positive 100-150 ms | FAIL |
| Hem band 1 lag vs body hip | -29.441ms | informational; expected approximately 50-110 ms | INFO |
| Independent chain segments | 5 | >= 6 | FAIL |
| Max landmark step, subpixel alpha centroid | 0.345% H | < 0.5% H | PASS |
| Max silhouette-boundary step, binary pixels | 0.885% H | pixel-quantized diagnostic; not used for verdict | INFO |
| Matte L* max | 99.902 | < 85 | FAIL |
| Matte L* p99.9 | 99.459 | diagnostic | INFO |
| Pixels below ground | 0 px | 0 | PASS |
| Loop seam centroid delta | 0.233% H | frame 0 vs last silhouette-centroid delta < 0.5% H | PASS |

Hip band: 38-58% H measured upward from ground; float centroid of alpha weights in a silhouette-ground-anchored horizontal band.
Head band: top 30% H (70-100% from ground).
Period method: mean-removed body-hip horizontal-centroid circular autocorrelation.
Lag sign: positive = head follows hip; correlation quality 0.997, fit error 0.003.
Binary boundary quantum: 1 source px = 0.400 board px = 0.885% H; diagnostic only.
Matte exclusion: heuristic: exclude opaque pixels only when L*>90 and sRGB saturation>0.20.
Chain input: 6 horizontal bands over bottom 0-35% H from ground.

## Chain segments

| Segment | Track | Amplitude source px | Amplitude board px | Amplitude % H | Delay from above ms | Ratio to above | Independent |
|---:|---|---:|---:|---:|---:|---:|:---:|
| 1 | band-1 | 3.038 | 1.215 | 2.689 | -29.441 | 1.190 | yes |
| 2 | band-2 | 3.014 | 1.206 | 2.667 | 6.769 | 0.992 | no |
| 3 | band-3 | 2.926 | 1.170 | 2.589 | 70.031 | 0.971 | yes |
| 4 | band-4 | 2.863 | 1.145 | 2.533 | 84.925 | 0.978 | yes |
| 5 | band-5 | 2.794 | 1.118 | 2.473 | 85.116 | 0.976 | yes |
| 6 | band-6 | 2.732 | 1.093 | 2.418 | 73.127 | 0.978 | yes |
