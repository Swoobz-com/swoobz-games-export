# Motion r1 — BUILD LOG (Jev d-20261114T224127-cbd7ea, maker; no verifier dispatched)

Worktree `C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man` (branch env-world-20261001). Nothing committed or pushed.
Presentation only. All draw offsets come from `play.clockMs`, `strikeAtMs`, `h.t`, `g.prog`. No `Math.random`. Paint state
(trails, stamps) is written only by paint code, and logic never reads it.

## md5

| file | before | after |
|---|---|---|
| js/xlplay.js | bbf3eed0d086d5a7ed14021b25765d50 | 43f25df5d012d388501ec867849c95d5 |
| js/xlmobile.js | 17987e3b53e8e47c80c1392805ec477e | 33d6eafb595143712aff1d7abce27833 |
| js/boardxl.js | ed0107517bdc716a934dcfc990521a13 | 36f3ddd4d55fcb32c1fd68fec7766e87 |
| js/xlmath.js / xlround.js / round.js | bfa9be3d / 974f4c02 / b39ecb7b | unchanged; `git diff --ignore-cr-at-eol HEAD` empty |

Pre copies: `xlplay.pre.js`, `xlmobile.pre.js`, `boardxl.pre.js`. My hunks only: `xlplay.r1.diff` (296 +/- lines), `xlmobile.r1.diff` (78), `boardxl.r1.diff` (8).
Bytes: +16,966 / +2,452 / +187 = +19,605 B of code and no assets. `?env=new` goes from 10,368,008 to ~10,387,613 B (cap 10,485,760, ~98 KB left).

## Hunks (js/xlplay.js, line numbers after the edit)

- **5957-5994, `playerTurnLean`**: the thief's lean rotation used to snap (dir[0] x 5 deg about the base, in one frame). It now blends over 90 ms from the last drawn lean when the key changes (move dir / stop). Reduced motion keeps the snap.
- **6434-6450, `hunterAppear`, + drawHunter 6455-6520**: warden alpha `smooth01(h.t/170)` at approach and `smooth01((W-h.t)/min(170,W))` at withdraw. Scale goes 0.72 -> 1 about his box centre (6516), so the body does not slide along his path. The shadow scales with it. Under reduced motion the fade stays and the scale is dropped.
- **6782-6825, `ghostTurnLean`**: the junction squash decays (smoothstep over half the window) while the stretch rises from 0. The lean eases in over 0.28 x GHOST_LEAN_MS (70 ms). The smoothstep is inline because `_qa-ghost-trace` evals this function on its own. It still writes only dir/lean/stretchX/stretchY (assertion 4 green).
- **6865-6985, S47 block**: ghost trail and thief trail (ring buffers of [t,x,y] in cells, 160 ms), plus:
  - `tikLag`/`tikChaseCell`: the drawn chase reads the ghost's own path late by a·u·e^(-u/70ms). It starts at walk speed and peaks at 1.12x sprint, with no 1-frame 7.8x speed jump.
  - `tikPounce`: a damped spring on the offset drawn-thief. It is stamped once per contact (offset + relative velocity from the trails). Its rate is closing speed / gap, clamped to 0.020-0.045/ms. ζ = 0.72 gives a ~4 % follow-through, and ζ = 1 under reduced motion.
  - `tikRemaining`: lane distance left (BFS memo on the thief's square). It drives the wind-up coil over the last 1.6 squares.
- **6987-7075, `ghostScreen`**: the drawn point is now built in cell space (`oc`): patrol, then chase, then pounce, then the RETURN blend. The return is stamped off the last drawn point and its velocity: the carry dies over 80 ms, then a smoothstep over max(380, min(1300, 300 ms x way back)). The blend has its own start stamp, so a new chase mid-return blends out of it. Paint state resets when the clock goes back.
- **7562-7590, `drawHunterTunnel`, + draw() 7637**: while `hg.wrapped`, the warden is drawn twice. Copy A is A + d·p, clipped at mouth A's outer edge. Copy B is B - d·(1-p), clipped at mouth B's edge. `hunterPos`/`hunterSegment` are untouched (the trace hashes h.x/h.y).

js/xlmobile.js: lines 53-62 replace the dead zone and the wall-clock half-life ease with FOLLOW_OMEGA 7 rad/s. `follow()` (157) is an exact critically damped step, and `stepDt()` (169) uses the play-clock dt with a wall-clock fallback, capped at 64 ms. computeWant (146-155) targets the clamped focus and adds the QA-only read-out `wantClamped` (exported in `__state`, 294). snap and pin zero the velocity.
js/boardxl.js 287-293: the FOLLOWED view axis is no longer `Math.round`ed (centred axes still round).

## Numbers (measure/, before = diag baseline, after = final build 43f25df5)

Synthetic, 16.667 ms, 8 seeds (2,8,20,23,34,40,39,11), drawn box steps in cells (`episodes.py`, `RET_MS=1300`):

| ghost phase | before max / >0.25 | after max / >0.25 |
|---|---|---|
| patrol (turns) | 0.464 / 468 | 0.117 / 0 |
| strike | 1.888 / 30 (one-frame pop) | 0.640 / 118 (continuous, decelerating) |
| return | 2.926 / 36 (snap-back) | 0.243 / 0 |
| chase (logic sprint) | 0.762 / 1424 | 0.720 / 1384 |

- Strike profile, seed 11: c0.67 c0.70 \| s0.64 0.56 0.45 0.36 0.28 0.22 0.18 0.16 0.16 \| r0.13 0.02 0.04 ... (`data/synth-new16g.episodes.json`).
- Paint-excess (|drawn step - anchor step|, `excess.py`): ghost patrol max 0.445 -> 0.074, return 0.390 -> 0.061.
- Thief: frames whose drawn step exceeds the anchor by > 0.06 cells: 248 -> 134. On a dir/move change: 169 -> 54.
- Warden: ramp-in and ramp-out (withdraw) 0 -> 10 frames, first-frame alpha 1 -> 0, steps > 1.5x median outside the tunnel 60 -> 60 (pre-existing, clip/walk).
- Tunnel (`synth-tun`, 5 seeds, 35 wrap frames): 2 copies per frame. No copy's centre is more than 1.20 cells from its own mouth (mouths 57.1 cells apart). Copy-to-copy step across the wrap is 0.259-0.284 cells (his run speed; was 55.7-57.8 cells).
- 33 ms synth: logic-diff 0 of 13,948 frames. Return max 2.89 -> 0.44, strike max 2.77 -> 1.19, warden ramps 6 in / 5 out (170 ms at 30 Hz).
- Reduced motion (`synth-rm16`, 3 seeds): no errors, strike max 0.64, return max 0.19.
- Phone camera, live 390x844, seeds 2,8,20, thief walking straight: exact-0 px camera frames 21.37 % -> 0.18 % (old metric, |cam| < 0.05 px). Step-to-step change p95 1.00 -> 0.13 px, max 4.11 -> 2.63. Split per motion axis with the edge flag: free x 0.60 %, free y 1.17 % exact-0, all non-held 0.75 %. Sub-0.5-px frames are 7.9 %: the follow accelerating after a turn, not stalls. Frames where the view is held at the plate edge are counted separately (y held 968 frames).

## Logic identity

- `logiceq.py synth-base16 synth-final16`: 24,434 frames, logic-diff 0. That covers thief cell/prog/dir, all ghost col/row/prog/dir/step/ch/stk, tik at/strike, and warden stage/t/cell, with the clock tolerance at 0.5 ms (float drift of absolute clocks).
- `trace-r1.mjs` (4200 steps, pre = `xlplay.pre.js` by interception, P.update + full P.draw every step), def/env x dt 8/16.7: preVsNewFirstDiff -1 everywhere. md5 1d623036/1d623036 and 2bc58bee/2bc58bee, strike contact step 224 @1800 ms and 209 @3507 ms both sides, eat 27/27 and 19/19, 0 page errors (`measure/data/trace-r1-paint.json`).

## Gates (run against the worktree via mroot, logs in `gate-logs/`)

- `_qa-ghost-trace --build` 6/6 GREEN (B-gt). First run red (A-gt): `smooth01` was undefined inside the evaled ghostTurnLean. Fixed by inlining.
- `_qa-xl-play --core` 54/54 (C-xp-core).
- `_qa-hit-visible` def H2b 0.757, env H2b 0.753 (floor 0.50), 5/5 each (B-hv-*).
- `_qa-lavabounce` 5/5, LB5 0.68 (floor 0.60) (D-lb).
- **`_qa-warden-shadow` RED 2/5 def and env (D-ws-*), caused by my change.** W1 (0 px darkened), W2 (1 %) and W4 (0.4 %, floor 15 %) are measured at "tick 0" = h.t 16 ms of the approach. The new spawn fade has alpha smooth01(16/170) = 0.025 there, so the shadow is invisible by design. The probe copy `measure/ws-probe.mjs` is identical except it picks the first L/R tick with h.t >= 170. It shows 5/5 GREEN def and env with W4 15.3 % (gate-logs/probe-ws-*). The owner needs to rule. The gate file is not edited.
- `_qa-followcam`: not relevant. It serves index.html/js/game.js (the old game). No gate covers xlmobile.js.

## Frame strips (`measure/data/strips/`)

`r1-strike-seed11.png` (contact k=1046, pounce, red hit ring, return), `r1-warden-spawn.png`, `r1-warden-withdraw.png`, `r1-warden-tunnel.png`, `r1-thief-turn.png`.

## Open points

1. The 0.25-cell strike criterion cannot hold for the first ~5 strike frames. The drawn ghost arrives at the logical sprint of 28 cells/s (0.467/frame, and the logic chase reaches 0.76). Holding velocity continuity means the pounce leaves at that speed and decelerates; it is under 0.25 from about 80 ms on. Meeting 0.25 needs a slower sprint or a logic ramp at :6655, which is the owner's call.
2. warden-shadow W1/W2/W4 is red at the spawn tick (see above). The owner rules: measure after the fade, or no fade on the shadow.
3. Shadow rule: during the strike and the return (now 380-1300 ms), the ghost's shadow follows the drawn body, not the logical cell. Outside those windows it is unchanged.
4. Not in the five items, left as is: warden clip-switch/turn steps (60 > 1.5x median, same before and after), thief frame-0 sheet swaps (31 paint steps of 0.29 cells, same before and after), walk-cadence quantisation.
5. Z-order: the striking ghost moves from the strike layer to the idle layer at strike end while it still overlaps the thief.
6. The phone camera was measured live in headless Chrome with emulated vsync. It has not been tested on a real device.
