# R2 technical triage (verotty, read-only, bounded, 2026-09-29)
Scope: the r2 emitted PNGs (frames-proof-r2) against the approved r3 PNGs and the C still. No decoding, no re-render, no maker imports. Scripts and evidence: t1.py/t1_hotspot.json, t2.py/t2_root.json, t3.py/t3_rootband.json. STOP/quiet markers were absent at start. Model: claude-opus-5-5[1m].

## 1 Hotspots: the two headline numbers are NOT new defects. A small real defect sits underneath them.
Mask and reference: env-motion build-r3/hot-desktop.npy (11 855 px). Cast excluded by the maker's `occ` dilated 1 px. Reference = the same r3 frame, or the still. L* from sRGB D65.
- **+5.633 vs still (the checker's figure): r3 baseline.**
  - Worst pixel: frame 295 at (561,316). r3 is already +5.63 there, and the r2 RGB is identical to r3 (diff 0), outside every new layer.
  - 18 975 of the excursion rows are pixels where r3 itself is over +1. Among pixels the new layers raise by more than 0.5 vs r3, the largest value is +1.07 vs still. Not computed: the maximum over the 315 rows where r3 is at most +1 and the new layers add at most 0.5.
  - This number measures r3, so it cannot judge r2. Report "new − r3" rows instead.
- **+6.157 vs r3: rock occlusion/uncover, not over the cap.**
  - Frame 172 at (1141,419), in R-a's area. r3 is −6.46 below the still there; r2 is −0.30.
  - The pixel lies in the new-layer mask but not in `rockop`. That is why cast_only == cast_and_opaque_rock: none of the 5 422 new-raised rows fall under the opaque body.
- **Genuine new defect (small): the guard is not held in the output.** 72 distinct hotspot pixels are raised by the new layers (more than +0.5 vs r3) to above still+0.9.
  - Maximum +1.07 vs still, which also breaks the brief's still+1 cap by 0.07.
  - Examples: frame 41 at (331,673) +1.07; frames 43–44 at (310,689) +1.06; frame 34 at (1007,290) +1.06 (r3 −0.32).
  - Cause (build-cave-life-r2.py, final guard in Cave2.apply): the clamp is applied in float L*, before `rgb_safe` and 8-bit rounding.
  - The clamp also fixes only L*, not colour: (310,689) is clamped in L* but differs from r3 by 42 RGB levels, so it is still a recoloured hotspot.
  - Fix: clamp after quantisation (or aim for still+0.7), and clamp the chroma/hue difference against the still too, not only L*.
- **Decoded +5.08 "same as r3" is also the baseline max.** The count difference (45 vs 41 px/frame desktop, 193 vs 186 phone) fits the 72 px above plus 4:2:0 chroma bleed around the lit rock ring. That is NOT proven, because I did not decode.

## 2 fA/fB "root" change: real displacement caused by the s-field formula. Not colour.
- The bottom 0–2 rows of the group move by less than 5 L* (fA at most 3.96, at a pixel 4 rows up; fB 0.03). The 5 L*-plus changes sit 3–10 rows above the group's lowest root.
  - fA: 165 px; worst frame 208 at (435,76), 10 rows up, 40 L*.
  - fB: 115 px; worst frame 298 at (1325,137), 9 rows up, 29 L*.
- A shift test on each worst row confirms displacement: the best row shift is fA −1.6 px (SSD 293→56) and fB +2.8 px (122→3.5).
- Cause (segment_plants): anchors are "the bottom 2 rows of every component within 10 px of the group bottom gb". Below the seed row, height is `geo = gb − yy`, measured from the GROUP bottom. A stem whose own base is 3–10 rows above gb therefore gets s = (gb−b)/hs > 0 at its own anchor rows, and its base swings. hs can be as small as 4 (capped by the cap's gmin), which makes this worse.
- Minimal fix: measure height from each component's own bottom b_j (geo_below = b_j − yy, s = 0 on `anch`), or set s = 0 on all anchor pixels and ramp from there. Then re-run the root metric on those anchors plus a displacement test, not raw |dL| alone.
- NOT proven:
  - That the maker's exact 18.2/2.9 came from these same pixels. masks-r2/ and clean-plates-r2/ are EMPTY, so the r2 anchors/s were never saved and I rebuilt them from r1 masks.
  - Whether fB's 2.9 is steam showing through soft root edges (colour) rather than displacement.
  - Saving the r2 masks is itself a deliverable gap.

## 3 Flash
- Desktop general+red: 791/133 px vs 21 824 (maker, decoded).
- Phone and fixed-crop general: 709/930 CSS px vs 19 200. That allowance assumes a ~30 cm viewing distance.
- Phone and fixed-crop RED flash: NOT verified (the maker's own label says so). Missing, not passed. No medical claim.

## Highest-leverage changes (order)
1. Anchor s = 0 from each component's own base.
2. Hotspot guard applied after quantisation, with a chroma limit.
3. Save the r2 masks/plates so the checks can be reproduced.
4. Report hotspots as "new − r3" and "new over still where r3 ≤ cap", not the raw max over still.
5. Run the red-flash check on phone/crop before the 24 s render.
