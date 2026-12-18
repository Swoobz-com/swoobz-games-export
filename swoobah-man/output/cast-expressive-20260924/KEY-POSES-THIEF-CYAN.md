# KEY POSES BEFORE SMOOTHING · THIEF + CYAN (S47 track A v2, phase 3)

Author: animotty (claude-opus-5-5), 2026-09-24. Spec only: nothing here was rendered, rigged, generated or wired.
Routing: Jev animotty 1.00, claude-opus-5-5 p 0.98 (conf 0.96), judgement 0.67 → `jev-routing-poses-plates.json`.
Governing: `docs/S47-A-EXPRESSIVE-CAST-BRIEF.md` §3 + §5 · `CAST-PERFORMANCE-BIBLE.md` (thief, cyan, §2, §3) ·
`docs/S47-A-EXPRESSIVE-CAST-PLAN.md` §0 + §6 · `USER-ANSWERS-2026-09-24.md` (binding: bible numbers are starting points;
thief power DROPPED; thief caught reaction comes later and is NOT in this proof; demo + interruptions required; pose boards first).
Measured inputs (my own scripts, 2026-09-24): `assets/skins/thief/views/*_512.png` alpha > 128, `assets/player/walk_*.png`,
`output/spine-s46/cyan/cyan.json` + `idle-front.png`, `js/xlplay.js` constants.

**How this file is ordered.** Part A holds the pose boards, which can be rendered as stills on their own: the rig card,
the three key poses per action with every moving part in front, side and back, and the 45 px check under each action.
Part B is timing (in-betweening), used only after Tim has approved the boards. Part C is the moving proof: the demo
sequences, the interruptions and the transitions. Part D covers control and the engine switch-offs, Part E the deviations
from the bible (numbered objections), Part F what is hard to rig, and Part G the bake list and frame budget.

---

## 0 · Conventions (read once)

**Units.** Board px, with 1 square = 27.5 board px (the s41 contract, `scale = cellPx / 27.5`). The origin is the root at the
base centre on the ground line, with +y up.
- **Thief height is 55 board px** (measured: the live walk sprite is 75–81 px of its 128 box, drawn at 2 × 1.6479 cells, so
  ≈ 2.01 cells). The plates are 496 px tall, so 1 plate px = 0.1109 board px.
- **Cyan height is 45 board px** (S46: bbox 44.4). 1 board px = 2 rig units (`bounds_anchor` 120×112 rig = 60×56 board).
- **Pose boards:** render at game size and at 4×. The user's "~45 px" board draws the thief 45 px tall (a factor of 0.82), so
  **every thief must-read is designed at ≥ 2.5 board px** (≥ 2.0 px after the 0.82 shrink). Cyan must-reads are ≥ 2.0.

**Rotation and translation.** Front and back views use screen coordinates: x is screen-right, and `r` is the Spine sign, CCW +.
For a hanging part (pivot at the top), r > 0 swings its lower end toward screen-right. For an upright part (pivot at the base),
r > 0 tips its top toward screen-left.

**The side view uses the forward frame.** `tf x` is + toward the facing direction, and `rf` is + when it moves the part's TOP
forward, which also moves the lower end of a hanging part BACKWARD. Every side cell also gives the resulting displacement in
[brackets], so you can check the sign.
- Thief side is authored facing screen-left (game L = plate `right_512.png`, visor on screen-left). There, Spine r = +rf and
  Spine tx = −tf x. **Game R = a horizontal flip of L.** `left_512.png` is a pixel mirror of `right_512.png` (measured: identical
  row widths, mirrored).
- Cyan's side skin natively faces screen-right, so cyan's authored side is R (Spine r = −rf, tx = +tf x) and **L = a flip**.

**Cell tokens.**
- `t x,y` = translate in px.
- `r` = rotation in degrees.
- `s x,y` = scale.
- `v x,y` = thief visor offset in px.
- `h` = thief visor height fraction. 1 = rest, and the visor never goes above 1: it does not widen.
- `p L x,y | R x,y` = cyan pupil centre, in px, measured from its own eye centre.
- `lid` = the fraction of the eye covered (the lid bone's scaleY).
- `eye` = eye scale.
- `·` = setup pose, and `—` = no slot in this view.

All values are absolute (setup + key) unless a table is headed OVERLAY.

**The 45 px check (method, identical for every table).**
- **Outline:** for one-shots, compare each key with the previous key (the first key is compared with the clip's entry pose).
  For loops, compare the named posture with setup, and extreme with extreme where the loop itself is the read (move, float).
  Measure the named landmark (hood top, hem corner, stub tip, top outline, hem-bottom width) on alpha > 128 at board scale.
- **Gaze:** the offset against the setup gaze. For the thief that is the visor centroid shift, or the eye-height change for a
  narrow. For cyan it is the pupil-pair centroid shift plus the face-bone shift, or the lid change.
- **Pass** = ≥ 2.5 px (thief) / ≥ 2.0 px (cyan).
- **Rows marked `anticipation`** are counter-moves that are small by method (the keyframe-animation skill: "visible, not
  dramatic"). They are checked for DIRECTION, not size. **Rows marked `hand-off`** are the last key of a transition under
  250 ms. They are checked for continuity, with ≤ 1 px pop into the next clip's first frame.
- **Back views have no face** on either character, so gaze there is `n/a` and a second outline item is listed instead.
- Every number in the check tables is a design target computed from the pivots and levers in the rig cards. gateotty re-measures
  them on the renders.

**Frame rates.**
- **Thief:** 24 fps for every time-driven clip (CLIP_MS 1250 = 30 f is the existing contract). The walk is distance-driven at
  16 frames per cycle (see O-1): 43.4 ms per frame at 7.2 c/s.
- **Cyan:** 30 fps (the S46 contract). The float is distance-driven at 12 frames per loop: 34.75 ms per frame at 3.6 c/s.

**Spine 4.3 key semantics (rigotty's gotchas, applied to every table in Part B).**
- Write every key half a sheet frame early: 20.8 ms for the thief, 16.7 ms for cyan.
- Beats of 1 frame or less (visor slit snap, pupil snap, lid snap, draw-order swap) are `stepped` on the preceding key.
- Duration = the last key, so every loop carries a real key on its end frame, equal to frame 0.
- No array eases. Use the named eases only.
- `bounds_anchor` on every skeleton, so all views frame identically.

Easing words are the skill's six: `linear`, `ease-in`, `ease-out`, `hold`, `anticipation-frames`, and `ease-out (overshoot …)`.

---

# PART A · POSE BOARDS

## A1 · THIEF rig card

Landmarks were measured on the plates (board px, H = 55).
- **Front:** hood top y 55. Hood widest ±17.3 at y 33. Neck narrowest ±15.9 at y 26. Visor bowl (dark) x −13.8…+12.0, y ≈ 26.7…49.
  Glow group (eyes + smile) x −9.8…+7.2, y 30.2…41.4. The eyes alone are 7.4 px tall. Stubs are the widest points, ±22 at y 14.
  Hem flare ±22.4 at y 5.5. The cloak halves part at x 0 from y ≈ 25 down, and the dark robe shows between them.
- **Side** (forward frame, plate right_512): width 25–37. The visor opening is only **2.3 px wide** (x_f +10.5…+12.8), and the eye
  discs x_f +11.7…+15.0 **stick out past it** (JUDGE defect #7). Eye/glow stack y 30.1…43.4 (12.9 px). Bowl room: up 1.8, down 0.4,
  back 0. The stub teardrop sits INSIDE the outline at x_f +1.6…+7, y 9…22. Hood tip at the top-back, (x_f −13, 53).
- **Back:** outline as front. There is a hood-tip bump at the top centre and a collar band at y 26–30, and **no centre split**
  in the cloak.

| bone | parent | front pivot | side pivot (x_f, y) | back pivot | image part / weights |
|---|---|---|---|---|---|
| root | — | 0,0 | 0,0 | 0,0 | none. **Never keyed** (gameplay position). |
| body | root | 0,0 | 0,0 | 0,0 | `body` = the dark inner robe + under-layer, inpainted to the hem and ≥ 3 px wider than the maximum parting |
| hood | body | 0,26 | −1,27 | 0,26 | `hood` (includes the dark bowl) |
| hood-tip | hood | 0,45 | −6,45 | 0,45 | mesh weights on the hood's top 10 px (front) / tip (side) / tip bump (back); no separate image |
| visor | hood | −1.3,35.8 | +13,36.5 | — | `visor` = glow (eyes + smile), **clipped to the bowl** |
| cloak-R | body | −5,26 (screen-left) | far: −1,27, drawn behind body | +5,26 (screen-right) | `cloak-R` |
| cloak-R-hem | cloak-R | −14,8 | far: 0,9 | +14,8 | mesh weights, lower 40 % of the half |
| cloak-L | body | +5,26 (screen-right) | near: −1,27 | −5,26 (screen-left) | `cloak-L`; in back, cloak-R + cloak-L bones deform ONE back-cloak mesh |
| cloak-L-hem | cloak-L | +14,8 | near: 0,9 | −14,8 | mesh weights, lower 40 % |
| stub-R | body | −16,20 | far: +4,21, behind | +16,20 | `stub-R` (inner root inpainted as a full teardrop) |
| stub-L | body | +16,20 | near: +4,21 (the teardrop's top) | −16,20 | `stub-L` (same) |

**Naming.** L/R are the thief's own (anatomical) left and right: in the front view cloak-R is on screen-LEFT, in the back view on
screen-right. If plateotty names the cuts by screen side, swap L/R in the front tables only. The bible's "weight on stage-right"
means the figure's right, so cloak-R hangs 1 px lower.

**Draw order.**
- Front: body < stub-R, stub-L < cloak-R, cloak-L < hood < visor. In hood-tug B, stub-L sits above cloak-L from f4 to f26.
- Side: far stub-R < far cloak-R < body < near cloak-L < near stub-L < hood < visor.
- Back: body < stubs < back-cloak mesh < hood.

Lever lengths used in the checks: hood pivot to top 29 px (side 28); cloak collar to hem corner 27; stub pivot to tip 9.4
(side 11); hood-tip bone 10.

## A2 · THIEF poses

### A2.1 · IDLE "hip-rest" (loop, 1125 ms = 27 f @24; the breath lives in the clip)

Read: *"nobody's looking… yet"*. The weight sits on the right hip, stub-R rests akimbo on the hip, and the visor holds a
side-eye. Key poses: **I1** f0 (exhale, settled) · **Ip** f7 (passing) · **I2** f13 (inhale top). f20 = Ip with the lagging
parts on their way down (Part B).

**I1 · f0**
| part | front | side (fwd frame) | back |
|---|---|---|---|
| body | t −1.0,−0.3 · r −1.0 · s 1.01,0.985 | tf −0.8,−0.3 · rf −1.5 [top 1.4 back] · s 1.01,0.985 | t +1.0,−0.3 · r +1.0 · s 1.01,0.985 |
| hood | r −3.8 | rf −2.9 | r +3.8 |
| hood-tip | r −2.8 | rf −3.8 | r +2.8 |
| visor | v +2.5,0 · h 1.0 | v 0,+0.8 · h 0.75 | — |
| cloak-R | t 0,−1.0 · r −1.0 | far · | t 0,−1.0 · r +1.0 |
| cloak-R-hem | r −1.8 | far · | r +1.8 |
| cloak-L | r +1.0 | near rf +2 [hem 0.9 back] | r −1.0 |
| cloak-L-hem | · | near rf +1 | · |
| stub-R | r −15 [akimbo: tip 1.9 out, 1.6 up] | far rf +20 | r +15 [akimbo] |
| stub-L | r +2.5 | near rf +20 [tip 3.2 back: on the hip] | r −2.5 |

**Ip · f7 (passing, inhale)**
| part | front | side | back |
|---|---|---|---|
| body | t −0.8,+0.1 · r −0.8 · s 1,1 | tf −0.65,+0.1 · rf −1.25 | t +0.8,+0.1 · r +0.8 |
| hood | r −3.0 | rf −2.3 | r +3.0 |
| hood-tip | r −2.2 | rf −3.0 | r +2.2 |
| visor | v +2.5,+0.2 · h 1.0 | v 0,+1.0 · h 0.75 | — |
| cloak-R | t 0,−1.0 · r −1.0 | far · | t 0,−1.0 · r +1.0 |
| cloak-R-hem | r −1.5 | far · | r +1.5 |
| cloak-L | r +0.8 | near rf +1.6 | r −0.8 |
| cloak-L-hem | · | near rf +0.8 | · |
| stub-R | r −15 | far rf +20 | r +15 |
| stub-L | r +1.5 | near rf +20 | r −1.5 |

**I2 · f13 (inhale top)**
| part | front | side | back |
|---|---|---|---|
| body | t −0.6,+0.5 · r −0.6 · s 0.99,1.02 | tf −0.5,+0.5 · rf −1.0 · s 0.99,1.02 | t +0.6,+0.5 · r +0.6 · s 0.99,1.02 |
| hood | r −2.2 | rf −1.6 | r +2.2 |
| hood-tip | r −1.3 | rf −2.1 | r +1.3 |
| visor | v +2.5,+0.4 · h 1.0 | v 0,+1.2 · h 0.75 | — |
| cloak-R | t 0,−1.0 · r −1.0 | far · | t 0,−1.0 · r +1.0 |
| cloak-R-hem | r −1.2 | far · | r +1.2 |
| cloak-L | r +0.5 | near rf +1.2 | r −0.5 |
| cloak-L-hem | · | near rf +0.6 | · |
| stub-R | r −15 | far rf +20 | r +15 |
| stub-L | r +0.3 | near rf +20 | r −0.3 |

**Check, idle**
| pose | view | outline (px) | gaze (px) | status |
|---|---|---|---|---|
| posture I1 | F | hood top 3.2 off the base axis toward screen-right; stub-R tip 2.5 outside the plate outline | visor +2.5 (held side-eye) | must-read ✓ |
| posture I1 | S | hood tip 3.7 behind setup (lean back 1.4 + hood 1.5 + tip 0.8) | glow stack −3.2 (h 0.75) | ✓ |
| posture I1 | B | hood top 3.2 off axis (toward screen-left) + stub-R akimbo 2.5 | n/a | ✓ |
| loop I1↔I2 | F/S/B | hood top 1.3, height 1.9 | 0.4 | calm by design (bible: idle = the calm base) |

### A2.2 · IDLE-BREAK A "double-peek" (one-shot, 1250 ms = 30 f @24; starts and ends on I1)

Read: *"anyone watching?"* The peek order is changed from the bible (O-5): **right first, then the big reach left**, so that the
recovery back onto the right hip is a visible catch instead of a no-op. In the side view: first over the shoulder, then forward
around the corner. Key poses: **A1** f2 anticipation · **A2a** f6 (hold to f12) · **A2b** f17 (hold to f23) · **A3** f26 recovery
catch · f30 = I1.

**A1 · f2 (anticipation: gather toward the centre, 83 ms)**
| part | front | side | back |
|---|---|---|---|
| body | t −0.6,−0.6 · r −0.2 · s 1.02,0.97 | tf −0.4,−0.6 · rf −0.5 · s 1.02,0.97 | t +0.6,−0.6 · r +0.2 · s 1.02,0.97 |
| hood | r −2.5 | rf −1.5 | r +2.5 |
| hood-tip | r −2.0 | rf −2.5 | r +2.0 |
| visor | v +1.5,0 · h 0.8 | v 0,+0.5 · h 0.7 | — |
| cloak-R | t 0,−1.0 · r −1.0 | far · | t 0,−1.0 · r +1.0 |
| cloak-R-hem | r −1.5 | far · | r +1.5 |
| cloak-L | r +1.0 | near rf +1.5 | r −1.0 |
| cloak-L-hem | · | near rf +1.0 | · |
| stub-R | r −15 | far rf +20 | r +15 |
| stub-L | r +3 | near rf +20 | r −3 |

**A2a · f6 → hold f12 (peek RIGHT; side: back over the shoulder)**
| part | front | side | back |
|---|---|---|---|
| body | t −0.5,+0.3 · r −2.0 · s 0.99,1.015 | tf −0.5,+0.3 · rf −2.5 | t −0.5,+0.3 · r −2.0 · s 0.99,1.015 |
| hood | r −6.0 (→ −7.0 at f12, moving hold) | rf −7 (→ −8) | r −6.0 (→ −7.0) |
| hood-tip | r −3.0 (arrives f8) | rf −3 | r −3.0 |
| visor | v +3.0,+0.5 · h 0.8 (→ v +3.3) | v 0,+1.5 · h 0.6 | — |
| cloak-R | r −2 | far rf −3 | t 0,−0.5 · r −2 |
| cloak-R-hem | r −2 (arrives f9) | far rf −2 | r −2 |
| cloak-L | t 0,−0.5 · r −2 | near rf −3 [hem 1.4 fwd] | r −2 |
| cloak-L-hem | r −2 (f9) | near rf −2 | r −2 |
| stub-R | r −20 [counter-balance: tip 3.1 out] | far · | r −5 [tucked] |
| stub-L | r −5 [tucked] | near rf +25 [tip 4.0 back] | r −20 [tip 3.1 out] |

**A2b · f17 → hold f23 (peek LEFT; side: forward around the corner)**
| part | front | side | back |
|---|---|---|---|
| body | t +0.5,+0.3 · r +2.0 · s 0.99,1.015 | tf +0.5,+0.3 · rf +3.0 [top 2.9 fwd] | t +0.5,+0.3 · r +2.0 · s 0.99,1.015 |
| hood | r +6.0 (→ +7.0 at f23) | rf +5 (→ +6) | r +6.0 (→ +7.0) |
| hood-tip | r +3.0 | rf −3 (the soft tip trails) | r +3.0 |
| visor | v −3.0,+0.5 · h 0.8 (→ v −3.3) | v 0,−0.4 · h 0.6 | — |
| cloak-R | t 0,−0.5 · r +2 | far rf +3 | r +2 |
| cloak-R-hem | r +2 | far rf +2 | r +2 |
| cloak-L | r +2 | near rf +3 [hem 1.4 back] | t 0,−0.5 · r +2 |
| cloak-L-hem | r +2 | near rf +2 | r +2 |
| stub-R | r +5 [tucked] | far · | r +20 [tip 3.1 out] |
| stub-L | r +20 [tip 3.1 out] | near rf −10 [tip 1.6 fwd: a hand to the corner] | r +5 [tucked] |

**A3 · f26 (recovery catch: swings back onto the right hip, 1.5° past I1; trailing parts land f28–f29)**
| part | front | side | back |
|---|---|---|---|
| body | t −1.2,−0.5 · r −1.2 · s 1.015,0.98 | tf −0.9,−0.4 · rf −1.8 | t +1.2,−0.5 · r +1.2 · s 1.015,0.98 |
| hood | r −5.5 | rf −4.0 | r +5.5 |
| hood-tip | r −3.0 (→ −4.0 at f28) | rf −4.5 | r +3.0 (→ +4.0) |
| visor | v +2.5,0 · h 0.9 | v 0,+0.8 · h 0.75 | — |
| cloak-R | t 0,−1.0 · r −1.0 | far rf −1 | t 0,−1.0 · r +1.0 |
| cloak-R-hem | r −1.0 (→ −2.5 at f29) | far · | r +1.0 (→ +2.5) |
| cloak-L | r −1.5 (swinging back) | near rf −1.5 [hem 0.7 fwd] | r +1.5 |
| cloak-L-hem | r −1.0 | near rf −1.5 | r +1.0 |
| stub-R | r −15 | far rf +20 | r +15 |
| stub-L | r +6 (follow-through) | near rf +20 | r −6 |

**Check, idle-break A**
| pose | view | outline (px) | gaze (px) | status |
|---|---|---|---|---|
| A1 | F/S/B | hood top 1.3 toward the centre, height −1.2 | F v +1.5 · S stack −3.9 | anticipation (direction: opposite the first peek ✓) |
| A2a | F | hood top +4.7 vs setup, 5.2 off the base axis (bible ≥ 4 ✓); Δ vs A1 +3.5 | visor +3.0 | ✓ |
| A2a | S | hood top 4.7 back | stack −5.2 (h 0.6) | ✓ |
| A2a | B | hood top +4.7 · counter-stub tip 3.1 | n/a | ✓ |
| A2b | F | hood top −4.7 (Δ 9.4) | visor −3.0 | ✓ |
| A2b | S | hood top 4.8 fwd (Δ 9.5) | stack −5.2 | ✓ |
| A2b | B | hood top −4.7 (Δ 9.4) · stub tip 3.1 | n/a | ✓ |
| A3 | F | hood top +3.2 (Δ vs A2b 7.9) | visor +2.5 | ✓ |
| A3 | S | hood top 3.2 back (Δ 8.0) | stack −3.2 | ✓ |
| A3 | B | hood top Δ 7.9 · stub-R akimbo 2.5 | n/a | ✓ |

### A2.3 · IDLE-BREAK B "hood-tug" (one-shot, 1250 ms = 30 f @24; I1 → I1)

Read: *"anyone watching?"*, the sneaky version. Stub-L reaches the hood brim and tugs the hood down over the visor, the eyes peek out
from under it, then it lets go. Key poses: **B1** f7 reach · **B2** f12 tug (hold to f22) · **B3** f26 release · f30 = I1.
The tug works like this: the hood moves down while the visor counter-moves up, so the clipping bowl hides the top of the eyes.
Nothing is painted over them.

**B1 · f7 (reach)**
| part | front | side | back |
|---|---|---|---|
| body | t −0.5,0 · r −1.0 | tf −0.3,0 · rf +1 | t +0.5,0 · r +1.0 |
| hood | r −2.0 (tips toward the stub) | rf +3 | r +2.0 |
| hood-tip | r −1.5 | rf −2 | r +1.5 |
| visor | v +2.5,+1.0 · h 0.9 (the side-eye glances up at the stub) | v 0,+0.8 · h 0.75 | — |
| cloak-R | t 0,−1.0 · r −1.0 | far · | t 0,−1.0 · r +1.0 |
| cloak-R-hem | r −1.0 | far · | r +1.0 |
| cloak-L | t 0,+1.0 · r −3 (lifts with the arm) | near tf 0,+1.0 · rf −2 | t 0,+1.0 · r +3 |
| cloak-L-hem | r −2 (trails, f9) | near rf −1.5 | r +2 |
| stub-R | r −15 | far rf +20 | r +15 |
| stub-L | **r +120 · t −1,+4** → tip on the brim at (18.6, 31.8); draw above cloak-L f4–f26 | **rf −140 · tf 0,+3** → tip at the brim under the visor (x_f +11, 30) | **r −120 · t +1,+4** → tip at (−18.6, 31.8); draw above cloak |

**B2 · f12 → hold f22 (tug; visor peeks from under the brim)**
| part | front | side | back |
|---|---|---|---|
| body | t −0.5,−0.5 · r −1.0 · s 1.01,0.99 | tf 0,−0.5 · rf +1 | t +0.5,−0.5 · r +1.0 · s 1.01,0.99 |
| hood | **t 0,−3.5** · r −3 | **t 0,−3.5** · rf +5 | **t 0,−3.5** · r +3 |
| hood-tip | r −4 | rf +2 (flops forward) | r +4 (the tip bump tips down) |
| visor | v +2.0,+3.5 · h 1.0 → net world y ≈ 0, so the top 3.7 of 7.4 px of the eyes is clipped (half covered). Moving hold: v +2.8 by f22, one flicker h 1.0→0.7→1.0 over f17–f19 | v 0,+3.5 · h 1.0 (top 3.5 px clipped) | — |
| cloak-R | t 0,−1.0 · r −1.0 | far · | t 0,−1.0 · r +1.0 |
| cloak-R-hem | r −1.0 | far · | r +1.0 |
| cloak-L | t 0,+0.5 · r −2 | near tf 0,+0.5 · rf −1 | t 0,+0.5 · r +2 |
| cloak-L-hem | r −1 | near rf −1 | r +1 |
| stub-R | r −15 | far rf +20 | r +15 |
| stub-L | r +110 · t −1,+1 (pulled down with the brim) | rf −130 · tf 0,+0.5 | r −110 · t +1,+1 |

**B3 · f26 (release: the hood springs 0.8 past rest; draw order restored at f26)**
| part | front | side | back |
|---|---|---|---|
| body | t −1.0,−0.3 · r −1.0 | tf −0.8,−0.3 · rf −1.5 | t +1.0,−0.3 · r +1.0 |
| hood | t 0,+0.8 · r −4.5 | t 0,+0.8 · rf −3.5 | t 0,+0.8 · r +4.5 |
| hood-tip | r −4 (trails) | rf −5 | r +4 |
| visor | v +2.5,0 · h 1.0 | v 0,+0.8 · h 0.75 | — |
| cloak-R | t 0,−1.0 · r −1.0 | far · | t 0,−1.0 · r +1.0 |
| cloak-R-hem | r −1.5 | far · | r +1.5 |
| cloak-L | r +2 | near rf +2 | r −2 |
| cloak-L-hem | r +2 (own +2.5 at f29) | near rf +2 | r −2 |
| stub-R | r −15 | far rf +20 | r +15 |
| stub-L | r +10 (dropped) | near rf +25 (swings past the hip, +20 at f30) | r −10 |

**Check, idle-break B**
| pose | view | outline (px) | gaze (px) | status |
|---|---|---|---|---|
| B1 | F / B | stub tip 5.8 above the shoulder line (y 31.8 against 26); the stub leaves its low outline slot | F visor +2.7 (v 2.5,1.0) | ✓ |
| B1 | S | stub tip leaves the lower cloak and reaches the brim (+9 px up) | stack −3.2 | ✓ |
| B2 | F / S / B | hood top −3.5 | F eyes half covered (3.7 px clipped) · S glow −3.5 · B n/a | ✓ |
| B3 | F / S / B | hood top +4.3 (−3.5 → +0.8) | F v +2.5 · S −3.2 | ✓ |

### A2.4 · MOVE "L-R step" (loop, distance-driven; 5 cells per cycle = 694 ms at 7.2 c/s, 16 f per cycle; see O-1)

Read: *"grab it before they notice"*. The alternation lives on the LATERAL axis: cloak halves swing opposite, stubs counter-swing,
the body sways and tilts, and the hood counter-tilts with a lag. The vertical is two equal small dips (1.6 px p-p, under the
S36 ceiling of 3.5 sheet px = 2.48 board px). The cloak halves swing as pendulums and are never lifted like legs (D1). Key poses:
**W1** f0 = E_R (cloak-R swinging out, weight on the left) · **W2** f4 passing · **W3** f8 = E_L · **W4** f12 passing.

**W1 · f0 (E_R)**
| part | front | side (near = cloak-L/stub-L) | back |
|---|---|---|---|
| body | t +1.0,−0.8 · r −1.0 | tf 0,−0.8 · rf +3 (constant walk lean) | t −1.0,−0.8 · r +1.0 |
| hood | r +1.2 (own +2.5 at f2) | rf +0.8 (own +1.5 nod at f2) | r −1.2 (own −2.5 at f2) |
| hood-tip | r +1.0 (own +2 at f3) | rf −1.5 (own −2.5 at f3) | r −1.0 (own −2 at f3) |
| visor | v −0.6,−2.5 · h 1.0 (eyes down the lane) | h 0.8 | — |
| cloak-R | r −6 [corner 2.2 out, 1.9 up] | far rf −6 [hem 2.8 fwd, peeks past the front hem] | r +6 [corner 2.2 out, 1.9 up] |
| cloak-R-hem | r −1 (own −3 at f3) | far rf −1 (own −3 at f3) | r +1 (own +3 at f3) |
| cloak-L | r 0 (planted) | near rf +6 [hem 2.8 back] | r 0 |
| cloak-L-hem | r +0.5 | near rf +1 (own +3 at f3) | r −0.5 |
| stub-R | r +6 [tip in] (own +8 at f1) | far rf +12 (hidden) | r −6 [tip in] |
| stub-L | r +6 [tip out] | near rf −12 [tip 2.0 fwd] (own −14 at f1) | r −6 [tip out] |

**W2 · f4 (passing, up)**
| part | front | side | back |
|---|---|---|---|
| body | t 0,+0.8 · r 0 | tf 0,+0.8 · rf +3 | t 0,+0.8 · r 0 |
| hood | r +1.8 | rf +0.5 | r −1.8 |
| hood-tip | r +2.0 | rf −1.0 | r −2.0 |
| visor | v 0,−2.5 | h 0.8 | — |
| cloak-R | r −3 | far rf 0 | r +3 |
| cloak-R-hem | r −2.5 | far rf −2.5 | r +2.5 |
| cloak-L | r +3 | near rf 0 | r −3 |
| cloak-L-hem | r +0.5 | near rf +2.5 | r −0.5 |
| stub-R | r +2 | far rf +3 | r −2 |
| stub-L | r +2 | near rf −3 | r −2 |

**W3 · f8 (E_L)** mirrors W1. Front: body t −1.0,−0.8 · r +1.0 · hood r −1.2 · hood-tip r −1.0 · visor v +0.6,−2.5 · cloak-R r 0 ·
cloak-R-hem r −0.5 · cloak-L r +6 [corner 2.2 out, 1.9 up] · cloak-L-hem r +1 (own +3 at f11) · stubs r −6. Side: body tf 0,−0.8 ·
rf +3 · hood rf +0.8 · hood-tip rf −1.5 · h 0.8 · near cloak-L rf −6 [hem 2.8 fwd] · near hem rf −1 · far cloak-R rf +6 [hem 2.8
back, peeks behind the near cloak's back corner] · far hem rf +1 · near stub rf +12 [tip 2.0 back] · far stub rf −12. Back: body
t +1.0,−0.8 · r −1.0 · hood r +1.2 · hood-tip r +1.0 · cloak-R r 0 · cloak-L r −6 · cloak-L-hem r −1 · cloak-R-hem r +0.5 · stubs r +6.

**W4 · f12 (passing)** mirrors W2. Front: body t 0,+0.8 · hood r −1.8 · hood-tip r −2.0 · visor v 0,−2.5 · cloak-R r −3 · cloak-R-hem
r −0.5 · cloak-L r +3 · cloak-L-hem r +2.5 · stubs r −2. Side: near cloak rf 0 · near hem rf −2.5 · far hem rf +2.5 · near stub rf +3 ·
far stub rf −3 · hood rf +0.5 · hood-tip rf −1.0. Back: hood r +1.8 · hood-tip r +2.0 · cloak-R r −3 · cloak-L r +3 · cloak-R-hem
r +0.5 · cloak-L-hem r −2.5 · stubs r +2.

**Check, move**
| pose | view | outline (px) | gaze (px) | status |
|---|---|---|---|---|
| W1 ↔ W3 | F | the hem line tilt flips: corner Δy +2.1 → −2.1 (4.2) and the swinging corner goes 2.2 out; the centre parting widens 2.5 at the bottom (dark robe, on-model) | visor down the lane 2.5 (held) | ✓ |
| W1 ↔ W3 | S | the hem-bottom stride opens +5.6 at both W1 and W3 and closes at W2/W4 (twice per cycle, equal halves; gate E1 ratio 0.85–1.15) | glow −2.6 (h 0.8) | ✓ |
| W1 ↔ W3 | B | hem tilt flip 4.2 · hood counter-tilt 2.6 p-p | n/a | ✓ |
| W2/W4 | F/S/B | the dip: height 1.6 p-p, two equal dips | — | under the S36 ceiling (not a read) |

### A2.5 · START "drag-launch" (OVERLAY on the walk from φ 0; 5 f = 208 ms @24; frame 0 = the input frame)

Read: *"go"*. D2: the preparation becomes drag. The body is already leaning into travel on the input frame and the soft parts
trail behind it. Values are ADDED to the walk (W1 → W2), whose phase origin is reset at the move edge (Part D). Key poses: **S1** f0 ·
**S2** f3 · **S3** f4 (hand-off).

| part | S1 f0 · front | S1 · side | S1 · back |
|---|---|---|---|
| body | s 1.02,0.95 · t 0,−0.4 [top −3.2, lean toward the camera read as foreshortening] | rf +3 (total 6) [top 5.7 fwd] | s 1.02,0.95 · t 0,−0.4 |
| hood | t 0,+0.6 (trails the duck) | rf −5 (net +1 = trails) [hood top 2.4 behind the lean line] | t 0,+0.6 |
| hood-tip | · | rf −5 | t 0,−0.6 (trails toward the camera) |
| visor | · (the walk's v y −2.5 is on at f0) | · (walk h 0.8) | — |
| cloak-R / hem | r +2 / +2 (tuck in: hems trail) | far rf +4 / +2 | r +2 / +2 (billow out) |
| cloak-L / hem | r −2 / −2 | near rf +4 [hem +1.9 further back] / +2 | r −2 / −2 |
| stub-R | r +6 (in) | far rf +15 | r +6 (out) |
| stub-L | r −6 (in) | near rf +15 [tip 2.4 back] | r −6 (out) |

| part | S2 f3 (125 ms) · front | S2 · side | S2 · back |
|---|---|---|---|
| body | s 1.01,0.98 · t 0,−0.2 | rf +2 | s 1.01,0.98 · t 0,−0.2 |
| hood | t 0,−0.8 (overshoots the duck by 0.8) | rf +2 [hood top 1.0 AHEAD of the body line] | t 0,−0.8 |
| hood-tip | r 0 | rf +1 | t 0,+0.3 |
| visor | · | · | — |
| cloak-R / hem | r −1.5 / −1 (past, outward) | far rf −2 / −1 | r −1.5 / −1 (in) |
| cloak-L / hem | r +1.5 / +1 | near rf −2 [hem 0.9 fwd past] / −1 | r +1.5 / +1 |
| stub-R / stub-L | r −3 / +3 | far rf −5 / near rf −5 | r −3 / +3 |

**S3 · f4 (167 ms): overlay 0 on every row** = walk φ 0.24. Hand-off to walk frame 5.

**Check, start**
| pose | view | outline (px) | gaze (px) | status |
|---|---|---|---|---|
| S1 | F | top outline −3.4 (body −3.95 + hood trail +0.6) | visor down 2.5 on the input frame | ✓ |
| S1 | S | top 5.7 fwd of idle's lean (Δ 7.1); hood tip 2.4 behind the lean line | glow −2.6 | ✓ |
| S1 | B | top −3.4 · hem +1.8 | n/a | ✓ |
| S2 | F / B | hem width swings +3.3 (from in to past-out) | F 2.5 (held) | ✓ |
| S2 | S | hood top moves from 2.4 behind to 1.0 ahead (Δ 3.4) | −2.6 | ✓ |
| S3 | all | ≤ 1 px into walk f5 | — | hand-off |

### A2.6 · STOP "skid-settle" (one-shot, 6 f = 250 ms @24; frame 0 = the stop frame; ends on I1)

Read: *"whoa"*. The body stops exactly on the cell (root untouched) and braces back, while the hood and hem are thrown past it
and swing back once. It replaces the engine's 240 ms overshoot. Key poses: **X1** f0 brace · **X2** f2 max overshoot · **X3** f4 back-swing · f6 = I1.
"Forward" is the travel direction that just ended. The front view shows an ended D (toward the camera), the back view an ended U.

| part | X1 f0 · front | X1 · side | X1 · back |
|---|---|---|---|
| body | s 1.02,0.97 | tf 0,−0.5 · rf −3 [top swings 5.7 back from the walk lean] | s 1.02,0.97 |
| hood | t 0,−1.5 (ducks forward) | rf +4 | t 0,−1.0 |
| hood-tip | · | rf +4 | r 0 · t 0,−0.3 |
| visor | v 0,−2.5 · h 1.0 | h 0.8 | — |
| cloak-R / hem | r −2 / −1 (out) · t 0,−0.5 | far rf −6 / −2 [hem fwd] | r −1.5 / −1 (in: thrown away from the camera) |
| cloak-L / hem | r +2 / +1 · t 0,−0.5 | near rf −6 [hem 2.8 fwd] / −2 | r +1.5 / +1 |
| stub-R | r −10 (out) | far rf −15 | r −10 (in) |
| stub-L | r +10 (out) | near rf −15 [tip 2.4 fwd] | r +10 (in) |

| part | X2 f2 (83 ms) · front | X2 · side | X2 · back |
|---|---|---|---|
| body | s 1.02,0.97 | tf 0,−0.3 · rf −2 | s 1.02,0.97 |
| hood | t 0,−2.5 | rf +7 [hood top 3.4 ahead of the body] | t 0,−2.5 |
| hood-tip | r 0 | rf +6 | t 0,−0.5 |
| visor | v 0,−3.0 · h 0.8 | h 0.6 | — |
| cloak-R / hem | r −6 / −3 | far rf −8 / −3 | r −5 / −3 |
| cloak-L / hem | r +6 / +3 | near rf −8 [hem 3.8 fwd] / −3 | r +5 / +3 |
| stub-R / stub-L | r −14 / +14 | far rf −20 / near rf −20 [tip 3.2 fwd] | r −10 / +10 |

| part | X3 f4 (167 ms) · front | X3 · side | X3 · back |
|---|---|---|---|
| body | s 0.99,1.015 | tf −0.5,0 · rf −1 | s 0.99,1.015 |
| hood | t 0,+0.8 (springs back past rest) | rf −3 [top 1.5 back] | t 0,+0.8 |
| hood-tip | r −2 | rf −4 | r +2 |
| visor | v +2.5,0 · h 1.0 (the idle side-eye arrives) | h 0.75 | — |
| cloak-R / hem | r +2 / +1 (swings in past rest) | far rf +3 / +1 | r +2 / +1 (swings out) |
| cloak-L / hem | r −2 / −1 | near rf +3 [hem 1.4 back] / +1 | r −2 / −1 |
| stub-R / stub-L | r −12 / +4 (stub-R heads for the akimbo) | far rf +8 / near rf +8 | r +12 / −4 |

**Check, stop**
| pose | view | outline (px) | gaze (px) | status |
|---|---|---|---|---|
| X1 | F | top −3.1 (brace −1.65 + duck −1.5); hem width +1.8 | visor 2.5 down | ✓ (top) |
| X1 | S | top 5.7 back vs the walk lean; hems 2.8 fwd | −2.6 | ✓ |
| X1 | B | top −2.7 · hem width −1.4 | n/a | ✓ (top) |
| X2 | F | hem width +4.2 vs X1 (+6.0 in total); hood top −1.0 more | visor 3.0 | ✓ |
| X2 | S | hood top 2.9 further fwd vs X1 (3.4 ahead of the body) · hem front corner 3.8 fwd | glow −5.2 | ✓ |
| X2 | B | hem width −3.3 vs X1 · hood top −1.5 more | n/a | ✓ |
| X3 | F / B | hood top +3.3 · hem swing 3.8 per side | F v +2.5 | ✓ |
| X3 | S | hood top 4.9 back from X2 · hem 5.2 | −3.2 | ✓ |

### A2.7 · TURN "visor-first cut" (Q0 = runtime visor lead ≤ 139 ms before the cell; Q1/Q2 = OVERLAY on the NEW view's walk from φ 0; 6 f = 250 ms @24)

Read: *"that way"*. The visor leads from `play.want` while the thief is still walking straight. On the turn cell the facing
sheet snaps to the new view. The cloak swings wide on the OUTSIDE of the corner (toward the old travel direction) and catches up
120 ms later. Key poses: **Q0** lead · **Q1** f0 at the turn cell · **Q2** f3 inside overshoot · walk from f5.

**Q0 · the lead (runtime visor-layer offset, ramped `ease-out` over ≤ 139 ms, drawn over the OLD view's walk; Part F item 1)**
| old view → want | visor target (replaces the walk's visor keys) |
|---|---|
| front → L / → R | v −3.0,−1.0 / v +3.0,−1.0 |
| front → U (reverse) | v 0,+1.0 · h 0.6 |
| side → D (toward the camera) | v 0,−0.4 · h 0.5 (eyes drop and narrow) |
| side → U | v 0,+1.8 · h 0.8 |
| side → reverse | h 0.4 (the face goes edge-on) |
| back → any | none (no visor from behind; the turn reads through Q1) |
Outline: none by law (the body may not turn before the cell).

**Q1 · f0 (turn cell) and Q2 · f3 (125 ms), OVERLAY values per turn type.**
"o" = the old travel direction projected into the new view.

| part | T-a · new FRONT, o = screen-left (e.g. L→D) Q1 / Q2 | T-b · new SIDE, o = toward or away from the camera (D→L, U→L) Q1 / Q2 | T-c · new BACK, o = screen-left (L→U) Q1 / Q2 |
|---|---|---|---|
| body | t −0.5,0 / t +0.2,0 | · / · (walk lean 3) | t −0.5,0 / t +0.2,0 |
| hood | r +3 [top 1.5 toward o] / r −1.5 | rf −2 / rf +1 | r +3 / r −1.5 |
| hood-tip | r +3 / r −1.5 | rf −4 [tip 0.7 back] / rf +2 | r +3 / r −1.5 |
| visor | walk (v y −2.5, on the new heading) | walk (h 0.8) | — |
| cloak-R / hem | r −6 / −3 [corner 2.8+0.4 toward o] → Q2 r +2.5 / +1.5 | far rf −5 [hem 2.4 fwd] / −2 → Q2 rf +2 / +1 | r −6 / −3 → Q2 r +2.5 / +1.5 |
| cloak-L / hem | r −6 / −3 → Q2 r +2.5 / +1.5 | near rf +5 [hem 2.4 back] / +2 → Q2 rf −2 / −1 | r −6 / −3 → Q2 r +2.5 / +1.5 |
| stub-R / stub-L | r −10 / −10 → Q2 r +4 / +4 | far rf −10 / near rf +10 → Q2 ∓4 | r −10 / −10 → Q2 r +4 / +4 |

Mirrors: o = screen-right flips every sign in T-a and T-c; R views are the flip of L.
**T-e · reversal in side (L→R, new frame o = backward):** near/far cloak rf +8 / +8 [hems 3.8 back] · hems rf +3 · hood-tip rf −6 · stubs rf +15
[tips 2.4 back] · hood rf −2 → Q2 = −0.4 × Q1 on the same rows.
**T-f · reversal front↔back:** D→U (new back, o = toward the camera): cloak-R r +5, cloak-L r −5 (billow out), hems ±2, hood t 0,−1.0, stubs r +8 / −8
→ Q2 = −0.4 × Q1. U→D (new front, o = away): cloak-R r +4, cloak-L r −4 (tuck in), hood t 0,+1.0, stubs r +6 / −6 → Q2 = −0.4 × Q1.
**Q3 · f5 (208 ms):** overlay 0, hand-off to walk frame 5 of the new view.

**Check, turn**
| pose | view | outline (px) | gaze (px) | status |
|---|---|---|---|---|
| Q0 | F / S | none (law) | F visor 3.0 toward want ≤ 139 ms early · S glow −6.5 (→D) / +1.8 & −2.6 (→U) | ✓ gaze-only beat |
| Q0 | B | none | n/a (no visor from behind) | by construction |
| Q1 | F / B | both hem corners 3.2 toward o | F visor on the new heading 2.5 | ✓ |
| Q1 | S | hem stride +4.8 (billow) / T-e hems 3.8 back | −2.6 | ✓ |
| Q2 | F / B | hems swing 3.2 + 1.5 = 4.7 through to the inside | 2.5 held | ✓ |
| Q2 | S | stride −3.4 | −2.6 | ✓ |

### A2.8 · CELEBRATE "swish-turn + side-eye" (one-shot, 1250 ms = 30 f @24; one clip per ENTRY facing E, identical for every cash-out: RG-C5)

Read: *"too easy"*. A dip, a spin by view swap while stub-R sweeps cloak-R out like a cape, a **back-turned flare hold**, then the
spin completes to the FRONT for a **side-eye slit hold**, and a settle. The glance hold moved from the side view to the front view,
and the clip always ends facing D (O-3). Key poses: **K1** f3 dip (wind-up) · **K2** f11 flare hold to f15 (main, BACK view by
design) · **K3** f16 side-eye hold to f26 (reaction, FRONT view by design) · settle f26–f30 into I1 (front).

**View schedule** (the sheet stitches per-view animations at bake time; Part F item 5):
| E | f0–f4 dip | f5–f7 | f8–f10 | f11–f14 K2 | f15 | f16–f26 K3 | f27–f29 |
|---|---|---|---|---|---|---|---|
| D | D | side L | back | back | side R | front | front |
| L | side L | side L (the swish winds up) | back | back | side R | front | front |
| U | back | back (the swish rises in place) | back | back | side R | front | front |
| R | side R | side R | back | back | side L | front | front | = horizontal flip of E=L |

**K1 · f3 (dip; held through f4) in view E**
| part | front | side | back |
|---|---|---|---|
| body | s 1.06,0.94 · t 0,−0.5 [top −3.8] | s 1.05,0.95 · rf −2 (coil) | s 1.06,0.94 · t 0,−0.5 |
| hood | t 0,−0.5 | rf +3 | t 0,−0.5 |
| hood-tip | · | rf −3 | r −4 (the tip bump cocks) |
| visor | h 0.45 [eyes 7.4 → 3.3] · v 0,0 | h 0.45 [stack 12.9 → 5.8] | — |
| cloak-R / hem | r −3 / −2 (spread) | far rf +3 / +2 | r +3 / +2 |
| cloak-L / hem | r +3 / +2 | near rf +3 [hem 1.4 back, coiled] / +2 | r −3 / −2 |
| stub-R | r +10 (in) | far rf +12 | r −10 (in) |
| stub-L | r −10 (in) | near rf +12 [tip 2.0 back, winding up] | r +10 (in) |

**Spin pose (every side-view frame f5–f7 and f15; back frames f8–f10 ramp toward K2)**
Side: body s 0.97,1.03 · hood rf −3 · hood-tip rf −8 · visor h 0.45 · near and far cloak rf +10 [hems 4.7 back: the cloak lags the spin]
· both hems rf +6 · near and far stub rf +30 [tip 4.7 back, sweeping].
Back ramp f8–f10: body s 0.98,1.02 · cloak-R r +12 → +18 · stub-R r +25 → +35.

**K2 · f11 → hold f15 (flare; BACK view)**
| part | back |
|---|---|
| body | s 0.98,1.02 · t 0,+0.5 [top +1.6: tall and proud] |
| hood | r −3 (cocky tilt) |
| hood-tip | r −6 (→ −7 at f15) |
| cloak-R | **r +18 (→ +15 at f15, moving hold) [hem corner 5.7 out, 6.3 up: the cape flick]** |
| cloak-R-hem | r +8 |
| cloak-L / hem | r −2 / −1 |
| stub-R | r +35 [tip 5.4 out and up, holding the cloak edge] |
| stub-L | r −15 (akimbo) |
Front and side do not host K2: the back-turned silhouette IS the pose. For E=U the swish fires in place in the back view (f5–f10).

**K3 · f16 → hold f26 (side-eye; FRONT view)**
| part | front |
|---|---|
| body | t −0.5,0 · r −2.0 |
| hood | r −8 (→ −9 at f25) [top +4.0: head cocked] |
| hood-tip | r −4 |
| visor | **v +3.0,+0.5 · h 0.45 (→ h 0.35 at f22: the smug squeeze)** |
| cloak-R / hem | r +4 (the swish's second, smaller swing: −2 at f20, 0 at f24) / r +3 (lags 120 ms) |
| cloak-L / hem | r +1 / · |
| stub-R | r −20 [akimbo, stub on the hip: tip 3.2 out and up] |
| stub-L | r +8 |
Settle f26–f30: hood r −8 → −2.5 at f28 (1.3° past I1) → I1 at f30. Visor h 0.35 → 1.0 at f28, v +3.0 → +2.5.

**Check, celebrate**
| pose | view | outline (px) | gaze (px) | status |
|---|---|---|---|---|
| K1 | F / B | top −3.8 | F eyes −4.1 (slit) · B n/a | ✓ |
| K1 | S | top −2.75 · stub coil 2.0 | stack −7.1 | ✓ |
| spin | S | hems 4.7 back + stub 4.7 (the swish) | stack −7.1 | ✓ |
| K2 | B | cloak corner 5.7 out and 6.3 up; top +1.6 | n/a (back-turned by design) | ✓ |
| K3 | F | hood top +4.0 · stub-R akimbo 3.2 | visor 3.0 sideways + slit −4.1 | ✓ |

## A3 · CYAN rig card (S46 rig, 20 bones; board px = rig ÷ 2)

| bone | pivot (board px) | keyed as | notes |
|---|---|---|---|
| root | 0,0 | never | lane midpoint |
| hover | 0,3 | t | whole-figure float offset |
| lean | 0,25.5 | r | pivots mid-body: the top moves one way and the hem the other (4° = top 1.4, hem 1.6) |
| body | 0,3 | s | squash and stretch about the base |
| wave-root | 0,14.4 | t, s | hem band root; `s x` = hem flare |
| hem-1…6 | chain from 0,12.5 down in 1.9 px steps | t | **chain rule: hem-k = (k/6) × the listed `hem-6` value, key time + (k−1) × 20 ms**, so hem-6 trails 120 ms (physics mix 0; explicit keys) |
| face | 0,36.0 | t | posture: **+1.0 up** (bible "face 1 px high") in every table |
| eye-L / eye-R | −6.7,36 / +6.3,36 | s | eye 11.0 × 7.4 px |
| pupil-L / pupil-R | rest L +0.9,+0.4 · R −0.9,+0.4 (from the eye centre) | t | pupil 4.8 × 3.3 → travel x ±3.1, y ±2.05 |
| lid-L / lid-R | −6.7,39.8 / +6.3,39.8 | sY = `lid` | **new rest 0.14** (S46 0.50, D8) |
| mouth | 0,28.8 | s | never the must-read |
| highlight | −0.2,45.5 | t | the only face-side element in back |

Room measured on the S46 front frame: the head is ±15.4 wide at y 36. The outer eye edge sits at 11.85, so **face x room is ±2.9
(front)**. The side skin already shifts the face +1.75, which leaves **face room forward +1.0 (side)**. Side-skin pupils sit at +3.0
forward (they ARE the forward look). The back skin has no face slots.

## A4 · CYAN poses

### A4.1 · IDLE "scan-and-perk", base loop (1700 ms = 51 f @30; S46 motion bands unchanged, lids opened, gaze up at the camera)

Read: *"what's that?"*. A calm sway, with eager eyes looking up at you. The gaze beats are the incidentals (A4.2, A4.3).
Key poses: **C1** f0 (passing) · **C2** f13 (sway right) · **C3** f26 (passing) · **C4** f38 (sway left).

| part | C2 f13 · front | C2 · side (native R) | C2 · back |
|---|---|---|---|
| hover | t +1.2,0 | tf +1.2,0 | t +1.2,0 |
| face | t −0.15,+1.0 · sX 0.986 | tf −0.15,+1.0 · sX 0.986 | — |
| pupils | p L +0.9,+1.6 \| R −0.9,+1.6 (up at the camera; constant in the base) | Δ from the side-skin rest: 0,+1.2 | — |
| lids | 0.14 (breath band 0.10–0.18: 0.18 at f6/f32, 0.10 at f19/f45) | 0.14 | — |
| highlight | t −0.6,0 | tf −0.6,0 | t −0.6,0 |
| hem-6 / wave-root | t −0.24,0 / t −0.04,0 | same | same |
| mouth | s 1,1 (1.015,1.035 at f6/f32; 0.985,0.965 at f19/f45) | same | — |
| lean / body | · / · | · / · | · / · |
**C4 · f38** = C2 mirrored in x (hover −1.2, face +0.15, highlight +0.6, hem-6 +0.24, wave +0.04).
**C1 · f0** = hover 0 · face t −0.29,+1.0 · sX 1 · highlight −0.29 · hem-6 −0.07 · wave −0.19.
**C3 · f26** = hover 0 · face t +0.29,+1.0 · highlight +0.29 · hem-6 +0.06 · wave +0.19. Pupils and lids are as C2 in all four poses.

Check: **outline** C2↔C4 sway 2.4 (F/S/B) ✓. **Gaze** pupils up 1.2 + face +1.0 = 2.2 against the centred setup (F, S) ✓; back n/a.

### A4.2 · IDLE incidental "scan" (replaces a whole base cycle, every 2nd cycle; 1700 ms = 51 f; base sway runs underneath)

Key poses: **SC1** f3 anticipation · **SC2a** f5 → hold f17 (400 ms) · **SC2b** f22 → hold f34 (400 ms) · **SC3** f40 recovery.
Cyan never looks backward (violet's move), so in the side view the scan is down-ahead, then up-ahead.

| part | SC1 f3 · F / S / B | SC2a f5–f17 · F / S / B | SC2b f22–f34 · F / S / B | SC3 f40 · F / S / B |
|---|---|---|---|---|
| pupils | L +0.9,+0.4 \| R −0.9,+0.4 / Δ 0,0 / — | **L −2.4,+0.4 \| R −2.6,+0.4** / Δ 0,−2.0 / — | **L +2.6,+0.4 \| R +2.4,+0.4** / Δ 0,+1.25 / — | back to the C-values / C / — |
| face | t base,+0.6 / tf base,+0.6 / — | t base−0.8,+1.0 (arrives f7) / tf 0,+0.2 / — | t base+0.8,+1.0 (f24) / tf 0,+1.8 / — | t base,+1.0 / same / — |
| lean | · / · / · | r +4 [top 1.4 toward the look, hem 1.6 away] / rf +3 / r +4 | r −4 / rf −3 / r −4 | r +1.0 overshoot (0 at f44) / rf −0.8 / r +1.0 |
| lids | 0.12 | 0.10 | 0.10 | 0.14 |
| highlight | base | base −0.3 / base / base −1.0 | base +0.3 / base / base +1.0 | base |
| hover, hem, wave, mouth | base (C-values at that frame) | base | base | base |

Check:
| pose | view | outline (px) | gaze (px) | status |
|---|---|---|---|---|
| SC1 | all | — | eyes drop to the horizon 1.2 | anticipation |
| SC2a | F / B | top-to-hem tilt 3.0 | F pupil centroid −2.5 · B n/a | ✓ |
| SC2a | S | pitch 2.2 | pupils −2.0 | ✓ |
| SC2b | F / B | tilt flip 6.0 | +2.5 (Δ 5.0) | ✓ |
| SC2b | S | pitch flip | pupils +1.25 + face +1.8 = 3.0 | ✓ |
| SC3 | F / B | tilt 3.0 → 0.7 (Δ 2.3) | pupils back up 1.2 + face 1.0 = 2.2 vs setup | ✓ |

### A4.3 · IDLE incidental "perk-up" (the signature; an 867 ms insert = 26 f that replaces base f0–f25, so the base resumes at f26; every 3rd cycle, and perk wins when a cycle is both 3rd and 2nd)

Key poses: **P1** f9 anticipation crouch · **P2** f12 perk (overshoot f14, hold to f22) · **P3** f24 settle. Values ADD to the base C-frames.

| part | P1 f9 · F / S / B | P2 f12–f22 · F / S / B | P3 f24 · F / S / B |
|---|---|---|---|
| body | s 1.03,0.97 [top −1.35] | **s 0.97,1.04 [top +1.8]** | s 1,1 |
| hover | t base,−0.3 | t base,+0.8 | t base,0 |
| face | t base,+0.6 (lags into the crouch) / same / — | **t base,+3.0 (overshoot +3.6 at f14 = +60 ms)** / tf base,+3.0 / — | t base,+1.2 (→ +1.0 at f26) / same / — |
| lids | 0.14 | **0.00 (stepped snap at f11.5)** | 0.12 |
| eye | 1.0 | 1.06 | 1.0 |
| pupils | C-values | L +0.9,+1.65 \| R −0.9,+1.65 / Δ 0,+1.25 / — | C-values |
| hem-6 | t 0,+0.4 | t 0,−1.5 (own extreme at f16, 120 ms after the snap) | t 0,+0.5 (bounce, own at f20) |
| mouth | s 1,1 | s 1.1,1.2 | s 1,1 |

Check: P1 anticipation (top −1.65, down ✓). **P2** top +2.6 vs setup (Δ vs P1 3.95) ✓; gaze face +3.0 and pupils +1.25 = 4.25, lids fully open ✓;
B top +2.6 ✓. **P3** top −2.6 ✓; gaze +2.4 ✓.

### A4.4 · FLOAT "spring-bob" (loop, distance-driven: 1.5 squares = 417 ms at 3.6 c/s, 12 f per loop; phase origin reset at the end of start, turn and taunt)

Read: *"wheee"*. A drop, a squash, a stretch on the rise, and a 1 px overshoot. The pupils lead travel and the hem trails 120 ms.
Key poses: **F1** f4 low (extreme) · **F2** f6 passing-stretch · **F3** f8 peak overshoot (extreme) · **F0** f0 = f12 settled top (passing and anchor).

| part | F0 f0 | F1 f4 | F2 f6 | F3 f8 |
|---|---|---|---|---|
| hover | t 0,+1.25 | t 0,−0.75 | t 0,+0.25 | t 0,+1.75 |
| body | s 1,1 | s 1.05,0.95 | s 0.952,1.05 | s 1,1 |
| face (y) | +1.0 | +1.8 (lags high) | +0.5 (lags low) | +0.6 |
| hem-6 (y) | 0 | +0.6 (own +1.0 at f5) | +0.8 | −0.6 (own −1.0 at f9) |
| lids | 0.10 | 0.10 | 0.10 | 0.10 |
Per view (constant through the loop, added to the rows above):
- **Front** (travel D): pupils **L +0.9,−1.6 \| R −0.9,−1.6** (lead down 2.0). Face x 0.
- **Side** (native R, travel forward): lean **rf +4** [top 1.4 fwd, hem 1.6 back] · face tf +0.8 (room 1.0) · pupils = side skin (+3.0 fwd) ·
  hem-6 tf −1.0 (constant trail).
- **Back** (travel U): no face · hem-6 t 0,−0.5 extra · lean 0.

Check: **outline** top F1↔F3 4.75 ✓, width F1↔F2 4.3 ✓, F0 vs F1 top 4.25 ✓ (F/S/B). **Gaze** front pupils lead 2.0 ✓ · side pupils 3.0 fwd + face 0.8 ✓ · back n/a.

### A4.5 · START "launch-stretch" (5 f = 167 ms @30; frame 0 = the walker's first displacement)

Key poses: **T1** f0 · **T2** f2 (67 ms) · **T3** f4 (hand-off to F0). Front/back: travel is vertical on screen, so "stretch along travel" = vertical.

| part | T1 · F / S / B | T2 · F / S / B | T3 |
|---|---|---|---|
| body | **s 0.926,1.08 [top +3.6]** / **s 1.08,0.926 [width +3.5]** / s 0.926,1.08 | s 0.95,1.05 / s 1.05,0.95 / s 0.95,1.05 | F0 |
| lean | · / **rf +6 [top 2.0 fwd]** / · | · / rf +5 / · | F0 |
| face | t 0,0 (leads down 1.0 from the posture) / tf +1.0,+1.0 / — | t 0,−0.5 / tf +1.0,+1.0 / — | F0 |
| pupils | L +0.9,−1.6 \| R −0.9,−1.6 / skin / — | same | F0 |
| lids | 0.05 | 0.05 | 0.10 |
| hem-6 | t 0,0 (not yet snapped) | **F t 0,+2.0 (snaps back = up) / S tf −2.5 / B t 0,−2.0** | F0 |

Check: **T1** F/B height +3.6, S width +3.5 & lean 2.0 ✓; gaze F pupils −2.0, S face 1.0 + skin 3.0 ✓. **T2** hem snap 2.0 / 2.5 / 2.0 ✓, gaze held ✓. T3 hand-off.

### A4.6 · STOP "boing" (6 f = 200 ms @30; ends on idle C1)

Key poses: **B1** f0 brake · **B2** f2 overshoot · **B3** f4 bounce-back. "Forward" = the ended travel direction.

| part | B1 · F / S / B | B2 · F / S / B | B3 · F / S / B |
|---|---|---|---|
| body | s 1.06,0.94 [top −2.7] (all views) | s 1.03,0.97 | s 0.98,1.02 |
| lean | · / rf −5 [top 1.7 back, hem 2.0 fwd] / · | · / rf −3 / · | · / rf +1 / · |
| face (abs, rest +1.0) | t 0,0 / tf +1.0,+1.0 / — | **t 0,−1.0** / tf +1.0,+1.0 / — | t 0,+1.5 / tf −0.8,+1.0 / — |
| pupils | L +0.9,−1.6 \| R −0.9,−1.6 / skin / — | same | → C-values (up) |
| lids | 0.10 | 0.10 | 0.14 |
| hem-6 | t 0,−1.0 / tf +1.5 / t 0,+1.5 | **t 0,−2.0 / tf +2.5 / t 0,+2.0** | t 0,+0.8 / tf −1.0 / t 0,−0.8 |

Check: **B1** top −2.7 ✓, gaze F −2.0 ✓. **B2** hem 2.0 / 2.5 / 2.0 ✓, gaze F face −2.0 vs rest ✓. **B3** hem Δ 2.8 / 3.5 / 2.8 ✓, gaze F face +0.5 and pupils back up 2.4 ✓.

### A4.7 · TURN "eyes-snap bounce" (7 f = 233 ms @30 = 67 ms lead + 167 ms core; the clip starts at T−67 in the NEW view)

Key poses: **N1** f0 (T−67: eyes already on the new heading, body still carrying the old travel) · **N2** f2 (T, the junction pivot) ·
**N3** f4 (rebound) · f7 = F0. "o" = the old travel projected into the new view.

| part | N1 · new F (o = +x) / new S (from D or U) / new B (o = +x) | N2 · F / S / B | N3 · F / S / B |
|---|---|---|---|
| pupils | **L +0.9,−1.6 \| R −0.9,−1.6 (stepped)** / skin / — | same | float lead |
| body | s 1,1 | **s 1.08,0.92 [top −3.6]** | s 0.96,1.04 |
| lean | · / · / · | · | · / rf +4 / · |
| wave-root | · / **s 1.06,1 [hem +2.6 flare]** / · | · / s 1.10,1 / · | · / s 1,1 / · |
| hem-6 | **t −2.0,0 (trails behind the old travel)** / · / t −2.0,0 | **t +2.0,0 (swings out to the outside)** / · / t +2.0,0 | t −1.0,0 (inside overshoot) / tf −1.0 / t −1.0,0 |
| face | t 0,+1.0 / tf +0.8,+1.0 / — | t 0,+0.5 / same / — | t 0,+1.0 |
| lids | 0.10 | 0.10 | 0.10 |
Reversal in side (R→L, new frame o = backward): N1 hem-6 tf +2.0 · N2 squash + hem-6 tf −2.0 · N3 lean rf +4. o = −x flips the hem-6 x signs.

Check: **N1** hem 2.0 (F/B) or flare +2.6 (S) ✓; gaze F pupils on the new heading 2.0 while the body has not turned ✓. **N2** top −3.6 ✓. **N3** top +5.4 ✓.

### A4.8 · TAUNT "bounce-for-attention" (one-shot, 1250 ms, 38 cells @30 spread over GHOST_TAUNT_MS; enters on the next float seam; the root keeps travelling)

Read: *"look at me!"*. The aim is quantised to the thief's side: the table is written for "thief to screen-right", and a runtime flip
covers screen-left in front and back. In side, cyan always aims forward and never looks back; if the thief is behind, it looks up at
"you" instead. The hops were re-timed to stay under the 3 Hz law (O-2). Key poses: **U1** f3 anticipation squash · hops (apex f6,
land f10, apex f15, land f20) · **U2** f21 big-eyed hold to f33 · **U3** f35 recovery dip · f38 = F0.

| part | U1 f3 · F / S / B | hop apex f6 (f15) | U2 f21–f33 · F / S / B | U3 f35 · F / S / B |
|---|---|---|---|---|
| body | **s 1.08,0.92 [top −3.6]** | s 0.93,1.08 | s 1,1 | s 1.05,0.95 |
| hover | t 0,−0.5 | t 0,+3.0 (+3.5) [top +6.6 / +7.1] | t 0,+1.0 | t 0,+0.5 |
| face | t +1.0,+0.5 / tf +1.0,+1.0 / — | t +1.5,+1.2 (+1.4) | **t +1.5,+1.0 (→ +1.7,+1.2 at f33; room)** / tf +1.0,+1.2 / — | t 0,+1.0 |
| pupils | **L +2.6,+0.4 \| R +2.4,+0.4 (locked on the thief)** / Δ 0,+1.2 / — | locked | locked | → float lead (F L +0.9,−1.6 \| R −0.9,−1.6) |
| lids / eye | **0.00 (stepped f1.5)** / 1.0 | 0.00 / 1.0 | **0.00 / 1.06** | 0.10 / 1.0 |
| lean | · / rf +3 / r −4 (toward the thief) | same | r −3 [top 1.0 toward the thief] / rf +3 / r −4 | · |
| hem-6 | t 0,+0.8 | t 0,−1.5 (−1.8; own extremes at f9, f18) | t −0.8,−0.5 | t 0,+0.5 |
| mouth | s 1.1,1.1 | s 1.1,1.2 | s 1.2,1.3 | s 1,1 |
| highlight | · | · | t +0.4,0 | · |
Lands f10 / f20: body s 1.06,0.94 / 1.04,0.96 · hover 0 / +0.3.

Check: **U1** top −3.6 ✓, pupils on the thief 2.5 ✓. **U2** top +2.5 vs land-2 ✓ + lean 1.0; gaze face 1.5 + pupils 2.5 = 4.0 ✓
(side: face 1.0 + skin 3.0 + up 1.2). **U3** top Δ 2.75 ✓, gaze back to travel 2.0 ✓. **B:** hops (top +6.6) and lean-toward (1.4) ✓, gaze n/a.

---

# PART B · TIMING (for in-betweening after the boards are approved)

Easing words are from the keyframe-animation skill. Loops use `ease-in` from an extreme into a passing pose and `ease-out` from
a passing pose into an extreme (a sine without a seventh word). "Trail" = the soft part's own key time, shifted from the driver's.

### B1 · THIEF

**Idle (27 f @24 = 1125 ms, seamless loop).** Body keys at f0 / f7 / f13 / f20 / f27 = f0, easing ease-in / ease-out / ease-in / ease-out.
Trails behind the body: hood +125 ms (3 f), hood-tip +167 ms (4 f), cloak-R-hem +167 ms (4 f), stub-L +125 ms (3 f). Visor y rides the
breath with no lag. The clip clock is `play.clockMs` + PLAYER_BREATH_PHASE (Part D).

**Idle-break A (30 f = 1250 ms, one-shot +return).**
| frames | ms | segment | easing |
|---|---|---|---|
| f0→f2 | 0–83 | I1 → A1 gather | anticipation-frames (2f dip toward the centre) |
| f2→f6 | 83–250 | → A2a peek right | ease-out |
| f6→f12 | 250–500 | A2a | hold 250 ms (moving hold: hood +1°, visor +0.3) |
| f12→f17 | 500–708 | cross → A2b | ease-in then ease-out (the body crosses at f14) |
| f17→f23 | 708–958 | A2b | hold 250 ms (moving hold) |
| f23→f26 | 958–1083 | → A3 catch | ease-in (the swing back) |
| f26→f30 | 1083–1250 | A3 → I1 | ease-out |
Trails: hood-tip +83 ms, cloak hems +125 ms, the counter-stub +42 ms.

**Idle-break B (30 f, one-shot +return).**
| frames | ms | segment | easing |
|---|---|---|---|
| f0→f7 | 0–292 | reach | ease-out (stub-L draw-order key `stepped` at f4) |
| f7→f12 | 292–500 | tug | ease-in (the brim comes down fast at the end) |
| f12→f22 | 500–917 | peek | hold 417 ms; visor slides +0.8; one flicker f17–f19 `stepped` |
| f22→f26 | 917–1083 | release | ease-out (overshoot +0.8 on the hood) |
| f26→f30 | 1083–1250 | settle → I1 | ease-out (draw order `stepped` back at f26) |
Trails: cloak-L-hem +83 ms behind the stub, hood-tip +125 ms behind the hood.

**Move (16 f per 694 ms, seamless, distance-driven).** Body keys at f0 / f4 / f8 / f12 / f16 = f0 (ease-in to the passing poses, ease-out to the extremes).
Trails, in ms at 7.2 c/s: stubs +43 (1 f), hood +87 (2 f), hood-tip +130 (3 f), cloak hems +130 (3 f).

**Start (5 f = 208 ms).** f0 S1 (the input frame; no earlier key exists) → f3 S2 ease-out (hood overshoot) → f4 S3 ease-out → hand-off.
Catch-up order: stubs arrive at 83 ms, hood at 125 ms, hems and hood-tip at 160 ms (inside the bible's 80–160 window).

**Stop (6 f = 250 ms).** f0 X1 (`stepped` from the walk frame: this is a CUT) → f2 X2 ease-out → f4 X3 ease-in (back-swing) → f6 I1 ease-out.
Trails: hood +42 ms behind the brace, hems +83 ms, stubs +42 ms.

**Turn.** Q0: visor offset ease-out over min(139 ms, the time to the cell). Q1 at f0 (`stepped` view swap) → Q2 f3 ease-out → f5 overlay 0 ease-out.
Trails behind the view swap: stubs peak at f2 (83 ms), hood-tip at f3 (125 ms), cloak hems at f3 (125 ms), matching the bible's 120 ms cloak lag.

**Celebrate (30 f = 1250 ms, one-shot +hold → I1).**
| frames | ms | segment | easing |
|---|---|---|---|
| f0→f3 | 0–125 | dip | ease-out; hold f3–f4 |
| f4→f11 | 167–458 | spin (views per the schedule, each swap `stepped`) | ease-in (it accelerates into the swish) |
| f11→f15 | 458–625 | K2 flare | hold 167 ms (moving hold 3°) |
| f15→f16 | 625–667 | spin out | `stepped` view swaps |
| f16→f26 | 667–1083 | K3 side-eye | hold 417 ms (moving hold: squeeze at f22) |
| f26→f30 | 1083–1250 | settle | ease-out (overshoot on the hood at f28) |
Trails: cloak-R lags stub-R by 83 ms in the swish; hood-tip lags the hood by 125 ms; the second swing of cloak-R peaks 160 ms after K3 lands.

### B2 · CYAN

**Idle base (51 f @30 = 1700 ms, seamless).** The S46 curve shapes are unchanged (sway sine; face lags +120 ms; torso +60 ms). Lids ride the
850 ms breath at 0.10–0.18. Pupils and face-y are constant.

**Scan (51 f).** f0→f3 anticipation-frames · f3→f5 ease-out (the pupils arrive at 167 ms; the face follows at f7, +60 ms) · hold f5–f17 (400 ms) ·
f17→f22 ease-in/ease-out (cross) · hold f22–f34 (400 ms) · f34→f40 ease-out (overshoot lean +1°) · f40→f51 base.

**Perk insert (26 f = 867 ms).** f0→f9 base · f9→f12 anticipation-frames (crouch) · f11.5 lids `stepped` to 0 · f12→f14 ease-out (overshoot +0.6 on the face) ·
hold f14–f22 (267 ms) · f22→f26 ease-out → base f26. The hem-6 extreme lands 120 ms after the snap (f16).

**Float (12 f per 417 ms, seamless).** F0→F1 ease-in (the drop) · F1→F2 ease-out · F2→F3 ease-out (overshoot) · F3→F0 ease-out.
Trails: face +50 ms, hem-6 +120 ms (the chain adds 20 ms per band).

**Start (5 f).** T1 at f0 → T2 f2 ease-out (the hem whip) → f4 ease-out → F0.
**Stop (6 f).** B1 f0 (CUT) → B2 f2 ease-out → B3 f4 ease-in → f6 C1 ease-out.
**Turn (7 f).** N1 f0 (pupils `stepped`, keyed half a frame early) → N2 f2 ease-in (it arrives at the pivot) → N3 f4 ease-out → f7 F0 ease-out.
Hem-6 trails the body by 120 ms throughout.

**Taunt (38 cells over 1250 ms).**
| cells | ms | segment | easing |
|---|---|---|---|
| f0→f3 | 0–100 | → U1 squash | anticipation-frames |
| f3→f6 | 100–200 | hop 1 up | ease-out |
| f6→f10 | 200–334 | hop 1 down | ease-in; land squash at f10 |
| f10→f15 | 334–500 | hop 2 up | ease-out |
| f15→f20 | 500–667 | hop 2 down | ease-in |
| f20→f21 | 667–700 | → U2 | ease-out |
| f21→f33 | 700–1100 | U2 | hold 400 ms (moving hold: face +0.2, eye 1.06) |
| f33→f35 | 1100–1167 | → U3 dip | ease-in |
| f35→f38 | 1167–1250 | → F0 | ease-out |
Hop period 334 ms (3.0 Hz). The lids open `stepped` at f1.5.

---

# PART C · THE MOVING PROOF

### C1 · Continuous demo: THIEF (≈ 12.4 s; rendered at game size and 4×, old next to new)
| # | state | view | ms | frames | boundary INTO this state |
|---|---|---|---|---|---|
| 1 | idle ×2 | D | 2250 | 54 | — |
| 2 | idle-break A | D | 1250 | 30 | matched (the break starts on an idle seam; A f0 = I1) |
| 3 | idle ×1 | D | 1125 | 27 | matched |
| 4 | start (input L) | L | 208 | 5 | **CUT on the input frame** |
| 5 | walk ×3 | L | 2083 | 48 | matched (start f4 = walk f4 + 0 overlay) |
| 6 | turn L→D (visor lead over the last ≤ 139 ms of 5) | D | 250 | 6 | **CUT at the turn cell** |
| 7 | walk ×2 | D | 1389 | 32 | matched |
| 8 | stop | D | 250 | 6 | **CUT on the stop frame** |
| 9 | idle ×1 | D | 1125 | 27 | matched (stop f6 = I1) |
| 10 | celebrate, E = D | D→L→U→R→D | 1250 | 30 | **CUT on the cash-out** |
| 11 | idle ×1 | D | 1125 | 27 | matched |

### C2 · Continuous demo: CYAN (≈ 11.0 s)
| # | state | view | ms | cells | boundary INTO this state |
|---|---|---|---|---|---|
| 1 | idle base | F | 1700 | 51 | — |
| 2 | perk insert + base f26–f50 | F | 1700 | 26+25 | matched (the perk replaces f0–f25) |
| 3 | scan | F | 1700 | 51 | matched (cycle seam) |
| 4 | start (travel R) | S | 167 | 5 | **CUT** |
| 5 | float ×4 | S | 1668 | 48 | matched (phase origin reset) |
| 6 | turn R→D | F | 233 | 7 | **CUT at T−67** (engine eyes-lead swap) |
| 7 | float ×3 | F | 1251 | 36 | matched |
| 8 | taunt (aim right) | F | 1250 | 38 | matched (waits ≤ 417 ms for the next float seam) |
| 9 | float ×1 | F | 417 | 12 | matched |
| 10 | stop | F | 200 | 6 | **CUT** |
| 11 | idle base | F | 1700 | 51 | matched |
The taunt comes before the stop because a taunt only happens while the ghost is travelling (D7). That is the true game order.

### C3 · Interruptions (render each as its own short strip)
| case | what happens | transition | pose that wins |
|---|---|---|---|
| **Thief: input during idle** | start f0 on the input frame | CUT, 0 ms | start S1 |
| **Thief: input during idle-break B mid-tug (f15)** | the break is abandoned | CUT, 0 ms | start S1. The hood pops up 3.5 px in one frame and reads as "caught in the act". Judge it at 4×; no blend is allowed (input law). |
| **Thief: input during idle-break A peek hold** | as above | CUT | start S1 (the hood pop is ≤ 5 px) |
| **Thief: turn mid-step** (walk at W3 when the turn cell arrives) | the new view's turn clip from φ 0 | CUT at the cell; the view change hides the phase jump; phase origin reset | turn Q1 |
| **Thief: second turn within 250 ms** | the newer turn replaces the older one | CUT | the newest Q1 |
| **Thief: stop during a turn (turn f2)** | the movement ended | CUT | stop X1; the turn's cloak swing is discarded |
| **Thief: release within the start (start f2)** | | CUT | stop X1 |
| **Thief: cash-out while walking** (walk L at W2) | celebrate E = L; the stop that fires on the same frame is suppressed | CUT | celebrate K1 |
| **Cyan: start during the scan hold** | | CUT | start T1 |
| **Cyan: turn mid-float** (float phase 2/3) | turn clip at T−67 | CUT; the body-bob delta of ≤ 1.5 px is masked by the pupil snap | turn N1 |
| **Cyan: stop during a turn (turn f3)** | | CUT | stop B1 |
| **Cyan: junction during a taunt** | the taunt continues at the same cell index; the sheet swaps to the new view's taunt at T−67; no turn clip | view CUT, same frame | taunt |
| **Cyan: taunt hash during the thief's hit** | suppressed (user answer 3) | — | float continues |
| Strike / spook / thief hit (outside this proof) | they outrank everything above | CUT | the reaction |

**Priority.** Thief: hit > celebrate > (caught, later) > stop > turn > start > walk > idle-break > idle. Cyan: strike > spook > taunt > turn > stop > start > float > perk > scan > idle base.

**Why there is no crossfade anywhere** (O-8): these are baked cutout sheets. A crossfade of two different poses draws two outlines
for its whole length, which is the ghost/haze defect (LDET). Every boundary is either a matched cut (the incoming frame 0 equals the
outgoing pose) or a cut into a strong pose, which the brief's "strong poses must not blend away" asks for.

---

# PART D · CONTROL + ENGINE SWITCH-OFFS

**Direct control (thief).**
- Nothing plays before the first displacement frame. The start S1 is the input frame, with no earlier key.
- The turn body swap happens on the turn cell. Only the visor leads, from `play.want`, ≤ 139 ms, and it is a gaze-only layer.
- Stop is on the stop frame.
- No clip ever holds, delays or re-times the walker. `walkCells`, `prog`, `dir` and `want` are read and never written.

**Engine hand-offs this spec needs** (presentation only, codotty, behind the flag):
1. A presentation memo for the walk and float phase origin, reset at every move edge and every turn. The thief also resets at the end
   of the start clip; cyan resets at the end of start, turn and taunt. `walkCells` itself stays untouched.
2. The thief visor as its own layer with a runtime offset, for the Q0 lead (Part F item 1).
3. Celebrate sets the post-clip facing to D (the round is over; there is no input).
4. The idle-break starts at the first idle seam after the 2600 / 4800 ms timer (≤ 1125 ms later, so the entry is matched).
5. Cyan incidental schedule on standing time: scan on cycles 1, 3, 5…; perk on cycles 2, 5, 8…; perk wins a tie.
6. A cyan taunt enters at the next float seam (≤ 417 ms after `tauntAtMs`).
7. GHOST_EYES_LEAD_MS 83 → 67 (2 f @30) for this set only. The eyes-lead swap starts the TURN clip; it does not start the float sheet of the new view.

**Engine effects OFF per clip.** Anything not listed stays as it is today: spotlight ring, contact shadow, hit flash, shockwave ring and rim light are board work, not deformation.

THIEF (the new set makes `playerAlive()` return sx = sy = 1, rot = 0; hitFlash stays):
| clip | ALIVE_START squash (140 ms, ALIVE_SQUASH 0.06) | ALIVE_LEAN_DEG 5 | ALIVE_STOP overshoot (240 ms) | breath ALIVE_BREATH 0.03 @ 0.9 Hz | ALIVE_HIT_SQUASH recoil + rot | PLAYER_BOB_FRAC | PLAYER_SHADOW_RISE_SHRINK |
|---|---|---|---|---|---|---|---|
| idle | OFF | OFF | OFF (the stop clip carries it) | **OFF (in the clip)** | n/a | 0 | OFF |
| idle-break A / B | OFF | OFF | OFF | **OFF** (today it multiplies on top of the clip) | n/a | 0 | OFF |
| walk | OFF | **OFF** (the side clip carries 3°) | OFF | OFF | n/a | 0 | read the clip's dip or 0 |
| start | **OFF** | **OFF** (no ramp) | OFF | OFF | n/a | 0 | 0 |
| stop | OFF | OFF | **OFF** | OFF | n/a | 0 | 0 |
| turn | OFF | **OFF** (today it flips with dir[0] on the cell) | OFF | OFF | n/a | 0 | 0 |
| celebrate | OFF | OFF | **OFF** (fires on the same frame as the cash-out) | **OFF** | stays on the OLD hit path only if a hit outranks | 0 | 0 |
The lava bounce (a warm re-blit) stays on the walk only, as today. It needs warm copies of the new walk sheets (cache, Part G).

CYAN (the s41 path already stands down the breath scale, strike squash, sprint stretch, GHOST_LEAN 12° / GHOST_LEAN_STRETCH 0.06 and GHOST_JUNCTION 0.12 / 0.08; all stay OFF for every clip below):
| clip | idle pacing `s41IdleFrame(…, ALIVE_BREATH_HZ, …)` | eyes-lead sheet swap | s41 blink overlay | taunt during the thief's hit |
|---|---|---|---|---|
| idle base | **replace**: pace by the clip's own 1.70 s off `play.clockMs` + the ghost phase | n/a | ON, re-rendered for lid rest 0.14 | — |
| scan / perk | as the base (inserted on cycle boundaries) | n/a | **OFF** (the clips key the lids) | — |
| float | n/a | used as the TURN trigger | ON (rest 0.10) | — |
| start / stop | n/a | n/a | **OFF** | — |
| turn | n/a | **starts this clip at T−67** | **OFF** | — |
| taunt | n/a | a view swap at the same cell index | **OFF** | **suppressed** |

---

# PART E · DEVIATIONS FROM THE BIBLE (numbered objections; the bible file is unchanged)

- **O-1 · Thief walk cycle 556 → 694 ms** (WALK cells per cycle 4 → 5 for the new set; step 278 → 347 ms).
  - The bible's two dips per 556 ms put the vertical at **3.6 Hz**, which breaks its own cast-wide law ("every repeated oscillation ≤ 3 Hz").
  - At 5 cells the dips run at 2.9 Hz and the cloak swing at 1.44 Hz.
  - Jev `choice`: five_cells 0.91 / tiny_dip 0.09 / keep_bible 0.00, confidence 0.86. `noul` "needs design judgement" = 0.75, so **the game designer rules**.
  - Fallback: keep 556 ms and cut the dip to ≤ 0.6 px p-p, so the step reads only on the lateral axis.
- **O-2 · Cyan taunt hops 200 + 200 → 334 + 333 ms** (same law: 200 ms hops = 5 Hz). The big-eyed hold is 400 ms (bible 500) and the settle 150 ms (bible 350).
- **O-3 · Celebrate: the over-the-shoulder glance moves from the side view to a FRONT side-eye slit, and the clip always ends facing D.**
  - The side plate's visor opening is 2.3 px wide, so a glance has nowhere to slide there. The front bowl has 4.0 / 4.8 px of room.
  - The back-turned flare hold (the signature silhouette) is kept.
- **O-4 · Frame-grid rounding:** thief start 200 → 208 ms (5 f), stop 240 → 250 (6 f), turn follow-through 240 → 250 (6 f), idle 1112 → 1125 (27 f; the
  breath is in the clip, so nothing is tied to 1112). Cyan start 150 → 167 (5 f), stop 210 → 200 (6 f), turn = 160 core → 167 + 67 lead.
- **O-5 · Idle-break A peeks right first, then left.** The idle posture already leans right, so the bible's left-then-right ended with a recovery that did not read (Δ 1.6 px). Right-then-left gives the recovery catch Δ 7.9 px.
- **O-6 · Walk sway ±1.5 → ±1.0 px, and a ±1° tilt.** This keeps the whole-body share under the plan's 50 % gate; the articulation (hem corners 2.2 / 1.9, stubs, hood lag) carries the step.
- **O-7 · Cyan taunt face slide 2.0 → 1.5 px** (front face room 2.9 with the eyes at 1.06). The side view is 1.0 (room).
- **O-8 · No crossfades.** The plan §5 suggested 100–150 ms for idle ↔ move. Baked cutout poses would ghost, so matched or strong-pose cuts are used instead (Part C).
- **O-9 · The cyan perk is an 867 ms insert, not a full 1700 ms variant** (cache). The scan stays a full cycle.
- Applied from the user's answers, not objections: the thief power clip is DROPPED; the thief caught reaction is deferred (one clip, identical every time, RG-C5), not in this proof; taunts are suppressed during the thief's hit.
- **RG-C5 statement:** no clip in this file reads a stake, win size, tik size, streak or balance. The celebrate variants are chosen by entry FACING only, and the taunt aim by the thief's screen SIDE only.

---

# PART F · HARD TO RIG (for rigotty; plateotty / inpaintotty / codotty where named)

1. **Thief visor = its own clipped layer.** The eyes must never leave the bowl (a Spine clipping attachment in the hood's bowl shape).
   - In the side view the eye discs already stick out past the hood outline (JUDGE #7): plateotty cuts the side visor already clipped.
   - The Q0 lead and any later "look toward danger" need the visor exported as a separate sheet layer that the engine can offset by ≤ 3 px.
   - Without that, Q0 is dropped: the visor then lands on the new heading on the turn clip's f0, a 0 ms lead.
2. **Cloak construction per view.**
   - Front: two halves over a dark inner-robe under-layer inpainted to the hem and ≥ 3 px wider than the maximum parting (the walk opens the parting 2.5 px; JUDGE #5 notch).
   - Back: ONE cloak mesh deformed by both collar bones and both hem bones. There is no split, so there can be no notch. The K2 flare (r +18 plus a +8 hem) needs ≥ 6 mesh rows in that corner, or it creases.
   - Side: the near cloak comes from the plate. The far cloak and far stub must be invented (inpainted copies, 15 % darker, drawn behind). They carry half of the side step, so the limp gate depends on them.
3. **Stubs.**
   - Separate parts with an inpainted full-teardrop root, so no crease or poke (JUDGE #4). Walk range ±14°.
   - The hood-tug reaches r +120 (front) and rf −140 (side), with a stepped **draw-order key** above the cloak.
   - The celebrate stub-R reaches r +35 while it holds the flared cloak edge.
4. **Hood-tip** has no image of its own: it is a weighted bone on the hood mesh (top 10 px front, tip side, bump back). Too hard a weight will pinch the dome.
5. **View-swap celebrate.** Pivots differ per view (visor −1.3,35.8 front vs +13,36.5 side), so skin swaps inside one animation would jump.
   Bake one animation per view and stitch the frames per the view schedule. That gives 3 sheets (E = D, L, U); E = R = flip of L.
6. **Side-view walk gate.** Half-cycle E1 energy ratio 0.85–1.15 (the V1 / V2 limp was 0.67). The keys are symmetric by construction (near and far swing opposite at equal amplitude), but the far layer is half hidden. Measure it on the render, not the keys.
7. **Hand-off continuity.** The start, turn, taunt and stop clips must end ≤ 1 px from the next clip's frame 0. That only holds if codotty adds the phase-origin memo (Part D item 1). Bake start and turn as walk track + overlay track so the match is automatic.
8. **Cyan lids at a rest of 0.14** (S46: 0.50). The lid art must still read as a lid edge at 14 % and not as a thin line. The s41 blink sheet must be re-rendered.
9. **Cyan face room.** Face x ±2.9 front, +1.0 forward in side. Perk face +3.0 up and taunt eyes at 1.06 are the tightest spots: check that no eye corner crosses the dome outline. If one does, cap the face at +2.5 and add hover +0.5.
10. **Cyan hem.** S46 baked the hem with physics (warm-up of 20 cycles). This spec keys the chain explicitly (chain rule A3), so the 120 ms lag is exact and the loops stay seamless. Physics mix stays 0.
11. **Spine semantics** (Section 0): half-frame-early keys; `stepped` for the pupil, lid and visor snaps and the draw-order swaps; a real key on every loop end; `bounds_anchor` per skeleton.

---

# PART G · BAKE LIST + FRAME BUDGET (codotty measures against S45's 12 MiB per figure with `cache-breakdown.mjs`)

| figure | clip | cells per view | views authored | cells |
|---|---|---|---|---|
| thief | idle / break A / break B / walk / start / stop / turn | 27 / 30 / 30 / 16 / 5 / 6 / 6 | 3 (D, L, U; R = runtime flip) | 360 |
| thief | celebrate (per entry E) | 30 | 3 entries (D, L, U; R = flip of L) | 90 |
| thief | visor layer (if item F1 is built) | small crops, all front and side cells | | ≈ 0.1× of the above |
| cyan | idle / scan / perk / float / start / stop / turn / taunt | 51 / 51 / 26 / 12 / 5 / 6 / 7 / 38 | 3 (front, side R, back; L = flip) | 588 |

If the budget refuses this, cut in this order:
1. The scan becomes a 26-cell insert like the perk (−75).
2. Drop the back-view incidentals (the back idle is rarely seen: −77 cyan, −60 thief).
3. Collapse celebrate to E = D only, with a one-frame snap to D on entry (−60).
Warm (lava) copies are needed for the thief walk only.

**Order of work** (LAW 0: freeze poses before assembly):
1. Render the Part A boards as stills at game size and 4×.
2. Tim approves.
3. Rigotty in-betweens per Part B.
4. Gateotty verifies against the check tables.
5. Animotty judges the Part C demos and interruptions.
6. Codotty wires behind the flag.
