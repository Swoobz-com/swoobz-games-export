# Integration checklist: cast round 3c behind `?cast=s49` (starts ONLY after S45 round 20 PART B passes and is committed)
Base: proof-r3c/export (thief 06d90288ce0cf7aad10ff69a35c83571, cyan 59a8409b4edd5381ed200c85be523181). The engine has no Spine runtime: codotty bakes per-platform SHEETS from the export json (or proposes a runtime; user decides). s38/s41 default paths must stay byte-identical with the flag off.
User's focus (2026-09-26), each a named check with a must-fail control:
1. **Motion + timing preserved after sheet conversion**: walk 556 ms, two equal steps; start/stop follow-through (naveren) kept; look-ahead lead <= 8 frames at 60 fps and never before the want; input = first changed frame; cyan 45.0 px at rest, squash/stretch 41.3-50.4 px kept (not normalised); perk grin held 333 ms. Compare sheet frames vs the proof frames (proof-r3c/video) frame by frame.
2. **Legibility on the real board**: arm (clears the cloak ~2 px), profile eye (3x3-4 px), hood tip (3-4.7 px behind the hood), cyan teeth strip (1-2 px) over bright lava, after scaling/filtering, at the agreed board scale.
3. **Control, interruptions, reduced motion**: direct control, I-cases (start/stop/turn/cancel/cash-out mid-clip), prefers-reduced-motion (which motions drop, rest still readable).
4. **Performance + cache on the agreed devices**: 60 fps with both figures (desktop + mobile portrait), S45 display-cache budget 12 MiB/figure (MEASURED 2 figures / PROJECTED 6), on a quiet box.
Residuals to re-check ON THE SHEETS (no proof round for these): A1 near-arm margin 0.083 px; turn key Q2 -0.5 deg at the edge of the pass range (0.0 = +0.75 deg room); profile eye target 4 px high (now 3-4); grin width 8 vs 9 px; L1 single hi-res pixel (back idle f21, ruled not a defect); celebrate sleeve rim narrower/brighter than the outline; cut-edge / island / ground gates must also run on the sheets (bake can re-introduce them); 90/120 Hz and dropped frames on the 6-frame arm poke; look-ahead frequency in real play; ghost overlap; size vs the other ghosts.
Verifiers: verotty (running game, 4 axes) + animotty/aliveness re-review in the running game; fable diff-only on the engine diff. Spec text v5 must fold in rulings R9/R11/R13 (ORCHESTRATOR-RULINGS-R3B-2026-09-25.md).

## ADDED 2026-09-28 — sheet set r4 is the integration input (gateotty PASS_WITH_RESIDUALS, aliveness-director READY FOR INTEGRATION)
Input: output/cast-s49-sheets-r4/ (sheets.json 1fba4bfc9bf4ac25c3cb3fe1158f9455; ENGINE-DELTAS.md incl. release rule (a) E-11 / H-19). Verdicts: output/cast-s49-sheets-r4-verify/VERDICT.md, output/cast-s49-sheets-r4-judge/JUDGEMENT.md.
Check IN THE GAME (no proof round for these; user rule 2026-09-26):
- X3 residual: break B front f8-f12 mitt edge without rim (only f10 counted, 42 ms, +11..+22 luma, invisible per gateotty).
- Armpit gap between raised mitt and hood: 3.18 px2 break B f4, 1.84 px2 hit f5 (open at alpha>=128; reads as an armpit at 1x) — look at it on the real board.
- Arm drop at start-from-break-B: 5.32 px in one 60 fps step (r3 3.66) — judge at 1x in the running game.
- Side walking hit: eye ~80 % of the walk eye; if the hit does not read, fallback = side-only eye height 0.45 (animotty).
- Mitt 3-4 px vs the same-orange hood at real screen density.
- ENGINE: the stop bucket MUST use the same rounding as the plain-walk release (Python vs JS Math.round tie at walk frame 2); codotty reproduces H-19 in the engine.
- TARGET misses waived (judge): B-3c 1.17 vs 2, H-20 side +1.70 px, H-21, A-6. H-13 frame 6 sits exactly on the 1.0 bound.
- 60 fps on a mid-range phone during a strike and a spook with thief 44.08 MiB + cyan 31.45 MiB decoded sheets; S45 display-cache budget.
