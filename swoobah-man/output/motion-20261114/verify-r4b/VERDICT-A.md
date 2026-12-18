# VERDICT-A round 4 part A (Jev d-20261120T061734-a4cc2e)
CA md5 as briefed. Ports: 5494 CA, 5496 BASE (5493 was held by another session).
OVERALL: FAIL by the brief rule (1 gate run red) and NOT PROVEN on parts of V1, V3, V4, V5, V6. No logic or money difference.
V1 data PASS, pixels PASS phone default, pixels NOT PROVEN on 3 cells | V2 PASS | V3 PASS live loop, stale paint part |
V4 magnitudes PASS, carry-over FAIL (minor), reduced motion NOT PROVEN | V5 PASS phone default | V6 part | V7 see below.
V7 FAIL (one red run). gt 6/6 GREEN md5 07caeeb0; hv-def 5/5 GREEN H2b PASS; hv-env 5/5 GREEN H2b PASS; lb 5/0 GREEN LB5 PASS; ws RED W1 W2 W4 only (W3 PASS, W5 INFO).
 xp-core 5 runs: 53/54, 54/54, 54/54, 54/54, 54/54. Run 1 FAIL 1c: ink rgb(159,84,72) dE00 17.0 vs floor 17. Runs 2-5 PASS 1c: dE00 17.3, 17.2, 17.5, 17.3.
 Run 1 ran while my own 4 browser jobs loaded the PC. No BASE rerun: new-vs-old NOT PROVEN.
 Money files CA = BASE = brief: xlmath bfa9be3d, xlround 974f4c02, round b39ecb7b (md5sum, my run).
V6 NOT PROVEN (table not built). Grep \bcn\b|cueN in js/xlplay.js: 15 hits, all writes, the getter (7756) and the key test 7780.
 Only reader of cues(): js/xlsfx.js:85. Fake vs real: counters first differ AT the reveal row in 12 of 12 pairs (see V1).
V3 envelope PASS. Real catch: dim 1 for 30 frames (500 ms) after the caught frame, exactly 0 at +52 frames (866.7 ms), stays 0.
 Fake: exactly 0 at the withdraw end (row 60 script A, row 84 script B), stays 0, lanternDim 0. Tool tools-a/v34.mjs on data-a/*.v1-*.json.
V4 catch punch PASS: 1.02000 on the caught frame, 1.01724, 1.01256 ... 1.00023 at +10 frames, exactly 1 at +11 (183 ms).
 View real vs fake differs only on rows 42-52 (desktop, 11 frames) and 42-53 (phone, 12 frames), then equal to the end.
V1 data channels PASS: 4 cells x 3 cases, 2 fake + 2 real runs each, 241 frames. Reveal row 38 (script A), 62 (script B).
 Control (fake vs fake, real vs real) 0 diffs in stage, t, punch, dim, flare, lanternDim, lighter-draw alphas, cues, view, paints.
 First fake-vs-real diff: cues at the reveal row; drawn lantern alphas, dim, lanternDim at reveal+1; view at the catch punch.
 Must-fail (fake, hunter.t + 1 ms after row 10): seen at row 11 in t, alphas, dim, lanternDim on 4 cells; in pixels on phone default.
V1 pixels phone default PASS: control 0 of 241 frames differ (5 of 5 pairs); fake vs real first differ at row 38 (A), 63 (B).
V1 pixels desktop default, desktop cave, phone cave NOT PROVEN: control fails (fake vs fake differs on up to 14 of 62 rows).
 Noise is two-state per frame. Only phone cave case c had rows (6, 25, 48) where both real runs differ from both fake runs.
 4 more runs (pe2): both states occur in fake and in real. Pooled 4 fake + 4 real: 23 noisy rows, 0 rows with disjoint sets.
 Files: data-a/{dd,de,pd,pe,pe2}.v1-*.json, logs-a/v1-vote.txt, v1-control.txt, v1-ctl3.txt; tools-a/vote.mjs, v8.mjs, cmp.mjs.
V2 PASS. Logic hash per frame CA = BASE: 0 diffs in 69,064 frames (4 cells x 8 seeds, full round + 60 frames, dt 16.667).
 Per cell: 2 rounds end in a catch (seeds 5, 7), 4 in a cash-out (17, 29, 31, 37), 2 not ended in 5000 frames (3, 13).
 Must-fail (thief prog + 1e-6 at frame 500): 4590 rows differ from row 470 on all 4 cells. Phone: page loop live, 1 paint per frame.
 0 page errors in 68 runs. Files: data-a/ca*.v2-*.json, ba*.v2-*.json, logs-a/v2-sum.txt, v2-mustfail.txt; tools-a/v2a.mjs.
V3 PLAY 5 frames after the catch, desktop, live loop, both pages: 0 paints between PLAY and the next update;
 first frame of the new round: dim 0, lanternDim 0, default-page lantern alpha 0.052 (dimmed: 0.021). PASS for the live loop.
 Pinned mode, default page: 2 paints after PLAY still draw the lantern at 0.4x (alpha 0.02 vs 0.05) while lanternDim() is 0.
 Its pixel visibility and fake-vs-real NOT PROVEN (my update(0) probe changed nothing; phone not run). logs-a/v3-stale.txt.
V4 strike punch (phone): 1.00835, peak 1.01199 at +1 frame, rest at +10. Cash-out punch: 1.01044, peak 1.01499, rest at +11.
 Phone view = BASE view x punch on every punch frame (0 bad of 34,532). After a settled round the next one starts at [1,0,0].
V4 FAIL (MINOR): PLAY 5 frames after a catch: the punch tail runs into the new round (1.0020, 1.0012, 1.0007, 1.0004, then 1).
 Phone: after a punch in play, camera y stays up to 0.5 px off BASE for about 20 more frames (seed 7 rows 1070-1090), then equal.
 177 such frames per phone cell. Desktop view cannot be compared (see F5). Reduced motion NOT PROVEN (not run).
V5 PASS on phone default, other cells NOT PROVEN. Cash frame: cue cashout +1, banner, flare 1 on the same frame.
 Flare 1 for 5 frames (83 ms, hold 80), then ((300-t)/220)^2, exactly 0 at +18 frames (300 ms). Game clock keeps running.
 Stake 100.00 vs 1.00 vs 10.00 (seed 17, cash after 1 dot, 851 frames): 0 diffs in pixels, punch, flare, dim, cues, view,
 lantern alphas, paints; sound play log equal; logic hash differs on 851 of 851 (the stake did change). logs-a/v5-stake.txt.
 Cash after 1, 10, 25, 50 dots: punch and flare rows equal to 13 digits (last digits follow the clock). logs-a/v5-cash.txt.
V7 weight PASS: ?env=new 10,384,355 B in 238 requests (desktop = phone), 101,405 B under the cap. Default page 9,997,660 B.
 Counter: body bytes served by vserve4.mjs (no headers), read by weight4.mjs. logs-a/weight.txt.
V6 part PASS: 32 rounds, always 12 counters, 0 decreases. Rises only in runup or game, or in settled while the warden
 plays (step in approach or withdraw, search in search, lunge in lunge, caught in caught) and cashout on the banner frame.
 Fake and real approach both get 1 dot and 2 steps (100 fake, 8 real). Frozen view and pixel-frame table NOT PROVEN. v6-cue.txt.
## Findings (ranked)
F1 BLOCKER by the brief rule, weak evidence: _qa-xl-play --core check 1c red in 1 of 5 runs under my own load
 (dE00 17.0 vs floor 17; green runs sit at 17.2 to 17.5, margin 0.5 at most). No BASE control. Quiet rerun: see line Q.
F2 MAJOR (proof gap, no defect found): V1 canvas pixels unproven on 3 of 4 cells; the source of the frame noise is not found.
F3 MINOR js/boardxl.js:258-270: a punch still running at PLAY is not reset; its tail shows in the new round (up to 0.2%, 4 frames).
F4 MINOR js/boardxl.js:258-270: phone camera y is up to 0.5 px off for about 20 frames after a punch ended (177 frames per cell).
F5 MINOR boardxl.html:233/238: at 1280x720 the desktop board is 2.12% smaller than BASE on every frame (scale 0.36105 vs 0.36887,
 x 127 vs 116, constant ratio). Likely the new SOUND button or the longer key legend; cause not isolated. Phone: no shift.
F6 MINOR js/boardxl.js:1252: stale lantern dim (0.4x) in 2 paints after PLAY, seen only with drift pinned and manual stepping.
F7 INFO: in a real-catch round the phase is settled from the first approach frame (seed 5 row 1503); a fake stays game.
 The HUD masks it with busy() (boardxl.html:491). Same in BASE. HUD and multiplier parity in that window: not measured here.
F8 INFO: the one 404 on load is the favicon (gate check 9f). V1 used forced wardens outside a live round.
## Not checked
V4 and V5 with prefers-reduced-motion; catch punch at two stakes; stake runs on desktop and cave; V6 frozen view and pixel table;
V3 stale paint on phone and in pixels; V1 inside a live round; gates on BASE; frame times (shared PC); sound and HUD (part B).
Reused: vserve4.mjs (static server + byte counter), my1page.js (logic state string), alive/lib.mjs INSTALL (bot), weight4.mjs.
Gate output went into the scratch gate root r4c/gate/output/xlplay. A wrong-folder mkdir of 3 empty dirs was removed again.
Q: quiet rerun of --core, 5 runs: 54/54 each, 1c PASS at dE00 17.5, 17.2, 17.5, 17.3, 17.5. Total 9 of 10 runs green.
 Logs: logs-a/xp-core.N.log (quiet), logs-a/xpL.N.log (first series, run 1 red), gates.out, gates2.out.
