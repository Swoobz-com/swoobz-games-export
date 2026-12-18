# JUDGEMENT R2: living-lava preview after the narrow round (aliveness-director, claude-opus-5-5, 2026-09-29)
Watched: video-r2 decoded. Desktop full: all 720 frames. Phone full: every 6th frame. Also the pool r1-vs-r2 clip, the inspect clips and the reduced first frames. Measured in decoded L*, judged at 1:1 and 2x nearest; 3x used only to explain. build-r2/gates.json supports, it does not decide. Jev: ONE_MORE_NARROW_ITEM 0.70 (confidence 0.55); score 4 at 0.45 and 3 at 0.39; judgement-needed 0.68.

## Verdict: ONE MORE NARROW ITEM (the pellet pop at the loop wrap), then SHOW TO USER without another judge round
The lava now flows. The only thing I would not let the user see is a glitch of the preview itself.

## Ambient aliveness: 3 / 5 (clearly alive at a glance, restrained by design; Jev leans 4)
- Round 1 was a light wave under standing veins. Now the veins themselves travel.
  - Desktop pools change 1.3 L* per second and 2.3 L* per 3 s on average.
  - 11 % of pool pixels move by more than 3 L* per second (was 5 %).
  - At 1:1 and 2x, vein bends visibly slide around the boulders from second to second.
- Per-pool rhythm reads. The amplified difference map shows a different direction and wave size in every pool, instead of one shared egg-crate. There is still no board pulse (frame-mean swing 0.4 %).
- Phone: a little stronger (1.5 L* per second; 14 % of pixels above 5 L* per 3 s). It reads as slow flowing lava.
- Sparks and bubbles are now visible moments.
  - Decoded, they peak about 19 L* above the surrounding lava, over a 2-6 px core. At 1:1 they read as a small pale glint about the size of a pellet core, one every 1.5 s. None is brighter than the brightest spot of its pool, and none steals attention from the cast.
  - The bubble at frame 204 (1.6 px core) is barely seen.
- The desktop encode is now 8.4 Mbit/s, and it no longer hides anything.

## The trade-off: still hot spots. Verdict: they do NOT read as frozen islands at game size. Keep them.
- The still set is 6.6 % of the pool pixels, in 228 islands. The median island is 3 px and the largest is about 35 by 35 px, beside the boulders mid-right.
- They are smooth bright cores with little inner texture, so their stillness carries no visible signal.
- Motion ramps from zero to full within 3-4 px of the island edge, and the travelling veins slide past them. At 1:1 and 3x they read as steady vents, light around the boulders, and no seam or sticker edge shows. Only a motion map reveals them.
- This buys exactly what the user asked for: the brightest spots never brighten or blink, even after compression (decoded hot-spot peak +0.99 L*, p99 +0.47).

## Followability: PASS (unchanged from r1)
- Ambient change on the lanes is 2.6 L* at most on the decoded video (limit 3). Area in motion is 2.0 % (limit 4), and nothing moves near the cast at a visible level.
- The thief, cyan ghost and obsidian warden (gold contour, red visor) read as in round 1, on the dark lane, beside bright lava and at the crossing.

## Items (max 2)
1. **Blocking before showing: the pellet pop at the loop wrap.**
   - Observable: every 12 s the pellets the thief ate all reappear in one frame, 67 separate spots (3717 px change by more than 10 L*; a normal frame step changes 1 px). A viewer who watches the loop sees a row of dots flash back on, which looks like a bug or a blink.
   - Direction: in the preview, keep the pellets as in the still (not eaten), as in round 1. Or refill them one at a time, off-screen from the thief, over the last seconds with a gentle fade (at least 300 ms each, never more than a few at once). The first option is cheaper and honest for an environment preview.
2. **Optional polish, not blocking:**
   - Raise the smallest bubble (frame 204, 1.6 px core) to a 3-4 px core like the others.
   - The boulders sitting in the flow wobble about 1 px in outline. If anyone notices it, pin the boulder pixels like the hot spots.

## Reduced motion: correct
- The lava and sparks stay still (the maker function-level proof: reduced output identical across clocks and equal to the still), and the cast moves as in the full version.
- The pellet fix in item 1 must apply to reduced too.

## Caveat
- Judged from decoded frames and difference fields, not live playback. Live playback usually reads slow drift slightly better, which argues for 4 over 3.
