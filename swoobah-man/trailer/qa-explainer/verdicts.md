# Explainer round — per-take verdicts (qa-explainer/cards-sheet.jpg, dense-demo*.jpg)

## Cards (turbo text-to-video, single statement, 3 takes each, seed 5150+take)
| card | t1 | t2 | t3 | pick |
|---|---|---|---|---|
| PLACE A BET | FAIL "PLACE BET" (no A) | PASS | PASS (small) | t2 |
| EAT THE DOTS | PASS | PASS + hop-off | PASS | t2 |
| THE METER CLIMBS | PASS (odd frame 0) | PASS + hop-off | PASS | t2 |
| GRAB THE ROPE | PASS | PASS + hop-off | PASS | t2 |
| BANK YOUR HAUL | PASS | PASS + hop-off | PASS | t2 |
14/15 spelled exactly. Each pick trimmed to 1.8 s (land + hold); the hop-off is not used.

## Demos (reference-to-video, 2 takes each, seed 5150+take)
| demo | t1 | t2 | pick |
|---|---|---|---|
| 1 place a bet (board + cast) | PASS: dots pop, thief drops, four ghosts out of the ghost house, on-model | PASS but dots render as flat gold discs (coin read) | t1, 0–5.6 s |
| 2 eat the dots | FAIL: stands facing camera at one dot, barely eats | WEAK: hops in, one burst, then a static close-up | **re-fired ex2** (side-on corridor run, dots vanish left→right) |
| 3 the meter climbs | WEAK PASS: tiny thief, glow rings grow | FAIL: hooded blank egg, face missing for 30 tiles | **re-fired ex2** (side-on run + face lock "brown face and big eyes visible inside the hood the whole time") |
| 4 grab the rope | PASS: rope drops, thief hops in, grabs and clings, dots fountain | PASS: hangs and climbs | t1, 0–5.8 s |
| 5 bank your haul | PASS: hangs on the rope, ghosts pop below, hoisted out of frame, ring flares | PASS but the ghosts sit in a 2×2 block (the reference grid leaking) | t1, full 6 s |

Lesson: "HOPS toward camera eating dots" collapses into a frontal close-up; a lateral corridor run with the camera
side-on gives the model a path and a count. The 2×2 ghost reference can leak its layout into a group shot — say
"in a row along the corridor".

## Title card SWOOBIEMAN (turbo text-to-video, 3 takes, seed 7070+take)
| take | verdict |
|---|---|
| t1 | PASS spelled exactly, but static from frame 0 (no bounce-in) |
| t2 | **PASS · PICK** bounce-in, ring of dots orbits, spark burst, holds sharp from ~3.3 s |
| t3 | PASS bounce-in + ring, slightly dimmer |

## Tim's review 1 (2026-09-11): "de scene na BANK YOUR HAUL ziet eruit alsof hij zichzelf verhangt"
- demo5 t1 REJECTED (a body hanging motionless below a rope reads as hanging, whatever the grin). Kept as
  `picks-explainer/demo5-REJECTED-hanging.mp4`. demo4 (leap + grab) is approved as is.
- Replacement without new generation (fal locked, TOP_UP): the montage's own rope beat, `picks/montage.mp4` 6.5–8.25 s —
  rope drops, the thief lands under it in a victory pose, gold dots fountain and orbit him. 1.75 s.
- Rewritten demo5 for the next fire (`prompts-explainer.json`, id demo5): he SCRAMBLES up a rope slanting diagonally across
  the frame in quick hops and leaves the top-right corner, ghosts in a row below — climbing under his own power, never a
  body dangling below a vertical rope.
