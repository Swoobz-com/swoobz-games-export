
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
