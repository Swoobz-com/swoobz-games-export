VERDICT: PASS - 0 BLOCKER, 0 MAJOR, 2 MINOR, 5 INFO (js/envworld.js v7c md5 2779e7d626fb8c09b074161b9c5362b2, M1c delta verify, round 2). The M1b MAJOR is closed: the finite-huge phase class is closed on every leaf the engine reads, and the v7b control still fires on the same harness. The 2 MINORs are uncapped lists left for B2.

# VERIFY js/envworld.js v7c vs the M1b verifier findings (1 MAJOR + 4 MINOR) - round 2 (Verotty, delta verify)

Worktree `C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man`, branch env-world-20261001, HEAD a03c4249. Stage: build. Baseline: v7b 60f48e42 (the previous snapshot) and v6 9ddd9ab0 (pin times).
- Engine md5 asserted at the start, inside every vm/page tool, and at the end: 2779e7d626fb8c09b074161b9c5362b2 every time.
- Protected files re-hashed at the end, unchanged: zones.json 6a6a251e, zone1/manifest.json 6af6c764, boardxl.html 486401e3, boardxl.js a22e946b, xlplay.js 546b89d6.
- The v7b->v7c diff (`../source-snapshot/envworld.v7b-to-v7c.diff`) is complete: `diff v7b v7c` gives 55 changed lines, and so does the diff file.
- Port 5480 only, own server child per step (pre-check then kill in finally). No listener left on 5480 at the end. No commit, no install, the artifact was not edited.
- Instruments: my own M1b tools, copied to `tools/` and retargeted (port 5480, md5 2779e7d6, env-switchable to v7b for controls). New tools: `vv-fuzz2.cjs`, `vv-cases4.cjs`, `vv-guard-vm.cjs`, `vv-m1c-page.cjs`, `vv-starve-cmp.cjs`, `vv-drawcost.cjs`, `vv-cmp.cjs`, `vv-valtime.cjs`, `q-matrix.sh`, `q-after.sh`. I did not use the maker's `m1c/vv/` copies.

## a. The 9 original failing cases (MAJOR): CLOSED
- v7c (`vv-faults.m_0.jsonl`, baseline line engineMd5 2779e7d6): cases 0-7 (`rows.ph`, `rows.phx`, `cols.ph`, `cols.phy` = +/-1.7976931348623157e308) and case 9 (`ph` = 1.06e308) are all **dropped**. Result: zone 1 at 0/0/0 px, ztest ROI 0 px (old board), 0 non-finite canvas args, 0 pageerror. Engine reason: `pool P03.rows.ph = 1.06e+308 (allowed -1000000..1000000)`.
- Must-fail control, the same harness with the v7b engine served by interception (`vv-faults.v7b_0.jsonl`, engineMd5 60f48e42): the same 9 cases are **accepted** with 117 (rows) / 174 (cols) non-finite calls and 58,465-58,754 ztest px. The sniffer self-control fires in every run (nf 2, alphaBad 1).
- Range check: js/envworld.js:157 `RANGE_PHASE_RAD = [-1e6, 1e6]`, applied at :415 (validateManifest) and :958 (parsePool).
  - Boundary cases (`vv-faults.c4_0.jsonl` 0-5): +/-1e6 accepted and drawn, +/-1000000.0000001 dropped, -0 and 5e-324 accepted.
  - The range is justified: a phase only matters modulo 2 pi, and 1e6 x 1.7 stays finite.

## b. 169-case fault matrix with MY original expectations
- `vv-faults.m_0.jsonl` (143) + `vv-faults.c3_0.jsonl` (26), judged by `tools/vv-sum.cjs` and compared case by case with my v7b run by `tools/vv-cmp.cjs`.
  - main: 130 same outcome, 13 changed, all accepted->dropped. These are the 9 above plus 8 (`ph=1e308`), 10 (`ph=1e9`), 140 (`bubbles x20000`) and 142 (`events x40`).
  - c3: 23 same, 3 changed accepted->dropped: 6/7 (`ph=+/-1.0574e308`), 8 (`phx=1e300`).
  - Total: 16 newly dropped, **0 newly accepted** (re-derived, not copied from the maker).
- Unchanged non-PASS rows are the same as in v7b, and each is designed: 89 (an empty zone draws nothing), 111 (`__proto__` group name, benign), c3 21 (the must-fail control fires: 491 px on zone 1), c3 22-25 (index-level faults fail closed to the old board).
- **Ruling on the maker's 7 flips (all justified, fail-closed):**
  - 1e308, 1e9, +/-1.0574e308, 1e300: each is a phase outside +/-1e6 rad. A drop is correct under a justified range, and no legitimate manifest needs one.
  - bubbles x20000 and events x40 exceed MAX_BUBBLES 64 / MAX_EVENTS 12 (:158). The caps are >= 4x zone 1 (30 layers, 2 pools, 1 vent, 1 event, 1-2 bubbles per pool) and >= 2.6x the planned zone 2 (3 pools P02/P04/P05, 1 vent ST1, 1 layer S01). No cap rejects a legitimate manifest.
- Case 128 (`flash laneRect off grid`): dropped correctly, but the first run showed 44,040 px on zone 1 and 49,934 on the old-board ztest ROI at the third pin only, so the whole frame differed there. Re-run 3x with neighbours 126/127 (`vv-faults.r128{a,b,c}-126.jsonl`): 9/9 rows at 0 px. It was a harness pin race (INFO i-1).

## c. Leaf fuzz, finite-huge on EVERY numeric leaf (the main adversarial target): class CLOSED
- vm (`vv-fuzz2.v7c.json`): all 458 numeric leaves of the shipped zone-1 manifest x 33 values = 15,558 mutations through real JSON text, then validateManifest + parseVent/parseEvent/parsePool.
  - Values: +/-1e300, +/-1.06e308, +/-1.7976931348623157e308, +/-5e-324, -0, +/-1e6, +/-(1e6+1), +/-1e20, 2^53+1, 0.1, plus the M1b set.
  - v7c accepts finite-huge values ONLY on: cleanPatches w/h/shift/ring_rms/residual_px/hole_px, masks w/h, layers w/h, depthRow, motion hidden_px_under_cap/lag_ms/glow_breathe_L/frames, sheet frame_w/frame_h.
  - v7b on the same fuzz (`vv-fuzz2.v7b.json`) additionally accepts the pool phases. That is the hole that is now closed.
- Every remaining accepted field was checked against the source:
  - Patch w/h come from `img.naturalWidth/Height` (:711).
  - Layer/mask w/h, frame_w/h, lag_ms, hidden_px_under_cap and glow_breathe_L are never read.
  - `depthRow` is read only by the sort comparator (:747) and a census comparison (:1826). Finite minus finite can be +/-Infinity but never NaN.
  - Every other read field (every `num(` call: :717 :735 :789 :793 :812 :826 :827 :969 :1378 :1379 :1436 :1438 :1440 :1486 :1487; plus :927, :1294-1299, :1352) is range-checked in validateManifest (:327-425). Denominators have positive lower bounds.
  - The only near-zero divisor is `1000 / motion.hz` (:1378). hz = 5e-324 gives per = Infinity, so t/per = 0 and the pose is finite (a still stone).
- Browser (`vv-faults.c4_0.jsonl` 6-15; the whole c4 file is 30/30 PASS):
  - Tested: depthRow +/-max on every layer; layers/masks/cleanPatches w/h/shift = max; sheet/motion extras 1e300; denormal ampScale, capGlowScale, laneAlpha, flash weight; -0 offsets.
  - All accepted and drawn, zone 1 at 0 px, 0 non-finite, 0 alphaBad.

## d. Guard: planAudit forced to throw: PASS
- vm (`vv-guard-vm.json`; an in-memory hook in planAudit, md5 asserted), 11 scenarios over 1, 2 and 3 zones. The culprit is dropped and the rest are kept:
  - throw-if-ztest: kept zone1; throw-if-zone1: kept ztest.
  - 3 zones, throw-if-middle: kept zone1 + ztest3. Combination-only / pair: drops the latest.
  - always-throws: drops every zone, 0 returned, no exception.
  - transient one-off throw: drops the latest zone, as documented at :588-589 (INFO i-2).
- Real page (`vv-m1c-page.json` GUARD, 7 scenarios, engine body served with the hook):
  - Throw if ztest: ready, mode new, zone 1 ROI 0/0 px vs the healthy page.
  - Throw if zone1: ztest renders.
  - 3 zones, throw if middle: zone 1 at 0/0 and ztest3 renders.
  - Always-throws with 1, 2 or 3 zones: `ready:false`, `failed: "no zone after the global checks (...)"`, mode old.
  - **0 pageerror and 0 non-finite in every scenario.** In v7b the same injection gave limbo plus a pageerror; `vv-extra.json` planAuditThrow now shows ready:true, zone1 kept and ztest dropped.
  - Survivor shifts of 55 / 758 px at one pin come from the re-plan without the dropped zone (INFO i-3).

## e. Caps exactly at and one over: PASS (`vv-faults.c4_0.jsonl` 16-29)
- layers 120/121, pools 8/9, vents 16/17, events 12/13, bubbles 64/65: accepted at the cap (drawn, zone 1 at 0 px, 0 non-finite) and dropped whole one over, e.g. `layers has 121 entries (max 120)`.
- Bubble box:
  - Outside the box: dropped. On the box edge: accepted.
  - No box + far bubble: dropped by the derived-box check (:753). No box + normal bubbles: accepted.
  - `vv-extra.json` bubbleReach: the 900-px-away bubble that v7b accepted (reach 87) is now dropped.

## f. Starvation warning: PASS (once per starved event, no per-frame spam)
- Page (`vv-m1c-page.json` STARVE, 12 events in ztest): at load 6 starved / 6 notes / 6 console.warn. After 12 s of running frames still 6 / 6 / 6.
- planWarn is reached only from planZones (:581), which runs once per load (:481).
- vm (`vv-planner.json`, 30 scenarios, rerun on v7c): tight3 warns `z3/E1 loses 96 of its first 96`. 0 gate violations. Zone 1 schedule unchanged: 9000/9000 starts equal to the v6 formula.
- `vv-starve-cmp.json`: warned == notes in every scenario. The share is sampled on the first 96 windows (PLANNER_SCAN, documented at :160/:597). Over 600 windows, 6 borderline events (25.3-34.5 %) in 5 of 20 random scenarios are not warned (INFO i-4, within spec).

## g. Regression: PASS (`vv-run.after.log`, ends `AFTER-DONE 06:41:36 2779e7d6`)
- Zone 1 vs v6 at the 38 pins (`v1-frames-desktop.json`, `v1-frames-phone-camfix.json`):
  - desktop B (v7c vs v6): **38/38, 0 px, max level 0**. A2 (v6 vs v6): 38/38 at 0. Must-fail M: 38/38 differ (461,936 px).
  - phone B: 35/38 (36 px, max level 1). A2 (v6 vs v6): 37/38 (12 px, level 1). M: 38/38 differ (6,093,469 px).
  - The phone result is the M1b noise floor. The maker's "phone 38/38 at 0" is not reproduced, and v6 does not reproduce itself (INFO i-5).
- Default URL (`v-default.json`): 0 env requests on desktop and phone, `env` undefined, 3/3 shots identical to a reload and to the M1-HEAD file set, 0 errors.
- 1,500-step trace (`v-play.json`): 0 differing steps for default vs env, v6 vs v7c, and default vs default. The one-key control: 1,179 steps (first at 321).
- Checks **22/22** (`checks-judged.json` `{"passed":22,"of":22,"failed":[],"PASS":true}`).
- F1: v7c 0 px on desktop and phone; the v6 control 90,884 / 139,631 px.
- F2/F3 (`v-f23-desktop-phone.json`): 21 lanterns at 0 levels at T=5000/9000/14321 on both viewports. Phone T=1000 headN 0 is the HEAD readiness race ruled in M1b; it shows in v6 too.
- F4: equal to v6; the control is `equal:false`.
- F5 GPU: v7 deep-equal to v6, and eps0 deep-equal (the control fires, max 19). F5 CPU raster: MISSING (not run, as in M1b).
- Memory, phone (`v-mem-phone.json`): zone 1 21.595 MiB (v7b 21.595); two zones 27.032 / held 42.931 (v7b 27.018 / 42.903).
- RG-C5: the new consts :157-160 are module-level `var`s; no new timing depends on a value. grep: 0 Math.random/eval/new Function/innerHTML/storage/postMessage, no wager/balance/win read (the only hit is the :24 header comment).

## h. Performance: PASS
- All new checks are load-time: validateManifest :332/:415/:420-421, parsePool :958/:966, zone build :753/:778, planZones :574-606. The v7b->v7c diff touches no draw function.
- validateManifest + JSON.parse of zone 1 (`tools/vv-valtime.cjs`, 2,000 runs): 0.40 ms (v7c) vs 0.34 ms (v7b).
- Env draw cost (`vv-drawcost.json`, drawBack+drawMid+drawFront at 126 pinned times):
  - control: p50 0.4 / p95 0.8 / max 5.0 ms.
  - at caps: 8 pools x 64 bubbles p95 1.4 / max 6.7; 12 events p95 0.7 / max 4.3.

## Remaining uncapped / unchecked lists
| List | Where | Measured | Ruling |
|---|---|---|---|
| flash `spots` | :401 validate, :1351 drawn per frame | 20,000: p95 56.8 / max 69.9 ms per env frame during flashes; 2,000: max 20 ms (`vv-drawcost.json`) | MINOR m-1 |
| `cleanPatches` | :333, a decoded bitmap + surface each (:711-712) | 1,000 copies of a small patch: 27.718 vs 13.538 MiB (`vv-m1c-page.json` LIST) | MINOR m-2 |
| `flowExclude` per mask | :339, :750 | 300 copies: no MiB / frame change | part of m-2 |
| `sigs` | :390-395 | 20,000: no frame or memory effect (one sig per eruption, :1146) | INFO |
| `reactsWith` | :387, indexOf per frame :1385 | 300,000: max 4.5 ms vs 5.0 control | INFO |
| `groups` | :367-375 | keys must name a layer group, so it is bounded by MAX_LAYERS | closed indirectly |
| `masks` | :334-340 | lava only, each needs a pool, so it is bounded by MAX_POOLS | closed indirectly |

**Why MINOR, not MAJOR:**
- No NaN: 0 non-finite in the fuzz and the browser.
- No hang: the worst is a 70 ms frame at 10,000x zone 1's 2 spots.
- The memory growth needs one manifest entry per decoded copy, and the manifest shares its trust boundary with the assets. Asset pixel size is not bounded by any manifest check either: the phone budget is open item 1.
- This is the same class and severity as the M1b "no array caps" MINOR, now closed for 5 lists and open for these.

## Axes
1. Acceptance  : **PASS**.
   - MAJOR closed: 9/9 dropped and the v7b control fires.
   - The finite-huge class is closed on every engine-read leaf (15,558 mutations + 30 browser cases).
   - The 4 M1b MINORs are closed; the remaining lists are MINOR for B2.
2. Regression  : **PASS**. Desktop 38/38 at 0 px, phone at the v6 noise floor, default identical, 1,500 steps 0 diff, 22/22, F1-F5 (GPU) green, 0 newly accepted bad manifests, every control fired.
3. Security    : **PASS**. No randomness, eval, storage or money read. The manifest is the only untrusted input, and NaN is closed on it.
4. Performance : **PASS**. The new checks are load-time only; draw cost at the caps is p95 <= 1.4 ms. The flash-spots jank sits in an uncapped list (m-1).

## FINDINGS (ranked)
- [MINOR m-1] js/envworld.js:400-401 / :1351: `e.flash.spots` has no cap, and the per-frame cost is linear (20,000 spots = 69.9 ms per env frame). Evidence: `vv-drawcost.json`. Repro: `node tools/vv-drawcost.cjs`. Fix: `MAX_FLASH_SPOTS` (zone 1 has 2; 16 is ample) and `capLen(fl.spots, ...)`.
- [MINOR m-2] js/envworld.js:333 / :339: `cleanPatches` and `flowExclude` have no cap (+14.2 MiB per 1,000 patch copies). Evidence: `vv-m1c-page.json` LIST. Repro: `node tools/vv-m1c-page.cjs`. Fix: `MAX_PATCHES` / `MAX_FLOW_EXCLUDE` with capLen. Optionally cap `sigs` / `reactsWith` too, so that every list has a cap.
- [INFO i-1] Case 128: a one-off whole-frame pin race in my harness; 9/9 rows at 0 px on re-run.
- [INFO i-2] :588-595: a transient audit throw drops the latest healthy zone (fail-closed, documented).
- [INFO i-3] Survivors of an audit drop are re-planned, so eruption times can shift.
- [INFO i-4] :598-606: the starvation share is sampled on 96 windows, so borderline events can go unwarned (within spec).
- [INFO i-5] Phone zone-1 diff 35/38 (36 px, level 1) = the v6-vs-v6 noise floor.
- MISSING: F5 on CPU raster.

VERDICT: PASS (all axes, no BLOCKER/MAJOR; 2 MINOR for B2)
NEXT: hand v7c on; put m-1 (cap flash spots) and m-2 (cap cleanPatches/flowExclude) in the B2 backlog.
