# S46 idle measurement: cyan / side

Overall verdict: **FAIL**

Evidence: `C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man\output\spine-s41\cyan\sheets\idle-side.png`

Figure height H: **92 source px** / **46.000 board px** (alpha > 0.5).

| Metric | Measured | Target | Verdict |
|---|---:|---:|:---:|
| Declared period | 1.000s | absolute error <= 150 ms | PASS |
| Measured period | 1.000s | 1.70 s +/- 0.15 s | FAIL |
| Hip amplitude, source | 0.794 px | diagnostic | INFO |
| Hip amplitude, board | 0.397 px | diagnostic | INFO |
| Hip amplitude, normalized | 0.863% H | 2.7% +/- 0.5% H | FAIL |
| Head amplitude, source | 0.039 px | diagnostic | INFO |
| Head amplitude, board | 0.019 px | diagnostic | INFO |
| Head amplitude, normalized | 0.042% H | 1.5% +/- 0.4% H | FAIL |
| Head-vs-hip lag | 149.873ms | positive 100-150 ms | PASS |
| Independent chain segments | 0 | >= 6 | FAIL |
| Max landmark step | 3.603% H | < 0.5% H | FAIL |
| Max silhouette-boundary step | 4.160% H | < 0.5% H | FAIL |
| Matte L* max | 99.755 | < 85 | FAIL |
| Matte L* p99.9 | 99.408 | diagnostic | INFO |
| Pixels below ground | 0 px | 0 | PASS |
| Loop seam centroid delta | 0.712% H | frame 0 vs last silhouette-centroid delta < 0.5% H | FAIL |

Period method: mean-removed hip/lower-body horizontal-centroid circular autocorrelation.
Lag sign: positive = head follows hip; correlation quality 0.481, fit error 0.519.
Matte exclusion: heuristic: exclude opaque pixels only when L*>90 and sRGB saturation>0.20.
Chain input: not supplied.

## Chain segments

| Segment | Track | Amplitude source px | Amplitude board px | Amplitude % H | Delay from above ms | Ratio to above | Independent |
|---:|---|---:|---:|---:|---:|---:|:---:|
| - | no chain mask or bands supplied | - | - | - | - | - | no |
