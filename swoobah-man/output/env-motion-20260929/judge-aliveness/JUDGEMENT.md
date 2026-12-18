# JUDGEMENT: living-environment motion preview (light C r3 + obsidian warden)
Judge: aliveness-director (claude-opus-5-5). Date 2026-09-29. Read-only except this folder.
Watched: all six MP4s were decoded frame by frame (720 frames each). I compared consecutive frames and frames 1 s, 1.5 s and 3 s apart at 1:1, and used 3x only to explain what I saw at 1:1. Measurements are in the decoded L* space. The gates.json from the maker was used as support only.
Evidence in this folder: evidence-pool-1x-every-1.5s.png, evidence-diff-3s-x12.png, evidence-sparks-3x.png, evidence-cast-crossing-1x.png, tools/*.py, jev-request.json / jev-answer.json.

## Verdict: ONE NARROW ROUND FIRST (Jev ONE_NARROW_ROUND 0.95, confidence 0.93, judgement-needed 0.56)
Everything the preview protects holds: the hot spots stay calm, there is no board pulse, the lanes do not move, the cast reads clearly and reduced motion is correct. What it was built to show does not come through, though. At game size the lava does not visibly flow and the sparks cannot be seen. If Tim saw this version, he would most likely say "I do not see anything moving", and that would spend his look on a version that cannot answer his question.

## 1. Ambient aliveness score: 1 / 5 (Jev "1" 0.90, "2" 0.10; my own read 1-2)
- **Does +-2.5 L* read as molten flow? No.** The motion is a brightness wave passing under a vein pattern that stays in place (the veins move at most 0.8 px). The eye reads flow when features travel, and here none do.
  - Decoded desktop pools change by 0.3 L* per 250 ms, 1.0 L* per second and 1.7 L* per 3 s on average.
  - Only 15 % of pool pixels change by more than 2 L* in a second.
  - The pools already hold a strong static vein contrast (L* 37 to 63), and that contrast masks a 5 L* peak-to-peak wave.
  - At 1:1, pool crops 1.5 s apart look almost identical. At most it reads as a faint shimmer if you stare, and never while you follow the thief.
- **Phone:** slightly stronger, because the tiles are bigger on screen (1.4 L* per second). The verdict is the same: shimmer, not flow.
- **Uniformity:** the x12 difference map shows the same egg-crate wave in every pool, because every pool uses the same two wavelengths (36 and 24 px). Per-pool rhythm exists (periods 4, 6 and 12 s, spread phases), but the pools look like one texture with different timing, not different pools.
- **Is the encode hiding the motion? No.** Source-vs-decoded 1 s difference fields correlate at 0.945 with an amplitude ratio of 0.98. The encoder noise floor in pools is about 0.4 L*. The 1.5 Mbit/s desktop encode is not the problem.
- **Sparks and bubbles: too little, not too much.** The "15-19 L* above the lava" figure does not survive onto the screen.
  - In the decoded video each event peaks at 5-15 L* over a 1-3 px core, with a peak L* of 54-58. That is never brighter than the hot spots in the pool itself (L* 65-100).
  - At 3x they are faint pinkish dots. At 1:1 they are effectively invisible.
  - Bubbles look the same as sparks.
  - They steal no attention, and they also deliver no "moment".
- **Against the standard:** this is an ambient-only preview, so only Idle Life is scored. There is no input, win, audio or camera to score, and depth is excluded because the camera must stay static by law.
  - I judge against the law of the project itself (S47 sections 1 and 4 plus the user decision: per-pool rhythms under 0.3 Hz). That law deliberately replaces the house rule of one ambient element at 0.04 Hz.
  - The sparks are fixed-site, clock-driven one-shots with at most one visible at a time. They are not a particle system, so there is no anti-slop flag.

## 2. Followability: PASS (thief, cyan, warden)
- The lanes are byte-identical in every frame, and no spark site comes within 20 px of a lane. Nothing ambient ever moves under or next to a character at a visible level, so the cast wins attention everywhere.
- Thief:
  - Front and side views read at once on the dark lanes and at the busy crossing, thanks to the cyan face and the dark contact shadow.
  - The back view (orange hood, no face) next to bright lava is the weakest read of the loop, but it is still separated by its outline and shadow. That is a colour matter, colours are frozen, and I note it for the later character or colour work only.
- Cyan ghost: clear everywhere.
- Obsidian warden: gold contour and red visor read on the dark lane and in front of the bright pool. The thin warm rim does not muddy it.
- Hot spots:
  - The mobile concern is respected. Source brightening is +0.7 L*.
  - Decoded, the per-pixel range is 1.8 L* median. The p99 of 2.7 L* is encoder error.
  - Nothing blinks, and there is no board pulse (frame-mean swing 0.11 %).

## 3. The narrow round (max 4 items, all inside the motion-sickness law)
1. **Make the veins travel, not just the light.**
   - Observable: at 1:1, a bend in a mid-tone vein visibly moves a few pixels along the pool over 3 s.
   - Change: raise the vein/crack displacement from at most 0.8 px to about 2.5-3 px amplitude, using the same 6-12 s periods. That gives about 1.5-3 px/s, far under the 12.7 px/s (1.5 %vh/s) limit.
   - Keep: the flow faded out on and around the hot spots, and the hot-spot cap (still +0.6).
2. **Give each pool its own flow, not only its own timing.**
   - Observable: neighbouring pools visibly move in different directions.
   - Change: run the waves of each pool along its own long axis (left-right in a horizontal pool, top-bottom in a vertical one) and spread the wavelengths per pool (about 28-60 px instead of 36/24 everywhere).
   - Keep the broad brightness wave at +-2.5 L*. If it still reads flat after item 1, raise it to at most +-3.5 L*, in the mid-tones (L* 40-60) only and never in the hot-spot set. Area in motion is 0.45 % today against a 4 % cap, so there is room.
3. **Make a spark or bubble visible as a moment, without becoming a bright spot.**
   - Observable: at 1:1 on desktop you notice about one event every 1.5 s when you look at the board. On the phone it is noticeable but smaller than a pellet glow.
   - Change: core from 1-3 px to 4-6 px (the cap stays 6 px). Local contrast about +20 L* at peak, with an absolute peak capped at or below the brightest still level of that pool. Keep 380 ms, one visible at a time and the same schedule.
   - Make the bubble a different shape from the spark. The bubble is a small dome with a darker rim that swells and then pops. The spark is a bright point that rises 6-10 px and fades.
4. **Proof for the re-judge.**
   - Re-run every gate on the new parameters (speed, area, board pulse, hot spot, vestibular band, WCAG flash, lanes).
   - Add one 1:1 side-by-side clip of the same pool (current vs new) so that "reads as flow" is judged at game size, not at 3x.

## 4. Reduced-motion version: correct, and pleasant
- Pools and sparks are static: only encoder noise remains (per-pixel range 0.4 L* median). The gates from the maker show the ambient layer is byte-identical across clocks and equal to the C r3 still.
- The cast moves exactly as in the full version.
- Nothing to change. Once the full version has visible flow, reduced will look calmer by contrast, which is the intended effect.

## 5. Not judged / caveats
- I judged by comparing decoded frames and difference fields, not by watching live playback. The eye picks up slow drift slightly better in live playback than in stills. That can lift the phone read to "faint shimmer" (score 2), not to "flow".
- The bottom-centre lava strip below the board and the wall cracks never move. That is fine and optional.
- Colours were not judged (frozen).
