# t16 verotty: VERDICT on envworld.js md5 3365a1d7 (env-world zone 1, v5)

VERDICT: PASS. 0 BLOCKER, 0 MAJOR, 5 MINOR.
Verifier: verotty-hi (claude-opus-5-5, high), Jev d-20261106T200410-22cb38. Own port 5472 (own PID 46916, killed after the runs, port free), own headless Chrome (closed in finally, 0 left).
Every number below comes from my own tools in tools/ and my own output in cap/ and look/. I did not use BUILD-LOG 0c numbers or the maker evidence files as proof.

## 0. Frozen tree (md5/)
- js/envworld.js 3365a1d7 (1,303 lines), equal to source-snapshot/envworld.v5-3365a1d7.js. Re-checked after all runs: unchanged.
- boardxl.html 486401e3. My own reconstruction (worktree minus lines 357-358) gives d561bc29 = v4 exactly, so the v4-to-v5 html change is exactly the 2 __envStep lines (md5/html.md5). HEAD boardxl.html = 664c71f7.
- manifest 3c79f074, masks P03 b5c33616 / P10 bcb67bb0, boardxl.js a22e946b, xlplay.js 546b89d6: unchanged.
- Art: against the r2 frozen tree (118 files) only the 48 SN1 stone/ring frames and zone1-stones.blend differ (t15, all written 2026-10-02 22:07, before t13). F-N1: 18/18 layers byte-equal to _prev-fn1-layers (restored originals). All 175 asset files re-checked after my runs: 175/175 OK (md5/assets-now.md5, md5/now-vs-r2-list.md5).
- Diff scope v4 to v5 (md5/envworld-v4-to-v5.own.diff, 213 changed lines, 28 hunks): clock/mt/reduce logic, SN1 single-frame draw, steam single bitmap, ramp-amplitude removals, cleanup, diagnostics. Nothing touches money, play, the manifest or the art. Within the ruling.

## 1. Acceptance A (SN1, continuous phase): PASS
Instrument: tools/vmotion.cjs. Drift and play clock pinned, env advanced by __envStep, every step is one paint read from the canvas backing store. A drawImage hook logs every SN1 stone/ring frame object, its alpha and composite op per paint. Desktop 1600x900 and phone 390x844@3 (walker placed at 55,3 so zone 1 is on screen). Analysis: tools/vanalyze.cjs + vanalyze2.cjs, which write cap/analysis-{desktop,phone}.json.
- Speed ramp: the measured mt speed equals smoothstep(t/3500) with max error 0.0000. The largest frame-to-frame speed change is 0.0214 at 1.7 s, the natural peak of smoothstep, not a step. Speed at 3450/3500/3550 ms: 0.9994/1/1. Zone mean change per 50 ms frame from 3300 to 3800 ms is 0.108 to 0.131 on desktop and 0.116 to 0.141 on phone, with no outlier at 3.5 s (analysis-*.json R0).
- One stone, one ring, opaque: 1,715 paints per viewport. Every paint draws exactly ring i, then stone i, same index, alpha 1, source-over, and the last paint index equals sheetIndex(mt). Non-conforming: 0 desktop, 0 phone. This covers the ramp, the 3.5 s end, both wraps, every reduce/resume sequence and the identity runs.
- Wrap 23 to 0, full speed, 10 ms steps (R2): SN1 ROI mean change at 23 to 0 is 0.664, against 0.638 (22 to 23) and 0.886 (0 to 1) on desktop. Phone: 0.722 against 0.679 and 0.929. 0 index skips.
- Wrap during the slow speed ramp (R3, from mt 8390 at speed 0): 23 to 0 happens at mt 8400.9, 0.5 s into the ramp. Change 0.664 (desktop) and 0.722 (phone), the same as at full speed. 0 skips.
- Reduce held at index 23, then resume across the wrap (R4 sn1Idx23_atWrap): mt held at 8395 for 2.8 s, 0 skips after resume.
- Look: look/sn1-wrap-sheet-{desktop,phone}.png (frames 22, 23, 0, 1). One opaque dark stone, one contour, the hot contact edge under it in every frame, and frame 0 continues frame 23.
- No residue of a second phase: a state reached by 100 real steps and the same (clock, mt, rampT) set directly paint the same picture, 0 px of 1,169,728 (desktop) and 0 of 1,919,970 (phone) (cap/toggle-localise.json "identity").
- Real loop, nothing pinned, normal play with the round started and walker keys (tools/vreal.cjs, cap/realloop-{desktop,phone}.json). 3,876 and 4,170 rAF frames: mt never went back, never ran faster than the env clock, moved in 0 frames while reduced, and the env clock stopped within 450 ms of every reduce. After each un-reduce mt resumed from the held value with the ramp (afterOff rows).

## 2. Acceptance B4 (entering reduced motion): PASS, with MINOR 1
Five moments per viewport (R4 in analysis-*.json):
- during the load ramp (clock 1500);
- mid eruption 0 (clock 3600, event 0 in flight);
- SN1 at index 23 just before the wrap;
- a bubble on screen (clock 16100/16050, ellipse count 8 against a baseline of 5);
- quiet (19200).
Plus three edge sequences.
- Pose: mt is identical before and after every toggle, and constant through the fade and the 2 s hold (mtConst true in all 10). The env-owned ROIs (SN1, P03, S15, P10, E1, bank) change by 0 px at the toggle repaint in all 10.
- Freeze: the 40 held frames show 0 frames with any pixel change (all 10). The env clock stops after the fade (clockStopped true).
- Transients fade in 8 steps of 0.125 over 400 ms, then stop. The last changing frame is 400 ms after the toggle, or 0 ms when nothing was in flight. No long run-out.
- Warmth: with the board lanterns excluded (oldAmbience off), F0 and the held frame are equal (0 px) (cap/toggle-localise.json). The cap-glow base and the halos stay.
- Reduce again inside the 400 ms fade (R5): on, then off 200 ms later, then on again 100 ms later. tw goes 0.5, then 0.5625 and 0.625 on resume, then 0.625 at the 2nd reduce, falling from there (0.5469 ...). It does not jump back to 1. mt is held at 12576.15.
- The one tw step of 1 (0 to 1 at un-reduce after a complete fade) has no visible effect: event null, E1 ROI change 0.
- Un-reduce inside the fade (R6): weight rises 0.5, 0.5625, 0.625 ...; the eruption continues; max adjacent tw step 0.125.
- Full fade, then un-reduce (R7): the faded eruption never comes back (0 frames with an event before the next start). The next eruption (start 21982) plays at weight 1.
- Comments and dead code: rampFrom, REST_CLOCK_MS, FLOW_FADE_AMP, SN1_RING_ALPHA, restBm, fr.key, fr.rm, fr.amp, sPass and rampAt are all gone (grep, 0 hits). The FN1-cap1 PLANT_AMP_SCALE entry was dead: plantParams is only called with stems or parents (envworld.js:956, 977, 1273-1274). See MINOR 4 for "dead key".

## 3. Acceptance B3 (still-lava band): PASS (look call, mine)
- Cut not enlarged: manifest 3c79f074 unchanged. All 5 flowExclude footprints (S08, S10, S11, S12, S14) keep dilate 10.
- Real frames of normal play, nothing pinned, round running, walker moving: look/b3-bank-desktop-6frames-x3.png (6 frames about 1.2 s apart, game size x3) and look/b3-context-*.png. At game size I see no band of frozen lava along the cobbles. The flow is slow and soft everywhere, and the edge of the channel does not read as a separate still strip.
- Where the lava moves, with drift pinned so the camera does not fake motion: look/b3-pinned-phone-maxchange-4s.png and the desktop twin, max change over 4 s. Flow reaches the bank edge in several places (right bank top, lower right). The still areas follow uniform texture in the channel, not a strip that hugs the bank outline. 16 % of the bank window changes by more than 3 levels in 4 s.
- This is a look call by eye on stills. The user's own play test (ruling D) is the final judge.

## 4. Regression: PASS
- Gameplay (tools/vplay.cjs, cap/gameplay-trace.json): seeded RNG, fixed dt, real key presses, 1,500 steps, phases runup and game, 45 dots eaten. HEAD html default, v5 default, v5 env=new (new path) and v5 env=new after the E key (old path) give 0 differing steps.
- Default URL (tools/vdefault.cjs + vdefault2.cjs, cap/default-url*.json). HEAD, v4 and v5 boardxl.html all served by the same interception, interleaved, after a warm-up load.
  - Desktop: v5 pixel-equal to HEAD in 2 of 3 pairs. The third pair differs by 21 px at 1 level, and HEAD against HEAD shows the same 21 px / 1 level difference. Request sets are identical (304), envworld.js and env-world assets are never requested, and there are 0 errors.
  - Phone: the untouched page does not repeat. HEAD against HEAD differs by 1.46M to 1.79M px, HEAD against v5 by 1.26M to 1.69M, so the v5 difference sits inside HEAD's own spread. Pixel equality cannot be proven on phone; the resource set matches.
- Bank masks (tools/vbank.cjs, cap/bank-lanes.json), at 6 env times:
  - flow on and flow off give 0 cobble-body px over 3 levels (1,942 desktop px, 7,447 phone px; max 2);
  - innerAlpha is 0 on all 2,627 inside samples;
  - must-fail control is alive: 1,725 of 8,598 non-body bank px change between t 3000 and 9000.
- Lanes: 5x5 px at every lane-cell centre (11,900 px desktop, 2,560 phone) show 0 px over 2 levels across 6 env times (max 0).
- Page errors: 0 in every run. The only console error is favicon.ico 404 on the first page of a browser, and HEAD has it too.

## 5. Rulings asked
**window.__envStep (boardxl.html:357-358): inert on the default URL, acceptable in the commit.**
- On the default URL the function exists but returns null.
- The canvas is pixel-identical before and after a call, and pressing E changes nothing.
- SwoobahEnvWorld stays undefined, no env file is requested, and the page matches HEAD and v4 (cap/default-url.json, cap/default-url-2.json).
- The line can do nothing without ENV_ON because E is assigned only inside if (ENV_ON) (boardxl.html:491-500).
- It is the same kind of harness seam as the existing __envPin, __envSet, __envReady and __envMode (349-360).
- Keep the comment that says it is a harness seam.

**twoLoadsSamePixels: not a blocker.** My own test (tools/vtwoloads.cjs, cap/twoloads.json) used 8 loads each of v4 9309b9df and v5, interleaved, both served by interception, with env pinned at 9000, compared by exact pixels at 150 ms and again 2.5 s later:
- v4: 8/8 identical.
- v5: 7/8 identical. One load differs by 3 px at 1 level in the S15 stone area (plate 2014-2016, 784-787), and the difference stays after 2.5 s. That is raster noise on a rotated sprite and is invisible.
- I did not reproduce the larger failure the maker saw (135-436 px, max 10, steam/F-B area) in 16 loads.
- Hypothesis, not proven: that area holds three board lanterns (boardxl.js:1078: 2376,158 / 2313,222 / 2372,229). oldLanterns builds them through async createImageBitmap and draws none until all have landed (envworld.js:1140, 1148), so a grab taken before they land differs exactly there.
- Fix for the check: compare with a small tolerance, and wait for SwoobahEnvWorld.staleFrame() to be false before grabbing.

## 6. Findings (ranked)
1. MINOR, envworld.js:1152 (oldLanterns -> B.lanternAlpha, boardxl.js:1107): at the reduce toggle the board lanterns jump to their mean alpha in one frame (0.068 to 0.1 in my sample), and jump back on un-reduce.
   - Size: up to 12 levels. Desktop: 2,975 px over the whole board. Phone: 5,747 px, inside zone 1 at plate 2345-2397 / 146-255.
   - It is light, not pose, and the old path (HEAD board) does the same (2,671 px / 1,824 px). With oldAmbience off the toggle changes 0 px.
   - It also means BUILD-LOG 0c check 3 ("repaint at the toggle: 0 px change") is only true for env-owned layers, not for the full frame (cap/toggle-localise.json).
   - Fix, only if the user wants the lanterns to hold too: compute the lantern breath in envworld.js from the held env clock without the board's reduced branch.
2. MINOR, twoLoadsSamePixels check (engine tools/checks.cjs:214-216): an exact-hash comparison on GPU raster is flaky. Use a tolerance plus a staleFrame() wait. See section 5.
3. MINOR, art (off-limits, not scored): a faint rectangular tone step at the clean-patch edge left of and below SN1 shows in the x2/x5 close-ups (look/sn1-wrap-sheet-phone.png). The maker noted the same. It is art for artotty, not code.
4. MINOR, scope note, "dead key": I could not trace which key the second opinion meant (RUN-LOG.md:135). Everything the maker removed is verified dead. If another key was meant, it is still open.
5. MINOR, docs: BUILD-LOG sections 0b, 2, 3 and 5 still describe v4 (rampFrom, cross-fade, ring alpha 0.62). Section 0c marks them as superseded; trim them before the commit if the log ships.

## 7. Not verified (MISSING, not PASS)
- Performance of v5: not measured by me (PERF.md is v4). The diff lowers per-frame draws (SN1 2 instead of 2-6, steam 1 bitmap instead of 2) and adds a few multiplies. I make no claim.
- faults.cjs fail-closed matrix: not re-run (that path is unchanged in the diff).
- Real device, headed browser, 60 Hz display; phone pixel equality of the default URL (the base page does not repeat).
- B3 is my eye on stills and on a 4 s motion map, not the user's play test.

## 8. Reproduce
NODE_PATH=<repo>/node_modules node tools/<script>.cjs [desktop or phone], with node serve.mjs 5472 running in the worktree swoobah-man.
Scripts: vmotion, vanalyze2 (needs vanalyze), vtoggle, vtwoloads, vbank, vplay, vdefault, vdefault2, vreal, vb3pin, plus vb3sheet.py.
NB: my vtoggle.cjs ran twice (the 2nd time by accident). It is deterministic, and the JSON in cap/ is the 2nd run.
