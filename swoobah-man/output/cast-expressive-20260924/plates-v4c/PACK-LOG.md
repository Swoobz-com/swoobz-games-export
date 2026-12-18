# plates-v4c: front/stub-L underside light rim (plateotty, claude-opus-5-5, 2026-09-25)

Binding input: `proof-r3b-verify/VERDICT.md` ruling (b) and backlog item 2, and `ORCHESTRATOR-RULINGS-R3B-2026-09-25.md` R3/R9. Cost $0, no generation, no fal.
Source read only: `proof-r3b/export/thief/images/front/stub-L.png` (md5 7ac77620…, the same file since proof-v1). The r3b export was copied to scratch with md5 asserted. The scratch was deleted on exit.

## Wiring for rigotty
Drop-in: `thief/images/front/stub-L.png` → `export/thief/images/front/stub-L.png`. Name, 96 × 122 size, RGBA mode and alpha are all unchanged, so the pivot, offsets and attachment stay as they are. Only the front skin (`F_stub-L`, path `front/stub-L`) uses this file. Side and back have their own images.

## What changed
102 texels changed RGB, all in the bbox x 32–63, y 112–119. The alpha channel is byte-identical.
The 29 run texels were located with gateotty's own definition (`l2_probe.py` run_pixels, copied into `tools/locate4c.py`). The renderer and probe are byte copies of gateotty's `render_r3bv.mjs` and `probe_r3b.mjs`. The location reproduces gateotty's run exactly: celebrate f1, extent 2.757, 30 hi-res px, 29 texels, rest/idle contribution 0.
The colour is the plate's own light rim: the median of its 88 bright outline texels, (245, 158, 98). It is blended in at 1.0 / 0.72 / 0.26 for depth 1 / 2 / 3 (g = 1.3) and tapers out over 3 texels past each end of the run.
Every changed texel is outside the 3 × 3 bilinear footprint of every rest/idle sample (28 poses, contribution > 0). `changed_but_unsafe` = 0.

## Rim contrast (`tools/rim4c.py`, edge minus inner luma on the 12× render, [mean, median, n])
The instrument at k = 5 hi-res px reproduces gateotty's `sleeve_edge.json` before-values: f1 run mean 26.9 vs their 27.3, rest 34.1 / 36.7 vs 32.7 / 33.7.

| pose | run before | run after | rest of stub outline |
|---|---|---|---|
| celebrate f1, k5 | 26.9 / **1.3** | 61.8 / **34.4** | 34.8 / 36.7 |
| celebrate f0, k5 | 18.2 / **0.3** | 51.7 / **31.5** | 36.9 / 35.4 |

The run's mean sits above the rest of the outline because the last run pixels border the dark-red tip. Before the fix that already pushed the mean to 27 while the median was 1. The median is the statistic gateotty cites (+9 vs +34).
Gain trials (only f0/f1 rendered): g 0.6 → f1 median 20.0, f0 17.9. g 1.0 → 34.0 / 29.5. **g 1.3 → 34.4 / 31.5 (shipped).** g 1.6 → 35.3 / 33.8. g 1.3 was picked for f0 margin; above that the gain buys little.

## Gates (`gates.json`)
- Alpha identical: 0 texels changed, silhouette IoU at α ≥ 128 = 1.0. Size is the same. One component at α ≥ 16 (1 → 1). α ≥ 1 is 2 → 2; that stray texel was already there and is untouched.
- Rest plus all 27 idle front frames: **28 of 28 byte-identical**, max premultiplied diff 0.
- No render changed alpha on any of the 115 front poses.
- The other front poses that show the underside change as intended: 61 poses in total, including f0 and f1. The largest change is 201 hi-res px (f1). Most are walk / I-15 poses at 35–70 px. Per-pose numbers are in `data/render_identity_front.json`.

## Not solved here (for gateotty)
The L2 run detector is **geometric**: outline texels that are unseen at rest/idle. The same 29 texels are therefore still flagged after the fix (`data/locate_after.json` == `locate_before.json`). Ruling (b) says the fix is paint, and paint changes colour, not visibility.
If the L2 row is to read 0, the gate has to classify a hidden edge that carries the stub's light rim as outline. One way is to add the rim-contrast check that `sleeve_edge.json` already runs. That is gateotty's call. The alternative is a silhouette change, which this brief forbids.

## Reproduce
`sh tools/run.sh 1.3` takes about 4 minutes and is deterministic (the plate md5 07c9cc05… came out identical on two full runs). It stops with PAUSED if `QUIET-BOX-CONFIRMED.txt` exists.
