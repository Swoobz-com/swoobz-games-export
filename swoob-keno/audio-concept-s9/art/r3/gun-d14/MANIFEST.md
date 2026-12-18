# MANIFEST: art/r3/gun-d14 (plateotty, 2026-09-23)

Source of every cut: `art/r3/backdrop/desktop-d14.png` (2752x1536). The game ships this plate on desktop (`center / cover`) and on phone portrait (`50% 34% / cover`).
Units: backdrop px, y down. An "offset" is the top-left corner of a PNG in backdrop px. Nothing outside this folder was written. The backdrop is not replaced; the base plate is delivered as patches.

## 0. What d14 actually paints (read this first)

- d14 has two painted "cannons", both on the LOWER towers: `bl` (lower-left) and `br` (lower-right). Both are wooden truck carriages with empty trunnion notches. **There is no painted barrel**, so a barrel cannot be cut from d14.
- The upper tower mounts are empty.
- Both carriages face the board.
  - bl: axis -28.4° (image; up-right).
  - br: axis -151.8° (up-left).
  - On desktop 1440x900 each axis is about 10° off the line to the board centre (720,475), measured from the carriage front point.
- **Mode A (d14-only, no invented art):** the whole truck carriage is the recoiling layer. That is how a truck carriage really recoils.
- **Mode B (owner call):** a GENERATED iron barrel (`barrel/`) lies in the notches and recoils on its own.

## 1. Guns and visibility

Mapping: `.ground` is `inset:-8px`, so its box is (W+16)x(H+16) at (-8,-8), plus a ±6 px swell. Screen = offset + backdrop × scale.

| viewport | scale | offset | bl on-screen bbox | br on-screen bbox | visible |
|---|---|---|---|---|---|
| desktop 1440x900 | 0.59635 | (-100.58, -8) | (-23.7, 664.1)-(111.1, 786.3) | (1328.9, 664.7)-(1464.2, 786.3) | bl 82 %, br 82 % (outer edges fall off-screen) |
| phone 412x915 | 0.60612 | (-628.02, -8) | x -549.8 … -412.8 | x 824.8 … 962.4 | none |
| phone 393x852 | 0.5651 | (-581.08, -8) | x -508.2 … -380.5 | x 773.5 … 901.8 | none |
| phone 390x844 | 0.5599 | (-575.42, -8) | x -503.2 … -376.7 | x 766.7 … 893.8 | none |

On phone, only backdrop x ≈ 1028-1724 is on screen, and no painted gun is in that range.

**Phone proposal (d14 pixels only):** `phone/bastion_{bl,br}.png` are the lower-tower tops cut from the base-patched plate (carriage removed, water keyed).
- Pin each bastion to its screen corner: bl bottom-left, br bottom-right, keeping the current 1.5vh bottom offset.
- Suggested scale: about 0.30 on screen. The bastion is then about 162x152 CSS px and the carriage about 70 px.
- The rig draws the same carriage / occluder / barrel layers on the bastion at `offset − bastion rect origin`.
- The painted axis (-28.4°) is about 45° off the line from the bottom-left corner to the phone board centre. Either the shell arc absorbs it, or the group rotates by ≤15°. Designer call.

## 2. Files

Draw order, bottom to top: d14 (CSS) | `basepatch_<g>` | `carriage_<g>` | `barrel_<g>` (mode B) | `occluder_<g>` | muzzle and puff FX.

| file | size | offset | role |
|---|---|---|---|
| `carriage_bl.png` | 233x209 | (127, 1125) | recoil layer. Includes 584 px of front wheel completed from the rear wheel, hidden behind the block at rest. |
| `carriage_br.png` | 231x208 | (2395, 1126) | recoil layer. Includes 607 px of completed front wheel. |
| `occluder_bl.png` | 248x130 | (130, 1232) | static, ABOVE the carriage: the near parapet block and the lower parapet, limited to the recoil sweep. Alpha is unmixed on the 2 px occlusion band. |
| `occluder_br.png` | 247x126 | (2377, 1236) | same, for br |
| `basepatch_bl.png` | 238x214 | (124, 1122) | static, BELOW the carriage: floor that continues under it. Alpha 1 on carriage+2 px, 3 px ramp, 0 on the true occluder. |
| `basepatch_br.png` | 237x212 | (2392, 1123) | same, for br |
| `barrel/barrel_bl.png` | 220x185 | (144, 1101) | MODE B, generated barrel, recoil layer |
| `barrel/barrel_br.png` | 221x164 | (2390, 1101) | MODE B, generated barrel, recoil layer |
| `fx/fire_burst_0_{256,176,120}.png` | square | centre pivot | HIT burst for the contact frame, NORMAL blend. 176 = desktop 88 px cell @2x, 120 = phone 60 px cell @2x. Tongue tips touch the canvas edge, so at rig scale 1.0 the burst diameter is 1 cell. |
| `fx/fire_burst_1_{256,176,120}.png` | square | centre | burst at +60…150 ms: tongues curl, the centre opens (alpha 0.15 inside 0.3 R) so the flames ring the numeral. NORMAL. |
| `fx/fire_core_add_{256,176,120}.png` | square | centre | small ADDITIVE core. Radius 0.30 R (8 % of the burst area); adds (150,105,30) at alpha 1. |
| `fx/muzzle_flash_{0,1,2}.png` | 288x192 | pivot (20, 96) = muzzle mouth, +x = muzzle direction | 0: tight blast with a solid alpha-255 core. 1: widest fan (core alpha 255). 2: dispersing, no core. NORMAL blend. The lighter side is local −y (screen-up for both guns, matching d14's upper-right key). |
| `phone/bastion_{bl,br}.png` | 540x506 | rect (0,1030)-(540,1536) / (2212,1030)-(2752,1536) | phone corner sprites (proposal) |
| `geometry_d14.json` / `handoff_rigotty.json` / `barrel/barrel_meta.json` / `phone/bastion_meta.json` | | | all numbers below, machine-readable |
| `cut_gun_d14.py` → `patch_gun_d14.py` → `qa_gun_d14.py`, `barrel_d14.py`, `fx_d14.py`, `phone_bastion_d14.py`, `handoff_d14.py`, `montage_d14.py` | | | re-runnable in that order |
| `fill/`, `barrel/*edit*`, `qa/`, `qa_montage.png`, `QA-art.md`, `PACK-LOG.md` | | | evidence |

## 3. Pivots and axes (backdrop px)

| gun | mode A: M (front, trunnion line) | K (rear) | L | axis (image, muzzle dir) | trunnion mid | rear axle hub | front axle hub |
|---|---|---|---|---|---|---|---|
| bl | (299.4, 1157.4) | (131.8, 1248.0) | 190.5 | (0.8796, −0.4757) = −28.41° | (276.0, 1170.0) | (235, 1308) | (333, 1255) |
| br | (2451.8, 1159.1) | (2620.4, 1249.6) | 191.3 | (−0.8811, −0.4730) = −151.77° | (2475.0, 1171.5) | (2515, 1308) | (2420, 1257) |

| gun | mode B barrel: muzzle mouth | cascabel end | L | barrel axis | angle to the carriage axis |
|---|---|---|---|---|---|
| bl | (349.4, 1121.8) | (147.9, 1257.1) | 246.1 | (0.8236, −0.5672) = −34.55° | 6.2° |
| br | (2402.8, 1123.1) | (2606.4, 1248.5) | 242.6 | (−0.8467, −0.5320) = −147.86° | 3.9° |

The axis comes from the near-side wheel hub caps. Those are parallel to the barrel line in this near-orthographic view; picked ±3 px.

## 4. Handoff for rigotty (`art/r3/rig/build_rig.py`)

1. `CORNERS` / `POINTS`: desktop keeps only `bl` and `br`. `tl` and `tr` have no painted gun on d14, so drop them. Phone `left`/`right` come from these same two plates (see §1).
   - Mode A, plate-local px of `carriage_<g>.png`:
     - `"bl": ((172.4, 32.4), (4.8, 123.0))`
     - `"br": ((56.8, 33.1), (225.4, 123.6))`
   - Mode B, plate-local px of `barrel/barrel_<g>.png`:
     - `"bl": ((205.4, 20.8), (3.9, 156.1))`
     - `"br": ((12.8, 22.1), (216.4, 147.5))`
2. `MIRROR`: `bl: +1`, `br: −1`. Both muzzles point up-screen, so a CCW kick lifts bl and a CW kick lifts br.
3. `corner_geom()`:
   - Replace the `measure.json` ROI origin with the plate offsets in §2. Do not use `art/r3/gun/measure.json` for these guns.
   - `BASE` becomes `desktop-d14`. The base plate is d14 itself, not `gun/base_desktop.png`.
   - The view scale is 0.59635 at 1440x900. It follows the viewport through `cover`; see `handoff_rigotty.json` → `view_mapping`.
   - `PLATE_SCALE` 2304/1440 no longer applies.
4. `plates()`:
   - Copy `gun-d14/carriage_<g>.png` in place of `gun/gun_<c>.png`.
   - Add slots `basepatch` (below `gun`) and `occluder` (above `gun`, below `muzzle`) as static regions at their offsets, relative to the root pivot.
   - Mode B: add slot `barrel` above `gun` on the barrel bone. Mode A: the "barrel" bone drives the carriage.
5. Muzzle:
   - Replace `fx/muzzle_{0,1,2}.png` with `gun-d14/fx/muzzle_flash_{0,1,2}.png` (288x192, pivot (20,96), +x forward). Set the region rotation so +x lies on the barrel axis.
   - Parent `muzzle_0` to the recoiling bone so the gap at FIRE is 0 (gateotty backlog #4).
   - Mode A muzzle anchor = M above. Mode B = the barrel mouth.
6. Hit burst: replace the 6 additive `burst_L/S` regions (copies of `muzzle_0/1`) with ONE normal-blend `fire_burst_0` region (0-60 ms) → `fire_burst_1` (60-150 ms), plus an additive `fire_core_add` region. Use the 176 px plate on desktop and 120 px on phone. At scale 1.0 = 100 units = 1 cell, scale 0.75→1.25 as in gateotty backlog #2.
7. Recoil amplitude:
   - −18 % L of the mode-A L (190.5 / 191.3) is 34 px backdrop, 20.4 CSS px on desktop. The QA previews used the 216 px mask extent (39 px), a superset.
   - In mode A, the +4° barrel kick becomes a tilt of the whole carriage, ≤1.5° about the rear axle hub.

## 5. Spend

At most **$0.40 of the $1.20 cap**, over 4 fal calls; details in `PACK-LOG.md`.
- flux-pro/v1/fill ×2, rejected: at most $0.05 each.
- nano-banana-pro/edit ×2 at $0.15: the base-patch source, and the mode-B barrel.
- Everything else is procedural at $0.

## Round 2 (plateotty, 2026-09-23) - spec output/artotty-s7/RULING-GUNS.md; everything new is under `r2/`; round-1 files untouched

Machine-readable: **`r2/handoff_rigotty.json`** (supersedes `handoff_rigotty.json` for these items). QA: `r2/qa_montage_r2.png`, `r2/QA-art-r2.md`.

| item | file(s) | note |
|---|---|---|
| bronze barrel (mode B) | `r2/barrel/barrel_{bl,br}.png` | same size/offset as round 1; ALT `barrel_<g>_alt_d14exact.png` (d14's own chroma, fails the stone gate like d14) |
| floor patch (static, below) | `r2/patch/basepatch_r2_{bl,br}.png` @ bl (102,1100) 282x257, br (2370,1101) 281x255 | replaces `basepatch_<g>`; painted contact shadow removed |
| contact shadow (rides the cart) | `r2/patch/shadow_{bl,br}.png` @ bl (102,1108), br (2378,1108) | carriage bone, above basepatch, below carriage |
| muzzle F0/F1/F2 | `r2/fx/muzzle_flash_{0,1,2}.png` 288x192, pivot (20,96), +x = barrel axis | 24 fps: 1+2+4 frames = 292 ms; bl rot -34.55 deg, br flipX + rot 32.14 deg (image) |
| hit F0/F1/F2 | `r2/fx/fire_hit_{0,1,2}_{256,176,120}.png` + `r2/fx/fire_core_add_*` (additive, F0 only) | 24 fps: 1+2+3 = 250 ms, scale 0.75->1.25; attachment = **1.4 cells** at scale 1.0 (G-FIRE-v2) |
| phone bastion | `r2/phone/bastion_bl_r2.png` (540x506) + `phone_layout_r2.json` | scale 0.30 at (-16.48, 790.65) CSS; gun group -15 deg about (284, 251.5) local; fallbacks 0.24 and off-screen |
| phone mocks | `r2/phone/mock_pixel7_{bastion030,bastion030_fire,bastion024,offscreen}.png` | old top-down cannon + stray tip removed in the MOCK only |

Draw order (desktop, per gun): d14 | basepatch_r2 | shadow | carriage | barrel | occluder | muzzle. Scripts (re-runnable, in order): `r2/barrel_bronze_r2.py`, `r2/fx_r2.py`, `r2/deshadow_r2.py`, `r2/gfire_v2_selfcheck.py`, `r2/phone_r2.py`, `r2/handoff_r2.py`, `r2/montage_r2.py`.
