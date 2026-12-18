# QA-art r2 (plateotty, 2026-09-23) - measured on the shipped r2 files; montage r2/qa_montage_r2.png (viewed)

## Barrel bronze (r2/barrel/barrel_bronze_numbers.json)
| gun | dE00 quantile vs d14 (pooled / own) | mean-colour vs d14 | vs stone #746667 | vs real stone ring | vs carriage wood | d14's own barrel vs stone |
|---|---|---|---|---|---|---|
| bl | 5.36 / 5.35 | 3.98 | 15.75 | 16.07 | 6.3 (d14: 9.4) | 14.51 |
| br | 5.07 / 6.46 | 3.76 | 15.82 | 15.51 | 8.8 (d14: 11.4) | 11.23 |
Both gates PASS (<= 8, >= 15). Conflict: d14's own barrel fails >= 15, so passing needs chroma x1.45 over d14, which moves the barrel toward the carriage wood.

## FX keying (r2/qa/numbers_fx_r2.json, r2/qa/fx_key_light_dark.png)
Every muzzle and hit plate: green spill 0.0 %, 0 green-cast edge px over black and over white, whiteout px 0, max channel 243. Partial-alpha band 1.2-2.7 px per outline px (painted soft edges and glow, not fringe).
Muzzle fill 4.3 / 34.3 / 36.7 %; flame extent F0 91 px, F1 185 px = 2.03x (F0 scaled x0.58); F1 flame starts 53 px ahead of the mouth, inside its puff. Hit fire share 71 / 66 / 2 % of the body.

## G-FIRE-v2 self-check (r2/qa/gfire_v2_numbers.json, flat raft rgb(162,131,91) cell, water ring)
K = attachment size in cells at rig scale 1.0. Per frame a / b / c / d (percent):
- desktop 88 px, K 1.0: f0 22.3/62.6/10.6/0; f1 26.4/51.0/7.6/0; f2 32.5/50.8/9.6/0; f3-f5 (smoke) a 42.6-58.1, b ~1; clear at 292 ms 100 % -> FAIL (a)
- desktop 88 px, K 1.4: f0 43.6/62.2/20.8/0; f1 52.9/51.4/15.2/0; f2 64.9/51.9/17.4/0; f3-f5 a 83-109, b ~1; e 100 % -> PASS (f1+f2 = 83 ms)
- phone 60 px, K 1.4: f1 50.5/50.8/13.9/0; f2 61.7/50.9/16.4/0 -> PASS; K 1.3 fails on phone
- control #F58220 disc 60 %: a 27.4, b 100, c 0.0 (dL* +9.4) -> FAILS (c) as required
Margin note: (b) passes by 0.8-1.9 points only.

## De-shadow (r2/patch/deshadow_numbers.json)
| gun | outer seam dL / dE00 mean (p90) | rest stack vs round-1 rest, dE00 mean / p95 | revealed floor dL* vs local band at peak recoil, r1 -> r2 |
|---|---|---|---|
| bl | 4.81 / 4.89 (14.1) PASS | 2.60 / 6.98 | +3.57 -> +7.32 |
| br | 4.18 / 3.99 (11.7) PASS | 2.80 / 7.91 | +1.48 -> +4.79 |
The proxy for "dL* <= 3" FAILS in the positive direction: the floor the cart leaves is LIGHTER than its band (the edit's clean floor vs d14's AO). The dark stale patch is gone (qa/deshadow_*.png).

## Phone (r2/phone/phone_layout_r2.json)
0.30: 162x151.8 CSS at (-16.48, 790.65), right edge 35.3 % vw, top 86.4 % vh, muzzle (18.3 %, 89.0 %), aim -49.6 deg. 0.24: right 27.5 %, top 89.7 %, muzzle (13.8 %, 91.8 %).

## Revealed-floor L* fix (artotty R2 residual 4, 2026-09-23, $0; r2/patch/lfix_r2.py, r2/patch/lfix_numbers.json)
Originals kept in r2/patch/pre-l-fix/. Same names, sizes (bl 282x257, br 281x255), offsets and alpha; only RGB inside the carriage footprint changed (2 px footprint rim untouched). Method: a smooth log-RGB tone field, anchored on the local band around the revealed floor at 34 and 38.9 px recoil (carriage, shadow, barrel and occluder px excluded), plus the least scalar darkening k that puts the worst reading at +2. k = -0.094 bl / -0.072 br.
| gun | revealed floor dL* vs local band, 34 px (metric of record): before -> after | 38.9 px | barrel px excluded 34 / 38.9 | outer seam dL / dE00 mean | rest composite change | md5 before -> after |
|---|---|---|---|---|---|---|
| bl | +7.32 -> +0.15 | +8.83 -> +0.97 | +0.30 / +1.99 | 4.81 / 4.89 PASS (unchanged) | 0 px (max 0.0) | fb0e418b... -> f855988ba4f3ebee8ffe74320e8f970b |
| br | +4.79 -> -0.03 | +4.37 -> -1.03 | +1.99 / +1.62 | 4.18 / 3.99 PASS (unchanged) | 0 px (max 0.0) | 673a832c... -> 2bc54278eacb59c646af86d38f532ea8 |
Lighter-floor gate (|dL*| <= 3 on all four readings): PASS both. The far-neighbour reading (the d14 floor 25 px outside the whole patch, S < 60) is +12.1 bl / +16.2 br. It was already +14.7 / +16.8 in r1, and that ring is mostly the shaded parapet foot, not floor, so it is not the gate.
Viewed (1x and 3.5x, rest vs recoil): br blends. On bl the revealed strip under the muzzle is now a mid-grey floor graded into the parapet-foot shade. At 3.5x the moving shadow_bl front lobe shows its ragged top edge more clearly over the darker floor. That is a property of the shadow layer, which was not touched. Two rejected passes (uniform gain; field anchored on the rest ring + k -0.28) met the numbers but left a dark footprint-shaped ghost.


## v2fix: gateotty VERIFY-gateotty-v2 backlog items 1, 3, 4 (plateotty, 2026-09-23, $0, no generation)
All originals are in r2/pre-v2fix/. Names, sizes, offsets and alpha extents are unchanged; the barrel only loses stray alpha. Scripts are in r2/v2fix/: fix_floor_v2.py, fix_shadow_v2.py, fix_barrel_flecks_v2.py, qa_seam.py and montage_v2fix.py. instr/ holds gateotty's own rast2/floor2/shadow_top/colour_fringe with the paths re-pointed to these plates and nothing else changed. seamD.py, qa_rest.py and the look_*.py scripts are mine. Montage: r2/v2fix/qa_montage_v2fix.png (viewed).
Instrument check: with PLATESET=pre, the copied floor2.py reproduces gateotty's numbers_floor2.json exactly (C +6.46 / +13.08 / +11.51).

| plate | md5 before -> after | change |
|---|---|---|
| patch/basepatch_r2_bl.png | f855988ba4f3ebee8ffe74320e8f970b -> f3116b8476c5f7806cd6b18799a5599a | rebuilt from pre-l-fix (removes lfix's ragged footprint-shaped darkening), then -5 L* inside the rest-covered footprint, 6 px smoothstep ramp |
| patch/basepatch_r2_br.png | 2bc54278eacb59c646af86d38f532ea8 -> 8a9b870142b88c5304f571fb0019a1fd | same |
| phone/bastion_bl_r2.png | 6b9e2f551d4ed70f55b611ac42739964 -> 3f46bd8077c9ed3f23dedf50e19cf653 | -5 L* inside the rest-covered footprint, 6 px ramp (first floor fix on phone) |
| patch/shadow_bl.png | 9e1694723d3ed5d9ff05ce86085be320 -> 3ab7dddd4c6e39d3e78fd6e7ebea221b | TOP edge feathered: support smoothed (sigma 8), 12 px smoothstep alpha ramp, sigma-5 edge blur; bottom contact shadow kept (30 px blend at the centroid row); RGB constant 0,0,26 |
| patch/shadow_br.png | 94e1ed74f60685b8a2c4ef0a783255ca -> fa29a92882f0ebb153dfdfc31eeeaca3 | same, RGB 0,0,17 |
| barrel/barrel_bl_alt_d14exact.png | 45625db6e171b3274f7658b0dd2538c7 -> d66a0a415799e2d944df5e2bb70dd7d7 | 4 flecks (88/28/27/24 px) and their faint halos cleared (646 px of alpha); RGB and body alpha untouched |

Numbers are measured on the displayed composite from gateotty's rasteriser, with the shipped atlas regions swapped for these plates:
- Floor under recoil, seam reading D. Unshadowed revealed px vs the neighbours they meet (4 px strip inside vs 4 px outside the revealed zone), fire+80/120/160/200:
  - bl: +2.89 / +2.83 / +2.37 / -2.92
  - br: -0.79 / -0.00 / +0.56 / -0.99
  - phone: +2.87 / +0.75 / +0.62 / -0.59
  - All are within ±3. With the old plates (lfix + old shadow) bl was -0.33 / -1.25 / +3.02 / -3.95.
- **gateotty reading C: still FAIL.**
  - bl: +15.74 / +10.89 / +11.79 / +6.01
  - br: +16.53 / +13.38 / +10.83 / +7.65
  - phone: +7.68 / +4.04 / +6.35 / +4.41
  - Reading B at +80: +9.72 / +7.92 / +2.90.
- Why C cannot be met without painting a ghost:
  - C's unshadowed ring is the parapet-foot shade: L* 39.1 bl at +80. The lit floor 12 px from the same revealed px is L* 47.1, and the lit d14 floor just outside the basepatch is about 68. That d14 floor is excluded from C because of bp > 0.98.
  - The revealed px lie inside the rest footprint. The floor just outside that footprint cannot change, because the rest composite must stay at 0 px. So any darkening that moves C shows up as a step along the footprint edge.
  - Probe: uniform -15 L* gives bl C +8.2 / +4.2 / +11.1 / +4.0. Uniform -25 gives bl C +0.7 / -2.4 / +10.3 / +1.9, with seam D down to -6.6, local reading -8 to -12, and phone C overshooting to -9.3. The +160 frame stays at +10, because those px sit in the ramp.
  - The lfix plate reached C +6.5 exactly this way: its baked darkening is the ragged dark patch gateotty's own LOOK reported.
  - A harmonic tone-fill variant (MODE=harmonic, rejected) left a hook-shaped dark blob that follows the footprint edge.
  - Ruling needed: the gate owner defines the floor band (gateotty already lists "floor band must be defined" as a gate-text defect).
- LOOK at fire+80: the dark ragged patch between barrel and right parapet (bl), and its twins on br and phone, are gone. The tiles run continuously under the recoiled carriage.
- Shadow top edge (shadow_top.py): exposed top hard px 53 -> 0 (bl rest), 47 -> 0 (bl peak), 38 -> 0 / 29 -> 0 (br).
  - All exposed hard px: bl 194 -> 133, br 218 -> 178 (rest). The rest are bottom and side contact edges, kept on purpose.
  - Ragged deviation of the exposed top, RMS / max: bl 2.08 / 5.78 -> 1.95 / 6.37; br 2.17 / 5.69 -> 2.34 / 5.41. The max is not ≤ 2: what remains is the lobed shape itself (a few red px at the turns, v2fix/instr/out_cur/look_shadow_dev.png).
- Barrel: components (alpha > 0.5) 5 -> 1, and (alpha > 0) 5 -> 1.
  - Body vs wood ΔE00 8.73 (unchanged, margin 0.23); vs stone 11.50 / 11.59; vs d14 barrel 12.70 (unchanged).
  - Light fringe p99 +29.6 -> +17.6 (bl) and +29.4 -> +18.3 (phone). Light-fringe px 3.3 % -> 0.84 %. The flecks were the light fringe. Viewed over light and dark.
- Seams (patch_gun_d14.seam_stats, same method as deshadow_r2 and lfix_r2): outer seam ΔL / ΔE00 mean bl 5.08 / 5.16 and br 4.32 / 4.18. Both PASS (≤ 6 / ≤ 8); pre-l-fix gave 4.94 / 5.06 and 4.19 / 4.08.
- Rest composite (8-bit, pre-v2fix vs shipped, one layer swapped at a time):
  - Floor plates: 0 px on bl, br and phone.
  - Shadow: 3583 / 2778 / 3784 px changed (max 37 / 31 / 47 of 255), top edge only, by design.
  - Barrel: 454 (bl) / 649 (phone) px, the removed flecks.
  - Registration is unchanged: carriage and occluder are untouched, so the shift is still (0,0).
- Fringes: shadow RGB is constant and bleed-filled, so it cannot fringe. Barrel as above.
- Finding, not fixed (outside this brief): on phone at rest the occluder's jagged top cuts a pale serrated wedge over the front wheel (v2fix/instr/out_cur/bottom_look.png). It is the occluder or seat geometry, not a floor plate.

## v2fix2 (plateotty, 2026-09-23): RULING-GUNS "Floor gate v2" (FINAL), $0, no generation
Scripts and numbers are in r2/v2fix2/. Originals were copied to r2/pre-v2fix2/ before any change. Montage r2/qa_montage_v2fix2.png (viewed):
- row A: phone at device scale;
- row B: phone at native 2x;
- row C: floor fix, before and after.

### (2) Phone front-parapet occluder: NEW r2/phone/occluder_phone.png (52f51379d2d9f8748001f97aed8c8f47)
- Cause: the phone rig reused occluder_bl, which was cut for the unrotated gun.
  - Its front piece is a trapezoid on the stone's top face, with a straight diagonal lower cut.
  - At rest it covered 297 px of the -15 deg wheel: the pale wedge.
  - At fire+80 it floated as a slab, and the wheel below it was drawn in front of the stone's front face (viewed: v2fix2/look3_cur.png, look4_final.png).
- Cut (cut_occluder_phone.py):
  - Front piece = the whole painted front block.
    - Outline traced on bastion_bl_r2 as per-column and per-row L* midpoint crossings (top 110 px, left 24, right 30).
    - Smoothed along the arc (sigma 3 px) and rasterised at 4x.
  - Subtracted: the rotated rest footprint of carriage + barrel (coverage >= 0.5/255), dilated 2 px.
    - The notch is taken per column, closed over 15 px and smoothed (sigma 2).
    - The literal footprint shape left a stone spike in the V between the carriage corner and the wheel. It read as a new sawtooth when the wheel recoiled through it (look5_new.png), so it was rejected.
  - RGB = bastion px, so the plate is invisible wherever no gun layer lies under it.
  - Right piece = occluder_bl's right component, with the same footprint subtraction (3 px of it touched the upper wheel).
  - Two 1-px stray specks from occluder_bl were dropped.
- Placement:
  - bastion-local (114, 201), 265x164, static, not rotated.
  - Same slot and draw order as occluder_bl.
  - Written into phone_layout_r2.json (old entries kept; layout md5 db79439ed0f41dfc5135e937116b2c17).
  - occluder_bl.png is untouched and still serves desktop.
- Gates (qa_occluder_phone.py; phone rest, normal and turbo quads, with the new plate in the occluder slot):
  - Rest: occluder px over gun px = **0** (today: 297).
  - Top-edge ragged RMS, visible part, per column, SG 15 px: **0.13 px** (p99 0.48, max 0.61).
    - Right piece: 0.54.
    - Today's front piece: 0.22. Its defect was position, not raggedness.
    - Must-fail controls: +-2 px jitter 1.41 and +-3 px jitter 1.86, both FAIL.
    - An arc-length version of this instrument failed to fail its controls and was replaced.
  - AA band: 0.89 px.
  - Painted-edge fidelity outside the scoop: mean 0.21 px, max 1.44.
  - Recoil, rear wheel (hub_rear disc, r 24):
    - Every wheel px entering the block outside the scoop is hidden in every normal and turbo frame (min 1.00).
    - Up to 497 wheel px show through the scoop at the peak (fire+80 normal, fire+40 turbo).
    - The scoop is the price of "0 px over the wheel at rest": the rest wheel already dips about 12 px below the painted edge.
    - Viewed at device scale: the wheel sinks behind a sloped parapet top. No slab, no sawtooth.
  - Dead (extension) edges: >= 22 px from any gun px in any frame.
  - Rest composite vs today: 999 px changed.
    - 443 px are the wedge.
    - 556 px lie outside the wedge (max 144/255). They are the moving shadow, which today paints the parapet's top face at rest. The new plate covers the whole block, so the floor shadow no longer lands on the stone.
    - Viewed (look6_rest_diff.png): the stone reads clean and the carriage still sits on it. Say so if that contact shade on the parapet should stay.

### (1) Floor gate v2 on bl / br / phone, every dumped frame fire-1.7 ... +248.3 (31 frames, 8.33 ms)
- Instrument (floor_gate_v2.py; the docstring holds the definitions):
  - Band = open floor 4-16 px outside the rest footprint, all layers on.
    - Excluded: occluder > 0, shadow > 0.1, and px more than 8 L* below the band median.
  - Revealed floor = footprint px uncovered this frame, with shadow <= 0.1.
    - **The same dark rule is applied to the revealed floor, on the static plate's L*.**
    - Why: look8_dark_fire80.png showed that the naive readings (-6 to -21) come from tile grout lines (L* about 30) and parapet-foot AO. The band drops those; the revealed zone did not.
    - Share of revealed px dropped by the rule: <= 0.54. The naive readings stay in the json.
  - Step D = 4 px strip of revealed floor vs the adjacent lit open floor.
- Before the fix (numbers_floor_gate_v2_prefix.json):
  - mean dL: bl -8.1 ... -0.7, br -6.1 ... 0, phone -8.5 ... -1.2.
  - It FAILED on sizeable frames too (bl -5.4 at +31.7, br -4.3 at +40): the revealed floor reads darker than the lit band.
- Fix (fix_floor_v2b.py): L* lift on the static plate.
  - Shape: the smoothed per-px residual map (resid_map.py).
  - Mask: only px where the rest gun AND the plate are both alpha 255, with a 3 px smoothstep ramp.
  - Soft cap: 5 L*.
  - k = the least gain that meets all of these:
    - every frame with >= 300 revealed-floor px has mean >= -3;
    - step within +-3;
    - no frame above +3.
  - Rejected on sight:
    - Uncapped: 10 L* peak, and a pale fleck at the parapet foot on the overshoot.
    - A 1.5 px feather: a visible lift edge.
  - Result per gun:
    - bl: k 1.15, dL* max 4.96, mean 3.73 on 6565 px.
    - br: k 0.55, max 4.07, mean 2.49 on 6813 px.
    - phone: k 0.15, max 1.72, mean 0.66 on 6256 px.
  - Rest composite (rest_check.py):
    - **0 px changed** on bl, br and phone at 1:1.
    - At device scale (layers area-resampled separately: desktop 0.596, phone 0.788): <= 2/255 on 130 / 70 / 12 px.
- After (numbers_floor_gate_v2.json; shipped plates + occluder_phone):
  - Frames with >= 300 revealed-floor px (22 bl / 24 br / 24 phone): **PASS**.

    | gun | mean dL | step |
    |---|---|---|
    | bl | -2.97 ... +0.32 | -0.46 ... +1.77 |
    | br | -2.98 ... +0.41 | -1.67 ... +0.95 |
    | phone | -2.93 ... -1.21 | -1.63 ... -0.59 |

  - **Still FAIL: the thin frames.** The gun is within about 4 px of rest, and the revealed floor is a 1-4 px rim sliver of 26-198 px.

    | gun | frame | mean dL | step | px |
    |---|---|---|---|---|
    | bl | -1.7 | -4.72 | | |
    | bl | +165 | -5.64 | | 26 |
    | bl | +240 | -4.43 | -4.74 | |
    | bl | +248.3 | -7.84 | -7.98 | |
    | br | +165 | -6.12 | -6.09 | 36 |
    | br | +248.3 | -4.97 | -4.16 | |
    | phone | +6.7 | -4.83 | -3.03 | |
    | phone | +165 | -8.48 | | 30 |
    | phone | +248.3 | -6.62 | -5.12 | |

    - These px are the plate's painted contact line, inside the gun's alpha < 1 rim (0-1 px).
    - Lifting them would change the rest composite, which the ruling forbids.
    - Ruling needed: a minimum revealed area for the gate, or accept.
- Plates (same names, sizes, offsets and alpha):
  - basepatch_r2_bl f3116b84... -> e4a7a833ec6c32982b479b45117345a6
  - basepatch_r2_br 8a9b8701... -> 19b53cfd267ea195237b5c70b6d824dc
  - bastion_bl_r2 3f46bd80... -> d89c453b6b7c8276425b5340355b1125
