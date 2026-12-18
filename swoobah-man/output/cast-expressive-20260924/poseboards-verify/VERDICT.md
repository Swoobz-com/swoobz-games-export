# VERDICT: expressive-cast key-pose boards (thief + cyan), round 1. gateotty, claude-opus-5-5, 2026-09-24

**FAIL.** 31 of 183 must-read metrics fail on my own renders (thief 19/100, cyan 12/83). Another 13 passes sit within 0.1 px of the 2.0 line.
Tears exceed the spec's qualitative bound in 4 places. 6 actions do not read as distinct poses at 45 px. Cyan never leaves the sleepy look (open ≤ 0.29 in all 66 face cells).
Rig md5 before == after: thief-poses.json `7c04755f173367e8e070e2e777f0a4f8`, cyan-poses.json `2c8642ecfc6fa9aed83e70df5de94737`. No spine_save; the JSONs were read into memory only.
The quiet-box file (`perf-s45-20260913/round20/QUIET-BOX-CONFIRMED.txt`) did not appear during the run.

## Instrument (all under `tools/`, numbers in `data/`)
- `render_verify.mjs` does two things. (a) It renders the composite with a byte copy of the S46 r4 rasterizer plus the maker's one-line single-pass patch. I re-applied the patch myself and got md5 `da31b342`, the same as the maker's copy. (b) It runs MY OWN rasterizer over the runtime's world vertices, with clipping applied: per-slot coverage, top slot, and hidden-at-rest texel exposure. Resolution is 12 px per game px, where the maker used 16.
- Validation (V0): my rasterizer vs the composite gives IoU ≥ 0.9995 on all 187 pose cells. The thief figure is 45.00 game px tall and the cyan 45.00. The thief setup vs the source plate gives IoU 0.9954.
- Check 6 validation: my re-implementation of `rigid_audit.py` reproduces the audit's live-walk numbers exactly: thief D **0.844**, L **0.826**.
- Units are game px (the thief 45 px tall, i.e. board × 0.818; the cyan 1 board px = 1 game px, the maker's convention). Pass = ≥ 2.0.
- The reference follows spec §0: one-shots vs the previous key, loops vs setup. Where a row names a reference, I used that one.

## Per-check results
| # | check | result | key numbers (mine) | verdict |
|---|---|---|---|---|
| P0 | source art | 17/17 thief plates md5 = plateotty `thief-parts` (approved clay look); cyan = S46 `cyan.json` 57e08ebb + `images-matte-v2` (matte approved 09-15) | P0 PASS |
| 1 | must-reads | 31 fail of 183 (the maker: 17 of 173). The maker's 17 are all confirmed except SC2a S pupils (2.07, knife-edge). I found 16 more fails, listed below | **FAIL** |
| 2 | tears | holes ≤ 0.65 px² (thief front parting floor, 15 poses > 0.3); new notches up to 7.6 px² (B1/B2 tug); stub hidden fill 31-33 px² (tug); collar flap 2.9-22.6 px² (back, 12 poses); **cyan hem chopped flat: the body's internal bottom cut is exposed on the outline for up to 9.25 px (T2 F), 7.8 (B2 B), 5.3 (B1 B), 4.2 (float F2 F/S, i.e. every float cycle)**; eye outside the dome 1.6 px² (P2 S), 1.5 (U2 S); thief hem **below the ground line** in 42 cells, worst 3.9 px (Te-Q1 S), 3.6 (S1 S), 2.0 on every side walk W1 | **FAIL** |
| 3 | silhouette distinctness | not distinct at 45 px: thief **side W1↔W3** (IoU 0.964, HD 0.61 px); thief stop X1↔X2 F/B (HD 1.89/1.34); turn T-f reversal vs walk F/B (1.53/1.83); cyan idle C1-C4 (all 6 pairs are a shift only: aligned HD ≤ 0.95; C1↔C3 raw HD 1.43); cyan scan C1↔SC2a F/S/B (1.98/1.01/1.98); cyan stop B1↔B2 S/B (1.37/1.75). Thief idle I1↔I2 = shift only (aligned HD 0.93-1.46) | **FAIL** |
| 4 | expression range | cyan painted-white openness 0.18-0.29 in all 66 front/side cells, 0 OPEN, 0 HALF. The max 0.29 (P2: lid 0, eye ×1.06) is the plate's ceiling. The live default cyan's eye white is 197 board px² (h/w 0.78, OPEN), about 3.4× the rig's per figure area² | **FAIL** |
| 5 | old-vs-new labelling | the maker's board labels s41 as "live". The game's default cyan is the Blender ghost: open eyes, green-teal, **46-51 px tall vs the new 37 px** at the thief's board scale. See `c5-old-vs-new-rest.png` | **REFUTED label** |
| 6 | whole-body share (< 50 %) | thief walk F **0.671** / S 0.275 / B **0.692** (search upper bound 0.685 / 0.407 / 0.709); cyan float, audit method: 0.012 / −0.114 / 0.296. That is invalid: the moment axis flips on the round dome. No-rotation fit **0.655 / 0.525 / 0.708**, search **0.708 / 0.675 / 0.720** | **FAIL** (thief F/B, cyan all) |

## REFUTATIONS (maker claim → my number, cause)
- R1 "hem snap 2.0 PASS at 7.25 / 6.75 / 9.5 px" (cyan T2, B2, B3) → the hem does not snap: it **tucks behind the body** and the flat internal cut becomes the outline (9.25 px of outline in T2 F). The big numbers are the lowest-point x jumping along a flat edge (detector aliasing). My profile-aligned hem shift: B2 B vs B1 = 2.62 by shape, but that shape IS the tear.
- R2 cyan scan "tilt 3.15 PASS" (SC2a F/B) → the outline change vs SC1 is 1.59 px F/B and 0.87 px S. The maker measured vs setup, so the base sway was counted as lean. A ±4° lean on a round dome moves its top 0.1 px (the same curvature-lever effect the maker found on the thief hood).
- R3 "stub-R akimbo PASS 2.85 / 3.05" (I1 F, K3 F) → the spec row says "tip 2.5 / 3.2 **outside the plate outline**". My tip lies 1.86 / 1.58 px outside the setup silhouette. The maker scored displacement (3.27 / 3.68 in my numbers), which is not the spec's words.
- R4 "S2 B hem width 2.5 PASS" → 0.92 (span of the lowest 6 px). The maker's 10-board-px band includes the flare above the hem.
- R5 "X2 S hood tip 2.14 PASS" → 1.87. The spec's "front hem corner 3.8 fwd" row was not scored by the maker: 1.18.
- R6 "Q1 B hem 2.83 PASS" → corners move only **1.71 toward o**. The maker's Euclidean distance counts the vertical dip as turn.
- R7 "X3 B hem 2.75 PASS" → 1.97 (the 45° corner landmark).
- R8 "Q0s-U: info 1.47" → the spec's Q0 row is ✓, so this is a must-read: 1.49 → hidden FAIL. The T-f reversal has no check row at all: 1.50 / 1.48 px (gate-text gap).
- R9 X1 F/B top "2.5 PASS vs setup" → the stop's entry pose is the walk: 1.92 / 1.75 vs W1.
- R10 "holes ≤ 0.5 px²" → 0.65 px² (move.W2 F, and 15 front cells > 0.3). "Seams 0" → +7.95 px² interior alpha < 250 over setup on cyan B2 B: the hem cut line (R1).
- Knife-edge (1.9 to 2.1, 20 metrics, not a pass margin at 45 px): I1 F visor 2.06, A2a F top 2.07 vs setup / **1.94 vs A1**, A3 F visor 2.06, B3 F 2.04, S1 F 2.08 / 2.01, X3 F 2.02, cyan SC3 2.09, T1 F 2.06, B2 face 2.00.

## CONFIRMED maker claims
- The 17 fails, at my numbers: I1 hood top F 0.52 / B 0.62; B2 tug eyes clipped −0.33 F / 0.02 S (the bowl clip removes nothing); side glow stack W1 / S1 / X1 1.67 / 1.25 / 1.67; X1 F visor 1.98; C2↔C4 sway 1.22; F0 F pupils 1.97; F0 S gaze 1.29; B1 F 1.90; N1 F 1.97.
- Also confirmed: cyan pupils off the white 10.7-12.5 px²; eye plates are crescents (the lids cannot open them); cell overflow 3.04 px (hop2); stub tug fill 31-33 px²; collar flap up to 22.6 px²; visor stays inside the hood (0.24 px² max, B2 S).

## RULINGS
- **Board scale is inconsistent.** The thief is drawn at 0.818 px per board px, the cyan at 1.0. At the thief's scale, 11 more cyan passes fall under 2.0: C2 gaze 2.24/2.21, SC3 2.09/2.23, T1 S width 2.17, P3 2.44, and others. The spec's §0 is the defect. Pick one board scale for both figures. The in-game cyan is 45 board px against the thief's 55.
- **Round-top rows are unmeetable on this art.** They move by the curvature-centre lever, not by the tip lever: thief hood top (I1), cyan lean (scan). Restate them as outline displacement (HD ≥ 2.0) or as the visor/side-bump landmark. Do not re-key bigger angles for them.
- Side-skin gaze rows (F0 S, T1 S, U2 S) count the skin's native +3.0 pupil offset as gaze, so vs setup they cannot reach 2.0. Restate them as "pupils forward ≥ 2.0 in eye", which passes, or drop them.
- The spec's tear bound is qualitative ("no crease/poke/notch; no eye corner crosses the dome"). My binding numbers: holes ≤ 0.5 px², no hidden cut on the outline, 0 px eye-out, 0 px under the ground line.
- Distinctness at 45 px: raw HD ≥ 2.0 AND largest flipped blob ≥ 4 px. The centroid-aligned HD tells a pose from a shift.

## BACKLOG (ranked by blast radius × visibility; owner, knob, expected effect)
1. **plateotty/inpaintotty: cyan full-eye plates** (a white ellipse 11 × 7.4, a round pupil, a separate lid). Openness 0.29 → ≥ 0.85 at lid 0. That unlocks eager / startled reads and removes the pupil-off-white (10-12 px² → 0). Without it no cyan state can leave the sleepy look (check 4).
2. **rigotty: cyan hem never tucks above the body cut.** Clamp hem-6 y ≤ +0.8 (T2 F, B2 B, B1 B, F2) or extend the body plate under the wave (plateotty). Chopped outline 9.25 px → 0; interior seam +7.95 px² → 0.
3. **animotty: thief side walk redesign.** The near/far cloak mirror yields the same outline (W1↔W3 HD 0.61). Add a side-only asymmetry: a hood nod ±2° out of phase, a far-cloak peek 2 px past the front hem, a stub swing ±12 on the near stub only. Target W1↔W3 HD ≥ 2.0 (and E1 ratio held).
4. **animotty + rigotty: whole-body share.** Front/back walk sway ±1.0 → ±0.5 px and tilt ±1° → 0, with hem-corner and stub amplitude up (corner Δy 4.1 → ≥ 5). Share 0.67-0.69 → < 0.50. Cyan float: move the bob into hem + face lag, hover ±1.0 → ±0.6. The search share 0.68-0.72 needs about 30 % of the change moved into parts.
5. **rigotty: ground contact.** Clamp the hem-corner rotation so the lowest row stays ≥ −0.5 px. Today it is −3.9 (Te-Q1 S), −3.6 (S1 S), −2.0 (every side W1).
6. animotty: cyan idle. The 4 keys are one shape (aligned HD ≤ 0.95). Add a secondary asymmetry, e.g. the hem trail 1.0 → 2.0 and one arm-bump lift, so that C2↔C4 aligned HD ≥ 2.0.
7. rigotty: re-key the knife-edge and refuted rows: X1 brace duck +0.8 (1.92 → ≥ 2.2), X2 S hood rf +7 → +9 and near hem −8 → −11 (1.87 / 1.18 → ≥ 2.2), Q1 back corners −6 → −9 (1.71 → ≥ 2.4), S2 back hem ±1.5 → ±3 (0.92 → ≥ 2.0), K3 / I1 stub-R −20 → −28 / −15 → −22 (tip outside 1.58 / 1.86 → ≥ 2.2), A2a hood Δ vs A1 (1.94) +1.5°.
8. plateotty: thief back collar. Re-cut the cloak ears under the hood rim, or add a collar under-fill: flap 22.6 px² → ≤ 2. The maker proved that trimming alone opens a notch.
9. plateotty: thief stub root (tug B1/B2). Notch 7.6 px², hidden fill 33 px². Inpaint a full teardrop root, or cap the tug at r ≤ 110.
10. rigotty/spec owner: the B2 hood-tug. The clip removes 0 px. It needs about 11 px of hood drop or a lower bowl-clip polygon; this is an art/spec limit, confirmed.
11. codotty: cyan taunt cell. +3.04 px of headroom, or cap the hop hover at +2.0.

## Look (one paragraph)
On my 45-px silhouette sheet, the thief front walk reads as a sway with a tilting hem. The side walk is one frame played four times. The cyan idle is one blob sliding 2.4 px. In colour, every cyan face shows the same heavy-lidded crescent: C1, P2 "perk", U2 "big-eyed" and B1 alike. P2 differs only by 2 px of face lift. Next to it, the live default ghost has two big round eyes, so the new rig reads *less* eager than what players see today. T2 and B2 cut the ghost's bottom off flat, and that is visible at game size. The thief's strong poses (A2a/A2b, B1, K3, S1) do read; the raised tug stub shows its flat socket.

Files: `c3-silhouettes.png`, `c4-expression.png`, `c5-old-vs-new-rest.png`; `data/{v0_validate,m1_mustreads,c2_tears,c2b_extra,c3_silhouette,c3b_required,c4_expression,c6_rigid}.json`; `tools/*.py|mjs`.
