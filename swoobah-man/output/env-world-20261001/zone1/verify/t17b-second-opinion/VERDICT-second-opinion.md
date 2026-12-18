# t17b second opinion (second-opinion-xhi on Sonnet 5.5, Jev d-20261106T222028-34e40c), diff-only, v5 3365a1d7 -> v6 9ddd9ab0
VERDICT: AGREE. 0 BLOCKER, 0 MAJOR, 6 MINOR/INFO. The agent had no Write tool, so the orchestrator saved its report in substance.

## The specific questions
- ampT cannot drop on a live path: update only adds r*dt with dt capped at 50 ms (d:74, d:78); reduce never touches it. Only the harness hooks pin/restartMotion lower it.
- The lanternAlphaHeld formula is correct (V:41). The alignment at d:117 is correct. The first paint is not (F1), and a toggle before ready is not either (F2).
- AFFINE_EPS adds no branch and no discontinuity (d:163, 187, 196). Its premise is unproven on a GPU (F5).
- rebaseHistory and the blocks prune are fine for forward time. A backward pin is inexact (F7, harness only).
- The poses(t, clk) split is correct (d:288-301).

## Findings
1. MINOR F1: the first env paint draws 2 of 25 lantern/halo bitmaps on desktop and 0 of 23 on phone (V:104). E0 vs E0b changes 41,219 px on desktop and 369,928 px on phone. Present it with ruling (a).
2. MINOR F2: lwT = reduced ? 0 : RAMP_MS is evaluated once at script load (d:71) and is not updated by the reduce handler (d:49-54). A toggle between load and env-ready gives a step of about 11-12 levels. Untested.
3. MINOR F3: LANTERN_MEAN 0.10 (d:31, 229) is unmeasured against what HEAD draws under reduce; the constants are copied inline (d:226-229).
4. MINOR F4: the CAP_WN comment is misplaced (d:40-42); the restartMotion comment is false (d:314).
5. MINOR F5: AFFINE_EPS has been shown on headless software raster only (V:66, V:117).
6. Ruling (a): a legitimate scope call for the pose, but NOT closed.
   - The t17 "no step" condition is literally unmet: 48,810 px on desktop, 618,245 px on phone (about 32% of the frame).
   - HEAD's lava breath stops at the cut and is still for about 1.4 s (d:129).
   - It is open for the user.
7. INFO F7: TRANSIENT_MAX_MS 14000 rests on an unseen 13.8 s period.
8. INFO: ruling (c) is a feel call for the user's play test.

## Flips to DISAGREE if
- a live path lets ampT drop;
- the user rejects (a): the fix is to gate the first board paint in boardxl.html;
- a measured PRE vs E0b lantern step under a reduced load exceeds 2 levels.

Fix-forward: prebuild the lantern/halo bitmaps, set lwT in the reduce handler when not yet aligned, move the comment at d:40-42.
