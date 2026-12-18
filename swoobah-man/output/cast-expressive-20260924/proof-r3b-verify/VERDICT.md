# VERDICT: proof round 3b (thief + cyan), gateotty, claude-opus-5-5, 2026-09-25

**FAIL (literal). Two HARD rows fail on my own measurement under my rulings: L2 (the celebrate sleeve underside) and A7 (a neck of 2.83 to 2.92 px, where the rule asks for 3.0).
Neither is visible at 1x. L1 passes under ruling (a). Every other HARD row is confirmed.**
Jev (jev-1.13.0, `data/jev-*.json`) returned verdict_class FAIL at 1.00 (confidence 0.99), and 0.69 on "the remaining fails are invisible at 1x". I wrote the facts it was given, so its answer echoes my framing.

**md5 before == after:** all 250 files under proof-r3b/ and plates-v4b/ hash the same before and after (`data/md5_before.txt` == `md5_after.txt`).
thief-proof.json is `83aee9ebdee29dd29ea70f74bf7dfe45` and cyan-proof.json is `59a8409b4edd5381ed200c85be523181`. I did no spine_save. The renders came from md5-asserted copies in %TEMP%, and I deleted them afterwards.
The QUIET-BOX file was absent for the whole run.

## Instrument
- `tools/render_r3bv.mjs` is my r3 renderer with no post-pass and no bone write. The canvas is 140x128 game px at 12x, so larger than the maker's. Visibility for R9 is the union of rest and all 27 idle frames per view. I read it two ways. TOP means the texel is the top slot at alpha >= 26. COMP means texel alpha x slot alpha x the transmittance left by the layers above is >= 26/255.
  `tools/probe_r3b.mjs` dumps texel, alpha and transmittance for every pixel of a slot.
- I rendered and measured all 282 thief poses and all 197 cyan poses. I also rendered the lift-zeroed control (282 poses), a visor-only layer (103 poses), body-only LA pairs (33 renders) and the cyan rest at 24 px per rig unit.
- P0: all 27 thief and 18 cyan images match their accepted source (the file-map, plates-v4b for the 7 repaired plates and both grin plates). The other 16 cyan images are byte-identical to r3. export == rigs on 47 of 47 files.

## HARD rows: mine vs the maker's
| row | mine | maker | verdict |
|---|---|---|---|
| G ground α≥64, every export pose + 1358 lane frames | 0.333 px max, 0 frames over 0.40 | 0.3333 | CONFIRMED |
| G control (my lift-zeroed copy) | 86 poses fail, celebrate f7 side R 3.083 | 3.0833 | CONFIRMED |
| L1 islands α≥64 / α≥128 (every export pose) | 0 / **1 pose** (idle f21 B, 1 hi-res px of B_cloak at α129, joined at every threshold ≤124) | 0 / 1 | numbers CONFIRMED, **PASS under ruling (a)** |
| L2 COMP reading, every export pose | 1 pose: celebrate f1 F_stub-L, 2.64 px | same | CONFIRMED **FAIL** (ruling b) |
| L2 TOP reading | 4 poses (+ 3 back-stop B_cloak runs, 2.33 to 2.82 px) | same | numbers CONFIRMED; TOP is not R9 (ruling c) |
| L3 holes / clip / canvas | 0.306 / 0 / never touched | 0.306 / 0 | CONFIRMED |
| B1 / B2 / B4 / B5 | 4.667 · 9.84 · 0.0 and 3.45 · overlap ≥2.78, 1 component | 4.667 · 9.84 · -1.29/3.49 · 1.5 | CONFIRMED |
| far arm (R1) | 0 S_stub-R slots, attachments, channels or images; 0 far pixels on 103 side poses (bone kept, unused) | same | CONFIRMED |
| A1 target / A4 / A5 / A6 / A8 / A10 | 2.083 · -6.42 · 1.00 · 0.852 · C 2.083, exp 10.5 · rf -47.5..+30, tf 2.8, s 1.15 | same | CONFIRMED |
| **A7 neck ≥ 3.0** | **turn f3 + walk wf3 (ed10c7703153, I-5 k63): 2.917** (base of the exposed part 2.833; exposed 0.58 px², C 0.417) | min 3.083 | **REFUTED**: the maker dilates E twice, which adds 2 hi-res px. My raster reproduces 3.083 under their definition (`data/a7_variants.json`) |
| E2 / E3 eye layer / E4 | +0.69 fwd, gap 0.48 · area ≤ 16, width ≤ 4, opening 56.78 · 0 | 0.566/0.333 · 16/4/56.78 · 0 | CONFIRMED |
| 3/4 head only on LA frames | 0 mismatches | 0 | CONFIRMED |
| LA / input vs r3 | every lane matches r3 frame for frame: events, root, view, wf, marks, LA frames, pose-change frames; r3→r3b pose ids map one-to-one (`data/timeline_sync_r3.json`). My r3 pixel proof therefore carries over | "identical" | CONFIRMED |
| LA-off body identity | 43 pairs (my twins from the timeline), json body channels identical, body-only max \|d\| 0 | 0 | CONFIRMED |
| equal steps | 0 / 0, keys equal | 0 | CONFIRMED |
| Z1 / Z2 / Z6 / Z4 | 45.00 · 90.00 rig units · 45 / 45 · 41.33 to 50.42, and the control fails | same | CONFIRMED |
| cyan containment / islands / holes | 0 everywhere; **side taunt f0 to f37 eye off the dome 0** (r3 0.80) | 0 | CONFIRMED |
| grin wired, smile and o | cyan json: every r3 animation unchanged, 27 side-taunt poses added, skins identical; grin plates = plates-v4b; smile and o byte-identical; perk grin 1x 28 px (8-9 x 5) | same | CONFIRMED |

## Rulings (gate owner)
**(a) L1 speck: below the resolution of the clause, so not a defect.** The alpha row across it reads 133 · 124 · 129. It is the one-pixel tip of the tapered cloak corner. The alpha dips by 5/255 and crosses the 128 threshold. It joins the figure at every threshold from 64 to 124 (`data/l1_speck.json`).
It contributes 0.9/255 at 1x, so a player sees nothing. R3's "fix sub-visible fails" was about specks that are **detached at α≥64**, and this one is not.
The clause text needs a floor: an α≥128 island counts only if it is also separate at α≥64, or if it covers ≥ 9 hi-res px.

**(b) L2, celebrate f1 sleeve underside: a real defect under R9 (FAIL).** 0 of its 29 texels contribute anything in rest or in any of the 27 idle frames (`data/l2_probe.json`, `l2_texels.json`). The surrounding texels only reach 32/255 via the 3-texel dilation. So the edge is hidden at rest and idle, and my r2 "sleeve edge" ruling does not cover it.
It also lacks the light rim that the rest of the stub outline carries: edge minus inner luminance has a median of +9, against +34 elsewhere on the stub (`data/sleeve_edge.json`).
The defect is not confined to f1. The same texels form a 2.42 px straight edge in celebrate f0 (15 hi-res px, below the 24 px floor, so the flag switches on and off with the 1% squash).
At 1x a player sees the same slightly straight, lighter underside on the raised arm in f0 and f1: 2 to 3 px that read as sleeve. It is not visible as a cut.
**Fix (plateotty, $0):** paint the rim onto those ~29 texels of front/stub-L.png so they match the rest of the outline (+30 L). A key change is not needed.

**(c) What "visible at rest" means in R9: the COMP reading.** "Hidden" means the texel contributes nothing to the picture. My r3 TOP reading treats a texel under a 10%-opaque fringe as hidden, and that is physically wrong. **I withdraw TOP as the R9 definition.**
In the three back-stop poses, 77 to 100% of the run texels show through the hood's soft edge at rest, at 26 to 62/255 (median 45 to 58; the hood is always on top).
**Verdict: none of the 3 back-stop poses is a defect.** At 1x, rest and the stop poses both show a one-pixel darker column where the cloak shoulder meets the left edge of the hood. At 1x the rest texels contribute ≤ 5.7/255 of that column (`ev-R9-backstop-top-vs-comp.png`).

**A7 (no ruling was requested; I read it the same way as in r3).** My instrument, the same one I used for the r3 FAIL, gives 2.917. The base of the exposed part measures 2.833. Both are below 3.0, so the row fails literally by 0.08 to 0.17 px.
The intent of the rule (no thin stalk) is not at stake: the widest part of the sliver is its base, it sticks out 0.42 px, and it shows for 1 frame.
**The R4 ease moved the graze rather than removing it:** turn f2 now clears (C 0), but turn f3 + wf3 dropped from C 0.667 / run 4.5 to C 0.417 / run 2.92.
The spec also has a defect: it does not define how to measure a "run" (my 2.92 against the maker's 3.08 differs only by the dilation).

## Regressions and new findings
- **Near arm reads less everywhere** (the v4b stub-L plate has no halo): C_near dropped on 66 side frames (by up to 0.42 px) and exposed area on 75 (by up to 3.2 px²). A1 went from 2.25 to 2.083. The target is 2.0, so 0.08 px of margin remains. Nothing else got worse on any of the 1358 lane frames: ground, holes, clip, height, top, tip P and exposure, eye (`data/regression_vs_r3.json`).
- Islands at α≥64 went from 121 frames / 19 poses to 0 / 0. The side-taunt eye went from 0.80 to 0 px².

## Backlog (ranked)
1. **rigotty, A7:** set the side turn Q2 near-stub key to ≈ -1° (about 0.25 px per degree measured, which gives C < 0 at f3 and at f2), or put back -4 and add an explicit f2 key. Expected result: no crossing at turn f2 or f3, and A7 at 0 fails.
2. **plateotty, L2:** paint the rim onto the front/stub-L underside texels. Expected result: 0 L2 runs, and f0/f1 identical at 1x.
3. **animotty (spec text):** define the A7 run as the base of the exposed part, with an exposure floor; give L1 a floor (see ruling a); write R9 as the COMP reading at 26/255.
4. **Watch A1:** 0.08 px of margin. If a later plate trims stub-L again, re-solve rf.

## Files
`data/`: thief_gates, cyan_gates, p0_source, timeline_sync_r3, la_body, ground_control, eye_e3, a7_variants, l1_speck, l2_probe, l2_texels, sleeve_edge, regression_vs_r3, recheck_3poses, per-pose metrics, and the jev request and verdict.
`tools/`: render_r3bv.mjs, probe_r3b.mjs, jobs_r3b.py, thief_metrics_r3b.py, thief_agg_r3b.py, cyan_metrics_r3b.py, eye_e3_r3b.py, ground_ctl_r3b.py, la_body.py, timeline_sync.py, a7_variants.py, l2_probe.py, l2_texels.py, regress.py, evidence_r3b.py.
Evidence: `ev-L1-L2-A7.png` and `ev-R9-backstop-top-vs-comp.png`.
