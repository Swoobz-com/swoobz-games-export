# VERDICT: proof round 3c (delta vs r3b), gateotty, claude-opus-5-5, 2026-09-26

**PASS_WITH_RESIDUALS.** Every HARD row holds on my own measurement under my rulings. A7 still fails the literal spec text on turn f1 + walk wf1. As gate owner I rule that failure a **gate-text artefact**, not a detached arm. The restated A7 wording is below. It passes all 13 exposed side poses and fails all 4 must-fail controls.
Jev (jev-1.13.0, `data/jev-*.json`): PASS_WITH_RESIDUALS 0.95 (confidence 0.92). On "A7 is an artefact" it gave noul 0.93. I wrote the facts it was given.

**md5 before == after:** all 296 files under proof-r3c/, plates-v4c/ and proof-r3b/export/ hash the same before and after (`data/md5_before.txt` == `md5_after.txt`).
thief-proof.json `06d90288ce0cf7aad10ff69a35c83571`, cyan-proof.json `59a8409b4edd5381ed200c85be523181`, front/stub-L.png `07c9cc053246a749c68a56cee41c4727` (== plates-v4c). The rulings file is `7902f248…`.
I did no spine_save. Renders came from md5-asserted copies in %TEMP% (deleted at the end), one node process at a time. The QUIET-BOX file was absent for the whole run.

## 1. Diff vs r3b: CONFIRMED, exactly as diff-vs-r3b.json states
- **Cyan:** 19/19 files byte-identical to r3b (`data/file_json_diff.json`).
- **Thief json:** bones, slots and skins are equal. In skeleton only the note differs. There are 283 animations. 8 pose ids are renamed, and each pair differs in exactly **one** field, `S_stub-L rotate`: turn f1..f4 with walk wf1..wf5. No same-name animation changed.
- **Images:** only front/stub-L.png changed. Alpha diff is 0, and 102 texels changed RGB.
- **Timeline:** 4128 lane frames. The only changes are 30 pid substitutions along exactly those 8 pairs, with body_sig as the companion field: I-5 k58-67 and I-15 k49-58 in two panels (`data/timeline_diff.json`).
- **Render diff, all 282 poses, my renderer:** 213 are identical. 61 are front poses with RGB-only changes, every changed px on F_stub-L (alpha diff 0, 0 px outside). The 8 turn pairs differ at S_stub-L/S_cloak px only. **0 violations.** Determinism: 29 poses rendered from a second byte copy, max diff 0 (`data/render_diff.json`).
- **Metrics:** 274 poses metric-identical to my r3b numbers. The 8 turn poses change only the arm rows (`data/regression_vs_r3b.json`).

## 2. Rows (my instrument: render_r3bv.mjs byte copy, 140x128 game px at 12x, R9 COMP)
| row | r3c (mine) | r3b (mine) | verdict |
|---|---|---|---|
| A1 near peak C, walk wf14..wf2 | **2.083** (margin 0.083) | 2.083 | PASS, walk poses byte-identical |
| A7 literal ("one contiguous run >= 3.0") | 12/13 exposed poses; **turn f1 + wf1 bb3e3cb1d88a: runs 5.75 + 0.583 + 0.333** (base 5.667 / 0.5 / 0.25), 3 E-components | f3 2.917 FAIL | literal FAIL, **ruled artefact** (section 3) |
| A7 restated (W3) | 13/13 PASS; controls 4/4 FAIL | — | PASS |
| turn f2 / f3 (R12) | f2+wf2 7.0 / f2+wf3 C -0.33 unexposed / **f3+wf3 C 0.0 unexposed** | f3 2.917 | PASS (R12 met) |
| L2 COMP runs | 1 pose: celebrate f1 F_stub-L 2.64 px (geometry unchanged) | same | **painted outline under R11**, PASS (section 4) |
| L1 islands a>=64 / a>=128 | 0 / 1 pose (idle f21 B, 1 hi-res px, a129, 0 lane frames) | same | PASS under my r3b ruling (a) |
| G ground a>=64 | 0.333 px, 0 frames > 0.40 (1358 lane frames) | 0.333 | PASS |
| L3 holes / clip | 0.306 / 0 | same | PASS |
| A5 / A6 / A8 / A10 | 1.00 / 0.852 / C 2.083, exp 10.5 / rf -47.5..+30 | same | PASS |
| tip B1/B2/B5, eye E2-E4, LA 3/4 | 4.667 / 9.84 / 2.78; +0.69, 56.78, 0; 0 mismatches | same | PASS |

## 3. A7 ruling (gate owner): ARTEFACT
**What the player sees (`ev-A7-turn-f1.png`, `ev-A7-pieces-closeup.png`):** at 1x and 3x the turn f1 arm looks attached, the same in kind as r3b f1, which passed with one 7.167 run.
The arm leaves the silhouette through a 5.75 px neck and sticks out 1.25 px. The two extra "contact runs" are the stub's upper edge running along the cloak's front edge at a shallow angle. Where the two edges are nearly parallel, the stair-step aliasing splits the 1-hi-res-px-wide exposed strip into pieces of 6 and 3 hi-res px (0.042 and 0.021 game px²).
They add **10.6/255 and 5.3/255 at 1x** (below the R9 threshold of 26/255) and 64/255 and 48/255 at 3x. They touch the silhouette, and visible stub pixels (S_stub-L drawn over the cloak) join them to the arm: the visible stub is 1 component, and no background shows between arm and body.
A detached look needs a gap or a thin stalk. Neither exists here.

**Restated A7 wording (W3), proposed for spec v5:**
> A7 (HARD, every side frame with an exposed near stub; E = S_stub-L alpha>=128 outside the figure without stubs; 12 hi-res px per game px):
> (i) the MAIN crossing run is >= 3.0 px in both R12 readings. The base is the largest 8-run of E px 4-adjacent to the figure; the neck is the paired band inside the figure, grown by 1 hi-res px.
> (ii) any OTHER exposed piece (an 8-component of E without the main base) must be sub-visible at game size (1x box-down peak < 26/255 over 16 phases) AND joined to the main piece through visible stub px (top slot S_stub-L).
> (iii) fig ∪ stub encloses no background hole at the stub larger than 0.5 px².

**Re-run on ALL side poses (`data/a7_w3.json`, `tools/a7_w3.py`):** 13 exposed poses, 13 PASS. Must-fail controls, 4/4 FAIL:
- the **q=-1 turn f3 sliver** (main 0.417)
- the q=-3 (r3b) turn f3 (2.917 / 2.833)
- SYNTH-blob, a 1x1 px piece 1.5 px off the arm (144 px, unjoined)
- SYNTH-thick, the 6-px piece grown by 6 px (visible)

**Q2 probes (mine, `tools/probe_q2.py`):** I interpolated linearly between the r3b and r3c samples. At q=-3 this reproduces my r3b numbers exactly, at q=-1 the maker's -1 sweep exactly, and at q=-0.5 the export.
Under W3, **q ∈ [-0.5, +0.5] passes**. At q <= -0.75 the turn f3 sliver fails; at +1.0, turn f1 + wf2 fails (main 2.833). The literal text passes at no q, which matches the maker's claim.

## 4. L2 under R11 (my measurement, `data/l2_rim_table.json`)
- Silhouette-outline reading at k=5 (my r3b sleeve_edge construction, which R11 cites): **run 34.4 vs rest 30.3, within 10: PAINTED OUTLINE.** In r3b it was -0.7 vs 30.3.
- Plate-texel reading at k=5: 37.3 vs 20.2 (the rim is 17 **brighter**). At k=6 the gap is within 10 (-7.1 / -4.0).
- The repaint is a narrower, harder band than the original outline ramp: at k=3 the run reads +28 against the rest's 0.
- At 1x the repaint moves the underside edge by +3.4 L (f1) and +4.9 L (f0) (`data/l2_rim_1x.json`), so it is sub-visible.
- **Withdrawal:** my r3b `sleeve_edge.json` digits (run 9.4 / rest 33.7) came from an unsaved inline computation. The reconstruction reproduces the conclusion but not those digits, so do not chase them.

## 5. Regressions / new
- **No regressions.** Only the 8 turn poses move, all toward less reach (C -0.08 to -0.42 px). No new L2 runs, islands, holes or ground rows.
- New finding: at Q2 -0.5 the shipped key sits on the **edge** of the W3 pass window (-0.75 fails at f3 with a 0.02 px² sliver).

## Residuals / backlog (ranked)
1. **rigotty (margin):** consider Q2 **0.0**, the centre of the W3 window. Expected: f3 margin 0.75°, f1 + wf2 main 3.75 px, f1 + wf1 unchanged in kind. A different bake renderer can create the f3 sliver at the -0.5 edge.
2. **animotty (spec text):** replace A7's "one contiguous run" with W3. Fix R11's reading and depth (silhouette outline, k=5, also check k=6). Add my L1 floor (ruling a).
3. **plateotty (cosmetic, only if the plate is touched again):** widen the underside rim into a 4-6 texel ramp like the rest of the outline. The k=3 contrast should drop from +28 to about 0-10.
4. **Watch A1:** 0.083 px margin remains.

Tools: `tools/` (jobs_r3c, render_r3bv (byte copy), probe_r3b, thief_metrics_r3c, thief_agg_r3c, a7_r3c, a7_w3, probe_q2, render_diff, regress_r3b, filediff, timeline_diff, l2_rim_table, l2_rim_1x, evidence_r3c, ev_pieces). `data/l2_rim.json` is my first draft, superseded by l2_rim_table.
