# VERDICT: Zone 1 env-world (frozen tree), independent primary verification

Verifier: verotty, model claude-opus-5-5, 2026-10-02 (02:00-02:56 UTC). Read and run only; nothing in the worktree or assets was edited. The previous verotty pass (8228c7e4) was not reused. Every number below comes from a command run in this session.

    VERIFY zone-1 env (envworld.js cd7d62d2, boardxl.html 0a79e94a, manifest e73188f4) vs ACCEPTANCE.md AC1-AC11, round: independent primary
      1. Acceptance  : FAIL. AC5 and AC10 fail: the bank cobbles S10/S14 (and the S12/S08 lava edges) are warped by the P10 flow, and slivers of cobble get dragged into the lava. AC2 fails: a missing manifest gives a half-built env, not the old board.
      2. Regression  : PASS. The default URL is unchanged (desktop hash 79d89410 on both baseline and test, 306/306 identical requests). The gameplay trace is identical with env on and off (1500 steps, must-fail control diverges). Protected md5s are unchanged.
      3. Security    : PASS. No round/wager/balance/win reads, no Math.random, no wall clock in animation, no eval or new dependency (grep + read).
      4. Performance : PASS (indicative). Env draw is 0.38-0.45 ms mean per frame (p95 0.9-1.1). The same-page A/B frame interval shows no measurable delta. The census is 6.9 MiB desktop and 21.6 MiB phone. The PC was not quiet.
      FINDINGS: 1 BLOCKER, 1 MAJOR, 6 MINOR (below)
      VERDICT: FAIL (blocker: bank cobbles move and tear under the flow; major: manifest-missing half state)
      NEXT: cut the five removed cobble footprints out of the P10 flow mask, then re-verify AC5/AC10 on the bank.

## Frozen-tree md5

- Before (02:00Z): md5sum -c FROZEN-TREE.md5 in the worktree gave 118/118 OK. HEAD = 7cef96ee. Content diff vs HEAD is boardxl.html (+62) and the S45 xlplay.js only. Every source file except boardxl.html and envworld.js is byte-equal to the S45 build in the main repo.
- After (02:56Z): 118/118 OK again.
- Servers: I ran my own node serve.mjs 5460 twice: PID 19480, which the harness stopped at its 30-minute limit, then PID 36684, which I killed myself at the end. Before every run I proved what the server was serving with curl | md5sum: boardxl.html 0a79e94a, envworld.js cd7d62d2, manifest e73188f4. The AC1 baseline (HEAD boardxl.html 664c71f7) was served by request interception, and each run recorded the md5 of the served html.

## Per-AC table (paths relative to this folder)

| AC | Verdict | Evidence |
|---|---|---|
| AC1 default URL | PASS (desktop); phone hash not provable | ac1/base-desktop.json and ac1/test-desktop.json: both 79d894102ebdcd5b, repeatable, served html 664c71f7 vs 0a79e94a, 306 identical sorted requests, 0 env requests, no envworld script tag, no SwoobahEnvWorld global. The must-fail control ?env=new gives 1fff7098. Phone: 6 runs of each build. The untouched build is itself not repeatable (pixels and the data:-URL set vary per load), test runs fall inside the same spread, and no run requested anything env. |
| AC2 errors, all-in/all-out | FAIL (MAJOR, finding 2) | ac2/ac2-faults.json: ?env=new gives 0 page errors and 0 console errors. Nine fault cases fail closed to the old board with nothing left registered: layer 404, garbage PNG, SN1 frame 404, ring frame 404, mask 404, patch 404, malformed manifest, envworld.js 404. Manifest 404 or a network abort gives mode "new", temporary:true: stencil masks, flow over the baked plume and the ST3 smudge, no plants (ac2/zone-control-vs-manifest404-2x.png). |
| AC3 gameplay unchanged | PASS (one gap noted) | ac3/play-trace.json: seeded Math.random and getRandomValues in both pages, fixed dt, real Space and arrow keydowns. Env off, env on and off again produce identical state over 1500 steps: 46 cells, hunter seen, 35 dots eaten each. Walkability grid is equal. Must-fail control (first key Right instead of Left) diverges at step 0 (ac3/play-trace-CONTROL-altkey.json). Grep: envworld.js reads only SwoobahBoardXL and assigns nothing to it. Lanes, desktop (ac3/lane2-desktop-new.json, compositor screenshots, 605 env times over 36 s): 41 of 38,652 lane px move >0.5 L*, 8 move >2, max 3.1, all at F-N1 stem 1. Noise floor 0; old-board drift control 6,844 px. Phone: 185 edge px >0.5, max 1.8, inner 0. Gap: no round reached settlement in any run, so settlement with env on was not observed. |
| AC4 depth | PASS | drawFront draws steam then sparks last, with no clip and no mask (envworld.js:1171-1182). The flash is lane-clipped (envworld.js:806). overlapReport: only FN1-stem1 touches lane cells (56,13)/(56,14), drawn in the back pass behind the cast. In the E1 frame sheets the sparks stay readable over lava (look/E1-desktop-from*.png). |
| AC5 effects | FAIL (BLOCKER, finding 1) | Seen in video and sheets: flow in both pools (smooth, no cells), bubbles, the E1 dome and pop ring, 3-6 sparks rising and fading (eruptions 8.3 s apart, different counts), stems bending under rigid caps (look/FN1-phone-new-15to22-2fps.png), ST2 steam at least as visible as the baked plume. The bank cobbles are not still. |
| AC6 reduced motion | FAIL (MINOR, finding 3) | ac6/rm-*: under reduce, the R0 to R1 diff is 0 px for SN1/steam/FB/S15, base warmth is kept, and eventInfo is null. On switching back the steam re-arranges in one frame (ac6/rm-steam-N1-R0-R1-B-C-D.png, R1 to B) and SN1 jumps frames. |
| AC7 perf and census | PASS (indicative, non-quiet PC) | ac7/perf-ab.jsonl: same-page A/B alternating every 2 s. Desktop 1600x900: delta mean +0.03/+0.06 ms. Phone 390x844 dpr3: -0.00/+0.02 ms. Null controls: -0.02 ms. P95 6.1 everywhere. Headless caps the interval at about 5.6 ms, so this only shows both paths finish inside that. Under 3x screencast load, phone new rAF p95 was 11.1 vs old 6.1. Env census (__envCensus, separate from s41): 6.899 MiB desktop, 21.65 MiB phone, load 0.84-1.28 s, drawMs back 0.38-0.45 mean (p95 0.9-1.1), mid and front about 0.02. |
| AC8 RG-C5 | PASS | No Math.random. performance.now/Date.now appear only in nowMs (l.121), used for census timing. Animation runs on the env clock (now(), l.160). No round/wager/balance/win/XLPlay reads. Timings and amplitudes are module consts (l.43-118). |
| AC9 toggle | PASS (MINOR note, finding 5) | tools/vac9.cjs with real e keypresses: mode flips new/old repeatedly, __envSet works, play clock continuous, 0 errors. The default page ignores e. The env clock pauses while old is shown. |
| AC10 assets at game size | FAIL (BLOCKER, shared with finding 1) | The bank shows a dragged cobble sliver and warped edges (ac5/bank-big-S10S14-edge-x4-plateRef-t9k-t19k.png). The ST3 repair is not discernible (ac10/rep-ST3-old-new-newSteamOff.png, look/phone-ST3-old-vs-new-t3-device1to1.png). The ST2 repair shows only with steam and plants off (finding 6). |
| AC11 liveliness | PASS (indicative; taste deferred to artotty) | cap/phone-new-1x.mp4 vs cap/phone-old-1x.mp4 (1170x2532, 30.1 s real time): flow, steam and plant sway visible within seconds while walking and standing, and E1 fires about every 8.8 s. Quiet areas remain. |

Out of scope (not failed): warm light on actors, the rest of the map, W06e drip, crust as a separate slower layer, a real-phone test.

## Ranked findings

1. **BLOCKER: the P10 flow moves and tears bank cobbles S10/S14 (plus the S12/S08 lava edges).** This violates AC5 ("completely still") and AC10 ("bank equals the plate", "no dragged background pixels").
   - Cause: manifest e73188f4 removed the five cobble layers and their under-patches, so the plate shows. But assets/env-world/zone1/masks/P10.png still counts the cobbles as lava: 65-90 % of each removed cobble's opaque pixels have mask value >=128. buildPools/applyLaneCut (envworld.js:453-503) cut only lane cells, so the flow (plate + patches texture) displaces the cobble pixels.
   - Proof:
     - tools/vinner.cjs: E.innerAlpha('P10', ...) is >0 on 147/386 sampled S10 body pixels (max 253). S12: 134/333. S14: 123/296.
     - ac5/cobbles-desktop.json vs ac5/cobbles-desktop-flow0.json: S10 has 554 px moving >3 L* with flow on and 0 with flow off. S14: 312 vs 0. S11: 101 vs 0.
     - Seen at about 1.14 plate scale: a purple sliver dragged off the cobble into the lava at env t=9000, and a re-shaped cobble edge (ac5/bank-big-S10S14-edge-x4-plateRef-t9k-t19k.png, ac5/bank-big-*).
   - Fix: subtract the five removed cobble footprints, dilated >=9 plate px and feathered like the lane cut, from the P10 flow mask. Or regenerate P10.png with the cobbles marked as non-lava.

2. **MAJOR: AC2 all-in/all-out breaks when the manifest is missing or the network fails.** envworld.js:213-216 treats status 404 or 0 as "temporary mode" and paints the new path: stencil flow over the baked plume, the ST3 smudge and plate stones, with no plants. That is a half state, not the old board.
   - Reproduce: tools/vac2.cjs, cases manifest-404 and manifest-abort.
   - Fix: fail closed (old board) on a missing manifest, or put temporary mode behind an explicit debug flag.

3. **MINOR: un-reduce pop (AC6).** The steam switches from the rest arrangement (REST_CLOCK_MS, envworld.js:1033) to the live clock in one frame. SN1 jumps from frame 0 to the clock frame (envworld.js:876). Bubbles can reappear mid-swell. rampFrom covers none of these.
   - Fix: cross-fade steam and SN1 over RAMP_MS, and skip bubbles that started before rampFrom.

4. **MINOR: F-N1 stem 1 sways onto lane-edge pixels** at cells (56,13)/(56,14): 8 desktop px >2 L*, max 3.1 L* (ac3/lane2-desktop-new.json "hot").
   - Fix: clamp that stem's amplitude, or move its root.

5. **MINOR: the env clock stops while the old path is shown.** E.update is gated on envNew. After toggling, the env and play clocks have drifted apart by the time spent in old mode. There is no pop, but the toggle is not strictly "same clock".

6. **MINOR (art, for artotty):**
   - The sparks still read as a row of 3-4 beads at the apex on desktop and phone.
   - The F-N1 stems show slice kinks in some frames.
   - SN1's hot rim reads like an outline.
   - The F-N1 cap glow forms an orange fringe around the caps on phone.
   - The ST2 wall repair is a smooth, hazy area visible only with steam and plants off (ac10/rep-ST2-old-new-newSteamOff.png).

7. **MINOR (docs/dead code):**
   - BUILD-LOG lists manifest md5 e5b0b66b, but the frozen manifest is e73188f4. All BUILD-LOG lane, contrast, light and perf evidence predates the cobble removal.
   - FIXED_STONE_IDS and the static-over path are now dead.

## Method notes

- Reading the canvas back with getImageData made Chrome change raster mode partway through a run. My first lane check flagged 5,556 lane px as moving, and those were artefacts. Every pixel-stability verdict above therefore uses compositor screenshots, with a measured noise floor of 0.
- Real-time video comes from the CDP screencast with compositor timestamps, encoded with the true frame durations. Video length matched wall time: 30.27 s vs 30.25 s.
- Phone capture needs --force-device-scale-factor=3 to get 1170x2532 frames. Without the flag the screencast is 390x844.
- The thief was put in position with __placeAt (a harness seam). Steering and round start used the page's own keydown handler.

## Not verified (MISSING)

- Round settlement with env on.
- A real phone and a 60 Hz display.
- S15 bob/tilt/nudge and the event warmth were looked at in frames only, not measured.
- Spark contrast over the brightest vein was judged by eye, not measured in L*.
- Phone pixel-hash equality for AC1, because the untouched build is not deterministic on phone.

## Artifacts

- Videos (real time, 1x):
  - cap/desktop-new-1x.mp4 and cap/desktop-old-1x.mp4 (1600x900 full viewport)
  - cap/phone-new-1x.mp4 and cap/phone-old-1x.mp4 (1170x2532)
  - Metadata: cap/*/capture.json and frames.json. Raw frames were deleted after encoding.
- Frames and crops: look/.
- Harnesses: tools/ (vhash, vac2, vplay, vlane2, vregion, vstill, vinner, vrm, vac9, vperf, vcap). Run them with NODE_PATH=<repo>/node_modules against node serve.mjs 5460 in the worktree.
