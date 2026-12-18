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
