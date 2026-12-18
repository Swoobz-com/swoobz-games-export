# ALIVENESS PLAN — SWOOB KENO d14 (aliveness-director, 2026-09-21)

Scored from `output/shots-chest/*.png` (21 real renders, frozen tree `output/d14-chest-tree-hashes.txt`) + source read of `js/game.js`, `js/chest-ceremony.js`, `framework/arcade.css` 507-781, `framework/motion.js`, `framework/audio.js`. Ref = `art/directions/d14.jpg`. No server started. Jev (choice `first_sprint`): **phone_environment 0.73** / cannon_beat 0.25 / timing_language 0.02 / audio_bed 0.00, **confidence 0.63**; noul `needs_judgement` 0.56. Advisory; the ranking below is mine.

## 1 · SCORE — 10/30, VERDICT **BLOCKED** (Dimension 2 = 0, perf gate UNVERIFIED, depth floor missed)

**Perf gate FIRST: UNVERIFIED — not a pass.** The only datum is verotty S5 "0 long tasks at 4x CPU"; no frame rate was measured under the 1470 ms ceremony. Headless rAF counts are not a frame rate (a throttled tab reports 191 fps because it never presents). Until a real Pixel 7 trace exists under `settleChests` with 10 chests the total is not certifiable, and D1/D5 are capped at 3. Two standing perf defects: `will-change: transform, filter` on `.raft-face` (arcade.css:596) promotes **all 40 cells forever** for an animation that touches at most 10 of them for 430 ms; `ladder.scrollTo({behavior:'smooth'})` (game.js:156) is an unbounded UA-owned duration inside the reveal loop.

| # | Dimension | Score | Evidence |
|---|---|---|---|
| 1 | Input Reactivity | **2** | Pick is answered (boat, `desktop-picked-3.png`) and money tweens 420 ms out-cubic (`motion.js:36`), but the ack is on `click`, not `pointerdown` (game.js:97), and the PLAY disc plus every `.btn` carry `transition: transform 0ms` (arcade.css:128,135) — the primary control **cannot** bounce. |
| 2 | Idle Life | **0** | `desktop-idle.png`: the harbour is one static PNG. Zero animated elements — campfire not flickering, sails not filled, no water, no flag, no bob. `pixel7-idle.png` and `pixel7-hit-transform-mid.png`: **there is no harbour at all** — the backdrop is gated behind `@media (min-width:1024px) and (orientation:landscape)` (arcade.css:767), so on the target device the game is wooden tiles on a black field. Not a particle violation (the build is slop-clean); a 0 for pure absence. |
| 3 | Hit / Win Choreography | **3** | Real structure exists: 80 ms hit-stop (measured 80-86), squash-lift-chest 430 ms, 70 ms stagger, two-hump glow, coins. But the headline is a text plate (`desktop-win-open.png`), there is no 165 ms board-level aftershock, no earned cinematic, coins are one radial fan of 10 blobs (artotty: banned pattern), and the causal agent is a generic `<i class="ball">` glyph — nothing fires it. |
| 4 | State-Transition Juice | **2** | Anticipation is the word "drawing..." hard-cut into `status.textContent` (game.js:236); the pill transitions `color` only (arcade.css:73). Recovery exists (`holdResult`, 180 ms plate). Three channels are half-present: text plus ladder colour plus board, but the value channel snaps. |
| 5 | Audio-Motion Sync | **2** | `framework/audio.js` is an RG-C5 model citizen (every `play*()` zero-param, every Hz/ms a const, no loss cue). But `playHit()` fires at the TOP of the step (game.js:248) and the ball lands 320 ms later — a **320 ms lead, 4x the 80 ms window**. Chest land, chest open, coins, sink, plate and count-up are all silent. No bed, no music. |
| 6 | Spatial Depth & Parallax | **1** | `.ground` is one `center/cover` image; `.board` has a static `translateY`. Zero differential rates. In portrait the depth layer does not exist. The only depth cue is `raft_cell_shadow.png`. |

**Category floor (drop/reveal profile, nearest to keno): D6 >= 4 required, measured 1. FLOOR MISSED, blocking.**

**Static smells present — 6 of 12:** #4 dead-still idle · #5 controls silent on touch-down · #8 audio not paired to visual ·
#10 world indifferent to a major event (a 10.00x win moves zero backdrop pixels; only `.shake` on `#stage`) · #12
phase-identical states (artotty r2: spent and no-win-dim collapse into one read) · #1 partial (status and plate are fade-only).
**Absent, keep it that way:** #11 particles as atmosphere — the build has none anywhere.

## 2 · d14 DECOMPOSED — what lives in the ref, and what covers it here

**CAUSAL** (tied to game state; nothing here may be ambient):

| element | in d14 | asset on disk | missing |
|---|---|---|---|
| corner cannon FIRING | yes, left cannon mid-shot | `art/r3/gun/gun_{tl,tr,bl,br,left,right}.png` + `measure.json` (per-corner `recoil_axis`, headroom PASS 18-59 px) | all wiring; the plate's corner guns are baked and never move |
| muzzle flash | yes, orange cone at the barrel | `fx/muzzle_0..2.png` 192 px sq, additive_peak_L 190/190/66 | frame timing, additive blend, anchor at the barrel mouth |
| directional smoke puff | yes, ONE puff drifting at the board, dissipating | `fx/muzzle_2.png` (alpha_max 76.5, shoulder 11039 px = the dissipated shoulder) | the drift plus decay timeline |
| shell in flight | implied (cannon fired, raft lit) | `fx/shell_0.png` 40 px sq | the whole arc; today a DOM ball falls straight down 28 px |
| splash on water | yes, foam at raft waterlines | `fx/splash_0..3.png` 160 px sq, alpha 209 to 71 = a built-in 4-frame decay | a miss landing never splashes |
| hit flash | yes, lit raft | `.hit-flash` radial gradient, 42 ms (arcade.css:667) | exists, but sits at z 6 **over the numeral** (second-opinion defect 2) |
| boat wake on pick | yes, foam collar around every picked raft | `fx/wake_0..1.png` 128 px sq | never instantiated; picked rafts sit in dead water |
| raft bloom on lit cells | yes, warm halo on the water | `deck/raft_cell_glow.png` | exists win-only; d14 shows it on **picked** rafts too |

**AMBIENT** (fixed schedule, never keyed to any game state):

| element | in d14 | asset | missing |
|---|---|---|---|
| two dolphins mid-breach | yes | `life/dolphin_{rise,apex,reentry}.png` + `fx/dolphin_splash_0..3.png` | the 3-pose arc, the splash, a fixed schedule |
| kraken tentacle, top-right | yes | `life/tentacle.png` 437x2483 | the curl; needs mesh deform or a 3-pose cut (art task) |
| gulls | 2, in flight | **none** | one sprite plus a procedural cross (art task, cheap) |
| parrots on the palisade | 3, static | baked in the plate | a head-turn needs a cut; defer |
| campfire | yes, live flame | flame baked into `backdrop/desktop-d14.png` | the plate owns it; a 2-frame additive flicker blob over it is the cheap fix |
| full sails and flags | yes, wind-filled | baked | needs a cut per sail; defer to r4 |
| sun caustics on the lagoon | yes | none | one tiled slow-panning caustic overlay at 8 percent opacity |
| water bob of rafts and boats | implied by the waterline foam | — | code only, costs nothing |

## 3 · RANKED BACKLOG (static to active). Rank = leverage / regression-risk.

Every item is transform/opacity only, at most one extra composited layer per moving object, no layout read in any frame, and obeys the **AMBIENT LAW**: no rate, amplitude, schedule or presence of an ambient element may read any game state — not picks, not balance, not payout, not streak, not session. The anti-LDW law at game.js:269-271 is untouched by every item.

**A1 — Overlap the awaited chest transform.** `js/game.js:253`. Push `transformHitToChest(c)` into a `pending[]` array instead of awaiting it; update `renderLadder` and `status` at impact; `await Promise.all(pending)` once, before the miss-settle at line 260. Technique: scheduling only. Perf: removes work, adds none — at most 2 concurrent 430 ms cell transforms, each already its own layer. RG-C5: the transform is unchanged and still identical per event; no timing reads a payout. Effect: a 10-hit round goes **9.3 s to about 5.4 s**. Answers *smooth*. Risk: low (one await moved).

**A2 — The harbour exists in portrait.** `framework/arcade.css:767`. Split the rule: keep the desktop plate in the landscape query, add a portrait rule using the same `desktop-d14.png` at `background-size: cover; background-position: 50% 34%` behind an `rgba(6,14,20,.34)` scrim so the board stays legible, until the real phone plate lands (a Tim credit call; `backdrop/phone-d14.png` is a rejected candidate and must NOT be wired). Technique: static layer, one paint. Perf: one background image, decoded once, no per-frame cost. RG-C5: decoration only. Effect: the environment stops being absent on the device Tim plays on. Answers *environment leeft niet*. Risk: medium-art (the crop may put a jetty under the board — verify against the frozen live-rects before shipping).

**A3 — The harbour breathes: ONE 0.04 Hz swell.** `framework/arcade.css` (new `@keyframes gfx-swell`) plus `.ground` in `index.html`. `.board` and `.ground` animate a **25 s linear** loop: `translateY +/-3px rotate .25deg` on the board, `translateY +/-6px` on the ground — different amplitudes on one period is authored differential depth. Perf: exactly **2** promoted layers, compositor only, no layout. RG-C5: period and amplitude are CSS consts, identical forever. Motion-director: not drift, not dust — a named swell with a period. Effect: idle life 0 to 3, depth 1 to 3. Answers *environment leeft niet*. Risk: low.

**A4 — Boats and chests rock on the swell.** `framework/arcade.css` `.pick-boat` / `.chest`: a 3.4 s `+/-1.6deg` rotate loop, per-object phase via `animation-delay: calc(var(--phase) * -1ms)` with `--phase = (cellIndex * 137.5) mod 3400` set once when the cell is built (game.js:89-98). Perf: at most 10 boats/chests exist at once and each **already** carries `will-change: transform, opacity` — no new layers. Also scope the `.raft-face` will-change (arcade.css:596) to `.cell.hit-transform`, dropping 40 permanent layers to at most 2. RG-C5: the phase comes from the **cell index**, never from the draw, so cell 17 rocks identically whether it wins or loses. Effect: the boats stop being decals. Answers *boten levendiger*. Risk: low.

**A5 — The cannon beat** (full spec in section 5). New `js/cannon.js`, an FX block in `framework/arcade.css`, one `.fx-layer` node in `index.html`. Replaces `dropBall` in the reveal loop. Technique: sprite sequence (muzzle 3 frames, splash 4 frames, `steps(1,end)`) plus one transform-driven shell node. Perf: at most **3** live FX nodes at any instant (recoiling gun, shell, smoke), each a single absolutely positioned transform/opacity layer; sprite sequences are `background-position` swaps on a preloaded image, no decode in frame. RG-C5: flight time, arc height, recoil and smoke are module consts, identical for hit and miss — the outcome is revealed **only at landing** — and which gun fires is a pure function of the cell index. Motion-director: one directional puff that dissipates in 420 ms; not a fog, not an emitter. Effect: the draw gets a cause. Answers *kanonschoten* and *smooth*. Risk: **high** (new subsystem, new timing contract, needs its own probe set).

**A6 — Press-bounce on every control.** `framework/arcade.css:128,135` plus `js/game.js:97,193-205`. Delete `transition: transform 0ms`; add `transition: transform 90ms var(--ease)` and a `.pressed { transform: scale(.965) }` toggled on `pointerdown` / `pointerup` / `pointercancel`; move `A.playPick()` to the pointerdown handler while the state toggle stays on `click`. Technique: Technique 1 press-bounce, ack decoupled from settlement. Perf: one transform on the touched element. RG-C5: the same bounce for every control at every bet. Effect: sub-100 ms ack. Answers *smooth*. Risk: low (guard the double-fire).

**A7 — Picked rafts sit in foam; lit rafts bloom.** `framework/arcade.css` plus `js/game.js:25-41`. Add `fx/wake_0.png` as a `.pick-wake` layer under the boat, fading in over 180 ms with the pop and cross-swapping to `wake_1` on the 3.4 s rock; put `raft_cell_glow.png` at a constant `opacity .28` on `.cell.picked` (the win ceremony keeps its own 0.85/0.55/0.75 humps). Perf: at most 10 extra layers, opacity only. RG-C5: the picked bloom is identical for every pick at every bet and carries no value information — it marks a **choice**, not a reward. Effect: the board stops being tiles on glass. Answers *boten levendiger* and *environment*. Risk: low-medium (must not out-read the win glow — cap 0.28 against 0.85).

**A8 — The living backdrop layer.** New `js/harbour-life.js` plus a canvas element `.harbour-life` over `.ground`. ONE rAF on a **30 Hz** dt gate (refs, never state) drawing at most 5 sprites: dolphin breach (`rise`-`apex`-`reentry` plus `dolphin_splash_0..3`) every **22 s**, gull cross every **14 s**, tentacle curl every **31 s**, campfire flicker (2-frame additive, 0.8 Hz, +/-6 percent scale), caustic overlay panning 0.6 px/s at 8 percent opacity. The periods are co-prime so they never sync into a pattern a player could read. Technique: canvas2d mechanic (one loop, dt from `performance.now()`, DPR capped at 1.5, pauses on `document.hidden`). Perf: at most 5 `drawImage` per tick at 30 Hz, under 0.9 Mpx fill, one canvas layer, zero DOM. RG-C5: the schedule is a module const seeded by nothing — **a dolphin never breaches because someone won**. Motion-director: discrete scheduled events with a beginning and an end, not an infinite drift. Effect: idle life 3 to 5, smells #4 and #12 closed. Answers *environment leeft niet*. Risk: medium (new render loop; profile it under the ceremony).

**A9 — Kill the hard cuts.** `js/game.js:236,255,283-285` plus `framework/arcade.css:73`. A 120 ms out / 140 ms in opacity + 2 px Y swap on `status` text (one helper, identical for every message), `C.bump()` on `winV` at settle, and replace the smooth-behaviour `ladder.scrollTo` (game.js:156) with a 260 ms `EASE.outCubic` tween of `scrollLeft`. Technique: Pattern B value-tick. Perf: two opacity layers. RG-C5: the same envelope for "no pay" and for "+9.00". Effect: the last snapping surface in the build goes away. Answers *smooth*. Risk: low.

**A10 — One world response to a win.** `js/game.js:280`. On `won === true` only, the harbour swell takes **one** 1.2x deeper trough (a single 1.4 s cycle, then back to the const loop). RG-C5: identical for 1.01x and 1000x — it says *a win happened*, never *how big*. RG-C1: never on a loss and never on a payout above 0 but below the wager. Effect: closes smell #10. Answers *environment*. Risk: low.

**Not on this list, deliberately:** every artotty r2 art item (lit register L >= 200, cream/silver chest, 3-plank raft, the grey spent slab, the 12-coin arc). They are real and they are art backlog; none is a motion gap and none belongs to a game-feel engineer.

## 4 · THE SMOOTH EFFECT — one motion language

| surface | today | verdict |
|---|---|---|
| `.cell` hover/press | `transform 80ms var(--ease)` | keep; no pressed state exists, see A6 |
| `.btn`, PLAY disc | `transform 0ms` (arcade.css:128,135) | **dead control**, see A6 |
| status pill | `color 200ms ease`, text swapped by `textContent` | **hard cut**, see A9 |
| `winV` / `balV` | `countMoney` 420 ms out-cubic | correct, keep |
| ball drop | `dropBall` 320 ms out-expo, straight down 28 px | replaced by the shell arc, see A5 |
| ladder rungs | 260 ms ease colour, plus smooth-behaviour scroll | colour fine; **unbounded scroll**, see A9 |
| boat pop / unpick / sink / hit | 220 / 120 / 280 / 220 with `--ease` and `--leave` | correct family, keep |
| chest land / open | 430, and CSS `--chest-open-ms 300` against JS `WIN_CHEST_OPEN_MS 180` | **two unlinked copies** — single-source first |
| glow ring | 760 ms linear, two humps | correct |
| plate / drawer / toast | 180 / 260 / 150 | correct |
| `.shake` | 180 ms linear, twice | keep (an existing value-keyed tier) |

- **ARRIVE** (entering, landing, settling): `--ease` = `cubic-bezier(.16,1,.3,1)`. Four durations only: **90** press/tick, **180** small arrival, **300** object arrival, **430** transform beat. No other arrival duration may be introduced.
- **LEAVE**: `--leave` = `ease-in`, always **0.55x** its arrival: 120 / 180 / 240.
- **TRAVEL** (an object crossing distance under its own momentum: the shell, coins to apex): **never** out-expo. x is `EASE.linear`, y is a parabola (t squared up, 1-(1-t) squared down). Out-expo on a thrown object is exactly why the current ball reads as UI and not as an object.
- **CONTINUOUS** (ambient): `linear` only, period at least 3.2 s, and exactly one scene pulse at 25 s = 0.04 Hz (A3).
- **STEP** (sprite swaps: chest lid, muzzle frames, splash frames): `steps(1,end)`. A lid does not cross-fade.
- **Banned:** zero-duration transforms on anything interactive, smooth scroll behaviour, any new ease token, any duration off the ladder above.

## 5 · THE CANNON BEAT (the core causal moment)

**Which gun:** a pure function of the cell index — `nearestCorner(i)` by Euclidean distance from the frozen cell rect centre to the four `cut_bbox_in_view` centres in `art/r3/gun/measure.json`. Deterministic and outcome-blind: cell 17 always fires from the same gun whether it hits or misses. Never alternate by outcome. Portrait uses `gun_left` / `gun_right` (recoil axis 0,1) with `base_phone.png`, split by column half.

| t ms | what | how |
|---|---|---|
| 0 | gun recoils | translate **8 px** along `measure.json.recoil_axis` (tl = -0.86,0.51), 90 ms `--ease`; measured headroom 18-46 px, so 8 px never clips |
| 20 | muzzle flash | `muzzle_0 / _1 / _2` at 20 / 70 / 120 ms, `steps(1,end)`, `mix-blend-mode: screen`, anchored at the barrel mouth; node removed at 170 |
| 60 | smoke puff | `muzzle_2` alone: scale 0.7 to 1.35, translate **18 percent** of the gun-to-cell vector, opacity .55 to 0 over **420 ms**, removed. ONE puff, no second emission, no loop |
| 90 | gun returns | 180 ms `--ease` back to rest |
| 40 | shell leaves | `shell_0` travels gun to cell over **260 ms**: x linear, y parabolic, apex **22 percent** of the chord; rotate 180 deg linear |
| 300 | landing | **identical flight for hit and miss.** HIT: the existing 42 ms `.hit-flash` (moved to z 2, under the numeral) then `transformHitToChest` **not awaited** (A1). MISS: `splash_0..3` at 0 / 70 / 140 / 210 ms `steps(1,end)`, removed at 280, cell gains `.drawn` at landing |
| step | cadence | next ball at **300 ms** (was `BALL_STEP_MS` 340) |

**Budget:** 10 balls x 300 = 3.00 s; last impact 3.26; last chest transform ends 3.69; `SETTLE_GAP_MS` 220 = 3.91; ceremony 1470 = **5.38 s, inside 6 s**. Today 9.3 s = `await dropBall(320)` plus `await transformHitToChest(430)` = 750 ms per hit inside a 340 ms step (game.js:249-258); A1 takes the 430 off the critical path and the shell replaces the 320.
**RG-C3, forbidden here:** a longer flight, a lingering aim, a slower last ball, a bigger smoke or any pause when the next hit would pay. Flight time is one const and the FX code must not be able to read the pick set before impact.

## 6 · AUDIO — spec for audio-design-director

All new functions keep the `framework/audio.js` contract: **zero parameters, every Hz / ms / gain a module const.**
**Event hooks, each within 80 ms of its frame:** `playCannon()` at t0 (on the recoil, not the flash) · `playShellWhistle()` at t+40, 260 ms, ending exactly at impact · `playSplash()` on a water landing · `playImpact()` at the hit flash (the existing `playHit()`, **moved from game.js:248 into the impact callback** — that single move deletes the 320 ms lead) · `playChestLand()` at t+240 of the transform · `playChestOpen()` per chest at its own 80+70k+180 · `playCoins()` at the same instant, one sample, never per coin · `playBoatPop()` = the existing `playPick()`.
**Deliberately silent:** the boat sink, the spent raft, the no-win dim, the count-up. A loss gets no cue and no almost-cue (anti-LDW, audio.js header). The splash is a **draw** sound, fired by every ball landing on open water, so it can never read as a loss response. A per-value count-up tick is banned: more ticks for a bigger number is an amount-keyed cue.
**Ambient bed** (`startHarbour()` / `stopHarbour()`, gated by the existing `A.unlock()`): water lap loop at -26 dBFS or quieter · distant hull creak every 17 s · gull calls on the **same fixed clock as the visual gull** in A8, never random · music loop at -20 dBFS under the bed, 8-10 s, one register, no build, no riser. The bed never ducks, swells or brightens with the round. **RG-C5:** one win cue, byte-identical for 1.01x and 1000x; the only permitted tier is the pre-existing `SHAKE_MIN_BPS >= 10.00x`, which may get one distinct sample of the same length and envelope — never louder, never longer.

## 7 · THREE SPRINTS

**Sprint 1 — SMOOTH, AND THE WORLD EXISTS** (A1, A2, A3, A4, A6, A9, plus single-sourcing the chest timings and scoping the `.raft-face` will-change). Proves: the round lands in about 5.4 s, every control answers under 100 ms, and the harbour is present and breathing on a Pixel 7. No new art, no credits. **Probes:** P1 forced 10-hit round wall clock <= 6.0 s (`?forceDraw=`) · P2 pointerdown to first painted transform <= 100 ms on all six controls · P3 portrait screenshot at 412x915 shows the backdrop (mean luminance of the top 12 percent band > 40; today about 8) · P4 promoted-layer census <= 14 at idle (today 40 plus) · P5 zero Layout and RecalcStyle inside the 25 s swell over 300 frames · P6 `math-check`, `validate`, `rtp 20000` still print OK.

**Sprint 2 — THE CANNON** (A5, A7). Proves the draw has a visible cause and picked rafts sit in water. **Probes:** P7 the per-ball frame-hash sequence for a HIT and for a MISS is **identical from t0 to t+299** and diverges only at 300 · P8 the gun that fires for cell i is the same node across 20 rounds and 3 payouts · P9 live FX nodes <= 3 at every rAF of a 10-ball round · P10 smoke node lifetime <= 420 ms, exactly one per shot, zero alive 500 ms after the last shot · P11 at least 55 fps on a real Pixel 7 trace across the draw **and** the ceremony. P11 is the gate that is UNVERIFIED today; Sprint 2 does not close without it.

**Sprint 3 — LIFE AND SOUND** (A8, A10, section 6). Proves the harbour is inhabited and audible and that the world answers a win exactly once. **Probes:** P12 the ambient schedule is byte-identical across a win round, a loss round and an idle minute (record the canvas draw log and diff) · P13 static grep: no ambient module references payout, wager, streak, session, balance or picks — must return zero · P14 audio event to visual frame delta <= 80 ms for all nine hooks · P15 the win cue is byte-identical for 1.01x and 1000x · P16 at least 55 fps with the life canvas running **under** the 1470 ms ceremony at 4x CPU throttle · P17 re-score all six dimensions from fresh shots; target at least 24/30 with D2 >= 4 and D6 >= 4.
