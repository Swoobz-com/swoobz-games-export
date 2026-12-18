# Visual judgement: livelier 10 s cave variant (aliveness-director, independent, 2026-09-30)
This is a taste verdict only. It is not a technical PASS (flash and hotspots belong to verotty) and makes no handset claim.

## Verdict
SHOW THE COMPARISON TO THE USER. I found no concrete visual blocker. Every change is clean, local and free of slop.
**The bar is PARTLY met.** At full-board 1x the variant is clearly livelier in one place: the steam next to the thief's route.
It is modestly livelier in two places, the fE plants and the R-c rock, but both sit in the lower-left, away from the route
the thief runs in this 10 s window. It is marginal in the sparks, and R-a is invisible at game size.
The lava was already the main source of life, and it is unchanged.
Whether the variant now "feels alive without hunting" is the user's call, and this comparison is fit for making it.

## Method and coverage (read this first)
- **No live temporal playback was viewed.** I decoded every frame of current-desktop-10s and livelier-desktop-10s.
  The clock was identical, 0-9983 ms, 600 frames each.
- From those frames I judged dense frame strips at 1x-x5, extreme-pose pairs, and same-clock difference maps against the
  hole edges, plus full-board range maps.
- I tracked the fE orbs by brightness centroid. This checks the timing claims only; it is not the basis of the verdict.
- I viewed full-size frames first (t = 2.5 s), then crops. I did not view the detail clips; my own crops cover the same material.
- The phone crop was checked at frames 168-222 only.
- No real-phone test, no runtime performance, no 1170x2532 framing.
- Evidence is in reviews/visual/ev/ and scripts in reviews/visual/scripts/. Both read decoded MP4s only.

## Per-effect visible read
1. **fE plants: pass as craft, modest as life.**
   - Top orb: about 6.0 px peak-to-peak, against 2.9 px in current. Mid orb: 2.65 px, against 1.0 px.
   - The top orb follows the mid orb by about 0.16-0.27 s. The push takes about 3.1 s and the recovery about 4.9 s.
   - One full 8 s cycle fits inside the 10 s.
   - At x4 the extreme poses look like rigid caps on a bending column: no squish, roots fixed, no whole-patch slide.
   - Weakness: the lower stems barely move (under 0.6 px). The group therefore reads as one orb column leaning, not as
     several stems answering at different phases.
2. **R-c: pass.** The +6 deg tilt eases in slowly with a sink, holds, and returns more slowly. It reads as heavy, not springy.
   - Same-clock difference against current: 0 px with |diff| > 6 outside the owned hole at f140 (+peak) and f470 (-peak).
   - I saw no new double rim and no clipped ring at the hole edge at x5.
   - The upper-left arc lines are inherited and look no worse.
   - **R-a** is clean, but the nudge is only barely visible at x4 and not visible at 1x (17 px rock).
3. **Sparks: better, still small.**
   - Current: a tight cluster rises about 20 px and is gone in about 1.2 s.
   - Livelier: a fan with distinct arcs rises about 40-50 px, decelerates, and fades out above the band, about 1.5 s visible.
   - At about 2.9-3.2 s (f178-196) the cores dim to near-invisible as they cross the bright lava streak, then reappear above it.
     The flight reads as rise, dip, reappear rather than one continuous arc.
   - Brightness and count are unchanged; nothing was added.
4. **Steam P1: pass. This is the strongest gain.**
   - The original bake plume is back. At 1x it roughly matches the env-motion r3 original, with a soft taller haze above.
   - The plume stays connected to its source. The top thins softly, there is no opaque wall, and no second baked copy.
   - It moves gently upward: temporal std 0 -> 0.84 in the top band and 0.86 -> 1.88 in the upper band. The core moves
     less than current's streaky wisps.
   - It is not too much against the player: it is in the corner, low contrast, and outside the lanes.
5. **Path, cast, lighting and RM.**
   - The range-difference map is black everywhere except the four layers, so there is no global light or colour change.
   - Cast and pellets are the same frames, and followability is unchanged.
   - The RM files are byte-identical between current and livelier.
   - The reduced frame shows the visible baked plume.

## Confirmed residuals (maximum 3, not fix tasks)
1. **Sparks dim mid-flight** for about 0.2 s against the bright streak. This is confirmed at x3. At 1x the cores are 1-2 px,
   so the gap is real but low-salience.
2. **R-a's nudge is invisible at game size**, so the stone "weight" beat depends on R-c alone.
3. **fE and R-c are off the thief's 10 s route** (top-right loop), so the biggest plant and rock gains are seen only at a glance.
   fE also reads as one leaning column, not staggered stems.
