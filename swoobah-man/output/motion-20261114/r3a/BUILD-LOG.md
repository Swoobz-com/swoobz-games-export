# r3a build log: Swoobah Man motion round 3a

Jev decision d-20261119T151253-27c3ae. Presentation only. Worktree W = `C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man`. Only `js/xlplay.js` and `js/boardxl.js` were edited. Nothing was committed or pushed, and nothing was installed.

## md5 and bytes

| file | pre (r2) | r3a | bytes pre | bytes r3a | delta |
|---|---|---|---|---|---|
| js/xlplay.js | 9079abde… | 702030f50142392ff2b7db20f9a32c4e | 544,741 | 551,314 | +6,573 |
| js/boardxl.js | 36f3ddd4… | 21fb8580f512f26139e1b4cbdf58eb82 | 87,425 | 91,200 | +3,775 |
| total | | | | | **+10,348** (cap 30,000) |

- Money files are identical to HEAD: `git diff HEAD --quiet` exits 0 for xlmath bfa9be3d, xlround 974f4c02 and round b39ecb7b. xlmobile is unchanged at 33d6eafb.
- Pre-edit copies are in `xlplay.pre-r3a.js` and `boardxl.pre-r3a.js`. The diffs are `xlplay.r3a.diff` (13 hunks) and `boardxl.r3a.diff` (3 hunks).
- Added lines contain no Math.random, Date.now, performance.now, setTimeout, setInterval or requestAnimationFrame (0 grep hits). Every new effect reads `play.clockMs` stamps, and logic never reads them.

## Hunks (post-edit line numbers)

### xlplay.js
| line | what | why |
|---|---|---|
| 4187 | `fxBreath()` in the commit case | Snapshots the last painted frame for the 220 ms breath. Paint only. |
| 4242 | `fx.lightAt = play.clockMs` in the relight case | Starts the re-light glint. |
| 4754 | power pellet: `fx.pick[idx]`, `fx.flare` | Starts the pickup ring and the path-light flare. |
| 4788 | dot: `fx.pick[idx] = play.clockMs` | Starts the pickup ring. |
| 6961 | `TIK_POUNCE_FLOOR 1.25, TIK_SH_REACH 0.9` | Constants for MINOR-2 and MINOR-3. |
| 6979 | vT floor = `max(len/10, player speed × max axis)` | MINOR-3: the strike never runs slower than the thief, so it never stalls before contact. |
| 7075 | strike shadow = `sin²(π·sc/STRIKE)` reach, capped at 0.9 cell from the logical cell | MINOR-2: the shadow leans out and comes back on its own cell. It no longer joins the body or rides the return. |
| 7112 | the return no longer blends the shadow | MINOR-2: the shadow stays on its logical cell while the body returns. `tr.retS` and `tr.shKey` are harmless leftovers. |
| 7144 | `GHOST_TOP_MARGIN 1.25, GHOST_UP_MS 100`, a chaser goes on top only after 100 ms of chase | MINOR-1: no layer flip in the first chase frames. |
| 7173 | `seeR0` stamp; see-through carry × `min(1, tikRemaining/seeR0)` | MINOR-5: the see-through fades with the remaining time and does not cut off. |
| 7705-7784 | `fx` block: stamps, `fxBreath`, `breathAge`, `drawBreath`, screen WARM (`warmSlice`, `fx.warm`) | Tasks 2, 3 and 4. |
| 7832 | in `draw()`: `drawBreath(ctx)`, `fx.cv`, `fx.rm` | The breath is drawn over the new board. |
| 7963 | exports `hunterBusy`, `breathBusy` | Task 5: pure reads. |

### boardxl.js
| line | what | why |
|---|---|---|
| 949-1031 | `marksFx` (set by xlplay), `pelletFx`, `drawFlare`, new `drawBoardMarks` | Pickup ring, flare and re-light glint. |
| 1038 | export `setMarksFx` | Wiring. |
| 1287 | `marksFx.warm(ctx)` after the bezel fill, under the opaque plate | The hitch fix (see below). |

MINOR-4 (`ghostSeeAlpha` 0.4) is untouched.

## The effects as built
- **Pickup (task 3).** The eaten dot leaves as a ring: the pellet sprite at scale 1 → 1.4 (ease-out cubic) and alpha 1 → 0 (smoothstep) over 110 ms, with its centre clipped out (evenodd, hole ≥ 2.6 px). The centre is board from the eat frame on, so the dot is gone the moment the round eats it (xl-play 3b and 4a count ink at the centre). A power pellet also sends one ring of light through the existing path lights within 6 cells over 360 ms ('lighter', alpha ≤ 0.9). No particles.
- **Breath (task 4).** At commit, `fxBreath` copies the last painted frame. For 220 ms that snapshot is drawn over the new board at alpha 1 − smoothstep, under a black veil of 0.2·sin(πu). At age 0 nothing is drawn, so a repaint at the commit instant shows the new round. The commit is not delayed and the logic clock never reads `fx`.
- **Re-light (task 4).** Pellets are always drawn in full. "Re-light in cell order" is an additive glint ('lighter', scale ≤ 1.25, alpha ≤ 0.55) that sweeps row-major from 70 to 220 ms. It never hides a pellet. An earlier version hid pellets until their slot came up, and that broke xl-play 3a, 3b, 4a and 8a.
- **Reduced motion.** No swell, no flare ring (the flare becomes a flat 3-cell fade), no glint, and no veil. The breath becomes a plain cross-fade.
- **RG-C5.** Every timing is a module constant. Nothing reads stake, win or streak.

## Hitch: cause and evidence (task 2)
- The cause is a GPU pipeline compile, not JS. The Chrome trace on the pre build (`data/trace_an_d1_a.txt`, `_b.txt`) shows the 75-161 ms frames on CrGpuMain `DoEndRasterCHROMIUM` → Graphite `addCommands`, with JS at about 6 ms. The draw-call signatures (`data/hitch_sig_*.json`, `hitch_S_after_d1def.json`) put each spike on the FIRST use of a draw state on the screen canvas:
  - the first drawPlayer of a round
  - drawSign with the planeAxes skew at alpha < 1 and = 1 (xlplay 6281/6289/6301/6330 pre)
  - drawAppendixGlow
  - drawVisorGlow 'lighter' on warden withdraw
- A hidden canvas does not warm the screen's pipelines (measured at 256 and 320 px: the spikes stayed).
- The fix is `fx.warm`. While no round runs and no hunter exists, each idle paint draws one slice of those states (6 slices, 6 transform/alpha variants each) at the spawn square on the SCREEN context. This happens after the bezel fill and before the opaque plate, which covers it. A cover test (`tools/v/warmcover.mjs`) found 0 visible magenta pixels on both pages. Paint is never skipped.
- The warm draws the hunter's own sheets FIRST, at 'high' smoothing (n = 0 of step 0). Without that, any warm moved xl-play 1c (hunter dE00, owner floor 17) from 17.2-17.5 down to 17.0-17.3: the same build read 17.0 in 5 of 7 runs. Bisect logs are in `gate-logs/xp-core.bisect-*.log`:
  - no warm at all: 17.5 ×4
  - steps 4-5 only: 17.5 ×2
  - without step 3: 17.0 / 17.3 / 17.3
  - smoothing 'high' for the whole warm: 17.0 ×3
  - hunter sheets first: 17.3 ×3 in scratch, then 17.3 ×4 on the real build
  The likely cause is the order of GPU texture uploads. This is not proven. The pre build reads 17.5, 17.5 and 17.2.

## Results

### Logic (identical)
Final build 702030f5 / 21fb8580 vs pre 9079abde / 36f3ddd4. 8 seeds (2, 8, 20, 23, 34, 40, 39, 11), per-frame logic hash including eat, strike contact and catch (`tools/v/matrix.sh`, `hashcmp3.py`, logs in `data/logs/`):

| page | dt 16.667 | dt 8 | dt 33 |
|---|---|---|---|
| desktop default | 24,434 / 24,434 EQUAL | 47,418 / 47,418 EQUAL | 13,948 / 13,948 EQUAL |
| desktop env | 24,434 / 24,434 EQUAL | 47,418 / 47,418 EQUAL | 13,948 / 13,948 EQUAL |
| phone default | 24,442 / 24,442 EQUAL | | |
| phone env | 24,442 / 24,442 EQUAL on the rerun (open point 6) | | |

- Must-fail control: after dt 16.667 vs after dt 8 gives 0 of 24,434 identical, so the control is OK.
- The dc6760c5 build (the same build without the hunter-sheet warm) was ALL-EQUAL on all 8 rows (`data/logs/matrix-dc6760c5/`).
- Fake and real wardens stay byte-identical (xl-play 6a, 13a and 13k PASS).

### Motion metrics (16 seeds, 60 Hz desktop default, 138,187 frames; measured on R3b 55c2cde7)
Later edits are paint-only (breath, warm, pickup ring, glint) and do not touch ghost, shadow or strike geometry. This was not re-run on the final md5.

| measure | r3a | pre |
|---|---|---|
| layer flips while overlapping | 0 | 1 |
| layer flips in the first 6 chase frames | 0 | 69 |
| shadow off its cell, chase max (cells) | 0 | 1.847 |
| shadow off its cell, return max | 0 | 3.10 |
| shadow reach in strike, max | 1.34 | 3.03 |
| strikes monotone to landing | 73/73 | 73/73 |
| strike monotone on the r2 metric | 70/73 | 70/73 |
| striker alpha < 1 at contact or within 7 frames | 0 | 1 |
| striker drawn under the thief at contact | 7 | 0 |

- The 3 strikes that fail the r2 metric are identical before and after, and all fail after landing. Two are head-on hits ridden backwards at the thief's speed (0.14). One turns a corner where rows are 17 % taller than columns.
- Strips (`frames/after|before/`): C1 chase start (seed 4, k2753), C2 and C3 quick re-chase (seed 20 k1856, seed 10 k2984), S1 strike-under (seed 2, k1494).

### Pickup, flare, breath, busy (fx2, seed 2 → 8, `data/fx_final_*`)
- **Pickup visible frames** (after minus before, crop diff > 400): 6 frames at 60 Hz on the default page (2357, 3019, 3136, 2427, 1498, 630, then 72). Env: 5-6 frames. Reduced motion: 6 frames, a monotone fade with no swell. At dt 33: 3 frames.
- **Breath:** the max changed-pixel fraction per frame is 0.98 % on the default page and 1.9 % on env (at the commit frame). Pre was 1.77 % at the commit frame. Reduced motion: 0.5 %. All are far below the 50 % limit.
- **Busy flags:** `hunterBusy` and `breathBusy` showed 0 mismatches over 2,187 frames (261 hunter frames; 26 breath frames = 2 commits × 13).
- Strips: `pick_marks.png`, `pick_full.png`, `flare.png` and `breath.png` in each `fx_final_*` folder.

### Gates (final build 702030f5 / 21fb8580, logs in `gate-logs/`)
| gate | result |
|---|---|
| `_qa-ghost-trace --build=W` | 6/6 GREEN |
| `_qa-xl-play --core` | 54/54 in 4 of 4 runs (`xp-core.final-1..4.log`), 1c dE00 17.3 |
| `_qa-hit-visible` | default 5/5 GREEN, H2b 0.768; env 5/5 GREEN, H2b 0.761 |
| `_qa-lavabounce` | 5/5 GREEN, LB5 0.68 |
| `_qa-warden-shadow` | default and env RED on W1, W2 and W4. This is the known red from r2, unchanged; the gate was not edited. |

### Page weight (cold load, cache off, `tools/v/vweight.mjs`)
| page | r3a | pre | margin under 10 MiB |
|---|---|---|---|
| desktop default | 9,999,924 | 9,990,188 | 485,836 |
| desktop env | 10,405,338 | 10,395,602 | 80,422 |

Weights were measured on dc6760c5. The final xlplay.js is 612 B larger, which leaves an env margin of about 79,800 B.

### Frame times (lite hitch probe, 3 runs per build, after and before interleaved; `tools/hitchall.sh`, `data/hitch_L_*.json`, summary in `data/logs/hitchsum_final.txt`)
The md5s served were checked at the start and end of the series (`data/logs/hitch_served_final.txt`): after 702030f5 / 21fb8580, before 9079abde. Each value is the worst frame in ms for runs 1 / 2 / 3.

| config | tag | r3a | pre |
|---|---|---|---|
| desktop default 1x | run | 34.6 / **53.6** (1 frame > 50) / 35.2 | 105.5 / 88.6 / 88.1 |
| desktop default 1x | celebrate | 18.4 / 18.5 / – | 18.1 / 20.0 / 18.7 |
| desktop default 1x | warden withdraw | 18.4 / **158.4** / 18.5 | 156.7 / 18.6 / 141.1 |
| desktop env 1x | run | 20.1 / 19.2 / 21.2 | 73.0 / 106.2 / 89.6 |
| desktop env 1x | celebrate | 18.6 / 18.5 / 18.5 | 18.6 / 18.3 / 18.4 |
| desktop env 1x | warden withdraw | 18.4 / 18.6 / 18.6 | 105.6 / 159.1 / 124.1 |
| phone 4x CPU env | run | 89.3 / 106.5 / 86.8 | 107.1 / 89.4 / 88.6 |
| phone 4x CPU env | celebrate | 35.2 / 105.6 / 105.4 | 124.7 / 18.5 / 18.7 |
| phone 4x CPU env | warden withdraw | 139.2 / 177.3 / 193.8 | 36.0 / 139.6 / 160.0 |

– = no celebrate frames in that run. The earlier series on 601d6c8f is in `data/hitch_prev_601d6c8f/`.

## Open points
1. **The < 50 ms criterion is only partly met.**
   - Desktop env: met in 3 of 3 runs.
   - Desktop default: run 2 had one 53.6 ms run frame and a 158 ms warden-withdraw frame. The withdraw spike is now intermittent on both pages (earlier series: env 1 of 3).
   - Phone 4x CPU: frames over 50 ms in run, celebrate and withdraw in BOTH builds, so this is CPU-throttle-bound. The withdraw spike is worse after (139-194 ms vs 36-160 ms).
   - Next try: warm the hunter sheets at alpha 0.5 and under scale too, and the withdraw fade state itself. Then re-check 1c, which is sensitive to the warm.
2. **xl-play 1c sits 0.3 above the owner floor** (17.3 vs 17). The warm moves it (see the hitch section). Any future warm change must re-run 1c several times.
3. **Seven strikes are drawn under the thief at contact.** This is the MINOR-1 look change (the chaser goes on top only after 100 ms of chase). Strip S1 looks right, but the owner should see it.
4. **MINOR-3 remains structural after landing.** 3 of 73 strikes fail the r2 metric, the same 3 before and after; all are monotone to landing.
5. **`fx2` phone probe is invalid** (all zeros, wrong path). Pickup and breath were measured on desktop only.
6. **Phone env logic, run 1: DIFF from frame 0 of seed 2** (round 2,526 vs 2,529 frames). It ran while 6 gates ran at the same time. A rerun alone was EQUAL (24,442 / 24,442), and dc6760c5 was EQUAL. This looks like harness start timing under load, but it is not proven.
7. **`_qa-warden-shadow` is red** (W1, W2, W4), unchanged from r2 and waiting on the owner ruling.
8. The motion metrics were measured on R3b (55c2cde7), not re-run on the final md5 (paint-only changes since).
