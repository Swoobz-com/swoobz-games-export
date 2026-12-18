# KNOWN LIMITATIONS -- rough warm draft (for the user's atmosphere judgement; NOT a PASS)
This is producer facts only. No independent review, live playback or real phone. Numbers: evidence/checks12.json.

## Visual / intent gaps (honest)
- **Warmth is modest.**
  - Board: mean dL\* +0.38 over the frame; 5.6 % of px > +2; capped at +12 next to the lava.
  - Figures: faces (upper third) mean dL\* at most +0.02 (max 1.4); lower thirds mean at most +1.2 (max 2.7), hue p95 up to 6 deg.
  - The "warm lower halves of characters" therefore barely reads. The single `WARMTH` knob scales everything, but it was not tuned.
- **fB.** Only its tall stalk cap is a rigid piece: 8.2 px pp, and it hits the 8 deg rotation cap. The other fB stems bend via the
  warp (amp 4.5) with their roots fixed, but they are not separate rigid caps.
- **R-a (17 px) is small.** Its nudge plus the warm response are visible at x3; at 1x they are uncertain.
- **Event 2 repeats event 1 exactly** (same trajectories, by choice, for verified clearance). It may read as mechanical.
- **Sparks on the brightest streak.** Spark 1 (both events) has a core 2.3 L\* DARKER than the lava ring at its worst moment.
  The silhouette there comes only from the thin dark edge (-9 L\*), which reads as a pale ring rather than a hot dot
  (media/keyframes/sparks-current-glowOFF-glowON-2917-3167ms-x3.png).
- The phone crop has no fE/R-c (lower-left); see the full board.

## Technical
- **Spark fix.**
  - Sparks are now drawn after the background hotspot guard.
  - Decoded: every spark of both events is present in every frame of its flight. Occluded frames: 0 (the R-a body never overlaps
    a core). Core frames over source hotspots: 5-11 per spark.
  - The old path (current video, same clock/trajectory) visibly drops the core on hot px in 2-6 frames per E1 spark = the old defect.
  - The 2.9-3.2 s window: minimum core-minus-ring L\* per spark 5.1 / -2.3 / 6.7 / 14.4.
  - The sparks are foreground on purpose and are NOT counted in the hotspot guard. Their maxima over hot lava are therefore
    reported here, not "exempted into a PASS".
- **Inherited absolute hotspot cap** (still+1: 109 px, +21.26 L\*): open and unchanged.
  The background guard of this run reset at most 113 physical rock px per frame (identity resets outside rocks: 0).
- **Warm layer on hotspots.** Lava is excluded (receiver ramp 0.5-2.5 px), but warm light does reach hot pixels on stone next to
  lava: these are new, static brightenings, NOT identical to C. They were not separately counted per frame.
- **Lanes.**
  - Static warmth touches lanes: gain max 0.86, mean 0.045 (authorised).
  - Time-varying warmth on lanes = 0, outside cast/dots.
  - The 1432-3032 lane px that vary are all figure/dot pixels (their own warm lower-half light moves with them).
- **Toggle.** glowON vs glowOFF differ in 0 px outside warm support + figures.
  glowOFF vs current: 0 px differ outside the new layers in f0-599.
- **RM.** 1 distinct warm-board md5 over 720 f = constant warmth. The cast/pellets are the same approved frames.
- **Flash** (same method as before, stated geometry only):
  - Desktop 341x256 worst box, general / red: current 5719 / 481, glowOFF 5705 / 492, glowON 5730 / 534 (quarter allowance 21824).
  - Phone crop at 10 cm: general 1108 / 1098 / 1106, red 194 / 207 / 203 (allowance 2093).
  - glowON-only failing px: desktop 148 general / 99 red vs glowOFF. Not traced. The event warm response (one rise/decay) is a
    quick highlight; the constant warmth is not flash.
  - No medical or device claim.
- **Codec.** Same recipe, 4:2:0; the inherited 121-RGB saturated-edge error applies.
- **Not done:** live playback, real phone, phone framing 1170x2532, independent visual/technical review, HTML toggle player,
  a lossless archive of the new 12 s (only checkpoint PNGs + deterministic scripts + per-frame md5).
