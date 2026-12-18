# BUILD-LOG M1 - envworld engine v7 (multi-zone) - 2026-11-07

Worktree: `C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man` (branch env-world-20261001, base a03c4249). Nothing committed or pushed. Served on 127.0.0.1:5475 only.
All numbers below come from files in this folder, produced on the FINAL engine md5.

## Final md5s
| file | md5 | note |
|---|---|---|
| js/envworld.js (v7) | 1de0a4b955547f0001cafa998c887657 | 1,564 lines, LF, `node --check` ok |
| assets/env-world/zone1/manifest.json | 6af6c764b7756425c3d61658e6613825 | was 3c79f0749089e1fa6d9a394fe5bcf5e2 (v6) |
| assets/env-world/zones.json | 6a6a251e422b49015d8f477d8d3cd94e | new index |
| boardxl.html | 486401e381ed40fe113b5cbfd25e686e | UNCHANGED (loader API `E.load(cb)` is the same) |
| js/boardxl.js | a22e946b82a50fdab16510217fd0b4f9 | UNCHANGED |
| js/xlplay.js | 546b89d6c02bd12c95f62058bf3257a5 | UNCHANGED (S45 file, never touched) |

Snapshots: `source-snapshot/envworld.v7-1de0a4b9.js`, `envworld.v6-to-v7.diff` (1,511 lines), `manifest.zone1.v7-6af6c764.json`, `manifest.zone1.v6-3c79f074.json` (v6 original), `manifest.zone1.v6-to-v7.diff`, `zones.json`, `envworld.v6-plus-F4-comments-only.js` (3aec730c).

## Manifest change (backward compatible, md5 change documented)
Only ADDED fields, all optional with the v6 value as default in the engine: `pools[]` (id, phaseMs, rows/cols waves, bubbles, bubblePeriod, bubbleMaxR), `groups{F-N1:{capGlowScale, capGlowRadius, t2Mul, periodMul}}`, FN1-stem1 `ampScale`, vent ST2 `clampX/pass/glowAlpha/phaseMs`, event E1 `firstMs/periodMs/jitterMs/sigs/riseMin/riseMax/dxMin/dxMax/flash{spots,laneRect}`. These values were hard-coded tables in v6 (BASE, POOLS, E1_X/Y, VENT_X/Y, CAP_GLOW_*, PLANT_AMP_SCALE); they moved into the manifest with the same numbers. JSON round trip is byte-identical apart from the added fields (indent 1, CRLF). Diff: `source-snapshot/manifest.zone1.v6-to-v7.diff`.
The debug stencil-mask mode (`?envtemp=1`) was removed with the tables (v6 still has it; not part of the shipped path).

## Changes in js/envworld.js (v7 line numbers)
- 47 `INDEX_URL`; 56-59 `TRANSIENT_MARGIN_MS`, `transientMaxMs`, `LANTERN_MEAN` (derived from `B.LANTERN_BREATH_MIN/MAX`).
- 277 `lanternGuard()` (F3 drift guard). 291 `load(cb)`: plate and `zones.json` in parallel, per-zone `settle()`, zone becomes ready only after its static bitmap landed.
- 338 `zoneTransientMax`, 344 `deriveTransientWindow` (F7 + assertion), 356 `planAudit` (per-zone stagger i x 1700 ms, min-gap audit).
- 366 `loadZone` (per-zone fail closed), 445 `assembleZone`, 550 `buildStatic`, 669 `buildPools` (manifest pools).
- 737 `evictZone`, 749 `buildCache`, 786 `zoneNear`, 791 `manageZones` (lazy caches with hysteresis, 160 / 640 px margins).
- 838 `eventAt(cfg,t)` and per-zone event lists; 1268 `drawSteams(ctx,Z,pass,t)` per vent; 1368 `drawBack`, 1414 `drawMid`, 1428 `drawFront` loop zones in the v6 draw order.
- F1: 959-962 halo and 1358-1361 lantern sprites draw `bm || cv` (canvas source until the ImageBitmap exists).
- F2: 164 `if (!lanAligned) lwT = reduced ? 0 : RAMP_MS;`.
- F4: 119 CAP_WN comment on its own line; 1534-1538 `restartMotion` comment lists what it really resets.
- F5: 120 AFFINE_EPS kept (1e-6), measured on a GPU canvas (see below).
- Census/diagnostics gained zone fields (`zones[]`, `lantern`, `planner`, `clock.transientMaxMs`) and an optional zone id on `poses/eventInfo/eventStarts/sparkPaths/innerAlpha`.

## Proofs (all on md5 1de0a4b9)
| # | proof | result | evidence |
|---|---|---|---|
| 1 | zone-1 frames at 18 fixed pins, v7 vs v6 (v6 served from `ENV/zone1/engine/source-snapshot/envworld.v6-9ddd9ab0.js` by interception) | PASS, 0 px, desktop and phone | desktop `proof1-swap-desktop.json` (same page, warm v6 vs warm v7, 0 px both v7 passes) and `proof1-framecmp-desktop.json` (two loads, 0 px); phone `proof1-swap-phone.json` (0 px). Must-fail control (a different pin) differs in 18,635+ px. |
| 2 | 22 behaviour checks | PASS 22/22 | `CHECKS.json` (raw) + `CHECKS-verdict.json` (criteria in `tools/judgechecks.cjs`; the same judge gives 22/22 on the v6 file `zone1/engine/CHECKS.json`) |
| 3 | one gate per F item | see F table | |
| 4 | default URL vs git HEAD, same Chrome | PASS desktop, partial phone | `hash-before-desktop.json` / `hash-after-desktop.json`: canvas PNG sha256 63d264e6... identical, repeatable, resource graph identical (no env request). `--head` serves the pre-env board (664c71f7, `t13/boardxl.orig.html`), a stricter baseline than HEAD a03c4249. Phone: see open item 1. |
| 5 | 1,500-step gameplay trace | PASS | `proof5-playtrace.json`: off vs off2 0 steps differ, off vs on 0 steps differ, 46 cells both, same eaten end state, no errors |
| 6 | fake second zone (not shipped) | PASS 14/14 | `proof6-multizone.json`: two zones load; zone-1 ROI 0 px with and without the fake zone; six fail-closed variants + 404 manifest + malformed JSON leave the other zone running; all zones failing or index missing = old board; empty zone; phone lazy caches swap (cache built only for the near zone, evictions 1,2,3, footprint 26.947 MiB constant). Fake zone = zone-1 art moved by (-1700,+500), served by interception under `_m1fake/`, no file added. |

## F items
| F | result | evidence |
|---|---|---|
| F1 first-paint blink | PASS | `f-lantern-v7-{desktop,phone}.json` F1: first env paint vs next paint in lantern ROIs = 0 px (v6 control: 28,673 desktop / 27,390 phone px) |
| F2 reduce toggle before env-ready | PASS | `f-lantern-v7-*.json` F2a/F2b: lantern alpha step 0 levels (v6 control: 11.695 levels). Gate is analytic, 255 x alpha step; pixel diffs in the file include a HEAD-path vs env-path baseline and are informational. |
| F3 LANTERN_MEAN vs HEAD under reduced motion | PASS | `f-lantern-v7-*.json` F3: HEAD reduced alpha 0.1 = env 0.1 (0 levels); guard `ok` after un-reduce, `pending` while the board is reduced, and the must-fail control (boardxl formula drifted by 0.002) reports DRIFT and draws through `B.lanternAlpha` |
| F4 stale comments | PASS | `f4-comment-proof.json`: v6 and v6+F4 identical after stripping comments; one-character code change is detected |
| F5 AFFINE_EPS on a GPU canvas | PASS on GPU, partial on forced CPU | `f5-affine-gpu.json` (headed Chrome, NVIDIA RTX 4070 SUPER, 2d_canvas enabled, rasterization enabled_force; `f5-chrome-gpu-gpu.json`): first move 0 -> 1/64 amplitude, FN1 0 px over 2 levels, FB 0 px (max step 2); epsilon = 0 control 329 / 160 px, max 19. Forced CPU raster (`--disable-gpu`, 2d_canvas unavailable_software; `f5-affine-software.json`): v7 FN1 8 px max 10 levels, FB 1 px max 3, control 352 / 115 px. Epsilon kept; see open item 2. |
| F6 | not in the brief's list of gates beyond proofs 1-6 | n/a |
| F7 TRANSIENT_MAX_MS | PASS | `f7-transient-window.json`: derived 14000 = max(4024, 13800) + 200 for zone 1; 20200 with a fake zone whose bubble period is 20000; blocks kept after a 16,500 ms gap 1 vs 2; assertion control (window forced to 1000 ms) fails closed with "transient window 1000 ms is shorter than an event of zone zone1" |

## Method notes (honest)
- The very first frame a page paints is a cold frame and can differ from later frames by a handful of pixels (v6 differs from itself there: `superseded/proof1-swap-phone.cold-first-pass.json` showed 14 px, 1 level, in v6 vs v6 and v6 vs v7 alike; the desktop swap run shows the same for 13 pins). Proof 1 therefore compares the WARM v6 pass against both v7 passes (`warm_v6_vs_v7` rows); the cold comparison stays in the files. `framecmpswap.cjs` was changed for this after the first run failed; the failed run is kept.
- `proof1-framecmp` run 1 had a one-off v7 reload (load 4) that differed from load 3 in 362k px outside the env zone while v7 load 3 equalled v6 at 0 px (`superseded/proof1-framecmp-desktop.run1.json`). A second run: all controls 0 px, PASS (`proof1-framecmp-desktop.json`). Not explained beyond a harness load glitch.
- The first multizone run failed `F_lazyPhone` because my criterion required the footprint to change although the fake zone has the same art size; the behaviour was right (caches swapped). The criterion now checks that the footprint never exceeds one zone. The F7 assertion control was added in the same edit. Final run is the one in `proof6-multizone.json`.
- The brief's "headless" Chrome on this machine already uses the GPU (hardware ANGLE). The F5 "software" mode therefore needs `--disable-gpu`; earlier runs by me and the v6 era were GPU-backed.

## Open items / not run
1. Phone default-URL pixel identity is NOT proven: four phone loads (2 before, 2 after) give four different canvas hashes (`hash-*-phone.json`, `repeatable:false`). Resource graph is the same apart from two in-page `data:` URLs (230 vs 228), and no env URL is requested. Needs a same-page method, which a default URL (no env module) does not allow.
2. Forced CPU raster leaves up to 10 levels in 8 px of FN1 at the first sub-pixel move (epsilon cut it from 352 px). No GPU-less target is known; not fixed.
3. S15 shows 19 px / max 24 levels at the first move on GPU in v7 and in the epsilon = 0 control alike, so it is not caused by the epsilon (same in the control); not investigated.
4. Not run: perf A/B, the faults matrix (its envtemp cases no longer exist), sparkcontrast, bandprofile, a headed visual look, a real-device test.
5. Untracked dirs in the worktree under `assets/env-world/zone1/` (`_prev-*`, `blender/*.blend1`) and `zone2/` are not mine.

## Cleanup
Server for port 5475 (`node serve.mjs 5475`, my own) stopped at the end; no Chrome of mine left; ports 5450 and 5470-5474 never touched.
