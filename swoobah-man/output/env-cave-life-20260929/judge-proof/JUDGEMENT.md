# Judge-proof: cave-life 5 s prototype (aliveness-director, 2026-09-29)

Scope: the 5 s Stage-B proof only, not the 24 s preview. Model: claude-opus-5-5 (session id), Jev pick p.93/conf.90.
Method: I did NOT watch playback in a player. I decoded the MP4s (BT.709 into RGB, `decode.py`) and inspected dense frame sheets
at desktop 1:1, phone CSS scale (390x844, area downscale of phone-5s.mp4) and fixed-crop 1:1, then zoomed 3-6x to explain.
Measurements come from the masked displacement series (`shift2.py`, `stems.py`, masks read-only from ../masks). STOP/quiet markers were absent.
I did not inspect current-vs-new-pool-or-site.mp4 or reduced-5s.mp4 beyond decoding them. No real-phone claim.

## Per effect at game size
| Effect | Visible at 1:1 / CSS | Natural | Evidence |
|---|---|---|---|
| fA rooted sway | yes, barely (~2 px caps, 3.25 px thin top) | partly: reads as the whole patch leaning | base rows 0.00 px throughout; top band +3.25 px at 1.33 s, mid band +2.0 px at 1.33 s: same peak sample, so no visible top lag. `s` weight is a function of row only (within-row std 0.000). The three stem columns peak within about 300 ms of each other (stems.py) |
| fB rooted sway | yes (top -4 px) | partly: same height-only shear | top -4.0 px at 2.67 s, y108 band -1.25 px, y128+ 0.00. Columns x1308/x1330 are in phase and differ only in amplitude |
| fE orb stack | yes | NO: the top orb changes shape | fE-toporb-6x.png: the notch at the orb's upper left becomes a longer crescent between f0 and f200-f299 (s varies inside a rigid orb, within-row std up to 0.5). y560-570 series jumps -2.25 to 0 to +3.75 px, which is inconsistent motion |
| Rocks R-a / R-c | bob readable at 1:1 on R-c, subtle on R-a | NO: the old outline stays behind | ext-R-c.png, Rc-3x-f163-f249.png: at f163 (2717 ms) a second dark rim line runs parallel to the rock's upper-left edge, about 2 px off. R-a f60 has the same ghost crescent on its left. The lit contact ring stays fixed while the rock moves |
| E1 eruption | growth and burst are faint; sparks marginal | sequence correct, reading weak | E1-4x-100ms.png: swell shows as a DARK RING outline (1900-2500 ms), not a lit dome. Burst at 2600 ms is a pale ring for about 100 ms. 4 sparks at 2700-3600 ms with slowing rise, gone by 3700 ms. At phone CSS the sparks are about 1 px dots on yellow-orange lava (phone-css-E1-3x-strip.png). Visible rise about 15-20 px, then they hover and fade |
| P1 steam | yes, as a static pink blob | NO: no upward curl | P1-4x-500ms.png, 10 samples over 0-4500 ms: silhouette and top edge unchanged, only internal shimmer. Maker's dense-flow rise of -2.4 px/s is below what reads as rising |

Followability: good. Every new effect sits off lanes and off actors. The thief, cyan and ghosts stay clear in the fixed crop and in phone CSS.
The static puff beside the thief (1180,300) is baked pl2 art, correctly left unanimated. No fog, no camera move, no global pulse.
Hypotheses checked: "rock rings remain in plates" is CONFIRMED as a visible ghost outline under motion (R-c, R-a). "P1 wall streaks erased" is NOT visible
in the composed video (the diagonal streak is present in every P1 sample). I found no duplicated stems, crack fragments or plate slivers
at the fA/fB/fE extremes (ext-f*.png diff maps show only moving-subject edges).

## Priority fixes (one combined correction, max 4)
1. Rocks: include each rock's dark rim AND its lit contact ring in the moving layer (or in the plate hole), so no old outline remains. Re-check R-c at f163 and R-a at f60.
2. E1: draw the swell as a lit dome brighter than the surround, not a dark rim. Move the site about 4-6 px into the redder part of the pool, which also clears the hotspot touch. Enlarge the spark core (sigma about 0.8 to about 1.3) and hold brightness until about 60 % of life so the travelled rise reads as 25 px or more. Keep 3-6 sparks and the flash/area checks.
3. P1: make the rise legible. Discrete wisps should travel upward at about 6-8 px/s, with the top edge dissipating and a slow sway, so the silhouette visibly changes within 1 s. Keep it local and transparent.
4. Foliage: bend weight per stem (arc length from each stem's own root), not per row. Per-stem phase spread of at least 0.8 rad. fE orbs as rigid translation+rotation riding the spine tip with lag, never warped.

## Acceptable residuals
The fE/fA naked plates are muddy but fully occluded at every sampled pose. The faint P1 plate glow is hidden under the plume. Missing P2, E2 and the R-c edge bubble are expected Stage-B omissions.
The small fA amplitude is acceptable once fix 4 adds a phase spread.

## Verdict
REPAIR FIRST, then run the full 24 s render. Plants and rocks read as alive at game size. The rock ghost outline and the warping fE orb read as defects.
E1 and P1 do not yet deliver the requested "bubble, burst, rising sparks" and "curling steam" at game size.
Aliveness rubric note: this is an ambient-only proof, so input, audio and win dimensions do not apply. Idle life is present but not yet natural.
