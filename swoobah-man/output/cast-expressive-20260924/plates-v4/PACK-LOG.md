# Plates v4: pack log (plateotty, 2026-09-25)

Work order: `KEY-POSES-THIEF-CYAN-v4.md` §5 (md5 5c1d708f288ecae4b77f92354c81381a); binding GO `USER-DIRECTION-ROUND4-2026-09-25.md`.
Every plate is procedural and cost $0. No generation, so there is no prompt log. Tools are in `tools/`; run them in this order:
`p1_hoodtip.py` · `p56_cloaks.py` · `p4_stubR.py` · `p3_face.py` · `p2_hood34notip.py` (it reads P1 and P3b) · `probe_islands.py r2` and
`probe_islands.py v4cl '<override json>'` · `final.py` (writes `thief/attachments.json`, `gates.json` and `board/*`). Renders go to the
session scratch and never to `proof-r2`. Instrument: the R2 rig `proof-r2/rigs/thief/thief-proof.json`, patched in memory, rendered by
`plates-v2/tools/rig_render.mjs` at 12 px per game px.

| plate | method | accepted because | rejected tries |
|---|---|---|---|
| P1 side/hood-tip | The v3 lip is stretched along its −20° axis, anchored on the v3 fold line (an affine map, q = p + c·s(p)·d), so the point moves back 12 plate px. The base overlap band on the hood side is full to 8.5 px from the fold and fades out by 12.5 px. It stays ≥ 3 px inside the hood contour, so no rim ghost rides along. | P = 3.33 px at setup; hard bounds hold in the walk range | A u/s-ramped displacement made the underside crease wavy (seen at 4x). Δ 15 and Δ 13 put the exposed area above 10 px² at flick +5. |
| P2 side/hood-34-notip | hood-34 is morphed onto hood-notip around the tip only: signed-distance and RGB blend, w = 1 within 8 px of the tip footprint, fading to 0 by 30 px | rear edge in the tip rows matches hood-notip (max 0.08 game px); P in the LA equals P in the profile (ΔP 0) | Cutting hood-34's own tip would have left a rim 2–3 plate px off the tip's base |
| P3b side/hood-notip | The rear rim of the face opening moves back ≤ 12 plate px (rows 101–234) by a monotone per-row remap of [rim − 22, rim + 70]. Alpha is untouched. | E5 IoU 1.0; the rim keeps its own shading | The first rim detector ("last dark px") jumped to the cyan reflection baked into the face and left a rectangle (seen) |
| P3a visor-clip | The R2 polygon's rear chain is densified every 4 px and moved back by the same δ(y): 62 vertices on S_hood | opening 45.96 → 56.23 game px² (≤ 60) | – |
| P3c side/visor | The eye glow is scaled ×1.55 about its front edge (moved to x 43) and ×1.11 about its centre. The smile end is kept as painted. The R2 halo was cut by its 43 px canvas, so it is faded before stretching. | eye core 36 × 62 plate px (3.27 × 5.63 game px); E1–E4 pass | sx 1.6 at front 44 put E2 at 0.497 px |
| P4 side/stub-R | The near stub's teardrop only (its AO and cast-shadow halo would print as a smudge where the far arm peeks in front), scaled ×0.92 about its pivot, RGB ×0.825 | luma 17.5 % below the near stub; one component | – |
| P5 side/cloak-R | The plate held 3 detached components. One was a 1 × 68 px column at x 20 (THE E1 filament: a marker-texture probe maps every R2 front-edge island to it); another was a 1 × 7 column at x 300 (the top-back islands). Both are deleted. The front-edge alpha is also eroded 11 plate px in the chest band, rest y 22.1 → 16.1 (spec). | islands on the 65 R2 side poses (RAW): 44/46 → 0/0 (α ≥ 64 / 128) | – |
| P6 side/cloak-L | The stop-f4 speck is a separate 1 × 7 column at x 311. Deleted. | stop f4 island 0.111/0.076 → 0/0 | – |
| P7 | NOT BUILT | fallback only; rigotty has not asked | – |

Open items for rigotty / gateotty (numbers in `gates.json`):
- P1 envelope: the hard bounds hold for S_hood-tip rotation −15 … +5° relative to setup. At +10° P is 4.5–6.0 px and the exposed area is 10.8–10.9 px² (FAIL). Every clip's tip key must stay ≤ +5°. Margins inside the walk range are thin: P max 4.92 (≤ 5), exposed max 9.98 px² (≤ 10), overlap min 1.5 px (≥ 1.5).
- B6: the whole-plate IoU in the first 5.2 px is 0.76, because the spec's wider base overlap is in the new plate. The visible lip reads 0.905. Extension cloth vs the old tip cloth: ΔE 1.99. Against the adjacent hood cloth it reads 3.98, but the old tip already reads 3.24 against the same band (the lip is lit).
- P4 at the spec W3 keys on the SETUP pose (no lean, no cloak swing): front clearance 0.17 px and 0.19 px² exposed, in 4 bits. That is far short of A2's 1–2 px. Only the real leaned walk can say whether the far arm reads.
- The v4 plates were measured on R2 poses. The drape and ground changes of round 3 are rigotty's, and L1 must be re-measured on the R3 json.
