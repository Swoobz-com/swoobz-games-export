# THIEF cutout parts: gates (plateotty, 2026-09-24)

All numbers were measured on the SHIPPED PNGs (`images/<view>/*.png`), placed on the plate canvas by
`parts.json` → `bbox_plate_px`. Re-run with `python cut_thief_parts.py && python gates_thief_parts.py`.
The raw numbers are in `gates.json`.

Views: front, left, back. `right` = the left files mirrored. `right_512.png` is a pixel-exact mirror of
`left_512.png` (max diff 0), so no asymmetry exists to cut. The L/R names swap in the right view (see `parts.json` → `naming`).

## Verdict

| gate | result |
|---|---|
| G1 reassembly, alpha IoU ≥ 0.995 | **PASS**: 1.0000 in all 4 views (IoU at a≥128: 0.9999–1.0000); alpha max diff 0 |
| G1 reassembly, RGB | **PASS** in the interior: max 1.12, mean ≤ 0.045 (8-bit rounding). Only the rim changes, on purpose (despill, below). |
| G2 headroom, no interior hole | **PARTIAL**: no hole in the front, left or right views. The back has pinholes of ≤ 5 px per component (≤ 9 px per pose). |
| G2 headroom, floor line | **RESIDUAL**: 1–3 px tall slivers along the hem's soft floor edge in the front cloak poses (27–55 px per single pose, 84 px in the combined pose) |
| G2b fill seams: hue and luminance vs the plate's local contrast | **PASS**: 12 of 12 fills |
| G3 game-size read | delivered in `contact-45px.png`. **FINDING:** the plates match the approved look, but the live walk sheet does not (see G3) |
| G4 budget | $0.45 of the $10 cap (`COSTS.md`) |

## G1 · Reassembly (rest pose vs the source plate)

| view | alpha IoU a>0 | IoU a≥128 | alpha max Δ | interior RGB max / mean | vs despilled plate max / mean | rim band px / silhouette px |
|---|---|---|---|---|---|---|
| front | 1.0000 | 0.9999 | 0 | 0.84 / 0.045 | 1.00 / 0.133 | 16 886 / 151 446 |
| left  | 1.0000 | 1.0000 | 0 | 1.12 / 0.028 | 1.61 / 0.131 | 16 691 / 134 866 |
| back  | 1.0000 | 0.9999 | 0 | 0.00 / 0.000 | 1.00 / 0.088 | 16 391 / 150 412 |
| right | 1.0000 | 1.0000 | 0 | 0.84 / 0.028 | 1.75 / 0.131 | 16 691 / 134 866 |

**Rim despill (a source defect, reported rather than hidden).** The plates were keyed off pure green (0,250,0), which is the
background of `turnaround_raw_1024.png`. Their outer 3 px and soft-alpha px carry green-yellow spill. The parts ship that
band with the chroma of the nearest pixel ≥ 5 px inside it, L* capped at that pixel's value + 8, and alpha untouched.
The whole-silhouette "RGB vs source max 255 / mean 6.6–7.5" comes only from this band. It is dominated by near-zero-alpha
source px whose stored RGB is arbitrary. 4.4–5.1 % of silhouette px move more than 2 L*, all of them in the band.

| view | source rim hue (median) | shipped rim hue | interior hue |
|---|---|---|---|
| front | 95.5° | 64.1° | 59.3° |
| left / right | 99.3° | 63.7° | 56.2° |
| back | 89.8° | 61.6° | 56.0° |

Transparent px are bleed-filled with the nearest opaque colour, so bilinear filtering pulls in no green halo. Halo check
over dark and light: `contact-rest.png`, columns 5–6.

## G2 · Motion headroom (`contact-headroom.png`)

Poses: each cloak half ±15°, each stub ±30°, hood ±10° (the visor and its clip ride along), and the visor ±3 px in x and
in y. Two further poses combine everything: COMBINED and COMBINED-mirror. The combined poses are harsher than the brief
asks.

Instruments (on the posed composite):
- **interior hole**: a px with alpha < 0.5 enclosed by the silhouette, with no transparent rest px within 10 px below it.
- **floor-line hole**: the same test, but with the rest pose transparent within 10 px below.
- **crack**: a gap ≤ 4 px wide that a radius-2 closing fills and that the rest pose does not have. This is a silhouette
  notch, open to the outside.
- **hairline**: a px ≥ 5 px inside all coverage that was opaque at rest and is now 0.02–0.98 alpha.

Each cell reads interior holes (largest component) / floor px / cracks (largest component) / hairline px.

| pose | front | left | back | right |
|---|---|---|---|---|
| cloak-L +15 | 1(1) / 55 / 78(45) / 35 | 0 / 0 / 48(21) / 8 | 0 / 0 / 16(2) / 2 | 0 / 0 / 22(3) / 0 |
| cloak-L −15 | 0 / 55 / 28(6) / 9 | 0 / 0 / 234(204) / 13 | 9(5) / 0 / 49(19) / 13 | 0 / 0 / 238(199) / 0 |
| cloak-R +15 | 3(3) / 29 / 22(2) / 7 | 0 / 0 / 244(200) / 0 | 7(5) / 0 / 38(20) / 8 | 0 / 0 / 234(204) / 14 |
| cloak-R −15 | 5(5) / 27 / 30(12) / 23 | 0 / 0 / 18(3) / 0 | 0 / 2 / 19(3) / 81 | 0 / 0 / 52(20) / 8 |
| stub-L +30 | 0 / 0 / 5(3) / 6 | 0 / 0 / 0 / 0 | 2(2) / 0 / 17(9) / 0 | n/a |
| stub-L −30 | 0 / 0 / 37(13) / 0 | 0 / 0 / 0 / 0 | 0 / 0 / 2(1) / 7 | n/a |
| stub-R +30 | 0 / 0 / 24(11) / 0 | n/a | 0 / 0 / 6(4) / 12 | 0 / 0 / 0 / 0 |
| stub-R −30 | 0 / 0 / 1(1) / 15 | n/a | 8(5) / 0 / 21(10) / 1 | 0 / 0 / 0 / 0 |
| hood +10 | 0 / 0 / 50(5) / 74 | 0 / 0 / 35(3) / 152 | 1(1) / 0 / 42(4) / 50 | 0 / 0 / 55(17) / 96 |
| hood −10 | 0 / 0 / 60(13) / 94 | 0 / 0 / 66(17) / 95 | 1(1) / 0 / 44(6) / 55 | 0 / 0 / 35(3) / 156 |
| visor ±3 x/y (4 poses) | all 0 | all 0 | no visor | all 0 |
| COMBINED | 0 / 84 / 109(9) / 146 | 0 / 1 / 77(17) / 184 | 2(1) / 0 / 129(30) / 63 | 0 / 0 / 73(7) / 188 |
| COMBINED-mirror | 0 / 82 / 142(12) / 94 | 0 / 0 / 74(5) / 181 | 7(5) / 0 / 101(30) / 173 | 0 / 1 / 69(17) / 186 |

What the numbers are, from looking at every tile at 2–5× (defects marked green / yellow / cyan):
- **Front / left / right: no interior hole at the stated angles.** A cloak half swinging out reveals the dark body and the
  plate's cream base glow. Swinging in, it tucks under the other half or leaves the silhouette. Stubs swing with no gap:
  the socket reaches 32 px under the cloak (to the body edge), plus a cap above the joint.
- **Back pinholes (≤ 5 px per component):** where hood, cloak and stub rims meet near the pivots. At the 90 px rig
  (scale 0.178) they are ≤ 0.9 px.
- **Floor-line slivers (front):** the hem's soft floor edge is 5–9 px of partial alpha, owned by the flap. When the flap
  swings, the body's opaque bottom is 1–3 px higher, and the neighbouring rim closes the sliver. They cannot be removed
  without breaking the exact rest composite. Two px layers stacked on the same soft rim raise its alpha. At rig scale they
  are ≤ 0.5 px.
- **Side cracks of 200 px (cloak-L −15 / cloak-R +15):** a wedge opens between the near and the far cloak half at the front
  collar when the halves separate. It is open to the outside, not a hole. Up to about 8° the wedge is under 3 px. Rig note:
  keep the side halves' separation at 8° or less, or hinge them at the front collar.
- **Hairlines (74–188 px):** the hood's and the cloaks' own soft rim (the plates' 4 px anti-aliased edge) passing over a
  moved neighbour's rim. They are 1 px wide and invisible at 2× on the contact. Reported, not fixed.

**Outline contrast of the moved part (informational, not a pass/fail).** The table reports dL* p90 across the moved part's
edge next to the plate's own local contrast (dL* over 4 px within 16 px of that edge). A rigid part always shows its own
outline: the lit hood rim over a shadowed cloak (11–21 vs 8.3–8.4), and orange cloth over the dark body in the front (16–31
vs 19–20).
- **Flag for animotty / the user:** in the back view, a half that swings inward reveals the dark body at the outer hem
  (31.6 vs 3.4). If that reads as a black gap, key the back halves outward only (the 80 px overlap covers outward swings to
  15°) or cap inward swings at 5°.

## G2b · Fill seams: hue AND luminance continuity vs the plate's own local contrast

Instrument: 2 px bands on each side of every fill/plate seam inside a layer, split into 12 px tiles. The same instrument
runs 4 px further into the plate as the control.

| view · layer | fill | seam dL* p90 | plate dL* p90 | seam dhue p90 | plate dhue p90 | fill mean Lab | plate band mean Lab |
|---|---|---|---|---|---|---|---|
| front body | fal E1 body + Lab offset + harmonic neck | 8.25 | 9.42 | 6.6° | 27.2° | 9.5 / 8.2 / 8.2 | 20.8 / 13.4 / 22.4 |
| front cloak-L | reflection under the hood | 1.18 | 14.82 | 0.3° | 6.3° | 45.7 / 27.9 / 40.6 | 36.3 / 29.3 / 37.3 |
| front cloak-R | reflection under the hood | 0.40 | 7.43 | 0.4° | 2.5° | 48.0 / 27.7 / 41.9 | 38.7 / 30.3 / 38.6 |
| front hood | face under the visor (harmonic) | 0.77 | 3.83 | 1.6° | 6.6° | 23.1 / −17.2 / 5.9 | 22.0 / −16.1 / 6.0 |
| front stub-L / R | socket (reflection + harmonic cap) | 0.85 / 0.82 | 3.78 / 5.18 | 0.4° / 0.6° | 4.4° / 1.7° | – | – |
| left cloak-L | E2b graft under the stub + reflection | 0.58 | 5.45 | 0.7° | 2.3° | 46.0 / 28.5 / 40.1 | 41.8 / 30.3 / 39.2 |
| left hood | face under the visor (harmonic) | 12.48 | 33.29 | 4.9° | 33.8° | 40.3 / −20.6 / 5.6 | 47.5 / −12.9 / 11.9 |
| back cloak-L / R | real overlap + reflection | 0.42 / 0.56 | 3.33 / 2.08 | 0.4° / 0.5° | 1.6° / 1.9° | – | – |
| back stub-L / R | socket | 1.20 / 0.72 | 4.61 / 5.91 | 0.3° / 0.4° | 2.6° / 2.2° | – | – |

No fill is pale grey or takes a wrong neighbour's colour.
- The body is near-black and warm (L* 9.5), the same as the visible core (L* 7–9, a* 2–5, b* 8–9). Its plate band reads
  warmer only because it includes the lapel shadow.
- **A defect this gate could not see, now fixed:** the first body pass carried a saturated orange-red neck and orange
  speculars. The mask had taken the edit's shadowed hood rims, and a multiplicative gain had tinted neutral highlights. It
  passed G2b anyway, because a seam gate only compares a fill with its immediate neighbour. It was caught by viewing the
  layer alone, and fixed with a dark, low-chroma mask plus an additive Lab offset.
- **Side graft ghost:** L* of the graft minus a harmonic surface from its ring, min / max / p5 = −1.06 / +3.05 / −0.17.
  E2 read −1.94 and showed a visible cast-shadow crescent once the stub moved. The fix: the graft reaches 14 px below the
  nub, where the shadow ends at y ≈ 445, and it uses E2b.

## G3 · Game-size read (`contact-45px.png`)

The rest pose at 45 px figure height, next to the live walk frame 0 at the same height. The pairs are front↔D, left↔R,
back↔U and right↔L. The left plate faces screen-right: the visor sits +22 px right in walk_R and −23.5 px in walk_L.

| view | ours: cloak L* median / p95 | approved front 256 | live walk frame | ours: px > L*85 | live: px > L*85 | visor area / figure: ours vs live |
|---|---|---|---|---|---|---|
| front | 49.5 / 60.8 | 49.2 / 60.1 | 68.4 / 83.6 | 3.8 % | 35.9 % | 4.9 % vs 11.2 % |
| left | 48.7 / 57.8 | – | 73.7 / 83.4 | 0.7 % | 23.3 % | 1.3 % vs 2.7 % |
| back | 48.2 / 53.5 | – | 66.6 / 83.8 | 0 % | 36.1 % | – |

**Finding.** The parts reproduce the approved look (`front_approved_256.png`) within 0.3 L*: matte clay, a black face,
eyes plus a smile. The live walk sheets are the trellis GLB with the post applied: +19 L*, a third of the px blown,
big cyan eye blobs and no smile, and a pointed hood tip in the side view. So the plate and the live sheet are not "the
same model, same light".
- **Decision for the user:** ship the Spine thief in the approved clay look, or grade the parts toward the live sheet.
  The grade would be a lift of about 1.4 and would put the visor at the ceiling (see below).
- The silhouette read at 45 px holds either way: hood tip, stubs and hem are all distinct.

## Visor level

- **Baked level:** the visor ships at the plate's own level (rig tint 1.0). The plate is a single painted frame, so no
  pulse is baked in.
- **Live pulse:** on the walk sheets the visor's emissive energy runs 0.90–1.07 × its mean (D 0.92–1.06, L 0.90–1.07,
  R 0.91–1.08). Drive the pulse as slot alpha/scale inside that band, on a loop that closes on the walk cycle.
- **Headroom:** the core colour is (181,241,228) front and (217,248,232) side. The brightest channel has 7–14 levels
  left, so a pulse above 1.0 must be scale or an extra additive layer, not a colour tint.
- **What the visor carries:** the near halo only (16 px front, 12 px side). The broad teal light the eyes cast over the
  whole face stays static on the face: front ring a* −15.8 at 16 px vs −10.4 at 26 px.
- **Clip:** `visor_clip_polygon_plate_px` is the face outline plus 2 px. Use it as a Spine clipping attachment so a shifted
  visor never draws on the hood fabric.

## Known residuals (for rigotty / gateotty)
1. Front floor-line slivers of 1–3 px under a swinging hem (≤ 0.5 rig px).
2. Back pinholes of ≤ 5 px at the rim junctions (≤ 0.9 rig px).
3. Side near/far wedge at the collar above about 8° of separation.
4. Back: a lifted half shows a second hem line (the overlap is the plate's own cloth, hem included), and an inward swing shows
   the dark body at the outer hem.
5. Side view: the far stub does not exist in the plate and was not invented. `absent.stub-R` (left view) and
   `absent.stub-L` (right view) say so.
6. The bible's idle-break B (stub raised above the shoulder line) needs about 90° or more of stub rotation. That is beyond the
   ±30° these plates were gated for. The socket would show at that angle, so re-gate it before keying it.
