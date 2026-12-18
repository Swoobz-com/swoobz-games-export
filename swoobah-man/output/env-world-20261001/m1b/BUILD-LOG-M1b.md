# BUILD-LOG M1b: envworld engine v7b, closing the M1 second opinion (2026-11-07)

Worktree `C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man`, branch env-world-20261001. Nothing committed. No verifier dispatched.
Server: `node serve.mjs 5477` only, started and killed as a child by every tool. Afterwards curl to 5477 returns 000 and no node process of mine is left. The two headless Chrome processes still running belong to `node mqa.mjs pixel7` (another agent) and were not touched.

## Final md5s
| file | md5 | note |
|---|---|---|
| js/envworld.js (v7b) | 60f48e42962c75035d6a264f8d01a981 | 1,853 lines, `node --check` ok; v7 was 1de0a4b9 |
| assets/env-world/zones.json | 6a6a251e422b49015d8f477d8d3cd94e | UNCHANGED |
| assets/env-world/zone1/manifest.json | 6af6c764b7756425c3d61658e6613825 | UNCHANGED (no field had to be added: laneAlpha defaults to 1) |
| boardxl.html / js/boardxl.js / js/xlplay.js | 486401e3 / a22e946b / 546b89d6 | UNCHANGED |

Snapshot: `source-snapshot/envworld.v7b-60f48e42.js`, `envworld.v7-to-v7b.diff` (499 lines, 351 +/- lines), `zones.json`, `manifest.zone1.json`.
Every regression output below was produced on 60f48e42: `b-runall.log` records the md5 at the start and the end of the run, and `b-planner.json`, `b-lanealpha.json` and `b-faults-*.json` carry it inside the file. `b-smoke.json` came from an earlier draft (31c20961, before the header comment) and is not cited as evidence.

## Changes (js/envworld.js, v7b line numbers)
- 39-42: header note on v7b.
- 65-71 (minor 7, minor 4): `ZONE_BUILD/KEEP_MARGIN_PX` are now floors. New `PLANNER_SHIFT_STEP_MS` 100, `PLANNER_SHIFT_MAX_MS` 2000 and `PLANNER_MEMO_MAX`.
- 138-162 (major 2): the accepted ranges as module consts, each with a one-line reason. They include `RANGE_T2_MUL` [1,4], `RANGE_PERIOD_MUL` [0.8,4], `RANGE_CAP_GLOW_SCALE` [0, 1/(0.27 x 1.7) = 2.18] (globalAlpha <= 1 at the top of the breath), `RANGE_CAP_GLOW_RADIUS` [0.05,2], `RANGE_AMP_SCALE` [0,2], `RANGE_ALPHA` [0,1] (glowAlpha, laneAlpha, flash weight), `RANGE_PHASE_MS` [0,600000], `RANGE_EV_JITTER_MS` [0,...] and the kind/pass/mask-kind/group-key whitelists.
- 312-405 (major 2, minor 3): `validateManifest`. It covers every field the engine reads: coordinates, ids (unique), kind, pass, cap->stem parent, ampScale only on stems, motion, sheet/ring, groups (known group and keys only), vents, events (with the rest check on |jitter|), flash, pools (dir ±1, summed amplitude <= LANE_DILATE_PX), bubbles, and pool↔lava-mask pairing. It is called at 605, before any image of the zone is requested; a throw drops the zone.
- 468-470, 489-510 (minor 6): settle() runs `deriveTransientWindow` and `planZones` per zone. `dropReady` drops only the offending zone; m=0 or a non-finite window falls back to Infinity (the safe value), not an abort.
- 512-592 (minor 4): the planner: `nominalStart` (the jitter key is hashed from zone id + event id + index; the first event of the first zone keeps v6's key), `plannedStart` (shift by ±k×100 ms within the event's rest, else skip), `plannerClear` (start AND pop >= 1000 ms from every earlier event), `planZone`, `planZones` and `planAudit` (a hard gate that drops the later zone of a violating pair).
- 718-720, 739-765 (minor 7): `zoneReach` measures the halo pad, flash spots, cap glows + sway, group/steam canvases, sparks, stones and patches. buildMargin = max(160, reach), keepMargin = max(640, buildMargin + 480), with an assert; used at 1061-1062. Zone 1: reach 87 px, so 160/640, unchanged.
- 766-775 (minor 5): the vent `laneAlpha` (default 1). 791-792: jitter must be >= 0. 1044: lane quads for a plume with laneAlpha < 1. 1466-1477: `laneQuadsIn`, `laneQuadPath`. 1560: the steam raster scales lane pixels by laneAlpha. 1568-1574: the underlight is drawn full off the lanes and at x laneAlpha on them.
- 1102-1108: eventAt uses `plannedStart` (a skipped start is never drawn). 1758-1760, 1816: census fields (reachPx, build/keep margin, planner salt/shiftMax/prior, laneAlpha) and eventStarts (exact, nominal, swell).

## Checks (all on 60f48e42; judged by `tools/b-judge.cjs` -> `b-judge.json`: all PASS)
| item | result | evidence and numbers |
|---|---|---|
| 1 major 2 + minor 3: range checks, fault per field | PASS | `b-faults-a.json` + `b-faults-b.json`: **37 range cases, 37 PASS**. They cover t2Mul 0/0.5/9/"1.35", periodMul 0/9, capGlowScale 5/-1, capGlowRadius 0/5, unknown group key, unknown group, ampScale -0.5/5/on a cap, vent glowAlpha 2/-0.1, phaseMs -5/1e9/"0", laneAlpha 2/-1, vent and layer pass 'top', kind 'glow', cap parent missing/nonexistent/a cap, a stem with a parent, jitter -900 and 4000, pool amp 9, dir 0, flash weight 2, reactsWith S99, stone hz 2, coordinate 23300. In each: ztest dropped by its manifest message, zone1 ready, zone1 ROI 0 px at 4 pins, ztest ROI 0 px vs zone1-only (no half state), 0 ztest images requested, 0 pageerrors. |
| 2 minor 6: global steps per zone | PASS | Same files: **4 inject cases + 2 m=0 cases, all PASS**. A throw injected into zoneTransientCheck or planZone for ztest drops only ztest (zone1 0 px). Injected into planZone for zone1, it drops only zone1 (ztest runs; the zone1 ROI equals the ztest-only page at 0 px). With the audit forced to see violations, it drops the later zone (ztest), and zone1 stays at 0 px. m=0 window (a zone with no transients): v7b mode 'new', window Infinity; the v7 control mode is 'old' (window 200, aborted). |
| 3 minor 4: zone-aware stagger + hard gate | PASS | `b-planner.json`, 24 h simulated, zone1 + ztest. **drift** (ztest period 10700): v7 1,728 near-collisions (<1 s start or pop), v7b 0 (1,767 starts shifted, 0 skipped, min start/pop gap 1000/1000 ms). **noSlack** (period 5824, no shift room): v7 3,195, v7b 0 (3,260 skipped). **samePeriod**: v7 0 (lockstep, constant 3500 ms), v7b 0 (decorrelated, min 1715 ms). Zone 1's 9,002 starts are identical v7 vs v7b in every config. eventInfo at every planned start returns that event (800/800; noSlack 721 drawn, 79 skipped never drawn). |
| 4 minor 5: vent laneAlpha | PASS | `b-lanealpha.json`: test vent at plate (902,652) under lane cell (13,11), steam ON vs OFF on lane-interior pixels: laneAlpha 1 changes 5,045 px, max 74 (control); 0.3 max 22 (<= 0.3x74+2); 0 changes 0 px. Off-lane pixels are identical for every laneAlpha. Zone 1 keeps the default 1 (code path skipped). |
| 5 minor 7: build margin covers the reach | PASS | Derived in code with an assert (718-720). Census: zone1 reachPx 87, build 160, keep 640 (`b-faults-a.json` twoZonesValid zones). |
| 6 major 1: phone budget | **OPEN** | No budget number exists (PLAN:67). Not invented. Census below. |
| 7 zone 1 vs v6 at pins | PASS | `v1-frames-desktop.json`: 38/38 pins identical, 0 px; v6 noise 0 px; must-fail control 0/38 identical. `v1-frames-phone-camfix.json`: 38/38 identical, 0 px (the known v6 strip flake did not occur this run); control 0/38. |
| 7 22 checks | PASS 22/22 | `checks-raw.json` -> `checks-judged.json` |
| 7 default URL vs HEAD | PASS | `v-default.json`: desktop and phone, 0 env requests, env undefined, E key 'old', 3/3 pins identical to a second load and to the HEAD-M1 files |
| 7 1,500-step trace | PASS | `v-play.json`: off vs off2, off vs on and on(v6) vs on are each 0 differing steps; control 1,179; 50 distinct cells |
| 7 fail-closed matrix | PASS | M1's 12 cases (verotty's matrix): 12/12. New cases: 43/43. Total **55/55** (`b-faults-a.json` 28/28, `b-faults-b.json` 27/27) |
| F1 | PASS | `v-f1-desktop-phone.json`: worktree 0 px over 171,167 (desktop) and 399,387 (phone) px; the v6 control differs |
| F2 / F3 | PASS | `v-f23-desktop-phone.json`: F2 0 levels at 21 lanterns, both directions, desktop and phone. F3 0 levels at 21 lanterns on 4/4 desktop pins and 3/4 phone pins. Phone T1000 matched 0 lanterns: it measured nothing and is not counted. The same row was 0 in M1's v7 run. |
| F4 | PASS | `v-f4.json`: code identical at both sites, control caught |
| F5 (GPU) | PASS | `v-f5-gpu.json`: FN1 and FB first step max 2 levels, 0 px over 2; the eps-0 control fires |
| F6 | n/a | not a gate (M1 BUILD-LOG F table; M1 VERDICT gates F1-F5, F7) |
| F7 | PASS | `b-faults-a.json`: window 14000 for zone1; 20200 with a 20 s ztest bubble |

## Census (major 1; numbers for the user, no budget set)
- Phone (`v-mem-phone.json`): zone 1 alone 21.608 MiB (v6 21.598). With zone 1 + a zone-1-sized second zone: 27.035 MiB with the camera at one zone (far zone: no cache, but its decoded layers, masks and patches stay resident), and **42.937 MiB** while both caches are held during the hysteresis. Back to 27.035 after the eviction (evictions 1).
- Desktop (`b-faults-a.json`): zone 1 alone 6.899 MiB; two zones 13.538 MiB (both caches built, the whole board is visible).

## Open items
1. Major 1: the phone budget is OPEN until the user or S45 sets a number. Two zones peak at 42.9 MiB on phone. Releasing a far zone's decoded bitmaps is not built.
2. laneAlpha is a multiplicative cap (alpha on lanes = alpha × laneAlpha, so <= laneAlpha), not a min() clamp. The underlight is clipped with two draws, so lane-edge pixels may anti-alias.
3. Stricter manifests: vents, events and pools now need a unique id, and `zone` must equal the index id. Zone 2's manifest must follow these rules (not wired; not read).
4. Sparks are still hashed by event index only: two zones' events with the same index have the same spark pattern. Cosmetic, not in the brief.
5. Not run: perf A/B (the per-frame cost of the planner memo is unmeasured), F5 on CPU raster, WebKit or a real device, a headed visual look. No independent verifier has seen v7b.
