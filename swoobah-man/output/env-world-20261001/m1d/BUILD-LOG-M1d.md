# M1d build log: Swoobah Man env-world engine v7c -> v7d

- Maker: codotty (Opus 5.5), Jev decision d-20261107T055548-2e0b18. Presentation only, behind `?env=new`. No money, RNG or game logic touched. Nothing committed or pushed, nothing installed.
- Engine: `js/envworld.js`. Start md5 `2779e7d626fb8c09b074161b9c5362b2` (v7c, asserted). **Final md5 `bec92b17259922372bfab3151071be05` (v7d).**
- Snapshot: `source-snapshot/envworld.v7d-bec92b17.js` and `source-snapshot/envworld.v7c-to-v7d.diff`.
- The five guarded files are byte-identical at the start and end of the full run (`runall-m1d.log`, both lines `bec92b17 6a6a251e 6af6c764 486401e3 a22e946b 546b89d6`).
- Every result below was measured on `bec92b17` by `runall-m1d.sh` (port 5481, each step starts and kills its own server child).
- Instruments: verotty's M1c tools, copied to `vv/tools/` and retargeted to port 5481 and env `M1D_MD5`. The originals in `m1c/verify-verotty/tools/` are untouched.
- New tools: `m1d-fault-vm.cjs`, `m1d-page.cjs`, `m1d-caps-vm.cjs`, `vv-cases-m1d.cjs`, `m1d-fuzzcmp.cjs`.

## Acceptance lines

| # | Line | Result | Evidence |
|---|---|---|---|
| 1 | MAJOR 1, no limbo: every throw lands in "zone dropped" or "fail closed" | **PASS** | vm `vv/m1d-fault-vm.json`: **14/14**. v7c control on the same harness `vv/m1d-fault-vm.v7c-control.json`: **4/14**; the 10 fault cases go to limbo (cb never fires, or the throw escapes `load()`). Real page `vv/m1d-page.json`: **6/6**. |
| 1a | buildStatic throws in zone A of 2 | PASS | vm: zA `DROPPED static layer`, zB ready, cb(true) once. Page: the throw is tested in ztest and in zone1. The survivor matches its baseline at 0 px at both pins. The dropped zone's ROI matches the old board at 0 px. |
| 1b | A waiter throws, the others still run | PASS | vm: plate 400 ms late, zA's waiter throws, so zA is `DROPPED plate waiter` and zB is ready. Page: the plate is held 2.5 s by a hook and `waitersQueued` = 2, which proves the waiter path ran. zone1's waiter throws, ztest is ready at 0 px. The no-fault control on the same late plate: both zones ready, 0 px. |
| 1c | buildSprites throws: fail closed, cb fires, S.failed set | PASS | vm: `cb(false)`, `failed = "the global load steps (...)"`. Page: `ready false`, the same `failed`, no pageerror. Also fixed and tested: a sprite bitmap that rejects, and a missing `createImageBitmap`. Both fail closed; v7c waited forever on these. |
| 1d | lanternAlpha missing: the fail-loudly branch runs, nothing throws out of load() | PASS | vm and page: guard `DRIFT`, `drift false` (the env keeps its own copy), one console.error, env ready, 0 px. Both exports missing gives `FATAL`, fail closed. A probe that throws gives `ERROR`, fail closed. On v7c, `load()` throws `B.lanternAlpha is not a function`. |
| 2 | Caps: MAX_PATCHES 16, MAX_FLOW_EXCLUDE 24 (per mask), MAX_FLASH_SPOTS 16, MAX_SIGS 32, MAX_REACTS 16. Each is a module const with a one-line reason, at least 4x zone 1 and enough for zone 2. The header is now true. | **PASS** | vm `vv/m1d-caps-vm.json` **9/9**. At the cap each list is accepted; at cap + 1 it is rejected with `"<list> has N entries (max cap)"`. v7c accepted every over-cap input. Ratios to zone 1: 5.33 / 4.8 / 8 / 4.57 / 16. Page `vv/vv-faults.m1d_0.jsonl` (`run.caps.log`): **13/13**. Each at-cap case is accepted with zone1 at 0 px; each over-cap case drops ztest with zone1 at 0 px. Zone 2 needs 2 patches, 1 flowExclude (S01 in P05) and 1 reactsWith (S01), all far under the caps. Masks are bounded by pools (each lava mask needs its own pools[] entry, pools <= 8), and the header says so. |
| 3 | MINOR 2: no new per-frame allocations | **PASS** | Diff hunks for manageZones, zoneEvs, drawBack/Mid/Front, laneClip and parseEvent. Static scan in `vv/m1d-alloc-scan.json`: drawBack went from 13 closures and 2 forEach to 0 and 0; drawFront from 3 and 1 to 0 and 0; manageZones from 1 closure and 1 array to 0 and 0; laneClip from 1 join to 0. `zoneEvs` fills the reused `Z.evs` with each event's own reused `c.run` wrapper. The one object literal left in zoneEvs is on the `poses()` diagnostic branch only. The laneClip key is built once in parseEvent. Draw order is unchanged: desktop and phone frames are 38/38 at 0 px vs v6 (line 7). |
| 4 | MINOR 4: `census().lantern.guard === 'ok'` on an unreduced page | **PASS** | `vv/m1d-page.json` LANTERN: desktop `ok`, phone `ok`, `B.lanternAlpha(0,0)` = 0.05 vs a mean of 0.10. The reduced-motion page reads `pending (the board is reduced)`, as designed. The probe point (0, 0) is the bottom of the breath, so it stays. Only the export check was added. The code comment derives why (0, 0) can never equal the mean on an unreduced board. |
| 5 | MINOR 5: zoneReach covers the whole event, plus an explicit event-box check | **PASS** | zoneReach uses `EV_SPARK_HALF_PX` = 5.6 x 1.2 x 3.75 = 25.2, the 1.4 px wobble, the dome-top offset EV_DOME_R1 x 0.7 = 11.9 and `EV_RING_REACH_PX` = 44 + 1.2 + 1 + 1 = 47.2. Validation and assembly now check that the event lies in the zone box (`inBox`, as for the bubbles). Zone 1's reach stays **87** with an unchanged box (`run.page.log` BASE: `zone1 reach 87 build 160 keep 640`). Box cases: vm 4/4 and page 3/3 (inclusive corner accepted; 1 px outside left, above and below rejected). |
| 6 | INFO i-1: `census().evictions` over a phone play trace | **0, no fix needed** | `vv/m1d-page.json` EVICTIONS: phone, 1,500 steps on the v-play key schedule, one real frame per step. evictions 0 and cacheBuilds 1 at both start and end. Zone 1's cache was held on every frame. 82 distinct cells in this run, 180 in the first run (the trace is not seeded); 0 evictions in both. |
| 7 | Zone 1 vs v6 at the pin times | **PASS** | `vv/v1-frames-desktop.json`: B (v7d vs v6) **38/38, 0 px, level 0**. A2 (v6 vs v6) 38/38. Must-fail M: 0/38 (461,936 px). `vv/v1-frames-phone-camfix.json`: B **38/38, 0 px**. A2 v6-vs-v6 38/38 at 0 in this run (verotty's floor was 35/38, 36 px, level 1). Must-fail M: 0/38 (6,093,457 px). |
| 8 | The default URL makes no env request | **PASS** | `vv/v-default.json`: desktop and phone, arms cur / cur2 / headM1, `envRequests` = 0 each, no errors, pins identical. |
| 9 | 22/22 checks | **PASS** | `vv/checks-judged.json` `{"passed":22, "PASS":true}` |
| 10 | 1,500-step trace, 0 differing steps | **PASS** | `vv/v-play.json`: off vs off2 0, off vs `?env=new` 0, v6 vs v7d 0. Control (2 keys moved): 1,179 differing steps (first at 321). 50 cells. Default arms request no env file. |
| 11 | 169-case matrix: 0 newly accepted vs v7c | **PASS** | `run.cmp.log` compares against verotty's v7c rows. m (143): 142 same, **0 newly accepted**, 1 newly dropped (141 `sigs x3000`, the new MAX_SIGS). c3 (26): 26 same. Extra c4 (30): 30 same. The non-PASS rows are the same designed rows as v7c (89, 111, c3 21-25; 8/10/140/142 and c3 6-8 are verotty's original expectations before the M1c flips). In this run v7c's case-128 pin race did not occur. |
| 12 | Leaf fuzz: 0 newly accepted | **PASS** | `vv/m1d-fuzzcmp.json`: 15,558 mutations each. v7c accepted 7,376 and v7d 7,356, so **0 newly accepted** and 20 newly rejected. All 20 are `events.0.x` / `y` values that now fall outside the zone box. |
| 13 | `node --check` | **PASS** | `run.check.log`, exit 0 |

## What changed (v7c -> v7d, `source-snapshot/envworld.v7c-to-v7d.diff`)
- **load()**
  - `abort` frees each zone in its own try.
  - `lanternGuard()` runs first; FATAL or ERROR fails closed.
  - Each plate waiter is `{go, fail}` and runs in its own try. A throwing waiter drops its own zone.
  - `settle` wraps the global steps (`settleSteps`) in a try that aborts.
  - buildSprites gets a `failed` callback that aborts.
- **loadZone()**
  - `fail` frees the zone in a try, so `end()` always runs.
  - Every async step goes through `guard()`: the manifest callback, the bitmap step, assembly and the waiter `go`.
  - `buildStatic` has its own try (`static layer: ...`).
- **buildSprites**: calls createImageBitmap itself. A rejection or a missing API calls `failed` once. The success order matches `bmpOf` (sprite, surface, done, needPaint).
- **lanternGuard**
  - Checks `typeof B.lanternAlpha` and `LANTERN_MEAN` before probing.
  - Outcomes: DRIFT (draw through the board only if it still has the function) / FATAL / ERROR. Every outcome except pending is final (`lanternGuardDone`).
  - The per-frame retry is now one boolean test.
- **Validation**
  - Five new caps.
  - Events must lie inside the manifest box, and after assembly inside the derived box.
- **zoneReach**: the event term is derived from the draw code (see line 5).
- **Draw loop**: plain loops over the reused `active`; `zoneEvs(Z, clk, w, out)`; per-event `c.run`; `c.flash.laneKey`. `eachZone` is gone.
- **Header**: the v7c "every list is capped" claim is corrected, and the v7d paragraph states what v7d does.

## Self-found defects (fixed in v7d unless noted)
1. **buildSprites limbo (fixed).** v7c's `bmpOf` only logged a rejected `createImageBitmap`, so `done` never fired and the env stayed neither ready nor failed. Without `createImageBitmap` it also hung. Both are now fail-closed and tested.
2. **Bitmap step escaped (fixed).** loadZone's `next` called `root.createImageBitmap` outside any try. A missing API threw out of the image callback and left the zone unfinished. It is now guarded and tested ("no createImageBitmap at all").
3. **Census shows released zones as ready (INFO, open).** After `abort`, released zones keep `Z.ready = true`, so the census lists them as ready while `failed` is set. Nothing draws, because `S.ready` is false. v7c behaves the same.
4. **loadJSON can call its callback twice (INFO, open, pre-existing).** If the callback throws, `loadJSON` calls it a second time with the error. Zone manifests are now guarded, so this cannot reach them. On zones.json it ends in `abort` (fail closed).
5. **The zones.json `zones` list has no cap (INFO, open).** It is the index, not a manifest, and outside this round's list.
6. **Pin race in the page harness (INFO).** On the first full run of `m1d-page.cjs`, base2 and one row showed about 44k px of whole-ROI difference. These are the same rows that measured 0 px on the run before and the run after. This is verotty's INFO i-1 class. The tool now shoots each baseline until two shots agree (all three agreed on the first repeat, 0 px) and re-shoots a differing row once. The final run needed no re-shot (`firstTryPx` null on every row).
7. **Wrong baseline in my own tool (fixed, harness only).** My first page run compared a surviving ztest against a ztest-only index. There ztest is index 0, so it gets a different stagger and salt: 31 px. The correct baseline is "zone1's manifest 404s", where ztest keeps index 1.

## Open items
- The phone memory budget (earlier MAJOR 1) is still open by ruling.
- INFO 3-5 above.
- Zone 2's real manifest does not exist yet. The caps were sized from the zone 2 plan (`PLAN-ZONES-AND-RE-LESSONS.md` par. 2: P02/P04/P05, S01, ST1, E3) and the zone 2 art folder (2 clean patches, 1 stone layer, 3 masks).
