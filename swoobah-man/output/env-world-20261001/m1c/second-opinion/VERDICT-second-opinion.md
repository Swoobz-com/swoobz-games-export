# M1 final second opinion (second-opinion on Opus 5.5, Jev d-20261107T054754-0376ca), diff-only, v6 a03c4249 -> v7c 2779e7d6
VERDICT: DISAGREE. 0 BLOCKER, 1 MAJOR, 4 MINOR, 3 INFO.
Hunk refs are line numbers in `m1c/second-opinion/m1-final-v6-to-v7c.diff` (written D:<line>). The two per-round deltas are subsets of it.
(Saved by the orchestrator from the agent's reply. The second-opinion role has no shell or write tool.)

## Agreed with the primary pass
- Criterion 4 (zone 1 and the default URL equal v6). Every zone-1 literal that moved into the manifest has the v6 value:
  - E1 flash spots and laneRect 36..57 x 0..21 (D:88-108 vs D:1497, D:1518).
  - Vent at 2330,255, clamp 2292..2408, glow 0.09, phase 0 (D:17-28 vs D:1700, D:1756).
  - Both pool tables (D:112-188 vs D:272-282).
  - F-N1 group values 0.34, 0.7, 1.35 and 1.55 (D:189-195 vs D:313-314, D:1565-1568).
  - ampScale 0.3 (D:11).
  - Event timings and the spark bands (D:37-87).
- Draw order per pass is unchanged for one zone (D:1826-1892). Phase sources are unchanged: flow, plants and steam run on fr.mt; bubbles and events run on fr.t. The steam reads `t + 0` and keeps group id 'steam' (D:1251, D:1732).
- `nominalStart` with salt 0 equals v6 `eventAt` term for term (D:642 vs D:1311). transientMaxMs for zone 1 = 13800 + 200 = 14000, the same as v6 (D:253).
- Zone 1's schedule cannot shift when another zone drops:
  - Zone 1 is index 0 in zones.json, so its stagger and salt are both 0 (D:676, D:1008).
  - Its single event has `prior = []`, so `plannedStart` returns the nominal start untouched (D:648).
  - Only later zones are re-planned (verotty i-3).
- Criterion 1 holds on every field the engine reads (D:439-537, D:1124-1142), apart from the uncapped lists below. `ring.dir` has no type check (D:474, D:785), but a bad value becomes a 404 and the zone is dropped (fail-closed).
- Criterion 3: the planner is a hard gate by construction (D:644-671). The `eventAt` neighbour search still holds, because J + shiftMax <= (P - total)/2 (D:677-678, D:1307). A starved event is warned once, at load (D:710-720).
- Error paths: none logs per frame. dropReady, planWarn and lanternGuard each log once.

## What the primary pass talked itself past
1. Per-zone isolation was proven only on the steps the M1 review had named (validate, transient window, planner, audit). The other per-zone and global load steps were never fault-injected: buildStatic, the plate waiter loop, buildSprites and lanternGuard. See MAJOR 1.
2. Performance was judged by draw time, with the note "the v7b->v7c diff touches no draw function". Criterion 5 covers the whole v6->v7c delta and says *allocations*. See MINOR 2.
3. F3 was accepted on lantern pixel equality. Pixels are equal whether or not the guard ever runs. See MINOR 4.
4. The verifier listed uncapped lists itself, but did not notice that the header claims every list is capped. See MINOR 3.

## FINDINGS (ranked by consequence)

### MAJOR 1: criterion 2 is not met. One zone's throw in buildStatic leaves every zone in limbo
- Criterion: every per-load step is isolated per zone, and one throw never leaves the env half-ready.
- What the diff does:
  - `go` calls `assembleZone` inside a try, then calls `buildStatic(Z, ...)` outside it (D:807-808).
  - buildStatic allocates a plate-resolution canvas and draws into it (D:1043-1044). If `getContext` returns null, as Safari does when total canvas memory runs out (the open phone budget), that line throws.
  - `go` runs either inside a promise `.then` (D:793, via `withPlate`) or inside the plate's waiter loop `w.forEach(function (f) { f(); })` (D:567).
- Where it breaks, with 2 or more zones when zone A's buildStatic throws:
  1. Zone A never calls `end()`. Inside the waiter loop, the throw also stops the forEach, so the zones after A never run `go`.
  2. `left` never reaches 0 (D:584), so `settle()` never runs.
  3. Nothing calls abort, `cb` never fires, and S.failed stays null. Healthy zones sit `ready` but unused.
  - This is the same limbo class that M1c closed for planAudit (verotty d), reached through another step.
- Same class, smaller (all global and unguarded):
  - `buildSprites` (D:595).
  - `lanternGuard()` runs synchronously at the top of `load()` (D:564). It calls `B.lanternAlpha(0, 0)` *before* its own "no longer exports lanternAlpha" check (D:544-545). If the export is missing, load() throws, and the fail-loudly branch can never run.
- Consequence today: one zone ships and the result is the old board, so there is no visual harm. But this is the stated acceptance line, and the multi-zone stall is new in M1.
- Fix (about 5 lines):
  - `try { buildStatic(...) } catch (e) { fail(...) }`.
  - A try per waiter call in the D:567 loop.
  - A `typeof B.lanternAlpha === 'function'` check before the probe.
  - `buildSprites` inside a try that calls `abort`.
  - Add one fault case each for buildStatic and the waiter loop.

### MINOR 2: criterion 5 is not met as written. The draw loop has new per-frame allocations
- Criterion: no new per-frame allocations or work in the draw loop.
- What the diff does, every frame:
  - `manageZones` builds `out = []` (D:1269).
  - `zoneEvs` builds `out = []` per zone, plus a `{cfg, ev}` wrapper per running event (D:1370, D:1375).
  - About 14 function-expression closures are passed to `eachZone` / `forEach` across the three passes (D:1812-1861, D:1871, D:1887, D:1892).
  - `lr.join(',')` builds a new string on every flash frame (D:1515). v6 had a one-time `if (!laneCells)` (D:1516).
  - Small new work: `manageZones` runs 2 `zoneNear` checks per zone, and lanternGuard runs a retry check (D:1361).
- Cost measured by the verifier: p95 0.8 ms. These are young-generation objects, so the real effect is negligible. The literal criterion still fails.
- Either:
  - hoist them: precompute the laneRect key in `parseEvent`, reuse the arrays, and use plain for-loops instead of closures; or
  - restate criterion 5 as "no measurable per-frame cost".

### MINOR 3: the header claims every list is capped. The code caps five
- D:232 says "every list has a length cap (MAX_*)".
- `capLen` covers layers, pools, vents and events (D:444) and bubbles (D:532).
- Still uncapped: cleanPatches, flowExclude, flash spots, sigs and reactsWith (BUILD-LOG open item 3; verotty's table).
- Comment and code disagree. Fix the comment, or add the caps (see the ruling below).

### MINOR 4: the F3 lantern guard may never leave "pending"
- `lanternGuard` reads `B.lanternAlpha(0, 0) == mean` as "the board is reduced" (D:546). It then retries every frame (D:1361).
- If the board's breath formula is a zero-phase sine around the mean, (t=0, p=0) gives exactly the mean on an unreduced board. The guard would then stay pending forever, and the drift check never runs.
- The F3 evidence is lantern pixels, which match either way.
- Needed: `census().lantern.guard === 'ok'` on an unreduced page. If it is not 'ok', change the probe point.

### MINOR 5: zoneReach under-counts the event (verotty's minor 7 is closed for zone 1 only)
- D:963 pads the spark field by 24 plate px. But:
  - The sprite half-size reaches 5.6 x 1.2 x 3.75 = 25.2 (D:1480).
  - The rise term leaves out the dome-top offset of 11.9 (D:1475).
- The dome and ripple (r up to 44 plus the stroke, D:1460) are covered sideways only when dxMin <= -22 and dxMax >= 22. Nothing in validation requires that.
- Events are not checked against an explicit box (bubbles are, D:533).
- No effect on zone 1: its reach of 87 comes from the steam, and its derived box contains the event (D:950).
- For another zone, the claim at D:956 ("no pixel can reach the canvas before its cache is built") can fail by about 13 plate px at the canvas edge, which shows as edge pop-in. This can wait for B2.

### INFO
- i-1: Zone 1's caches are now released when its box grown by 640 px leaves the canvas, and rebuilt (halo blur, pool canvases) when it comes back (D:1268-1276). v6 never released them. The pixels match (pure in tq), but rebuilding costs a one-frame hitch. Worth showing that `census().evictions` stays 0 over a phone play trace.
- i-2: Zone 1 now becomes ready only after the static composite bitmap lands (D:808, D:1046-1047), so S.ready comes one createImageBitmap later than in v6. Pinned pixels cannot see this. The change is part of the F1 rationale.
- i-3: The `dropAuditCulprit` solo audit is not really solo. `c.prior` still holds the other zones' events from the combined `planZone` (D:679, D:704). It still fails closed (drops the latest zone).

## The five earlier MINORs
| # | Status | Hunk |
|---|---|---|
| 3 negative jitter | CLOSED | D:360 range [0, 300000], D:500, D:1010 `jitterMs >= 0` |
| 4 index-only hash, planner only warned | CLOSED | D:676 salt from zone/event id (zone 1 event 0 keeps salt 0), D:642-671 hard gate, D:686-736 audit, D:710-720 starvation warning |
| 5 vent laneAlpha | CLOSED | D:494 range, D:994 parse, D:1253 + D:1617-1628 lane quads, D:1738 steam x laneAlpha, D:1745-1751 underlight clipped |
| 6 global throw kills every zone | CLOSED for the transient window, planner and audit (D:592-594, D:629, D:690-708). CARRIED for buildStatic, the plate waiters, buildSprites and lanternGuard | MAJOR 1 |
| 7 build margin had no derivation | CLOSED for zone 1 (D:937-938, D:957-984; reach 87, floors kept). Residual for other zones | MINOR 5 |

Earlier MAJOR 1 (phone memory budget): OPEN, the user's decision, as ruled. Earlier MAJOR 2: CLOSED (D:339-537). The open part is list lengths only (see below).

## Ruling on verotty's two minors
- m-1, uncapped flash `spots`: not a blocker, since the manifest is team-authored, there is no NaN and no hang. But it is the only uncapped list with per-frame cost (D:1503), and the header claims every list is capped. The fix is one line: `capLen(fl.spots, MAX_FLASH_SPOTS)` at D:512. Put it in the MAJOR 1 fix round rather than in B2.
- m-2, uncapped `cleanPatches` / `flowExclude`: B2. The cost is memory only and belongs with the open phone budget. Fix the D:232 comment in this commit, so the header does not claim what the code does not do.

## Recommendation
Fix first. Make the MAJOR 1 guards (about 5 lines plus two fault cases), add the flash-spots cap, and correct the D:232 comment. Either hoist the MINOR 2 allocations or have Tim restate criterion 5. Then send a delta-only re-verify of those hunks. Zone 1 and the default URL do not need re-proving.
