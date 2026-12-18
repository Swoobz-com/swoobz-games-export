# VERIFY-gateotty-v2: SWOOB KENO cannon + impact rigs v2, round 2 (2026-09-23)

`VERIFY rig/v2, round 2 · md5 manifest of all 3467 v2 files (verify/ excluded) fc75ecde1814e28451890b056cabe1d1 BEFORE == AFTER · VERDICT FAIL (2 majors, 3 minors; motion core and P0 pass)`

Everything here comes from my own instrument in `v2/verify/`. I read rigotty's `measure_v2.*` and plateotty's `gfire_v2_selfcheck.py` for ideas only and imported neither.
- Runtime: spine-core 4.3.13 (my own install).
- Scripts:
  - `runtime2.mjs`: V30/V31/V32 and the beat sheet.
  - `dumpquads.mjs`: dumps the world quads.
  - `rast2.py`: my own affine rasteriser on the shipped atlas, with additive blending.
  - `p0rest.py`, `cannon_seq.py`, `floor2.py`, `shadow_top.py`, `impact2.py`, `cflat.py`, `colour_fringe.py`, `colour_pool.py`, `muzzle_len.py`, `barrel_edge.py`.
- Numbers: `numbers_*.json`. Images: `look_*.png`. md5 lists: `md5_before.txt` / `md5_after.txt`.
- No JSON copy was needed. Isolations are slot filters in my own rasteriser, and I never called spine_save.
- Units:
  - Desktop px = backdrop px. Phone px = bastion px.
  - L = BT.709 luma on 0-255. L* = CIELAB.
  - FIRE = the `shot` event.

## P0-SOURCE: PASS
- The md5 chain is unbroken for all 24 rows of `plate_sources.json`: recorded == source file now == `images/` copy, and the atlas regions equal the images to 0 LSB.
- The carriages were cut from the shipped `desktop-d14.png`:
  - Opaque px are 97.8 % (bl) and 97.7 % (br) within 2/255 of d14, at the rig's rest placement with best shift (0,0).
  - Against the superseded `previous-desktop.png` the mean error is 68-74, so they did not come from that plate.
- The occluders match d14 exactly (0.00).
- The basepatch is an inpaint, as intended (31-35).
- The bastion is 79.3 % within 2/255 of d14 [0,1030,540,1536]. The rest is the removed painted gun area.

## REFUTATIONS / corrections (mine vs the maker's)
- **R1: "G-FIRE control: (c) cannot discriminate on a boat cell".** Confirmed, and it is worse than stated. A flat #F58220 disc passes the WHOLE gate at 0.8, 1.0, 1.2 and 1.4× the cell diameter:
  - on the boat cell and on the empty raft cell;
  - at desktop 88 CSS (dpr 1 and dpr 2) and on phone 60 CSS (dpr 3).
  - The disc supplies (c) by covering the sail or the numeral: 13.3-32.5 % of the cell against a threshold of 12.
  - The gate is not sound. See the ruling below.
- **R2: floor fix (plateotty `lfix_numbers`: revealed floor +0.15 / +0.97 L* after the fix).** Refuted on the displayed composite; it does not stay within ±3 L* on any of my readings. At the recoil peak:
  - Reading C (unshadowed revealed px vs the unshadowed ring): +6.5 bl / +13.1 br / +11.5 phone.
  - Reading B (all revealed px vs the same-frame ring): +0.4 / +3.3 / +5.8 at peak, down to −14.1 at +200.
  - Reading A (the rest ring): −6.2 / −7.3.
  - The cause is a different band and layer set: plateotty measured without the moving shadow layer. The phone bastion never received the fix.
- **R3: "muzzle gap 0.0 px, ≤ 1.67 CSS px with absolute alpha".** Confirmed in CSS px. In backdrop px it is 2.8 (br, F2 smoke at FIRE+207, slot alpha 0.51). The ≤ 2 px gate does not name its pixel frame, which is a gate-text defect.
  - The F2 smoke ring is hollow on the barrel axis, leaving a 10-15 backdrop px gap along the axis (6-9 CSS px).
- **R4: "rest vs d14 |dL| mean 2.8 / 2.4".** Mine is lower: 1.68 / 1.40 (p99 23.6 / 18.4, best shift (0,0)). Both readings agree on 0 px registration.

## GATES (mine · maker · verdict)
| gate | layer / window / denominator | mine | maker | verdict |
|---|---|---|---|---|
| rest desktop | rest composite without barrel over d14; drawn px | shift (0,0); \|dL\| 1.68/1.40 | (0,0); 2.8/2.4 | PASS |
| rest phone | rig vs my build from `phone_layout_r2.json` | \|dL\| 0.000, max 2.0; shift (0,0) | 1.0 | PASS |
| V30, WIRING order | full pose vs ideal. bl/br/phone; normal, 3 rounds, turbo, late timer 0-35 ms, reduced ×2 spacings; clocks 60/30/144 Hz + jitter with 50 ms drops | ≤ 9.1e-13; 0 attachment mismatches; 0 cuts | 0 | PASS |
| V30, wrong order (S3) / no trackTime (S2) | same | S3: 21-39 units, 122-252 mismatch ticks, ≤ 5 cuts. S2: 21-38 units, ≤ 14 cuts | 14-23 | FAILS, as a must-fail should |
| must-fail controls | defaultMix 0.1; `fire` at 150 ms spacing | 9.2-10.5 units; 9 cuts | 5.0; 9 | they fail (good) |
| V31 | impact: hit1, hit10, hit→splash→hit, ×50 history; 4 clocks | ≤ 2.6e-15; 0; 0 | 0 | PASS |
| V32 | 6 cannon clips + 2 impact clips; end vs +0.5 s | static; gun at setup; FX empty | same | PASS |
| beat sheet, normal | runtime at 0.1 ms | FIRE +2 %L/+1.5°. Peak −18 %L (34.3 px) at +80 with +3°: world 33.88→36.88 bl, 148.37→145.37 br, both muzzle-up. Overshoot +4 at +200. Static at +260 | same | PASS |
| beat sheet, turbo | runtime | peak +40, overshoot +75, static +105. Compressed, and WIRING states it | same | PASS (§2.2 text must follow) |
| muzzle frame windows | runtime | F0 0-41.8, F1 41.8-125, F2 125-291.8 ms; alpha 1→0 over F2 | same | PASS |
| muzzle gap ≤ 2 px | pixel, 120 fps, alpha > 0.5 | F0/F1 overlap the mouth (axial −1.4…−9.2 px, Euclidean 0). F2 Euclidean ≤ 2.8 backdrop px = 1.67 CSS | 0 / 1.67 CSS | PASS in CSS, FAIL in backdrop px (minor, gate text) |
| muzzle F0 ≥ 0.75 × F1 | plates | flame span 160/199 = 0.80. The ruling's anchor is 160 ≥ 0.75 × 185. Tip reach from the mouth is 161/244 = 0.66 | 0.86 / 0.67 | PASS on the ruling's anchor (the reach reading fails) |
| G-FIRE-v2 (a)-(e), the rig | fire + additive core over the real host; ROI = box + 15 %; denominator = cell box; 24 fps midpoints | PASS on all 5 hosts. Boat: a 50.2/89.4, b 59.3/52.7, c 31.9/40.3, d 0, e 100 at 292. Raft: frame 0 a = 40.8 (fails); frames 1-2 a 79.4, b 52.7. (a) holds 0-208 ms (boat), 50-208 ms (raft) | PASS | PASS for the rig. **The gate is unsound (R1).** b margin is only 2.6-3.8 points |
| neighbour numerals | FX alpha > 1/255 ∩ glyph ink + 1 px outline; 120 fps; hit and splash | 0 px on all 5 hosts; ink starts 0.22-0.30 cell in | 0 | PASS |
| spill ≤ 0.2 cell | FX alpha > 0.02 | ≤ 0.170 (hit), 0.068 (splash) | 0.170 | PASS |
| clear at 292 ms | runtime / pixel | hit empty from 250.0 ms; splash from 300 | 266.7 | PASS |
| barrel vs wood ≥ 8.5 | mean-colour ΔE00; barrel body vs carriage plate | 8.73 bl (margin 0.23) / 9.95 br | 8.7 / 9.9 | PASS |
| barrel vs stone ≥ 11 | d14 stone ring 20-70 px; #746667 | 11.50 / 12.84; 11.59 / 11.69 | 11.6 / 11.7 | PASS |
| barrel vs d14 barrel ≤ 8 | d14.jpg samples | 4.14 / 1.79 on plateotty's capsules; **12.70** / 3.67 on my own capsules; pooled 8.59 / 8.07 | ≤ 8 | FAIL (unproven, depends on the sample; gate-text defect) |
| floor under recoil ±3 L* | displayed composite | see R2: +6.5 / +13.1 / +11.5 (C) | +0.15 / +0.97 | **FAIL (major)** |
| fringes | unpremultiplied edge vs interior; alpha × ΔL | visible p99: barrel +29.6 L (light, 3.3 % of edge px, bl and phone); muzzle F1 −22 (dark, 2.8-3.5 %); hit F1 +18 | not measured | residual (no threshold in spec) |

## EYE-FINDINGS as numbers
- **E1: the dark band on `sheet_round_normal_bl.png` is the sheet's own off-viewport dim, not the rig.**
  - Every tile left of col 62 is 0.450× my own rest composite (sd 0.002). The expected edge is col 63.1 (backdrop x 168.66 at 1440×900), and it is the same column in all 60 tiles.
  - The rig has no straight edge there. At 1440×900, 7.7 % of the gun's px and 17.7 % of the rig's px are off-screen.
  - New finding: at **1024×768 the bl gun is 100 % off-screen** (the first visible backdrop x is 372.9).
- **E2: the ragged shadow edge is real, and it has two sources.**
  - shadow_bl's exposed top edge: 53 px (rest) / 47 px (peak) of hard edge, with alpha ≥ 0.15 within 2 px. Deviation from a smooth contour is 2.1-2.3 px RMS, 5.8-7.2 px max.
  - **basepatch_bl carries a ragged darker patch** under the barrel. It shows under the muzzle at recoil (`look_undermuzzle_bl_x3.png`).
- **E3: barrel_bl.png has 4 stray flecks** (88/28/27/24 = 167 px) around the breech. They read at rest as dark jagged bits on the carriage. br has 0.

## RULINGS
- **The G-FIRE-v2 (c) fix.** Measure (c) on the FX layer over a FLAT raft colour, rgb(162,131,91) (artotty's measured raft body), not over the host. Host features can then no longer supply the value contrast.
  - Real fire: 26.3-26.6 % (F0/F1), both desktop and phone.
  - Flat discs of every size: 0.0 %.
  - A two-tone disc (orange with a pale 40 % core) still reads 13.7 %. **Set the threshold at ≥ 20 %.** Fire keeps a 1.3× margin, and the 1.0-cell two-tone disc then fails.
  - This was the premise of the ruling in the first place: its "disc dL* +9.4" was computed against the raft colour.
- **Gate text needs three fixes:**
  - the muzzle gap must name its px frame (CSS);
  - the d14 barrel reference must name its samples (plateotty's capsules);
  - the floor band must be defined (ring width, and whether the shadow layer is in or out).
  - Until then, each of these is scored by both readings, and the failing one stands.

## BACKLOG (ranked by blast radius × visibility)
1. **plateotty: floor.** Re-grade basepatch bl/br and the bastion's inner floor on the displayed composite, including the shadow layer, to C ≤ +3 L*. Also remove the ragged dark patch baked into basepatch_bl under the barrel. Expected: C from +6.5/+13.1/+11.5 to ≤ 3, and no hard edge under the muzzle at +80.
2. **Gate owner (artotty/gateotty): swap G-FIRE (c) for c_flat ≥ 20 %.** The rig passes as it is (26.3 %), and every flat disc fails (0.0). No rig change needed.
3. **plateotty: shadow_bl/br top edge.** Feather it 6 px and clamp alpha to ≤ 0.10 within 2 px of the support edge. Expected: exposed hard px 53 → 0 and ragged deviation max 7.2 → ≤ 2 px.
4. **plateotty: barrel_bl flecks.** Delete the 4 components (167 px). Expected: components 5 → 1. Also bl vs wood has only 0.23 of ΔE00 margin; do not darken the barrel.
5. **rigotty: F2 smoke seat.** Seat F2 a further 10 px back along the axis, or scale its hollow onto the mouth. Expected: axial gap 10-15 → ≤ 2 px. Also add the §2.2 turbo-timing sentence and the 1024×768 off-screen note to WIRING.
6. **codotty: wiring.** Use the WIRING tick order exactly. The wrong order costs 21-39 units and 122-252 wrong attachment ticks per run. On a jittery clock, 1 in 40 turbo shots still skips a 41.7 ms F0; this is a viewer residual, not a rig defect.

## LOOK (display size)
- **Hit.** At contact the hit reads as a fireball on the boat. At 62-104 ms it becomes a fireball with oak splinters. Then a smoke ring with an open centre lets the boat or the numeral read, and it is fully clear by 250 ms. The neighbour numerals are untouched.
- **Flat-disc control.** The 0.8-cell flat disc that passes the current gate is plainly a flat orange dot.
- **Cannon.** The flame starts at the mouth and the cloud blooms beside it. The F2 plume drifts forward of the mouth.
- **Floor at recoil.** At recoil peak a darker, stepped patch shows between the barrel and the right parapet. That is the finding plateotty flagged.

## VERDICT
FAIL:
- two majors: the revealed floor (±3 L*) and a G-FIRE gate that is not sound;
- three minors: the unproven bl d14-barrel ΔE, the F2 gap in backdrop px, and the barrel flecks / shadow edge.

These pass independently:
- P0, rest registration (0 px);
- V30/V31/V32 and the wrong-order must-fail;
- the beat sheet (normal and turbo);
- the muzzle timing;
- the rig's own G-FIRE score, neighbours 0 px, spill ≤ 0.17 cell, and clear at 250 ms.

md5: all 3467 files under `v2/` (excluding `verify/`), manifest fc75ecde1814e28451890b056cabe1d1 BEFORE == AFTER. Key files:
- cannon_bl.json b3bdf7f9…
- cannon_br.json 1db559f7…
- cannon_phone.json f2bbc246…
- impact.json 0bb802bc…
- swoob_rig_v2.png e4e68840…
- swoob_rig_v2.atlas 608f03f7…
- WIRING.md 6ce39652…

No Jev/TypeSafe call: every verdict is a deterministic threshold in code.
