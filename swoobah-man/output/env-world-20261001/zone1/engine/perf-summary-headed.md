| cell | reps | frame P50 ms | frame P95 ms | our ms/frame (mean) | board draw ms | marks ms | cast draw ms | ENV ms (back+mid+front+update) | env decoded MiB | page ready ms | env ready ms (after load) |
|---|---|---|---|---|---|---|---|---|---|---|---|
| desktop-off | 3 | 5.5 [5.5-5.5] | 6.1 [6.1-6.1] | 2.1 [1.85-2.6] | 0.93 [0.8-1.1] | 0 [0-0] | 1.13 [1.01-1.46] | - | - | 1904 [1723-2038] | - |
| desktop-on | 3 | 5.5 [5.5-5.5] | 6.5 [6.1-11.1] | 2.65 [2.24-2.87] | 0.01 [0.01-0.01] | 0.76 [0.68-0.81] | 1.32 [1.07-1.46] | 0.51 [0.43-0.54] | 7.445 | 2158 [2043-2221] | 2163 [2044-2223] |
| phone-off | 3 | 5.5 [5.5-5.5] | 6.1 [6.1-6.1] | 1.36 [1.36-1.41] | 1.06 [1.04-1.08] | 0 [0-0] | 0.27 [0.25-0.28] | - | - | 2023 [1936-2053] | - |
| phone-on | 3 | 5.5 [5.5-5.5] | 6.1 [6.1-6.1] | 1.58 [1.49-1.66] | 0.01 [0.01-0.02] | 0.7 [0.7-0.8] | 0.25 [0.22-0.28] | 0.53 [0.51-0.55] | 22.056 | 2069 [1958-2200] | 2071 [1959-2205] |

displayPeriodMs (idle rAF median): [5.5] | callbacks per vsync: [1]
desktop-on env pass means (ms): back 0.46 [0.39-0.49] mid 0.03 [0.02-0.03] front 0.02 [0.02-0.03] update 0 [0-0] | env total p95 1.1 [1-1.2] max 2.8 [2.1-9.1]
phone-on env pass means (ms): back 0.47 [0.46-0.5] mid 0.02 [0.02-0.03] front 0.02 [0.02-0.04] update 0 [0-0] | env total p95 1.3 [1.2-1.3] max 2.3 [2-3]

byKind MiB (on): {"clean-patch": 0.299, "layer-stone": 0.112, "layer-stem": 0.125, "layer-cap": 0.098, "layer-sheet": 0.422, "layer-ring": 0.422, "mask-alpha": 0.208, "pool-native": 1.063, "pool-inner": 0.831, "pool-full": 0.831, "static-layer": 1.573, "sprite": 0.259, "pool-surface": 0.252, "pool-scratch": 0.252, "pool-output": 0.252, "halo": 0.087, "group-canvas": 0.18, "group-output": 0.18} (desktop) {"clean-patch": 0.299, "layer-stone": 0.112, "layer-stem": 0.125, "layer-cap": 0.098, "layer-sheet": 0.422, "layer-ring": 0.422, "mask-alpha": 0.208, "pool-native": 1.063, "pool-inner": 0.831, "pool-full": 0.831, "static-layer": 1.573, "sprite": 0.259, "pool-surface": 3.323, "pool-scratch": 3.323, "pool-output": 3.323, "halo": 1.137, "group-canvas": 2.353, "group-output": 2.353} (phone)
cache builds (ms): [{"what": "assemble (pools, masks, native crops)", "ms": 23.5}, {"what": "cache 5346x2984", "ms": 39.1}] (desktop) | [{"what": "assemble (pools, masks, native crops)", "ms": 29.8}, {"what": "cache 19506x10887", "ms": 46.6}, {"what": "cache 19453x10858", "ms": 0.8}] (phone)
