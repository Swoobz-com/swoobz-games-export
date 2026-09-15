# S46 idle measurement: synthetic-blob / bright-fail

Overall verdict: **FAIL**

Evidence: `C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man\tools\s46\fixtures\bright-fail.png`

Figure height H: **179 source px** / **179.000 board px** (alpha > 0.5).

| Metric | Measured | Target | Verdict |
|---|---:|---:|:---:|
| Declared period | 1.700s | absolute error <= 150 ms | PASS |
| Measured period | 1.700s | 1.70 s +/- 0.15 s | PASS |
| Hip amplitude, source | 4.749 px | diagnostic | INFO |
| Hip amplitude, board | 4.749 px | diagnostic | INFO |
| Hip amplitude, normalized | 2.653% H | 2.7% +/- 0.5% H | PASS |
| Head amplitude, source | 2.749 px | diagnostic | INFO |
| Head amplitude, board | 2.749 px | diagnostic | INFO |
| Head amplitude, normalized | 1.536% H | 1.5% +/- 0.4% H | PASS |
| Head lag vs body hip | 117.569ms | positive 100-150 ms | PASS |
| Hem band 1 lag vs body hip | 32.713ms | informational; expected approximately 50-110 ms | INFO |
| Independent chain segments | 6 | >= 6 | PASS |
| Max landmark step, subpixel alpha centroid | 0.421% H | < 0.5% H | PASS |
| Max silhouette-boundary step, binary pixels | 0.559% H | pixel-quantized diagnostic; not used for verdict | INFO |
| Matte L* max | 92.929 | < 85 | FAIL |
| Matte L* p99.9 | 88.975 | diagnostic | INFO |
| Pixels below ground | 0 px | 0 | PASS |
| Loop seam centroid delta | 0.238% H | frame 0 vs last silhouette-centroid delta < 0.5% H | PASS |

Hip band: 38-58% H measured upward from ground; float centroid of alpha weights in a silhouette-ground-anchored horizontal band.
Head band: top 30% H (70-100% from ground).
Period method: mean-removed body-hip horizontal-centroid circular autocorrelation.
Lag sign: positive = head follows hip; correlation quality 0.973, fit error 0.027.
Binary boundary quantum: 1 source px = 1.000 board px = 0.559% H; diagnostic only.
Matte exclusion: heuristic: exclude opaque pixels only when L*>90 and sRGB saturation>0.20.
Chain input: flat-color ID render.

## Chain segments

| Segment | Track | Amplitude source px | Amplitude board px | Amplitude % H | Delay from above ms | Ratio to above | Independent |
|---:|---|---:|---:|---:|---:|---:|:---:|
| 1 | #e64646 | 4.278 | 4.278 | 2.390 | 32.713 | 0.884 | yes |
| 2 | #eb912d | 3.770 | 3.770 | 2.106 | 23.110 | 0.881 | yes |
| 3 | #dccd37 | 3.304 | 3.304 | 1.846 | 23.492 | 0.876 | yes |
| 4 | #50be5a | 2.925 | 2.925 | 1.634 | 24.431 | 0.885 | yes |
| 5 | #4182e6 | 2.551 | 2.551 | 1.425 | 26.318 | 0.872 | yes |
| 6 | #a555dc | 2.263 | 2.263 | 1.264 | 24.120 | 0.887 | yes |
