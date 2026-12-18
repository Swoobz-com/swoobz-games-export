# VERIFY round 3 (final): INT-C3 muzzle `new3/` (gateotty, 2026-09-27)

Default FAIL. All figures here come from my own renders (`verify/gv_run.mjs`). I rendered copies in `verify/variants/new3` plus two measure-only isolations:
- `new3_fbiso`: the smoke alpha replaced by a flat 0, with the bezier handles removed.
- `new3_nofb`: the fireball attachments keyed null.

The only shared code is `_wcag-flash.mjs`, imported unchanged.

**Coverage:**
- Five phases (fireAt offsets 0, 4.17, 8.33, 12.5 and 15 ms) for desktop bl normal and turbo, phone normal and turbo, and the nofb/fbiso desktop isolations.
- Phase 0 only for desktop br, the flips at +0/+100/+200/+300, the turbo flip at +50, the phone flip at +100, and reduced motion from load.
- No run logged a page error. ALIGN is 0 levels in every run.

## Intake
- **Under test:** `new3/` cannon_bl 89a7345b, cannon_br 63041dfc, cannon_phone c6aa5ed0, impact 0bb802bc.
- **Live md5 BEFORE:** 8c578bf1 / a3a5a5b0 / 66ff13c4 / 0bb802bc, atlas 964b1fd8, png 06429d1b.

## Claims

### Build claims

| claim | result | evidence |
|---|---|---|
| Fireball draws above both smoke slots | CONFIRMED | Slot order `muzzle_a, muzzle_b, fireball_a, fireball_b` in all three rigs. |
| Stretch 1.2 × 0.95 along the barrel | CONFIRMED | scaleX 0.629852 / 0.524877 = 1.2000 and scaleY 0.498633 / 0.524877 = 0.9500 (br: 0.627112 / 0.496463 over 0.522593). Set in the fireball skin entry only; the smoke's skin entries equal live. |
| Hold 16 ms, fade to half by 32 ms, peak 0.90 normal / 0.85 turbo | CONFIRMED | Desktop keys at 0.06 / 0.076 / 0.092 in `fire` and 0.04 / 0.056 / 0.072 in `fire_turbo` (the lead offset), values 0.9 / 0.9 / 0.45 and 0.85 / 0.85 / 0.425. Phone holds 0.9 / 0.85 for the full 32 ms, as RESULT says. |
| Phone smoke peaks at 32 ms | CONFIRMED | The phone smoke key reaches 0.6 at 0.032; desktop stays at 0.05. |
| Recoil keys "byte-identical" | Values CONFIRMED; bytes, strictly, NO | See below. |

**Recoil keys, in detail:**
- The live file is tab-indented and `new3` is compact JSON, so the files are not byte-identical. That was already true of `new` and `new2`.
- Every bone-timeline leaf of `idle`, `fire`, `fire_turbo` and `fire_reduced` matches live in path, repr and type: 62 + 62 + 9 + 6 leaves, all three rigs.
- In play, the rendered recoil path (mouth and barrel bones, relative to rest) differs by **0.000000 px** from live across 239 frames (normal) and 137 frames (turbo). BODY counts: 32 = 32 and 42 = 42.
- The only additions to `fire` / `fire_turbo` are slot timelines (fireball alpha). `fire_reduced` and `idle` are unchanged.

### Gap
Gap = 0 px at all 5 phases, fireball-only and in the final composite, turbo included: **CONFIRMED.**
- Fireball-only (`new3_fbiso`): 0 px in every fireball frame at all 5 phases, desktop normal and turbo. Phone normal is 0 at phases 0 and 12.5.
- Final composite: the fireball's visible footprint is FINAL(new3) − FINAL(new3_nofb) > 8 levels. The gap from that footprint to the barrel is **0 px in every fireball frame**, at all 5 phases on desktop normal and turbo, and at phases 0 and 12.5 on phone normal and turbo.
- The only nonzero readings come from frames where the fireball has already ended, and are 6 px of alignment noise.
- **Instrument note:** the two runs sit up to 25 levels apart on edges, because the ground-swell phase at load differs. I subtract the pre-shot difference to remove that.

### Red over 5 phases (MUZZLE layer)

| case | claim | mine (per phase) | result |
|---|---|---|---|
| desktop normal | 4-6 | 5/6/5/4/4 | CONFIRMED (6 is one below the line) |
| desktop turbo | 0 | 0/0/0/0/0 | CONFIRMED |
| phone normal | 1-3 | 1/2/3/2/3 | CONFIRMED |
| phone turbo | 0 | 0/0/0/0/0 | CONFIRMED |

Before (r2), in my own runs: 3-4 / 0-14 / 7 / 15.

### Onset and second peaks
- **Desktop onset "up to 62 %":** CONFIRMED, 35.0-62.5 % (signed Σ(L−L_bg), MUZZLE layer). Turbo is 9-58 %.
- **Phone-turbo "2nd peak 11/45, r2 5/45":** the phenomenon is CONFIRMED, the numbers are REFUTED. Using the dip ≥ 3 % rule on the signed metric, I count **9/45 in both r2 and r3**: phase 15 in r3, phase 0 in r2. There is no worsening.
- **Phone normal "0/45":** REFUTED. I count **6/45 in both r2 and r3** on the signed metric.
- **Per pixel** (the real question): the phone-turbo second peak is **summed light, not a flicker.**
  - During the decay, the largest reversal of any pixel is 0.016 L; 0 px reverse by 0.02 or more.
  - The unsigned Σ|L−L_bg| shows **no** second hump in phone turbo (phase 15) or phone normal (phase 0).
  - In r2 the phone normal unsigned hump reached 9.9 %; r3 closes it.
- **Desktop unsigned curve:** the flame now leads a separate smoke build. The second hump is up to 16.9 % of the peak (r2 ≤ 3.6 %), and it is darkening, not light:
  - Pixels that re-rise by 0.10 or more after their own in-shot peak: 88-133 px on desktop and 130-290 px on phone.
  - **All** of them are return-to-background: smoke darker than the water fading back, which merges into the next rise.
  - **0 px re-brighten** above background + 0.03 (`gv_rerise.py`).
  - No flicker.

### SC 2.3.2 and 2.3.1
- **SC 2.3.2:** NOT MET, as claimed.
  - FINAL: 30-54 (recoil: 31-33 normal, up to 54 turbo).
  - MUZZLE: 7 normal on desktop and phone, 15 turbo.
  - Phase-0 checks: desktop br MUZZLE 7/4 (FINAL 37/4); flips 7/4-5; turbo flip +50 11/0; phone flip +100 7/1.
- **SC 2.3.1 "worst 12.14 %":** REFUTED, but it passes. The worst is **12.43 %** (desktop turbo, phase 0); the desktop turbo range is 11.19-12.43 %. The other areas match RESULT within 0.3 points: normal 11.23-11.36, phone 6.04-6.39, phone turbo 7.85-8.28.

## No js change
- Draw order and bounds work as in r2. The fireball ALPHA now comes from track 0 (`fire` / `fire_turbo`) and the ATTACHMENT from tracks 1/2. The muzzle clips key no fireball alpha, so nothing overrides it.
- Reduced motion: `fire_reduced` has no fireball keys and no muzzle clip starts, so no fireball is shown.
- **INT-C2:** `setEmptyAnimation(1|2)` still removes the fireball attachment. `fire_reduced` is still hidden after a normal shot (unchanged).

## Look
- `verify/look_new2_vs_new3_desk_shot1.png`: in r3, the +10 and +27 ms frames show a crisp orange flame seated on the barrel mouth, over the cloud. In r2 at +27 the flame was a half-alpha glow behind the smoke.
- From +43 ms the two are identical.
- The flame reads cleaner and connected. There is no detached flame and no pop beyond the flame onset itself.

## r3 or r2, on the numbers
| axis | r2 | r3 | better |
|---|---|---|---|
| red desktop turbo | 0-14 (FAIL at 2 of 5 phases) | 0 | **r3** |
| red phone normal / turbo | 7 / 15 (FAIL) | 1-3 / 0 | **r3** |
| red desktop normal | 3-4 | 4-6 | r2 (both pass; r3 sits 1 from the line) |
| gap, fireball-only | 4.5 px normal / 6.3 px turbo | 0 / 0 | **r3** |
| gap, final composite | 0 (veiled by smoke) | 0 (flame seated) | **r3** (look) |
| phone unsigned 2nd hump | up to 9.9 % | 0 % | **r3** |
| desktop onset (signed) | 35-51 % | 35-62 % | r2 |
| desktop unsigned 2nd hump (darkening) | ≤ 3.6 % | ≤ 16.9 % | r2 (not light: 0 re-brightening px) |
| general count and 2.3.1 area | 7 / 15; ≤ 12.14 % | 7 / 15; ≤ 12.43 % | equal (+0.3 points) |
| recoil | untouched | untouched (0.000000 px) | equal |

**r3 is the better rig.** It removes all three red 2.3.2 failures of r2 and closes the gap. It costs a larger first-frame step and desktop red at 6 in one phase.

## VERDICT r3: PASS as the rig to integrate (with residuals)
**Residuals:**
- Desktop normal red is 6 at phase 4.17, one below the line.
- 2.3.2 general is not met, as ruled (muzzle 7/15, recoil up to 54).
- The desktop onset reaches 62 %.
- RESULT.md over-states or mis-counts three numbers: worst area 12.43 not 12.14; phone normal second peaks 6/45 not 0/45; phone turbo 9/45 in both rounds, not 5 → 11.

md5 BEFORE == AFTER (live `art/r3/rig/v2`): 8c578bf1 / a3a5a5b0 / 66ff13c4 / 0bb802bc / atlas 964b1fd8 / png 06429d1b. `new3/` is unchanged (89a7345b / 63041dfc / c6aa5ed0 / 0bb802bc). `node _build-rig-data.mjs --check` reports current.

**Files (under `verify/`):**
- Round-3 script: `run_r3.sh`.
- Analysis: `gv_gap3.py` (final-composite gap), `gv_rerise.py`, `gv_mono.py`, `gv_abs.py`, `gv_r2shape.py`.
- Numbers: `numbers/new3*__*.json`, `numbers/r3?.log`.
- Raw frames: `C:/Users/Erstr/swoobz-archive/keno-s10-muzzle-verify/new3*`.
