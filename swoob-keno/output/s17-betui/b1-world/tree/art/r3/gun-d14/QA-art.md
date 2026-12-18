# QA-art: art/r3/gun-d14 (numbers from qa/numbers_gun.json, qa/numbers_fx.json, geometry_d14.json; montage qa_montage.png)

All numbers were measured on the shipped files.

## Cuts (composited back onto d14: basepatch + carriage + occluder at rest)

| gate | bl | br | threshold | verdict |
|---|---|---|---|---|
| best integer shift of the carriage layer vs d14 (±3 px search) | (0, 0) | (0, 0) | 0 px | PASS |
| rest composite vs d14: px with ΔL>8 | 1493 | 1330 | report | all within 3 px of a layer edge |
| ΔL>8 px farther than 3 px from any layer edge | 0 | 0 | 0 | PASS |
| ΔL>2 px farther than 3 px from any layer edge | 40 | 20 | report | small; from the patch alpha ramp |
| partial-alpha band width (px / px of outline) | 0.70 | 0.71 | ≤1 px | PASS |
| stone-like px (S<0.30, L709>110), outer ring / interior | 0.77 % / 0.20 % | 0.15 % / 0.27 % | ring ≈ interior | PASS: no stone halo over light or over dark (qa/fringe_*.png) |
| mean S, outer ring vs interior | 0.594 vs 0.634 | 0.577 vs 0.586 | ring ≥ 0.9 × interior | PASS |
| body headroom: maxRGB mean / S | 140.1 / 0.626 | 129.1 / 0.582 | ≤148 / ≥0.45 | PASS (a carriage has no glow; reported for the record) |

## Base patch seam

Window: 3 px just inside the patch (alpha 1) vs 3 px just outside (floor, not occluder), 9x9 windows every 3rd contour px. Units are CIELAB L* and ΔE00.

| | bl | br | gate |
|---|---|---|---|
| ΔL mean / p90 | 3.73 / 8.38 | 2.44 / 5.13 | mean ≤ 6 → PASS |
| ΔE00 mean / p90 | 3.63 / 7.88 | 2.56 / 4.80 | mean ≤ 8 → PASS |
| control: same statistic on untouched d14, 10 px further out | 2.93 ΔL / 2.97 ΔE | 3.47 ΔL / 3.47 ΔE | the seam is at the level of the floor's own variation |
| texture: mean abs Laplacian, patch vs floor ring | 3.48 vs 5.92 | 3.84 vs 6.28 | report: about 60 % of the ring's detail. Softer, but slab joints are present, so it is not a blur patch |

The p90 values are above the mean gate, so a few windows along the seam are visibly different.

- Before the fix: the raw edit gave ΔL mean 14.0. The edit had removed the carriage's own painted contact shadow.
- The fix: a harmonic log-RGB gain field pinned to the floor ring, free at the occluder. It carries d14's shading in and keeps the edit's slab joints.

## Recoil

At −18 % L (39 px preview), qa/recoil_strip_*.png shows:
- floor revealed: 7385 px (bl) and 7510 px (br)
- the rear wheel passes behind the lower parapet (occluder)
- the completed front wheel shows no cut edge

What I see: the carriage rolls back onto flagstones that read as the same floor. On br, the old contact shadow stays on the floor as a faint darker patch to the right of where the carriage stood.

## FX

| plate | fill of canvas | fire hue 20-30°, S≥0.75 (% of body) | max L709 | alpha-255 core |
|---|---|---|---|---|
| fire_burst_0 | 51.3 % | 90.9 % | 171.6 | body |
| fire_burst_1 | 38.7 % (the centre is open on purpose) | 89.9 % | 171.6 | - |
| fire_core_add | 8.2 % of the burst area | additive (150,105,30) | - | - |
| muzzle_flash_0 / 1 / 2 | 31.1 / 41.4 / 14.1 % | 58.2 / 63.8 / 43.9 % | 213.8 / 213.8 / 142.2 | yes / yes / no |

**G-FIRE proxy** (desktop 88 px cell; burst at scale 1.25 plus the additive core over a flat host):

| host | lit ΔL>30 | fire-coloured of lit | whiteout |
|---|---|---|---|
| grey L60 | 73.7 % | 82.6 % | 0.67 % |
| grey L90 | 59.4 % | 84.9 % | 0.67 % |
| grey L120 | 30.7 % | 70.7 % | 0.67 % |
| grey L140 | 18.0 % | 50.1 % | 0.67 % |
| tan (196,160,112) | 3.9 % | 0 % | 0.67 % |

**This is a gate conflict, not a plate defect.** The brightest colour inside the fire window (hue 30°, S 0.75, V 1) has L709 172.8. On any host brighter than L≈143, no fire-coloured pixel can be "lit" by ΔL>30.
- The burst passes G-FIRE on hosts with L ≤ 120, such as a dark hull or water. I did not measure the real boat or cell.
- It cannot pass on a light tan raft tile.
- gateotty has to measure the real cell and re-define "lit", for example as burst alpha>0.5, or as |ΔL|>30 plus fire hue.

## Not done / residuals

- No painted barrel exists in d14. Mode B is generated, and its carriage axis is 3.9-6.2° off (an owner call).
- Phone: no painted gun is visible. `phone/bastion_*` is a placement proposal that nobody has seen in the game yet.
- The FX were not rendered inside the rig. rigotty and gateotty re-measure G-FIRE on the real cell.
