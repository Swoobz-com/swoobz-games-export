# S46 idle measurement: synthetic-blob / jump-fail

Overall verdict: **FAIL**

Evidence: `C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man\tools\s46\fixtures\jump-fail.png`

Figure height H: **179 source px** / **179.000 board px** (alpha > 0.5).

| Metric | Measured | Target | Verdict |
|---|---:|---:|:---:|
| Declared period | 1.700s | absolute error <= 150 ms | PASS |
| Measured period | 1.700s | 1.70 s +/- 0.15 s | PASS |
| Hip amplitude, source | 4.875 px | diagnostic | INFO |
| Hip amplitude, board | 4.875 px | diagnostic | INFO |
| Hip amplitude, normalized | 2.723% H | 2.7% +/- 0.5% H | PASS |
| Head amplitude, source | 3.375 px | diagnostic | INFO |
| Head amplitude, board | 3.375 px | diagnostic | INFO |
| Head amplitude, normalized | 1.886% H | 1.5% +/- 0.4% H | PASS |
| Head lag vs body hip | 117.185ms | positive 100-150 ms | PASS |
| Hem band 1 lag vs body hip | 32.296ms | informational; expected approximately 50-110 ms | INFO |
| Independent chain segments | 6 | >= 6 | PASS |
| Max landmark step, subpixel alpha centroid | 1.117% H | < 0.5% H | FAIL |
| Max silhouette-boundary step, binary pixels | 1.117% H | pixel-quantized diagnostic; not used for verdict | INFO |
| Matte L* max | 53.869 | < 85 | PASS |
| Matte L* p99.9 | 52.796 | diagnostic | INFO |
| Pixels below ground | 0 px | 0 | PASS |
| Loop seam centroid delta | 0.238% H | frame 0 vs last silhouette-centroid delta < 0.5% H | PASS |

Hip band: 38-58% H measured upward from ground; float centroid of alpha weights in a silhouette-ground-anchored horizontal band.
Head band: top 30% H (70-100% from ground).
Period method: mean-removed body-hip horizontal-centroid circular autocorrelation.
Lag sign: positive = head follows hip; correlation quality 0.916, fit error 0.084.
Binary boundary quantum: 1 source px = 1.000 board px = 0.559% H; diagnostic only.
Matte exclusion: heuristic: exclude opaque pixels only when L*>90 and sRGB saturation>0.20.
Chain input: flat-color ID render.

## Chain segments

| Segment | Track | Amplitude source px | Amplitude board px | Amplitude % H | Delay from above ms | Ratio to above | Independent |
|---:|---|---:|---:|---:|---:|---:|:---:|
| 1 | #e64646 | 4.317 | 4.317 | 2.412 | 32.296 | 0.885 | yes |
| 2 | #eb912d | 3.812 | 3.812 | 2.129 | 23.112 | 0.883 | yes |
| 3 | #dccd37 | 3.356 | 3.356 | 1.875 | 23.809 | 0.880 | yes |
| 4 | #50be5a | 2.980 | 2.980 | 1.665 | 24.268 | 0.888 | yes |
| 5 | #4182e6 | 2.607 | 2.607 | 1.456 | 26.046 | 0.875 | yes |
| 6 | #a555dc | 2.321 | 2.321 | 1.296 | 23.742 | 0.890 | yes |
