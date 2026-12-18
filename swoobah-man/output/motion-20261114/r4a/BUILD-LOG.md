# Round 4a build log (maker: codotty-hi, Opus 5.5 high, Jev d-20261120T003122-990b91)

Maker self-check only. No verifier was dispatched. An independent verifier on another model follows.

## Build under test

| file | pre md5 | post md5 | pre B | post B | added B |
|---|---|---|---|---|---|
| js/xlplay.js | e0cc77e2909f78d60cc10cdb699a44c8 | 6100a09fa539e82c8302f9be66145772 | 552,423 | 557,233 | +4,810 |
| js/boardxl.js | 21fb8580f512f26139e1b4cbdf58eb82 | 2f0a01705225c173239ac3a15169f8f4 | 91,200 | 92,372 | +1,172 |
| js/xlmobile.js | 33d6eafb595143712aff1d7abce27833 | 33d6eafb595143712aff1d7abce27833 | 15,896 | 15,896 | 0 |
| **total** | | | | | **+5,982 of 6,000** |

- Working copy CA: `C:/Users/Erstr/swoobz-work/scratch-r4a/swoobah-man/`
- Diffs: `xlplay.r4a.diff` (+82 / -13 lines), `boardxl.r4a.diff` (+24 / -6), `xlmobile.r4a.diff` (empty).
- Pre copies: `xlplay.pre-r4a.js`, `boardxl.pre-r4a.js`, `xlmobile.pre-r4a.js`.
- Money files in CA are byte-equal to MAIN: xlmath bfa9be3d, xlround 974f4c02, round b39ecb7b.
- No new files in CA. No particles, no new art. Every new constant is at module level. Nothing reads stake, win, streak or session.

## T1 Camera punch

The punch is a transient zoom m ≥ 1 about a pivot in plate pixels (the thief's square at the kick). It is applied over the drift and leaves `view.baseW` and `view.baseH` alone.

- boardxl.js:258-270 hold the punch block: `punchM`, `camPunch(m, px, py)`, `punchLive()` and `punch(cw, ch)`. `punch()` scales `v.scale`, `w` and `h` by k about the pivot and keeps the CAM.on cover clamp.
- boardxl.js:296 and :307 make both view paths (drift and camera) return `punch(cw, ch)`.
- boardxl.js:916-917: a punch frame takes the direct path-light draw, because it is off the drift curve the light layer predicts.
- boardxl.js:1311 exports `camPunch` and the trace seam `__punchAlways`.
- xlplay.js:7749 holds the constants `PUNCH_STRIKE = 0.012`, `PUNCH_CATCH = 0.02`, `PUNCH_CASH = 0.015`, `PUNCH_MS = 180`, `PUNCH_RISE_MS = 34` and `PUNCH_K = 7`.
- xlplay.js:7756 `impKick`. xlplay.js:7760 `impPunch` uses a sine rise over `PUNCH_RISE_MS`, then the critically damped return `(1+k)e^-k`, and reaches 1 at 180 ms.
- When the punch is live: only when the drift is live (production) or the trace seam is set, and never under reduced motion. Pinned-drift harnesses (every gate) see no punch.
- Cache keys: `s41DispKeyScale` (xlplay.js:2072) is `cellPx × baseW / w`. The punch multiplies cellPx and w by the same k, so the key does not move. `warmSprites` and `warmLanterns` key on `baseW × baseH`, which the punch never touches. `pathLightSprite` (boardxl.js:417) caches by radius rounded to 0.25 px. A punch frame can request a radius one quarter step up; that sprite is built once and then cached. This is reported, not hidden.
- Phone: xlmobile is unchanged. It reads the punched `view.scale`/`w` for its clamp, so the phone camera follows the punch.

## T2 Cash-out follow-through

- xlplay.js:5684-5685: the celebrate clip holds its first pose for `CASH_HOLD_MS = 80`, then catches up over the rest of `CLIP_MS`. It ends on the same frame at the same time as before, so no frame is skipped and the per-frame step does not grow. Under reduced motion the hold is off and the clip runs as before.
- xlplay.js:6344 and :7797 `cashFlare()`: the CASHOUT sign text is redrawn in `SIGN_TEXT_HOT` with alpha `(1-u)²`. It holds full for 80 ms and fades out by `CASH_FLARE_MS = 300`. The flare stays on under reduced motion (it is a colour change, not motion).
- The cash punch is `PUNCH_CASH = 0.015` on the frame `celebrateAtMs` is set.
- Step measurements: see Steps below (thief celebrate after ≤ before in plate space).

## T3 Warden light response

- xlplay.js:7765 `wardenDim(h)` is a function of stage and `h.t` only. It eases in over `WD_IN_MS = 240` from the approach start, holds through approach, approach2, search and lunge, and holds `WD_CAUGHT_HOLD_MS = 500` after the catch. On withdraw it lifts over `min(WD_OUT_MS = 360, withdraw length)`. It reads no money and no outcome, so a fake and a real warden give the same envelope until the reveal.
- The path lights dim by `WD_PATH = 0.5` (boardxl.js:1013) and the lanterns by `WD_LANTERN = 0.6` (boardxl.js:1252). Both are fed through `fx.dimPath` and `fx.dimLantern`.
- Vignette: xlplay.js:7788 `drawVignette` draws a full-canvas radial gradient from r·0.42 to r at alpha `wardenDim × WD_VIGNETTE (0.32)`. The gradient is cached per canvas size. It is drawn before the ghosts (xlplay.js:7881).
- GPU warm: xlplay.js:7828. The first full-canvas radial-gradient fill compiled a GPU program on the approach's first frame, a 50-90 ms hitch on every cell. The warm now draws the same `drawVignette` under a 4×4 whole-pixel clip at the canvas centre. A fractional clip warmed a different program, and an off-screen clip on phone was culled. On desktop, `warmexp` went from 53-70 ms to 18 ms.
- Reduced motion: the light response stays on (max dim 1 on both scenarios, `data/reduced_motion.txt`). It is a light change, not motion. The punch is off (max 1.0).
- On the `?env=new` page the lanterns are drawn by envworld, not by boardxl, so they are NOT dimmed there. The path lights and the vignette are dimmed on both pages. RED for the env page under a strict reading.
- In pinned harness mode (loop stops at 'caught'), the dim stays at its last value after the catch. In production the loop keeps running and the dim lifts after the 500 ms hold.

## T4 Catch weight

- xlplay.js:7776: on the stage change to `caught`, `impKick(PUNCH_CATCH, 0)` runs with rise 0, so the full 1.02 lands on the catch frame itself. Measured: scenario A real Buster, first caught frame 41, punch 1.02 on that frame, then 1.0172, 1.0126, 1.0084 … 1.0 by frame 52 (`data/reduced_motion.txt`, motion-ON control rows).
- No softening and no consolation beat were added. The catch instant is frame-identical (see Logic matrix).

## T5 Cue counters

- xlplay.js:7752-7754: `cn` holds integer counters, and `cueN` is a frozen object of getters over `cn`. `P.cues()` (xlplay.js:8048) returns `cueN`. Keys: commit, dot, power, rope, ropeLive, cashout, strike, step, search, lunge, caught, withdraw.
- Increments: commit xlplay.js:4188, rope :4217, power :4755, dot :4790 (fake and real Buster alike). Strike :7772 (`hitAtMs` edge), cashout :7773 (`celebrateAtMs` edge). Search, lunge, caught and withdraw rise on the stage edge at :7775-7777. Step is one per walk cycle in approach, approach2 and withdraw (:7779-7781). ropeLive rises on the edge of the same `hud()` rope-live read the picture is drawn from (:7784).
- `impAfterUpdate()` runs at the end of `update()` (xlplay.js:4892), after every logic write of the frame. No logic reads `cn` (grep: `cn.` appears only in increments and the getter).
- Read-only: a write to `P.cues().dot` does nothing (`readOnly true`). Every call returns the same object (`sameObj true`). Both hold on all 6 integrity variants plus the reduced-motion run.
- cueprobe (`data/cueprobe.json`, log `data/logs/cueprobe.log`): 5 rounds (seeds 8, 23, 11 with cash; 2, 20 without), 0 mismatches between each cue and the state edge it reports.
- Fake = real: the cues first differ on the reveal frame itself (A 37, B 61 at dt 16.667). The reveal frame is where the stage turns for the first time, so this is the first frame on which the two can differ. Reported here in case "up to the reveal" is meant to exclude that frame.

## T6 Clean-ups

- Shadow comment (xlplay.js:6896-6897): now says the shadow stays on its square and leans at most `TIK_SH_REACH` toward the body in the strike. It never rides the body.
- hunterBusy comment (xlplay.js:8043-8044): now says it is false at 'caught' on purpose; the hunter stays drawn until the next round.
- `tr.retS`: the dead assignment is removed (pre xlplay.js:7102). No file in CA/js reads `retS`, before or after.
- `warmSlice` (xlplay.js:7808): `g.save()` is now paired with `finally { g.restore(); }` (:7847). `warmSprites`, `warmLanterns` (boardxl) and the touch-warm probe (xlplay.js:5326) were already balanced or do not save.

## Logic, money and the catch instant (hash trace)

All of this evidence comes from the final md5s. The md5 was checked at the start and end of the trace batch (identical).

- Tool: `tools/vrun.mjs` + `tools/vlib.js` (per-frame logic hash: play fields except artFrame/artRise/facing, RS fields, ghosts, tik, hunter), compared by `tools/hashcmp3.py`. Servers: after = 5481 (CA), before = 5482 (the three pre copies). 8 seeds: 2, 8, 20, 23, 34, 40, 39, 11. Punch off (pinned drift), so this is the gate setting.
- Result: `data/matrix_result.txt`. Ignore its first block of `after vs pre: NOT RUN` lines; they are a legacy print from the shared `hashcmp.py` header. The table that counts:

| viewport | page | dt | frames | identical |
|---|---|---|---|---|
| desktop 1600x900 | default | 16.667 | 24,434 | 24,434 EQUAL |
| desktop | default | 8 | 47,418 | 47,418 EQUAL |
| desktop | default | 33 | 13,948 | 13,948 EQUAL |
| desktop | ?env=new | 16.667 | 24,434 | 24,434 EQUAL |
| desktop | ?env=new | 8 | 47,418 | 47,418 EQUAL |
| desktop | ?env=new | 33 | 13,948 | 13,948 EQUAL |
| phone 390x844 | default | 16.667 | 24,442 | 24,442 EQUAL |
| phone 390x844 | ?env=new | 16.667 | 24,442 | 24,442 EQUAL |
| CONTROL after dt 16.667 vs after dt 8 (must differ) | | | 24,434 | 0, DIFF (control OK) |

- Punch ON (seam `__punchAlways`), same 8 seeds:
  - desktop default 16.667: 24,434 / 24,434 EQUAL against both punch-off after and before.
  - phone ?env=new 16.667: 24,087 / 24,442. **RED in the harness.** All 355 differing frames are seed 34, frames 2683-3037, stage `caught` on every one. The fields that differ are only `clockMs`, `G0`-`G3` and `H` (`data/punchdiff_summary.txt`, `data/punchdiff.json`, `data/logs/punchdiff_6100.log`). No RS (money) field differs.
  - Why: the pinned harness (`loopMode`) stops its loop at 'caught' once nothing animates. On phone, xlmobile reads the punched `view.scale`/`w`, so a live punch keeps the loop alive for extra frames after the catch, and the clock, ghosts and `H.t` tick on.
  - In production the drift is always live and the loop never stops, so this path does not exist there. Desktop punch-on is frame-identical. The catch frame itself is identical in every row.

## Fake = real Buster (light envelope and cues)

`tools/integrity.mjs`: a fake and a real Buster are forced on the same square and state and stepped at a fixed dt with the punch seam on. Output: `data/integrity_summary.txt`, `data/integrity_*_dt*.json`, logs in `data/logs/`.

| viewport | page | dt | A reveal / first dim diff / first cue diff | B reveal / dim / cue | sameObj | readOnly |
|---|---|---|---|---|---|---|
| desktop | default | 16.667 | 37 / 38 / 37 | 61 / 62 / 61 | true | true |
| desktop | ?env=new | 16.667 | 37 / 38 / 37 | 61 / 62 / 61 | true | true |
| phone | default | 16.667 | 37 / 38 / 37 | 61 / 62 / 61 | true | true |
| phone | ?env=new | 16.667 | 37 / 38 / 37 | 61 / 62 / 61 | true | true |
| desktop | default | 8 | 77 / 78 / 77 | 129 / 130 / 129 | true | true |
| desktop | default | 33.333 | 18 / 19 / 18 | 31 / 32 / 31 | true | true |

- The envelope is equal frame for frame up to and including the reveal frame. The cues are equal up to the frame before the reveal; they differ on the reveal frame itself (see T5).
- The only page error on every run is one 404 (favicon). The before build shows the same 404.
- Reduced motion (`RM=1`, `data/reduced_motion.txt`, `data/integrity_desktop_0_dt16.667_rm.json`): max punch 1.0 in both scenarios (the catch punch of 1.02 is gone), max dim 1 (the light response stays), fake = real up to the reveal still true. The celebrate hold is off by code (xlplay.js:5685).

## Steps per phase (e0cc77e2 vs final)

`tools/r4am.py` → `data/steps_report.txt`; `tools/overpunch.py` → `data/overpunch.txt`. S = cash-out walker (`__VCASH`), N = no cash. The largest drawn per-frame step, in cells.

Desktop, cash runs (S-dk):

| actor | phase | screen after | screen before | plate after | plate before |
|---|---|---|---|---|---|
| thief | strike | **0.4604** | 0.4497 | 0.4497 | 0.4497 |
| thief | return | 55.8034 | 55.8034 | 55.8034 | 55.8034 |
| thief | celebrate | 0.2692 | 0.2692 | 0.2692 | 0.2692 |
| thief | approach | 0.3674 | 0.3674 | 0.3674 | 0.3674 |
| thief | withdraw | 0.1946 | 0.1946 | 0.1946 | 0.1946 |
| ghost | strike | 0.5643 | 0.5643 | 0.5643 | 0.5643 |
| ghost | return | **0.4898** | 0.2312 | 0.2312 | 0.2312 |
| warden | approach | 53.0787 | 53.0787 | 53.0787 | 53.0787 |
| warden | withdraw | 0.6136 | 0.6136 | 0.6136 | 0.6136 |

Phone 390x844, cash runs (S-ph):

| actor | phase | screen after | screen before | plate after | plate before |
|---|---|---|---|---|---|
| thief | strike | **0.4641** | 0.4203 | 0.4498 | 0.4498 |
| thief | return | 1.6875 | 1.6878 | 55.8033 | 55.8036 |
| thief | celebrate | 0.3076 | 0.3076 | 0.2695 | 0.2695 |
| thief | approach | 0.4372 | 0.4376 | 0.3673 | 0.3676 |
| thief | withdraw | 0.2100 | **0.2096** | **0.1949** | 0.1945 |
| ghost | strike | 0.5337 | 0.5336 | 0.5639 | 0.5639 |
| ghost | return | 54.2974 | 54.2972 | **0.2316** | 0.2311 |
| warden | approach | 53.0802 | 53.0797 | **53.0790** | 53.0785 |
| warden | withdraw | 0.6317 | 0.6320 | 0.6134 | 0.6137 |

Desktop, no-cash runs (N-dk): every row is equal after vs before in both spaces (thief strike 0.4571, ghost strike 0.6228, ghost return 0.2341, warden withdraw 58.3341, and so on).

- The 50-58 cell rows are spawn/reset teleports. They are the same in both builds.
- Screen space: 5 frames in total are over e0cc77e2 (4 desktop, 1 phone), and 0 of them are outside a punch window (`overpunch.txt`). The thief strike overs are the 1.2 % strike zoom; the desktop ghost return over is the cash punch moving a ghost that stands far from the pivot. This is inherent to a zoom. **RED under a strict screen-space reading of "steps must not exceed".**
- Plate space on desktop: all after ≤ before. On phone, three plate rows are higher by 0.0004-0.0005 cells (under 0.01 px at phone cell size): thief withdraw 0.1949 vs 0.1945, ghost return 0.2316 vs 0.2311, warden approach 53.0790 vs 53.0785 (a spawn teleport). Phone screen rows outside punch frames differ by at most 0.0005 either way (thief withdraw 0.2100 vs 0.2096, ghost strike 0.5337 vs 0.5336). Two phone rows go the other way (thief return and approach are lower after). Most likely the xlmobile camera following the punched view; not proven. **RED under a strict reading**, reported with both numbers.
- T2 measured: thief celebrate 0.2692 = 0.2692 (desktop) and 0.3076 = 0.3076 screen / 0.2695 = 0.2695 plate (phone). The hold adds no larger step.

## Gates (all on CA, final md5s; logs in `gate-logs/`)

| gate | result | log |
|---|---|---|
| _qa-ghost-trace --build=CA | 6/6 GREEN, tested md5 6100a09f | `gate-logs/gt.log` |
| _qa-hit-visible (default) | 5 of 5 GREEN, H2b 0.767 (floor 0.50) | `gate-logs/hv-def.log` |
| _qa-hit-visible --env=new | 5 of 5 GREEN, H2b 0.762 | `gate-logs/hv-env.log` |
| _qa-lavabounce | 5 / 0 failed GREEN, LB5 near-third swing 0.68 (floor 0.60) | `gate-logs/lb.log` |
| _qa-warden-shadow | RED on W1, W2, W4 only; W3, W6 PASS, W5 INFO (same set as before the round) | `gate-logs/ws.log` |
| _qa-xl-play --core ×10 | 10 of 10 runs: 54 of 54 ran, 54 passed, served md5 6100a09f | `gate-logs/xp-core.1..10.log`, `gate-logs/xp-core.SUMMARY.txt` |

- xl-play 1c dE00 per run: 17.3, 17.3, 17.5, 17.2, 17.5, 17.5, 17.5, 17.5, 17.5, 17.2. The gate prints one decimal, so runs 4 and 10 sit exactly on the 17.2 bar as printed. The earlier rounds' logs in `output/motion-20261114/` show 17.0-17.5 for this probe.
- Setup fault, now fixed: the first ×10 batch failed in every run with "0 of 54 assertions ran". My scratch gate root (junctions into CA) had no `characterpacman/route-xl-tim-57x29.json` (CA lacks it), so the gate failed at the start. I copied it from MAIN (md5 e882b506, byte-equal) and junctioned `output/font`, `output/rope-preview` and `output/player-art` from CA. The build and the gate were not changed. Those logs were overwritten by the green batch.
- `_qa-player-art` was not run. No gate file was edited.

## Frame times (5 runs per cell, after = final md5 vs e0cc77e2)

`tools/timing.sh`, `tools/hitch3.mjs`, `tools/timesum.py` → `data/timing_summary.txt`/`.json`, md5 `data/timing_md5.txt` (6100a09f). Runs interleave after and before. p4env = phone 390x844, CPU ×4, ?env=new; d1env / d1def = desktop 1600x900, 1×. Values in ms; a = after, b = before.

| cell | p99 a | p99 b | worst a | worst b | >50 ms a | >50 ms b |
|---|---|---|---|---|---|---|
| p4env idle | **25.0** | 18.7 | 35.5 | 35.2 | 0 | 0 |
| p4env run | 18.7 | 22.0 | 106.0 | 141.7 | 20 | 29 |
| p4env celebrate | **32.3** | 28.6 | 105.9 | 140.6 | **6** | 1 |
| p4env approach | **35.4** | 28.7 | **88.8** | 70.5 | **5** | 2 |
| p4env withdraw | 46.6 | 85.3 | 159.4 | 175.9 | 3 | 6 |
| p4env strike | **39.1** | 35.0 | **177.5** | 72.2 | **13** | 7 |
| d1env idle | 77.7 | 77.1 | 158.0 | 142.1 | **15** | 10 |
| d1env run | 18.5 | 18.6 | 53.1 | 35.5 | 1 | 0 |
| d1env celebrate | 18.7 | 18.4 | 19.1 | 18.6 | 0 | 0 |
| d1env approach | 18.5 | 22.0 | 18.6 | 36.0 | 0 | 0 |
| d1env withdraw | 18.3 | 18.5 | 18.5 | 18.8 | 0 | 0 |
| d1env strike | 18.5 | 18.6 | 18.8 | 35.4 | 0 | 0 |
| d1def idle | 91.4 | 91.9 | 158.8 | 177.2 | **21** | 15 |
| d1def run | 18.5 | 18.5 | 36.1 | 35.6 | 0 | 0 |
| d1def celebrate | 18.6 | 18.7 | 35.6 | 35.0 | 0 | 0 |
| d1def approach | 18.4 | 18.3 | 18.8 | 18.8 | 0 | 0 |
| d1def withdraw | **42.7** | 18.5 | **139.2** | 18.8 | 1 | 0 |
| d1def strike | 18.5 | 18.5 | 18.9 | 18.8 | 0 | 0 |

- **RED: "no worse in every cell" is not met.** Phone idle, celebrate, approach and strike are worse at p99, and desktop default withdraw has one 139 ms spike (run 1 only, at h.t 18). Desktop idle has more >50 ms frames on both pages at equal p99.
- What I know about the cause:
  - The machine was shared. Another agent's `fps.mjs p4s_3 … 390 844 2 1 4` (CPU ×4, PID 28952) ran during the timing batch (`tasks/bwyxnw1u7` process list).
  - An earlier A/B on the same build (punch on vs `camPunch` as a no-op, phone, 4 runs) gave strike p99 26.75 vs 22.65 and worst 54 vs 88 (`data/ab_punch_p4env.txt`). The punch alone did not separate from noise there.
  - The approach hitch (the vignette's first GPU compile) is fixed on desktop: d1def approach 18.4 vs 18.3, d1env 18.5 vs 22.0. Phone approach still shows 5 frames over 50 ms against 2.
  - Not done: a quiet-machine re-run. That is the first thing to repeat.

## Everything red, in one list

1. Frame times: phone idle, celebrate, approach and strike p99 worse; desktop default withdraw p99 42.7 vs 18.5 (one 139 ms spike); desktop idle has more >50 ms frames. Measured on a shared machine.
2. Screen-space steps over e0cc77e2 on 5 punch frames (desktop thief strike 0.4604 vs 0.4497, desktop ghost return 0.4898 vs 0.2312, phone thief strike 0.4641 vs 0.4203). 0 outside punch windows.
3. Phone steps 0.0001-0.0005 cells over e0cc77e2 on three plate rows and two screen rows outside punch frames.
4. Punch-on phone hash trace: 355 frames differ after the catch on seed 34 (clock, ghosts, H only, harness-only loop keep-alive).
5. On `?env=new` the lanterns are not dimmed (envworld draws them). Path lights and vignette are.
6. Cues differ from fake to real on the reveal frame itself (the envelope first differs one frame later).
7. In the pinned harness the dim stays at its value after the catch, because the loop stops.
8. `_qa-warden-shadow` W1, W2 and W4 red, as expected by the brief.
9. Budget: +5,982 of 6,000 B. There is no room for a further fix without trimming comments.

## What the owner should look at

- The punch at the catch (1.02 on the frame, back to 1 in about 180 ms) and the strike punch (1.012). Play on desktop and phone: do they read as weight, or as the camera breathing?
- The warden approach: path lights and lanterns dim and the vignette comes in over 240 ms. On `?env=new` only the path lights and vignette dim. Is that enough, or should envworld's lanterns follow (a change outside the three files)?
- The cash-out: the CASHOUT sign flares hot and fades over 300 ms; the thief holds his first pose for 80 ms.
- Phone frame times need a quiet-machine re-run before anyone signs them off.

## Tools and data

- Tools (`tools/`): vserve.mjs, vrun.mjs, vlib.js, matrix.sh, hashcmp.py, hashcmp3.py, integrity.mjs (RM=1 for reduced motion), cueprobe.mjs, r4am.py, an.py, overpunch.py, punchdiff.mjs, gates.sh, timing.sh, timesum.py, hitch3.mjs, warmexp.mjs, gradlog.mjs, probe404.mjs, cashdbg.mjs, ropedbg.mjs.
- Raw per-frame traces (ndjson) are in the scratch dir `C:/Users/Erstr/AppData/Local/Temp/claude/a69e7365727ef6d6/8b38abea-4d54-49bd-8169-316b1976c758/scratchpad/r4a/vdata`, which is not durable. Re-create them with `tools/matrix.sh` and the vrun lines in this log.
- Superseded evidence from md5 5def13b0 is kept in `data/timing-superseded-5def13b0/` and `data/integrity-superseded-5def13b0/`.
