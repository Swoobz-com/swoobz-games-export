# Swoobah Man: why the monsters "jump to the thief" and why running is not smooth

Diagnosis by measurement only. No game file changed. Build under test: worktree `C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man/`, `js/xlplay.js` md5 bbf3eed0d086d5a7ed14021b25765d50 (re-checked at the end), page `boardxl.html?env=new`. All evidence is in this folder (`diag/`).

## 1. Method and what was captured

- Headless Chrome (puppeteer-core), every drawImage call hooked, stack-attributed to drawPlayer / drawHunter / drawGhosts. Per frame, per actor: round time, logical cell (col,row,prog), the DRAWN screen position (centre of the painted rectangle, plus the ink centroid and the foot point), state/stage, alpha, clip.
- Headless rAF is unthrottled (about 220 Hz), so the live runs wrap rAF in a 60 Hz grid (`page-lib.js`, `D.vsync`). Result: 22336 of 22353 desktop frames land in exactly one 16.667 ms slot (99.9 %); 159 of 22534 slots dropped (0.7 %), phone 103 of 19188 (0.5 %). Dropped slots are listed as CAPTURE ARTIFACT rows and are not counted as game events. Game logic dt was 16.666-16.667 ms on every live frame.
- Rounds (each from run-up to settled, plus a 400 frame tail so the real bust lunge and the catch are inside the capture):

| Run | Viewport | Rounds (seeds) | Frames | Clock |
|---|---|---|---|---|
| live-desktop | 1600x900 (canvas 1568x746) | 8 (2,8,20,23,34,40,39,11) | 22353 | real rAF, 60 Hz grid |
| live-phone | 390x844 touch (canvas 390x547) | 7 (2,8,20,23,34,40,11) | 19063 | real rAF, 60 Hz grid |
| live-desktop-b / live-phone-b | desktop / phone | 2 each (8,20), long tail | 5969 / about 6000 | script B real busts |
| synth-desktop-16.667 | desktop | 8 | 24434 | virtual clock, fixed 16.667 ms |
| synth-desktop-33 | desktop | 8 | 13948 | virtual clock, fixed 33 ms |

- Seeds were chosen from a logic-only scan (`data/explore-*.json`) so every round has fake warden busts of script A and B and at least one real bust. Rounds are seeded by patching `crypto.getRandomValues`; the thief is steered by the deterministic walker from `_qa-xl-play.mjs`.
- Per round: 4.0 ghost strikes, 5.9 warden episodes (47 in 8 rounds, 6 real busts live, 8 synthetic), 1.1 warden tunnel wraps.
- Raw frames: `data/*.ndjson`. Derived: `data/*.events.json` (every event), `*.table.json`/`*.table.txt` (aggregated), `*.deep.json` (per episode), `*.smooth.json` (smoothness). Scripts: `harness.mjs`, `page-lib.js`, `analyze.py`, `tables.py`, `deep.py`, `smooth.py`, `strip.mjs`, `mkstrip.py`.
- Reported steps are painted-rectangle-centre displacement between consecutive frames, camera shift removed, in cells (normalised by measured px-per-cell at the actor) and in screen px. Median per-frame speed per actor over the whole round set: thief 0.120 cells/frame, each ghost 0.060, warden 0.269. A step is listed when it exceeds 1.5x that median. "by" says if the logical anchor moved (anchor) or only the sprite/pose changed (paint).

## 2. Discontinuity table (60 Hz live; desktop 8 rounds, phone 7 rounds)

Source: `data/live-desktop.table.txt`, `data/live-phone.table.txt` (and `data/live-*-b.table.txt` for the script B lunge). px = median / max. "Visible" = inside the canvas at the time.

| Actor | Class | Count per round, desktop (phone) | Size in cells, median / max | Size in px, desktop; phone | Driver | Cause (file:line) |
|---|---|---|---|---|---|---|
| Ghost | speed change: patrol to chase | 3.9 (4.0) first frame at the new speed; 165.5 (156.3) chase frames per round | step 0.060 to 0.467 cells/frame in ONE frame (7.8x), then constant 0.466; start frame 0.48 / 0.57 | 8.5 / 10.4; 10.6 / 12.6 (chase frames 8.0 px, patrol 1.2 px) | anchor | `xlplay.js:6655` picks `TIK_RUN_CELLS_PER_S` (28.0, `:3796`) instead of `GHOST_SPEED_CELLS_PER_S` (3.6, `:1181`) the moment `onTik()` (`:6710`, called from `:4208`) sets `play.tik`; no ramp, no wind-up |
| Ghost | strike/lunge: pop onto the thief | 4.0 (4.0); 100 % visible | 0.657 / 1.113 (synthetic max 1.456) | 11.1 / 20.5 (synthetic max 38.8); phone 14.1 / 25.2 | anchor | `:6831-6835`: during the strike the ghost is drawn at `screenPos()` (the thief's fractional position) while its own logical position is the thief's whole cell (`:6657`, `:6670`); the offset jumps in on the first strike frame |
| Ghost | catch/withdraw: strike end snap-back | 4.0 (4.0); 100 % visible | 1.532 / 2.22 | 27.4 / 42.8 (synthetic max 60.2); phone 34.5 / 52.1 | anchor | `:6649` ends the strike after `TIK_STRIKE_MS` 180 ms (`:3797`, 11 frames); `ghostScreen` (`:6829`) then returns the patrol pose at `g.col,g.row`, the cell where it caught the thief. The thief walked on in those 11 frames (32 of 32 strikes: thief still walking) so the ghost reappears 1.5-2.2 cells behind |
| Ghost | turn | 85.1 (83.6) | 0.326 / 0.421 | 5.6 / 8.1; phone 6.8 / 10.3 (normal frame step 1.2 px) | paint | `:6754` anticipation squash ends at full (1 + SQUASH) then `:6759` follow-through stretch starts at full (1 - STRETCH) in the next frame, and `:6767` lean starts at full value (`easeOutBack` = 1 at the turn); wide-short to narrow-tall in one frame |
| Ghost | tunnel wrap, clip switch | not observed | | | | ghosts cannot take the tunnel (`ghostOpen`, `:6569`); clip field stayed empty in every ghost frame |
| Warden | spawn/appear | 5.88 (6.14; only 17 of 43 on screen) | draws first frame at full alpha: `ga` = 1 in 47 of 47 episodes; first drawn 10.1 cells (min 5.4, max 55.7) from the thief, 32 of 47 within 12 cells | pop-in, no step to measure | n/a | spawn at `HUNTER_SPAWN_DIST` 11 lane squares (`:3930`), hunter object `:4577-4592`; `drawHunter` (`:6416`) has no alpha ramp. Intended by the design note at `:95-98` ("alleen maar op het bord spawnen") but nothing softens the appearance |
| Warden | vanish (withdraw ends) | 4.88 (5.14; 19 of 36 on screen) | disappears at full alpha 39 of 39 | pop-out | n/a | withdraw end, `:4701-4703`; no fade |
| Warden | tunnel wrap | 1.12 (1.29; desktop both ends on screen 9 of 9; phone both ends 0 of 9, one end 5 of 9) | 55.6 / 58.0 | 925 / 990 desktop; phone 1127 / 1205 (plate px) | anchor | `hunterSegment` `:4546-4549` marks the 56-column tunnel step; `hunterPos` `:4664-4667` slides him OFF the edge and the next segment starts at the far mouth instantly. 9 of 47 episodes spawn more than 30 cells away because the 11 lane squares run through the tunnel |
| Warden | turn (in stage) | 3.75 (4.14) | 0.54 / 0.648 | 8.9 / 11.6; phone 10.8 / 14.2 (normal 5.3 px) | paint | facing change swaps the sprite sheet; box centre moves while the anchor does not (30 of 30 events flagged `face`) in `drawHunter` `:6416-6512` |
| Warden | clip switch | 1.62 (1.86) approach to search; 0.12 in-stage | 0.638 / 0.816 | 10.5 / 13.4; phone 12.9 / 16.3 | paint | `hunterClip` `:6342` picks another sheet when the stage changes, centre offset differs |
| Warden | approach, lunge, catch, withdraw as moving | not observed as a step | approach constant 0.269 cells/frame (sd 0.0012); real lunge 0.86-0.94 cells in 4 frames = 0.215-0.235 cells/frame, below his own median | | | `:4526-4538`, `:4532-4533`; the lunge is slower than his approach (live-desktop-b seeds 8, 20: 0.94 and 0.89 cells in 4 frames; live-phone-b same) |
| Thief | turn | 16.5 (15.7) | 0.237 / 0.316 | 3.9 / 5.8 (normal 2.35 px) | paint | direction change swaps the sheet in `drawPlayer` `:5987`; box centre shifts 1.7x the normal step |
| Thief | other paint | 7.6 (7.3) | 0.194 / 0.40 | 3.5 / 6.4 | paint | sheet frame changes |
| Thief | state reset: Buster snaps him to the square | 1.0 (1.0) | 0.225 / 0.244 | 4.2 / 4.6 | paint | `onBuster` `:4571` sets `play.prog = 0` for real and fake busts alike; its own comment (`:4568-4570`) says the snap makes the walk destination and the drawn position the same point |
| Thief | tunnel wrap | not observed (the walker never entered the tunnel) | | | | `screenPos` `:4144` has the same off-the-edge rule as the warden |
| Camera (phone) | snap | not observed (largest step on a one-slot frame 13.0 px; 7 of 19063 frames over 8 px, six in the run-up and one of 8.0 px in play) | | | | `xlmobile.js:171` snap branch never fired |

Same on 16.667 ms and 33 ms fixed steps (`data/synth-desktop-*.table.txt`): strike pop 12.9 / 26.5 px at 16.667 ms and 17.4 / 38.6 px at 33 ms, snap-back 29.0 / 42.7 px and 27.0 / 41.7 px, tunnel wrap 925 / 995 px and 991 px max. The big jumps do not depend on the frame step; they are logic-to-paint rules, not frame drops. At 33 ms the warden rows are inflated because his steady 0.53 cells/frame is above 1.5x the all-frame median 0.193; only his spawn, vanish and tunnel wrap numbers mean anything there.

## 3. Ordinary-run smoothness (no event in progress)

Source: `data/live-desktop.smooth.json`, `data/live-phone.smooth.json`, `data/synth-desktop-33.smooth.json`. Speeds in cells per frame; cv = standard deviation / mean.

| Measure | Thief | Ghost patrol (4 ghosts) | Warden |
|---|---|---|---|
| Logical anchor speed, 60 Hz desktop | 0.1200, sd 0.0006, cv 0.5 % (15143 frames) | 0.0600, sd 0.0000 (11949-13610 frames each) | 0.2689, sd 0.0012 (2140 frames) |
| Painted rectangle speed | mean 0.1199, sd 0.0099, cv 8.2 %, p5-p95 0.1164-0.1214 | mean 0.0595-0.0597, sd 0.0026-0.0033, cv 4-5.5 % | mean 0.2677, sd 0.0066, cv 2.5 % |
| Painted ink centroid (includes the walk bob) | sd 0.0170, cv 14.1 % | sd 0.0089-0.0103, cv 15-17 % | sd 0.0160 |
| Frames where position does not advance | painted 0.033 %, anchor 0 % | 0 % | painted 0.047 % |
| Screen px per frame | 2.35, sd 0.51 | 1.11-1.22, sd 0.23-0.28 | 5.28, sd 0.99 |
| Walk-cycle sprite step | every 3 frames 3837 times, every 2 frames 1389, every 1 frame 84; distance per step 0.325 cells (sd 0.059, cv 18 %) | every 5 or 6 frames (about 2000 of 2200); 0.316-0.320 cells per step | every 2 (378) or 3 (277) frames; 0.642 cells per step |

- Position advances in every frame at 60 Hz and the anchor speed is constant to 0.5 %. Ordinary straight running is smooth in the logic and in the drawn position.
- Walk phase follows distance, not the clock: `playerWalkPhase` `xlplay.js:5934` (4.0 cells per cycle, `:314`), `ghostWalkFrame` `:6852`, warden `:6438` (8.0, `:320`). The only irregularity is quantisation: one sprite step is 2.78 frames for the thief, so the cadence alternates 3,3,3,2 frames (26 % of steps are short). A real property of a 12-frame cycle at 60 Hz, small.
- The visible ordinary-run bumps are the thief turn sheet swap (16.5 per round, 3.9 px against 2.35 px normal, table above) and, for ghosts, the 85 turn-lean snaps per round (5.6 px against 1.2 px).
- Phone (390x844): logical numbers identical (thief anchor 0.1200, sd 0.0006). On screen the camera makes it uneven (`xlmobile.js:161-183`): camera step per frame while the thief walks, mean 1.88 px, sd 1.19, zero in 21.5 % of 12898 frames (dead zone 22 % of the canvas, `xlmobile.js:54`), rounded steps 0:2785, 1:1541, 2:3770, 3:4418, 4:381; step to step change mean 0.37 px, p95 1.0, max 4.1 px. Thief on-screen speed cv 0.98 (desktop 0.22); ghost patrol on-screen cv 0.47 (desktop 0.21). Causes: dead zone, the ease reads wall-clock `performance.now()` (`xlmobile.js:166-176`, half-life 110 ms), and the view is rounded to whole pixels (`boardxl.js:287-290`). Part of the step-to-step spread may come from my vsync emulation jitter (callback 1.7 ms p50, 26.6 ms max); the size of that part is not separable here.
- 33 ms fixed steps (30 Hz): logic dt exactly 33 ms; thief 0.2376 cells/frame (4.65 px), ghost patrol 0.1188, chase 0.924 (15.7 px per frame), warden 0.532; thief sprite steps every 1 (3062) or 2 (2017) frames, distance per step cv 0.35 (60 Hz: 0.18). So at 30 Hz the walk cadence is twice as uneven and every per-frame hop doubles.
- Strike pop and snap-back sizes do not change with the frame step (section 2), so those are not frame-rate artefacts.

## 4. The three worst events, frame strips

Strips are real canvas crops, one panel per 16.667 ms frame, replayed deterministically from the seed on the virtual clock (`strip.mjs`, `data/strip-spec.json`). They are the worst instances in the synthetic 16.667 ms data; the live medians are in section 2.

1. Ghost strike and snap-back, seed 11, ghost 0 (ghost chases at 8 px per frame, lands on the thief, hops back 183 ms later).
   - `data/strips/B-ghost-strike-and-snapback.png`: frames 1322-1325, the ghost runs up behind the thief, then at frame 1324 it is drawn on the thief's spot, a 38.8 px pop; the thief sprite is no longer visible in frames 1324-1325.
   - `data/strips/B2-ghost-snapback.png`: frames 1333-1336, at frame 1335 the ghost is back on the lane, 60.2 px (2.05 cells) away from the thief in one frame.
2. Warden tunnel wrap, seed 40, frames 1428-1433 (`data/strips/A-warden-tunnel-wrap.png`): the warden is at the right-hand tunnel mouth in frames 1428-1430 and in frame 1431 he stands next to the thief at the far left, 995 px (58.0 cells) in one frame, 23.85 s into the round.
3. Warden pop-in, seed 2, frames 440-445 (`data/strips/C-warden-popin.png`): nothing in frame 441, in frame 442 a fully opaque warden 9.2 cells from the thief; the next 38-41 frames he runs at the thief at 0.269 cells per frame.

Ranking of the three worst and what the owner most likely saw:

1. Ghost strike sequence: 4.0 per round (every round, every strike while the thief is walking, 32 of 32), 100 % on screen on desktop (32 of 32) and phone (28 of 28). It chains three things within one second: a 7.8x speed step (18.5 cells run in a median 40 frames), a 11-26 px pop onto the thief and a 27-52 px snap-back. Most likely the owner's "monsters jump to the thief": the only monster event that happens to the thief on every round, every time.
2. Warden tunnel wrap: biggest single step (925 / 990 px, 55.6 / 58.0 cells, 207x the warden's own median per-frame step), 1.12 per round, 9 of 47 warden episodes, visible on desktop (9 of 9); on a phone it happens off screen. It looks exactly like a monster teleporting to the thief.
3. Warden pop-in at full alpha, 5.88 per round, 5.4 to 12 cells from the thief in 32 of 47 episodes, plus the pop-out at the end of a withdraw (4.88 per round). Always visible on desktop, on phone 17 of 43.

I cannot tell from the data which of these the owner meant, or whether the owner looked at desktop or phone. If the owner means ghosts, it is 1; if the warden, 2 or 3.

## 5. Repair direction per class (nothing applied)

"Presentation only" = writes only draw-time values; eat events, `play.hitAtMs`, `strikeAtMs`, `g.col/g.row`, hunter path and stage timing stay byte-identical.

| Class | Direction | Line(s) | Logic or money timing? |
|---|---|---|---|
| Ghost strike pop | Blend the drawn position from the ghost's own cell to `screenPos()` over the first 3-4 strike frames (u below about 0.1 of `TIK_STRIKE_MS`) instead of switching at once | `xlplay.js:6831-6835` | Presentation only |
| Ghost strike snap-back (largest regular ghost hop) | At the end of the strike keep a paint-only stamp (screen point + time) next to `play.tik = null`; `ghostScreen` blends from that point to the patrol pose over about 250 ms | `:6649` (stamp), `:6814-6829` (blend) | Presentation only. Re-basing `g.col/g.row` onto the thief's cell instead would change later ghost picks, so not that |
| Ghost speed step (3.6 to 28 cells/s in one frame) | Presentation: a 4-6 frame wind-up pose started from `onTik` (read like `ghostTurnLean`), plus a short paint-side low-pass on the drawn position blended into the strike blend above. Speed ramp in the walker is the other way | `:6710-6721` (stamp), `:6738-6776` (pose), `:6816` (low-pass); logic ramp would be `:6655` | Wind-up and low-pass are presentation only. A speed ramp at `:6655` moves the contact instant (about 75 ms for a 150 ms linear ramp), so it touches catch timing and needs the owner's decision |
| Ghost turn snap | Start the stretch from the squash end value and ease the lean in, so the pose is continuous across the junction | `:6754`, `:6759`, `:6767` | Presentation only |
| Warden pop-in and pop-out | Alpha ramp from `h.t` (about 150 ms in; about 150 ms out at the end of withdraw), the same for real and fake busts | `:6416` (`drawHunter`), spawn `:4577-4592`, withdraw end `:4701-4703` | Presentation only |
| Warden tunnel wrap | Mirror the exit slide as an entry slide: `hunterSegment` also reports that the previous step was wrapped, `hunterPos` offsets by minus d x square x (1 minus p) on the next segment, so he enters from beyond the far edge | `:4516-4550`, `:4659-4670` | Presentation only; the wrapped step already costs one `HUNTER_STEP_MS` and the following step keeps its 62 ms. Moving the spawn so it never uses the tunnel (9 of 47 episodes) would be a logic change, not proposed |
| Warden turn and clip switch | Anchor the sheet on the foot point (recorded as `feet`) instead of the box centre so a sheet swap does not move the figure | `:6342`, `:6416-6512` | Presentation only |
| Thief turn, Buster snap | Same foot anchoring in `drawPlayer`; ease the 4.2 px snap of `prog = 0` in the paint | `:5987`, `:4571` | Presentation only (keep `play.prog = 0` as is) |
| Phone camera stop-start | Feed the ease the clamped game dt instead of wall-clock `performance.now()`, carry the camera at sub-pixel precision instead of `Math.round`, and revisit the 22 % dead zone | `xlmobile.js:54`, `:166-176`; `boardxl.js:287-290` | Presentation only |
| Walk sprite cadence 3,3,3,2 frames | Leave; only a finer cycle or sub-frame blend would change it | `:5934`, `:6852` | Presentation only, low value |

## 6. What could not be measured

- Real display refresh, GPU and compositor pacing, and a real phone. Headless rAF is unthrottled, so the live runs use an emulated 60 Hz grid; a real phone dropping or delaying frames is not covered. The game clamps one frame at 50 ms (`xlplay.js:3915`), so on slow devices time slows; not measured.
- Photons: I log the canvas draw calls and canvas snapshots, not what the screen shows. The strips are canvas crops.
- Human steering. The thief is steered by a deterministic walker; real players turn at other moments, and the thief tunnel wrap never happened. Camera snap on a phone never fired.
- Foot sliding against the ground (no foot-plant measurement), audio sync, and anything on desktop browsers other than Chrome.
- Only seeds with fake busts enabled and a known real bust were used (8 desktop, 7 phone, plus 2 each with long tail); the number of real warden busts is 6 live, 8 synthetic, 2 + 2 extra.
- Phone camera step spread: part may be my vsync emulation jitter; not separable.
- Console: every run shows one 404, it is `/favicon.ico` (curl returned 404); the extra desktop run shows one refused connection while my static server restarted, after the art-ready gate had passed.
- Not observed (no instance in any capture): warden lunge or catch as a jump (the lunge is 4 frames at 0.215-0.235 cells/frame, slower than his approach), thief and ghost tunnel wrap, ghost clip switch, warden withdraw as a moving jump, phone camera snap.

## 7. Housekeeping

- Nothing in the worktree or the main folder was edited; `_qa-player-art` was not run. `xlplay.js` md5 before and after: bbf3eed0d086d5a7ed14021b25765d50.
- Files outside `diag/` that changed in the last hours: `.impeccable/hook.cache.json` (a hook cache, 22:49, 417 bytes, in both the worktree and the main folder) and the main folder `HANDOFF.md` (written by the parent session; I have no write tool and my shell writes went only to `diag/`). No game, gate or asset file in either tree is newer than 2026-11-13 23:41. The 332 modified/untracked entries in the worktree `git status` all pre-date this run.
- My static server (`node serve.mjs 5479`, worktree root) was started by me and stopped by pid at the end. The other `serve.mjs` instances (ports 5470, 5471, 5816) belong to other work and were not touched.
