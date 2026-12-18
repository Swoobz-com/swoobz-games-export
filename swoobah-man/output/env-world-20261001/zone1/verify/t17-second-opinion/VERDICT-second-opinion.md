# t17 second opinion (second-opinion-hi on Opus 5.5, Jev d-20261106T203435-43fbdc), diff-only
VERDICT: DISAGREE. The agent had no Write tool, so the orchestrator saved its report verbatim in substance.
Diff line numbers refer to envworld-9309b9df-to-3365a1d7.diff.

## MAJOR 1: the fresh page start was never measured, and its protection was removed (A, "starts from a fitting phase")
- What was removed:
  - the RAMP_MS amplitude fade-in (diff:20);
  - the flow fade-in, which was the verotty AC6 fix (diff:157-162);
  - rampAt on the S15 pose (diff:236-237) and on the plant tips (diff:295-296).
- MT_START_MS is 0 (diff:24). At phase 0 the S15 stone, the stems and the flow are not at rest, so they can pop at the moment the env layer goes live.
- BUILD-LOG.md:50 itself says the first frame was never compared against the plate. VERDICT.md:16-23 measures only the speed curve.
- The orchestrator confirmed the removed lines in the diff.

## MAJOR 2: the lantern step at the reduce toggle is in scope (B4: "freeze current state")
- The lanterns run on the env clock (diff:94, 420).
- verotty measured a one-frame jump of up to 12 levels over 5,747 px at reduce and at un-reduce (VERDICT.md:78-81).
- BUILD-LOG.md:30 ("0 px at the toggle") is false for the full frame.

## MINOR
3. diff:12-13: the header still says "stateless pure function of this clock", but `mt` is accumulated (diff:104).
4. diff:107, 480: pin() and restartMotion() can put the clock before rmAt. Then twAt returns rmW (diff:111) and blocked lets earlier transients through (diff:114). Reachable only through the test hooks.
5. diff:21, 371: the REST_CLOCK_MS (4300) steam arrangement is gone. A page that loads with reduced motion holds the phase-0 steam. Untested.
6. diff:465: poses(t) passes one t to stonePose (motion phase) and to eventAt (env clock), and ignores blocked and the fade weight. diff:81: blocks is never pruned.

## Checked, nothing found
t=0 toggle, reduce from load, dt spikes, NaN or negative dt, negative modulo, frame index 24, mt float drift, rapid toggles (the rmW fix is correct), SN1 ring i then stone i, no default-URL leak, B3 cut untouched.

## What flips it to AGREE
- MAJOR 1: a capture on desktop and phone of the last frame before ready against the first env frame, showing no step.
- MAJOR 2: 0 px change over the full frame at the toggle (or a ruling from the user).
