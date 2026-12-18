# S46 idle measurement: unknown / front

Overall verdict: **FAIL**

Evidence: `C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man\output\spine-s46\cyan\idle-front.png`

Figure height H: **113 source px** / **45.200 board px** (alpha > 0.5).

| Metric | Measured | Target | Verdict |
|---|---:|---:|:---:|
| Declared period | 1.700s | absolute error <= 150 ms | PASS |
| Measured period | 1.700s | 1.70 s +/- 0.15 s | PASS |
| Hip amplitude, source | 2.719 px | diagnostic | INFO |
| Hip amplitude, board | 1.087 px | diagnostic | INFO |
| Hip amplitude, normalized | 2.406% H | 2.7% +/- 0.5% H | PASS |
| Head amplitude, source | 3.027 px | diagnostic | INFO |
| Head amplitude, board | 1.211 px | diagnostic | INFO |
| Head amplitude, normalized | 2.679% H | 1.5% +/- 0.4% H | FAIL |
| Head-vs-hip lag | -103.484ms | positive 100-150 ms | FAIL |
| Independent chain segments | 5 | >= 6 | FAIL |
| Max landmark step | 1.022% H | < 0.5% H | FAIL |
| Max silhouette-boundary step | 0.591% H | < 0.5% H | FAIL |
| Matte L* max | 99.902 | < 85 | FAIL |
| Matte L* p99.9 | 99.459 | diagnostic | INFO |
| Pixels below ground | 0 px | 0 | PASS |
| Loop seam centroid delta | 0.314% H | frame 0 vs last silhouette-centroid delta < 0.5% H | PASS |

Period method: mean-removed hip/lower-body horizontal-centroid circular autocorrelation.
Lag sign: positive = head follows hip; correlation quality 0.992, fit error 0.008.
Matte exclusion: heuristic: exclude opaque pixels only when L*>90 and sRGB saturation>0.20.
Chain input: 6 horizontal bands over lower 35% of silhouette.

## Chain segments

| Segment | Track | Amplitude source px | Amplitude board px | Amplitude % H | Delay from above ms | Ratio to above | Independent |
|---:|---|---:|---:|---:|---:|---:|:---:|
| 1 | band-1 | 3.043 | 1.217 | 2.693 | -103.663 | 1.120 | yes |
| 2 | band-2 | 3.043 | 1.217 | 2.693 | 5.243 | 1.000 | no |
| 3 | band-3 | 2.993 | 1.197 | 2.648 | 57.552 | 0.984 | yes |
| 4 | band-4 | 2.902 | 1.161 | 2.568 | 89.224 | 0.970 | yes |
| 5 | band-5 | 2.791 | 1.117 | 2.470 | 83.106 | 0.962 | yes |
| 6 | band-6 | 2.744 | 1.098 | 2.428 | 71.948 | 0.983 | yes |
