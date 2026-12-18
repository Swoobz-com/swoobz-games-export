# Verotty: validation-5s, independent check on the DECODED delivered MP4s (2026-09-29)
Model: claude-opus-5-5[1m] (session string). One bounded pass, read-only. STOP/QUIET markers were absent throughout.
- **Baseline:** the approved r3 video-r3/*.mp4 and frames-r3 PNGs, frames 0-299 = the same clock.
- **Decode:** explicit BT.709 limited to full range.
- **Scripts/evidence:** va_desktop.py/.json, vp_plants.py/.json, vf_flash.py/.json, vh_hashes.py/.json, vcommon.py.
- **Not done:** live playback, decoded hotspot/plant checks on phone and fixed crop (flash only there), aliveness/taste, real phone. No medical claim.

VERDICT: NOT A PASS.
- 0 confirmed new-layer defects on the decoded video.
- 1 acceptance item FAILS on the approved baseline itself: the absolute still+1 hotspot cap.
- 2 items NOT VERIFIED: fA piece 3 and fB piece 0.

## Results
| # | Item | Result | Evidence |
|---|---|---|---|
| 5 | Files and hashes | PASS | All 135 dependency md5s match the manifest. All 8 MP4 md5s match. Each MP4 has 300 frames at 60/1, yuv420p, bt709/tv tags. 6×300 PNGs; 48 of 48 sampled raw-pixel md5s match the chunk JSONs. The three game js md5s equal the brief. No outside-write claim beyond these hashes. |
| 1a | Hotspots, new-layer brightening (emitted) | PASS | Hotspot px where new layers push above still+1 while r3 stays at or below +1: 0 per frame. Brightened >0.5 vs r3 outside rock areas: 0. Inside rock areas: at most 15 px/frame, none above still+1 (rock uncovering, not glow). |
| 1b | Hotspots, decoded | Codec/baseline, not a new defect | Decoded new − decoded r3: max +6.06; at pixels where the PNG equals r3, at most +2.10 (codec bleed). New-caused above +1: 5 px/frame, max +1.40. Worst example: frame 280, (534,492). New and r3 PNGs are identical there, and both are +1.75 over the still. Decoded values: r3 +0.75, new +1.40. Two encodes of identical content. |
| 1c | Absolute still+1 cap | FAILS on the baseline | The decoded r3 baseline already has 41 hotspot px/frame above +1 (earlier maximum +5.08), and the r3 PNG at (534,492) is +1.75. The cap cannot be met from the approved baseline. It has not been redefined. |
| 1d | Rock sweep | Reported separately | Opaque rock sweep darkens up to 143 hotspot px/frame by more than 2 L* (occlusion). |
| 1e | Guard seams at rocks | Near baseline | Up to 21 hotspot px/frame are reset to r3 while a 4-neighbour pixel is lit more than 3 L* by the new glow. Worst: frame 296, (329,675), R-c: 13.4 L* step vs 12.2 in r3 at the same pixel (+1.2). Decode error at that pixel −0.1. |
| 1f | Temporal jumps | Codec | At most 1 px/frame. Worst: frame 289, (287,666), R-c edge: new 4.7 vs r3 0.0 L*. The PNG is unchanged, so this is codec flicker. |
| 1g | Maker's decode error 107–130 RGB (their every-10th-frame sample) | Baseline codec | The full-frame maximum is 143, at frame 128, (1216,358). That is a cyan cast edge: PNG [7,223,224], decoded [150,183,173]. r3 has the same error of 143 at the same pixel and clock (4:2:0 chroma on a saturated actor edge). Near new layers: 65 vs r3 64. |
| 2 | Roots | PASS | Anchors, decoded new − decoded r3: fA 0.39, fB 1.23, fE 1.25 L* max. Best shift is constant and equal to r3 (grid offset). Stem bases (s 0.02–0.3) move 0.12–0.22 px. |
| 2 | fA caps | PASS except piece 3 | Rigid shifts of about 2.4 px, R² 0.999, cap lag 103–129 ms. Piece 3 (x 429–434, y 73–78) leaves a residual 18.6 after the best rigid shift, vs 5.9 in r3: a possible non-rigid distortion. NOT VERIFIED. Look at the frames. |
| 2 | fB piece 0 | NOT VERIFIED | Residual 118 vs 4.3 in r3, but the piece sits on the P1 steam vent (x 1332–1337, y 91–97), so steam covering it is the likely cause. The measurement is confounded. |
| 2 | fE orbs | PASS | Close to rigid: residuals are 1.0–1.6× the r3 codec floor. Amplitudes 0.1–1.7 px. Main orb (piece 2) lags its stem by 176 ms. |
| 3 | Clearance | PASS | Every new-layer pixel, eruption glow included (PNG support over all 300 frames), stays at least 19.0 px from lanes/route/dots and at least 21.5 px from the cast/pellet footprint (r3 reduced vs still). |
| 3 | Camera and cast | PASS | PNG new vs r3 outside new layers: 0 difference. |
| 3 | Reduced motion (RM) | PASS | RM PNGs equal r3 RM in all 300 frames. |
| 3 | Encoding drift | Reported | Two encodes of identical content differ by up to 14 RGB (5 252 px/frame above 3), 1.83 L* on lanes and 1.91 L* on walls. Decoded RM differs from r3 RM by up to 9 RGB. |

## 4 Flash (general AND saturated red, decoded)
Method: a failing pixel has at least 7 reversals in a 1 s window. Area = the worst field-sized box over the union of ALL windows, which is an upper bound. Assumptions are listed in vf_flash.json.

| View | Field box | General (px in worst box / quarter allowance) | Red | Baseline and new-layer attribution |
|---|---|---|---|---|
| Desktop | WCAG default 341×256 | 2 871 / 21 824 | 374 | r3 has 2 890 / 371. New-only failing px: 66 general, 68 red. |
| Phone, 20 cm | 634×476 device px | 25 272 / 75 446 | 2 277 | 460 ppi panel assumed. |
| Phone, 10 cm | 317×238 device px | 14 188 / 18 861 (75 %) | 1 283 | r3 is identical at 14 188. New-only: 205 general, 519 red. |
| Fixed crop, 10 cm | 106×79 CSS px | 806 / 2 093 | 179 | The reduced crop gives 784, so the flicker is cast/pellets. |

- Within the stated assumptions, every view is under the allowance. No area-independent pass exists: failing pixels are present in the baseline.
- The phone margin (75 %) belongs to the approved baseline, which has up to 20 reversals/s in some pixels.
- The new-only pixels were not mapped to the new layers: the attribution file did not exist yet when this run started.
