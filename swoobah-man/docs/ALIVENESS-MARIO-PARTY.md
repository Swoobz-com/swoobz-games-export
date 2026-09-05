# ALIVENESS — what Mario Party's characters do that ours do not (yet), and the plan to close it

Written 2026-09-05 (SESSION 32) from Tim's reference: https://www.youtube.com/watch?v=sZNeut6RR4I
(Super Mario Party Jamboree trailer, 105 s). Method: the film at 2 fps (`output/mario-party/frames/`,
212 frames, six contact sheets) plus five moments at 12 fps (`output/mario-party/clips/`: crowd idle
8.5–10.5 s, Pauline's turn pose 24.4–26.8 s, Waluigi's dice 26.4–30 s, Waluigi's win 45.5–49.5 s, the
walk-in 22.5–25.5 s). Every statement below is read off those frames, with the frame times.

## 1 · The eight things that make them alive

| # | what the footage does | measured | what we do today |
|---|---|---|---|
| 1 | **Nothing ever stands still.** Even the 40-character crowd (8.5–10.5 s) shifts weight, breathes, turns a head, bobs; each on its own phase. | every character moves every 0.08 s frame; no two in sync | one baked hover loop per character, all in phase with the clock |
| 2 | **Anticipation → action → overshoot → settle.** Waluigi's dice (26.4 s): crouch 0.17–0.33 s (squash), launch 0.33–0.42 s (stretch), hit the block at the apex 2.25 s, land 2.42 s with a squash, settle by 2.67 s. | anticipation ≈ 0.15–0.2 s, action ≈ 0.1 s, settle ≈ 0.25 s | movement starts and stops instantly; no squash, no settle |
| 3 | **Every action ends in a HELD POSE.** "Your turn, Waluigi!" — arms up, held 1.5 s (0.58–2.0 s) with micro-motion (fingers, weight), then idle resumes. Pauline's +3: arms up, sparkle, hold 1.0 s (1.25–2.3 s). | holds of 1.0–1.5 s after a beat | none; the meter moves and the character does nothing |
| 4 | **Squash and stretch on the whole body.** Jump = tall and narrow, landing = short and wide (win 1.9–2.6 s: legs trail, torso stretches, hat lifts off). The dice block bounces too. | ±15–20 % scale, 0.1 s each way | rigid sprites, one size |
| 5 | **Secondary motion / follow-through.** Hat, cape, Pauline's dress and hair lag the body by 1–2 frames and keep going after the body stops (win 3.0–3.9 s: the hat spins after the jump). | 1–2 frames (80–160 ms) lag | the cloak hem sway is baked but does not react to movement |
| 6 | **Reactions are BIG and broadcast.** Win: full-body leap, hat off, camera pushes in. Coins: arms up, the coin sparkle bursts, the number pops. Hit: the whole body recoils. | reaction ≥ 30 % of body height | the tik has a small ring flash; the thief does not react |
| 7 | **The world reacts to the actor.** A spotlight ring pulses under the active character; the dice glows; the finish line bursts; the camera frames the acting character. | ring pulse ≈ 1 Hz, camera push ≈ 10 % | pellets levitate; nothing else in the world answers the player |
| 8 | **Motion has BEATS and EASING.** Every move eases out with a small overshoot; big moves take 0.3–0.5 s; nothing is linear. | ease-out-back on ~every motion | linear interpolation cell-to-cell; sheets stepped at 24 fps |

## 2 · What is cheap (engine, today) and what is a rig job (Blender)

**Engine, presentation-only, deterministic from play.clockMs + the walker's own state (no money, no RNG):**
- E1 **Start/stop anticipation**: when the player starts moving from rest, squash 12 % for 120 ms then stretch 8 % (lean into the direction); when they stop, an overshoot of 6 % that settles in 220 ms (ease-out-back). Same for the ghosts at junctions and for the warden.
- E2 **Lean into movement**: draw the sprite tilted 5° in the direction of travel (rotation about the base), proportional to speed; the chasing ghost leans 12° and stretches 15 % (the "sprint" read).
- E3 **Breath in idle**: a slow 0.9 Hz squash/stretch of ±3 % on top of the baked hover when parked; the four ghosts on four phases, so no two breathe together (fixes #1).
- E4 **Hit reaction**: on a tik the THIEF recoils — squash 20 % + a 4-frame white-hot flash (the character is lit, not tinted) + a 0.4 s "dizzy" wobble; the chasing ghost squashes on contact (already there).
- E5 **World reacts**: the square under the player carries a soft warm ring that pulses at 1 Hz (the Mario Party spotlight); the lava breathes (one warm light, 0.25 Hz, alpha 0–0.06 over the lava cells) — the Swoobz motion philosophy allows exactly this: one named ambient light breathing, no particles.
- E6 **Easing**: cell-to-cell interpolation stays linear (the walker's timing is money-relevant and gated), but every draw-time offset above is eased.

**Rig, Blender (`tools/blender-glb-cast.py` / `blender-cast.py`), new 30-frame clips per character:**
- R1 `idle_break` (thief): every 3–5 s (deterministic from the clock) a look-left/look-right hop: hood turns 20°, a small hop with squash-land, back to idle. Plays in place of the hover loop for one cycle.
- R2 `hit` (thief): recoil pose — cloak flares, visor flickers, then settle. 12 frames, plays once on a tik.
- R3 `celebrate` (thief): the cash-out — a jump with cloak follow-through and visor bloom, 30 frames, plays once at cashout.
- R4 `ghost_turn`: a lean + eye-look toward the new direction at a junction (pupils lead by 2 frames); rendered as a 6-frame blend used at every turn.
- R5 `warden_loom`: the visor brightens and the hood tilts forward as he closes on the player (drive the emissive by distance in the engine; the sheet carries the tilt).
- **R7 (S34, BUILT) — the ghosts' own rig.** R4's engine-only turn-lean stays; on top of it each ghost now
  has four keyed Blender clips (`tools/blender-clips-ghost.py`, sheets `assets/ghost-clips/<colour>/<clip>/`,
  one shared bbox with the walk, `assets/ghost-clips/SHARED-BBOX.json`):
  `taunt` (30 f, a full 360° spin + squash land + a wobbling settle, fired every ~23 squares off the
  (ghost, step) hash, played OVER the walk so the walker never stops), `sprint` (12 f loop, 28° forward
  lean + 1.34 stretch + eyes leading, replaces the walk sheet while this ghost is the chaser),
  `strike` (12 f, the dive-slam at 1.44/0.58 with the eyes squeezed shut — frames 0..4 land inside
  TIK_STRIKE_MS, the recovery follows through as it walks off) and `spook` (24 f, EYES HUGE + a 0.55 hop
  + a giggle wobble, on a deterministic near-miss with a 5.2 s per-ghost cooldown).
  Engine: `ghostClip(i, g)` (strike > sprint > spook > taunt > walk, all off `play.clockMs`) and E1 at the
  junctions (12 % squash in, 8 % stretch out, read off `g.prog`). Gate `_qa-ghost-trace.mjs` 6/6 with two
  must-fail controls (`--control`, `--control-clip`).
- R6 The map: the plate is a still, so its life comes from the engine (E5) and from two props already in Blender: the rope's magma seams pulse on the hang loop (done), the pellets could carry a slow spin sheet (8 frames) instead of a still.

## 3 · Order of work (each step ships on its own, gates green)
1. E1–E4 + E6 in `js/xlplay.js` draw functions (one afternoon; play gate 68/68 must hold — 13k means the warden's version uses `h.t`, the ghosts' their own step count).
2. E5 in `js/boardxl.js` (the spotlight ring and the lava breath).
3. R1 + R2 for the thief in Blender (two renders), wired as extra clips with a clip manifest.
4. R4/R5 for the ghosts and the warden.
5. R3 at cashout, with the sign.

## 4 · The bar
The crowd test: park the thief and watch for 5 s. If nothing happens but the hover, it fails. If within
5 s he breathes, looks around once, and the square under him pulses while the lava breathes behind him,
it passes — that is the Mario Party idle.
