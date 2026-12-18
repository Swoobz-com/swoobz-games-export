# B2 build log: zone 2 + the M1d engine backlog. Status: PARTIAL (clean checkpoint)

Maker: codotty (Opus 5.5), Jev decision d-20261107T074946-43c811. Nothing was committed, pushed or installed. Port 5484: it was free at the start, and every run started its own `serve.mjs` child and killed it in a finally block.

The work stopped at a clean context checkpoint. The engine and manifests are complete and pass the vm gates. Most of the browser gates have NOT run on the final md5; see "Open" and the resume brief at the end.

## Final hashes (checkpoint)
| file | md5 | note |
|---|---|---|
| js/envworld.js | **4e534cb3** (full: see `vv/b2/FINAL-MD5.txt`) | start b9c2ecc4 (asserted); diff `source-snapshot/envworld.b9c2ecc4-to-4e534cb3.diff` (460 lines, md5 5f44382f; applied to b9c2ecc4 with `patch`, it gives exactly 4e534cb3) |
| assets/env-world/zones.json | f523e1e9 | zone2 registered after zone1 |
| assets/env-world/zone2/manifest.json | 53e8ec78 | new |
| zone1/manifest.json, boardxl.html, js/boardxl.js, js/xlplay.js | 6af6c764, 486401e3, a22e946b, 546b89d6 | unchanged (re-checked at the end) |
| zone2 art: S01.png, S01-under.png, ST1-wall.png | bbecbfb4, c59757d6, aebbb51c | unchanged, not edited |

## Evidence table (all under ENV/b2/)
| line | result | evidence |
|---|---|---|
| A1 manifest: `zone` = index id, unique ids, explicit box, registered after zone 1 | DONE. The box is [860,0,1790,420]: the plan envelope 860,40-1790,395 grown so that the first env frame lies inside it (steam reaches y ~ -7 to -21; the P04/P05 halo reaches y ~417). PROPOSAL; gate 1 is not yet run | `source-snapshot/zone2-manifest.json` |
| A1 timings from the plan or a generator (rule b1) | DONE: P04/P02/P05 rows.per 25000/33333/22222 (plan: 0.04/0.03/0.045 Hz). Every other period comes from `vv/b2/periods.py` (deterministic DFS). The lint finds **31 channels, min ratio 1.071, 0 violations**. Proposals: all amplitudes, lams, phases, phaseMs, bubble offsets; the cross-axis periods up to 141 s (the 7 % lint is infeasible with every period in 9-95 s) | `vv/b2/periods.json`, `vv/b2/lint-zone2.json` |
| A2 P04 veins 0.04 Hz + 1 bubble; lane overlap code-cut | Config DONE. The engine's lane cut runs on every pool and cut 18 lane cells from P04 (census note). The bubble site comes from the search: (1042,294), R 9 fits, maxR 8 shipped (walk 42, actor 15 plate px). **The pixel proof (flow alpha 0 on lane px) is NOT run** | `vv/b2/bubble-sites.json`, `vv/b2/smoke.json` |
| A3 P02 veins 0.03 Hz, B07 cut | Config DONE. FINDING: B07 is **not a lane cell** of the move grid (cols 26-29, rows 3-5 have laneAt false, `vv/b2/geo.json`), so the lane cut does not cover it. NEW ENGINE FEATURE: `flowExclude[].poly`, a code-cut polygon in plate px, filled and dilated by a round-joined stroke (the lane cut's method). B07 poly 1346-1433 x 294-348, dilate 9. **The pixel proof is NOT run** | `vv/b2/B07_crop_4x.png`, the diff |
| A4 P05 veins 0.045 Hz, crust E->W, 1 bubble never with E3, S01 flowExclude | DONE. cols.dir -1 makes the pattern travel toward -x (phase TAU(-x/lam - t/per) is constant along x = -lam t/per). The bubble is at (1748,305), maxR 6 (walk 43, actor 14). E3 is dropped, so "never together" holds trivially. The S01 flowExclude is the layer file, dilate 10 | `vv/b2/bubble-sites.json` |
| A5 S01: bob + tilt, S01-under, up-travel <= 3 px, per-layer ring box | Config DONE. amp_px **1.15**, tilt 3 deg, hz 1/9. Whole-body upward travel over every alpha > 60 px of the sprite, engine formula incl. tilt: **2.91 px**. amp 1.5 / tilt 3 would give 3.56 px, because the tilt lifts the body edge. New engine field `ringBox` (sprite px): S01 [3,5,30,20] = 1.42x the body width (S15: 1.41x). **The in-engine pose-zoom at real amplitude (A2 BLOCKER re-check) is NOT run** | `vv/b2/s01-travel.json`, `vv/b2/s01_travel.py` |
| A6 ST1 vent under the cast, laneAlpha, gate, amount >= baked plume | Config DONE: pass `back` (under the pellets, path lights and cast; it draws over the clean ST1-wall patch), laneAlpha 0.06 **PROVISIONAL**. The lane gate (0 px > 3 L* on lane ink at the heaviest puff) and the amount-vs-baked-plume measure are **NOT run** | smoke crop `vv/b2/smoke-z2-2x.png` |
| A7 E3 | **DROPPED.** Margin search on the real P05 mask, the lane quads and the measured actor reach. 0 sites hold the engine's settle ripple (r 44.6). Only 7 sites hold the dome alone with actors >= 6 desktop px, all at x ~1745-1747, y 300-308 beside S01. The largest ripple that fits there is r 21. At those sites the spark ceiling is NEGATIVE: the row-1 actor union reaches y ~270 and the dome top is at ~293. Units: walk 3 / actors 6 desktop px = 6.18 / 12.35 plate px at x0.4857; the actor reach is the player's, measured at <= 27 plate px past its cell (ghosts and hunter not measured; a sensitivity run at 40 also gives 0) | `vv/b2/e3-margin.json`, `vv/b2/e3-diag.json`, `vv/b2/actor.json`, `vv/b2/e3_margin.py` |
| A8 S02 static, static warm bounce, flash only on S01 | S02 is not in the manifest (the plate shows it). The static warm bounce is the engine halo of each pool. No event, so no flash | manifest |
| B1 MAX_ZONES + event-based cap, box required | DONE: MAX_ZONES 12 (abort above it), MAX_TOTAL_EVENTS 24 (capEvents: a later zone that would pass it is dropped whole), `box` required in validateManifest. **The planner cost at 24 events is NOT measured** (the comment says so) | diff |
| B2 load watchdog, derived timeout, late ready a no-op, header true | Engine DONE: a progress-counter watchdog (one timer; a window with no settle is a stall; fails closed before the index or in the global steps, otherwise drops the unfinished zones). **vm hang matrix 28/28 PASS** on 4e534cb3 with the stall patched to 200 ms in memory: never-settling bitmaps / XHR / plate / index, late bitmaps closed after the timeout, exactly one callback. LOAD_STALL_MS 30000 is **PROVISIONAL**: the phone-load derivation and margin are NOT measured (the comment says so) | `vv/b2/hang-vm.json`, `vv/b2/hang-final.log` |
| B3 JSON double callback + index guard | DONE: parse first, call once; the index body runs inside try -> one abort | diff; fault matrix rows "zones.json callback throws" |
| B4 needPaint in abort + pixel proof of i-6 | needPaint() added in abort. **The pixel proof is NOT run** (needs the verifier's vv-m1d-n1late.cjs on the final md5) | diff |
| B5 stale census ready, late sprite / zone bitmaps | DONE: abort sets every Z.ready false; late sprite, zone and static bitmaps after an abort or a failed zone are closed (hang matrix LATE rows count the closes) | `vv/b2/hang-vm.json` |
| B6 zoneReach shares the draw consts; canvas-px pads | DONE: SPARK_SZ_*, SPARK_SPRITE_HALF, SPARK_WOB_AMP, EV_BURST/SETTLE_R/W, EV_CRATER_*, EV_RIPPLE_MIN_W_CPX are read by both sides. The canvas-px part is ZONE_CANVAS_PAD_PX = 2, added in canvas px in zoneNear, so it holds at every scale. **The phone slack measurement is NOT run.** Zone reach: zone1 87, zone2 57 (smoke) | `vv/b2/smoke.json` |
| B7 pending lantern warning | DONE: one console.warn + note after 10 s pending while unreduced. **Not exercised in a page** | diff |
| vm fault matrix (verifier's 264 rows) | **264 rows, 0 fail** on 4e534cb3 (9 INFO "never settles" rows: the harness does not wait 30 s; covered by the hang matrix) | `vv/b2/faultvm-final.log`, `vv/vv-faultvm.b2final.json` |
| node --check | PASS on 4e534cb3 | |
| smoke (desktop, ?env=new) | both zones ready, 0 pageerrors, 1 console 404 that was also there BEFORE zone 2 existed (geo probe on b9c2ecc4); not identified yet | `vv/b2/smoke.json` |

## Defects I found in my own work (fixed)
1. The watchdog v1 measured idle time with nowMs(). In the verifier's vm (performance.now frozen at 0) it never fired, so 26/28 hang rows failed. It now counts progress events, which does not depend on the clock.
2. The manifest XHR was started before its handler `onManifest` was assigned; a loader that answers synchronously would have hit an undefined function. The call now comes after the definition.
3. The code and manifest comments claimed measurements that had not run (watchdog derivation, planner cost at 24, laneAlpha gate). They now say PROVISIONAL.
4. A race in my hang test (a late resolve at 600 ms against a 200 ms window while the other zone still progressed). The test was wrong, not the engine; the late delay is now 1500 ms.

## Findings for the orchestrator
- B07 is not a lane cell (see A3), and E3's candidate box sits on lane spur col 35, rows 4-5 inside P05.
- Zone 1's own manifest fails the 7 % period lint: 12 violations, min ratio 1.0071 (e.g. P03 rows.per 15500 vs cols.pery x0.57 = 15390). INFO only: zone 1 is frozen to v6.
- RISK for the zone-1 gate: P05's halo pad (54 px) reaches x ~1847, past zone 1's box edge at x 1790. "Zone 1 vs v6 with zone 2 present" must compare zone 1's box minus zone 2's reach box. The strict check is the run with zone 2's manifest 404, which must be 0 px over the whole frame.

## Open (not run on the final md5; required before verification)
1. Zone-1 gates: load start, E0, reduced motion, lanterns, the 1,500-step trace, the default-URL hash, the lane compositor, two loads, page errors, the 22 checks, the browser 169-case matrix + leaf fuzz (only the vm fault matrix ran).
2. Zone 1 vs v6, desktop + phone: (a) zone 2 manifest 404 -> 0 px over the whole frame; (b) zone 2 present -> 0 px over zone 1's box minus zone 2's reach box; plus the v6-vs-v6 noise floor.
3. New gates 1-8: first frame per zone outside the box; ownership; per-zone fail-closed with a blocked zone-2 layer; S47 laws 2/3/5/6; period lint (done for zone 2); memory census on phone and desktop; ST1 lane gate + laneAlpha choice + amount vs baked plume; E3 (done: dropped).
4. Pixel proofs: P04 lane cut, the B07 poly cut, the S01 pose-zoom at real amplitude, the i-6 late fail-closed repaint.
5. Measurements: watchdog derivation (throttled phone load, longest progress gap, margin), planner cost at MAX_TOTAL_EVENTS, phone reach slack, the lantern pending warning in a page.
6. Identify the pre-existing console 404.

## RESUME BRIEF (next maker, fresh context)
- WT `C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man`, branch env-world-20261001, HEAD 08f733dc (uncommitted: envworld.js 4e534cb3, zones.json f523e1e9, zone2/manifest.json 53e8ec78). Assert these md5s first.
- Tools: `ENV/b2/vv/vt` (verifier copies, port 5484) and `ENV/b2/vv/mt` (maker copies, port 5484); my B2 tools are in `ENV/b2/vv/b2` (geo, actor, e3_margin, bubble_sites, periods, s01_travel, hang-vm + hang-env, smoke). Set `NODE_PATH=<export root>/node_modules` and `VVMD5=<md5>`.
- `vt/mk/vlib.cjs` arm 'v7' = the worktree (zone 2 present). For a zone-2 404, pass `extra.routes['assets/env-world/zone2/manifest.json'] = {status: 404, body: '', type: 'application/json'}`.
- ST1 lane gate method: setOpt('steam', false/true) at pinned times over one STEAM_LIFE (5600 ms) loop. Measure dL* on lane-cell pixels (laneQuadsIn of the steam box) with the cast hidden. Take the heaviest frame and lower laneAlpha until max dL* <= 3 (leave margin). Amount: the summed steam dL* over the plume box vs |plate - ST1-wall| dL* over the patch.
- Then run the open list above on the FINAL md5 (rerun everything if the md5 changes), then hand to verotty (not on Opus) and the second opinion (diff only, not on Opus).

## Run 2 (2026-11-07, fresh maker, Jev d-20261107T085734-9cad75)

Gates of the run-1 open list, run on the frozen build; then the fixes those gates exposed, applied in one batch; then EVERY gate again on the final md5s. Evidence root: `b2/run2/` (tools in `run2/tools`, logs in `run2/logs`, results of the pre-fix build kept in `run2/pre-fix-4e534cb3/`). Server: my own `serve.mjs 5485` (PID 51584), killed at the end.

### md5s
| file | start (asserted) | final |
|---|---|---|
| js/envworld.js | 4e534cb3 | **911f7ebe** (911f7ebefd7b63cda3cc7d25c8380ce9) |
| assets/env-world/zone2/manifest.json | 53e8ec78 | **60fa4264** (60fa426468abc73916a757977eaee56e) |
| assets/env-world/zones.json | f523e1e9 | f523e1e9 (unchanged) |
| zone1/manifest.json, boardxl.html, js/boardxl.js, js/xlplay.js | 6af6c764, 486401e3, a22e946b, 546b89d6 | unchanged (asserted at the start and end of every chain) |
| zone-1 and zone-2 art | | unchanged (S01 bbecbfb4, S01-under c59757d6, ST1-wall aebbb51c; no png touched) |

Snapshot: `run2/source-snapshot/` (final copies, `envworld.4e534cb3-to-911f7ebe.diff`, `zone2-manifest.53e8ec78-to-60fa4264.diff`, the patch scripts, MD5SUMS.txt, README.txt).

### Fixes (WT, each tied to the gate that exposed it)
| id | file | gate | defect | fix | proof after |
|---|---|---|---|---|---|
| F-BOX | zone2/manifest.json | 4.1 first frame | zone 2's own first frame changed 1,762 px (max 14) outside its box, desktop canvas x 987-1012 = plate x 1790-1845: the P05 halo east of 1790 | box x1 1790 -> 1847 (1512 + 281 + HALO_PAD 54); note says why | 0 px outside the box (desktop); phone at (24,2) 0 px outside the union |
| F-ST1 | envworld.js | 4 ST1 lane gate | the steam lane cut was a filled quad path; its anti-aliased edge kept steam: lane ink 5.6 L* desktop / 8.1 L* phone (eroded interior <= 1.9) | the cut = quads filled + stroked (round join, STEAM_LANE_PAD_PX 1.5 group px) into a mask canvas once per group, one destination-out draw at 1 - laneAlpha | lane ink max 1.87 L* desktop / 2.05 L* phone over the whole puff loop, 0 px > 3 |
| F-STALL | envworld.js | 6 throttled phone load | LOAD_STALL_MS 30000 failed BOTH zones closed on a healthy CPU 4x + Slow 4G load (3/3 loads; first settle gap 134 s with the watchdog on) | 380000 = 2 x the longest gap of a full load without the watchdog (188 s; the env's 6 KB pngs queue behind the board's ~230 resources and its 6.2 MB plate); PROVISIONAL mark replaced by the measurement | final engine, same throttle: ready, both zones, 232 s, longest gap 187.9 s |
| F-OWN | envworld.js | 3 zone-2 faults ("zone 2 claims pool P03") | a pool id declared by two zones was accepted: zone 2 drew a second pool under zone 1's id (44,066 px vs the reference), census pools listed P03 twice | new global step ownPools(): in index order, a zone that declares a pool id an earlier kept zone owns is dropped whole (dropReady) | 23/23 fault cases |
| F-DOC | envworld.js | 6 planner cost | MAX_TOTAL_EVENTS said "cost at 24 still to be measured" | the measured cost in the comment (Node, best-worst of 5: 24 events 303-362 ms, 16: 179-197, 8: 36-42, today's 2 events 1-3 ms) | comment only |
| F-NOTE | zone2/manifest.json | 4 ST1 lane gate | vent note said laneAlpha 0.06 PROVISIONAL | the measured lane numbers and the 0.06 / 0.08 / 0.10 comparison | note only |

Tool-side corrections (no product change): `own.py` read a grey mask's alpha as 255 (the engine reads the grey; 17 false "breath on" cells); the test zones (`vv-lib`, `vv-m1d-zones`, `v-mz-lib`) reused zone 1's pool ids, which F-OWN now rejects, so they carry their own ids like a real zone; `vv-planner` built zones without a box; `hang-vm` anchored on the literal 30000; the reach probe needed the follow camera settled and the env tab in front.

### Gate table, final md5s (envworld 911f7ebe, zone2 60fa4264, zones f523e1e9)
| # | gate | result | numbers / file |
|---|---|---|---|
| 1a | zone 2 manifest 404 vs v6, desktop + phone | PASS | 0 px over the full frame at 38 pins; v6 vs v6 noise 0 this run (`g1-frames-*.json`) |
| 1b | zone 2 present vs v6 outside zone 2's reach | **FAIL (1-level residual, ruling needed)** | desktop 5 px max 1 (GPU, pins 4200 / 24382, 3/3 loads); CPU raster 31 px max 1 at every pin; phone 22 px max 1 (gate pins), 0 at the repeat pins. Cause proven: removing zone 2's cells from the shared old-breath path changes Skia's scanline coverage rounding elsewhere on the same rows; the test engine that keeps zone 2's cells in the path gives 0 px at every pin (`g1-repeat-desktop-z1breath-cpu.json`). So 1b and 4.2b (breath off on zone 2's cells) cannot both be 0 with one shared path. Excluded area: zone 2 box grown by reach + 2 canvas px (desktop rect in the json) |
| 1c | default URL | PASS | 0 env requests; page pixels identical to HEAD, desktop + phone, repeatable (`g2-default.json`) |
| 2 | load start | PASS | first 10 frames 0 px > 2 (max 2) desktop + phone, zone 2 in view 0 px; reduced at load held, un-reduce repaint 0 px |
| 2 | toggles (5 moments x 2 vp) | PASS | reduce ON / OFF 0 px full frame, lantern hold 0, ampDrop 0 |
| 2 | amp step 0 -> 1/64 | PASS | FN1 / FB 0 px > 2 (max 2), = v6 |
| 2 | lanterns follow HEAD | PASS | F1 v7 roiDiff 0 (v6 control 90,884 px); F2/F3 worst 0 levels (v6 11.694) |
| 2 | 1,500-step play trace | PASS | off/on7/on6/off2 0 differing steps; control 1,179; 50 cells, hunter seen |
| 2 | lane compositor | PASS | desktop 39,110 px 0 > 2 L* (max 1.41); phone 468,580 px 0 > 2 (max 1.62) |
| 2 | 22 checks | PASS like-for-like | zone 2 404: 22/22 in 2 of 3 runs; run 1 failed flowMotionVisibleAndControl once (the check hashes the WHOLE canvas; 2 reruns 22/22: intermittent, not reproduced). Zone 2 present: 21/22, malformedSheetFailsClosed fails its single-zone criterion by design; per-zone criterion (zone 1 dropped, no zone-1 surface/layer/pool left, zone 2 ready) 5/5 cases |
| 2 | two loads same pixels / page errors / console 404 | PASS | twoLoadsSamePixels true; 0 page errors; the only non-200 is `/favicon.ico` (pre-existing, harmless) |
| 3 | 169-case browser matrix old b9c2 vs new | PASS | 142 + 26 same, 1 changed: #89 "empty zone, no box" accepted -> dropped (box required since B2); 0 newly accepted. zone-1 ROI: see note A |
| 3 | leaf fuzz zone 1 | PASS | 15,558 mutations, 0 newly accepted, 0 newly rejected vs b9c2 |
| 3 | leaf fuzz zone 2 | adjudicated | 4,307 mutations, 1,133 accepted; huge values accepted only on cleanPatches/layers/masks w,h (the engine uses the decoded size) and layers.depthRow (same class accepted on zone 1 by b9c2). The new fields (poly, ringBox, laneAlpha, motion, dilate) accept only bounded legal values |
| 3 | zone-2 file faults + malformed manifest + zones.json lists zone 2 twice | PASS | 23/23: every zone-2 file 404 and abort, 10 manifest faults, the P03 claim: zone 1 stays, frame = zone-2-404 reference at 4 pins; zone 2 listed twice: the whole index fails closed (old board), by design (`g3-z2faults.json`) |
| 3 | watchdog hangs (vm) | PASS | 28/28, incl. n2 control both zones ready |
| 4.1 | first frame outside the boxes | PASS for zone 2 | zone 2 0 px outside its box (was 1,762). Zone 1's own swap: 1,599 px outside zone 1's box (desktop), inside zone 1's reach 87; pre-existing, zone 1's manifest is frozen |
| 4.2 | ownership | PASS | pools zone1 P03/P10, zone2 P04/P02/P05, no duplicate; old breath off on exactly the 36 (zone 1) + 20 (zone 2) mask cells, on everywhere else, noise 0 |
| 4.3 | per-zone fail-closed | PASS | see the fault gate and the per-zone malformedSheet criterion |
| 4.4 | S47 motion | PASS | rule 5: in-band 0.5-3 Hz area >= 0.5 L* desktop 0.88 %, phone (zone 2) 0.02 % (must-fail control 10.8 % / 10.0 %); rule 2 proxy: worst frame step > 3 L* 0.13 %; rule 3 zone-2 lanes: desktop 18,873 px max 1.79 L*, phone at (13,2) max 2.04, (24,2) 0.38, (41,1) 0; rule 6: reduced byte-identical at env 3000 vs 17000, desktop + phone |
| 4.5 | memory census | measured | desktop 6.90 MiB zone 1 -> 9.53 MiB zones 1+2; phone 21.60 -> 30.84 MiB; caches are built at load for both zones, so moving the phone camera zone 1 -> zone 2 -> back changes nothing (0 rebuilds, 0 evictions) |
| 4.6 | ST1 lane gate + laneAlpha + amount | PASS / amount: ruling | lane ink max 1.87 / 2.05 L*; 0.06 kept (0.08 2.12 / 2.45, 0.10 2.99 / 3.15 fails phone). Amount vs the baked plume: visible px > 2 L* steam 1,831 vs baked 1,786 desktop, 24,468 vs 23,490 phone (>=); summed dL* steam ~69-75 % of the baked plume |
| 5 | lane cuts P04 / P02 / P05 | PASS | engine innerAlpha 0 on every lane px (P04 16 cells 4,809 px, P02 5 / 285, P05 11 / 2,398); rendered flow on vs off: 0 px on lane ink at 6 pins, desktop + phone x2, GPU + CPU |
| 5 | B07 polygon | PASS (1 level, 1 pin) | innerAlpha 0 on all 4,698 polygon px; rendered 0 px desktop; phone at (24,2) 14 px GPU / 1 px CPU at max 1 level at one of 6 pins; the ring outside the slab moves (>= 168 px) |
| 5 | S01 pose-zoom | PASS | edge step across the posed contour at the extremes <= rest + 0.43 L* (run-1 A2 blocker: + 6.8); p95 <= 10.4 (S15 accepted 24-36); max lift 2.911 px over ALL phase pairs (<= 3) |
| 5 | i-6 late fail-closed repaint | open (see note B) | pins 2-5: 0 px; first pin 108,990 px L29 |
| 6 | LOAD_STALL_MS | fixed (F-STALL) | see the fix table |
| 6 | planner cost at 24 events | measured | 303-362 ms one-off at load (Node, quiet); 413-574 ms under load; phone a multiple of this |
| 6 | reach slack at phone scale | PASS | zone 1 404, zone 2's effects on vs off in one page, CPU raster, cameras (13,2) (24,2) (41,1), 76 pins: nothing outside the reach; slack left 85, right 52, bottom 55-56 plate px (top off-screen) |
| 6 | lantern pending warning in a page | PASS | stubbed board mean while unreduced: 1 warning + 1 note after > 10 s, none later, page keeps painting; normal page 0; reduced page 0 |

Note A (matrix zone-1 ROI): the new engine's matrix pages show z1px 1,957 on every case, because the matrix baseline loads the WT zones.json, which now lists zone 2 (b9c2 could not load zone 2, so its baseline had none). Rerun of the new engine with a zone-1-only baseline (`VVBASE1=1`): 143 cases z1px 0 on every case, 0 flagged; the 26 extra cases flag exactly the rows the old engine flags (the must-differ control and the 4 index faults that keep the whole page old). Files: `vv-cmp-m-b1.json`, `vv-cmp-c3-b1.json`.
Note B (i-6): two default pages agree at every pin, but the default page's own first pin differs from its second (112,919 px L15), and the late page's from its second (129,411 px L29); from the second pin on, default = late fail-closed at 0 px. The default page has no env code (0 env requests), so the first-pin transient is the board's; which part of the 108,990 px is the late page's own first repaint is not separated. Open.

### Open for a ruling
1. Gate 1b vs gate 4.2b: the 1-level residual outside zone 2's reach (desktop 5 px GPU / 31 px CPU, phone 22 px, max 1 of 255) exists only because zone 2's cells leave the shared old-breath path. Choose: accept max-1 outside the reach, or keep zone 2's cells breathing (fails 4.2b), or ask for a different breath construction (drawing it per zone changes zone 1 vs v6).
2. Steam amount: >= the baked plume by visible px, ~70 % by summed dL*. Tuning STEAM constants is outside this run's remit.
3. i-6 first-pin transient (note B).
4. Zone 1's first-frame overflow outside its box (1,599 px desktop, inside its reach), pre-existing, manifest frozen.
5. Planner cost grows faster than linear (24 events 0.3-0.6 s at load on desktop Node); MAX_TOTAL_EVENTS 24 kept.
6. Memory: +9.2 MiB phone per zone like zone 2; nine zones would be near 100 MiB of env caches on phone if they scale like this.

### Next
Independent verifier on these final md5s (not on the maker's model) with the per-round diff `run2/source-snapshot/envworld.4e534cb3-to-911f7ebe.diff`, then the diff-only second opinion.
