# Swoobah Man · motion round 2 · BUILD-LOG

Maker: codotty (subagent, Jev decision d-20261115T004328-818f36). Presentation only, one file: `W/js/xlplay.js`.
W = `C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man/`. Nothing committed, pushed or installed.

## Build identity

| | md5 | bytes |
|---|---|---|
| before (round 1, saved as `xlplay.pre-r2.js`) | 43f25df5d012d388501ec867849c95d5 | 536,935 |
| pre-round-1 (`../r1/xlplay.pre.js`) | bbf3eed0d086d5a7ed14021b25765d50 | |
| **after (round 2, final)** | **9079abdeb1cb725b9f77b7b79a201d57** | 544,741 |
| `js/xlmath.js` / `js/xlround.js` / `js/round.js` | bfa9be3d / 974f4c02 / b39ecb7b; `git diff --ignore-cr-at-eol --stat HEAD` empty | |

Intermediate builds, measured and superseded (logs kept under `logs/r2a-8c6e48e6/`, `logs/r2b-394afec1/`):
- 8c6e48e6: the three fixes. `_qa-hit-visible` H2b went RED (0.094, floor 0.50). See "The H2b conflict" below.
- 394afec1: plus the see-through hold. H2b green (0.600), but a re-chase by the same ghost snapped from see-through to whole in one frame (strip C2, k1877 to k1878).
- 9079abde: plus the fade-back on a re-chase. Final.

`xlplay.r2.diff` (round-2 hunks only, 208 changed lines, `diff -u xlplay.pre-r2.js W/js/xlplay.js`).

## Hunks (line numbers in the final file)

| Hunk (new file) | What |
|---|---|
| 6876-6893 | header comment POUNCE / RETURN / shadow rewritten; the damped-spring consts gone; `TIK_ARRIVE_MS = 130` (6890) |
| 6943-7002 | MINOR-1: `tikPounce` (6959) + `tikPounceStep` (6990). The pounce leaves from the last DRAWN point at the last drawn speed and flies at the thief's body; speed = floor + (start - floor) * exp(-t / 45 ms), integrated in 2 ms steps, so it only ever slows, never stops before contact. All lengths are measured as drawn (`ax, ay` = column and row px over cell px). `TIK_POUNCE_TAU_MS = 45, STEP 2, FLOOR 1.25` (6958) |
| 7015-7021 | new-round reset adds `tr.lastS`, `tr.shKey` |
| 7033-7039 | MAJOR-2: `var sh = [p.x, p.y]`, the shadow sits on the logical point in the chase |
| 7050-7180 | ghostScreen strike branch: pounce call (7068) with the drawn metric; strike shadow stamp (7073): leaves from where it is (the logical square, or a return still under way) and joins the body by `TIK_ARRIVE_MS`; coil and lunge write `out.actLean`; the return blend no longer runs during a new strike (7106) and the shadow rides the same blend (`tikRetBlend`, 7125); `out.sx/out.sy` (7120). New: `ghostScreenPaint` (7134, one ghostScreen per paint, shared by both passes), MAJOR-1 `ghostOnTop` (7144), `ghostSeeAlpha` (7165) |
| 7388-7394 | `drawGhostS41` reads `ghostScreenPaint` (7391) |
| 7471-7477 | S41 shadow at `g.sx, g.sy` (7474) |
| 7573-7585 | `drawGhosts`: `striking = ghostOnTop(i)` (7576), `ghostScreenPaint` (7582) |
| 7611-7617 | S38 shadow ellipse at `g.sx, g.sy` (7614) |
| 7619-7637 | see-through alpha (7622-7623); coil/lunge lean turns about the body CENTRE (7628-7634) |
| 7654-7662 | restores (act 7657, lean 7658, alpha 7659) |

## The three fixes, before vs after

Desktop default page, synthetic virtual clock dt 16.667 ms, 8 seeds (2, 8, 20, 23, 34, 40, 39, 11), 24,434 frames, verify-r1 instruments (`tools/r2m.py` over `metrics.py`).

### MAJOR-1 · striker's layer (zflips: a ghost changing over/under the thief between two frames)

| round (seed) | flips before | of which overlapping | flips after | of which overlapping |
|---|---|---|---|---|
| 0 (2) | 8 | 4 | 8 | 0 |
| 1 (8) | 8 | 4 | 8 | 0 |
| 2 (20) | 10 | 6 | 8 | 0 |
| 3 (23) | 4 | 2 | 4 | 0 |
| 4 (34) | 4 | 2 | 4 | 0 |
| 5 (40) | 8 | 4 | 8 | 0 |
| 6 (39) | 10 | 5 | 10 | 0 |
| 7 (11) | 10 | 5 | 10 | 0 |
| total | 62 | 32 | 60 | 0 |

0 flips while the boxes overlap (32 before). The flips that remain all happen with the boxes apart.

### MAJOR-2 · chase shadow (shadow centre vs the logical point, cells)

| phase | frames | before max / >0.014 / >0.25 / longest run | after |
|---|---|---|---|
| patrol | 93,469 | 0.0 / 0 / 0 / 0 | 0.0 / 0 / 0 / 0 |
| chase | 1,429 | 0.956 / 800 / 374 / 29 | 0.6155 / 5 / 3 / 5 |
| strike (travels with the body, allowed) | 341 | 3.10 / 315 / 293 / 11 | 3.04 / 311 / 302 / 11 |
| return (travels with the body, allowed) | 2,497 | 3.19 / 881 / 707 / 38 | 3.10 / 864 / 695 / 38 |

Landing back on the cell (first frame with offset <= 0.014 after a strike/return): step excess vs the logical step, max 0.1276 over 58 landings before, **0.0349 over 30 landings after**. Shadow step max in the strike 0.6405 -> 0.5494.

The 5 chase frames over 0.014 are all round 2 (seed 20), ghost 3, k1878-1882: that ghost starts a new chase 186-253 ms after its previous strike ended, still inside that strike's return blend, so its shadow is still on the way back (max 0.6155 at k1878, then down to the cell by k1883). The instrument labels them chase because the tik is open; by the brief's wording they are return frames. Strip `C2-chase-in-return`.

### MINOR-1 · strike speed (drawn box centre, cells per frame, launch to drawn arrival)

| | before | after |
|---|---|---|
| strikes monotone from launch through the drawn arrival | 9 of 31 | **31 of 31** |
| strikes with a dead stop before contact | 4 | **0** |
| verify-r1 metric: re-acceleration > 0.05 in the 19-frame window | 16 | 2 |
| verify-r1 metric: max drop | 0.521 | 0.36 |

The 2 left on the verify-r1 metric (k1328 g1 seed 2, k3198 g0 seed 23) re-accelerate only after the drawn arrival, while the ghost rides the thief's body and the thief's own step changes (his steps at k1328: 0.244 0.251 0.246 0.233 0.215 0.112 0.173). That is the thief's walk, not the pounce.

Per strike:

| # | round | ghost | contact frame | monotone before | dead stop before | monotone after | dead stop after | travel after (cells/frame) |
|---|---|---|---|---|---|---|---|---|
| 1 | 0 | 1 | 1328 | no | no | yes | no | 0.608 0.479 |
| 2 | 0 | 1 | 1499 | yes | no | yes | no | 0.541 0.426 0.351 0.298 0.239 |
| 3 | 0 | 1 | 1622 | no | no | yes | no | 0.435 |
| 4 | 0 | 0 | 1818 | no | no | yes | no | 0.415 0.336 0.279 0.24 0.213 0.194 0.181 |
| 5 | 1 | 2 | 936 | yes | no | yes | no | 0.51 0.268 |
| 6 | 1 | 1 | 1828 | yes | no | yes | no | 0.295 |
| 7 | 1 | 1 | 2070 | no | no | yes | no | 0.448 0.182 |
| 8 | 1 | 1 | 2608 | no | no | yes | no | 0.42 0.334 0.277 0.237 0.21 0.191 0.179 0.17 0.154 |
| 9 | 2 | 3 | 513 | no | no | yes | no | 0.458 0.361 0.297 0.254 |
| 10 | 2 | 0 | 1013 | yes | no | yes | no | 0.586 0.226 |
| 11 | 2 | 1 | 1475 | no | no | yes | no | 0.548 0.327 |
| 12 | 2 | 3 | 1856 | yes | no | yes | no | 0.173 |
| 13 | 2 | 3 | 1883 | yes | no | yes | no | 0.467 0.408 0.368 0.341 0.324 0.312 0.303 0.298 0.272 |
| 14 | 3 | 1 | 2409 | no | yes | yes | no | 0.387 0.326 0.277 0.213 |
| 15 | 3 | 0 | 3198 | no | yes | yes | no | 0.442 0.351 0.228 |
| 16 | 4 | 3 | 550 | no | no | yes | no | 0.467 0.381 0.324 0.285 0.26 0.241 0.228 0.22 0.195 |
| 17 | 4 | 0 | 1154 | no | no | yes | no | 0.402 0.329 |
| 18 | 5 | 3 | 98 | no | no | yes | no | 0.564 0.444 |
| 19 | 5 | 3 | 396 | no | no | yes | no | 0.53 0.419 0.198 |
| 20 | 5 | 1 | 1713 | no | yes | yes | no | 0.441 0.164 |
| 21 | 5 | 0 | 2115 | yes | no | yes | no | 0.07 |
| 22 | 6 | 3 | 98 | no | no | yes | no | 0.564 0.444 |
| 23 | 6 | 2 | 764 | yes | no | yes | no | 0.463 0.375 0.314 0.272 0.205 |
| 24 | 6 | 1 | 1269 | no | no | yes | no | 0.382 0.325 0.203 |
| 25 | 6 | 1 | 1632 | no | no | yes | no | 0.427 0.337 0.275 0.235 0.206 0.187 0.175 |
| 26 | 6 | 3 | 2659 | no | yes | yes | no | 0.415 0.332 0.276 0.236 0.21 |
| 27 | 7 | 3 | 499 | no | no | yes | no | 0.5 0.403 0.341 0.297 0.268 0.247 0.234 0.223 0.2 |
| 28 | 7 | 0 | 963 | no | no | yes | no | 0.424 0.294 |
| 29 | 7 | 0 | 1046 | yes | no | yes | no | 0.623 0.501 0.416 0.357 0.304 |
| 30 | 7 | 0 | 1324 | no | no | yes | no | 0.622 0.495 0.412 0.355 0.316 0.289 0.27 0.257 0.232 |
| 31 | 7 | 0 | 1482 | no | no | yes | no | 0.467 0.38 0.321 0.281 0.253 0.233 0.219 0.21 |

## The H2b conflict, and what I did about it

The first build (8c6e48e6) kept the striker on top until it had left the thief, as briefed. `_qa-hit-visible` H2b then went RED on both pages: energy 0.094 (floor 0.50; round 1 had 0.757). In that gate the thief is parked, so after the blow the logical ghost stands on his square for the 180 ms strike and then walks off at ghost speed: at 240 ms it still covers him, and on top it hid him (the red crop was overwritten by later runs; the final build's crops, env page, are in `frames/h2b-crops-final/`, `strike-frame.png` = the 240 ms instant).

Both rules hold together only if the ghost does not hide him while it stays on top. So, `ghostSeeAlpha` (7165): once the pounce has landed (`TIK_ARRIVE_MS` 130 ms after contact) the held striker fades over 100 ms to alpha 0.4 where the two centres meet, back to 1 toward the edge of the overlap (u = 1). The hand-back to the normal order therefore happens at full alpha. A new chase by the same ghost while it is still see-through fades it back to whole over 100 ms from the chase start (the 394afec1 build snapped there). Only the body is faded; its shadow and the warm ring are not. The S41 cast path (`?cast=s41`) does not get the fade; neither the default nor the env page uses it.

**This is a look change the owner has not asked for.** It is the smallest one I found that keeps MAJOR-1 and H2b both green. Alternatives for the owner: hand the striker back at strike end as round 1 did (that is a flip while overlapping, the MAJOR-1 finding), or change H2b's sample instant or rule (gate edits are not mine to make).

H2b after: def 0.603, env 0.604 (floor 0.50).

## Logic identity

1. **4200-step trace, paint on every step** (`tools/trace-r2.mjs`, `logs/trace-r2.log`). Three builds: pre-round-1 (bbf3eed0), round 1 (43f25df5) and final (9079abde, served). Per step it hashes the thief, ghosts, tik, hunter, eat count and eaten mask.

| page | dt | first diff pre vs new / r1 vs new / new vs new | hash pre / r1 / new | strikes (step, contact ms), all three | eats | errors |
|---|---|---|---|---|---|---|
| def | 8 | -1 / -1 / -1 | 1d623036 ×3 | [[224,1800]] | 27/27/27 | 0/0/0 |
| def | 16.7 | -1 / -1 / -1 | 2bc58bee ×3 | [[209,3507]] | 19/19/19 | 0/0/0 |
| env | 8 | -1 / -1 / -1 | 1d623036 ×3 | [[224,1800]] | 27/27/27 | 0/0/0 |
| env | 16.7 | -1 / -1 / -1 | 2bc58bee ×3 | [[209,3507]] | 19/19/19 | 0/0/0 |

Strike contact and catch instants are identical in all three builds. So are the eat events.

2. **The metric run itself** (verifier vlib logic hash per frame, paint-written keys excluded as in verify-r1): M-after (9079abde) vs M-before (43f25df5), desktop def dt 16.667, 8 seeds: 24,434 of 24,434 frames identical (`logs/M-hashcmp.log`).

3. **Logic hash matrix** (`tools/matrix.sh` + `hashcmp3.py`, `logs/hashcmp3.log`): the final build against round 1 and against pre-round-1. Desktop def and env at dt 16.667 / 8 / 33, plus phone def at 16.667. Includes a must-fail control (dt 16.667 vs dt 8 must differ).

| page | dt | frames | final vs round 1 | final vs pre-round-1 |
|---|---|---|---|---|
| desktop def | 16.667 | 24,434 | EQUAL | EQUAL |
| desktop def | 8 | 47,418 | EQUAL | EQUAL |
| desktop def | 33 | 13,948 | EQUAL | EQUAL |
| desktop env | 16.667 | 24,434 | EQUAL | EQUAL |
| desktop env | 8 | 47,418 | EQUAL | EQUAL |
| desktop env | 33 | 13,948 | EQUAL | EQUAL |
| phone def | 16.667 | 24,442 | **EQUAL** | 22,294 identical. 6 seeds differ, each from exactly settle + 42 frames (`logs/phone-pre-diff.log`) |
| control: final dt 16.667 vs final dt 8 | | 24,434 | 0 identical: DIFF, so the instrument can see a difference | |

The phone difference against pre-round-1 is round 1's, not round 2's. Verify-r1 already recorded it as MINOR-4: since round 1 the phone page loop ticks a few more post-round frames because the camera spring settles later. Round state is equal up to settle. Round 2 is identical to round 1 on the phone, frame for frame. Every run had the same single page error on both sides (the favicon 404).

## Frame strips (`frames/after/`, `frames/before/`, same seed and frames, follow the thief)

| strip | seed, frames | what to look at |
|---|---|---|
| `S1-strike.png` | 2, k1320-1336 | chase to contact: the pounce only slows; the shadow stays on its square until contact |
| `S2-return.png` | 2, k1336-1352 | strike end + return. Before: the thief pops OVER the ghost at k1339 while they overlap. After: the ghost stays on top, turns see-through from k1339, the thief shows through it |
| `C1-chase.png` | 2, k1296-1320 | a plain chase; the shadow under the body on the logical square |
| `C2-chase-in-return.png` | 20, k1866-1890 | strike, see-through return, then a re-chase by the same ghost at k1878: fades back to whole over k1878-1883 (no snap); the 5 chase-shadow frames above |

## Gates (run from the scratch root `vroot`, junctions into W; logs `gate-logs/`)

All on the final build 9079abde. Each gate prints the md5 it served. The chain `tools/final.sh` also asserts the served md5 at its start and end (`logs/final.log`).

| gate | result | quoted |
|---|---|---|
| `_qa-ghost-trace --build=W` | GREEN | `6/6  GREEN  ·  TESTED BUILD: ...js/xlplay.js  md5 9079abdeb1cb725b9f77b7b79a201d57  (--build)` |
| `_qa-xl-play --core` (XLPLAY_EXPECT_MD5 = final) | GREEN | `served xlplay md5 9079abdeb1cb725b9f77b7b79a201d57 (asserted)` · `54 passed · 0 failed · 30.4s` |
| `_qa-hit-visible` | GREEN | `VERDICT  5 of 5 passed · GREEN` · H2b `energy 134759 of 223318 ... = 0.603 (floor 0.50)` |
| `_qa-hit-visible --env=new` | GREEN | `VERDICT  5 of 5 passed · GREEN` · H2b `= 0.604 (floor 0.50)` |
| `_qa-lavabounce` (CAM_PORT 5474 = W) | GREEN | `5 assertions · 0 failed · GREEN` |
| `_qa-warden-shadow` def / env (information only) | RED, as in round 1 | `5 assertions · 3 failed · RED · 1 INFO line(s) with the floor pending an owner ruling` (W1, W2, W4). Round 1's logs read the same. Not touched; waiting for the owner's ruling |

`_qa-player-art` was not run (brief).

Red results earlier in this round:
- H2b read 0.094 on 8c6e48e6 (`logs/r2a-8c6e48e6/gate-logs/hv-*.log`).
- xl-play reported "served md5 bbf3eed0 != expected" on 394afec1. That was a port collision with my own scratch server, not the build (`logs/r2b-394afec1/gate-logs/xp-core.log`).

## Page weight (`tools/vweight.mjs`, cold load, cache off)

| page | wire bytes | cap | margin | round 1 (verify-r1) |
|---|---|---|---|---|
| `?env=new` | 10,395,602 | 10,485,760 | **90,158** | 10,387,796 (margin 97,964) |
| default | 9,990,188 | 10,485,760 | 495,572 | 9,982,382 |

Round 2 costs 7,806 B on the wire (xlplay.js served 544,957 B). 0 non-local requests. The only bad response is the favicon 404 (`logs/weight-after-*.log`).

## Open points

1. The see-through hold is a new look (above); the owner decides whether it stays.
2. 5 chase-labelled shadow frames inside a previous strike's return blend (round 2, ghost 3, k1878-1882, max 0.6155).
3. After the drawn arrival the ghost rides the thief, so the thief's own step changes show in its speed (2 strikes on the verify-r1 metric).
4. The pounce's kick branch (start speed too slow to reach the body by `TIK_ARRIVE_MS`) never fired in the 31 strikes; it is untested in play.
5. The coil and lunge lean now turn about the body centre instead of the sprite base (this moved the measured box centre in round 1).
6. Measured on desktop default only for motion numbers; env and phone were checked for logic identity, not re-measured for motion.
7. `_qa-warden-shadow` RED W1/W2/W4 on both pages, the same as round 1 (sampling instant, waiting for the owner's ruling); not touched.
8. Gate harness note: `_qa-xl-play` picks port 5340 + pid % 180; one run landed on my own scratch server 5476 and read the wrong md5 (logs/r2b-394afec1). Rerun green.

## Tools (`tools/`)

Copies of the verify-r1 instruments with the ports repointed (vrun, vstrip, vserve, vweight, vlib, vstrip-lib, metrics, an, shchase, hashcmp, vgates), plus: `r2m.py` (the three rules per phase + per round), `trace-r2.mjs` (4200-step three-way logic trace with paint on), `matrix.sh` + `hashcmp3.py` (logic hash matrix), `tables.py`, `final.sh` (the chain that produced the final numbers), `strips.json`. `dbg.mjs` was a temporary instrument; its debug line in xlplay.js was removed before any measured build.
