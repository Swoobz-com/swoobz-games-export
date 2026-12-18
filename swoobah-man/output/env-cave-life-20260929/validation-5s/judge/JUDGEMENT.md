# Validation-5s: independent visual/aliveness judgement (aliveness-director, claude-opus-5-5; Jev opus p.96/conf.93)

## Coverage and method (read first)
- PLAYBACK NOT OBSERVED. I have no tool that lets me watch video temporally. I did not serve a player harness, because
  sampling frames from a browser would still be frame inspection, not viewing. The criterion "judged in playback" is MISSING, not passed.
- What I did:
  - Decoded delivered MP4s through BT.709 limited-range into RGB (ffmpeg), small ROIs only (`roi.py`, `run1-5.py`).
  - Inspected sheets at desktop 1:1 and at phone CSS px (phone-full area-downscaled /3) FIRST, then x3-x5 nearest to explain.
  - Temporal evidence comes from dense samples (every 150/250/500 ms) and masked per-stem/per-orb motion tracking every 167 ms
    (`stems.py`, using the isolated-r3 masks read-only). The same-clock baseline is env-motion-20260929/video-r3/desktop-full.mp4, frames 0-299.
- Not covered:
  - The detail clips beyond their metadata.
  - phone-reduced beyond the E1 region.
  - A full-frame phone pass for every second.
  - Hotspot, lane and flash numbers (left to the technical reviewer).
  - Real handsets.
- Frozen isolated-r3; P2/E2 are absent by scope.

## Per effect, judged at game size
| Effect | Game-size read | Evidence |
|---|---|---|
| fA rooted bend | ALIVE, natural | 6 stems. Root 0.00 px on every stem. Tops move 1.5 to 4.75 px peak-to-peak and peak at different times (1000/1167/1333/1500/2000/3500 ms), so the patch no longer leans as one. Mid-before-top lag is clear on stems 3 and 5 (mid 2833 vs top 3500 ms; 667 vs 2000 ms). On stems 1, 2 and 6, mid and top peak in the same 167 ms sample. |
| fB rooted bend | alive, modest | Root 0.00 px. Only the tall stalk (stem 3) clearly moves (-4.5..+1.25 px); the other three stems move 0-0.75 px. It reads as one swaying stalk among still mushrooms. Acceptable. |
| fE orbs | NO LONGER SQUASHES | The big orbs (pieces 1, 2) move up to 3.25 px, with best-rigid-shift luma residual mean 0.9-1.0 / max 1.4, which is at the codec floor. The two small pieces (4, 5) show residual max 3-4, from edge overlap. Moving tops lag their mids by about 170-1200 ms. The r1 beak/round morph is not visible in the decoded ROI. |
| Rocks R-a, R-c | move, no NEW rings | Rc-/Ra-r3base-top-vs-full-bottom-x4.png at frames 0/60/100/163/220/280: the R-c upper-left arcs at frame 163 are present IDENTICALLY in the approved baseline (pre-existing lava warp, not new). There is no extra outline or ghost crescent on either rock. The motion is subtle, about 1-2 px. |
| E1 eruption (site moved to 1149,411) | READS at phone CSS | E1-site1149-phoneCSS-x4-150ms.png: 2500 ms small lit dome; 2650 ms burst ring; then 4 separate yellow cores rise about 20 CSS px, spread, slow, and fade from 2800 to 3700 ms; gone by 3850 ms. They are high-contrast on red lava and clear of the rock below. |
| P1 steam | NOT DELIVERED at game size; a visible REGRESSION vs baseline | fixed-crop-reduced-vs-full-f150-1x.png: the baseline's pale pink plume above fB is clearly visible in reduced/baseline and nearly gone in full. P1-base-reduced-full-x3.png makes the same point. Plume-box mean luma is 37.9 in baseline/reduced vs 29.7-30.4 in full, at every 500 ms sample. The wisps do travel upward: the diff sheet P1-fB-diff-vs-reduced-x3-500ms.png shows faint patches moving up, consistent with the producer's 5-6 px/s tracks. But at 1:1 and CSS they are close to invisible, so the steam effectively vanishes rather than rises or curls. Where the steam used to be, the wall streak renders as stepped pale dashes (x3); this is minor. |

- Followability: good. The thief, cyan and ghosts are unobstructed in desktop, fixed crop and phone. No new layer touches lanes or actors in any sample. There is no global pulse, fog or camera motion.
- Hotspots: stable to the eye in every pool sheet. Numbers are left to the technical reviewer.
- Codec: desktop-full frame 150 decoded vs lossless PNG, by my decode path: max 91 RGB, mean 3.95.
  - The largest errors sit on saturated cast/pellet edges; the maximum is at the orange cast edge next to cyan, at (1266,357).
  - At x5, colour bleeding is barely perceptible; at 1:1 it is not visible (codec-maxerr-*.png).
  - I saw no fringing or glow discontinuity on the new layers at game size.
  - My mean differs from the producer's 2.29 (different decode path), so the technical reviewer should quantify.

## Verdict: SHOW AS REVIEW CANDIDATE, with P1 labelled "steam not delivered, regresses baseline visibility"
- The plants (rooted, stems differentiated, rigid lagging caps), rocks and eruption now read as alive at game size. The eruption delivers bubble, burst and rising sparks.
- Exact residuals:
  1. P1 wisps are invisible at 1:1/CSS, and the baked plume is removed, so the frame shows less steam than the baseline.
  2. fB is effectively one moving stalk.
  3. Lag on fA stems 1, 2 and 6 is below the 167 ms sampling resolution.
  4. The two small fE pieces have edge residual up to 3-4 luma.
  5. The pre-existing baseline arcs at R-c.
- If the user wants the steam, the scope decision is between wisp visibility and keeping the baked plume. This is not a repair request.
- Missing: live playback viewing, a real-phone check, and hotspot/lane/flash numbers.
