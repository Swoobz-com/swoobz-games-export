| cell | reps | frame P50 ms | frame P95 ms | our ms/frame (mean) | board draw ms | marks ms | cast draw ms | ENV ms (back+mid+front+update) | env decoded MiB | page ready ms | env ready ms (after load) |
|---|---|---|---|---|---|---|---|---|---|---|---|
| desktop-off | 3 | 5.5 [5.5-5.5] | 6.1 [6.1-6.1] | 2.48 [2.46-2.49] | 1.05 [1.05-1.06] | 0 [0-0] | 1.38 [1.37-1.39] | - | - | 2236 [1989-2237] | - |
| desktop-on | 3 | 5.6 [5.6-6] | 11.5 [11.3-12.1] | 3.07 [3.07-4.01] | 0.02 [0.01-0.02] | 0.87 [0.85-1.09] | 1.56 [1.54-2.05] | 0.6 [0.59-0.78] | 7.445 | 2212 [2055-2298] | 2215 [2057-2300] |
| phone-off | 3 | 5.5 [5.5-5.5] | 6.1 [6.1-6.3] | 1.39 [1.38-1.85] | 1.07 [1.04-1.16] | 0 [0-0] | 0.29 [0.26-0.63] | - | - | 2013 [1963-3334] | - |
| phone-on | 3 | 5.5 [5.5-5.6] | 6.1 [6.1-6.5] | 1.72 [1.7-2.07] | 0.02 [0.01-0.02] | 0.81 [0.81-0.91] | 0.27 [0.25-0.43] | 0.58 [0.57-0.65] | 22.056 | 2374 [2155-2383] | 2379 [2157-2384] |

displayPeriodMs (idle rAF median): [5.5, 5.6] | callbacks per vsync: [1]
desktop-on env pass means (ms): back 0.54 [0.53-0.71] mid 0.03 [0.03-0.04] front 0.03 [0.03-0.03] update 0 [0-0] | env total p95 1.3 [1.2-1.6] max 4.1 [2.8-7.2]
phone-on env pass means (ms): back 0.53 [0.52-0.58] mid 0.03 [0.03-0.03] front 0.02 [0.02-0.03] update 0 [0-0] | env total p95 1.3 [1.3-1.5] max 2.6 [2.6-5.4]

byKind MiB (on): {"clean-patch": 0.299, "layer-stone": 0.112, "layer-stem": 0.125, "layer-cap": 0.098, "layer-sheet": 0.422, "layer-ring": 0.422, "mask-alpha": 0.208, "pool-native": 1.063, "pool-inner": 0.831, "pool-full": 0.831, "static-layer": 1.573, "sprite": 0.259, "pool-surface": 0.252, "pool-scratch": 0.252, "pool-output": 0.252, "halo": 0.087, "group-canvas": 0.18, "group-output": 0.18} (desktop) {"clean-patch": 0.299, "layer-stone": 0.112, "layer-stem": 0.125, "layer-cap": 0.098, "layer-sheet": 0.422, "layer-ring": 0.422, "mask-alpha": 0.208, "pool-native": 1.063, "pool-inner": 0.831, "pool-full": 0.831, "static-layer": 1.573, "sprite": 0.259, "pool-surface": 3.323, "pool-scratch": 3.323, "pool-output": 3.323, "halo": 1.137, "group-canvas": 2.353, "group-output": 2.353} (phone)
cache builds (ms): [{"what": "assemble (pools, masks, native crops)", "ms": 28.2}, {"what": "cache 5346x2984", "ms": 46.5}] (desktop) | [{"what": "assemble (pools, masks, native crops)", "ms": 33}, {"what": "cache 19536x10904", "ms": 1.6}, {"what": "cache 19450x10856", "ms": 0.7}] (phone)
