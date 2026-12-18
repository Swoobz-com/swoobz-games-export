# plates-v4b: R3B repair plates (plateotty, 2026-09-25)

Binding inputs: `USER-DIRECTION-ROUND4-2026-09-25.md`, `ORCHESTRATOR-RULINGS-R3B-2026-09-25.md` (R2, R3), `proof-r3-verify/VERDICT.md` (L1, L2, N3), `proof-r3-judge/JUDGEMENT.md`.
Everything is procedural and cost $0 (see `COSTS.md`). Sources were only read: `proof-r3/export/{thief,cyan}/images` (md5 values are in `gates.json` → `sources_md5`).

## Wiring for rigotty
Drop-in replacement. The file names, pixel sizes and attachment names are unchanged, so no pivot, UV, mesh or offset changes are needed.
- thief: `thief/images/{back/cloak, front/cloak-L, front/cloak-R, front/hood, side/cloak-L, side/cloak-R, side/stub-L}.png` → `export/thief/images/<same path>`
- cyan: `cyan/images/mouth-grin.png`, `mouth-grin-side.png` → `export/cyan/images/`. The alpha is identical to v3 texel for texel, so only the colour changes.

## Instrument
`tools/rv.mjs` is gateotty's `render_r3v.mjs` (md5 ed0c2edf) copied, with three additions: a texel dump (top slot at alpha ≥ 26 and at alpha ≥ 4), a rest/idle texel visibility pass (exact 2 × 2 bilinear footprint × remaining transmittance), and `[skin, pid]` lists.
`tools/thief_metrics.py` and `vlib.py` are verbatim copies of gateotty's.
Scope: every p_ pose in the **export** json (241 thief poses), raw, 12 px per game px. Protected set: rest F/S/B plus the 34 idle-state frames that the proof timeline plays (37 poses).
Pipeline: `tools/run.sh`. It is assembled from the commands that were actually run in this session, but it has **not** been re-run end to end as a single script.

## What changed, per plate

| plate | defect | method | result (241 export poses) |
|---|---|---|---|
| side/stub-L | L1: shadow halo (43 components at α ≥ 16) plus a dense cast-shadow crescent under the arm (α 120–210) | The painted arm is the only fully opaque part. Kept: the α ≥ 250 teardrop (opened, largest component, holes filled) plus a 1-texel AA edge `min(src, 255·clip(1.5−d))`. RGB is untouched. | S_stub-L islands 9 → 0 poses. Fringe ring over white: −21.5 → −5.0 L*. Alpha mass beyond 1.5 texels: 136 983 → 0. |
| front/cloak-R | L1: a 1-texel edge spike at (28,180), the source of all 10 F_cloak-R α ≥ 64 islands, plus 1-px specks and a faint echo line | Every texel more than 2 texels from the main α ≥ 24 body is removed. A cross grey-opening is applied only within 6 texels of the located island texels. | islands 10 → 0 poses |
| front/cloak-L, front/hood, back/cloak | L1 (α ≥ 16 diag): hem specks and "echo" lines (α ≤ 21, 3–5 texels off the edge, a keying artefact) | same cleaning | α ≥ 16 islands 95 → 1 pose (1 hi-res px at α 16 on back/cloak, peak 0.1/255 at 1×) |
| side/cloak-L | L2: the hidden top-rear corner poking out behind the hood at wf8/wf9 | Monotone pull-in of ~1 game px (11 texels), only on texels hidden in rest and idle, 2 texels of guard | S_cloak-L runs 4 → 0 (seeds from pass 2 included) |
| side/cloak-R | N3: the rear hem edge at side stop f0 | the same pull-in | the 2 original runs → 0 |

## Gates (`gates.json`)
- **One component at α ≥ 16:** all 7 thief plates and both grins = 1. Before: 2 / 6 / 3 / 2 / 1 / 1 / 43. α ≥ 64 = 1 on every plate.
- **Sizes:** all unchanged. No RGB texel changed on any thief plate, and no alpha was raised.
- **Export, before → after:** α ≥ 64 island poses 19 → 0; α ≥ 128 0 → 0; α ≥ 16 95 → 1.
  - Cut runs: S_cloak-L 4 → 0 and S_cloak-R 2 → 1 (the 1 is new, see residuals). B_cloak 11 and F_cloak-R 1 are unchanged (blocked). The stub sleeve runs (24 / 1 / 2) are R2-inherited and were left alone.
  - Holes a128 unchanged. Ground, tip, eye, clip and canvas are identical on all 241 poses.
- **Arm metrics moved**, because the α ≥ 128 shadow crescent had been counted as arm:
  - A1 / C_near max: 2.25 → 2.08 px (still ≥ 2.0)
  - A8 exposed max: 12.85 → 10.5 px²
  - A6 min: 0.829 → 0.852
  - A7: the only pose under 3.0 is still the known graze pose 101dba8f6a54 (ruling R4, rigotty), at 0.5 / 0.25.
- **Protected identity** (premultiplied, 12×):
  - **Erosion alone (L2 / N3):** F and B rest byte-identical, all 34 idle frames identical, S rest 3 hi-res px at 1/255. IoU 1.0 at 16 / 64 / 128.
  - **The L1 cleaning changes the rests by design:**
    - F rest: 2 805 px; the removed spike is max 156/255 on 21 px; IoU a128 0.99996.
    - B rest: 1 619 px, max 14 (sub-16 echo lines); IoU 1.0.
    - S rest: 8 164 px, max 104, where the stub's shadow darkened the cloak; IoU 1.0 at every threshold.
- **Cyan:** smile, "o" and rest renders are byte-identical before and after. Only the grin frames change.

## Cyan grin (R2)
`tools/grin_v4b.py` reuses the v3 grin shape verbatim. Only the colouring changes:
- a dark rim (5,30,40) of 0.45 game px
- a darker interior, (8,40,51) → (14,52,63)
- an upper-teeth strip in the cyan's own eye white (236,239,242), 1.5 game px at the centre, tapered, inset 0.45 rig units
- a darker tongue, (22,74,86); v3's (52,140,150) sat close to the body and hid the lower half of the D

Four variants were compared at 1× on the board:

| variant | result |
|---|---|
| g1: dark D, no teeth | most dark area, but reads as an open, talking mouth |
| g2: teeth 1.8 rig | teeth turn grey at sub-px phase (6,6) |
| **g3: teeth 3.0 rig (chosen)** | teeth survive both phases, and it reads as a toothy grin |
| g4: g3 with no inset | top lip lost |

Contrast at 1× (5 sub-px phases, [min, max]; board lane cell; ΔL* against the same pose with the mouth hidden). Grin before → after:

| | front | side |
|---|---|---|
| L* span inside the mouth | 37–43 → **70–79** | 35–49 → **55–77** |
| brightest px minus body ring | +4…+10 → **+27…+35** | −2…+10 → **+12…+28** |
| darkest px minus body ring | −33…−34 → −43…−45 | −37…−39 → −42…−49 |

- Mean \|ΔL*\| goes from 19.1–20.1 to 21.1–23.2.
- The calm smile is unchanged: span 34–42, readable area 6 × 2 px.
- Board: `board/GRIN-1x-8x.png`.

## Residuals (not fixed, with reasons)
1. **B_cloak, 11 runs (back stop twins, N3):** the run texels are the collar's side edge. At rest they sit under the hood's AA fringe (median remaining transmittance 119/255), so any erosion changes the rest outline. This needs a fix at the pose level (rigotty: keep B_hood over the collar in the back stop (c) twins).
2. **F_cloak-R, 1 run (LA-F-R wf11, N3):** the collar corner is part of the idle look. Eroding it opened a gap at the hood junction in 28 idle frames (max 238/255, seen). The fix belongs at the pose level.
3. **NEW S_cloak-R run, 2.51 px, pose 6dd51b49b062** (turn f1 + walk wf1; shown in I-5 k58–59 and I-15 k49):
   - Removing the stub halo exposed the far cloak's own straight front edge, which the halo used to darken.
   - That edge shows in 7 side idle frames, so the rest+idle guard blocks an erosion. A rest-only erosion changed those idle frames by up to 255.
   - At 12× it reads as a normal cloak edge, not a chip.
   - Options: gate text (L2 "hidden at rest" → hidden in rest AND idle), or a near-arm key.
4. **Stub sleeve runs, 27** (F_stub-R 24, F_stub-L 1, B_stub-R 2): inherited from R2 and not in this brief. Their "hidden at rest" end is the hand, which hangs out in every idle frame. Eroding it re-shaped the hand in idle f0 (seen).

## Rejected tries (all seen, not only measured)
- **Erosion by distance to any α < 128 texel:** it tunnelled behind rest-visible edge texels and made slits (back/cloak, front/cloak-R, side/cloak-R). It was replaced by a monotone pull-in on the hole-filled body.
- **Visibility with a 4 × 4 footprint:** too wide. It marked every edge texel next to an uncovered exterior as shown.
- **"1/255 far-away diffs" blamed on mesh mip filtering:** wrong. They came from my own final α ≥ 16 cap on specks (see the lesson in the run log).
- **Stub-L core α ≥ 128:** kept the dense shadow crescent (seen in `R3B-PLATES-ALONE`).

## Boards
- `board/R3B-PLATES.png`: before and after at 1×, 3× and a native 12× crop, per defect and residual, plus the F / S / B rests.
- `board/R3B-PLATES-ALONE.png`: each changed plate alone, before / after / alpha lowered.
- `board/GRIN-1x-8x.png`
