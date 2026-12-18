# VERDICT-C round 4 part C (Jev d-20261120T084936-f2ffc6)
CA md5 as briefed (my md5sum: boardxl.html 7dfc2d7b, boardxl.js 6be08aa2, xlplay.js b320eeed, xlsfx.js 6dcfebed, envworld.js c39f2377,
xlmobile.js 33d6eafb; money files xlmath bfa9be3d, xlround 974f4c02, round b39ecb7b). Ports 5494 (CA, PID 38924) and 5496 (BASE, PID 35392).
Harness: tools/ (vlib.js + vrun.mjs = r4e copies, patched by me: ports, 1280x720, outcome, mutation hook, per-frame imp/cues; pg.js + rec.js + probe.mjs = mine).

## Settled lines (appended as they settle)
C4 PASS. 1280x720 and 1920x1080, default and ?env=new, real timers, drift pinned to 0, 2 repaints (logs/c4.log, data/c4.json):
 view CA == BASE exactly: 1280: [117,0,0.3684895833333333,1014.0833333333333,566]; 1920: [114,0,0.6028645833333334,1659.0833333333335,926];
 canvas 1248x566 / 1888x926 and canvas rect [16,56.375,w,h] equal; every element box with an id equal except #sfxbtn (absent in BASE).
 The control that can fail is the same script on the pre-4e build (r4e/before), see C4-control below if run.
C8a PASS (frozen view). logs/c8.log, both pages, strict mode: P.cues() is frozen, non-extensible, same object every call; c.dot=99, c.commit=-1,
 defineProperty (value and getter), delete c.dot, add c.extra, setPrototypeOf all threw TypeError; JSON of the view and the key list unchanged after.
 Each key is a getter-only accessor, configurable:false.
C1 (desktop cells so far) per-frame logic hash CA == BASE: desktop def 62144 of 62144 frames identical, desktop env 62144 of 62144 (8 seeds 5,7,17,29,31,37,2,8,
 dt 16.667, the page paint loop driven via V.fire, hash = every non-paint key of play + roundState + ghosts + warden, tools/vlib.js logicStr; logs/c1plain, tools/c1cmp.py).
 Rounds in this series: 5 ended in a catch (seeds 7,17,29,2,8), 0 cash-out, 3 not ended in 16000 frames (5,31,37). Outcome records equal CA/BASE per seed.
 Cash-outs and the punch-on variant: see the C3 traces (6 seeds, punch always on, cash flag; logic hash equal on every compared frame).
C1 must-fail control: CA seed 5 with thief prog + 1e-6 injected at frame 500 vs BASE: 15500 of 16000 frames differ, first at 500 (logs/c1ctl.out);
 the same seed unmutated: 0 frames differ.
C3 PASS (cash/strike series, 6 seeds 5,7,17,29,31,37, punch always on via B.__punchAlways, rsz, page loop, view = B.view after the paint at full precision, tools/c3cmp.py,
 logs/c3cmp-cash.txt). CA vs BASE, frames compared / punch==1 frames with view != BASE / punch>1 frames with scale != BASE*punch:
 desktop def 4596 / 0 (max abs 0) / 0 (max rel 0); desktop env 4596 / 0 / 0; phone def 4596 / 0 / 0; phone env 3817 compared, 779 not compared after a logic split / 0 / 0.
 The phone env split is the known harness artefact, not CA: seed idx 4 starts with clock 3000 vs 3050 at frame 0; CA2 (re-run) vs BASE has 0 splits and 0 view diffs,
 BASE2 vs BASE splits on seeds idx 1 and 3 the same way, CA2 vs CA on idx 4 (logs/split*.txt, tools/split.py).
 Peaks seen on a frame: strike 1.01199, cash-out 1.01499 (catch peak: see the catch series below). Every kick is a pure scale factor on BASE exactly.
 Logic hash per frame with the punch drawn: equal on every compared frame (this is the punch-on variant of C1: 4596+4596+4596+3817 frames, 6 cash-outs per cell).
C6 data channels PASS desktop, default and ?env=new, scripts A and B (tools/probe.mjs e4 + tools/e4an.mjs, logs/e4an-ca.txt, data/probe-ca-e4.json). 160 rows each,
 5 runs per cell (fake x2, real x2, fake with +1 ms warden time at row 11). Channels: stage, warden t, punch, dim, flare, lanternDim(), view, 12 cue counters,
 lighter-draw alphas, lantern factor (default page). Fake vs real: no channel differs before the reveal row (A: 38, B: 62); first diffs: cues at the reveal row,
 dim, lanternDim, lighter alphas at reveal+1, punch at the catch (A: row 42). Same-run controls (fake0/fake1, real0/real1): 0 differing channels, all four cells.
 Must-fail: +1 ms on the warden clock shows in t, dim, lanternDim, lighter alphas at row 11 on all four cells. Flare stays 0 in these runs (no cash-out in a fake/real pair).
 Canvas pixels: default page control 0 differing frames (fake0/fake1 0, real0/real1 0 of 161): fake vs real first differ at the reveal row (38 / 62), equal before = PASS.
 ?env=new: control fails (fake0/fake1 1 frame, real0/real1 4 (A); 1 and 3 (B)), so pixels on the env page are NOT PROVEN (not pursued, per the brief).
C7 PASS (CA, desktop default, seeds 5,7,17,29,31,37, same seeds with and without emulated prefers-reduced-motion; tools/c7an.py, logs/c7-desktop-def.txt):
 normal: 110 frames with punch>1, max 1.014993; reduced: 0 frames with punch>1, max exactly 1.0.
 Cash-out hold: thief sheet source-x on the 14 frames from the cash frame, normal [0,0,0,0,0,0,0,0,128,128,256,...], reduced [0,0,0,128,128,256,256,256,384,...]
 (seed idx 0 and 1 the same): the hold is gone, the clip starts 5 frames earlier. Flare and warden dim are NOT gated by reduced motion: flare>0 on 108 frames, max 1,
 and warden dim max 1 in BOTH modes (opacity ramps 300 ms / 240 ms / 360 ms, no movement; xlplay.js:7770 gates only the punch, :5685 only the hold).
C1 phones (logs/c1cmp.txt, tools/c1cmp.py): phone env 62138 of 62138 frames identical. Phone def 59612 of 62138 identical: the whole of ONE seed (seed 2, the 7th round in that page, 2529 vs 2526 frames,
 first diff at frame 0 of the round, i.e. before any logic of that round ran) differs; the other 7 seeds are identical. Re-run of seeds 2,8 alone on both builds (logs/c1re.out): 0 of 2529 and 0 of 3361 frames differ.
 Same artefact BASE vs BASE (data/c3 base2 vs base, phone env: round start clock 3000 vs 3050, seeds idx 1 and 3 split at frame 0, settled 858 vs 861) and CA vs CA; CA2 vs BASE on the same cell: 0 splits.
 So: harness start-clock artefact (page loop on the phone page, __pinClock vs a real-time tick), not a CA difference; strictly, the seed-2 phone def round in the K series was NOT identical
 and its identity rests on the re-run, so I call C1 PASS (with this caveat). Totals: 246038 of 248564 frames identical over the 4 cells (all 2526 differing frames are that one round).
 Rounds ended: catch 5 per cell (seeds 7,17,29,2,8), cash-out 0, 3 not ended in 16000 frames per cell; cash-outs: 6 per cell in the C3 series (cash flag), where the hash is equal too.
 Money files: md5sum xlmath bfa9be3d, xlround 974f4c02, round b39ecb7b in CA (and equal to BASE per the maker log; I did not md5 BASE separately beyond the brief values).
C9 so far (CA, gate root = scratchpad r4c/gate, md5 root xlplay b320eeed boardxl.js 6be08aa2 page 7dfc2d7b, logs/gates/*.log, logs/gates.out):
 _qa-ghost-trace 6/6 GREEN (--build CA, md5 b320eeed); _qa-hit-visible default 5 of 5 GREEN, ?env=new 5 of 5 GREEN (served xlplay md5 b320eee); _qa-lavabounce 5 assertions 0 failed GREEN (CAM_PORT 5494);
 _qa-warden-shadow RED 3 failed = W1 W2 W4 only (W3 PASS, W5 INFO, W6 PASS), as allowed. xl-play --core x3: see the lines after this block.
C2 PASS on CA (tools/probe.mjs e1, logs/probe-ca-e1.log, data/probe-ca-e1.json; my own probe, desktop 1280x720, virtual rAF and clock, seeded crypto, real Buster script A,
 PLAY clicked 1, 5, 10, 25 frames after the caught frame, then 30 frames; 'l' = live loop with live drift and no punchAlways, 'p' = drift pinned + manual stepping + punchAlways
 + an immediate P.repaint() right after PLAY = a paint between the commit and the next update). 16 scenarios (2 pages x 4 delays x 2 modes):
 paints of the new round 30 (live) / 33 (pinned) in each; punch (P.__imp()[0]) != 1: 0 in all 16; drawn view scale vs the unpunched scale (recomputed from the canvas and
 B.camDriftZoom) != 1: 0 in all 16; pinned: view x, y, scale identical to the first paint of the run on every new-round paint. First new-round paint: punch 1, k 1, phase runup.
 The probe sees a punch: old-round paints with punch != 1 = 2 / 6 / 11 / 11 for PLAY after 1 / 5 / 10 / 25 frames (the 10-frame case presses PLAY while the tail is still 1.00023).
 Pre-4e must-fail control: see the C2 control line below.
C5 PASS on CA for lantern (both pages): new-round paints with P.lanternDim() != 0: 0 in all 16. Default page: lantern factor drawn (alpha / B.lanternAlpha(t,p), 14 lanterns, B.draw hook)
 is 0.4000 min in the old round (44-48 measurable paints, the detector sees the dim) and 1.0000 on every measurable new-round paint (16-23 paints), also with PLAY in the catch hold
 (1, 5, 10, 25 frames; the hold is 30 frames). ?env=new (tools/lenv.mjs, data/probe-ca2-e1.json, drawn alpha of the lantern sprites at envworld.js:1992 by call stack):
 mean alpha 0.0414 / 0.0400 in the 4 steps before PLAY (dimmed), 0.1031 / 0.1000 on the first new-round step and every later step, all delays, live and pinned.
 fx.dimPath (boardxl.js:1026, imp.d * 0.5, NOT guarded): in the live loop 0 new-round paints carry it (8 scenarios); with manual stepping (pinned + repaint after PLAY) 3 paints of the new round read
 imp.d = 1 with no warden on the board (path lights drawn at x0.5 until the next P.update), same on both pages and every delay. It is the same source for fake and real: imp.d is
 a function of stage and warden time only, equal until the reveal (C6), and a fake never commits, so only a real catch can leave it >0 at a commit. Not seen in the live loop.

## Late lines (settled after the above)
C9 xl-play --core x3 GREEN: runs 1, 2, 3 each "54 of 54 assertions ran, 54 passed, 0 failed" (47.1 s, 47.3 s, 46.4 s, exit 0), 1c each
 "PASS 1c THE HUNTER is visible on the board, ink rgb(160,84,72) vs board rgb(109,46,59), contrast 1.84:1, covers 95.1% of its 628px footprint" (logs/gates/xp.1-3.log, logs/gates.out).
 No void run (every run had the assertion count). 1c margin is thin: known red on BASE too.
C3 catch series PASS (logs/c3cmp-catch.txt, tools/c3cmp.py data/c3 catchca catchbase, 3 seeds, punch always on): CA vs BASE on 4 cells (desktop def/env, phone def/env), 4321 of 4321 frames
 compared each, 0 logic splits, punch==1 frames with view != BASE 0 (max abs 0), punch>1 frames (107-108 per cell) with scale != BASE x punch 0 (max rel 0).
 Kicks seen per cell: strike 7, cash 0 (cash is in the earlier series), catch 2. Catch peak 1.02 (tools/peak.mjs: max punch 1.02, decaying 1.02 1.01724 1.01256 ... 1.00023).
 Peaks overall: strike 1.01199, catch 1.02000, cash-out 1.01499, as briefed (1.012 / 1.02 / 1.015).
Pre-4e must-fail controls (CA + r4e/before swapped onto port 5496, tools/ctl.sh, logs/ctl.out):
 C2 control: tools/probe.mjs e1 default page on the pre-4e files: punch != 1 on new-round paints in 5 of 8 scenarios (PLAY after 1 frame: 9 live / 12 pinned paints, 5 frames: 5 / 8,
 10 frames pinned: 3, values 1.0033 and 1.00023; 10 live, 25 live and 25 pinned: 0), logs/probe-before-e1.log, logs/ctl-c2.txt. The same probe on CA: 0 in all 16. The probe CAN detect a carried punch.
 C4 control: same c4 script, CA vs pre-4e: 1280x720 view [117,0,0.36849,..,566] vs [128,0,0.36068,..,554], canvas 1248x566 vs 1248x554, stage and screen boxes differ (logs/c4-before.log);
 1920x1080 equal in both (so the 4e fix is a 1280 fix). Control fails where it should.
 C3 control (phone default, 6 seeds, cash series, CA vs pre-4e): punch==1 frames with view != other build 53 (max abs 24.4 px), punch>1 frames with scale != other x punch 70 (max rel 0.015),
 2895 frames compared, 1701 skipped after a logic split (start-clock artefact, tools/split.py) (logs/c3cmp-oldctl.txt). The comparator CAN fail.
 Not run on the pre-4e files: C5 (lantern), the env page, desktop C3. The C5 dimPath source is read from code, not controlled.
Servers: PIDs 29496 (5496, the ctl one), 38924 (5494) killed. BASE server PID 35392 was replaced by ctl.sh and died with it. Nothing of mine remains on 5494 or 5496. 5470 and 5499 never touched.

# OVERALL VERDICT: PASS (with the caveats below). No BLOCKER, no MAJOR.
Nothing in the CA build changes logic: 8 seeds x 4 cells per-frame hash equal to BASE (the one phone default round that differs from frame 0 is the harness start-clock artefact, shown BASE-vs-BASE and CA-vs-CA, and is equal on re-run),
the punch-on series is equal too, the money files are unchanged (md5 above), fake and real warden channels are equal until the reveal, the punch is a pure post-transform, PLAY after a catch gives punch exactly 1.

| Line | Verdict | Numbers | Evidence |
|---|---|---|---|
| C1 logic neutrality | PASS (phone default caveat) | 246038 of 248564 frames identical over 4 cells, the 2526 differing frames are one round that differs at frame 0 and is 0 of 2529 / 0 of 3361 on re-run; punch-on 17605 frames equal; must-fail 15500 of 16000 differ | logs/c1cmp.txt, c1re.out, c1ctl.out |
| C2 PLAY after catch, punch 1 | PASS desktop, phone NOT RUN | 0 of 16 CA scenarios carry a punch; pre-4e control 5 of 8 carry it | logs/probe-ca-e1.log, probe-before-e1.log |
| C3 pure post-transform | PASS | desktop+phone, def+env: 0 view diffs on punch==1, 0 scale diffs on punch>1; peaks 1.01199 / 1.02 / 1.01499; control 53 / 70 diffs | logs/c3cmp-cash.txt, c3cmp-catch.txt, c3cmp-oldctl.txt |
| C4 board scale and box | PASS | 1280 and 1920, both pages equal; control differs at 1280 | logs/c4.log, c4-before.log |
| C5 lantern guard | PASS lantern; dimPath MINOR | 0 new-round paints with lanternDim != 0 (16 of 16); drawn lantern factor 1.0 on new-round paints; dimPath carries 3 paints under manual stepping, 0 live | logs/probe-ca-e1.log, probe-ca2-e1.log |
| C6 fake vs real | PASS data desktop; pixels PASS default page, NOT PROVEN env page; phone NOT RUN | 0 channel diffs before the reveal (rows 38 / 62), same-run control 0, +1 ms must-fail shows on 4 cells | logs/e4an-ca.txt |
| C7 reduced motion | PASS desktop default | punch 0 frames >1 (normal 110, max 1.014993); hold gone; flare and dim NOT gated | logs/c7-desktop-def.txt |
| C8 cues | PASS | frozen, non-extensible, same object, TypeError on every write; 12 counters, 35668 per-frame samples over 8 series, 0 frames where any counter fell, all 12 reach > 0 over the union (max commit 6, dot 401, power 8, rope 6, ropeLive 6, cashout 6, strike 7, step 33, search 3, lunge 2, caught 2, withdraw 11); grep of xlplay.js: cn is only written, except cn.commit read at :7764 and :7770 (punch scoping, presentation) and an existence check at :7785 | logs/c8.log, c8mono.txt |
| C9 gates | PASS | ghost-trace 6/6, hit-visible 5/5 both pages, lavabounce 5/5, xl-play --core 54/54 x3 with 1c PASS, warden-shadow red on W1 W2 W4 only | logs/gates.out, logs/gates/*.log |

## Ranked findings
1. MINOR boardxl.js:1026 (`F.dimPath`, set at xlplay.js:7793 as imp.d x 0.5) is not guarded like the lantern (boardxl.js:1265). With manual stepping, 3 new-round paints read the old dim, so path lights draw at x0.5 until the next P.update. 0 in the live loop. Not seen as a pixel difference (not measured).
2. MINOR C1 phone default, K series: one round (seed 2) differs from frame 0 because of the harness start clock (3000 vs 3050), not CA. Its identity rests on the re-run (0 of 2529, 0 of 3361).
3. INFO xlplay.js:6344 flare, :7890 vignette and the warden dim are not gated by reduced motion (only the punch at :7770 and the cash hold at :5685 are). All three are opacity ramps, no movement.
4. INFO xlmobile.js:214-216 `M.animating()` reads a punched `B.view.scale`; only affects loop continuation, not measured.
5. INFO xl-play 1c margin is thin (floor 17, runs 17.2-17.5; red 1c is known on BASE as well).
6. INFO xlplay.js:7754 says "no logic reads cn", but cn.commit is read at :7764 and :7770 to scope the punch to its round (presentation only, post-transform; no game state or money path reads it).
7. INFO `#sfxbtn` (boardxl.html:75-78) checked only for board scale and box in C4, not for HUD overlap (part B).

## Not checked
Sound and HUD (other run). C6 on phone, C6 env-page pixels (control noisy). C7 on phone and env pages and BASE view equality under reduced motion. C2 and C5 on phone. C5 and the env page and desktop C3 on the pre-4e files.
The drawn pixel effect of the stale dimPath. 
Frame times (shared PC, not measured). Narrow desktop widths. md5 of BASE money files beyond the brief values.
