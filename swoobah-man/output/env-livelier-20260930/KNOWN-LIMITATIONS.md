# KNOWN LIMITATIONS -- livelier 10 s variant (frozen for independent review)
No full technical PASS is claimed, and no aliveness/taste verdict. User visual approval would not be a technical PASS either.
Numbers come from evidence/*.json and are producer-side only.

## Inherited (present in the unchanged baseline; reported separately, not caused by the variant)
1. **Old steam weakness.** The CURRENT candidate's P1 wisps are faint. P1-box luma (1302,36)-(1356,110), mean BT.709 on the lossless frames:
   current min/mean 30.32/30.57, static bake (RM) 34.99, livelier min/mean 37.57/37.92.
   Livelier is never below the same-clock static bake (0/600 frames). This is a luma/area measure plus my own look at 1x/x3.
   It is NOT an independent eye judgement.
2. **Absolute hotspot cap (still+1 L\*) fails in the baseline.** Worst frame: 109 hotspot px over still+1, max +21.26 L\* over still.
   This is identical in both variants (verify-lossless.json (a)). It is not waived and not redefined.
3. **Codec.** Decoded vs lossless reaches max 121 RGB in BOTH variants (4:2:0 on saturated cast/pellet edges).
   Two encodes of identical pixels differ: on hotspots, up to 7 px/frame by up to +2.99 L\*; on lanes, up to 10 RGB where the PNGs are identical.
4. **fA piece 3 / fB piece 0 are NOT VERIFIED.** They are unchanged from isolated-r3 (fA, fB not touched; fB asset arrays identical).
   fB piece 0 still sits in the steam, and the steam is now denser there, so the confound is stronger than before.
5. **R-c upper-left arcs.** They exist in the baseline (lava warp). They are also visible in the variant
   (media/keyframes/cmp-Rc-still-current-livelier-f150-f540-x5.png). Whether the variant adds arc lines beyond the baseline is NOT VERIFIED.
6. Pellets return progressively (r3 preview artefact). This is unchanged; no new pellet mechanic.

## New variant: what actually remains
- **Sparks.** The planned wide family (apex 29-45 px, ±25 px) fit NO pool site with its core+glow inside the pool, lanes ≥3 px and actors ≥6 px
  (evidence/probe1-site.json; 0.9x was the feasible scale). The delivered taller/narrower family has apex 37/51/46/41 px at 0.98-1.10 s and
  lateral -19..+18 px. Site moved 10.6 px, (1149,411) -> (1142,403), same pool. It is still one event with the same 4 cores, sigma/glow/L_cap/chroma.
  The path crosses hotspot streaks: 430 of 1374 path samples lie within the footprint radius of a hotspot pixel.
  Those pixels keep identity (the spark passes behind them), which can read as brief spark dimming.
  Clearance of the emitted eruption union over 10 s: lanes/dots 19.4 px, actor union (720 f) 9.85 px.
- **Steam.** Alpha area (a>0.2) is about 1.9x the bake: the column is the original bake, plus puffs rising about 26 px above the old top (to y≈20).
  This is MORE steam than the original, not equal. It is local (window (1286,8)-(1364,150), 49 px from lanes), but it could read as too much.
  A 1-2 px dark notch on the right edge of the core, near (1341,87), appears to be the painted source; not proven.
- **R-c / R-a rim.** The opaque rock bodies stay inside the owned holes (0 px out), but the faint swept alpha (a>0.02) of the carried rim/ring
  exceeds the hole by 287 px (R-c) and 182 px (R-a). There it is feathered/clipped at the hole edge, so a partial ring fade may be visible.
  - Inside rock areas (physical class (c)), vs the same-clock current: up to 198 hot px/frame darker >2 L\*, and up to 107 brighter >1 L\*
    (max +32 vs current, which is uncovering where the current rock sits).
  - The Cave3 still+0.7 physical cap is unchanged.
  - R-a's nudge adds +6° to its ambient tilt, which happens to be near -3° at the burst, so the absolute angle reads -3 -> +3°.
  - R-a is 17 px, so its visibility at game size is uncertain.
- **fE.**
  - Top orb: translation 5.56 px pp (was 3.49), top edge 8.39 px pp, max 4.0°, following the stem below it by 400 ms.
  - Other fE stems are x1.3.
  - Rigid metric (outline + interior mapped by the piece's own rotate+translate):
    - top orb candidate: max 32 / p95 14 RGB
    - rigid-sprite-only control: 24 / 12
    - known-warp control: 125 / 50.3
  - The metric floor is NOT ~0: bilinear resampling plus plate-mixed edge alpha.
  - The small pieces 3-5 barely move; the metric cannot discriminate there.
  - A possible 1 px bright glint between orbs at extreme poses (seen at x3 in a probe) was NOT traced.
- **Flash** (same method/thresholds as the validation-5s verotty, stated geometry only; verify-flash.json):
  - Desktop worst 341x256 box: general 5652 vs current 5642, red 474 vs 462 (quarter allowance 21824).
  - Phone crop at 10 cm: general 1166 vs 1170, red 201 vs 183 (allowance 2093).
  - Pixels failing in the livelier but not the current: desktop 121 general / 116 red, of which 12 / 57 are inside the new-layer union +2 px.
  - The remainder is not traced (same cast/pellets, so possibly codec).
  - No zero-flash, medical or universal-device claim.
- **Performance.** The livelier layer stack rendered at about 2.0 s/frame vs 1.5 s/frame for current (offline Python).
  That says nothing about runtime cost. There was no runtime/real-phone performance test.

## Coverage not done
- No live playback viewing by me.
- No real-phone capture. The phone view is a FIXED Lanczos crop of desktop frames at CSS scale 1.0719, not a follow camera.
  It does not contain fE/R-c; see the fE detail clip.
- No phone-framing (1170x2532) render this round.
- No independent visual or technical review yet (frozen for it).
- No game integration.
