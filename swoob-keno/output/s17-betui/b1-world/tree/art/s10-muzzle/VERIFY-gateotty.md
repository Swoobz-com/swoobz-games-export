# VERIFY: INT-C3 softer normal muzzle flash, rigotty round 1 (gateotty, 2026-09-27)

Default FAIL. Every number in this file comes from my own instrument (`verify/gv_run.mjs`), run on copies of the JSON in `verify/variants/`. The only shared code is `_wcag-flash.mjs`, imported unchanged; its 13 synthetic controls pass (13/13). Nothing was saved onto the maker's files or the live rig.

## Intake
- **Rig under test:** `art/s10-muzzle/new/cannon_{bl,br,phone}.json` (md5 51ea0da9 / ec791fe1 / 00cc7be7) and `impact.json` (0bb802bc, a byte copy).
- **Live rig:** `art/r3/rig/v2/`. md5 BEFORE: bl 8c578bf1, br a3a5a5b0, phone 66ff13c4, impact 0bb802bc, atlas 964b1fd8, png 06429d1b.
- **Spec:** `docs/HIT-RULES-D14.md` INT-C3 (:1868-1874) and INT-C2 (:1857). The counter is the V61 `_wcag-flash.mjs`. The area field is 341x256 CSS px (desktop) or 1/3 x 1/3 of the viewport (phone: 131x284 CSS = 393x852 dev px).
- **P0-SOURCE:** the round changes no plate. The atlas and png are byte-identical to live. 24 of the 25 entries in `plate_sources.json` match their source md5. The 25th, `muzzle_flash_0`, is a procedural re-cut with no source file; it is the same one as in live v2. Not a blocker.

## Instrument
- **Page and runtime:** the real `index.html`, `js/cannon-rig.js` and spine-canvas 4.3.13, served from disk. `rig-data.js` is swapped for data built from a variant folder.
- **Clock:** my own virtual clock (`performance.now` and `requestAnimationFrame`), stepped at 1000/60 ms. Shots go through the game's `playGunFire`, 60 ms before `fireAt`, with the game's own mode, lead and round-robin. Page CSS animations are paused (see the note on the ground swell below).
- **Three layers per frame, from the SAME pose:**
  - FINAL: the page's gun canvas, as it ships.
  - BODY: the recoil layer, drawn with `drawSkeleton(only = every non-muzzle slot)`.
  - MUZZLE: flame and smoke, drawn with `drawSkeleton(only = muzzle_*)`.
  - Each layer is composited over the page background and fed to the per-pixel counter. Block-pooled counters also run at 4, 8, 16 and 32 CSS px (the block mean is taken in linear light).
- **Camera check:** after the first rig tick, a redraw of all slots matches the page canvas to 0 levels (premultiplied), in every run. Before the first tick, the load-time canvas differs from the redraw by up to 27 levels on about 6k edge pixels. That is a pre-existing one-time edge step at the first shot.
- **Screenshot versus composite:** mean 1.3 levels, max 67 (desktop). The canvas sits at the fractional top 519.82 and is resampled on screen. Phone: mean 0.27, max 15. In the flip runs the max is 192: reduced motion changes the page CSS and moves the canvas. That is page behaviour and outside the rig.
- **Window:** each run is PRE 200 ms, then 10 shots (8 in the flip runs), then TAIL 700 ms. Counts are the max over every half-open 1000 ms window. The area is the worst concurrent share of the field.
- **Phase sweep:** `fireAt` offsets of 0, 4.17, 8.33 and 12.5 ms.

## REFUTATIONS (first)
- **R1 "The fireball is the only light; then smoke".** REFUTED as a description of the light (desktop bl, normal, MUZZLE layer).
  - Of the 5,321 muzzle pixels at 7 or more, 4,131 (78 %) are smoke-only pixels outside the fireball footprint. The fireball footprint is 1,309 px at dL >= 0.10; the smoke covers 5,783 px.
  - The smoke raises the water by a median dL of +0.205 (p95 +0.341). At alpha 0.8 over cyan water it is a light flash in its own right.
  - Added light, eAdd = sum of (L - L_bg): the fireball is 33 % of the shot's peak and the smoke onset at +50 ms is 100 %. On phone the fireball is 0.4 % and the smoke 100 %.
  - The pulse therefore rises in two steps. The bigger step is the smoke appearing at alpha 0.8 in a single frame.
- **R2 "`ctl_cut` (hard cut) reads 6/6".** Not robust. On my MUZZLE layer it reads 7 on 47 px at phase 0 and 6 at phase 8.33 ms. Phone reads 7 on 58 px. The hard cut is itself on the knife edge.
  - The only variant that read 6 at both phases is the fireball alone with no smoke (`k_fbonly`, 6/6, 0 px at 7 or more).
- **R3 BEFORE numbers.**
  - Orig desktop turbo FINAL: the maker has 42/28, I measure **45**/28 (MUZZLE layer 45, BODY 42). The before number is under-read by 3; I cannot pin the cause.
  - New desktop turbo flip+50 FINAL: the maker has 31/10, I measure **30**/10.
  - Both are small, and neither changes a verdict.
- **R4 "Final frames fail 2.3.2 because recoil alone reads 31-42".** Half true.
  - Desktop bl normal FINAL has 13,337 px at 7 or more. BODY owns 8,163 of them and MUZZLE owns 5,128; 46 px belong to neither layer alone.
  - With the recoil removed, the final frames still fail on the muzzle's 7.

## GATES (mine vs maker)
Counts are general/red. The layer is named per column; area is concurrent over the field.

| case | FINAL mine | maker | BODY (recoil) | MUZZLE layer mine | maker (zone) | FINAL area % mine / maker |
|---|---|---|---|---|---|---|
| desk bl normal 340 | 32/7 | 32/7 | 32/0 | **7/7** | 7/7 | 11.71 / 11.7 |
| desk br normal | 37/7 | 37/7 | 37/0 | 7/7 | 7/7 | 10.97 / 11.0 |
| desk bl turbo 150 | 42/15 | 42/15 | 42/0 | 15/15 | 15/15 | 13.12 / 13.1 |
| phone normal | 34/7 | 34/7 | 34/2 | 7/7 | 7/7 | 6.39 / 6.4 |
| phone turbo | 42/14 | 42/14 | 42/0 | 15/14 | 15/14 | 7.99 / 8.0 |
| desk flip->RM +0/+100/+200 | 31/7 | 31/7 | 31/0 | 7/7 | 7/7 | 11.65 / 11.7 |
| desk flip->RM +300 (mine only) | 31/7 | - | 31/0 | 7/7 | - | 11.66 |
| phone flip->RM +100 (mine only) | 33/7 | - | 33/0 | 7/7 | - | 6.28 |
| desk turbo flip +50 | 30/10 | 31/10 | 30/0 | 11/10 | 11/10 | 12.33 / 12.4 |
| orig desk bl normal | 32/13 | 32/13 | 32/0 | 25/13 | 25/13 | 16.00 / 16.0 |
| orig desk turbo | **45**/28 | 42/28 | 42/0 | 45/28 | 42/28 | 21.84 / 21.8 |
| orig phone turbo | 54/28 | 54/28 | 42/0 | 54/28 | 54/28 | 13.98 / 14.0 |

- **Phase sweep** (new, MUZZLE layer, 0 / 4.17 / 8.33 / 12.5 ms): desktop 7/7/7/7 and phone 7/7/7/7. FINAL is 32 to 35. The 7 is phase-robust.
- **SC 2.3.2** (count only, per pixel, gate letter):
  - FINAL: FAIL in every case.
  - MUZZLE layer: FAIL at normal (7, one over) and at turbo (15).
  - Reduced motion from load: 6/6, PASS.
- **SC 2.3.1** (area escape): PASS in every case. The worst area is 13.12 % (desktop turbo), against the 25 % limit.

## Item verdicts
1. **Re-measure: PASS.** Every AFTER number reproduces within 1 transition and 0.1 area points. R2 and R3 are listed above.
2. **Recoil 31-42: a flash, or a moving edge?** It is motion, measured on desktop bl normal (BODY layer).
   - 8,164 px are at 7 or more. That is 9.35 % of the field; the concurrent share is 7.53 %.
   - All of these pixels (100 %) lie within the 20.9 px recoil travel of the rest silhouette edge; the median distance is 3.2 px. 0 static pixels count.
   - Neighbour correlation (pixels 2 px apart, over time) is 0.60 for BODY against 0.99 for the muzzle. Moving texture shifts in phase from pixel to pixel; a flash lights neighbouring pixels together.
   - Spatial pooling: 32 at 1 px, 22 at 4 CSS px, 13 at 8, 7 at 16 and 7 at 32. On phone, 34 drops to 0 at 16 CSS px.
   - The muzzle stays at 7 at every pool size.
   - **What this means:** under 2.3.1 the recoil is harmless (7.5 % concurrent, far below 25 %). Under 2.3.2 the gate letter FAILS, because the counter has no motion clause and 2.3.2 has no area clause. Even when pooled at 16 to 32 CSS px on desktop, the moving barrel silhouette still reads 7: three strokes per 1.02 s hit the same knife edge as the muzzle. This needs a ruling, not a key edit.
3. **Re-parenting: FAIL (minor).** The mouth-to-muzzle offset is 0.00 at rest.
   - During the fireball (desktop normal, device px = CSS px), the barrel-mouth bone runs 2.9 / 9.3 / 14.7 px behind the muzzle origin at +10 / +27 / +43 ms.
   - The visible gap between the barrel pixels and the fireball pixels is 0 / **2.8 / 5.8 px** at the same frames.
   - Turbo peaks at 19.8 px bone offset. There the old smoke hides the gap.
   - The smoke touches or overlaps the barrel in every frame (gap 0). The barrel recoils out of the cloud and back into it, which reads correctly.
   - The fireball detaches visibly in 2 of its 3 frames (`verify/look_gap_zoom4x.png`, `verify/look_desk-bl-normal_shot1.png`).
   - The counter-test confirms the maker's reason for the re-parent. Putting the fireball back on the barrel (`k_fbmouth`, fireball slots on `mouth`, smoke stays on `frame`) closes the gap to 0 but raises the MUZZLE layer from 7 to **13** at normal and from 15 to **29** at turbo.
4. **Decay and pulse: PASS for smooth, FAIL for "compact".**
   - The added light has one peak per shot in every new case, with no rise above 1 % of the peak after it. Orig had 2 to 3 peaks.
   - The pulse is not compact: the peak is the smoke onset, a one-frame 0 to 0.8 alpha step worth 67 % of the peak on desktop and 99.6 % on phone (R1).
   - At normal speed, 15 to 21 % of the peak is still up when the next shot fires (END 360 ms against a 340 ms cadence).
   - Atlas and live rig untouched: PASS (see md5 below). Only the muzzle_a/b bones and clips differ from orig; every other key, slot, skin and event is identical. The re-parent's world error is 0.000000 on all three rigs.
5. **`fire_reduced` end-state override: CONFIRMED, and pre-existing in orig.**
   - After the flip, track 0 plays `fire_reduced` (trackTime 0.0067...). **Track 1 holds `muzzle_a`**, complete but still applied at its end keys, so **slot `muzzle_a`** gets attachment null and alpha 0 and wins. The added light reads 0 or 104 (the smoke tail).
   - Orig shows the same.
   - A/B: clearing tracks 1 and 2 at the flip makes `fire_reduced` draw (muzzle_flash_0, alpha 1).
   - Side effect for INT-C2: `clearTrack` also freezes `muzzle_b`'s smoke at its last alpha, and it stays on screen. Use `setEmptyAnimation(1|2, 0)` or reset the muzzle slots to setup instead.
6. **Knobs: see the backlog.**

## RULINGS
- **Gate conflict at 340 ms.** The counter stamps a fall at [first sample 0.10 below the peak, first sample at the minimum]. At three shots per 1,020 ms, any pixel whose luminance keeps drifting down for more than 20 ms after the cross reads 7.
  - All measured on the MUZZLE layer, at phases 0 and 8.33 ms: `k_end300` (fade ends at 300 ms) reads 7; `k_linear` reads 7; `k_fbfade` (smooth fireball fade, no smoke) reads 7; `k_grey` (smoke recoloured to water luminance in an atlas COPY) reads 7.
  - In `k_grey` the 7 comes from sub-0.10 wobble of 0.004 L, which is 8-bit channel rounding, moving the valley stamp (trace: `verify/gv_pxlog.mjs`).
  - Only a hard end reads 6: `k_fbonly` gives 6/6 at both phases.
  - So "smooth decay" (Tim) and "per-pixel 2.3.2 at normal speed" (the gate letter) are mutually exclusive on this counter.
  - **Arithmetic:** smooth decay passes only if the cadence is at least (1000 - c)/2 ≈ 467 ms. A cut passes at 334 ms or more.
  - The true rate is 2.94 flashes/s. Count flashes as opposing pairs, or stamp each transition at its end, and the muzzle reads 6.
  - **Proposed restatement for the orchestrator:** report 2.3.2 at normal speed both as the V61 letter (7, FAIL) and as the end-stamped count (6). Tim decides whether the ~0.004 L knife edge is a real FAIL.
- **Turbo.** No readable pulse reaches 6 or fewer at 150 ms. Getting the fireball under 0.10 needs alpha 0.24 or less (0.098 measured; 0.30 gives 0.125). That confirms the maker.
- **Recoil and 2.3.2.** Motion, not flashing (item 2), but the gate letter FAILS and INT-C3 does not own it. Rule it with the owner.

## BACKLOG (ranked: blast radius x visibility)
1. **Ruling on 2.3.2 at normal speed (orchestrator/Tim).** Choose between the letter-7 (then only a hard cut passes), the end-stamped 6, or a cadence of 467 ms or more. No key edit fixes this without a pop (see the table of measured variants).
2. **Fireball gap.** Shorten `muzzle_flash_0` to 0-0.034 s (2 frames). Expected gap: 5.8 → 2.8 px (from the per-frame table). Predicted: the count does not change (not measured). Do NOT re-parent the fireball onto the barrel: measured 7 → 13 at normal, 15 → 29 at turbo.
3. **Smoke onset.** The smoke is the dominant light and appears in one frame. Ramp its alpha from 0 to 0.8 over 2-3 frames, crossfading with the fireball on a second slot per shot. Expected: the 67 % one-frame step becomes a ramp; one rise remains, so the count stays at 7. Or lower the smoke alpha: at 0.8 the smoke's median dL is +0.205.
4. **INT-C2 wiring.** On entering reduced motion, `setEmptyAnimation` on tracks 1 and 2 (or set the muzzle slots to setup), not `clearTrack`. Expected: `fire_reduced` shows (A/B eAdd 0 → 1,021) and no frozen smoke is left.
5. **Luminance-neutral smoke plate (art).** Measured in `k_grey`: muzzle pixels at 7 or more 5,321 → 2,827 on desktop, MUZZLE area 5.1 → 1.46 %, FINAL area 11.7 → 8.2 %, but the count stays 7, and phone gets worse (8,424 → 16,014 px). Not recommended as built.
6. **Turbo proposal (design, not measured).** A visible fireball on at most every 3rd turbo shot (450 ms spacing), with smoke and recoil on the others. Predicted per-pixel count: 6.

## Look
In the shipped design the barrel slides back out of a cloud that stays where it was fired, and at 1x it reads as a real cannon. The two last fireball frames hang in the air ahead of a retreating barrel, visible as a sliver of stone and water between the flame and the barrel mouth (look_gap_zoom4x). The strongest beat on screen is the white cloud popping in at full size at +50 ms, not the fireball. The old jet flame is gone. In turbo the cloud never clears (85-94 % of the peak remains at the next shot), so it reads as a continuous haze with flames punching through, and every second fireball sits under the previous cloud.

## VERDICT: FAIL (narrow)
Of the 4 PASS conditions:
- Numbers reproduce: PASS.
- Smooth single pulse: smooth PASS, compact FAIL (R1).
- Re-parenting reads correctly: smoke PASS, fireball gap up to 5.8 px, FAIL.
- Live rig and atlas untouched: PASS.

Strict 2.3.2 at normal speed stays a gate-conflict ruling.

md5 BEFORE == AFTER (live `art/r3/rig/v2`): 8c578bf1 / a3a5a5b0 / 66ff13c4 / 0bb802bc / atlas 964b1fd8 / png 06429d1b. The maker's `new/` is unchanged (51ea0da9 / ec791fe1 / 00cc7be7 / 0bb802bc). `node _build-rig-data.mjs --check` reports current.

**Files:**
- Instrument: `verify/gv_run.mjs`, `gv_analyze.py`, `gv_layers.py`, `gv_gap.py`, `gv_where7.py`, `gv_pxlog.mjs`, `gv_sheet.py`.
- Knob builders: `make_knobs.py`, `make_knob_fbmouth.py`.
- Batch scripts: `run_batch.sh`, `run_knobs.sh`.
- Numbers: `verify/numbers/*.json` and `*.log`.
- Raw frames: `C:/Users/Erstr/swoobz-archive/keno-s10-muzzle-verify/`.
- No structured decision in this round needed a Jev call: every verdict is a numeric threshold in code.
