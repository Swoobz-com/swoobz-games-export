# JUDGE: rig-compare-thief (animotty, 2026-09-23)

> Animotty review: thief walk + idle, V0 / V1 / V2, judged on the sheets at game size (128 box) and on the 2x frames.
> Read-only. Nothing in the folder was changed apart from this file. All numbers below come from my own scripts
> run on `sheets/*_128.png`, `frames/`, and the live game sheets `assets/player/walk_{D,L,R,U}.png`. I checked the
> builder's numbers against my own and did not reuse any of them.

## Verdict

**V0 reads smoothest overall. V2 is smoothest front/back only. Real rigging is not worth pursuing as a smoothness fix
right now.** The rig adds one real thing, internal articulation. The cheapest way to get that is a lagging hem deform
on V0, not a skeleton.

| | front/back (D, U) | side (L/R) | one body with weight | ship-blocking defect | overall |
|---|---|---|---|---|---|
| V0 current glide | pulse by design, lumpy pace | **best, even** | yes, rigid block, no follow-through | none of its own (visor seam is shared) | **1st** |
| V2 Meshy + rig | **best, even** | limps | articulated, but a trot (off-direction) | limp, arm crease, hem notch | 2nd |
| V1 Tripo + rig | even, like V2 | limps | same as V2 | **second face on the back** | out |

Jev check (typesafe `choice` + `noul`, jev-1.13.0, state = my measured evidence): smoothest = **V0 0.85** / V2 0.14 /
V1 0.00 / none 0.01, confidence 0.79. "Is one bounded rig attempt worth it" noul = **0.39** (leans no). Both agree
with my own read. Jev advised; the verdict is mine.

## 1. Smoothness as a player sees it

Display context, from `js/xlplay.js`: the 128 box is drawn at about 3.3 cells, 46-69 CSS px on a phone (DPR 2-3
upsamples it, so the 128 sheet pixels are what reach the screen). The walk phase is **distance-driven** at
4 squares per cycle, which works out to 1.8 cycles/s, about 22 fps, not a fixed 24. The compare sheets draw the
character about 25 % larger in the box than the live game sheets do (98 px tall against 79 px in
`assets/player/walk_D.png`; the builder discloses this), so every V1/V2 amplitude below will be about 20 % smaller in game.

### Separating "moves less" from "better built"

The builder's framing is that V2 measures smoother partly because it moves less. That is **only half right**:

| walk, 128 sheet | V0 | V1 | V2 | what it means |
|---|---|---|---|---|
| D: root travel per loop (px) | 20.4 | 17.1 | 16.9 | V1/V2 translate less |
| D: vertical peak-to-peak / squash (px) | 8.0 / 8 | 3.3 / 1 | 3.1 / 1 | the gross bounce is gone in V1/V2 |
| D: pixel change per frame, E1 | 9.1 | 10.1 | 10.1 | **V1/V2 change the image as much or more** |
| D: deformation after centroid alignment | 4.6 | 8.5 | 8.4 | **1.8x more internal articulation (the rig)** |
| D: step min/max (1 = metronome) | 0.17 | 0.47 | 0.42 | V1/V2 evenly paced |
| D: diff-energy peak/mean | 1.45 | 1.30 | 1.28 | V1/V2 have no accent frame |
| U: E1 / step min/max | 8.5 / 0.16 | 11.0 / 0.38 | 7.7 / 0.42 | same pattern |
| **L: root travel (px)** | **20.8** | 12.0 | 11.9 | side view: V1/V2 really do move less |
| **L: first-half / second-half E1** | 1.17 | **0.69** | **0.67** | **V1/V2 limp** |
| L: centroid steps f0-5 vs f6-11 (px) | 1.9-3.1 vs 1.0-2.0 | **0.3-0.6 vs 0.8-2.1** | **0.3-0.6 vs 0.8-2.0** | one step is almost still |

- **Front/back:** V1/V2 are smoother because of how the motion is built, not because there is less of it. The
  total image change per frame is equal or higher. The motion has moved out of root bounce into body articulation,
  and the keys are a symmetric two-beat (period 6 inside the 12 frames), so no single frame carries an accent.
- **The catch:** that even pace is the **two-footfall trot Tim rejected in S36** ("te derpy, te veel bounce ...
  inktvis-achtig, slomer en minder vaak"; `tools/blender-cast.py` GLIDE block). V0's lumpy pace (0.55 to 3.18 px
  per frame) is the authored squid jet: a 30 % rise, a 70 % coast, and the contraction leading the lift. A
  per-frame step metric **penalises the intended accent**. So in D, "smoother" mostly means "more metronomic", and
  metronomic is not what this character is supposed to do.
- **Side view (half of the maze moves):** V1/V2 are clearly worse. The hem halves and arm stubs are keyed on
  `sin(ph)` to be read from the front, and in side view one half-swing is hidden behind the body. The result is a
  visible limp: one step moves 0.3 px per frame, the other 2.0. V0 stays even.
- **One body, weight, follow-through:** V0 reads as one body with the most weight (8 % squash on the pulse), but it
  is a rigid block. The thief GLB spec has `hem=None` (`blender-cast.py:1510`), so nothing trails. V1/V2 add a
  lagged head nod (phase offsets of 0.6-1.0 rad). The cloak halves and arms, though, are keyed **in phase** with the
  root. That is simultaneous motion, not overlapping action, so none of the three has real follow-through.
- **Loop seams:** there is no pop in any walk loop. The diff energy at the wrap is at or below the internal maximum
  in every clip (V0 0.84-0.90 of the mean; V1/V2 1.09-1.28 of the mean against an internal peak of 1.16-1.30, which
  is just the seam landing in a fast phase). Idle: V0's wrap frame has the largest second difference (1.5-1.6x the
  median), but at 0.36 px per step it cannot be seen. V1/V2 idle is slightly calmer and more articulated
  (E2/E1 0.71-0.78 against 0.79-0.97).
- **Jitter:** the centroid paths of all three are 99.5 %+ explained by the first two loop harmonics. No version
  has high-frequency jitter.

## 2. Defects, ranked (blocking first)

| # | defect | where | class | fixable? |
|---|---|---|---|---|
| 1 | **Second face on the back of the head** (Janus): white eyes and a dark visor, 2,140 back cyan texel loops against 0 on V2 | V1 walk U (every frame), also an eye at the back of the head in L | **generator (Tripo H3.1)** | texture repaint only; drop Tripo |
| 2 | **Side-view limp**: half-cycle energy 0.67-0.69, steps 0.3 vs 2.0 px | V1 + V2 walk L (identical, so it comes from the keys, not the mesh) | **key defect** | yes: re-key for the side read |
| 3 | **Gait contradicts the S36 ruling**: two footfalls per cycle, cloak halves acting as legs | V1 + V2 all walks | **key design** | yes: re-key the glide |
| 4 | **Arm-stub spike/crease plus a see-through gap** (alpha holes 48 and 14 px at 2x on V1, 4+5 px on V2) | V1/V2 walk L, around f1-f3 and f9 | **rig weights** (hard zone weights) | yes: smooth weights or a corrective |
| 5 | **Hem flare plus a notch where the cloak halves part**; bbox width swings 6 px (V1) / 9 px (V2) once per loop | V1/V2 walk L and D, around f8-f10 | **rig/key** (rigid split halves) | yes: a cloak chain instead of two rigid "legs" |
| 6 | **Visor-pulse seam tick** (section 4) | **all three**, and in the game today; V1/V2 copy V0's per-frame strength (`rc_build.py:266`) | **pipeline** | yes, cheap |
| 7 | Eye discs stick out past the hood outline in side view | walk L, all three (same eye construction as the game, sphere at x*1.08) | construction, shared | yes |
| 8 | Stitched seam line down the centre of the hood and visor | V1 D | generator texture | moot if V1 is dropped |
| 9 | Hue skews yellow: cloak H 0.101 against approved 0.061 (V0 0.075, V1 0.078) | V2 | generator texture | yes: hue shift |

The builder's "tears" (0/2/1) are really #4, the arm stub separating from the body. They are not mesh rips.

## 3. On-model against `front_approved_256.png`

- Silhouette (bottom-aligned, same height) IoU against approved: V0 0.871, V1 0.879, V2 0.869. Width/height
  0.754 / 0.733 / 0.722 against approved 0.781. This does not separate the versions.
- **Colour is off equally for all three.** Cloak saturation is 0.48-0.51 with value clipped at 1.0, against the
  approved matte rust (S 0.73, V 0.69). That comes from the shared post and material, not from the rig.
- By eye: **V0 is closest**. Its long hood tip trails back like the approved hood, and it has the dark visor bowl,
  cyan eyes and smile. V2 is close, with a shorter, rounder hood, and is yellower. V1 has a narrower hood, a taller
  oval visor, the centre seam line, and the back face. All three render the approved eye ovals as saturated cyan
  blobs once bloom is applied.

## 4. V0 visor-pulse loop defect: CONFIRMED in the live game sheets

Measured in `assets/player/walk_{D,L,R}.png` (U shows no visor). The metric is the mean cyan excess ((G+B)/2 - R)
of the brightest 40 visor pixels per frame, which does not depend on area:

| sheet | f0 → f11 | inner steps | seam step (f11 → f0) |
|---|---|---|---|
| D | 190.8 → 199.6, climbing steadily | +0.4 to +1.6 | **-8.8** (5.5x the largest inner step) |
| L | 185.4 → 192.6 | at most +2.1 | **-7.2** |
| R | 186.1 → 194.5 | at most +1.5 | **-8.4** |

The same thing measured as visor whiteness (mean R channel on D): 82.5 falls to 76.1, then jumps **+5.9** at the
seam, against an inner maximum of 1.7. Luminance is clipped at about 207 by the bloom, so the player sees a
**whiteness/saturation tick** on the eyes, not a brightness pop. It happens once per cycle, about 1.8 times a second.
It is small but it is real, it is in the game today, and V1/V2 carry it identically.

Cause (my inference, but the arithmetic matches to the digit): the thief is animated with emit_base 2.2 and
strength = 2.2·(1 + 0.35·(0.5 + 0.5·cos 2πt)). Sampled at t = (f-1)/**30**, that gives f1 = **2.97** and f13 =
**2.27**, which are exactly the builder's numbers. So the eyes' material (`thiefglb_visor.005`, per the builder's
probe) is carrying an emission curve with a stale **30-frame** period (the pre-S35 walk length), while the transforms
were re-keyed at 12. Fix: key the material the eyes actually use over 12 frames, or clear its stale action, then
re-render the thief sheets. Owner: codotty / cast pipeline (`tools/blender-cast.py`, `tools/blender-glb-cast.py`).

## Is real rigging worth it for the thief?

**Not as a smoothness project.** Measured, the rig's only real gain is internal articulation (1.8x). At about 58 CSS
px that is roughly 1-2 CSS px of hem movement. Everything else that looked better (the even front/back pace) is the
gait Tim already rejected, and it costs a side-view limp.

**Do these first (cheap, local):**
1. Fix the visor seam (section 4). It is in the game today.
2. Give V0 the follow-through the rig was supposed to add, **without a skeleton**: a `hem_sway`-style shape key or
   lattice on the thief GLB, driven by the existing `_pulse(t, GLIDE_RISE, GLIDE_HEM_LAG)`. The ghosts already use
   this, and the thief spec just passes `hem=None`.

**If Tim still wants a proper rig attempt (one bounded round, then stop):**
- **Mesh:** V2 (Meshy 7.1). Drop Tripo because of the Janus face. Hue-shift the texture back toward H 0.06.
- **Keys:** port the **S36 GLIDE** onto the skeleton: one asymmetric pulse (rise 0.30, contraction leads at 0.16,
  coast stretch), sway/surge/roll at the glide values. No two-beat and no "legs".
- **Secondary:** a cloak chain of 2-3 bones per hem half plus a hood-tip bone, each lagging the root by 0.10-0.15 of
  a cycle with a small damped overshoot. Arm stubs lag as well. Smooth (not zone) weights at the arm/cloak join.
- **Acceptance gates (at the drawn size, all four directions):** vertical profile is a pulse with rise ≤ 35 %,
  2.5-3.5 px peak-to-peak (the existing S36 band); side-view half-cycle energy ratio 0.85-1.15; aligned deformation
  at least 1.3x V0; wrap diff energy at or below the internal maximum; zero alpha holes; no back face; visor
  looping on 12.
- If round 1 misses the side-view gate or the hem looks noisy at 58 px, **stop and keep V0 + hem key**.

## Method (reproducible)

Game-size sheets, alpha > 128 silhouettes. Centroid steps include the wrap. E1 = mean |premultiplied RGB diff| of
consecutive frames. E2 = mean |second difference|. Deformation = E1 after shifting frame i+1 onto frame i's
centroid. The half-cycle ratio is mean E1 over f0-5 divided by f6-11. Jitter = 1 minus the variance share of loop
harmonics 1-2. Alpha holes = scipy `binary_fill_holes` minus the mask at 2x. Visor = cyan mask
(B, G > 140; R < 0.75·min(G, B)) on each tile of the 6x2 live sheets.
