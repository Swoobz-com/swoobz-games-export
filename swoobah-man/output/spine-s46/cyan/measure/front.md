# S46 idle measurement: cyan / front

Overall verdict: **FAIL**

Evidence: `C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man\output\spine-s46\cyan\frames\front`

Figure height H: **113 source px** / **45.200 board px** (alpha > 0.5).

| Metric | Measured | Target | Verdict |
|---|---:|---:|:---:|
| Declared period | 2.000s | absolute error <= 150 ms | PASS |
| Measured period | 2.000s | 1.70 s +/- 0.15 s | FAIL |
| Hip amplitude, source | 2.719 px | diagnostic | INFO |
| Hip amplitude, board | 1.087 px | diagnostic | INFO |
| Hip amplitude, normalized | 2.406% H | 2.7% +/- 0.5% H | PASS |
| Head amplitude, source | 3.027 px | diagnostic | INFO |
| Head amplitude, board | 1.211 px | diagnostic | INFO |
| Head amplitude, normalized | 2.679% H | 1.5% +/- 0.4% H | FAIL |
| Head-vs-hip lag | -137.774ms | positive 100-150 ms | FAIL |
| Independent chain segments | 0 | >= 6 | FAIL |
| Max landmark step | 0.622% H | < 0.5% H | FAIL |
| Max silhouette-boundary step | 0.591% H | < 0.5% H | FAIL |
| Matte L* max | 99.902 | < 85 | FAIL |
| Matte L* p99.9 | 99.459 | diagnostic | INFO |
| Pixels below ground | 0 px | 0 | PASS |
| Loop seam centroid delta | 2.256% H | frame 0 vs last silhouette-centroid delta < 0.5% H | FAIL |

Period method: mean-removed hip/lower-body horizontal-centroid circular autocorrelation.
Lag sign: positive = head follows hip; correlation quality 0.657, fit error 0.343.
Matte exclusion: heuristic: exclude opaque pixels only when L*>90 and sRGB saturation>0.20.
Chain input: not supplied.

## Chain segments

| Segment | Track | Amplitude source px | Amplitude board px | Amplitude % H | Delay from above ms | Ratio to above | Independent |
|---:|---|---:|---:|---:|---:|---:|:---:|
| - | no chain mask or bands supplied | - | - | - | - | - | no |
