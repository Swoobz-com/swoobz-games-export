# REVIEW: INT-C3 softer muzzle flash, r1 (`new/`) vs r2 (`new2/`) (artotty, 2026-09-27)

Dispatch: Jev route → artotty 0.94 (conf 0.91), `output/jev/s10-muzzle-art.json`. Read-only on the rig; this file is the only write.

**What I looked at:** the compare sheets at native size and zoomed 2-3x, frames 0-11 of each case in `render/compare_new_vs_new2/` (desktop bl + br normal, desktop turbo, phone normal + turbo) and `render/compare_orig_vs_new/desktop-normal`. The art target was `concept/s9-art-target/01_target_desktop_1920x1080_r2.png`. I also took my own pixel samples from the sheets (below).

**Brief (Tim, 2026-09-26):** one compact light pulse per shot and a smooth decay. The sense of power comes from recoil, smoke and sound.

**Sound:** the renders are silent, so I did not judge sound. The softer look depends on a boom with real low end. Cannon C was chosen in S9 but is not in the game yet. Tim should only sign this off with the sound playing.

## My measurements (from the sheets, same pixels in r1 and r2)
| reading | r1 `new` | r2 `new2` |
|---|---|---|
| fireball saturation, first lit frame, desktop | S 0.62 | **S 0.45** (the smoke veil desaturates it) |
| fireball saturation, first lit frame, phone | S 0.63 | S 0.52 |
| fireball frames visible, desktop normal, phase 0 | 3 (f1-f3) | **1** (f1 only) |
| smoke over water, colour (b − r) | +18..+26 | **+43..+50** (cool cyan-grey) |
| smoke over water, ΔL at plateau, desktop / phone | +0.16 / +0.065 | +0.12 / +0.05 |
| smoke onset | 0 → 0.8 in one frame (pop) | ramps over 3 frames, no pop |

## Per layout and cadence
| case | (1) still reads as a powerful shot? | (2) compact and clean? |
|---|---|---|
| desktop normal 340 ms (bl, br) | **Mostly.** Recoil (~21 px barrel travel) plus the cloud say "a cannon fired". The ignition beat is weak: at phase 0 you get one 17 ms frame of a peach-grey glow. | Compact, yes. No pop. **Not clean:** the smoke is drawn over the fireball and turns the flame into a muddy peach glow (S 0.62 → 0.45). |
| phone normal 340 ms | **Yes.** The fireball is held at alpha 1 and reads as a veiled flame. The cloud is big relative to the cannon. | Compact and mostly clean. The veil is milder (S 0.52). |
| desktop turbo 150 ms | **Yes.** The rhythm of the recoil and the standing haze carry it. A soft fireball is right at this rate. | Clean; one pulse per shot. Every second fireball sits under the previous cloud (draw order, known). |
| phone turbo 150 ms | **Yes**, same as desktop turbo. | Clean. |

**(1) Power.** On normal desktop, r2 carries the shot with recoil and smoke, but only just. The smoke is weaker than it needs to be for that job. At alpha 0.6 over cyan water it goes cool cyan-grey and wispy (b − r ≈ +45), so it reads more as mist than as gunsmoke. It also drifts away from the golden-hour register, where the concept's fire and light are warm. On phone and in turbo the shot still reads well.

**(2) Pulse.** The pulse is compact and the decay is smooth, with one peak per shot and no pop. That part is solved, and it is a clear gain over r1's smoke pop. What is not clean is the one desktop frame where the flame sits under a 30-40 % smoke veil. The maker is right that it is "maybe too soft". I would call it muddy rather than soft, and it can be fixed without adding light.

**(3) r1 vs r2.** In a single still, r1 reads more as a shot: a crisp three-frame flame ball. But its biggest beat is the full-size white cloud popping in, and that is exactly what the brief wants removed. **r2 is the better base**: calm, one pulse, smooth tail. It is only missing a clean flame. Jev echo: r2 0.98.

## (4) Knobs if r2 is too soft, ranked (no brightness increases; each needs a gateotty re-measure)
1. **Draw order (JSON).** Move `fireball_a/b` *above* `muzzle_a/b` in the slot order, and keep every alpha key as it is.
   - Target: the first-frame fireball S ≥ 0.58 on desktop (now 0.45) and the flame edge reads crisp at 1x.
   - Peak L does not change, because the same plate sits at the same alpha.
   - Must hold: MUZZLE ≤ 7/7 at normal, one-frame rise ≤ 45 %, one peak.
   - Risk: on phone the fireball darkens the background under it, so when it leaves, the smoke under it is uncovered in one frame. Measure it; if that pushes the count up, apply this knob on desktop only.
2. **Fireball shape (JSON, constant scale keys, no swell).** Stretch the fireball bone along the barrel axis, about scaleX 1.2 / scaleY 0.95, held flat for its 32 ms.
   - This reads as a directed blast, not a glow. Per-pixel luminance does not change.
   - Footprint about 1,309 → ~1,550 px. FINAL area stays under 12.5 % (limit 25 %).
   - It also covers some of the 2.8-4.5 px barrel gap.
   - The scale must not change during the 32 ms. A ramp adds transitions (BUILD-LOG gotcha 2).
3. **Warm smoke plate (atlas, plateotty; JSON cannot do this because the renderer ignores RGB tint).** Recolour `muzzle_flash_2` to a warm cream at the same luminance.
   - Target: over water, b − r ≤ 0 (now +43..+50). ΔL within ±0.01 of now (+0.12 desktop / +0.05 phone). Saturation stays low, so the red-flash count is untouched.
   - This makes the smoke read as hot gunsmoke and ties it to the golden hour. It is the strongest "power without light" knob, but it needs a new plate plus a P0-source record.
4. **Denser smoke core at the muzzle (atlas, plateotty).** Give the first ~30 % of the plate from the muzzle a more opaque core; the trailing lobes stay as they are. Peak slot alpha stays 0.6.
   - The shot gets a compact blast puff again, like orig's, without the pop.
5. **Last resort, costs red.** Hold the desktop fireball at alpha 1 for its 32 ms instead of 1 → 0.5, as phone already does. This is not above r1's peak, but desktop red was 4 with the fade, and this could push it back toward 7. Only try it if 1 and 2 are not enough; the limit is red ≤ 6.

**Do not:**
- raise the smoke peak above 0.6 (at 0.8 the smoke was the dominant light, dL +0.205);
- keep the fireball past 0.032 s;
- let the smoke rise again after the fireball (r2e 9, r2i 11);
- add camera shake. Recoil is already 31-42 on the per-pixel counter.

## Cohesion
One world? Mostly. The cannon, recoil and fireball plate match the toy-harbour register. The cool mist-coloured smoke is the one element that does not match the golden-hour art direction (knob 3). This is not a blocker for INT-C3; it goes on the backlog.

## Backlog
| # | asset | problem | fix | owner |
|---|---|---|---|---|
| 1 | `new2` slot order | flame muddied under the smoke veil on desktop (S 0.45) | knob 1, then re-measure | rigotty → gateotty |
| 2 | `new2` fireball bone | reads as a glow, not a blast | knob 2 | rigotty → gateotty |
| 3 | `muzzle_flash_2` plate | cool cyan-grey mist over water, off golden hour | knob 3 (+ 4) | plateotty → gateotty |
| 4 | sound | power leans on the boom; no render has sound | judge with cannon C wired in | integrator / Tim |

## VERDICT: YES-WITH-NOTES
r2 is the right answer to Tim's brief: one pulse, smooth tail, and recoil and smoke still say "cannon". It is ship-acceptable on phone and in turbo. On desktop at normal speed the flame is muddy for its one or two frames. Knobs 1 and 2 are JSON-only and add no light, and they should go in before or with the ship. Knob 3 is a follow-up for cohesion.

Jev echo, after my judgement (it echoes my observations and is not an independent check): verdict YES-WITH-NOTES 0.93 (conf 0.89); r2 over r1 0.98 (conf 0.97). The request/response are in the session scratchpad (`jev-muzzle-verdict.req.json` / `.json`).

---

# ROUND 3: `new3/` vs `new2/` (artotty, 2026-09-27)

**What I looked at:** frames 0-11 of `render/compare_new2_vs_new3/` (desktop normal at phase 0 and phase 15, desktop turbo, phone normal), at native size and zoomed 3x. The saturation below is from my own instrument: mean HSV S, sampled from the sheets.

## Saturation of the first lit frame, on my scale
| case | r3, on r3's own flame pixels | r2, on the same pixels | r3, on r1's flame pixels | r1 (reference) |
|---|---|---|---|---|
| desktop normal, phase 0 | **0.603** | 0.441 | 0.564 | 0.623 |
| desktop normal, phase 15 | **0.621** | 0.560 | - | - |
| phone normal | **0.605** | 0.483 | 0.577 | 0.626 |
| desktop turbo (peak 0.85) | **0.588** | 0.467* | 0.554 | 0.625 |
| phone turbo | 0.596 | - | 0.570 | 0.627 |

\* r2 on r1's flame pixels; the old round-2 sheet has the same phase and the same numbers.

- **The fair reading is on r3's own flame pixels, and there r3 clears my 0.58 target in every case.**
- Measured on r1's pixel set, r3 reads 0.564 on desktop, which is inside the maker's estimate of 0.556-0.574. It reads lower because the 1.2× stretch moved the flame off part of r1's footprint, and those pixels now show smoke.
- So the target is met at peak alpha 0.90. **There is no need for r3e**, which reaches peak 1 and sends desktop red back to 7.

## Per layout and cadence
| case | reads as a cannon shot? | flame readable? | harsh? |
|---|---|---|---|
| desktop normal (bl), phases 0 and 15 | **Yes.** A clean flame on 1-2 frames, then the 0.6 smoke; the recoil carries the rest. | **Yes.** Crisp orange edges and sparks, attached to the barrel (gap 0). The r2 muddy wash is gone. | **No.** |
| desktop turbo | **Yes.** It is the best of all rounds: every shot now shows a flame, including the ones under the previous cloud. | Yes (0.588, peak 0.85). | No. Turbo red is 0 at every phase. |
| phone normal | **Yes.** | Yes (0.605). | No. Phone red is 1-3 (r2: 7). |
| phone turbo | Yes | Yes (0.596) | No. 11 of 45 shots show a second peak on the signed light metric. I cannot see it in the frames, and gateotty put it down to overlapping clouds; leave it as a gateotty item. |

**On the 62 % desktop onset.** That step is the flame itself arriving: one compact pulse, which is exactly what the brief asks for.
- The core is pale yellow, not white, and its peak alpha is 0.90, under r1's.
- It covers a small area at the edge of the screen and is gone within 1-2 frames.
- It reads as a muzzle pop. The smoke that follows ramps in and decays with no second pop.

## Verdict r3: YES-WITH-NOTES. Integrate `new3/` as it is.
These notes do not block integration:
1. **Smoke warmth.** Over the water the smoke is still cool cyan-grey. The follow-up is knob 3 (plateotty: an atlas recolour to warm cream at the same luminance, with b − r ≤ 0 over the water). It adds no light.
2. **Sound.** Tim should judge this with cannon C playing; the renders are silent.
3. **The SC 2.3.2 knife edge** (muzzle 7 at normal speed, recoil 31-54) is a ruling for the orchestrator/Tim, not an art defect.

Do not raise the fireball peak to 0.92 or more for saturation. The target is already met on the right pixel set.

Jev echo, asked after I judged (not an independent check): YES-WITH-NOTES 0.68 (YES 0.28, NO 0.04, confidence 0.52, which is low). It put "onset harsh" at 0.15.
