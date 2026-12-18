# RESUME INVENTORY · S49 sheets r4 (rigotty, claude-opus-5-5, 2026-09-28)

This is the state the interrupted r4 run left on disk (429 at "Now the v5.1 gate stage", 2026-09-27). Machine record: `build/inventory-before.json`, with md5, bytes and mtime for all 300 files and the post-dates check. `tools/s49_inventory.py` wrote it and only reads the folder.
Pre-resume gate records are kept byte-for-byte in `build/pre-resume/`: v51-gates, v5-gates, selfcheck, gv-new, identity, rebuild-run, verifier sheet_gates / x1_pocket, sheets.json, and hit-front.png.

## 1. Inputs (s49_lib.guard, every md5 asserted, PASS)
- r3 export thief `bbf6cf1d…` and cyan `46dfe6e0…`. r3 sheets.json `0931aa9c…`. r2 export and sheets. proof-r3c export. Renderer + core.
- plates-v5 front/stub-L `af60394d…` (r3 plate `07c9cc05…`).
- Spec v5 `2922d17c…`, spec v5.1 `c4bde996…`, rulings `1193ac94…`.

## 2. Stage by stage (as found)

| stage | output (md5 / state) | built from | complete? usable? |
|---|---|---|---|
| restore | build/fix4.json, d4.json, cap.json (04:37) | r3 build values. v5.1 drops bB/F. Adds the X1 route hit/F all (0,−0.5,0) | complete, current |
| solve51 | build/solve51.json (04:43:15). V51 hit CL 158 / CLe 164, d +1, ease_cl `out`. bB B1 155 / B2 158. bB_tweak dy −1 on f3–f5 (w .5/1/.5). unsolved [] | the v5.1 rows H-13 / H-15 / X1 (hit) and B-3 / B-9 / X1 / f3 reach (bB) | complete. **Did not test islands on hit f11–f12** (see §3) |
| extend | export/ thief `923886c7…`, cyan `46dfe6e0…` (= r3), MANIFEST.md (04:43:52) | r3 json − 76 replaced poses + 76 new. front/stub-L = plates-v5 | complete. Reflects plates-v5, v5.1 and the X1 route. **Stale after the fix** |
| label / plan | coverage.json, plan.json (0 gaps) | 923886c7 | complete, stale after the fix |
| render / sheets | thief/, cyan/, partial/, sheets.json `7441701c80f223a6126c23186a8cebdd` (1188 cells, 0 cells without a pose in the export) | 923886c7 | complete, stale after the fix |
| identity | build/identity.json: 76/76 r3 records outside the change list identical; cyan json = r3 | 923886c7 | complete (PASS) |
| gv / check / v51 / v5 | gv-new, selfcheck, v51-gates, v5-gates, gates-cells, lanes*.json (04:56–05:06) | 923886c7 (gv-new and identity carry that md5; every gate file post-dates the export) | complete. **Not a mid-solve state** |
| proof | NEW-ACTIONS-PROOF.html, proof/*.mp4 (R3 \| R4 lanes, PR-1..5, I-strips, face card), board/ | 923886c7 | complete, stale after the fix |
| verifier | build/verifier/sheet_gates.json + x1_pocket.json written | 923886c7 | **the exception**: gateotty's `raw_gates.py` reads `r/thief-rest/stats.json`, but `jobs_s49r3.py` never writes a thief-rest job (in r3 gateotty made it by hand). Reproduced on 2026-09-28 in scratch: `FileNotFoundError …\vraw\r\thief-rest\stats.json`. Fix: the job-script COPY adds that job (tools/s49_verif.py). gateotty's original is untouched |
| BAKE-LOG.md / ENGINE-DELTAS.md | missing | | written in this resume |

## 3. The partial FAILs, classified (numbers from the pre-resume records)

Classes: **real** = still fails after a clean run of that stage on the final export. **stale** = came from a mid-solve state (none did). **gate-text / instrument** = the row as coded or worded disagrees with R14–R16 or gate text v5 §9.

| row (file) | class | number | action |
|---|---|---|---|
| B1 (selfcheck), X2 (v5) | **real, HARD, new in r4** | hit/front cell f11: one island, 318 sheet px (α≥64) / 298 (α≥128). The whole stub-L floats | **fixed** (§4) |
| X2b (v5, raw json) | **real, HARD, new in r4** | hit f11 island 7248 and f12 7251 hi-res px (SS 12) = the whole mitt. The v5.1 release f10 CLe (r ±165) → f13 H2 (r ±70, inout) samples r 140 / 95. There the raised stub-L root clears both the hood and the cloak shoulder | **fixed** (§4) |
| X3 (v5) defect 1: idle_break_b/front n7 F_body | **gate-text (R16)** | 2.507 px, rim Δ −10.8 (k6 −18.9). Same run and number as r3 (pose `a761e4f0…`, r3 v5-gates). The F_body plate is two-tone, which gateotty already classed as an artefact in r3 | none. R16 per-tone rim |
| X3 (v5) defect 2: idle_break_b/front n10 F_stub-L | **real, HARD, art** | 2.417 px straight run on the mitt's OUTER edge near the tip (x +17.8 game px, y −28.3..−25.9 from the root), rim Δ −18.4 (k6 −18.6). Only f10 scores it. f9 and f11 carry the same edge at 2.167 px and read as painted (+0.9). The v5.1 raise to 155–158 exposes it, and it is not the root rim that plates-v5 painted. At 1× f9 / f10 / f11 look alike | report → **plateotty** (stub-L tip-side contour rim). A key nudge on one frame would be metric-chasing |
| H-6 (v5) | **instrument** | side 18 diffs, all on `S_body~drapebody`. That key is a writer instruction (s49_r4.entry realises the drape into the cloak/hem bones) and is not an exported bone. The exported-json H-6 (v51 row) = [] on F/S/B. R15 declares the residual anyway | instrument skips `~` keys |
| A-6 (v5) TARGET | real, **carried r3** | smirk eye 0.65 × (bound ≤ 0.6), idle_break_a, byte-identical to r3 | none (not in the change list) |
| B-3c (v51) TARGET | **real, unreachable in the brief** | mitt top above the visor glow top, f12–f22: min 1.167 px (bound ≥ 2). At the +6° solve bound (B2 r 164): 1.25. At 152: 0.917 (`build/b3c-bound.json`) | report → **animotty**. Needs the B2 visor v lower or a stub translate, and D2 fixes both |
| H-20 (v51) TARGET | **real** | release pop excess over the plain walk: side wf 9–15 +0.27..+1.70 px (wf 11–13 > 1.2). Front ≤ 0 and back ≤ 0 | report → **animotty** (spec D3: "comes back to animotty; no cells are pre-approved") |
| H-21 (v51) TARGET | **real, spec-internal** | walking-hit eye / walk eye: front 0.565–0.652 (bound 0.65, exceeded by 0.002 = 15/23 rows), side 0.81–0.90 | report → **animotty**. HARD H-10 fixes visor h 0.55. The side glow (pupil dots + halo) does not shrink with h |
| H-5b (v51) DIAG | unscored | IoU f7–f10 vs celebrate K0 0.848–0.856 (spec expected < 0.831) | reported |
| S-5b / P-7d, X17 (v5) DIAG | unscored | as r3 | none |

## 4. What I re-ran

- **Fix (s49_fix5.py → build/fix5.json):** each candidate changes one knob on the RAW json at hit f9–f14. The gateotty instrument checks G5-1 and G5-3, the bake path checks X1, and iso51 checks H-15.
  - The inout ease with the stubs moved inward on f11–f12 closes f12 but turns f11 (r 140) into a pocket: X1 1.2–2.3 px².
  - `ease out` alone: f11 at r 112 still floats.
  - Chosen, the smallest that passes: **ease into the f13 H2 stub key = `out` (spec: inout) + stub offset (0, +0.5, 0) mirrored-inward on f11 only**. That offset cancels the X1 route on f11. f11 = r ±112.2, f12 = r ±80.6, 0 islands, X1 0.0, H-15 overlap 0. Margin: +0.25 still floats.
  - Frames f0–f10 and f13–f29 are untouched by construction.
- **Rebuild:** `python output/cast-s49-sheets-r4/tools/rebuild.py --from extend` (the verifier stage runs gateotty's tools on the copy with the thief-rest job added).
- **Instrument fix:** v5 H-6 skips writer-instruction keys.
- **Not re-run:** restore and solve51. Their values stand; fix5 is applied on top in `s49_r4.restore → apply_fix5`.

## 5. Final state after the resume (2026-09-28)
`rebuild.py --from extend` exit 0 in 34.0 min, tmp deleted. Export thief is now `9ef0e69e…` (cyan unchanged, `46dfe6e0…`). **sheets.json is `1fba4bfc9bf4ac25c3cb3fe1158f9455`.** Inputs were asserted unchanged after the run (`build/inventory-after.json`).

| row | before (interrupted) | after |
|---|---|---|
| B1 / X2 sheet islands | 1 / 1 (hit f11) | **0 / 0** |
| X2b raw islands | hit n11 7248, n12 7251 hi-res px | **0** (gateotty raw: 0) |
| H-6 (v5 row) | FAIL (instrument) | **PASS** |
| X3 | 2 (1 F_body R16 + 1 F_stub-L) | same 2, unchanged by the fix. Literal FAIL on 1 art run, owner plateotty |
| B-3c / H-20 / H-21 / A-6 | FAIL TARGET | unchanged (see §3; owners animotty / r3 carry) |
| verifier stage | exception | **completed** (sheet_gates, x1_pocket, raw_gates, raw_summary) |
| H-13 / H-14 / H-15 / B-3 / B-9 / X1 / H-19 | PASS | PASS (H-16 f11 / f12 = 574 / 573 px changed) |
