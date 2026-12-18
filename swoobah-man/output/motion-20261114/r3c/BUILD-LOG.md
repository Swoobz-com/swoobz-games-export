# r3c BUILD-LOG (codotty, Jev d-20261119T193514-081c57, 2026-11-19)

Worktree W = C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man. Presentation only. Nothing committed.

## Hunks
| file:line | what | why |
|---|---|---|
| boardxl.html:72, 82, 84, 554, 558 | press class `.dn` renamed to `.prs` (comment, 2 CSS rules, remove/add) | BLOCKER D8-1: `.dn` is also the down pad key's position class (`#pad .k.dn` :186, button :244). The key sat pressed at idle and jumped to [0,676] after one tap |
| js/xlplay.js:7755 | comment only: dropped the r3a claim that warm order moved 1c | the sweep below disproves it |
| js/xlplay.js:7779-7787 | `fx.warm` starts 1500 ms (wall time) after `__artReady().all`, not on the first idle paint | warm frames during load hit the 50 ms dt cap and shift the load-time clock, which moves 1c's lava-flicker phase |

Pre-edit copies: boardxl.pre-r3c.html, xlplay.pre-r3c.js, boardxl.pre-r3c.js. Diffs: boardxl-html.r3c.diff, xlplay.r3c.diff.

## md5 (after)
- js/xlplay.js 072445ba04afa325419eebaadfc47c76 (was 6037d14f), 551,661 B (+313)
- boardxl.html 112b9fc740ab1287b75618a84676905e (was 44435f5b), 36,919 B (+5)
- js/boardxl.js 21fb8580 (unchanged)
- money: xlmath.js bfa9be3d, xlround.js 974f4c02, round.js b39ecb7b (= HEAD)

Bytes added: 318. Env page cold load (tools/vweight.mjs): 10,415,247 B, margin 70,513 B (before 70,831).

## Task 1: pad keys and controls (tools/pads.mjs, padcmp.py; frames/<tag>_<dev>/)
Phone 390x844 dpr 2, touch. All 8 controls (bet -, bet +, go, help, pad up/left/right/down):
- idle crop vs pre-3b page: 0 px differ (threshold sum > 8), every control
- box before vs after 10 taps: identical, moved false, scale 1.000 after
- first frame after touchStart: class `prs`, scale 0.982, changed px 7,399-20,198 per crop
- down key stays `k dn` at [163,754.2,64,64]
- before the fix (pre-r3c html): down key idle scale 0.960, 61.4 px, and after taps [0,676.2] moved true (the bug, reproduced)

Desktop 1600x900, mouse: 3 visible controls (pad and help hidden). Idle 0 px vs pre-3b, moved false, f1 scale 0.982. After10 vs idle 816 px on bet -/+: the r3b hover tint (pointer still on the button), by design; pre-3b has no hover style.

## Task 2: 1c (`_qa-xl-play --core`, dE00 floor 17)
| build | 10 readings | red |
|---|---|---|
| pre-r3a (9079abde/36f3ddd4), run A | 17.5 17.3 17.5 17.5 17.3 17.3 17.5 17.5 17.5 17.5 | 0 |
| pre-r3a, run B | 17.5 17.5 17.5 17.5 17.5 17.5 17.5 17.2 17.5 17.5 | 0 |
| r3b build 6037d14f | 17.3 17.0 17.2 17.3 17.3 17.0 17.3 17.3 17.3 17.3 | 2 |
| r3c trial (warm after 8 paints) | 17.3 17.3 17.3 17.3 17.3 17.3 17.3 17.0 17.2 17.3 | 1 |
| r3c final (warm 1500 ms after art) | 17.2 17.5 17.5 17.2 17.5 17.5 17.5 17.5 17.2 17.5 | 0 |
Final gate runs: 17.2, 17.5, 17.5 (xp-core 2-4). Pre-r3a 20 runs: min 17.2, 16 x 17.5. Final: min 17.2, 7 x 17.5. Same spread.

Cause: the 1c ink depends only on play.clockMs through `lavaBounceFlicker` (xlplay.js:3744, +/-15 % alpha). Sweep of 140 clock phases (tools/_diag-xl-play.mjs): dE 16.91-17.48, 23 % of phases below 17.0, ink equal between pre and r3b at the same clock (133/140, the rest are fx-stamp artefacts). So 1c depends on phase on any build. Load clock at pin (tools/loadclock.mjs, 4 runs): pre 869-967, r3b 535-713, trial 492-709, no warm 775-910, final 803-951. The warm's compile frames during load were the shift.

Desktop hitch (tools/hitch3.mjs LITE, 2 rounds, 3 runs): in-round worst env 36.4 / 35.2 / 18.9, default 35.6 / 35.5 / 52.9 (pre-r3a in-round 105-177). The r3a win holds IN ROUNDS. Open point: the warm's compile frames now land once at idle about 1.5 s after load: idle worst env 174.6 / 176.0 / 140.2, default 211.5 / 212.5 / 176.5 (2-3 consecutive frames). In r3b they were hidden in load. Splitting the 16 hunter sheets one per paint did not lower it (157-174 ms), so it was reverted.

## Task 3: phone CPU 4x withdraw frames
Trace (tools/hitch3.mjs TRACE=1, run 2 frame 247, 210 ms withdraw): CrGpuMain 206.6 ms in RasterDecoderImpl::DoEndRasterCHROMIUM::Flush plus a 196.5 ms Dawn worker task (DawnPlatformImpl::RunWorkerTask). Renderer main thread 46 ms, our JS 2.7-8.9 ms (pdraw/eback). Cause: a GPU-process pipeline compile at raster flush. The new paint state at withdraw on phone (signature run) is drawVisorGlow's gradient fill, 'lighter', alpha < 1, scale or rotation transform (xlplay.js:6597 via drawHunter :6533). Warm runs on phone and on screen (tools/warmprobe.mjs: 166 draws at [172,265] on a 390x547 canvas), but it does not cover this pipeline. The same frames existed before r3a (157-200 ms). Not fixed: finding the exact pipeline key is not a small change. Runs: withdraw 175.1 and 158.0 (run 1), 210.4 (run 2); with signature capture 52.7.

## Task 4: phone 390x844 pickup and breath (tools/fxphone.mjs, data/fxphone_*.log)
Camera pinned, actors muted, clock pinned per frame; diff against the settled frame 14, sum > 24.
| page | kind | frames visible | changed px per frame | largest share of canvas |
|---|---|---|---|---|
| env | o | 6 | 145 175 180 179 122 33 | 0.021 % |
| env | O | 6 | 1125 1262 1084 493 196 47 | 0.148 % |
| def | o | 6 | 145 178 185 175 121 33 | 0.022 % |
| def | O | 6 | 1119 1283 1098 521 211 36 | 0.150 % |
Scale 1 + 0.4 easeOut(u) and alpha 1 - smoothstep(u) are monotone by construction. Measured span grows 17-22 px (o) while visible, then shrinks as the fade drops under the diff threshold. Energy vs final peaks at frame 1 (swell outgrows the fade), then falls monotonically.
Breath (13 busy frames): largest one-frame change env 1.77 % (idle ambient 1.57 %), def 0.88 % (idle 0.28 %).

## Logic
8 seeds (2,8,20,23,34,40,39,11), r3c vs 6037d14f build: desktop def/env at dt 16.667 / 8 / 33 and phone def/env at 16.667: 8/8 EQUAL (24,434 / 47,418 / 13,948 / 24,442 frames). Control dt16 vs dt8: DIFF. data/hashcmp3-final.txt.

## Gates on W (gate-logs/)
- _qa-ghost-trace --build=W: 6/6 GREEN
- _qa-hit-visible default: 5/5 GREEN, H2b 0.768; --env=new 5/5 GREEN, H2b 0.764
- _qa-lavabounce: 5/5 GREEN, LB5 0.68 (floor 0.60)
- _qa-warden-shadow: 3 of 5 failed, RED (W1, W2, W4; expected, gate not edited)
- _qa-xl-play --core: run 1 threw EADDRINUSE on 5480 (my pre server collided with the gate's pid port, 0 assertions); runs 2-4: 54/54, 1c 17.2 / 17.5 / 17.5

## Open points
1. Owner choice: warm after load (1c stable; one 140-212 ms idle hitch about 1.5 s after load) or warm in load (no visible hitch; 1c lands red about 2 in 10 runs because the gate depends on clock phase). Durable fix: let 1c sample at a pinned clock (gate edit, not mine).
2. Phone 4x withdraw: GPU pipeline compile for the visor-glow gradient under a transform. Needs a warm of that exact state, or a cheaper visor glow.
3. _qa-warden-shadow stays red.
