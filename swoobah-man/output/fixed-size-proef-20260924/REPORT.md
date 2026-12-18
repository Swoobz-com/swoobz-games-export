# FIXED-SIZE PROEF: interim report (2026-09-24). INCOMPLETE: P1 new trace, P2 replay and P3 renders are NOT RUN (paused for S45 r20)
Builder: codotty (claude-opus-5-5). The orchestrator filed this from the agent's return, because the agent's harness blocked the write.
Orchestrator checks: js/xlplay.js md5 is ade7362d before and after, and the eviction semantics were confirmed at xlplay.js:2336-2339 / :2375-2390.
Data: p0-*.json, p2-estimate.json, LOG.txt.

## P0: what drives the width (MEASURED, 476 walkable squares, product read-only)
- Camera breath is already removed. `s41DispKeyScale` divides by baseW/w (xlplay.js:2045-2049). Over 16 s of live
  play the board scale swung 0.995-1.005 and the key moved by at most 9e-13 px. Without that division, 179/476
  squares would flip between two widths.
- All 40 sheets have cell_board[0] = 60, so the width set is per figure and height adds no keys.
- In the A4 session, board perspective (B.cellSize per square) explains ~94 % of distinct keys: 16 widths cyan,
  15 violet, 8-16 per looping sheet. Breath, viewport/DPR (no resize), follow-cam, rounding, the bucket rule and
  the strike add 0 %. The rest is content (354 cells per width per figure).
- The A4 harness runs at 1600x900@1 (not 1000): widths 31-46.

| viewport | key widths | distinct | cacheable (<= 60) |
|---|---|---|---|
| 1600x900@1 (A4 arm) | 31-46 | 16 | 16 |
| 1600x1000@1 | 35-52 | 18 | 18 |
| 1920x1080@1 | 38-57 | 20 | 20 |
| 1920x1080@1.5 | 57-85 | 29 | 4 |
| 2560x1440@1 | 53-79 | 27 | 8 |
| 1366x768@1 | 25-38 | 14 | 14 |
| phone 412x915@2.625 | 98-146 | 49 | 0 (no cache) |

## P1: trace source
There is no per-request trace on disk. The estimate uses the verifier's per-paint records from the three valid r19 A4 arms
(`perf-s45-20260913/round19/verify/primary/out-a4/A4-r19-main-p{1,3,4}/vero-*.json`); demand total 26098 against the product's 26154.
Those records have no request order, so the replay is NOT RUN.

## P2: variants (2 figures, 1600x900@1, 4x, 150 s)
| | V0 exact widths | V3 (33/38/43) | V2 (cyan 34/42, violet 34/41) |
|---|---|---|---|
| distinct keys | 5924-6376 MEASURED | <= 2124 upper bound | <= 1416 upper bound |
| distinct MiB | 32.47-34.96 MEASURED | <= 11.57 (<= 12.85 all sheets) | <= 7.61 (<= 8.45) |
| resident MiB | 23.99 (at cap) MEASURED | = distinct | = distinct |
| evictions | 2008-2667 MEASURED | 0 (fits the 23.75 MiB pool) | 0 |
| capacity misses | ~337-603 ESTIMATE | 0 | 0 |
| hit rate | 66.2-70.5 % MEASURED | >= 90.0-93.0 % (lower bound) | >= 93.3-95.4 % |
| worst / mean size error | 0 | 6.5 % (3 px) / 3.1-3.5 % | 10.5 % (4 px) / 4.4-4.8 % |
| size jump at a tier boundary | 1 px per square | 5 px, +13-15 % | 7-8 px, +21-24 % |

Six figures (ESTIMATE ×3, no six-figure cast exists):
- V0 demand ~97-105 MiB against the 72 cap, so it evicts.
- V3 <= 34.7 MiB (<= 38.5).
- V2 <= 22.8 MiB (<= 25.4).

Bytes per extra clip-frame per figure (double for rim-carrying frames):
- V0: 89.8-90.0 kB
- V3: 16.3-18.0 kB
- V2: 10.9-11.6 kB

| tiers (cyan) | 2 | 3 | 4 | 5 | 6 |
|---|---|---|---|---|---|
| worst error | 10.5 % | 6.5 % | 5.4 % | 4.4 % | 3.1 % |
| biggest jump | 23.5 % | 15.2 % | 12.8 % | 9.4 % | 9.1 % |
| MiB (upper bound) | 3.7 | 5.5 | 7.2 | 9.2 | 10.9 |

## P3: NOT RUN
Cached == direct at tier sizes is NOT measured. By reasoning only, both paths share `s41DispKernel` (xlplay.js:2269-2295, :2424).

## Still to run (after S45 r20 measurements)
1. New ordered trace: hook s41Blit (~:3379) and s41BlinkOverlay (~:3565) in an instrumented copy; A4 shape 1600x900@1, 4x, seed 20260910, settle 10 s, 150 s.
2. Replay with the product's real rules. The budget is ONE global pool (12 MiB × figures − record bytes), the LRU runs on
   s41DispLateSeq, and pending fills cannot be evicted. The V0 replay must first reproduce the run's own lateEvicted / lateHits.
3. Renders plus COMPARE.html: original vs V3 vs V2, and the tier-boundary pop.

## Risks
- The size pop is the open question (V3 13-15 %, V2 21-24 %).
- The shadow and strike ring use the exact size (xlplay.js:7079, :7169), so they must snap too or the sprite/shadow ratio wobbles.
- Tiers must be computed per viewport (DPR 1.5 / 2560 straddle the 60 px limit).
- The phone's pixels would change but not its memory.
- Precedent: lever (c) was retired in r10 for rescaling a cached copy. Tiers must draw at the tier size, never rescale back.

## Recommendation (builder)
Counts support the hypothesis. Do not adopt V2 (its pop is too big). Adopt V3 only after P3 shows the 13-15 % pop next to the original.
Fallback: 5 tiers, with a pop < 10 % at <= 9.2-10.1 MiB per figure (upper bound), still 0 evictions.
