# S49 r4 thief narrow round: independent motion re-judge (aliveness-director, claude-opus-5-5, 2026-09-28)

**Verdict: READY FOR INTEGRATION** (motion read). All four fixes from my r3 backlog read correctly at 1x. None of the three TARGET misses can be seen as a problem at 1x, so I recommend waiving them. One condition sits outside my judgement: the maker's X3 HARD row (break B front f10, one 2.4 px straight run on the mitt contour) needs gateotty's delta verify or a ruling. At 1x f9, f10 and f11 read the same (the maker's 6x picture agrees).

Method:
- Read, run and report only.
- I extracted every frame of the seven `proof/R3-R4-*-1x.mp4` clips (60 fps, game px) into %TEMP% and deleted them afterwards. I viewed them enlarged NEAREST only.
- I aligned the R3 and R4 lanes by a best-offset search (hit lanes +252 px, break lanes +68 px, residue 0-8 px). Then I counted per-frame diffs (max channel > 24) and tracked the thief by the largest cloak-orange blob. I counted visor glow px (G, B > 170, R < 130).
- H-20's worst case (wf 11-13) is not in the proof, because the proof releases at wf 2. I rebuilt it from `thief/move_hit-side.png`, `move-side.png` and `move_out_w*-side.png` cells, box-scaled to 1x (1/2.444).
- QUIET-BOX-CONFIRMED.txt was absent at start and at write time.
- The perf gate is UNVERIFIED (this is a baked proof, not the game). I claim no rubric total.

Evidence: `sheet1-hit-clutch-breakB-1x.png` (1a-1d), `sheet2-release-exit-1x.png` (2a-2e).

| # | question | verdict | frame evidence |
|---|---|---|---|
| 1 | Standing hit: clutch, not shrug; reads around the striker; no dead hold; flow into shake-off | **MET** | k17-k27 match R3 to within 0-20 px (the X1 route only), so the out-flung stubs still read on both sides of cyan. From k30 both mitts fly onto the hood sides at eye height and press there through k44 (1b). That reads as "ow, hey!", and cyan hops off in exactly that window (1a, composed rows). R3 k28-k44 had 0 px change. R4 changes on every sheet cell there (144/96/22/18/33/20 px at k30/32/35/37/40/42). The only still stretch is k27-k29 (50 ms, between cells). The let-go runs k45-k47 into the unchanged shake-off. From k50, R4 equals R3 (2-3 px, then 0). I saw no floating mitt at k44-k47 (f11-f12, the resume fix). On the sheet cells the clutch (hit f8/f10) looks like neither celebrate f0 nor the old H1 shrug (1c). The H-5b IoU of 0.85 comes from the shared body, not the gesture. |
| 2 | Break B front: tug on the brim over the eyes, not a wave | **MET** | R3 k155-k199: the mitt is raised beside the hood, off the outline (a wave). R4: the mitt rises (k155) and meets the hood rim (k160). It stays pressed on the rim at eye height while the eyes sink and dim (k173-k199), then lets go (k206) (1d). That reads as "hand pulls the hood down, hides". The B-3c miss (mitt top 1.17 px above the sunk glow, target 2) does not show at 1x, because the glow is dimmed and sunk under the hand. Waive it. Its "above the brim" wording cannot be reached anyway (v5.1 Finding 1). |
| 3 | I-18 release under rule (a): no one-frame view snap in side/front/back; is the +1.70 px side pop visible | **MET** | At k40, R3 snaps side→front (2a), front walk→arms-out hit cell (2b) and back→front face (2c). R4 stays in the travel view in all three and plays the ordinary stop. The +1.70 px is a local outline maximum. Measured over the whole silhouette at 1x, the side release changes 309/298/285 px (wf 11/12/13) against 287/287/283 px for the plain-walk release players already get (2e). That is the same size of change, so it is **not visible as a distinct pop**. Waive H-20. |
| 4 | Walking exit eyes softer (blink-like) | **MET** | Front: the visor glow goes 20-22 px → 44 px at k85, where R3 went 7-12 px → 43 px. The step is half as large and reads as eyes opening (2d). The front release (2b) looks the same. Side: 5-10 → 12 px, where R3 went 3-8 → 11-13. H-21's front miss (0.652 vs 0.65) is one row of quantisation and cannot be seen. |
| 5 | Regressions vs R3 | **none in the clips** | Break A (k68-k142): R3 vs R4 ≤ 19 px, the same as the idle baseline (≤ 7) plus video noise. Hit k0-k16 and k55-k99: 0 px. Walking strides, cyan and untouched lanes match the maker's X18 (76/76 records identical). **One trade, not a regression, to watch:** the side walking-hit eye is now about 80 % of the walk eye (H-21 side 0.81-0.90). On the side, the hit therefore reads through the head toss more than through the eyes. This was accepted when D4 raised side h from 0.40 to 0.55. |

## Open, not mine to rule
- X3 HARD (break B front f10, F_stub-L contour run) goes to gateotty or plateotty. Visually it is a non-issue at 1x.
- B-3c, H-20 and H-21 TARGET misses: recommend waiving all three (evidence above). A-6 is carried from r3, and the record is unchanged.

## Only in the running game
- Perf gate G1 at 60 fps on a mid-range phone, with both rigs (thief 44.08 MiB, cyan 31.45 MiB decoded) under a strike and a spook: UNVERIFIED.
- Real-DPR filtering: does the 3-4 px mitt on the same-orange hood (clutch, break B) still separate from the hood edge, and does the dimmed 0.55 visor read at 1-2 px?
- Side walking hit: does the hit still read on a real side pass now that the side eye is close to the walk eye? If not, the smallest lever is side-only h 0.45, at the cost of a slightly larger exit step.
- The I-18 engine rule (a) is only emulated in the lane. Codotty's implementation (E-11) must reproduce H-19, including no hit cell after release and spooks suppressed until 1250 ms.

Jev (jev-1.13.0, one call on MY observations, so it echoes me; `jev-request.json` / `jev-answer.json`): READY 0.52 / NEEDS_A_NARROW_ROUND 0.48 / NEEDS_REWORK 0.00, confidence 0.28, judgement_needed 0.48. Confidence is below 0.5, so the policy default applies: this verdict is my own.
