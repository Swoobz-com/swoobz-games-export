# BAKE-LOG · S49 sheets ROUND 3: the new actions (G7 + G8), the D4 key fix, the re-bake, the proof (rigotty, claude-opus-5-5, 2026-09-27)

Self-check only; gateotty has not verified it. Offline deliverable: no engine code changed. Writes only under `output/cast-s49-sheets-r3/`. $0 spent (no fal).

Read-only inputs, all asserted:
- r2 export (thief `e717e87e…`, cyan `1c47967f…`) and r2 `sheets.json` `670d266a…`: the source and the identity reference.
- proof-r3c export (`06d90288…` / `59a8409b…`), the spec v5 (`2922d17c…`), and the r3c generator, writer, renderer and gvtools, all imported or run read-only.
- QUIET-BOX was absent at every stage check. Scratch lived in `%TEMP%/s49r3_*` and was deleted in a finally. One scratch dir from a run I killed (my own PID, after a sweep bug) was removed by hand.
- Nothing in r2, proof-r3c, the plates, assets/ or js/ is newer than this round's tools.

## Result in one table

| action (record) | facings built | cells / duration | HARD status |
|---|---|---|---|
| idle-break A `idle_break_a` | front, side, back | 30 @24 = 1250 ms | PASS |
| idle-break B `idle_break_b` | front, side (back plays A) | 30 @24 = 1250 ms | **FAIL: X3 on the front** (F_stub-L root cut, f2 / f6-f9 / f23), plate item |
| T4 start `move_in_from_b` | front, side | 13 @60 (the move_in sequence) | **FAIL: X3 on the front** j0-j2 (same root) |
| thief hit `hit` | front (snapped from any facing) | 30 @24 = 1250 ms | **FAIL: X3** (f0, f1, f7, f14) **and X1 / B2** (sheet pocket f3-f10, up to 1.506 game px² vs 0.5) |
| walking hit `move_hit` | front, side, back | 16 wf, the move index | PASS |
| caught `caught` (OPTIONAL, D2) | front | 12 @24 = 500 ms, last cell held | **FAIL: X3** (every cell, the root) |
| cyan strike `strike` | front f0-f4; front / side / back from f5 | 15 @30 = 500 ms; contact f2 = 67 ms of 180 | PASS |
| cyan spook `spook` | front, side, back | 29 @30 = 967 ms (≤ 1000 window), f28 = the float cell ff4 | PASS |

**The two open HARD rows share one cause.** The front F_stub-L plate's ROOT edge has no painted rim. It shows whenever the raised stub is drawn above the cloaks. In the hit, its soft alpha also leaves a small see-through pocket at sheet resolution where the stubs meet the hood.

The spec's §8 contingency for this is **plateotty's $0 procedural root-edge paint** (the plates-v4c method). Rigotty does not touch plates, so this is handed on and not done here. The key sweeps (below) could not close the hit pocket without opening a new cut.

## Identity: every r2 pose unchanged except the D4 cell (`build/identity.json`, PASS)

| check | thief | cyan |
|---|---|---|
| I1 JSON: r3 json minus the added animations == r2 json minus the removed D4 pose, byte for byte; non-animation keys identical; order kept; images identical | 367 r2 entries text-identical; +224 added; −1 removed (`p_6d483fad14cf`, the D4 cell's r2 pose, used by no other cell) | 323 identical; +119; −0 |
| I2 render (r2 json vs r3 json, every r2 pose, sheet res SS 4 and proof res SS 12) | 367 poses, 0 px differ, PNG bytes identical at both | 323 poses, 0 / 0 |
| I3 sheets: every r2 cell vs the r3 cell of the same pose + flip, root-aligned | 795 / 795 compared, max \|d\| **0**; the one D4 cell (look_f_l/front[4]) replaced | same geometry: thief 128×124, cyan 128×140 (never grown) |

Control (generator path): all 367 + 323 r2 entries regenerated through `write_rigs.anim_entry` with the r2 ground tables are JSON-text-identical (`build/extend.json`).

## D4: the export cut edge on look_f_l front wf4 (`build/d4.json`, `proof/d4-*.png`)

- **Before:** r2 pose `6d483fad14cf`. One F_cloak-L straight hidden run, 2.83 game px, rim median 76 vs 22 on the rest of the outline (Δ +54).
  - The r2 |Δ| reading called this a CUT.
  - Under the v5 wording ("more than 10 **below**") it would read as painted outline.
  - It was fixed as ordered anyway.
- **Key:** F_hood translate x −1.0 → **−0.8** on that one cell. The hood edge moves 0.16 game px at the run.
- **Why a head key:** the look-ahead rule allows head keys only. `la_identity` requires every non-head bone to be identical with the LA off.
- **How it was chosen:** the smallest of 18 swept head keys (dx +0.1…+1.0, dr −0.25…−2.0) whose cell has 0 hidden straight runs, 0 islands, ground OK and holes OK (gateotty's instrument). dx +0.1 still leaves a 2.42 px run; dr −1.0 is the smallest rotation that works.
- **After:** pose `b1bb7f2467b2`, 0 runs. The other LA-F-L cells keep their r2 keys.
- **Lanes:** the r3c simulator still names the old pose on NT-6. The check stage maps it to the new cell, and A10 stays 2155 / 2155.

## How the new cells were made (spec v5, key tables as Python data: `tools/s49_actions.py`)

Same generator path as r2: `script_r3.tpose` / `cpose` (md5 pose records, tip cap, far-arm drop, lean lift) and `write_rigs.anim_entry`.
- The ground for the new thief poses comes from the r2 / r3c solver: 224 poses, 74 lifted 1-14 rows, 0 cloak reductions, ASSERT ground ≤ 0.333 px.
- move_hit twins (wf ↔ wf+8) share the larger lift. move_hit carries **0 extra rows vs move** at every wf (H-6).

Declared resolutions of conflicts inside the spec, plus the key changes the gates forced:
- **R3-1** Break / hit entry + exit are keyed on the **idle f0 channels**, not the I1 table. The r3c idle f0 carries trailed bones, so I1 ≠ idle f0; A-1 needs byte identity. Result: break f0 == idle f0, same pose id, 0 px.
- **R3-2** move_hit hood-tip: "the hood delta delayed 2 wf" is non-zero at wf 0 / 8, which breaks H-6.
  - The tip now follows a delayed bump g(u) = 27/4 u²(1−u) in WORLD terms (local = A·s·(k·g − e)), zero at the contacts.
  - X8 (tip P ≤ 5.0) forced the side factor k from 0.7 down to **0.1** (P 5.75 → 4.75; `fix.json`). Front / back keep 0.7.
  - Visible effect: the side tip barely flicks during a walking hit.
- **R3-3** Break B side gets the same stepped squint as the front (h ×0.35/0.55, f17-f18). Reason: B-5 asks for one squint dip, and anim.py squinted the front only.
- **R3-4** move_in_from_b uses the r3c `soft_mix`, which also fades the side drape so the cloak does not jump. Body / hood / visor equal move_in (B-6: exact).
- **R3-5** Spook side keeps the float lean +4 throughout. Strike K2h side face x uses the float's +0.8.
- **R3-6 / R3-8** Trailed bones are blended to the untrailed curve at record ends so the exits match:
  - spook f20-28 and strike f10-14: the hem chain;
  - break A / B f26-29: hood-tip, hems, stub-L.
  - A-2: break A side f29 was 0.818 px, now 0.409 px (1 sheet px).
- **R3-7 hover caps (C-14, "hover capped so the top stays ≤ 55.4 px"):**
  - The rendered N1 / K1 / K2 touched the cell top (56.0-56.5 px).
  - spook N1 3.0 → **2.0**, N1h 3.3 → **2.3**; strike K1 5.0 → **4.3**, K2 3.5 → **2.8**.
  - Every strike / spook cell's top is now 55.23 px (`cap.json`).
- **R3-10 spook face (P-7 fallback, eye off the dome):**
  - The front passes at the spec's 3.4.
  - The **side** has its eye off the dome even at a 1.8 peak with the spec x 0.6 (6.4 px² at 3.4).
  - Smallest passing change on a (peak, x) grid: side pop peak 3.4 → **2.2**, side face x 0.6 → **0.0**. The front is unchanged.
  - The fallback's "+0.5 hover" was not added because it breaks R3-7.
- **R3-9 key fixes swept against gateotty's instrument (`fix.json`):**
  - break B side reach: stub-L tf bump **−2.0** on f2-f6. A7 had failed at f3 / f4 / f5 (neck 2.83 / 3.0+0.083 / 2.0); 0 fails now.
  - break B front: stub-L ty bump **−0.5** on f4-f11 (the sheet pocket at f7 / f8 closed).
  - caught: both stubs x **−0.5** mirrored (raw hole 1.13 → 0.30 px²).
  - hit stubs: **no key passes.** Every sheet-passing offset (x −0.5, −1.0, y −1.0 …) adds a new G5-3 root cut. Reported, not forced.

## HARD self-check on the SHEETS (gate text v5; `build/v5-gates.json`, `lanes-v5.json`, `selfcheck.json`, `gv-new.json`)

| row | value | bound | |
|---|---|---|---|
| X1 tears (sheet cells) | hit/front f3-f10: 0.84-**1.506** game px² (raw 12x json: max 0.31) | ≤ 0.5 | **FAIL** (the root pocket, plate item) |
| X2 / G5-1 islands | sheet 0 / 0; raw json: one α≥128 speck (1 px, α 129, back break A f13), not separate at α≥64 (ruling a) | 0 defects | PASS |
| X3 / G5-3 cut edges (R9 COMP + R11 rim, k5; k6 reported) | 53 hidden straight runs on new poses. **24 defects:** 23 F_stub-L root (rim Δ −22…−34), 1 F_body 2.5 px Δ −10.8 (break B f7). All other runs are painted outline | 0 defects | **FAIL** (plate item) |
| X4 ground | thief sheet max 0.318, raw json α≥64 max 0.333; cyan hem 0.0 | ≤ 0.40 | PASS |
| X5 clip / X5b room | 0 px; 0 poses need more room (cell fixed to r2) | 0 | PASS |
| X6 containment | thief visor outside clip 0 (198 F / S poses); cyan pupil 0, eye off dome 0, mouth outside dome 0 (83 poses) | 0 | PASS |
| X7 far arm / X9 3/4 heads in side | 0 / 0 | 0 | PASS |
| X8 side tip | key max +5.0°, tip P max 4.75 px | ≤ +5, ≤ 5.0 | PASS |
| X10 / G5-4 A7 | 7 exposed side poses, 0 fails | 0 | PASS |
| X11 no vibration | one visor dip per record (break B f17 only); hit shake extremes f12/16/21/25, same-side 375 ms | ≥ 334 ms | PASS |
| X12 no talking (M1-M5) | strike smile 2 · o 3 · smile 10; spook smile 3 · o 3 · grin(1.10) 19 · smile 4; scale changes only on swaps | 0 violations | PASS |
| X13 RG-C5 | selector grep 0 hits (stake / win / tik size / streak / balance / ghost id); every standing hit plays the same cells | 0 | PASS |
| X14 / H-9 input frame | I-17 input, I-18 release, I-19 turn: first changed frame == event frame | 100 % | PASS |
| X15 hand-offs | break / hit f29 vs idle f0 0.409; strike f14 vs float ff9 0.818; spook f28 == float ff4 (same pose, 0 px); move_hit contacts 0.0 | ≤ 1.0 (A-2 ≤ 0.5) | PASS |
| X16 rest / X18 old records | thief 55 board px; cyan rest 44.97 px; identity PASS | | PASS |
| A-1…A-4, A-7 | f0 byte-identical ×3; attachments `-----RRRRRRRR---LLLLLLLL------`; one smirk dip; input in A → plain start on the input frame (k26) | | PASS |
| B-2, B-5, B-6, B-7 | draw order exactly f4-f25 (F and S); one squint; move_in_from_b == move_in on body / hood / visor every cell; no back B | | PASS |
| H-1, H-3, H-6, H-7, H-8, H-10, H-11 | front f0 from facing L; recoil min f3; move_hit channels == move; walking exit k85 (the first frame t ≥ 972 ms with wf 8); 0 overlays; visor 0.40 → 0.30 → 1.0; shake 375 ms | | PASS |
| S-1…S-6 | contact f2 = 67 ms ≤ 180; S / B f0-f4 = f5; tops 55.23 ≤ 55.4; pupils never backward | | PASS |
| P-1…P-8 | pop f4 held f4-f9 (200 ms); f28 == float ff4; bounces 367 / 500 ms; mouth rows; D1 suppression 0 spook cells drawn in the hit window (PR-2, PR-4b); side face x ≤ 0.65 on N0-N3; junction swap at the same n (I-20) | | PASS |
| P-7b stretch | body sy max: spook 1.12, strike 1.10. Silhouette height (with the spec's hem flare) 51.74 = +15 % over 44.97: DIAG | ≤ 1.12 | PASS |
| C-1, C-3 | first caught cell on the lunge frame (k18); f11 held | | PASS |
| r2 rows A1-A10, B3, B4 | 2064 / 2064 r3c lane frames; 2155 / 2155 new-cell lanes; walk 555.6 ms; equal steps 0.0 / 0.013 px; cyan rest 44.97; perk grin 333 ms | | PASS |

TARGET rows:

| row | value | bound | |
|---|---|---|---|
| A-5 peeks | hood-top x Δ 5.73 px | ≥ 4 | met |
| A-6 smirk | eye height 0.65× | ≤ 0.6× | **missed** |
| H-4 stubs around cyan | thief pixels outside cyan up to 7.8 px | ≥ 2 | met, whole-figure reading |
| H-5 duck | 3.68 px; IoU vs celebrate 0.83 | ≥ 3.5; DIAG ≤ 0.85 | met |
| C-4 hands around the warden | 6-15 px | ≥ 2 | met, so `caught` stays in the proof |
| B-3 | not measured | | n/a |

Legibility DIAG: the side-eye E1 minimum is now 2×2 px at 1× because the break B squint and the move_hit slit are designed narrower; walk-cell values are unchanged from r2.

## Bytes (decoded RGBA of the playable sheets, 2× board)

| figure | cells | all playable | of which new records | without the optional caught | r2 |
|---|---|---|---|---|---|
| thief | 728 | **44.08 MiB** | 16.11 | 43.35 (caught 0.73) | 27.97 MiB / 462 cells |
| cyan | 460 | **31.45 MiB** | 9.02 | 31.45 | 22.42 MiB / 328 cells |

These match the spec's estimate (+16.1 / +9.0). The S45 12 MiB/figure is a display-cache budget measured in game, not this number. Every new record except move_hit is a one-shot and a lazy-load candidate (E9). The spec §10 cut order applies if the budget refuses.

## sheets.json (`0931aa9cd6023cc81288226baf6c33f3`)

- Same schema as r2.
- New records: thief `idle_break_a` F/S/B, `idle_break_b` F/S, `move_in_from_b` F/S, `hit` F, `move_hit` F/S/B, `caught` F (`s49.optional: true`); cyan `strike` F/S/B, `spook` F/S/B.
- Each record's `s49.drive` states the engine rule.
- `s49.reserved` = the r2 G7 / G8 slots, now marked FILLED.
- `s49.optional` = caught. The cyan `power` mapping is replaced by strike / spook.
- Exports: thief `bbf6cf1daa91a734d5e212f2cceecf69` (591 poses), cyan `46dfe6e08627ff5e0a7655f995938e9e` (442). See `export/MANIFEST.md`.

## Proof: `NEW-ACTIONS-PROOF.html`

- **PR-1 … PR-5:** LIVE | (S49-NOW) | V5, side by side, 60 fps H.264, 1× and 3×, speed 0.25 / 0.5 / 1×, frame step.
- **PR-6:** eight interruption strips, with the first changed frame printed.
- **Also:** the face card and the D4 before / after.
- **LIVE** is a faithful still sequence from the shipped S38 sheets (`assets/player-clips`, `ghost-clips/cyan`, `ghosts-small`, `hunter-clips`), using xlplay's `clipFrame`, blit rect, hit squash and 120 ms flash. It is not a capture of the running game; that would need js/ hooks. Left out: the lit-sprite screen pass, the breath, the ghost shockwave ring and the lava bounce, so the LIVE ghost looks greener than in game.
- **PR-1** uses a compressed break schedule (300 + 1500 k ms, labelled) in both panels.
- **PR-4b and the thief-only strips** show the hit without drawing the striker (labelled).
- **The PR-5 warden** waits on the next square before k18 (a staging choice).
- **The emulator** (`tools/s49_sim.py`) implements the §4.1 / §7 / §10 rules and the D1 spook suppression. Blink follows the engine's s41 rule (D3).

## Rebuild recipe (one script)

```
python output/cast-s49-sheets-r3/tools/rebuild.py                  # d4 -> cap -> fix -> extend -> label -> plan -> render -> sheets -> identity -> gv -> check -> v5 -> proof   (99.5 min)
python output/cast-s49-sheets-r3/tools/rebuild.py --from proof     # re-render the proof only (solved keys read back from build/d4.json, cap.json, fix.json)
```

- The last full run: exit 0, 99.5 min, sheets.json `0931aa9c…`.
- `build/rebuild-run.json` holds the later `--from proof` resume (2.7 min, same sheets md5).
- Renderer calls run in batches of 150 poses: the r3c renderer crashed natively (0xC0000409) past ~530 poses in one process.
- Exit 3 = PAUSED (QUIET-BOX).

## Facts found on the way
1. **The spec's height estimates are low on the r3c cyan rig.** The measured tops were N1 56.5 px vs 53.4 estimated, K1 / K2 56.0-56.5. Silhouette heights include the hem flare the spec keys (+1.3 px).
2. **The spook side eye leaves the dome at the spec's side face x 0.6 with eye 1.10 / ps 1.20.** This happens even at low face heights; the R5 side-taunt solve does not carry over.
3. **The front F_stub-L plate has no rim on its root edge.** Every raised-stub-above-cloak pose shows it (hit, break B, caught, the B start). This is the §8 contingency, needing a plate-side fix.
4. The r3c renderer dies natively past ~530 poses per process. Batching fixes it.

## Deviations
- The key changes R3-1…R3-10 and the D4 key are listed above, each with its reason and number.
- **Not done:** the plate paint for the stub root (plateotty's item). B-3 was not measured.
- **H-4 / C-4** measure the whole thief figure, not stub-only isolations, so they read high.
- The cyan S / B `strike` records carry 5 unreachable cells (index alignment, as the spec says).
