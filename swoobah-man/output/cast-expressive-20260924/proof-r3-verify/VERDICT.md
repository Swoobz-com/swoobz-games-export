# VERDICT: proof round 3 (thief + cyan). gateotty, claude-opus-5-5, 2026-09-25

**FAIL (literal): 3 HARD rows fail on my own measurement (L1, L2, A7). All three are invisible at 1× game size. Every other HARD row is confirmed.**
The maker reported the same three FAILs and I reproduce all of them. I found no other HARD failure inside the proof lanes. Outside the lanes I found
three things the maker did not score (N1–N3 below).
Jev (jev-1.13.0, `data/jev-*.json`): verdict_class FAIL 1.00 (confidence 1.0); "all three are sub-visible at 1×" noul 0.80. I wrote the facts, so Jev echoes my framing.

**Export md5 before == after:** thief-proof.json `fb4fa62e2438237d9058ae72096f314f`, cyan-proof.json `45caf7d9ace4b6ee84d817d291918949`.
147 files under proof-r3/{export,rigs,build,tools} were hashed before and after, and `diff` is empty (`data/md5_before.txt` == `md5_after.txt`).
No spine_save. I rendered only from scratch copies whose md5 I checked against the originals. The QUIET-BOX file was absent for the whole run.

## Instrument
- **P0:** 28/28 thief images and 18/18 cyan images are md5-equal to their accepted source (the file-map, plates-v4/v3/v2, and the R2 copies that passed P0). export/ == rigs/ on 48/48 files.
- **Simulator reproduction:** a path-only copy of script_r3.py (`data/path-substitutions.txt`) regenerates all 11 build files byte-identically. The maker's
  write_rigs, fed with the shipped ground tables, regenerates every export animation and the structure exactly. **The ground lift, the drape and the cloak scale are
  keys inside the json.**
- **`tools/render_r3v.mjs`:** my renderer. Stock pose(), **no bone write** (grep: none). Canvas 140×128 game px vs the maker's 100×96, 12 px per game px. Thief 45/55 px per rig unit;
  cyan 0.5 px per rig unit (production-candidates). My own rasterizer supplies per-slot coverage. No alpha falls outside the maker's window on the poses I checked, and no canvas edge is touched.
- **"Proof frames = export render":** export vs rigs PNG identity is trivially true (the files are identical). My stronger check: the maker's render_frames.mjs run on 6 export poses equals my render to
  ≤ 6/255 alpha on 10–23 hi-res px of AA seams, with a 1× max |d| of 0.056/255. The renderer has **no ground write** (grep `.y +=`, `rotation *=`, findBone: none), and compose.py only places and flips sprites. **CONFIRMED.**

## HARD rows: mine vs the maker's (layer · threshold · window · denominator)
| row | mine | maker | verdict |
|---|---|---|---|
| G ground α≥64 | 0.333 px max (4 rows), 0 of 1358 lane frames and 0 of 241 export poses over 0.40; α≥128 0.333 | 0.3333 | CONFIRMED PASS |
| G control (lift keys zeroed, my own copy) | celebrate f7 side R **3.083 px**; 65 poses fail | 3.0833 | CONFIRMED (control fails as it must) |
| L1 islands α≥64 / α≥128 | **121 / 0 frames** (19 poses); ≤ 3 hi-res px = 0.021 px², peak 1.4/255 at 1×; S_stub-L halo 51, F_cloak-R 70. R2 raw same lanes: 453 / 399 | 121 / 0 | CONFIRMED **FAIL** |
| L2 straight cut runs | NEW vs R2: S_cloak-L wf8 / wf9, 2.24 / 2.49 px, **41 shown frames**. F_stub-R/L sleeve runs are also in R2 on the same frames | same | CONFIRMED **FAIL** |
| L3 holes | 0.306 px² | 0.306 | CONFIRMED |
| cell clip | 0 | 0 | CONFIRMED |
| B1 / B2 / B4 / B5 tip | P 4.667 ≤ 5 · exposed 9.84 ≤ 10 · 0.0 above hood top, droop 3.45 · overlap ≥ 2.78, 1 component | 4.667 · 9.84 · −1.29/3.49 · 1.5 | CONFIRMED (B2 has a 0.16 px² margin) |
| A4 / A5 / A6 / A8 | −6.33 · 1.00 · 0.829 · C 2.25, exposed 12.85 | same | CONFIRMED |
| A7 neck | graze pose 101dba8f6a54 (turn f2 + walk wf3, 5 frames in I-5/I-15): C 0.167, exposed 0.16 px² in **3 slivers**, runs 1.25 + 0.5 px | 1 run, 2.0 px | CONFIRMED **FAIL** (my numbers differ, the conclusion is the same) |
| A9 far stub | 0.611 px² at wf9 only, 1 component, attach 3.08 px, never behind the rear edge | 0.611 | CONFIRMED |
| A10 key ranges | near rf −47.5…+30, tf 2.8, s 1.15; far −45…+20, tf 2.6, s 1.10 | same | CONFIRMED |
| E2 / E4 / opening | centroid +0.70 ≥ 0.5, front gap 0.48 ≤ 1 · 0 px · 56.2 ≤ 60 | 0.566/0.333 · 0 · 56.23 | CONFIRMED |
| E3 (visor-only layer, 1×, 5 phases) | profile area ≤ 15, width ≤ 4 | 15 / 4 | CONFIRMED on this layer; see N1 |
| 3/4 head only on LA frames | 0 mismatches over 1358 frames (attachments from the posed skeleton) | 0 | CONFIRMED |
| LA rule from PIXELS (LA-on vs LA-off lane; turn = pixel change vs the straight lane) | lead 8 f: main 143→151, I-4 47→55, I-5 39→47, I-6 31→39; I-15 7 f (39→46); I-5 2nd want blocked (first change = turn 55); I-15 cancel on k43. Control LA_MAX_LEAD 9 → **lead 9, FAIL detected** | same | CONFIRMED |
| LA-off body identity | body-only renders max \|d\| 0 on 43 pairs; root/wf/flip identical | 0 | CONFIRMED |
| input = first changed frame | **36/36** events change on the expected frame at \|d\| > 0, > 2 and > 8 (1× pixels, my cf designs) | 36 rows | CONFIRMED |
| equal steps | top 0, low 0, keys equal wf k vs k+8 | 0 / 0 | CONFIRMED |
| Z1 / Z2 / Z6 | 45.00 px; H_rest **90.00** rig units at 24 px per rig unit (F/S/B) | 45 / 90.0 | CONFIRMED |
| Z4 (+ normalised control) | 41.33–50.42 px; control fails | same | CONFIRMED |
| pupil / eye / mouth containment | 0 / 0 / 0 on every export pose | 0 | CONFIRMED |
| M-c calm smile 1× | front 12 (phase 0; 10–14 over 5 phases), side 10 | 12 / 10 | CONFIRMED (identical to R2 by pose id) |
| M-e mouth runs | smile 400 → o 100 → grin 1.10 **333 ms** → smile → taunt grin 1167 (ramp to 1.06) → smile; 0 scale changes without a swap | same | CONFIRMED |
| targets | T1 3.917, T2 3.0 PASS; A1 2.25 PASS; **A2 0.333 MISS**; **E1 MISS** (h 3, area 9); M-a PASS (front 28, 2.3× smile); **M-b MISS** (front 8–9, side 7–8) | same | to the judge |

**Withdrawal:** the "gateotty measured 90.1" that v4 §2.1 cites came from my R2 quantisation, one row = 0.16 rig units. At 24 px per rig unit the rest is 90.00. The maker's 0.5 is right.

## Rulings on the maker's three FAILs (what a player sees at 1×)
- **L1: real by the letter, not visible.** The α≥64 specks are the tail of a soft shadow halo painted around the side near-arm plate (43 fragments at α≥16),
  plus 1-px specks on the front cloak-R plate edge. At 1× their peak is 1.4/255. A player sees nothing. At 3× the halo reads as a faint dark smudge in front of the reaching arm
  (`ev-thief-L1-L2-A7.png` row 1). The regression picture is good: R2 raw had 399 frames with α≥128 hairlines, R3 has 0.
  **Owner plateotty, $0:** apply the one-component-at-α≥16 rule to side/stub-L (trim the halo below α 16, or erode it 3–4 plate px) and to front/cloak-L.png → L1 121 → 0.
- **L2: real, not visible at 1×.** The drape swings the near cloak's hidden top-rear corner out behind the hood at W3 (a 0.3 px-wide ragged notch at 12×, row 3). At 1× it is below one pixel of tone.
  **Owner plateotty:** erode side/cloak-L's hidden top-rear corner by ~1 game px in the rows above the collar pivot, as P5 did (preferred, $0). The other option is animotty raising the collar drape pivot. Expected: 41 → 0 frames.
- **A7: a literal fail on a graze, not a detached arm.** 0.16 px² in three slivers, invisible at 1× (row 4). The rule's intent ("no thin stalk") is not at stake.
  **Owner animotty (spec):** add a floor, e.g. "A7 applies when exposed ≥ 1 px² or C ≥ 0.5 px". Or **rigotty** eases the turn-f2 near-stub key by ~1° so the arm stays 0.2 px inside. Expected: 0 fails.

## Findings the maker did not score
- **N1 E3 has two readings (a gate-text defect).** v4's units table says "count on the 1× frame". On the full 1× frame the profile cyan blob (eye merged with the lower visor glow)
  measures **16.8 px on average and 21 px at most** over 60 shown profile poses. That breaks the 18 bound. The LA 3/4's largest cyan component measures only 12.5 on average (22 max). On the visor-only layer
  (the layer the 30 px reference was taken on) it is 11.4 vs 14.6 (glow) and 11.3 vs 23.0 (core), which passes. Look (`ev-thief-eye-profile-vs-LA-1x.png`, face card): the LA still reads as special
  through its big dark opening and its two eyes, not through eye size. **animotty:** name one layer in E3. If it is the 1× frame, the lower glow must not merge with the eye (plateotty: a 1-px gap in visor.png).
- **N2 cyan SIDE taunt U2 (f21–f33, 433 ms): the eye is 0.80 px² outside the dome.** This state is reachable: I-14 already plays the taunt in side view for f0–f10, and a longer
  horizontal run reaches U2. I built all 38 side-taunt frames with the maker's own samplers (`data/cyan_side_taunt_eye.json`). At 12× the eye ring crosses into the dark rim.
  At 1× the eye white touches the silhouette edge for about 1 px (`ev-cyan-side-taunt-eye.png`). It is not a regression (the taunt is unchanged since R2), but the HARD rule is 0. **animotty:** move the side U2 eye inward by ~0.4 rig px or cap its
  x-offset. Expected: 0.80 → 0.
- **N3 unshown export poses carry straight cut chips** (the twins the ground solver needs, which the game can also play): the back stop (c) from W1/W3 has a B_cloak chip up to 3.17 px, beside the hood;
  the side stop (c) f0 from W3/W4 has an S_cloak-R hem edge of 2.0–2.7 px; the front LA-F-R wf11 has an F_cloak-R collar chip of 2.16 px (`ev-thief-unshown-cuts.png`). There is no R2 twin to compare against. At 1× each is a 1-px tone step. **rigotty:**
  add every export pose to the L1/L2 window (gate the json, not only the lanes). **plateotty:** fix the chips.
- **Look (`walk-side-R3-export-raw.png`):** the ground sits on the line in all 16 frames. The tip trails as the hood's own point, not a tail. The near arm clears the front on step 1.
  **On step 2 no forward arm reads** (far arm 0.61 px² at wf9). The pump on that step is only the near arm's back-swing across the cloak, which is the A2 MISS the judge must see. Profile eye: 3 px wide at 1×. LA tip: ΔP ≤ 0.33 px (no pop).

## Backlog (ranked by blast radius × visibility; owner · knob · expected effect)
1. **animotty + user · A2 far arm** (visible: step 2 has no forward arm): either widen A10 (far tf 2.8 → ~3.4 px, rf −50) or use plateotty's longer far plate, or accept near-arm-only (C-3). Expected: far C 0.33 → 1.0–1.5 px.
2. **animotty · N2 side taunt eye** (reachable HARD rule): side U2 eye x inward by 0.4 rig px. Expected: eye off dome 0.80 → 0.
3. **plateotty · L1** stub-L halo + front cloak-L specks under the one-component-at-α≥16 rule. Expected: 121 → 0 frames at α≥64.
4. **plateotty · L2 + N3** erode the hidden corners (side cloak-L top-rear, back cloak shoulder, front cloak-R collar) by ~1 game px. Expected: 41 shown frames and 16 unshown poses → 0 runs. **rigotty:** gate every export pose.
5. **animotty · spec text:** E3 names one layer, A7 gets an exposure floor, L1/L2 windows = every export pose. Expected: no more instrument-dependent verdicts.

Files: `data/` (thief_gates, cyan_gates, events_la_px, eye_e3, ground_control, recheck_3poses, p0_source, sim_reproduction, per-pose metrics, jev-*),
`tools/` (render_r3v.mjs, jobs.py, thief_metrics.py, thief_agg.py, cf_driver_r3.py, events_px_r3.py, eye_e3.py, cyan_metrics.py, side_taunt.py, evidence.py, walk_strip.py), `ev-*.png`, `walk-side-R3-export-raw.png`.
