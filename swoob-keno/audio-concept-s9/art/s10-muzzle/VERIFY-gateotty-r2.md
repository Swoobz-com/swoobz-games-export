# VERIFY round 2: INT-C3 muzzle `new2/` (gateotty, 2026-09-27)

Default FAIL. Every number here comes from my own renders (`verify/gv_run.mjs`, with the same instrument as round 1). I ran on copies in `verify/variants/new2` and on measure-only isolations. Only `_wcag-flash.mjs` is shared, imported unchanged.

The orchestrator's ruling holds for this round: the counting convention and the 340/150 ms cadences stay as they are, and 2.3.2 is reported as it measures.

**Coverage:**
- Phase sweep at `fireAt` offsets 0, 4.17, 8.33, 12.5 and 15 ms, for desktop bl normal and turbo and for phone normal and turbo.
- Phase 0 only for desktop br, the flips at +0/+100/+200/+300 ms, turbo flip +50, phone flip +100, and reduced motion from load.

## Intake
- **Under test:** `new2/` cannon_bl c2214eb2, cannon_br cb91e9a1, cannon_phone b49d3eb0, impact 0bb802bc.
- **Live `art/r3/rig/v2` md5 BEFORE:** 8c578bf1 / a3a5a5b0 / 66ff13c4 / 0bb802bc, atlas 964b1fd8, png 06429d1b.
- **JSON diff against round-1 `new`:**
  - Added: slots `fireball_a` and `fireball_b` on bones `muzzle_a` and `muzzle_b` (the frame-parented bones), plus 2 skin entries. Each entry is a byte copy of that rig's `muzzle_flash_0` entry.
  - Changed: clips `muzzle_a` and `muzzle_b`.
  - Identical: bones, events, the skeleton block, and every other clip, including `fire_reduced`.
  - Desktop and phone differ in their key tables: desktop fades the fireball 1 → 0.5 and ramps the smoke with a linear-ish bezier; phone holds the fireball at 1 and eases the smoke out. Both CONFIRMED.

## REFUTATIONS
- **R1 "Desktop turbo muzzle red = 6".** REFUTED. Red is phase-dependent: 12 / 0 / 0 / 1 / 14 over the 5 phases. At phases 0 and 15, 7 px reach 7 or more, so red fails 2.3.2 in turbo at 2 of 5 phases.
  - General stays 15 at every phase.
  - The FINAL red follows the muzzle: 12 / 0 / 0 / 1 / 14.
- **R2 "Worst 2.3.1 area 11.96 %".** REFUTED, but it still passes. The worst is **12.14 %** (desktop turbo, phase 0). Over the 5 phases the range is 10.94-12.14 %.
- **R3 "Phone largest one-frame rise 43 % (42-52 % over phases)".** REFUTED on range: I measure **44-67 %** on the maker's own signed metric (Σ(L−L_bg), MUZZLE layer). The steady-state shots reach 58-66 %, at the frame from +33 to +50 ms, where the fireball leaves (it darkens the bright water) and the smoke rises.
- **R4 "The fireball is drawn below both smoke slots".** REFUTED. The draw order is `fireball_a`, `muzzle_a`, `fireball_b`, `muzzle_b`, so `fireball_b` sits ABOVE the `muzzle_a` smoke.
  - At normal speed it cannot matter: the smoke ends at 0.34 s, exactly at the next shot.
  - In turbo the alternation is still visible but small. The 99.5th-percentile L of the first fireball frame is 0.746 on even shots and 0.758 on odd ones, a gap of 0.012; round 1 had 0.800 and 0.861, a gap of 0.061.
- **R5 "Recoil floor 31-42".** It reads up to **54** in desktop turbo and phone turbo at phases 8.33 and 12.5 ms. INT-C3 does not own the recoil, but this is the real worst case.

## CONFIRMED (mine vs maker; general/red; FINAL area %)
| case | MUZZLE mine | maker | px >= 7 mine / maker | FINAL mine | FINAL area mine / maker |
|---|---|---|---|---|---|
| desk bl normal | 7/4 (7/3 at the other 4 phases) | 7/4 | 4637 / 4638 | 32/4 | 11.29 / 11.31 |
| desk br normal | 7/4 | 7/4 | 4687 / 4692 | 37/4 | 10.43 / 10.44 |
| phone normal | 7/7 (all phases) | 7/7 | 6200 / 6375 | 34/7 | 6.33 / 6.35 |
| phone turbo | 15/15 (all phases) | 15/15 | 5226 / 5222 | 42/15 | 7.88 / 7.88 |
| desk flip->RM +0/+100/+200/+300 | 7/2 | 7/2 (+100) | 4179-4478 / 4184 | 31/2 | 11.15-11.20 / 11.17 |
| phone flip->RM +100 | 7/7 | 7/7 | 4178 / 4374 | 33/7 | 6.20 / 6.19 |
| desk turbo flip +50 | 11/0 | 11/0 | 1204 / 1205 | 30/0 (maker 31/0) | 9.70 / 9.72 |
| reduced motion from load | 6/6 | - | 0 | 6/6 | 0 |

- **SC 2.3.2 (count only):** NOT MET, as reported.
  - FINAL: 30-54 in every case.
  - MUZZLE: 7 at normal on desktop and phone; 15 in turbo.
  - Red: 2-4 on desktop normal and flip; 7 on phone; 0-14 in desktop turbo (R1).
- **SC 2.3.1 (area escape):** MET everywhere. The worst is 12.14 %, against 25 %.
- **Alignment:** FINAL equals the redraw of all slots to 0 levels in every run. No page errors.

## Pulse (compact? one peak? pop? flicker?)
- **Desktop:** PASS.
  - Largest one-frame rise, signed metric: 35.7-51.2 % over shots and phases (maker 41 %, 35-51 %: CONFIRMED). That frame is the fireball onset. The smoke pop is gone: the peak arrives over 3 frames, at +43 to +60 ms.
  - One peak per shot at every phase, counting a second peak only if a dip of 3 % or more separates it from the main one. No rise above 1 % after the peak.
  - Left at the next shot: 11.2-13.1 % (maker 11 %).
  - Unsigned Σ|L−L_bg|: one-frame onset 49.5-59 %, no rise after the peak, and a second hump of at most 3.6 % (one shot).
- **Per-pixel smoke decay** (`gv_mono.py`, window +60 ms to the next shot):
  - Largest move against the decay: desktop 0.010 L; phone 0.012; phone turbo 0.015. That is the 8-bit rounding level.
  - 0 px reverse by 0.02 or more.
  - No per-pixel flicker anywhere.
- **Phone normal:** PASS with a residual.
  - Per pixel the decay is monotone (above).
  - On the maker's signed metric, the curve upticks 2-8 % mid-decay and at the tail. That is sign cancellation: the smoke darkens some of the bright water and lightens the rest, and 8-bit steps flip in blocks. It is not light.
  - On the unsigned metric the phone pulse is the fireball: 88-100 % of the peak in its first frame. Then comes a dip as the fireball leaves, and a smoke hump of up to **9.9 %** of the peak in 3 of 6 shots.
  - So the area level reads as the fireball, a small dip, then smoke building. Per pixel it is still one flash (count 7, not 9).
  - 152 px (3.1 %) go background → fireball → 0.13 below the background under the smoke → back. Their return merges with the next rise, so it adds no transition.
- **Phone turbo "3.5 % second rise":** CONFIRMED in kind, with a different number.
  - The signed re-rise is 4.1-5.1 % at +100 ms, at 2 of 5 phases; at the other 3 it is 0.
  - Unsigned it is 1.9 %.
  - Per pixel the largest reversal is 0.015 L (0 px at 0.02 or more).
  - It is summed light where the clouds overlap, not a visible flicker. Accept it.

## Gap to the barrel mouth (does it read in motion?)
- **Maker's definition** (distance from the barrel pixels to the MUZZLE-layer pixels, with the smoke included):
  - Desktop: **0 px in every frame at every phase**. The rising smoke touches the barrel.
  - So the maker's "2.8 / 4.5 px" does not come from that definition. It matches my **fireball-only** isolation instead.
- **Fireball-only isolation** (`variants/new2_fbiso`: smoke alpha set flat to 0, bezier handles removed; measure-only):

| case | gap per phase (0 / 4.17 / 8.33 / 12.5 / 15 ms) | maker |
|---|---|---|
| desk normal | 2.8 / 1.4 / 4.1 / 4.5 / 4.1 px | 2.8 / 4.2 / 2.2 / 4.5 / 4.1 |

  Both max at 4.5 px. The per-phase values differ because the maker's shot-to-phase mapping is different; I report the max over shots 1-2.
  - Desktop turbo: 5.0 / 6.3 / 6.3 / 6.3 / 5.8 px, CONFIRMED.
  - Phone: 0 px, CONFIRMED.
  - Every phase shows at most 2 fireball frames, CONFIRMED.
- **Look** (`verify/look_new_vs_new2_desk-bl-normal_shot1.png`, `look_r2_phone.png`): at +27 ms the fireball is at half alpha behind the rising smoke, and the smoke bridges the gap. It reads as a flash going into a cloud at the mouth, not a flame floating away. **ACCEPTABLE.**
- The sliver is visible only in the fireball-only isolation. In turbo it lasts one frame (6.3 px) and sits under the previous cloud.

## New slots need no js change: CONFIRMED
- `cannon-rig.js` draws `drawOrder` by attachment and skips nothing by name. `clipBounds` unions every visible slot over `GUN_CLIPS`. `restPixels` uses only carriage and barrel.
- Every run loaded `data-rig=spine` with 0 page errors, and the fireball slots render (alignment 0).
- **INT-C2 note:** `fire_reduced` is still invisible after a normal shot (flip+200: slot `muzzle_a` null, alpha 0; track 1 = `muzzle_a` done), the same as round 1. Reduced motion from load draws it (L added 374.8).
  - Because the fireball keys live in the same `muzzle_a`/`muzzle_b` clips, `setEmptyAnimation` on tracks 1 and 2 covers the fireball slots too.
  - `clearTrack` would freeze whichever slot is mid-fade.

## Items
1. **Numbers reproduce:** mostly. 5 refuted: R1 turbo red, R2 area, R3 phone onset range, R4 draw order, R5 recoil 54. All the others are confirmed within 1 transition and 0.03 area points.
2. **Compact pulse:**
   - Desktop: PASS.
   - Phone: PASS per pixel, with a residual at area level (fireball, dip, smoke hump of up to 9.9 %).
   - No one-frame smoke pop.
   - No flicker, per pixel or in phone turbo.
3. **Gap in motion:** PASS (veiled by the smoke; fireball-only at most 4.5 px normal and 6.3 px turbo, for 1 frame).
4. **No js change needed:** PASS.
5. **Atlas and live rig unchanged:** PASS (below).

## BACKLOG (ranked)
1. **Correct RESULT.md:**
   - Turbo red is 0-14 by phase and fails at 2 of 5 phases, not 6.
   - The worst area is 12.14 %.
   - The phone onset is 44-67 %.
   - `fireball_b` draws above `muzzle_a`.
   - The recoil reaches 54 in turbo.
2. **Turbo red at phases 0 and 15:** 7 px, on the fireball's saturated orange edge. Knob: desktop turbo fireball alpha 1 → 0.5 is already in; in turbo only, a fireball peak at about 0.85 (or no orange fringe) should drop red below 7. Predicted, not measured.
3. **Phone smoke hump (9.9 % unsigned):** start the phone smoke ramp earlier, while the fireball is still held, so the dip at +33 closes. Watch that a re-rise after the fireball exits does not add transitions (the maker's r2e/r2i lesson).
4. **Draw order:** put `fireball_b` below `muzzle_a` (setup order `fireball_a`, `fireball_b`, `muzzle_a`, `muzzle_b`) so the claim holds. The expected effect is ≤ 0.012 L; cosmetic.

## VERDICT: PASS-with-residuals (rig) · RESULT.md has 5 refuted claims to correct
md5 BEFORE == AFTER (live `art/r3/rig/v2`): 8c578bf1 / a3a5a5b0 / 66ff13c4 / 0bb802bc / atlas 964b1fd8 / png 06429d1b. `new2/` is unchanged (c2214eb2 / cb91e9a1 / b49d3eb0 / 0bb802bc). `node _build-rig-data.mjs --check` reports current.

**Files (under `verify/`):**
- Round-2 scripts: `run_r2.sh`, `run_r2gap.sh`.
- Analysis: `gv_r2shape.py` (signed curve), `gv_abs.py` (unsigned), `gv_mono.py` (per-pixel reversals), `gv_gap.py`, `gv_sheet.py` (`GV_PAIR=new,new2`).
- Numbers: `numbers/new2__*.json`, `numbers/new2_fbiso__*.json`, `numbers/r2*.log`.
- Raw frames: `C:/Users/Erstr/swoobz-archive/keno-s10-muzzle-verify/{new2,new2_fbiso}/`.
