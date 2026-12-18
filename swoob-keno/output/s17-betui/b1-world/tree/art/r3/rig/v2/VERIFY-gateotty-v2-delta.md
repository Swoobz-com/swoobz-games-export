# VERIFY-gateotty-v2-delta: SWOOB KENO cannon + impact rigs, v2fix + v2fix2 re-pack (2026-09-23)

`VERIFY rig/v2 delta · md5 manifest of all 3563 v2 files (verify/ excluded) f48b23669e1a3a5c6f189d5ff38fdcf4 BEFORE == AFTER · VERDICT FAIL on the literal text: 0 majors, 2 gate-text minors (see the verdict)`

Instrument: my own round-2 scripts, re-run by logged path substitution (`verify/delta/gen.py` → `gen_log.json`: src md5, gen md5, substitution count; only HERE/RIG/KENO plumbing changed). New scripts are in `verify/delta/src/` (fgv2, floorv2, occ_phone, restdelta/restmasks/restclass, barrel_caps, caps_valid, mouthgap(_th), shadow_iso, diag1). Numbers are in `verify/delta/{new,prev}/numbers_*.json`. Looks are in `verify/delta/new/look_*.png`.
- **Positive control:** the substituted instrument, run on `prev-v2fix/`, reproduces my round-2 quad dumps byte-exactly (15/15 files). It also reproduces `numbers_cannon_seq`, `numbers_floor2` and `numbers_shadow_top` exactly (JSON equality).
- **Isolations:** slot filters in my own rasteriser. No JSON copy was needed, and nothing was written to the rig.
- **Units:** desktop px = backdrop px; phone px = bastion px. L* = CIELAB. FIRE = the `shot` event.

## P0-SOURCE: PASS
The md5 chain holds on all 25 `plate_sources.json` rows: recorded == source now == `images/` copy. Every atlas region matches its image to 0 LSB. The 7 changed md5s equal the ones in QA-art-r2 v2fix/v2fix2: basepatch e4a7a833/19b53cfd, bastion d89c453b, shadow 3ab7dddd/fa29a928, barrel_bl d66a0a41, occluder_phone 52f51379. The carriages are still cut from `desktop-d14.png` (97.8 / 97.7 % within 2/255, shift (0,0)).

## Unchanged-motion proof: PASS
- The `animations` block is byte-identical to prev-v2fix: it is the file tail (6417 B per cannon, 4275 B impact), compared as raw bytes.
- The only JSON diffs are `muzzle_flash_2.x` (62.46 → 55.11, i.e. 14 plate px) and the phone occluder attachment (path/size/offset).
- My `runtime2.mjs` output on the new rig (V30/V31/V32, beat sheet normal + turbo, wrong-order and no-trackTime must-fails, defaultMix/150 ms controls) is **JSON-identical** to round 2.
- The impact quads (hit24/hit120/splash120) have identical verts and alpha; only the UVs moved, and the regions are 0 LSB. Neighbour ink, spill and clear therefore carry over unchanged: 0 px, ≤ 0.170 cell, empty from 250 ms.

## REFUTATIONS
- **R1: "c_flat 26.5 / 26.1 / 26.1 %" (WIRING).** This counts the ROI (box + 15 % ring). Counted on the ruling's "cell px", frames 1-2 read **20.11-20.21 %** on all 5 hosts (frame 0 reads 26.6). Both counts pass, but the cell-px reading clears 20 % by only 0.1-0.2 points. It is the same on the dpr1, dpr2 and phone dpr3 renders, so the reading is real and not render noise.
- **R2: plateotty "Floor gate v2 PASS on every frame ≥ 300 px".** This holds only when the 300 px count is taken AFTER the exclusions. On raw revealed backdrop px (the ruling's words), 4 more frames are gated: raw 376-446 px, with 111-181 px left after exclusions. They fail:
  - phone normal +6.67: mean −4.31;
  - bl turbo +1.67: −5.16;
  - br turbo +1.67: −4.07;
  - bl normal +240: step −4.08.
- **R3: rigotty "rest vs d14 |dL| 3.05 / 2.60".** Mine is 1.90 / 1.61 (a different mask; the offset from theirs matches round 2's 1.68/1.40 vs 2.8/2.4). Registration is (0,0) in both.

## GATES (mine · maker · verdict)
| item | layer / window / denominator | mine | maker | verdict |
|---|---|---|---|---|
| **Fire gate v2** (a)(b)(d)(e) + c_flat, 5 hosts | hit24 over the real cell; c_flat = fire+core alone over flat (162,131,91), at that host's geometry | Passing pairs on every host, under both (a,b) readings × both c_flat counts. Boat: a 50.2/89.4, b 59.3/52.6, c_flat box 26.6/20.1 (ROI 26.6/26.2), d 0, e as round 2. Raft: frame 0 a 40.8 fails; pair [1,2] passes: a 79.4, c_flat box 20.2 | 26.5/26.1 | **PASS** (knife-edge 0.1-0.2 pt on cell px) |
| Fire gate v2 must-fail set | same, on all 5 hosts | Discs 0.8/1.0/1.2/1.4: c_flat 0.0 everywhere (a 50-155). Two-tone 1.0: 13.7-14.3. **All 25 fail the gate under every reading** | 0/0/0/0/13.7 | **PASS** |
| **Floor gate v2**, bl/br/phone, fire+0…+250, 120 fps | my implementation of the text: band 4-16 px outside F, exclusions as written; REV = F & gun < .5 & occl < .5 & muzzle < .05; R3 = band-symmetric exclusions on REV | Normal, sized frames, R3 mean: bl −4.00…+0.48, br −3.00…−0.56, phone −4.31…−0.16. Step S3: bl −4.08…+1.31, br −2.61…+0.23, phone −2.77…+1.42. Fails only on 4 sliver frames (R2 above). **Must-fail control prev-v2fix:** R3 fails 15 / 12 frames, bl to −7.3 | −2.98…+0.41 | **FAIL, minor** (literal raw count). PASS if the count is floor px after exclusions |
| floor, readings that swing | same frames | R1 (all REV, shadow in): −9.5…−28. R2 (REV shadow ≤ .1, band dark-trimmed): −4.8…−16. R2 vs untrimmed band: −3.1…**+5.7**. The sign flips with trimming symmetry, so ±4 sits inside the definition's own swing | — | gate-text defect (REV exclusions undefined) |
| rest clause, desktop | new vs prev rest, 8-bit; px outside the gun footprint by layer | Floor-plate-only changes outside the footprint: **0 / 0 / 0**. Changed > 2 LSB: shadow top edge 1659 bl / 1174 br (≤ 37 LSB), flecks 392 bl, other 0. (Against d14 itself, ~19.5k px differ under the accepted basepatch in BOTH exports) | 0 px | **PASS** |
| rest registration | rest composite vs d14; phone vs layout | best shift (0,0) bl/br/phone | (0,0) | **PASS** |
| phone wedge at rest | occluder alpha > 1/255 ∩ gun alpha > 1/255 | **0 px** (prev: 297; over the wheel 79 → 0) | 0 (297) | **PASS** |
| phone occluder edge RMS ≤ 1 px | occluder_phone top edge per column, 0.5 crossing, SG15; visible = gun px within 3 px below the edge in any frame | front piece 0.148 (visible, 105 columns); right piece 0.612. Jitter ±2/±3 controls: 1.25-1.70, so they fail. All front columns: 1.07, driven by the designed scoop corners | 0.13 / 0.54 | **PASS** (visible columns) |
| rear wheel behind parapet at peak | hub_rear disc r24; block = closing of the occluder | Peak fire+81.7: 608 wheel px in the block, 98.7 % hidden, 0 px visible in the block outside the scoop, ≤ 9 px in my scoop. Viewed x3: the wheel sinks behind a sloped top. My closing does not fill the whole shallow scoop, so plateotty's traced outline (495 px through the scoop) is the upper bound | 1.00 outside scoop | **PASS** |
| phone parapet clean | rest composite vs bastion_bl_r2 inside the stone block, > 2 LSB | Opaque stone (occl ≥ 0.99): **0 px**. AA rim (occl 0.50-0.94): 42 px, max 62 LSB, where the floor shadow (α ≤ 0.64) lies under the rim (prev: 2 px here, plus the 556 px of shade on the stone top, now gone) | 0 | **PASS on the interior; rim 42 px = literal FAIL, minor** |
| F2 gap on solid px | muzzle alpha > .5 vs barrel alpha > .5; axial band ±6 + Euclidean; normal + turbo | axial −0.20…−1.97 (overlap), Euclidean **0.0** on all 3 guns (prev 13.6-15.4 / 2.8) | ≤ 0.39 / 1.23 | **PASS** (backdrop px) |
| barrel vs d14, ruling sample | plateotty caps r32 in d14.jpg; candidate alpha > 250, eroded 25 % of D (58 px), −12 % cascabel, −8 % face; dE00 of mean Lab | **bl 3.11, br 5.80** ≤ 8 | — | **PASS**, flagged: viewed on d14.jpg, both r32 capsules touch the painted silhouette (trunnion/cheek, mouth rim), which the ruling's own validity clause forbids. Same axis, br at r24/r16/r12: 7.18/9.45/10.30 |
| barrel vs wood / stone | as round 2 | 8.73 / 11.50, 9.95 / 12.84 (unchanged) | same | PASS (bl wood margin 0.23) |
| flecks | barrel_bl components alpha > .5 | 5 → **1** (0 stray px) | 5 → 1 | **PASS** |
| fringes | unpremult edge vs interior, alpha × dL | Barrel light p99 bl 29.6 → **17.6**, phone 29.4 → 18.3. Light-fringe px 3.3 → 0.84 %. The rest are unchanged | same | improved; no spec threshold |
| shadow top edge | exposed support contour | Exposed top hard px 53/47/38 → **0**. Alpha within 2 px of the top: p95 0.09. The lobed contour (dev max 6.37) survives only at alpha ≤ 0.09 | 0 | **PASS** |
| F0 ≥ 0.75 F1 | plates | 160/199 = 0.804 | 0.80 | PASS |
| WIRING | text | Turbo §2.2 sentence present; visibility frozen per round; 1024x768 bl 100 % off-screen (mine; br by the symmetric cover, not measured separately) | — | PASS |

## F0/F1 mouth-edge gap: RULING = ACCEPT, no gate
- At F0 (one 41.8 ms frame), the painted flash ball is narrower than the 46 px mouth.
- On solid px (alpha > 0.5):
  - Euclidean gap from the front face: 4.0 bl / 4.39 br / 4.2 phone px (≤ 2.6 CSS px at 1440x900).
  - 23-29 of 47 lateral bins open by more than 2 px, up to 12-18 px at the lower lip corner.
- With the flash's soft glow counted (alpha > 0.1), the Euclidean gap is 1.0 / 1.4 / 1.0 px. At alpha > 0.02 it is 0 / 1.0 / 0.
- F1 is ≤ 2.8 px, covered by the smoke rim.
- Viewed x4 (`look_mouth_F0F1_x4.png`): a pale floor sliver shows under the lower lip beside a near-white core, for one frame. The contrast is low and the glow overlaps it. I accept it. If anyone wants it closed: seat F0 3 px back, or scale its base 1.15× across the axis. Expected result: solid-px Euclidean ≤ 2.

## LOOK
- **Floor at fire+80 (bl, phone).** The flagstones run continuously under the recoiled carriage. The earlier ragged dark patch is gone, and the darker area right of the carriage is the moving shadow, which is accepted art.
- **Phone rest.** The wedge is gone, and the parapet reads as painted.
- **Phone recoil peak.** The rear wheel's lower half disappears behind the block's top edge. There is no slab and no sawtooth.
- **Capsules on d14.jpg.** Both r32 capsules overlap the trunnion or the carriage cheek along their lower edge.

## RULINGS (for the gate owner)
1. **Floor gate v2 count basis.** The four residual fails are exactly the "gun within ~4 px of rest" slivers that v2fix2 exempts in spirit. More than 60 % of their raw px are shadowed or dark, leaving 111-181 floor px. I propose counting the 300 px AFTER the band's exclusions. Then Floor gate v2 PASSES with no art change.
2. **REV-side exclusions.** Write them into the text as band-symmetric (the R3 reading). The asymmetric R2 reading measures the trimming, not the floor: its sign flips with trimming.
3. **c_flat count.** State "cell box px" and accept the 20.1 % knife edge, or state "ROI px / cell" (26.2 %). Either way it passes, and every control fails.
4. **"Inside the stone block".** Define it as occluder alpha ≥ 0.99. The 42 rim px are the stone's AA edge against a shadowed floor, which is physically right.
5. **d14 barrel sample.** The named capsules violate the validity clause. Either drop the clause or name a validated r ≤ 16 centreline. br then moves to 9.45 and would fail.

## BACKLOG (ranked)
1. **Gate owner:** rulings 1 and 4. Result: FAIL → PASS-with-residuals, $0, no art.
2. **Gate owner:** ruling 5 (d14 barrel sample). It decides whether br's bronze needs work: 5.8 on the named capsule vs 9.45 at r16.
3. **Gate owner:** ruling 3 (c_flat count). No rig change.
4. **Optional, rigotty:** seat F0 3 px back → solid-px mouth gap 4.4 → ≤ 2.
5. **Optional, plateotty:** clip the shadow under the phone occluder's AA rim → 42 → 0 px.

## VERDICT
**FAIL on the literal text, with 0 majors.** Both round-2 majors are closed:
- Fire gate v2 passes on all 5 hosts, and all 25 must-fail controls fail.
- Floor gate v2 passes on every frame that is sized under both count definitions. The previous export fails it on 12-15 frames.

The two remaining items are gate-text minors: the 300 px count basis (4 sliver frames, −4.07…−5.16) and the phone-rim definition (42 px). The motion core is proven unchanged. The other earlier minors are closed: F2 gap, flecks and shadow edge.

md5: all 3563 files under `v2/` (verify/ excluded), manifest `verify/delta/md5_before.txt` == `md5_after.txt` (f48b23669e1a…). Key files:
- cannon_bl 57de7372
- cannon_br fdc82bfb
- cannon_phone 66fd8a7b
- impact 0bb802bc
- atlas 964b1fd8
- png 06429d1b
- WIRING 131176ba

No Jev call: every verdict is a coded threshold. The visual calls are mine, from viewed pixels.

Post-write check: `verify/delta/md5_after_final.txt` vs `md5_before.txt` differ by exactly one added line, this file (`VERIFY-gateotty-v2-delta.md`). All 3563 pre-existing files are byte-identical.
