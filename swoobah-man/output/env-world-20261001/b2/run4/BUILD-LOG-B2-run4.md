# BUILD LOG B2 run 4 - js/envworld.js 2ae2f520 -> b4f4499a (maker, 2026-11-11)

Scope: verify-r2 findings M1 (fixed) and M2 (cause found, NOT fixed: stop-and-report per the brief). M3, M4 untouched. Only `js/envworld.js` edited, 9 added / 7 removed lines in the diff, most of them the re-indented callback (one try/catch). Worktree `C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man`, HEAD 08f733dc, nothing staged or committed. Own server on port 5493 (spawned and killed by each harness, by PID). All harnesses are copies in `run4/tools/` (verify-r2 originals untouched); instrumented engines are served by request interception, never written to the worktree.

## M1 - what changed
`startSprites` (envworld.js:685-696): the `buildSprites(...)` call is wrapped in `try { ... } catch (e) { abort('sprites (' + msg + ')'); }`.
The sprites are ONE shared set, built once, before ready (ready needs `S.spritesReady`). So a sync throw there is a pre-ready global-step failure, and the existing path for that is `abort` (fail closed to the old board), which is also what 911f7ebe did and what the verifier's case S9 expects (`env: failclosed, cbs: [false]`).

DEVIATION FROM THE BRIEF WORDING: acceptance line 1 says "zone 2 dropped ... zone 1 ready and rendering". That cannot hold for this stage with any small fix: the sprites are not per zone, S9 injects the throw into every `buildSprites` call, and no zone can render without the sprites (`goReady` requires them; the steam, glows and cap glows draw them). Dropping only "the zone that triggered the build" would attribute a shared failure to one zone and re-enter `buildSprites` with half-registered sprites (a redesign). I shipped the fail-closed path with the true reason and report the conflict here for the owner to rule.

## M2 - the cause (measured), and why it is not fixed
Verifier hypothesis (oldQuads reset at :678 re-sampled from drift-dependent coordinates): REFUTED.
- m2probe.json: A (all at once) and B (zone 2 +6 s) end with the SAME oldQuads set (196 quads, md5 fc077cef...); B's two builds are 216 (zone 1 alone) then 196. Forcing a rebuild in zone-1-alone (N -> NR1 live, NR2 pinned) = 0 px at all 3 pins. `(ctr - view.x) / view.scale` is the drift-free plate coordinate, so the rebuild is exact.

Real cause: the GPU raster of zone 1's two PLANT GROUP canvases (F-B, F-N1) is not a pure function of the engine's inputs; it depends on page-level GPU state that any later GPU workload changes.
1. Layer bisect (m2bisect.json, pin 4200): A vs B 142 px; switching ANY layer off leaves it, except `plants` off -> 0 px. A re-render at the same pinned time (`bump`) keeps it.
2. Fresh canvases (m2accel.json): evicting every zone cache and rebuilding it from the same data keeps A vs B at 430 px (base, rebuilt, rebuilt2); A vs A-rebuilt 0 px. So it is not stale canvas content.
3. Inputs equal (m2dump.json): all 28 zone-1 plant layer bitmaps hash-equal in A and B (read back through a CPU canvas); the cap-glow rasters equal; only the two plant body rasters g.bm differ. OffscreenCanvas count 117 in both; createImageBitmap calls 114 vs 123.
4. Raster path (m2accel-sw.json, m2mode.json): with `--disable-accelerated-2d-canvas` A vs B = 0 px (all 7 pairs). On GPU, B is NOT the CPU result either (forcing the plant group context to the CPU path moves A by 3,288 px, max 17 levels, while A vs B is 430).
5. Engine-free reproduction (m2perturb.json): zone 2 at 404 (zone 1 alone, NO second zone, NO join). After settle, a GPU workload outside the engine: 24 noise bitmaps drawn down-scaled (NP), or the plate decoded + drawn + one getImageData (NL). Both give EXACTLY 407 / 430 / 419 px at pins 1500 / 4200 / 24382, the verifier's B and C numbers. Two identical zone-1-alone runs with a 4 s wait (N vs N2) already differ by 304 / 326 / 317 px in the same box.
So a late join is only one of many triggers: the late zone's decode and uploads are GPU work after zone 1's first paint. 911f7ebe gave 0 px because it painted nothing until every zone was in (so all that GPU work came before the first plant raster), not because its engine state was different.

Why no fix shipped: the one change that makes zone 1 stable (CPU raster for the two plant group canvases, 1 line: `getContext('2d', { willReadFrequently: true })` for kind 'plants') is measured stable (A vs B 0 px; N vs N2 / NP / NL 0 px at all pins, m2mode.json, m2perturb-E1.json) but moves zone 1's plants vs the pinned v6 board by 3,288 px, max 17 levels, in every load (zone 2 at 404 too). That breaks acceptance line 3 (zone 1 = v6 at the g1 pins), so it is a baseline decision, not a run-4 fix. No engine-side change can make a GPU result 0 px "before vs after the join" when two identical no-join runs already differ by ~300 px.

Options for the owner (not done):
- (a) Accept and document: a later GPU workload (a late zone, or anything else on the page) can change zone 1's plant pixels by up to ~430 px, max 10 levels, inside the two plant groups (plate x 2292-2454, y 222-657); engine state is unaffected. 0 lines.
- (b) CPU-raster the two plant group canvases: 1 line; stable across joins and GPU load; +3,288 px / max 17 levels vs v6 once, so the v6 pin is re-recorded. Perf not measured (two canvases of 91x97 and 81x85 px rastered on the CPU at 30 Hz, then uploaded).
- (c) Go back to "paint nothing until every zone is in" (911f7ebe): reverts run 3's F1 (a slow zone delays all), and does not cover other GPU work on the page.

## Acceptance lines
| # | Verdict | Measured | File |
|---|---|---|---|
| 1 | PASS on fail-closed; the "zone 1 ready" clause NOT MET by design (see Deviation) | S9 on b4f4499a: throw at 1750 ms, host callback false at 1751 ms (1 ms), reason "sprites (inject-sprites)", log "EnvWorld: could not load sprites (inject-sprites); staying on the old board", 0 page errors, 0 engine timers left, both zones not ready. Control 2ae2f520: callback false 4138 ms after the throw, reason "load timed out (no progress for 4000 ms, 4900 ms measured; stage: sprites)", 1 uncaught page error "inject-sprites". 911f7ebe reference: 1 ms / 0 ms, "the global load steps (inject-sprites)". | wdpatched.json (S9), wdpatched-ctl-2ae2f520.json |
| 1b | PASS | Patched-window watchdog suite (LOAD_STALL_MS 4000), all 10 cases ok on b4f4499a: S1 index hang fail-closed 6244 ms; S2 z1 manifest hang -> zone 2 in (cb true 1847 ms), zone 1 dropped 6180 ms; S3 both manifests hang fail-closed 5787 ms; S4 z2 images hang -> zone 1 in, zone 2 dropped 5771 ms; S5 slow serial progress both in, no drop; S6 one z2 image hangs -> zone 2 dropped; S7 one z1 frame hangs -> zone 1 dropped; S8 slow z2 manifest both in; S9 and S9old as above. 0 engine timers left in every case. | wdpatched.json, wdpatched.log |
| 2 | STOP-AND-REPORT (not fixed) | Cause above. Control (2ae2f520): A vs B 407 / 430 / 419 px at pins 1500 / 4200 / 24382 (m2probe.json, m2perturb.json); engine-free reproduction gives the same counts with no join; two identical no-join runs 304-326 px. Final file b4f4499a: see the latejoin row below. Phone not run for M2. | m2*.json |
| 2b | M2 still present on the final file (expected: not fixed) | latejoin on b4f4499a, desktop: B and C vs A 407 / 430 / 316 / 184 / 181 px at pins 1500 / 4200 / 9000 / 15000 / 24382, max 10 levels; D 0 px; engine state equal to A in all four variants; 0 page errors; 0 engine timers after settle. Same numbers as verify-r2 on 2ae2f520. | latejoin.json |
| 3a | PASS | Default URL, desktop and phone: 0 env requests (D1, D2, DB); D2, DB, EA vs D1 0 px at 4 pins each; must-fail control ?env=new 97 requests, 816,620 px (desktop) / 848,198 px (phone). | a1.json |
| 3b | PASS | Zone 1 with zone 2 at 404 (N) vs pinned v6 (A): desktop 0 px at 54 of 54 pins, phone fixed camera 0 px at 41 of 41. v6 vs v6 (A2) 0 px; HEAD engine (H) 0 px. Gate 1b (zone 2 present, outside its reach) desktop 5 px at 2 pins, max 1 level (same as verify-r2). Controls fire: desktop M (v6 + HALO_ALPHA .26) 619,295 px outside, 4,589 over 1 level; MB vs B 435,133 px in box. Phone M control 0 px (zone 1 halo not in that camera; same limitation as verify-r2). | g1-desktop.json, g1-phone2.json |
| 3c | PASS | Healthy load, both zones in (g1 arm B: zone1:true, zone2:true, desktop and phone). Non-finite canvas args: desktop 6,750,744 live + 7,149,186 swept calls, 0 bad; phone (5 cameras) 8,101,461 + 10,989,588, 0 bad; injected-NaN control caught 1 on both. 0 page errors. Reduced motion frames byte-equal, normal frames differ, desktop and phone. One console "Failed to load resource 404" on the first page of each g1 run and on the default URL D1 arm too (not an env request, not a page error). | a5nf.json, g1-*.json |
| 3d | PASS | Hostile spot check, 3 cases that escaped on 911f7ebe (idx-v01, lay-v05, mask-v01): 0 net requests outside assets/env-world/; the only flagged attempt is the host plate characterpacman/board-plate-XL.png (B.PLATE_SRC, the verifier's I6 exemption); 0 page errors, behaviour as expected, 2 pixel cases 0 px. | hostile.json, log-hostile-post.txt |
| 4 | PASS | `node --check js/envworld.js` = CHECK_OK (after the edit, and at the end). | END-HASHES.txt |
| 5 | PASS | see END-HASHES.txt | END-HASHES.txt |

## What failed first time
- The verifier's oldQuads hypothesis (first thing tested): refuted, 0 px when forced.
- m2bisect A vs B was 142 px where other runs gave 430 at the same pin. That is the same GPU variance, not a harness error; the bisect conclusion (only `plants` off gives 0) holds in that run.
- The CPU-raster candidate fix: stable, but 3,288 px off v6, so not shipped.
- The hostile harness reports "BAD out=1" for all 3 cases; the one URL is the host plate (verify-r2 I6). After the exemption (hostile-post.cjs, port changed to 5493) all 3 pass.
- Free memory was 6.1-9.3 GB before every browser job; no run failed under low memory.

## Not run
- The 7-minute real-window stall cases (excluded by the brief; the patched 4 s window suite ran instead).
- M2 on the phone (latejoin has no phone variant); the cause runs were desktop only.
- Perf of option (b); the full 106-case hostile matrix (3-case spot check only); the 66-case fault matrix; real devices; hidden-tab timers.
- No independent verifier (the brief forbids dispatching one).
