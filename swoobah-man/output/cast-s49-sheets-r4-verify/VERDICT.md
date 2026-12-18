# VERIFY cast-s49-sheets-r4 (thief + cyan game sheets), delta vs my r3 verdict, gateotty, 2026-09-28

**VERDICT: PASS-with-residuals.** Every HARD row I re-measured holds, with one exception. X3 fails literally on one run (idle_break_b/front f10, F_stub-L, 2.42 px). I rule it a residual that is invisible at game size, so under user rule 3 it goes on the integration checklist and gets no repair round. Jev: PASS_WITH_RESIDUALS 0.83 (confidence 0.75), x3_player_visible noul 0.12, regression_visible noul 0.28 (`data/jev-verdict.json`).

- **md5.** All 329 r4 files are unchanged before and after (`data/md5-before.txt` == `md5-after.txt`). sheets.json is `1fba4bfc9bf4ac25c3cb3fe1158f9455`.
- **Environment.** QUIET-BOX was absent. My scratch lived in %TEMP% and has been deleted. I ran one node process of my own, in sequence.

## Consistency after the 429 resume (`tools/consistency.py`, `data/consistency.json`)
- The sheets.json `export_md5` matches the md5 on disk for both figures.
- There are 82 records. Every PNG is frames × cell in size.
- Every cell's pid is an animation in the export. There are 0 orphan PNGs and 0 export poses without a cell.
- Every sheet PNG, sheets.json and every proof mp4 is newer than the final export. All 52 page references exist.
- **One stale file:** `proof/gv/l2-run-new-10a1d27e38d3-21.png` (2026-09-27 04:55). It shows the discarded floating-mitt pose, which is not in the r4 json, and no file references it. It is cosmetic, but delete it.
- The only build files that still name the interrupted md5s are inventory-before and inventory-after, and they do so on purpose.

## Identity vs r3 (`tools/lineage4.py`, `data/lineage4.json`): CONFIRMED
- **Sheet files:** 76 of 82 PNGs are byte-identical, including all 30 cyan files and all 6 partial files.
- **Cells:** 1104 are pixel-identical. 13 changed only through the plate (caught f0–f11, hit f0). 77 were re-keyed (hit f1–f15, bB F f1–f25, mib F j0–j4, move_hit F/S wf0–15).
- **Thief json:** 516 animations are text-identical, 76 were replaced, and order is kept. The r4 json minus the added poses equals the r3 json minus the removed ones. The only image that changed is front/stub-L: `af60394d`, which equals plates-v5.
- **Cyan json:** byte-identical (`46dfe6e0`).
- **Bytes:** thief 46,219,264 B = 44.08 MiB (43.35 without caught), cyan 31.45 MiB. Both unchanged.
- **Schema:** the record fields are unchanged from r3, and they are a superset of what `js/castset-s41.js` reads.

## The maker's patched job-script copy (the thief-rest job)
On all 113 poses, my own fresh job script (`tools/jobs_s49r4.py`) gives `raw_gates` results byte-identical to the maker's run of the patched copy. My `sheet_gates` and `x1_pocket` outputs are also identical to the maker's. The patch changed no measurement. It only feeds the "swapped" tag.

## Rows (mine vs maker)
| row | mine | maker | result |
|---|---|---|---|
| X1 sheet / raw | 0.335 / 0.306; hit pocket 1 sheet px = 0.167 on f1–f10, 0 on f11–f12 | 0.335 / 0.306 / 0.167 | CONFIRMED |
| X2 / X2b islands | 0 sheet (1188 cells), 0 raw (113 r4 poses) | 0 / 0 | CONFIRMED (the f11–f12 floating mitt is fixed) |
| X3 | 5 k5 defects: bB F f10 F_stub-L 2.42 px, drop 19.2 / 19.2 (k5 / k6), plus the F_body runs on bB F f5–f8, the same as r3 to 0.1. The r3 control on my instrument has 28 defects (24 F_stub-L). | 1 art + 4 R16 | CONFIRMED (literal FAIL, 1 run) |
| X4 / X5 / X6 / X7 / X8 / X9 / X10 | 0.333 / 0 / 0 / 0 / 4.75 / 0 / 0 fails | same | CONFIRMED |
| H-13 f6–f10 depth [R, L] | 1.167/**1.0**, 1.424/1.387, 1.583/1.557, 1.828/1.795, 2.058/2.05. Outside 34–47 px² | same (±0.03) | CONFIRMED. f6 L sits exactly on the bound. |
| H-14 | f0 and f16–f29 exact. f1–f4 and f13–f15 differ only in F_stub-L/R translate x by ±0.25 / ±0.5 (the X1 route). f11 is cancelled. | same | CONFIRMED, but H-14 as written fails literally (gate-text item) |
| H-15 / B-9 root band | 0 overlap, minimum clearance 0.186 (hit R f7) / 0.417 | 0 / 0 | CONFIRMED |
| B-3 / reach | 1.80–2.10 / 0 px | same | CONFIRMED |
| B-3c TARGET | 1.167–2.167 (r3 −1.92) | 1.167 | CONFIRMED miss |
| H-6 / H-10 | 0 violations F/S/B / visor 0.55 on every F and S wf | PASS | CONFIRMED |
| H-19 (rule a) | From the **video pixels** (`tools/h19_video.py`), all 3 lanes: move_hit wf2 at k39, then move_out_w1 cell 0 at k40, then stop, then idle. 0 hit cells and 0 view changes over k40–109. The 2 front "hit f29" picks are 0.01 ties with the idle f0 cell. | PASS | CONFIRMED |
| H-20 TARGET | side excess +1.691 / +1.701 / +1.369 at wf 11 / 12 / 13; front and back ≤ 0 | same | CONFIRMED miss |
| H-21 TARGET | 1× glow-row ratio: front 0.50–0.75, side 0.56–1.0 | 0.565–0.652 / 0.81–0.90 | miss CONFIRMED (the readings differ) |
| H-16 | every cell f5–f12 changes (sheet-res count 311–3837 px) | PASS | CONFIRMED |
| X11 / A-3 / B-2 / B-5 / H-3 / H-11 | identical to r3 (`x11_visor` diff empty) | PASS | CONFIRMED |
| X15 / hand-offs | hit and bB F29 vs idle f0 0.409; strike 0.818; spook = float; move_hit wf0 and wf8 = move | same | CONFIRMED |
| RG-C5 / X13 | 0 drive-string hits | 0 | CONFIRMED |
| M1–M5, cyan X6 | cyan byte-identical, so the r3 results carry | — | CONFIRMED by identity |
| A-6 TARGET | idle_break_a byte-identical, 0.65 carried | same | carried |

## X3 ruling (`ev-X3-bB-f8-f12.png`, `data/x3_f10.json`, `data/x3_1x.json`)
I measured the f10 run's window on f8 to f12.
- The 12× rim is 9.0 / 9.2 / 9.7 / 10.0 / 16.5 there, against 31–37 on the rest of the outline. The same unrimmed tip-side edge is present on all five frames. Only on f10 is it straight enough (≥ 2 px) to count.
- At 1× the run is 4 px, +11 to +22 luma against the rest of the mitt outline. f9 reads +3 to +22 and f11 +15 to +36. The 1× change from f9 to f10 (30 luma) is smaller than the motion step from f11 to f12 (51).
- In the pictures, f9, f10 and f11 look the same.

What a player sees for that 42 ms frame: nothing different from the frame before or after. The mitt's outer tip edge is a little lighter than the rest of its outline over about 210 ms of the tug.

Ruling: not a one-frame defect. It is a sub-visible residual, so no repair round (user rule 3); list it on INTEGRATION-CHECKLIST-S49. If the plate is ever reopened, it is a plateotty item: rim the tip-side outer contour, with the same safe-domain method as plates-v5.

I tried an operational version of the R16 per-tone rule for F_body (tone taken from inside luma, Otsu split). It still flags all 4 runs, with drops of 56–113 (`data/x3_r16.json`). R16 needs an operational definition. The runs are unchanged from r3, so this is not a regression.

## Regressions vs r3 (`data/sheet_gates.json`, `data/steps.json`, `ev-pocket64.png`)
All of these are sub-gate:
- **Sheet holes.** bB F hole128 max went from 0.167 to 0.335 (bound 0.5).
- **Armpit gap.** An α<64 enclosed gap sits between the raised mitt and the hood: bB F f4 3.18 px² and hit f5 1.84 px² (r3: 0 and 0.50). It is open at α≥128, so it is not an X1 hole. At 1× it reads as a gap between the arm and the hood.
- **T4 start arm drop.** The mib F arm drops 5.32 px in one 60 fps step (j2→j3; r3 max 3.66), because the grip starts higher.
- **mib entry cut.** The declared mib j0 vs bB hold cut is 9.15 px (r3 7.87).

Nothing else got worse. Every other hole, ground, island, clip, top, visor and hand-off number is equal to r3 or better.

## Backlog
1. Delete the stale `proof/gv/l2-run-new-10a1d27e38d3-21.png`. It costs $0 and changes no measurement.
2. Add the bB F f10 tip-edge residual to INTEGRATION-CHECKLIST-S49 (user rule 3). No repair round.
3. Gate text:
   - H-14 must name the forwarded X1 route.
   - R16 needs an operational per-tone definition. The inside-tone reading does not clear the F_body runs.
   - H-13's L side on f6 has 0 margin (1.0).
4. aliveness-director should judge the faster T4-start arm drop (5.3 px per 60 fps step) and the armpit gap at 1×.
5. Route the TARGET misses to animotty: B-3c 1.17, H-20 side +1.70, H-21. A-6 is carried.
6. For codotty: the only proof release lands on a half-even tie (wf 2 → w1; JS Math.round gives w2). The engine must use the plain-walk bucket function (ENGINE-DELTAS).
