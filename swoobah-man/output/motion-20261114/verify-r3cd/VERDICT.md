# VERIFY Swoobah Man 3c + 3d (r3c, r3d) vs Jev brief d-20261119T220546-557628 - round 4

VERDICT: PASS - 0 BLOCKER, 0 MAJOR, 5 MINOR (one is an owner call). Both round-3 findings are closed.
Verifier: Verotty. Build W = C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man. Nothing in W, in MAIN game files or in gate files was edited. My servers 5891-5894 are killed; the owner server on 5470 (PID 29232) still listens.

| # | Point | Verdict |
|---|---|---|
| 1 | Hashes and delta | PASS |
| 2 | BLOCKER D8-1 (press class) closed | PASS |
| 3 | MAJOR (1c) closed | PASS (closed in practice, not by construction: F2) |
| 4 | Warm-up invisible, writes nothing logic reads | PASS (desktop, both pages; phone step 0 unproven: F5) |
| 5 | Frame times before round 3 vs now | PASS on the stated rule; one new idle hitch cluster is an owner call (F1) |
| 6 | Logic identical | PASS |
| 7 | Seam | PASS |
| 8 | Gates, weight, console | PASS |

## 1. Hashes
- Now (md5sum on W): xlplay.js e0cc77e2, boardxl.html 112b9fc7, boardxl.js 21fb8580, xlmobile.js 33d6eafb.
- Independent chain on my own scratch copies of the page served as 6037d14f / 44435f5b: r3c/xlplay.r3c.diff gives 072445ba; then r3d/xlplay.r3d.diff gives e0cc77e2; r3c/boardxl-html.r3c.diff gives 112b9fc7. The real delta is exactly the stored r3c + r3d diffs (data/real.xlplay.diff 94 lines, data/real.boardxl-html.diff 37 lines).
- Nothing else changed: find in W (outside output/ and node_modules) for files newer than 2026-11-19 17:00 returns three files only: boardxl.html, js/boardxl.js, js/xlplay.js.
- Money files equal the HEAD blobs by content: xlmath.js bfa9be3d, xlround.js 974f4c02, round.js b39ecb7b (git show HEAD:... | md5sum). git status lists them as modified only through CRLF warnings; git diff --stat HEAD on them is empty.

## 2. BLOCKER closed (class collision)
- Cause confirmed: the HUD press class and the down key position class were both dn. Fix: the press class is now prs (boardxl.html 72/82/84/554/558). The pressed down key is "k dn prs".
- Phone 390x844 touch and desktop 1600x900 mouse, W vs the 9079abde page (tools/press4.mjs, tools/pressdiff4.py, data/press4_*.json, frames/press_*):
  - Idle pixels vs the older page: 0 differing px on all 9 phone controls (crops of 14,400 / 25,600 / 32,160 px; max delta 0, and 1 on two env pad keys) and on all 3 desktop controls (2,244 / 3,432 px). Both pages. The help-sheet close button crop has a different size (sheet height), a probe artefact; its position is not in question.
  - Position after 10 taps: moved=false for the four pad keys, bet -, bet +, help and go. The down key stays at [163.59, 754.79] while pressed (older page idle [163, 754.2]); the round-3 bug put it at [0, 676]. I tapped the down key twice (frames/owner_W-def_t1_*, t2_*, and the env set): no jump.
  - First frame after pointer-down: class prs and transform scale 0.981558 on every control. Changed pixels: 7,376-7,388 (bet, help), 20,163 (go), 15,724 (pad) on phone; 955 (bet) and 1,711 (go) on desktop.
  - After 10 taps the key class is back to plain k dn (no prs) and the transform is none. The go and pad crops differ from idle by 21,221 / 15,956 px on W and by 21,235 / 15,956 px on the older 9079abde page (a round is running after the go tap); same size on both, so not a stuck press.

## 3. MAJOR closed (1c, owner floor dE00 17)
_qa-xl-play --core, 10 runs on W (served xlplay md5 e0cc77e2 asserted in each run), gate-logs/xp-core.1..10.log:
- 10 of 10 green, 54 passed / 0 failed each run (35-38 s per run).
- 1c dE00 per run: 17.5, 17.3, 17.5, 17.5, 17.5, 17.5, 17.2, 17.5, 17.5, 17.5. Minimum 17.2 (the required minimum, met exactly), 8 of 10 at 17.5.
- Round 3 had 1 red in 7. Not red here in 10. See F2: the gate is a clock-phase gate and the margin over the floor of 17.0 is 0.2.

## 4. Warm-up (fx.warm, xlplay.js 7739-7793)
Method: same-load OFF / ON / OFF at the same pinned clock, one slice per paint (tools/warm4.mjs, data/warm4_*.json). Cross-load comparison is not usable (two loads differ in the ghost-house area), so I did not use it.
- Desktop default page: 42 of 42 slices drawn (208 draw ops), ON equals OFF-before and OFF-after in all 42, OFF-before equals OFF-after in 42. 0 px differ. Step 0 (slices 0-5) is inside those 42.
- Desktop env page: all 208 ops drawn (2 slices per paint, 21 paints); OFF-before equals OFF-after in 21 of 21 (baseline stable); ON differs from OFF in 12 of 21 paints by at most 1 level (max delta 1, 1-151 px). Invisible, but not bit-identical.
- Writes nothing logic reads: play state identical before and after every warm slice in 42 of 42 (def) and 21 of 21 (env). Static read of warmSlice (7746-7783): it only touches its own closure counters warmStep, warmN, warmFrom; the one shared call is playerFacing(), an idempotent write of the facing it would compute anyway.
- A round starting while it runs is unaffected (tools/warmround4.mjs, data/warmround_*.json). Same seed, three modes (warm off; warm fresh and running during the round, 40-41 warm frames from frame 0; warm already done): logic hashes identical, 2,529 of 2,529 frames (seed 2) and 3,361 of 3,361 (seed 8), default and env page.
- Phone: see F5.

## 5. Frame times, before round 3 (9079abde copy, port 5893) vs now (e0cc77e2, port 5891)
Method: tools/ft4.mjs, headless Chrome with real rAF, frame deltas from the first playable frame (BOARD_XL_READY and all art in). Idle window = first playable frame to 6 s with nothing touched, then 2 bot rounds per run (cash-out), runs alternated before/after. Desktop 1600x900 1x, 5 runs per cell. Phone 390x844 isMobile with CPU 4x, 10 runs per cell (5 asked, 5 more to settle the celebrate cell). Data: data/ft4_*.json, data/ft4-summary.txt, data/ft4-perrun-*.txt. Each cell is the worst frame in ms, median of runs [min-max]. The p95 median is 18.1-18.3 ms in every cell.

| device, page, phase | after (now) | before (round 3) |
|---|---|---|
| desktop def run | 35.3 [20.1-53.5], over 50 ms in 1 of 5 | 105.1 [87.1-106.2], 5 of 5 |
| desktop env run | 34.6 [18.8-36.6], 0 of 5 | 71.0 [70.6-88.6], 5 of 5 |
| desktop def withdraw | 18.5 [18.1-19.2], 0 of 4 | 132.8 [104.4-158.4], 4 of 4 |
| desktop env withdraw | 18.5 [18.4-19.0], 0 of 5 | 124.2 [123.6-157.3], 3 of 3 |
| desktop approach, celebrate | 18.5-18.8 (one 35.1 celebrate) | 18.6-18.7 |
| desktop def idle | 936.1 [373-1061] | 967.0 [456-1150] |
| desktop env idle | 263.5 [177-281] | 319.3 [176-385] |
| phone def run / env run | 88.3 [70-123] / 87.8 [70-107] | 88.0 [69-106] / 88.0 [70-123] |
| phone def celebrate | 79.3 [18.5-140], 6 of 10 over 50 | 18.6 [18.5-88.6], 2 of 10 |
| phone env celebrate | 53.0 [18.5-158], 5 of 10 | 26.9 [18.6-88.2], 3 of 10 |
| phone def / env approach | 18.9 [18-300] / 18.6 [18-71] | 27.3 [18-71] / 52.4 [18-70] |
| phone def / env withdraw | 107.1 [34-160] / 122.9 [18-157], over 50 in 7 of 9 and 6 of 9 | 114.5 [18-159] / 123.5 [19-158], 6 of 10 and 8 of 9 |
| phone def / env idle | 245.3 / 301.4 | 238.5 / 332.9 |

Run-to-run spread: p95 18.1-18.3 ms everywhere (0.1 to 0.2 ms). Worst-frame spreads are wide and quoted per cell above; phone idle has first-frame outliers of 2.6-5.3 s in 2 of 10 runs on both builds.
- Rule check (worst and p95, now not worse than before beyond spread): holds in all 20 cells. The tool flags one cell, desktop env idle p95, 18.2 vs 18.1 ms (+0.1 ms, timer quantisation, below any meaning).
- Maker claim of a 175 ms desktop withdraw frame in 1 of 10 runs: not reproduced. I have 9 desktop runs with a withdraw (4 def, 5 env): worst 18.1-19.2 ms. Zero of 9 does not exclude a 1-in-10 event (39 percent chance of seeing none). Before round 3 the desktop withdraw hitch was there in 7 of 7 runs (104-158 ms), so the repair removed it on desktop.
- Maker claim of phone withdraw frames near 105 ms: confirmed, and they exist before round 3 at the same rate (over 50 ms in 13 of 18 runs now, 14 of 19 before; medians 107-123 vs 114-124). The repairs neither fixed nor worsened the phone withdraw.
- Desktop idle detail (tools/idle_an.py, data/ft4-idle-desktop.txt): the idle window is dominated on both builds by the load frame at t=0 (373-1,150 ms def, 176-385 ms env) and by art-ready hitches at 120-390 ms. Between 1.5 s and 4 s after the first playable frame the old build has no frame over 18.9 ms in 10 of 10 runs; the new build has 3 frames (def) or 2 frames (env) of 53-176 ms at about 1.6-2.1 s in 10 of 10 runs (slice worst: def 123-176, env 105-141). That is the warm-up compile frames, see F1.
- Phone idle (data/ft4-idle-phone.txt): no 100 ms cluster in the phone emulation. 1.5-4 s slice worst, now vs before: def 7 of 10 runs at 18.5-19.1 ms and 3 of 10 at 36-90 ms, vs 7 of 10 at 18.5-18.9 and 3 of 10 at 35-87; env 10 of 10 at 18.5-18.9, vs 7 of 10 and 3 of 10 at 35-36. CPU throttling does not slow the GPU process, so this emulation says nothing about a real phone GPU.

## 6. Logic identical (tools/matrix4.sh, tools/hashcmp4.py, data/hashcmp4-final.txt)
- W (e0cc77e2) vs 6037d14f and vs 9079abde, 8 seeds (2, 8, 20, 23, 34, 40, 39, 11), per-frame logic hash covering eat events, strike contact, catch instant and the trace: desktop default and env at dt 16.667 / 8 / 33, phone default and env at 16.667. All 16 comparisons EQUAL. 440,968 frames compared, 440,968 identical, round lengths equal.
- Must-fail control: W at dt 16.667 vs W at dt 8: 0 of 24,434 frames identical, reads DIFF. Control OK.
- Disclosure: a second control (env page vs default page) came out EQUAL. That is not a valid must-fail control (the pages share logic by design), so I disregard it.
- Money files equal HEAD, see section 1.

## 7. Seam (NEW ROUND never enabled while a warden approaches, searches, lunges or withdraws)
Method: lockstep, every frame read from the DOM (main button text and disabled state, round phase, warden stage, banner), real mouse click or real touch tap, real Space key. Two harness passes on W (e0cc77e2, port 5891).
- Pass 1 (tools/seam.mjs, data/seam-S-*.json): 4 sets (desktop and phone, default and env), 8 rounds each = 32 rounds, 158,948 frames, 110 warden approach sequences.
- Pass 2, adaptive (tools/seam4.mjs, data/seam-S4-*.json): keeps starting rounds until all four start routes have been seen, ends rounds that reach the 6,000-frame cap by cashing out, and waits for the warden to finish before it calls a round over. 31 rounds, 129,078 frames, 136 warden approach sequences.
- Result: frames where the warden was moving and the main button was not the disabled PLAY: 0 of 288,026. Enabled NEW ROUND while moving: 0. Button vs warden-busy flag mismatch: 0. Enabled NEW ROUND followed by a moving warden within a frame: 0. Console errors: favicon 404 only.
- Start routes seen, NEW ROUND button enabled and a real round starting (pass 2, all four sets): catch then click 4, catch then Space 4, cash-out then click 9, cash-out then Space 10. Desktop alone: catch/click 2, catch/Space 2, cash/click 4, cash/Space 5.
- NEW ROUND is enabled in the same frame the warden reaches caught (0.0 ms after caught) and in the same frame as the CASHED OUT banner. No moving frame had it enabled.
- Pass 1 note: desktop env hit the cap in every round and tested no restart; pass 2 was built for that and covers it.

## 8. Gates, weight, console
- _qa-ghost-trace --build=W: 6 of 6 GREEN, md5 e0cc77e2 (gate-logs/gt.log).
- _qa-hit-visible H2b (floor 0.50): default 0.767 (171,405 of 223,419), env 0.761 (170,286 of 223,824); 5 of 5 GREEN on both (hv-def.log, hv-env.log).
- _qa-lavabounce: 5 of 5 GREEN; LB5 near-third swing 0.68 (floor 0.60), far third 0.02 (lb.log).
- _qa-warden-shadow: RED on W1, W2, W4 on both pages, unchanged: W4 band 87.36 with shadow vs 87.71 without, and 66.55 vs 68.58 on the default page, the same figures as verify-r3 (ws-def.log).
- Page weight (tools/vweight.mjs, logs/weight.log), limit 10,485,760 B: now default 10,010,595 B (margin 475,165) and env 10,416,009 B (margin 69,751); round 3 was 9,990,188 and 10,395,602. 0 non-local requests. Phone and desktop viewports give the same totals.
- Console: the _qa-xl-play 9f check is clean in 10 of 10 runs (favicon 404 only); hit-visible H3 reports no page errors; every frame-time, seam, press and warm run logged the favicon 404 and nothing else.

## FINDINGS (ranked)
No BLOCKER. No MAJOR.

F1 MINOR, owner call. The warm-up trades the in-round hitch for an idle hitch. Desktop, both pages, 10 of 10 runs: 2-3 frames of 53-176 ms at about 1.6-2.1 s after the first playable frame (slice worst: def 123-176 ms, env 105-141 ms). Round 3 had no frame over 18.9 ms in that slice in 10 of 10. Locator: xlplay.js:7787-7793 (WARM_AFTER_MS = 1500), warmSlice 7746-7783; data/ft4-idle-desktop.txt. It does not show in the worst-frame number of the idle window because the load frame (373-1,150 ms def, 176-385 ms env) dominates both builds. Cause: single GPU pipeline compiles of 70-195 ms that no schedule avoids; chunking only isolates them. The alternative is the r3b placement (warm during load), which gave the 1c flake. Owner: accept the idle judder, or pay for it elsewhere. A cheaper visor glow and sign stroke would shrink the compiles.

F2 MINOR. 1c is a clock-phase gate, closed in practice only. 10 of 10 green with readings 17.2-17.5, but the margin over the floor of 17.0 is 0.2, the minimum equals the required 17.2, and the maker sweep of 140 clock phases (r3c/BUILD-LOG, Task 2) found 23 percent of phases below 17.0 (lavaBounceFlicker, xlplay.js:3744, plus or minus 15 percent alpha). Round 3 read 17.0 in 1 of 7. Durable fix: the gate samples at a pinned clock (edit of _qa-xl-play.mjs near line 1287; a gate change, not a build change).

F3 MINOR, watch. Phone celebrate frames over 50 ms: 11 of 20 runs now vs 5 of 20 before (def 6 of 10 vs 2 of 10, env 5 of 10 vs 3 of 10), at 70-160 ms after the celebrate start (one run also at 0 and 477 ms), 53-158 ms long (data/ft4-celebrate-phone.txt, pooled Fisher two-sided 0.105; def alone 0.17, env alone 0.65). Inside the run-to-run spread by the rule (Fisher two-sided about 0.1), so not a failure, but the direction is worse. Needs a real phone and 10 or more runs per cell.

F4 MINOR, not fixed, not new. Phone withdraw frames of 105-160 ms exist before and after round 3 at the same rate (13 of 18 runs now, 14 of 19 before). The r3c trace points to a GPU pipeline compile for the visor glow gradient under a transform; r3d added a warm state for it and the rate did not move. Needs a real phone to judge whether it is an emulation artefact.

F5 MINOR. The warm-up pixel proof is complete on desktop only. Desktop default is bit-identical in 42 of 42 slices; desktop env differs by at most 1 level in 12 of 21 paints (1-151 px). On the phone viewport the OFF baseline itself differs between before and after in the first 6 slices (step 0) on both pages (36 of 42 and 18 of 24 stable), so ON vs OFF cannot be attributed there. The spawn-area crop is identical in all 42 slices on the phone default page; on the phone env page one slice shows 108,091 px at delta 14, also not attributable (data/warm4_R-phone-*.json). Fix: pin the page animation on the phone viewport, then repeat.

INFO. Env page margin to the 10 MiB cap is 69,751 B (0.67 percent); any further bytes need budget. The second logic control (env vs default page) came out equal and is not a valid control; the dt control is.

## What the owner should look at
1. On a real desktop, load the page and watch the first 2.5 s of the idle board. Expect 2-3 short judders at about 1.6-2.1 s. Decide if that is acceptable for a clean run and withdraw in play (F1).
2. On a real phone, play two cash-outs and a few warden withdraws. Look for a hitch at the withdraw (F4) and a short stutter right after CASHED OUT (F3).
3. Tap the down key twice on a phone and on a mouse: it must stay at the bottom of the pad (frames/owner_W-def_t1_down.png, t1_rel, t2_down, t2_rel).

## NOT measured
- Any real device. The CPU 4x phone emulation throttles JavaScript, not the GPU process, and the compile hitches live in the GPU process (DoEndRasterCHROMIUM and a Dawn worker task in the r3c trace). Real mobile GPU compile cost, shader cache behaviour, thermal limits and dpr 2-3 fill rate need a real phone or tablet.
- A round started within about 2.2 s of the art being in, while the warm queue is still running: logic is identical (point 4) but I did not time those frames. The maker says 2-3 isolated frames of 70-180 ms at the run start.
- Warm-up pixel identity on the phone viewport at step 0 (F5).
- The 175 ms desktop withdraw frame at a 1-in-10 rate: 9 runs cannot rule it in or out.
- _qa-player-art was not run (instruction).

## Evidence index (all under this folder)
VERDICT.md; tools/ (my harnesses, none touch W); data/ (hashcmp4-final.txt, press4_*, warm4_*, warmround_*, ft4_*.json and ft4-*.txt summaries, seam-S-*, seam-S4-*, seam4-*-summary.txt, real.*.diff); gate-logs/ (gt, xp-core.1-10, hv-def, hv-env, lb, ws-def, ws-env); logs/ (matrix, weight, seam, ft4 runs); frames/ (press and owner screenshots).
