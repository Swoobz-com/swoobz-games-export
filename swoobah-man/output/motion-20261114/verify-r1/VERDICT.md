# VERIFY Swoobah Man motion r1 (presentation only) - Verotty round 1, 2026-11-15

VERDICT: FAIL - 0 BLOCKER, 3 MAJOR, 4 MINOR. Money, RNG, logic and request surface are clean. The motion work does what it set out to do. Three things must be fixed or ruled on before it ships.

Axes: A Acceptance FAIL (2 MAJOR) | B Regression FAIL (1 MAJOR, gate artefact, one-line gate fix) | C Security PASS | D Performance PASS (1 MINOR).

Artifact: W = C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man (3 files). Baseline: the maker's `r1/*.pre.js` served from my own port 5852 (override server, no revert of W); after = W served on 5851. Spec: the maker's BUILD-LOG claims plus the owner brief. All numbers below were produced by my own runs under `verify-r1/`.

Method notes (harness, so you can trust or redo the numbers)
- Synthetic runs use a virtual 60 Hz clock (dt 16.667, also 8 and 33 on desktop), 8 seeds (2,8,20,23,34,40,39,11), 24,434 frames per page. Frames are captured per painted sprite box and shadow ellipse with the canvas transform applied (hook in `tools/vlib.js`).
- The phone page keeps its OWN rAF loop alive (xlmobile `animating()`), and that loop calls `P.update` with real dt. My first phone runs were therefore non-deterministic (control after-vs-after differed) and the first phone metrics were invalid. I fixed my harness (phone runs drive the page's own tick on the virtual clock, `V.loopMode`), then re-proved determinism: after-vs-after phone control 24,442 of 24,442 frames equal. The old phone numbers were discarded. This was my fault, not the maker's.
- Hash scope: every numeric/string field of `play`, each ghost, tik, hunter, eaten mask (count + hash), meterBps, all roundState scalars, phase. Excluded and reported: `facing`, `artFrame`, `artRise` (written by the paint code, read only by the paint code, xlplay.js:5913, 5938-5943, 7657-7658).
- Must-fail control: the same build at dt 16.7 vs 16.667 shares 0 of 8,422 frames, so the hash is sensitive.

## A  Acceptance - FAIL
A1 PASS  Files: xlplay 43f25df5 (pre bbf3eed0), xlmobile 33d6eafb (pre 17987e3b), boardxl 36f3ddd4 (pre ed010751). Regenerated `diff -u pre now` +/- lines are byte-identical to the stored `*.r1.diff` for all three (md5 c04e1e61 / cb5ef656 / e5d3df91). `find` for files in W newer than the pre snapshot (excluding assets, .git, output) returns only those three. Money files js/xlmath.js, xlround.js, round.js, xlnet.js: `git diff --stat HEAD` empty (also with --ignore-cr-at-eol).
A2 PASS  Logic identical before vs after. Desktop, both pages (boardxl.html and ?env=new): dt 16.667 24,434/24,434 (v1 and v2 hash), dt 8 47,418/47,418, dt 33 13,948/13,948, round lengths equal. Phone: all 21,242 round-live frames (up to settle) identical, phone after-vs-after control 24,442/24,442. Phone seeds 2,23,34,40,39,11 differ only from exactly settle+42 frames: the after build's page loop ticks 45-52 frames after settle (before: 42) because the camera spring settles later, which advances post-round idle ghost state by a few frames. Round state, eaten mask, meter equal until then. Reduced motion (desktop, 4 seeds): 12,572/12,572. Diff has no Math.random, Date.now, eval, fetch or new timers; the only added clock read is the camera's `wallClock()` fallback (xlmobile.js:161, presentation). Contact instant and catch instant: part of the hashed state (strikeAtMs, hitAtMs, hunter stage/t), equal. NOT re-run: the maker's 4200-step trace (ghost-trace gate 6/6 stands in, see B).

A3 drawn positions (desktop 1600x900 / phone 390x844, 60 Hz virtual, 8 seeds; cells per frame; files `data/M-{after,before}-{desktop,phone}-def.metrics.json`)
- Ghost patrol/turn step: max 0.117 (before 0.465, 410-457 frames above 0.25 cell, now 0). PASS.
- Strike (31 strikes): max step 0.641 (before 1.888). Chase-to-strike step never above 0.70 (sprint 0.72). Continuous, no frame jumps. Frames above 0.25 from contact: median 2, max 8. NOT monotone: 16 of 31 strikes re-accelerate by more than 0.05 after contact+1 (spring overshoot or the moving thief). One strike stops dead at contact (step 0.575 to 0.031 in one frame, largest single-frame change 0.544). MINOR-1.
- Return (31): max step 0.243 desktop, 0.242 phone (before 2.925); max single-frame change 0.094 (before 2.837). Claim 0.24 confirmed. PASS.
- Warden fade: 47 of 47 episodes ramp in over 11 frames from alpha 0 (0, 0.027, 0.1, ... 0.999) and out over 11 frames to 0; scale ramp present; shadow alpha equals body alpha in 47/47. Before: alpha 1 on frame 1. Alpha at the first caught frame: 1.0 in 8/8; approach lasts 620-682 ms against a 170 ms fade, so a half-faded warden cannot catch. PASS.
- Tunnel (35 wrap frames): 2 copies per frame (before 1). Foot/shadow distance to the copy's own mouth max 0.985 cell (before 0.963); box centre 1.87 (includes the sprite lift of about 0.7; the maker's 1.20 is a foot number). PASS. Strip `frames/after/S5-tunnel.png`: two clipped copies, no pop.
- Thief turn: rotation per frame max 3.59 deg (before 6.17); at turns p95 1.1 deg (before 5.0); box step unchanged (max 0.457). PASS. (Phone shows 5.0 deg on round-start frame 1 only: my clock pin vs the lean memo, harness artefact.)
- Phone camera, frames with the thief moving and a camera step of exactly 0 px: synthetic 0.73 % (134 of 18,364; 129 of them with the focus clamped at the plate edge, free frames 0.07 %), live rAF on a 60 Hz grid 0.58 % (22 of 3,816, 2 seeds). Before: 21.86 % / 22.12 %. Target under 2 %: PASS. The maker's 0.18 % does not reproduce (mine is higher, still under target). Camera step max 9.9 px (before 21). Thief left the canvas in 6 frames (before 4), min x margin -50 px (before -69), all on tunnel wraps: INFO.
A4 FAIL  Shadow rule. Thief, patrol ghosts, warden: offset from the logical cell 0.0000 in all frames (PASS). Ghost in CHASE (before contact): max 0.956 cell, p95 0.62, 374 of 1,429 frames above 0.25, all 31 episodes affected, up to 14 consecutive frames (233 ms) above 0.25 and 29 frames (483 ms) above 0.014. Before: 0.0. Reduced motion is worse (1.128). The BUILD-LOG discloses strike and return only. Strike: max 3.10 cells, 183 ms (unchanged from before, 3.03). Return: max 3.19 cells, up to 38 frames (633 ms) above 0.014 (before 0.0), as disclosed. MAJOR-2.
A5 PASS  prefers-reduced-motion (desktop, 4 seeds, `data/R-*-rm.metrics.json`): positions continuous (ghost max step 0.69 chase, 0.679 strike, 0.211 return; patrol 0.117), thief shadow offset 0.0, warden ramps present, page errors: only the same favicon 404 as before.
A6 FAIL  Strips (`frames/after/S1..S7*.png`, before in `frames/before/`). Strike, return, warden spawn, withdraw, tunnel and turn have no ghosting or double image. One defect: at the strike end (183 ms after contact) the ghost is drawn fully over the thief in k1338 and gone behind him in k1339, then slides out from under him. This is the layer pop (MAJOR-1).

## B  Regression - FAIL (one red gate, shown below to be a gate artefact)
Gates run from my scratch root against W (logs in `gate-logs/`):
- `_qa-ghost-trace --build=W`: 6/6 GREEN, tested md5 43f25df5 (`gt.log`).
- `_qa-xl-play --core`: 54 passed, 0 failed (`xp-core.log`). My first run failed 9f only because my scratch root lacked two asset files; fixed and re-run (`xp-core.run1-missing-assets.log` kept).
- `_qa-hit-visible`: 5 of 5 GREEN default and env (`hv-def.log`, `hv-env.log`), H2b 0.756 / 0.750.
- `_qa-lavabounce`: 5 assertions, 0 failed, LB5 0.68 against the 0.60 floor (`lb.log`).
- `_qa-warden-shadow`: RED 3 of 5 on the after build, default and env (`ws-def.log`, `ws-env.log`). The pre-edit build is GREEN 5/5 with W4 24.0 % (`wsab-gate-BEFORE-*.log`).
  Decision: GATE ARTEFACT, not a defect. The gate samples the first L/R tick at h.t = 16 ms, where the new spawn fade has alpha smooth01(16/170) = 0.025, so the shadow is invisible by design. The same gate sampled at h.t >= 170 reads 15.3 % on BOTH builds (`wsab-probe-BEFORE-*.log`, `wsab-probe-AFTER-*.log`), so the shadow at full alpha is unchanged.
  Honest fix: move the gate's sample instant to after the fade (h.t >= 170; a one-line change at `_qa-warden-shadow.mjs:330`, the condition `want < 0 && ...` gains `&& P.__hunter().t >= 170`; the maker's probe copy `r1/measure/ws-probe.mjs:331` is exactly that line, and `diff --strip-trailing-cr` shows no other difference). It is a floor gate, so the owner rules; do not drop the spawn fade to satisfy the gate. Until the gate edit lands the ship gate is red. MAJOR-3.
- Default page: logic identical, globals identical, +19,605 B, one unintended visible change (MAJOR-1).

## C  Security - PASS
- Added lines (xlplay 281, xlmobile 53, boardxl 5): no Math.random, eval, new Function, fetch, XMLHttpRequest, dynamic import, storage, WebSocket or script injection. One clock read added: `wallClock()` fallback for the camera dt (xlmobile.js:161, presentation only; the removed code had the same kind of read).
- Requests: 0 non-local on both builds and both pages; request counts identical (305 default, 402 env); only failure is /favicon.ico 404 on both builds.
- Window globals: 1,259 (default) and 1,261 (env), identical sets before/after (`data/globals.json`).
- Money files identical to HEAD; no path input; no new dependency.

## D  Performance - PASS (1 MINOR). Real-time rounds on a 60 Hz grid, seed 11, run alone; `data/P-*.json`, `P2-*`, `P3-*`
| cell | fps after / before | rAF cb p95 ms | cb max ms | dropped slots |
| desktop 1x | 60.0 / 60.0 | 5.00 / 5.20 | 15.9 / 13.3 | 6 / 6 |
| desktop ?env=new 1x | 60.0 / 60.0 | 6.70 / 6.80 | 15.4 / 15.9 | 0 / 0 |
| desktop 4x CPU | 28.7 / 29.1 | 39.0 / 36.4 | 78.7 / 123.8 | 1675 / 1617 |
| phone 1x | 60.0 / 59.9 | 2.50 / 2.70 | 12.4 / 14.6 | 7 / 10 |
| phone 4x, 3 runs | 58.2, 57.8, 57.9 / 59.5, 59.1, 58.0 | 13.9, 14.5, 14.4 / 11.9, 12.3, 14.2 | 79.1, 66.4, 61.6 / 62.9, 52.4, 69.7 | 55, 68, 64 / 19, 33, 61 |
| phone 4x, seed 40 | 56.6 / 58.8 | 15.3 / 12.3 | 80.6 / 80.7 | 152 / 55 |
Desktop shows no regression. Phone at 1x shows none. Phone at 4x CPU is 0.1-2.2 fps and 0.2-3.0 ms p95 slower after (both builds stay at or above 56 fps); desktop at 4x is unplayable in both builds (pre-existing). Page weight, cold, cache off: default 9,982,382 B (before 9,962,777, +19,605; cap 10,485,760; margin 503,378); ?env=new 10,387,796 B (before 10,368,191; margin 97,964, was 117,569) (`data/page-weight.jsonl`). Reduced-motion branches exist (`prefersReducedMotionXL` in playerTurnLean, tikPounce, coil); no new media.

## FINDINGS (ranked)
No BLOCKER: money files identical to HEAD, hashes equal, no new request or secret.

MAJOR-1 Layer pop at strike end (new visible defect; the default page and ?env=new both). `js/xlplay.js:7477` picks the draw layer by `play.tik.ghost === i`, and the order at `xlplay.js:7605-7628` draws 'idle' under the thief and 'strike' over him. When the strike ends the ghost leaves the strike layer while the RETURN blend still has it on top of the thief: fully over him in k1338, behind him in k1339 (`frames/after/S2-return.png`, seed 2; before-build strip `frames/before/S2-return.png` shows no pop because the ghost teleported away). Fix: keep the ghost on the 'strike' layer until the RETURN blend has carried it clear of the thief's sprite box (or until its offset from the thief exceeds about one cell), then switch.
MAJOR-2 The ghost's shadow leaves the ghost during the chase (the owner's one shadow rule). `xlplay.js:7016` sets `oc = cc` (the lagging chase point) and `xlplay.js:7074` places the shadow at the drawn point `fxy` derived from it: 374 of 1,429 chase frames more than 0.25 cell from the logical cell, max 0.956 cell (before 0.0), all 31 episodes, up to 233 ms; reduced motion 1.128. Strike (max 3.10, unchanged from 3.03 before) and return (max 3.19, was 0.0) are disclosed in BUILD-LOG, the chase case is not. Fix: draw the shadow at the logical chase point for chase, and let the body lag above it; or ask the owner to rule on a stated tolerance in cells. Data `data/M-after-desktop-def.metrics.json`, `data/R-after-desktop-def-rm.metrics.json`.
MAJOR-3 `_qa-warden-shadow` is RED on the after build (3 of 5, default and env); the ship gate cannot go green as shipped. Decided above as a gate sampling artefact (before GREEN 5/5 W4 24.0 %, both builds 15.3 % at h.t >= 170). Fix is the one-line gate change at `_qa-warden-shadow.mjs:330`, which needs the owner's ruling because it edits a floor gate. I did not edit it.
MINOR-1 Strike is not monotone: 16 of 31 strikes re-accelerate by more than 0.05 cell after contact+1 and one stops dead (step 0.575 to 0.031 in a frame, change 0.544). `tikPounce` damped spring, `xlplay.js` ~6951; `data/M-after-desktop-def.metrics.json`.
MINOR-2 Phone at 4x CPU is 0.1-2.2 fps and 0.2-3.0 ms p95 slower after, in 4 of 4 seeds/runs (`data/P-*`, `P2-*`, `P3-*`). Suspect, not proven: `tikRemaining` rebuilds a BFS (`laneDistances`, Int16Array plus pair arrays) on every thief cell change (`xlplay.js:6977-6983`, laneDistances 6738), plus the extra tunnel copy. No profile run (see NOT MEASURED). Both builds stay at or above 56 fps.
MINOR-3 Margin under the 10 MiB cap on `?env=new` fell from 117,569 to 97,964 B (`data/page-weight.jsonl`). The default page has 503,378 B. Zones 3-9 will not fit either way; the owner already has this decision open. Also the BUILD-LOG camera claim 0.18 % does not reproduce (mine 0.58 % live, 0.73 % synthetic, both under the 2 % target).
MINOR-4 The phone page loop now ticks 45-52 frames after settle (before 42) because the camera spring settles later (page tick in `boardxl.html` ~311-333; camera in `js/xlmobile.js`). Presentation therefore changes how many post-round `P.update` calls run; round state, eaten mask and meter stay equal, only post-round idle ghost state moves. Fix: end the loop on `M.animating()` of the board only, or accept and note it.
INFO Thief off-canvas on 6 frames (before 4), all on tunnel wraps, min margin -50 px (before -69). Desktop 4x CPU is unplayable in both builds.

## NOT MEASURED
- Real phone hardware, real GPU, Safari/WebKit; only headless Chrome with a 4x CPU throttle. Frame times are rAF callback time on a 60 Hz grid, not display-to-display latency.
- No CPU profile or GC trace, so MINOR-2's cause is unproven.
- The maker's 4200-step trace not re-run (ghost-trace 6/6 stands in).
- Reduced motion only on desktop, 4 seeds; not on the phone page.
- dt 8 and 33 only on desktop, not on the phone page (its loop uses real dt, driven at 16.667 virtual).
- Not run: `_qa-player-art` (forbidden by the brief). Full strips for all 8 seeds not viewed; one seed per strip.
- Owner judgement of "smooth" and "alive" by eye: not claimed; numbers and strips only.
- The env page `?env=new` motion metrics beyond logic hash, gates and perf (one seed, 1x).
