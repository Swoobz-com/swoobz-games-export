# Triage r2, visual only (aliveness-director, 2026-09-29, claude-opus-5-5; Jev opus .94/conf.92)
FRAME INSPECTION ONLY: no live player was used. Evidence = the maker's proof-r2 stills plus small-ROI decodes of
proof-r2/desktop-5s.mp4 (roi.py, rc_cmp.py, rc_base.py, orb_cmp.py in this folder). fA root was not re-checked (verotty owns it).

## Decisions
- ROCKS: ACCEPT. In the maker x6 stills (R-c t2716, R-a t1000) the r1 single dark rim line is gone and the lit ring rides with the rock.
  CORRECTION to my r1 JUDGEMENT.md: the 2-3 parallel dark arcs at R-c's upper left in the video (frames 150-176) are ALSO in the approved
  r3 base video/desktop-full.mp4 at the same frames (Rc-r3base-vs-r2-f150-163-176-x4.png). They come from the r3 lava warp dragging the baked rim.
  They are not a new-layer defect and are outside this round's scope.
- ERUPTION: ACCEPT. The phone CSS decoded strip (r1 vs r2) now shows a lit dome swell, a burst ring, and 4 bigger, brighter sparks that visibly rise
  about 20 CSS px and slow down. Readable at game size. The maker's separate hotspot/flash re-check still applies; I did not repeat it.
- fE ORB: NOT ACCEPTED, but minor. The top orb still changes outline in r2: its beak/notch alternates with a rounded shape
  (orb-r1-r2-f0-200-299-x4.png: r2 f0 beaked, r2 f299 rounded; source is beaked). It is only about 2-3 px on a ~24 px orb, so at 1:1 it reads as
  a squishy morph, not rigid. The orb-rigidity metric of 0 is blind to this.
- P1 STEAM: NOT ACCEPTED. It still does not rise or curl. At 500 ms samples (r2-P1-x4-500ms.png) and 67 ms samples (r2-P1-x4-67ms.png)
  the plume is fainter than in r1, and its silhouette and top edge do not travel. Only internal shimmer remains, now close to invisible.

## Max 2 changes (highest leverage first)
1. P1: replace the texture scroll with 2-3 discrete, sourced wisps. Each is a soft alpha shape born at the vent and translated upward
   6-8 px/s with a small lateral sway, growing and fading out by about 30-40 px above the vent, staggered so one is always mid-rise.
   Acceptance is visual: a single wisp is trackable upward across 0.5 s samples at 1:1. No board-wide haze.
2. fE: move each orb as a rigid body (translate + small rotation about its joint, lagged behind the spine tip), taken from the source RGBA with
   no per-pixel warp inside the orb. Acceptance: the orb outline is congruent at every extreme, and only its position and angle change.

## Stays as is
Rocks, E1, the r3-base arcs (a pre-existing approved base, the user decides separately), missing P2/E2/edge bubble (stage-B omissions).
