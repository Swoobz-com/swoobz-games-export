# VERIFY swoobah-man motion r2 delta (js/xlplay.js 9079abde) vs maker claims - round 2 (Verotty, fresh)

VERDICT: PASS - 0 BLOCKER, 0 MAJOR, 5 MINOR. Both round-1 MAJORs (layer flip, shadow in chase) are fixed on the 8 round-1 seeds; the maker's numbers do not all reproduce on 8 extra seeds (listed). The unasked see-through hold is deliberate, passes the owner's H2b floor, and costs thief ink at +240 ms (0.57-0.65 vs 0.75-0.88 in round 1).
Axes: Acceptance PASS | Regression PASS | Security PASS | Performance PASS (1 MINOR info).
Seeds M = 2,8,20,23,34,40,39,11 (the round-1 set). Seeds X = 4,5,6,7,9,10,12,13 (extra, my choice). Builds: after = W 9079abde, before = round 1 43f25df5, pre = bbf3eed0. Port 5861/5862/5863, all killed by PID.

## Point 1 - hash and delta: PASS
- md5 W/js/xlplay.js = 9079abde (gate log: 9079abdeb1cb725b9f77b7b79a201d57); r2/xlplay.pre-r2.js = 43f25df5.
- My diff (pre-r2 vs W) and the maker's xlplay.r2.diff: 11 hunks each, hunk text identical (headers ignored). 158 lines added, 50 removed.
- Only js/xlplay.js is newer than the pre-r2 copy anywhere in W (find -newer, output/ folders excluded).

## Point 2 - logic unchanged: PASS (two runs not made, see NOT MEASURED)
- Logic hash per frame, after vs before (round 1): desktop default dt 16.667 24,434/24,434; ?env=new 24,434/24,434; dt 8 47,418/47,418 (both pages); dt 33 13,948/13,948 (both pages); phone 24,442/24,442. Round lengths equal.
- After vs pre-round-1: desktop default and env at dt 16.667 24,434/24,434. Phone: all 21,242 live frames identical; the hashes diverge only from settle+42 frames (round-1 MINOR-4, after==before there, so nothing new).
- Controls: after-vs-after 24,434/24,434; must-fail (dt 16.7 vs 16.667, seeds 2,8,20) 0 of 8,422 frames identical, so the comparison can fail.
- Static: 0 added lines contain Math.random, Date.now, performance.now, setTimeout, setInterval, requestAnimationFrame or new Date; 0 added writes to play.*; 17 added writes go to the paint-only trail object (tr.*). Money files js/xlmath.js game.js round.js xlnet.js ui.js castsheet.js coinsheet.js lavatiles.js: git diff vs HEAD 7a6624fc with --ignore-cr-at-eol is empty (CRLF only). boardxl.js and xlmobile.js differ from HEAD (earlier uncommitted presentation work, not touched in round 2).

## Point 3 - the three round-2 claims (tools: tools/r2m.py on the verify-r1 readers; data/M2-*.r2.json, X-after-desktop-def.r2.json): PASS with MINORs
(a) Layer flip while ghost and thief overlap. M desktop default: after 60 flips, 0 while overlapping; before 62, 32 (claim 0, was 32: reproduced). Env page 0 of 28 flips (0 of 971 overlap frames, 0 striker-under-thief). Phone same as desktop. Seeds X: 1 of 78 flips overlaps (seed 4, round 0, ghost 3, k2760: a patrol ghost overlapping the thief 52 percent goes over him 57 percent at the first chase frame). Strip frames/after/D4-zflip-seed4-k2760.png and frames/before/ (same picture in round 1: the patrol-to-chase pose swap hides it). MINOR-1.
(b) Shadow off the logical cell outside strike travel and return. Patrol: 0.0000 over all frames. Chase, seeds M: after 5 frames above 0.014, max 0.6155 (one episode, round 2 ghost 3, k1878-1882, 187-253 ms after its previous strike end: 0.6155, 0.2802, 0.0212, 0.1593, 0.2691); before 800 frames, max 0.956. Claim of 5 frames reproduced; they are the tail of a return blend on an early re-chase plus the lunge start, which the maker's rule allows. Seeds X: 10 frames, max 1.847 cells (seed 10, ghost 3, k2987-2996, the re-chase begins 70 ms after the strike end; the shadow slides home at 0.33-0.49 cell per frame while the body moves 0.04-0.19). The round-1 build gives the same 1.863 on the same frames (data X10-before/after), so this is not a round-2 regression, but "5 frames" is not general. At that moment the ghost is at alpha 0.4-0.56, I could not see the shadow zip in the strip (D5). MINOR-2.
(c) Strike speed. Seeds M, contact frame to drawn arrival: 30/31 monotone (after) vs 6/31 (before). 0 dead stops (before 5). The one miss (round 5 ghost 0 k2115) steps 0.07 to 0.14 one frame after contact while following the moving thief, up-step 0.0705; claim 31/31 not reproduced strictly. Largest one-frame drop 0.507 (before 0.544) and it sits at arrival (speed 0.58 to 0.07 cells per frame with the ghost on the thief). Seeds X: 40/42, one dead-stop flag (seed 4 k1594, 0.018 step with the thief 0.27 cell away: a landing). dt 33: 12/15, up-steps at most 0.129 at the arrival-to-return hand-over; dt 8: 8/8. MINOR-3.
(d) Landing on the return. 30 landings: body step max 0.1008 cell, shadow excess max 0.0322 (before 58 landings, step max 0.669). Return: max step 0.244, max jerk 0.094 (round 1: 0.243 / 0.094). Env page identical (0.1008 / 0.0322). PASS.

## Point 4 - the see-through hold (ghostSeeAlpha, xlplay.js:7165, alpha applied in drawGhosts): PASS - deliberate, not a fault; thief ink is lower after the blow
- Frames: 1,205 of 97,736 ghost frames (1.23 percent) below alpha 1, min 0.4 (desktop and phone identical). 31 episodes, one per strike, each starting 133 ms after contact (strike +130 ms, 100 ms smooth ramp), 20-77 frames (333-1,283 ms, median 39), last faded frame up to 1,400 ms after contact. Seeds X: 1,797 of 455,012 frames (0.39 percent), 43 episodes.
- Who is faded: own_struck 94 frames, after the tik closed (no_tik) 1,106, own_chase 5, a second ghost striking (other_chase / other_struck) 0. Seeds X: own_chase 16, other 0. The alpha follows the overlap with the thief (centres within half the margin box = full 0.4), logic hash unchanged, so no gameplay fairness change.
- Fairness exception: a ghost that re-chases within about 250 ms of its blow starts at 0.4 and is whole 100 ms later. M seed 20, round 2, ghost 3: chase k1878, contact k1883, alpha 0.444 rising to 0.956 over the last five frames before the blow (1 of 31 strikes; X: 0 of 42, alpha 1.0 at every contact). MINOR-5.
- Dense frames (faded ghost overlapping another ghost or the warden by more than 5 percent): 20 frames in 1 episode (seed 2, ghost 1, k1528-1547), X 55 frames. Strips D2 (desktop 1600x900) and P2 (phone 390x844): smooth in and out, no pop, no flicker; reads as a translucent figure beside the thief and the warden. Deliberate, a little muddy.
- Thief readable (ink energy of his own pixels, same SETUP as the H2b gate, 3 seeds, data/hv-curve-*): at the blow +16/+48/+96/+144 ms r2 0.03-0.07 / 0.09-0.10 / 0.01-0.05 / 0.06-0.08; round 1 0.00-0.05 / 0.07-0.08 / 0.04-0.08 / 0.03-0.05. Hidden under the opaque striker in both builds: the wish "thief more visible at the blow" is not met. After: r2 +176 0.29-0.33, +192 0.42-0.45, +240 0.57-0.58, +320 0.62-0.64, +400 0.69-0.74, +480 0.89-0.94; round 1 +176 0.02-0.05, then a pop to 0.85-0.89 at +192, 0.84-0.88 at +240, 0.85-0.92 at +400. Env page +240: 0.57/0.58 (r2) vs 0.84/0.88 (r1).
- Strips D1/P1/D3: from +217 ms the orange hood and cyan lenses show through the ghost: readable, double-exposure look to about +450 ms. The drop is a real loss of thief ink (-0.27 at +240 on my probe), bought with the removal of the +192 ms pop. MINOR-4: owner should look at D1 and P1 once.

## Point 5 - gates on W 9079abde (logs in gate-logs/): PASS
- _qa-ghost-trace --build=W: 6/6 GREEN (gt.log). _qa-xl-play --core: 54 of 54 passed, 0 failed, 50.0 s (xp-core.log; the 1 console 404 is the favicon, same as before).
- _qa-hit-visible (H2b floor 0.50): 5 of 5 passed default (energy 0.650, count 760 of 931 own px = 0.816) and env (0.610, 761 of 893 = 0.852). Round 1 gave 0.756 and 0.750; the maker's 0.603 vs 0.757 is near my env number, my default run reads 0.650. The drop (-0.11 to -0.14 at the gate instant, -0.27 on my 3-seed probe) is a real loss of thief ink, still above the floor by 0.11-0.15.
- _qa-lavabounce: 5 assertions, 0 failed, GREEN (lb.log).
- _qa-warden-shadow: RED 3 of 5 (W1, W2, W4) default and env, identical to round 1: diff of all PASS/FAIL, band and energy lines between verify-r1/gate-logs/ws-{def,env}.log and verify-r2/gate-logs is empty. Unchanged, owner ruling on the sample instant still pending (round-1 finding, not re-opened). _qa-player-art not run, as instructed.

## Point 6 - performance, page weight, reduced motion: PASS
Real-time rounds on a 60 Hz grid, headless Chrome, builds alternated per cell, seed 11, 1,500 frames (logs/P*.log). cb = rAF callback ms p50 / p95; fps; dropped slots.
| cell | after (r2) | before (r1) |
|---|---|---|
| desktop 1x | 60.04, 2.5/4.0, 7 | 60.04, 3.1/4.2, 7 |
| desktop env 1x (3 runs) | 60.04, p95 5.7 / 4.8 / 4.9, 0 | 60.04, p95 4.6 / 4.6 / 5.5, 0 |
| phone 1x | 60.04, 1.8/2.4, 6 | 60.04, 1.9/2.4, 7 |
| phone 4x CPU, 3 runs + seed 40 | 59.45, 59.45, 59.24, 59.51; p95 11.8, 10.6, 11.9, 11.6 | 59.52, 59.44, 58.98, 59.04; p95 11.2, 11.8, 13.0, 12.2 |
| desktop 4x CPU (1 run) | 56.26, p95 16.6, 108 dropped | 42.30, p95 23.1, 655 dropped |
No regression: round 1 showed phone 4x 0.1-2.2 fps slower after; round 2 is level or faster in all four phone-4x cells. The desktop 4x gap is a single run in a build both fail to hold at 60 (unplayable at 4x in round 1 too), not claimed as a gain. Env 1x first run read +1.1 ms p95; two more alternating runs read +0.2 and -0.6, so noise.
- Page weight (CDP encodedDataLength, cache off, 0 non-local requests, only /favicon.ico 404): default 9,990,188 B (before 9,982,382, +7,806); ?env=new 10,395,602 B (before 10,387,796, +7,806); phone page same bytes. Cap 10,485,760: margin 495,572 / 90,158 B. The env page has 0.086 MiB left (INFO, carried from the handoff).
- Reduced motion (desktop, seeds 2,8,20,23, 12,572 frames each build): page errors only the same favicon 404 as before; ghost patrol shadow offset 0.0 over 48,222 frames; strikes 15/15 monotone, 0 dead stops; landing step max 0.096, return max step 0.211, 0 flips while overlapping (before: 16 of 30); the see-through hold still runs (15 episodes). Not measured on the phone page.

## FINDINGS (ranked)
No BLOCKER. No MAJOR.
- MINOR-1 xlplay.js:7154 (ghostOnTop: tr.top is true for the whole chase of the tik ghost; caller at 7576): the striker goes over the thief at the first chase frame even when it was under him a frame before. Seeds X seed 4 round 0 k2760: ghost 3 overlap 0.523 to 0.568, one flip in 78 (M: 0 in 60). Same picture in round 1; the pose swap hides it. Maker claim "0 flips while overlapping" holds on M only. Fix if wanted: start the top layer when the boxes are apart or fade it in.
- MINOR-2 xlplay.js:7094-7112 (the return blend keeps running while the same ghost chases again; shadow rides it at 7111): shadow up to 1.847 cells off the logical cell for 10 frames when a ghost re-chases 70 ms after its blow (seed 10, ghost 3, k2987-2996); same 1.863 in round 1; maker's "5 frames" holds only for M. Not seen as a zip in strip D5 (ghost at alpha 0.4-0.56).
- MINOR-3 strike monotone claim 31/31: 30/31 on M (round 5 ghost 0 k2115, up-step 0.0705 at contact+1, ghost following the moving thief), 40/42 on X, dt 33 12/15 (up to 0.129). No dead stop in mid-air.
- MINOR-4 see-through hold: thief ink 0.57-0.58 at +240 ms on my probe (0.84-0.88 in round 1), gate 0.650 / 0.610 vs 0.756 / 0.750; at the blow (+16 to +144 ms) 0.01-0.10, hidden, in both builds. Spec-conformant (floor 0.50) but visibly a double exposure to about +450 ms (frames/after/D1, P1, D3). Unasked addition: owner should look at D1 and P1 once. Alpha 0.4 at xlplay.js:7164 (GHOST_SEE_ALPHA) is the dial.
- MINOR-5 fairness: one striker in 31 (M seed 20 round 2 ghost 3, k1878-1883) lands at alpha 0.444 rising to 0.956 in its last five frames. X: 0 of 42.
- INFO page weight: env page margin to the 10 MiB cap is 90,158 B after +7,806 B; the next presentation round can break it.
- INFO carried, not re-opened: warden-shadow gate RED 3 of 5, identical to round 1; MINOR-4 of round 1 (phone page ticks 45-52 frames after settle).

## NOT MEASURED
- Logic hash after vs pre-round-1 at dt 8 and dt 33 (skipped to save the time budget; after vs round 1 is equal there and round 1 vs pre was equal in round 1). Phone page at dt 8/33 and reduced motion on the phone page.
- Real phone hardware, real GPU, Safari/WebKit; frame times are headless Chrome rAF callback time, not display latency. Desktop 4x is one run.
- The maker's 4,200-step trace was not re-run. Eye judgement of the translucent hold is mine from six strips only (D1-D5, P1, P2 viewed; no motion clip).
- Strikes by the second ghost while a first is faded: 0 observed, not forced.

## NEXT
Owner looks at frames/after/D1-strike-blow-to-400ms.png and P1 (+217 to +450 ms) and decides the see-through at alpha 0.4 stays, goes lighter (dial GHOST_SEE_ALPHA), or the thief is lifted over the striker after the blow; MINOR-1 to 3 and 5 can wait.

Files: tools/ (r2m.py, vstrip.mjs, vperf.mjs, hashcmp.py, hv-curve.mjs), data/ (*.r2.json, hv-curve-*, page-weight.jsonl, my.r2.diff), gate-logs/, frames/{after,before}/, logs/. Raw captures (about 1.2 GB) are in the session scratchpad, not copied.
