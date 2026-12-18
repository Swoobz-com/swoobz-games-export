# plates-v5: front/stub-L raised-arm root rim (plateotty, claude-opus-5-5, 2026-09-27)

Brief: the r3 bake's X3 fails (F_stub-L root cut on idle-break B front, the B start, hit, caught) and the X1 fail (hit sheet pocket f3-f10, max 1.506 game px²). Spec v5 §8 contingency, §9 G5-3 wording. Cost **$0**: no fal, no generation. The whole run is procedural.

## Wiring for rigotty
Drop-in: `thief/images/front/stub-L.png` goes to `cast-s49-sheets-r3/export/thief/images/front/stub-L.png`. Name, 96 × 122 size, RGBA mode and the alpha channel are unchanged, so the pivot, offsets and attachment stay as they are. md5 `07c9cc05…` becomes `af60394d…`. front/stub-R is **not** changed (see X1 below).

## What changed
- 122 texels changed RGB, all in the bbox x 10-15, y 17-60. That is the straight inner (root) edge on the plate's left side, which is hidden under the cloak at rest. Alpha is byte-identical.
- The colour is the plate's own light rim: the median of its 119 bright outline texels, (245, 158, 98), the same source as v4c. Weights per depth 1 / 2 / 3 are 1.0 / 0.55 / 0.2, scaled by g = **0.66**, and taper over 3 texels past the cut.
- **Where:** the 103 texels of the 23 CUT runs, located with gateotty's own run definition (`s49_gv.instrument`, run in place and read-only) and mapped to the plate through a probe.
- **Safety:** a texel is painted only if NO protected pose can show it. Protected = all 535 poses outside the 56 raised cells. The check uses the transmittance of the layers above, the 2×2 bilinear footprint, the 12× gateotty canvas and the SS 4 sheet canvas, plus a 3×3 margin.
- 30 of the 103 run texels are shown by protected poses (the lower end of the edge, e.g. break B f1 and walk cells), so they stay unpainted.
- Raised cell = a cell of the four records whose stub is rotated more than 40° or drawn above the cloaks, and which no other record uses.

## Gates (`gates.json`; data in `data/`)
| row | before | after | bound |
|---|---|---|---|
| X3 / G5-3 F_stub-L root, every raised cell | 23 CUT (Δk5 −22…−34) | **0**; all 23 read PAINTED OUTLINE, Δk5 **−7.9…+9.1**, Δk6 −13.7…+3.0 | Δk5 not more than 10 below |
| X3 all slots | 24 | 1: **F_body** break B f7, Δ −10.8. That is the body plate, not an arm; out of scope, still open | 0 |
| X1 sheet holes (hit 0-29, break B, caught, B start) | 1.506 | **1.506 (unchanged, FAIL)** | ≤ 0.5 |
| X1 raw 12× json holes | 0.299 | 0.299 | ≤ 0.5 |
| plate components α ≥ 16 | 1 | 1 | 1 |
| G5-1 islands α ≥ 64 (raised cells) | 0 | 0 | 0 |
| identity: 535 protected poses (every side/back pose, every front pose outside the raised cells), sheet SS4 render, baked sheet cell, 12× front render | | max \|d\| **0 / 0 / 0**; alpha diff 0 on all 591 | ≤ 1/255 |

- **Control:** the re-bake of the old export reproduced every r3 sheet cell of the four records byte for byte (max \|d\| 0).
- All 56 raised cells change, by 174-227 px at 12× each.
- **Gain sweep** (`data/gain_sweep.json`), Δk5 range per g:
  - g 0.5: −14.7…+0.5 (6 CUT)
  - g 0.62: −10.1…+7.0 (hit f1 CUT)
  - **g 0.66: −7.9…+9.1 (0 CUT, 23 of 23 within ±10): shipped**
  - g 0.7: −7.0…+11.2
  - g 0.9: −3.0…+19.6
  - g 1.3 (the v4c gain): +6.6…+32.5, visibly too bright
- hit f1 is the tightest frame (−7.9): 17 of its 35 run texels are shown by protected poses and stay unpainted.

## X1 is not a plate item under this brief
- The hit pocket sits at the **F_stub-R** root, the screen-left arm, not at stub-L. It is a thin sliver between the raised stub's upper outer contour and the hood outline.
- The 130 stub-R quad texels under the hole pixels have alpha 0, outside the stub silhouette. They are background (Tr = 1.0) in every one of the 199 protected front poses, including idle f0.
- So no same-name stub-R edit can close the pocket without changing the rest/idle/walk silhouette. The brief's condition ("a hidden-at-rest area of the plate that opens when the arm is raised") does not hold. Nothing was painted there.

**Evidence for the key route** (`tools/keytest5.py` → `data/keytest.json`; scratch json only, nothing shipped): rigotty's first sheet-passing hit candidate was dropped in r3 because it added G5-3 root cuts, all on F_stub-L. That candidate is (dr, dx, dy) = (0, −0.5, 0): the stubs mirrored on f1-f15, weight 0.5 at f1 and f15.

| key | plate | X1 sheet | G5-3 CUT | islands |
|---|---|---|---|---|
| none | r3 | 1.506 | 4 | 0 |
| none | v5 | 1.506 | 0 | 0 |
| (0, −0.5, 0) | r3 | 0.167 | 5 | 0 |
| **(0, −0.5, 0)** | **v5** | **0.167** | **0** | **0** |
| (0, −1.0, 0) | v5 | 0.167 | 3 | 13 |
| (0, 0, −1.0) | v5 | 0.335 | 1 | 0 |

With plates-v5, the (0, −0.5, 0) hit key passes X1 and X3. It is written straight into the translate keys here. rigotty must regenerate it through `s49_actions.hit` (TWEAK) and re-run the full gate set (hand-offs X15, H-rows).

## Reproduce
- `python tools/run5.py 0.66`: about 17 min. Re-painting from `data/safe_stub-L.npy` + `data/runs_before.json` gives the same md5 `af60394d…` (checked); the g 0.66 plate from `run5` and the one from `sweep5` read the same gates. It stops with PAUSED (exit 3) if `QUIET-BOX-CONFIRMED.txt` exists. Scratch goes to `%TEMP%\pv5_*` and is deleted in a finally.
- Other tools: `tools/sweep5.py <g…>` (the gain sweep) and `tools/keytest5.py` (the key evidence).
- Read-only inputs: the r3 export (thief json `bbf6cf1d…`, stub-L `07c9cc05…`, stub-R `e652700f…`), r3 `sheets.json` `0931aa9c…`, the r3 tools (s49_lib, s49_check.cell_gates, s49_gv.instrument), and the proof-r3c renderer and gvtools.
- `tools/probe_v5.mjs` is a copy of gateotty's `probe_r3b.mjs` (md5 58ff19a5…) with one change: it also records quad pixels whose texel alpha is 0.
- QUIET-BOX was absent at every stage.

Self-check only; gateotty has not verified this.
