# BAKE-LOG · S49 sheets ROUND 4: plates-v5 + spec v5.1 delta + the X1 key route (rigotty, claude-opus-5-5, 2026-09-27 → resumed and completed 2026-09-28)

This is a maker self-check only; gateotty has not verified it and the aliveness-director has not judged it. It is an offline deliverable: no engine code changed, nothing was written outside `output/cast-s49-sheets-r4/`, and $0 was spent (no fal).
The first run died on a 429 at the v5.1 gate stage. This resume did not restart the round. It re-ran from `extend` on the solved values, with one fix (§3). The resume inventory is in `RESUME-INVENTORY.md`. The pre-resume records are in `build/pre-resume/`.

## 1. Result
- **sheets.json `1fba4bfc9bf4ac25c3cb3fe1158f9455`** (the interrupted run's `7441701c…` is superseded)
- export thief `9ef0e69ea79579a497f72e610e82cb20` (980195 B); cyan `46dfe6e08627ff5e0a7655f995938e9e` (= r3)
- 1188 cells (thief 728, cyan 460)
- `python output/cast-s49-sheets-r4/tools/rebuild.py` exit 0 in 34.0 min; tmp deleted
- Inputs asserted unchanged before and after (`build/inventory-before.json` / `inventory-after.json`: guard PASS). QUIET-BOX was absent at every stage.
- **HARD: every row passes except X3** on one literal cut run, an art item (§5). TARGET misses: B-3c, H-20, H-21 (v5.1 new) and A-6 (carried from r3, unchanged record).

## 2. Diff vs r3 (identity: `build/identity.json`, X18 PASS)
| what | r3 → r4 |
|---|---|
| json thief | 516 / 516 kept r3 animations text-identical, order kept. −76 replaced poses +76 new poses. r4 minus added == r3 minus removed, byte for byte. Only image changed: `front/stub-L.png` 07c9cc05 → **af60394d (plates-v5)** |
| json cyan | byte-identical (46dfe6e0…) |
| sheet records outside the change list | **76 / 76 identical** (PNG bytes, pixels, entry). 0 differ, 0 missing, 0 added |
| re-keyed cells (77) | hit/front f1–f15 (15: v5.1 clutch f5–f12 + X1 route f1–f4 / f13–f15) · idle_break_b/front f1–f25 (25) · move_in_from_b/front j0–j4 (5) · move_hit front wf0–15 (16) · move_hit side wf0–15 (16) |
| plate-only cells (13) | caught/front f0–f11 (12), hit/front f0 (1). Same pose ids as r3; the pixels change only through the plates-v5 stub-L |
| identical cells inside changed records (27) | hit f16–f29, break B f0 / f26–f29, move_in_from_b j5–j12 |
| drive text | move_hit F/S/B + hit: the declared v5.1 D3 rule-(a) text (ENGINE-DELTAS.md) |
| decoded bytes | unchanged: thief 44.08 MiB (46,219,264 B, 43.35 without caught), cyan 31.45 MiB (32,972,800 B). PNG on disk: thief 9,807,593 B, cyan 6,554,690 B. Partial rest cells: thief 190,464 / cyan 215,040 B decoded |

## 3. Key tables (Python data in `tools/s49_actions.py`, solved values in `build/solve51.json` + `build/fix5.json`)
- **D1 hit FRONT** (stubs + hood t only):
  - f4 anchor = the r3 f4 sample.
  - f7 CL: stubs ∓**159** (158 + solved +1), t ±1,+3, ease **out** (declared retime: `inout` failed H-13 f6 at δ 0 and +6).
  - f10 CLe: ∓**165**, hood t 0,−1.4, linear.
  - → f13 H2: stubs ∓70.
  - Hood t: f7 0,−2.0 → f10 0,−1.4 → f12 H2.
- **RESUME FIX (new, `tools/s49_fix5.py`, `build/fix5.json`)**:
  - The ease into the f13 H2 stub key is **`out`** (the spec says `inout`), and f11 gets a mirrored stub offset **(0, +0.5, 0) inward**. On f11 that cancels the X1 route exactly.
  - Cause: the inout release sampled the stubs at r 140 (f11) and r 95 + route (f12), where stub-L's root clears both the hood and the cloak shoulder. The whole mitt then floated: a G5-1 island of 7248 / 7251 hi-res px, and a 318 sheet-px island on the f11 cell.
  - Candidates (6 frames each, gateotty instrument):
    - inout + inward 0.25–1.0 on f11–f12 → f11 turns into a pocket, X1 1.17–2.34.
    - `out` alone → f11 still floats.
    - `in` → f12 floats.
    - `out` + f11 inward 0.25 → floats.
    - **`out` + 0.5 → 0 islands, X1 0, H-15 0.**
  - Result: f11 r ∓112.2, f12 r ∓80.6, a fast let-go. Margin: 0.25 fails.
  - f0–f10 and f13–f29 are untouched (H-14 PASS).
- **X1 route** (orchestrator-forwarded, plateotty keytest): hit stubs x ∓0.5 mirrored outward, f1–f15, weight 0.5 at f1 / f15. f11 = 0 after the fix.
- **D2 break B FRONT stub-L:**
  - B1 f7 r +155 t −1,+4 (out).
  - B2 f12 r +158 t −1,+2 (in).
  - B2b f22 = B2.
  - R3-9 ty bump dropped (v5.1). X1 failed on plates-v5 at f4 (3.012), so it was re-solved as **dy −1.0 on f4 (0.5 on f3 / f5)**. The smallest clean candidate: −0.5 left a raw cut.
- **D4 move_hit visor** h 0.55 on F and S. The side drape is realised on the move body, so the cloak / hem bones equal move's (H-6 exact on the exported json).
- **D3**: engine rule (a), 0 cells (ENGINE-DELTAS.md).

## 4. Deviations from the spec (with reasons)
1. hit CL ease `out` (spec `inout`) and d +1 (inside ±6): at `inout` H-13 f6 stays < 1.0 px, even at +6 (solve51 trials).
2. hit release ease `out` + f11 route cancel: the HARD G5-1 island (resume fix above). The spec table's "v5 ease" into H2 is not kept.
3. bB f3–f5 stub-L dy (−0.5 / −1 / −0.5): v5.1 D2 allows a re-solve if X1 fails on plates-v5, and it did at f4.
4. H-14 literal: f1–f4 and f13–f15 differ from r3 in json, but only by the forwarded X1 route (checked per bone, `only_the_route: true`).
5. Instrument fixes, not key changes:
   - The v5 H-6 row skips the writer-instruction key `S_body~drapebody`, which is not an exported bone.
   - The verifier stage's COPY of gateotty's `jobs_s49r3.py` adds the `thief-rest` job that `raw_gates.py` reads. This missing job was the cause of the r4 exception. gateotty's original is untouched.

## 5. Open items (owners)
- **X3 HARD, literal, 1 run — plateotty (or a ruling).**
  - Where: idle_break_b/front **f10**, F_stub-L, a 2.417 px straight run on the mitt's OUTER contour near the tip (x +17.8, y −28.3..−25.9 game px from the root). Rim Δ −18.4 on my instrument, drop 19.2 on gateotty's raw instrument (`build/verifier/raw_summary.json`).
  - It is not the root edge that plates-v5 painted: the root runs went from 23 to 0.
  - The same contour on f9 / f11 scores below the length threshold or as painted (+0.9). At 1× (and at 6×, `proof/resume-bB-f9-f11-mitt-x6.png`) f9, f10 and f11 read the same.
  - The v5.1 raise to +155..158 exposes it. A one-frame key nudge would be metric-chasing, so I did not make one.
- **X3 gate-text (R16):** the 4 F_body runs on break B front f5–f8 (my instrument flags f7: 2.507 / −10.8) are identical to r3. F_body is a two-tone plate, so a per-tone rim reference is required, and not a defect.
- **B-3c TARGET — animotty.**
  - Mitt top above the visor glow top on f12–f22: min 1.167 px (bound 2).
  - At the ±6° bound: 0.917 (r 152) / **1.25 (r 164)** (`build/b3c-bound.json`).
  - Unreachable while the B2 visor and the stub translate stay fixed by D2.
- **H-20 TARGET — animotty** (the spec routes it there):
  - The side release pop exceeds the plain walk by +1.37 / +1.69 / +1.70 px at wf 13 / 11 / 12 (bound +1.2).
  - Front and back are ≤ plain on every wf.
- **H-21 TARGET — animotty.** Walking-hit / walk eye height: front 0.565–0.652 (bound 0.65, 0.002 over = a 15/23-row quantum), side 0.81–0.90. HARD H-10 fixes h at 0.55, and the side glow (the pupil dots) does not shrink with h.
- **A-6 TARGET — carried from r3** (0.65 vs 0.6). idle_break_a is outside the change list and byte-identical.
- **H-5b DIAG:** IoU vs celebrate K0 0.848–0.856 (the spec expected < 0.831). Reported only.
- Proof page cosmetic: in the "R3 thief only" lane the frame counter (k42) overprints the caption. This is generator layout only.

## 6. Proof
`NEW-ACTIONS-PROOF.html` (r4). The R3 | R4 lanes are at 1× and 3×:
- standing hit (composed + thief-only)
- break B front
- walking hit a / b
- I-18 release side / front / back (R3 = hit front at the same n, R4 = rule (a))

Also PR-1..PR-5, the I-strips and the face card. All 50 referenced media files exist.
Extra evidence pictures:
- `proof/resume-hit-f8-f13-r3-r4int-r4.png`: rows r3 / r4-interrupted (f11–f12 floating mitt) / r4 final.
- `proof/verifier-x1-pocket.png`: the hit pocket is now 1 sheet px (0.167 game px², r3 0.84–1.51) on f1–f10, and 0 on f11–f12.
- `proof/gv/`: every hidden run.

## 7. One-script rebuild
`python output/cast-s49-sheets-r4/tools/rebuild.py` runs these stages in order: restore → solve51 → extend → label → plan → render → sheets → identity → gv → check → v51 → v5 → proof → verifier.
- `restore` applies `build/solve51.json` + `build/fix5.json`.
- `--from <stage>` resumes from a stage; `--until <stage>` stops after one.
- This resume ran `--from extend`.
- The fix search itself: `tools/s49_fix5.py probe`. B-3c bound: `tools/s49_b3c.py`. Table: `tools/s49_hardtable.py`. Inventory: `tools/s49_inventory.py <tag>`.
- Scratch lives in `%TEMP%/s49r4*`, deleted in a finally; none left.

## 8. HARD table (every row the run wrote; `build/hard-table.json`)
| source | row | class | PASS | value | bound |
|---|---|---|---|---|---|
| selfcheck (sheets) | A1 | HARD | PASS | `"2064/2064 (0 mismatch, 0 gap)"` | all |
| selfcheck (sheets) | A1b | HARD | PASS | `{"I-15 / R3c want L -> R": 0, "I-15 / R3c want L -> cancelled": 0, "I-15 / R3c LA OFF": 0}` | 0 partial frames |
| selfcheck (sheets) | A10 | HARD | PASS | `"2155/2155 (0 mismatch, 0 gap, 0 partial; 64 cyan turn frames quantised to their T11 (c) variant, 0 not matching the variant pose)"` | all |
| selfcheck (sheets) | A2 | HARD | PASS | `[["thief-main / R3c", 142, 143, 151, 8], ["I-4 / R3c (a)", 47, 47, 55, 8], ["I-5 / R3c (a)", 39, 39, 47, 8], ["I-6 / R3c (a)", 30, 31, 39, 8], ["I-...` | lead <= 8 f (133 ms) |
| selfcheck (sheets) | A3 | HARD | PASS | `"36 rows"` | all PASS |
| selfcheck (sheets) | A4 | HARD | PASS | `555.6` | 556 ms |
| selfcheck (sheets) | A5 | HARD | PASS | `[0.0, 0.013]` | <= 0.25 game px each |
| selfcheck (sheets) | A6 | HARD | PASS | `{"move_out/front": [3.78, 35.66, 46.9, 82.19, 68.42, 86.41, 51.41, 33.08], "move_out/side": [82.48, 33.24, 28.63, 51.13, 136.51, 81.46, 35.87, 49.5...` | not frozen |
| selfcheck (sheets) | A7 | HARD | PASS | `[44.973, 45.0]` | 45.0 +- 0.41 (one sheet row) |
| selfcheck (sheets) | A8 | HARD | PASS | `[41.29, 50.44]` | min <= 43.5, max >= 46.5 (proof 41.3-50.4) |
| selfcheck (sheets) | A9 | HARD | PASS | `"20 f = 333 ms"` | 333 ms |
| selfcheck (sheets) | B1 | HARD | PASS | `[0, 0, 0]` | 0 / 0 |
| selfcheck (sheets) | B2 | HARD | PASS | `0.335` | <= 0.5 game px^2 |
| selfcheck (sheets) | B3 | HARD | PASS | `0.318` | <= 0.40 game px |
| selfcheck (sheets) | B4 | HARD | PASS | `0` | 0 |
| selfcheck (sheets) | D-thief | REF | PASS | `44.08` | 12 MiB (reference only) |
| selfcheck (sheets) | D-cyan | REF | PASS | `31.45` | 12 MiB (reference only) |
| v5 rows | X1 | HARD | PASS | `0.335` | <= 0.5 game px^2 |
| v5 rows | X2 | HARD | PASS | `[0, 0]` | 0 / 0 |
| v5 rows | X5 | HARD | PASS | `0` | 0 px |
| v5 rows | X5b | HARD | PASS | `{"thief": 0, "cyan": 0}` | 0 (never clipped silently) |
| v5 rows | X4 | HARD | PASS | `{"thief_sheet_max": 0.318, "cyan_sheet_max": 0.0, "thief_raw_json_a64_max": 0.3333}` | <= 0.40 game px |
| v5 rows | X3 | HARD | **FAIL** | `{"hidden_straight_runs": 65, "defects": [["idle_break_b/front n10 (20dbd7cb254b)", "F_stub-L", 2.417, -18.4], ["idle_break_b/front n7 (993d06ce11be...` | 0 defects |
| v5 rows | X10 | HARD | PASS | `{"poses": 7, "fails": {}}` | 0 fails |
| v5 rows | X2b | HARD | PASS | `{"a64": [], "a128_reported": [["idle_break_a/back n13 (1f5572608761)", [[1, 129]]]], "defects": []}` | 0 defects |
| v5 rows | X6 | HARD | PASS | `{"thief_visor_outside_clip_hires_px": 0, "thief_poses_checked": 198, "cyan_pupil_off_white_px2": 0.0, "cyan_eye_off_dome_px2": 0.0, "worst_cyan_pos...` | 0 / 0 / 0 / 0 |
| v5 rows | X7 | HARD | PASS | `0` | 0 |
| v5 rows | X8 | HARD | PASS | `{"tip_key_max_deg": 5.0, "tip_P_max_px": 4.75}` | key <= +5; P <= 5.0 px |
| v5 rows | X9 | HARD | PASS | `0` | 0 |
| v5 rows | X11 | HARD | PASS | `{"visor_dips": {"idle_break_a/F": [], "idle_break_a/S": [], "idle_break_b/F": [17], "idle_break_b/S": [17], "hit/F": [], "caught/F": []}, "hit_hood...` | <= 1 dip; >= 334 ms |
| v5 rows | X12 | HARD | PASS | `{"strike/front": {"runs": [["mouth-smile", 2], ["mouth-o", 3], ["mouth-smile", 10]], "scales": [1.0], "M2": true, "M3_grin_hold": true, "M4_o": tru...` | 0 violations |
| v5 rows | A-1 / B-1 | HARD | PASS | `{"idle_break_a/front f0 == idle f0 (pid, pixels)": [true, 0], "idle_break_a/side f0 == idle f0 (pid, pixels)": [true, 0], "idle_break_a/back f0 == ...` | identical |
| v5 rows | A-2 / B-1 / H-2 | HARD | PASS | `{"idle_break_a/front f29 vs idle f0 outline": 0.409, "idle_break_a/side f29 vs idle f0 outline": 0.409, "idle_break_a/back f29 vs idle f0 outline":...` | <= 0.5 game px |
| v5 rows | S-3 | HARD | PASS | `{"strike/front f14 vs float ff9 outline": 0.818, "strike/side f14 vs float ff9 outline": 0.818, "strike/back f14 vs float ff9 outline": 0.818}` | <= 1.0 game px |
| v5 rows | P-2 | HARD | PASS | `{"spook/front f28 == float ff4 (pid, pixels)": [true, 0], "spook/side f28 == float ff4 (pid, pixels)": [true, 0], "spook/back f28 == float ff4 (pid...` | <= 0.5 px (here 0) |
| v5 rows | X15 | HARD | PASS | `{"idle_break_a/front f0 == idle f0 (pid, pixels)": [true, 0], "idle_break_a/front f29 vs idle f0 outline": 0.409, "idle_break_a/side f0 == idle f0 ...` | <= 1.0 game px |
| v5 rows | A-3 | HARD | PASS | `"-----RRRRRRRR---LLLLLLLL------"` | -----RRRRRRRR---LLLLLLLL------ |
| v5 rows | A-4 | HARD | PASS | `{"visor_h": [1.0, 0.9, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.713, 0.45, 0.45, 0.45, 0.45, 0.5, 0.6...` | one dip (X11) |
| v5 rows | A-5 | TARGET | PASS | `[2.45, -3.27, 5.73]` | >= 4 px |
| v5 rows | A-6 | TARGET | **FAIL** | `[8.18, 5.32, 0.65]` | <= 0.6 x |
| v5 rows | B-2 | HARD | PASS | `{"front": "----DDDDDDDDDDDDDDDDDDDDDD----", "side": "----DDDDDDDDDDDDDDDDDDDDDD----"}` | ----DDDDDDDDDDDDDDDDDDDDDD---- |
| v5 rows | B-3 | HARD | PASS | `{"7": 1.799, "8": 1.82, "9": 1.833, "10": 1.88, "11": 2.016, "12": 2.098, "13": 2.098, "14": 2.098, "15": 2.098, "16": 2.098, "17": 2.098, "18": 2....` | >= 1.0 px |
| v5 rows | B-5 | HARD | PASS | `{"idle_break_b/F": [17], "idle_break_b/S": [17]}` | the dips: the tug + the squint |
| v5 rows | B-6 | HARD | PASS | `{"front": [], "side": []}` | exact |
| v5 rows | B-7 | HARD | PASS | `false` | absent |
| v5 rows | H-3 | HARD | PASS | `[3, 0.93]` | f3 |
| v5 rows | H-5 | TARGET | PASS | `[3.68, 0.831]` | >= 3.5 px / DIAG <= 0.85 |
| v5 rows | H-6 | HARD | PASS | `{"front": {"channel_diffs": [], "extra_lift_rows": [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]}, "side": {"channel_diffs": [], "extra_lift_row...` | exact; 0 extra rows |
| v5 rows | H-10 | HARD | PASS | `{"hit": [0.4, 0.344, 0.311, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.4, 0.5, 0.523, 0.575, 0.627, 0.65, 0.666, 0.703, 0.747, 0.784, 0.8, 0.816, 0....` | monotonic after f3; one value walking |
| v5 rows | H-11 | HARD | PASS | `{"extremes_f": [12, 16, 21, 25], "periods_ms": [375, 375]}` | >= 334 ms |
| v5 rows | S-1 | HARD | PASS | `"67 ms (f2 @30)"` | <= TIK_STRIKE_MS 180 |
| v5 rows | S-2 | HARD | PASS | `{"side": true, "back": true}` | one pose each |
| v5 rows | S-5 / P-7a | HARD | PASS | `{"strike/front": 55.227, "strike/side": 55.227, "strike/back": 55.227, "spook/front": 55.227, "spook/side": 55.227, "spook/back": 55.227}` | <= 55.4 game px |
| v5 rows | S-6 | HARD | PASS | `[]` | 0 cells |
| v5 rows | P-7b | HARD | PASS | `{"spook_body_sy_max": 1.12, "strike_body_sy_max": 1.1}` | <= 1.12 |
| v5 rows | S-5b / P-7d | DIAG | - | `{"strike": [40.65, 49.8], "spook": [42.15, 51.74], "rest": 44.97, "spook_max_over_rest": 1.15, "strike_f2_K2": 49.45, "spook_f4_N1": 51.27}` | K2 49.5 / N1 50.4 (spec estimates) |
| v5 rows | P-1 | HARD | PASS | `{"sy_max_f": 4, "hold_frames_sy_ge_1.11": [4, 5, 6, 7, 8, 9]}` | >= 150 ms hold |
| v5 rows | P-3 | HARD | PASS | `{"apexes_f": [9, 20], "lands_f": [13, 28]}` | >= 334 ms |
| v5 rows | P-4 | HARD | PASS | `[["mouth-smile", 3], ["mouth-o", 3], ["mouth-grin", 19], ["mouth-smile", 4]]` | M1-M5 |
| v5 rows | S-4 | HARD | PASS | `[["mouth-smile", 2], ["mouth-o", 3], ["mouth-smile", 10]]` | M1-M5 |
| v5 rows | P-7c | HARD | PASS | `{"f0_f20_max": 0.0, "f21_f28": [0.013, 0.05, 0.113, 0.2, 0.312, 0.45, 0.613, 0.8]}` | <= +0.65 (R5-solved) |
| v5 rows | X16 | HARD | PASS | `{"thief_board_px_tall": 55.0, "cyan_rest_gpx": 44.973}` | thief 55; cyan 45.00 +- 0.41 |
| v5 rows | X18 | HARD | PASS | `{"PASS": true, "outside_identical": 76, "outside_differing": 0, "changed_cells": {"rekeyed": 77, "plate_only": 13, "identical_in_changed_records": ...` | PASS |
| v5 rows | X17 | DIAG | - | `"declared"` | E-11 / E-12 |
| v5.1 rows | H-13 | HARD | PASS | `{"depth_R_L_gpx": {"6": [1.167, 1.0], "7": [1.424, 1.387], "8": [1.586, 1.557], "9": [1.795, 1.795], "10": [2.058, 2.05]}, "outside_R_L_gpx2": {"6"...` | >= 1.0 px both sides; >= 10 px^2 |
| v5.1 rows | H-15 | HARD | PASS | `{"overlap_R_L_hires_px": {"5": [0, 0], "6": [0, 0], "7": [0, 0], "8": [0, 0], "9": [0, 0], "10": [0, 0], "11": [0, 0], "12": [0, 0]}, "clearance_R_...` | 0 px |
| v5.1 rows | B-3 | HARD | PASS | `{"7": 1.799, "8": 1.82, "9": 1.833, "10": 1.88, "11": 2.016, "12": 2.098, "13": 2.098, "14": 2.098, "15": 2.098, "16": 2.098, "17": 2.098, "18": 2....` | >= 1.0 px |
| v5.1 rows | B-9 | HARD | PASS | `{"overlap_hires_px": {"4": 0, "5": 0, "6": 0, "7": 0, "8": 0, "9": 0, "10": 0, "11": 0, "12": 0, "13": 0, "14": 0, "15": 0, "16": 0, "17": 0, "18":...` | 0 px |
| v5.1 rows | B-3 reach | DIAG | PASS | `0.0` | 0 |
| v5.1 rows | B-3b | TARGET | PASS | `{"hood_space_spread_board_px": 0.0, "world_y_f7_f12": [37.643, 37.538, 37.325, 36.801, 36.271, 35.533]}` | spread <= 0.5; y falls |
| v5.1 rows | B-3c | TARGET | **FAIL** | `{"12": 1.167, "13": 1.167, "14": 1.167, "15": 1.167, "16": 1.167, "17": 2.167, "18": 2.167, "19": 1.167, "20": 1.167, "21": 1.25, "22": 1.25}` | >= 2 px |
| v5.1 rows | H-14 | HARD | PASS | `{"json": {"0": "same pose id", "1": {"bones_differing": ["F_stub-L", "F_stub-R"], "stub_tx_delta": {"F_stub-L": 0.25, "F_stub-R": -0.25}, "route_ex...` | exact except the forwarded route |
| v5.1 rows | H-6 | HARD | PASS | `{"front": [], "side": [], "back": []}` | exact |
| v5.1 rows | H-10 | HARD | PASS | `{"front": [0.55], "side": [0.55]}` | [0.55] each |
| v5.1 rows | X1 (changed records) | HARD | PASS | `{"hit/front": 0.167, "idle_break_b/front": 0.335, "move_in_from_b/front": 0.167, "caught/front": 0.0, "move_hit/front": 0.167, "move_hit/side": 0.167}` | <= 0.5 game px^2 |
| v5.1 rows | H-16 | TARGET | PASS | `{"5": 182, "6": 91, "7": 32, "8": 71, "9": 79, "10": 83, "11": 574, "12": 573}` | >= 1 px each |
| v5.1 rows | H-5b | DIAG | - | `{"7": 0.848, "8": 0.853, "9": 0.855, "10": 0.856}` | report; expect < 0.831 |
| v5.1 rows | H-20 | TARGET | **FAIL** | `{"side": [[0, "w1", 5.956, 5.956, 0.0], [1, "w1", 5.458, 6.609, -1.151], [2, "w1", 4.111, 6.468, -2.357], [3, "w2", 3.659, 6.082, -2.423], [4, "w2"...` | excess <= 1.2 px |
| v5.1 rows | H-21 | TARGET | **FAIL** | `{"front": {"max_ratio": 0.652, "min_ratio": 0.565, "per_wf": [0.565, 0.591, 0.609, 0.652, 0.652, 0.652, 0.609, 0.636, 0.565, 0.636, 0.609, 0.652, 0...` | <= 0.65 x |
| v5.1 rows | X15 (changed records) | HARD | PASS | `{"hit f29 vs idle f0": 0.409, "break B front f29 vs idle f0": 0.409, "break B front f0 == idle f0 (pid)": true, "move_in_from_b front j0 vs break B...` | <= 0.5 (A-2 / H-2) / <= 1.0 |
| lanes (proof stage) | A-7 | HARD | PASS | `[26, 26, ["move_in", "side"]]` | first changed frame == input frame; cell move_in |
| lanes (proof stage) | B-6 (lane) | HARD | PASS | `[41, 41, ["move_in_from_b", "side"]]` | first changed == input; cell move_in_from_b |
| lanes (proof stage) | I-22 | HARD | PASS | `[36, 36, ["hit", "front", false, 0]]` | first changed == hit frame; hit/front[0] |
| lanes (proof stage) | H-1 | HARD | PASS | `["hit", "front", false, 0]` | hit/front[0] |
| lanes (proof stage) | H-1b | HARD | PASS | `["idle", "front", false, 0]` | idle/front[0] |
| lanes (proof stage) | H-9 / X14 | HARD | PASS | `{"I-17": [30, 30, ["move_hit", "side", false, 0]], "I-18": [40, 40, ["move_out_w1", "side", false, 0]], "I-19": [35, 35, ["move_hit", "back", false...` | first changed frame == event frame |
| lanes (proof stage) | H-19 | HARD | PASS | `{"strips": {"I-18": {"release_k": 40, "first_changed": 40, "cell_before": ["move_hit", "side", false, 2], "cell_at_release": ["move_out_w1", "side"...` | exact |
| lanes (proof stage) | H-7 | HARD | PASS | `{"PR-3a": {"first_move_hit": 17, "last_move_hit": 84, "exit_expected": 85, "cell_after_exit": ["move", "side", false, 8], "move_hit_cells_at_or_aft...` | exit == expected, 0 late cells |
| lanes (proof stage) | H-8 | HARD | PASS | `{"PR-3": 0, "I-18": 0}` | 0 cells |
| lanes (proof stage) | P-5 | HARD | PASS | `{"PR-2": {"spook_frames_inside_the_hit_window": 47, "spook_cells_drawn_there": 0}, "PR-4b": {"spook_frames_inside_the_hit_window": 57, "spook_cells...` | 0 cells drawn |
| lanes (proof stage) | P-8 | HARD | PASS | `[["spook", "side", true, 8], ["spook", "back", false, 8], 66]` | spook before and after, skin changes, n continuous |
| lanes (proof stage) | I-21 | HARD | PASS | `[52, 52, ["move", "front", false, 4]]` | first changed == chase frame; cell move |
| lanes (proof stage) | P-6 | HARD | PASS | `[59, 17, true]` | identical prefix |
| lanes (proof stage) | C-1 | HARD | PASS | `[18, 18]` | first caught frame == lunge start |
| lanes (proof stage) | C-3 | HARD | PASS | `[11]` | only cell 11 |
| lanes (proof stage) | X13 | HARD | PASS | `{"grep_hits": [], "same_cells": true}` | 0 hits; identical |
| lanes (proof stage) | H-4 | TARGET | PASS | `[[21, 7.81, 7.81, 313], [22, 7.81, 7.81, 306], [23, 7.07, 7.07, 271], [24, 7.07, 7.07, 271], [25, 7.21, 6.4, 256], [26, 7.21, 6.4, 256], [27, 7.07,...` | >= 2 px on one side |
| lanes (proof stage) | H-4b | TARGET | PASS | `[[27, 7.07, 6.4, 241], [28, 7.07, 7.21, 244], [29, 8.49, 7.07, 292], [30, 9.9, 6.0, 291], [31, 10.63, 6.71, 329], [32, 11.4, 6.32, 340], [33, 12.81...` | >= 2 px |
| lanes (proof stage) | C-4 | TARGET (if it misses, drop the clip) | PASS | `[[30, 9.43, 15.62, 380], [36, 8.94, 8.0, 285], [42, 6.0, 11.0, 293], [48, 8.0, 11.05, 330], [54, 7.0, 11.05, 327], [60, 8.0, 11.05, 334], [66, 8.0,...` | >= 2 px on >= 1 side |

Verifier instruments (gateotty tools run read-only by the maker, `build/verifier/`): sheet islands thief/cyan 0/0, sheet hole128 max 0.3347, 0 size-bad / empty cells; raw thief G5-1 island defects 0, X1 hole 0.3056, X4 ground 0.3333, X5 clip 0, X6 0, A7 fails 0, X8 tip P 4.75; raw G5-3 k5: break B front f10 F_stub-L (the X3 run above) + 4 F_body f5-f8 (R16, = r3).

Self-check only; awaiting gateotty (delta verify) and aliveness-director (delta judge).
