| cell | reps | frame P50 ms | frame P95 ms | our ms/frame (mean) | board draw ms | marks ms | cast draw ms | ENV ms (back+mid+front+update) | env decoded MiB | page ready ms | env ready ms (after load) |
|---|---|---|---|---|---|---|---|---|---|---|---|
| desktop-off | 3 | 5.5 [5.5-5.5] | 6.1 [6.1-6.1] | 1.98 [1.95-2.16] | 0.85 [0.85-0.91] | 0 [0-0] | 1.1 [1.06-1.2] | - | - | 1590 [1584-1652] | - |
| desktop-on | 3 | 5.5 [5.5-5.5] | 6.3 [6.2-11] | 2.38 [2.37-2.72] | 0.01 [0.01-0.01] | 0.65 [0.65-0.75] | 1.21 [1.2-1.4] | 0.47 [0.46-0.52] | 6.899 | 2002 [1942-2031] | 2008 [1945-2035] |
| phone-off | 3 | 5.5 [5.5-5.5] | 6.1 [6.1-6.1] | 1.12 [1.09-1.13] | 0.87 [0.85-0.88] | 0 [0-0] | 0.21 [0.19-0.21] | - | - | 1573 [1552-1663] | - |
| phone-on | 3 | 5.5 [5.5-5.5] | 6.1 [6.1-6.1] | 1.39 [1.39-1.54] | 0.01 [0.01-0.01] | 0.63 [0.63-0.69] | 0.2 [0.19-0.24] | 0.51 [0.51-0.55] | 21.53 | 1756 [1692-1993] | 1757 [1693-1997] |

displayPeriodMs (idle rAF median): [5.5] | callbacks per vsync: [1]
desktop-on env pass means (ms): back 0.42 [0.42-0.48] mid 0.02 [0.02-0.02] front 0.02 [0.02-0.02] update 0 [0-0] | env total p95 1.1 [1.1-1.2] max 2.2 [1.7-8.2]
phone-on env pass means (ms): back 0.47 [0.46-0.49] mid 0.02 [0.02-0.03] front 0.02 [0.02-0.03] update 0 [0-0] | env total p95 1.2 [1.2-1.3] max 2 [1.6-3.4]

byKind MiB (on): {"clean-patch": 0.195, "layer-stone": 0.019, "layer-stem": 0.125, "layer-cap": 0.098, "layer-sheet": 0.422, "layer-ring": 0.422, "mask-alpha": 0.208, "pool-native": 1.063, "pool-inner": 0.831, "pool-full": 0.831, "static-layer": 1.223, "sprite": 0.259, "pool-surface": 0.252, "pool-scratch": 0.252, "pool-output": 0.252, "halo": 0.087, "group-canvas": 0.18, "group-output": 0.18} (desktop) {"clean-patch": 0.195, "layer-stone": 0.019, "layer-stem": 0.125, "layer-cap": 0.098, "layer-sheet": 0.422, "layer-ring": 0.422, "mask-alpha": 0.208, "pool-native": 1.063, "pool-inner": 0.831, "pool-full": 0.831, "static-layer": 1.223, "sprite": 0.259, "pool-surface": 3.328, "pool-scratch": 3.328, "pool-output": 3.328, "halo": 1.139, "group-canvas": 2.356, "group-output": 2.356} (phone)
cache builds (ms): [{"what": "assemble (pools, masks, native crops)", "ms": 33.1}, {"what": "cache 5346x2984", "ms": 43.4}] (desktop) | [{"what": "assemble (pools, masks, native crops)", "ms": 28.7}, {"what": "cache 19537x10905", "ms": 0.9}, {"what": "cache 19461x10862", "ms": 0.9}] (phone)
