# PROOF ROUND 3: independent motion judgement (aliveness-director, claude-opus-5-5, 2026-09-25)

**Verdict: SHIP-TO-INTEGRATION**, with three ride-along items. None of them needs another baked proof round.
Every GO item reads at 1x game size: the hood tip, the near-arm pump, the profile eye, the look-ahead (8 f), the stop, the ground and the cloak edge.
Two asks land only partly. The far arm on step 2 is invisible, so drop it. The perk grin gains only about 1 px over R2, and contrast is the lever there, not scale.

Method: I pulled ffmpeg frames from `video/thief-main-1x|3x`, `I-8-1x|3x`, `I-15-1x`, `focus-stop-main-1x` and `cyan-main-1x` into %TEMP% and deleted them afterwards.
Crops track the root from `build/timeline.json`. The 1x game frames are shown with NEAREST upscaling only, and 3x is used only to explain what 1x shows.
I read consecutive frames over full cycles: thief-main k100-k134 is one complete 556 ms cycle, every 2 frames.
Maker numbers from `BUILD-LOG.txt` appear below only as labelled diagnostics.
QUIET-BOX-CONFIRMED.txt was absent at start and at write time.

Evidence sheets (all here):
- `sheet1-side-walk-cycle-1x.png`: full cycle, R2 over R3, 1x x5 nearest.
- `sheet2-arm-tip-1x-3x.png`: near arm 1x and 3x, the far arm on step 2 at 3x, the hood tip at 1x.
- `sheet3-lookahead-stop-drape.png`: look-ahead and turn at 1x, the side stop I-8 at 1x and 3x, the hem/drape at 3x.
- `sheet4-cyan-perk-mouth-1x.png`: the perk run and mouths at 1x.

## 1. Thief side walk at 1x: MET (the far arm is NOT MET, so drop it)
- **Direction:** yes. The silhouette is no longer a closed bell.
  - A pointed hood tip sits at the top-rear on every frame, about 3 px behind the hood line (sheet 2d, k100-k133). It gives the side figure a front and a back.
- **Tip is the hood's own point, not a tail:** yes. It is the same cloth tone, with no seam or notch, and it stays attached in every pulled frame.
  - It reads as a peaked hood streaming back, not as a separate appendage.
  - The flick is barely perceptible at 1x (maker p-p 0.9 px). The tip carries direction by its shape, not by its motion. That is acceptable, so do not add wobble.
- **Arm swing:** visible on step 1 and attached.
  - At k100-k106 the stub crosses the cloak front edge by about 2 px for about 6 frames (sheet 2a/2b).
  - It then travels back across the cloak on step 2 (sheet 1). It never looks detached: the root stays inside the cloak and the neck is wide.
- **Head, torso and cloak together:** yes. They lean and bob as one mass, and the tip trails the hood by its lag.
- **Equal steps, no limp:** yes.
  - Bob, lean and tip are identical on k102-k116 and k118-k134 (sheet 1). Maker diagnostics: half-cycle energy 1.06, top and low rows equal.
  - The arm breaks the outline only once per cycle. That is the natural near-arm rhythm of a side walk, and it does not read as a hitch.
- **Far arm on step 2:** NOT VISIBLE at 1x or at native 3x in any frame, k114-k124 (sheet 2c). Maker: peak 0.33 px, 0.6 px2 on one frame.
  - It adds nothing the player can see. **Drop to near-arm-only** (C-3 fallback). Jev leans the same way: DROP 0.79, confidence 0.58.
- **Drape trail vs R2:** the trail length is kept. The rear panel still streams back at W1 and W3 (sheet 3d).
  - R2's lifted rear/front hem-corner flutter is gone, and the hem is level. That is calmer but grounded. I rate it as good as R2 for the walk read; the user decides on taste.

## 2. Profile eye, and the 3/4 head only on the look-ahead: MET
- The walk eye is now a clean cyan oval of about 3x3-4 px at 1x at the front of the face, facing travel. R2 had a 2 px sliver (sheet 1, every frame).
  - This is the biggest single readability gain of the round: the figure has a face and a heading.
- The 3/4 head appears only on LA frames: R3 k143-k150 in thief-main (sheet 3a).
- On k142 to k143 the head visibly changes: the face opening widens, the eye grows and swings toward camera. It still reads as a deliberate head turn.
  - The contrast between profile and look-ahead is smaller than in R2, because the profile eye is now bigger. It is still clear, so do not grow the profile eye further (E3 bound).
- Maker E1 target (w >= 3, h >= 4) is a MISS at 3x3 in the worst phase. I see a readable eye in every pulled walk frame, so no action.

## 3. Turn and look-ahead: MET
- R3 look-ahead starts at k143 (8 f = 133 ms) vs R2 k142 (9 f).
- The tip stays on through the look-ahead with no pop (sheet 3a, top-rear of the hood k142 to k143).
- The body turns to front on the turn frame k151. Nothing waits for the head.
- I-15: the front-walk head turns L, re-aims R on the change frame k43, and the cancel lane returns to plain walk on k43. Direct.
- Control feels direct: the want shows as a head gesture only, and body timing is identical to R2.

## 4. Stop: MET
- Side stop I-8 (sheet 3b/3c):
  - On the release frame k47 the lean snaps back (the brake).
  - Hood and tip follow through forward and up over k50-k58, then settle into a stable profile rest by about k66-k70. That is about 20 frames, a decaying settle with no pop into idle.
- Front stop in thief-main k201-k224: squash-and-settle, visually identical to R2 (already approved).
- Ground: the shadow-to-hem gap is constant from walk through stop to rest. The lowest orange row in my 3x pulls stays within +-1 hi-res row from k40 to k86: no sink and no float.
  - The R3 lane is the raw export json (maker G 0.333 px at alpha 64, renderer has no bone writes).
- Watch item: at k51-k57 the tip whips to a tall upright point for about 100 ms. It reads as follow-through, not as a horn, and it stays inside B4 per the maker.

## 5. Cyan: PARTLY (expression readable, gain vs R2 small)
- Calm smile (thin line) vs perk grin (open dark D): clearly different at 1x (sheet 4, k10 vs k30-k48).
  - With the wide eyes, the perk reads as an enthusiastic take.
- R3 1.10 vs R2 1.00: the grin is only about 1 px wider and taller at 1x. The limiter is contrast, not size: dark teal on teal.
  - Maker M-b width targets MISS: 8 front and 7 side.
- No talking or flicker. Runs: smile 400, o 100, grin 333, smile ... ms. One held grin; the calm smile returns at k50.
- Squash and stretch are still present: a crouch at k20 and a stretch snap at k24-k26. Maker Z4: 41.3-50.4 px, not normalised.

## 6. Regressions and 1x artefacts
- **Hem flutter lost (mild, taste):** R2's lifted hem corners at W1/W3 are gone because of the level drape (sheet 3d, 2c). The trail is kept; the flutter is not. The user decides.
- **Dark halo in front of the reaching arm (new, because the arm now leaves the outline):**
  - A 1-2 px darker rim or smudge sits ahead of the stub at k102-k104 (sheet 2a/2b). It is barely visible on the maroon floor. Over bright lava it will show more.
  - Plate-only fix: stub-L halo, one component at alpha >= 16.
- **Cloak-corner line behind the hood at wf8/9 (maker L2, 0.3 px wide):** not visible at 1x in my pulls (sheet 2d k118-k121). Low priority.
- **Cloak-edge islands:** R2's front-chest islands are gone in R3 (focus/cloak-edge-stills.png plus my 3x pulls). Maker: alpha-64 residue of 1-3 hi-res px only, invisible at 1x.
- No regression in equal steps, the look-ahead, the front stop, the celebrate timing or the cyan heights.

## 7. Ranked backlog (ride-along with integration, no new baked round)
| # | owner | change | visible effect at 1x |
|---|---|---|---|
| 1 | rigotty (spec ok by animotty) | Drop the far stub: remove slot `S_stub-R` from the side walk, or zero it everywhere. It is near-arm-only, per C-3. | None, which is the point: it removes an invisible part and one A9 risk. |
| 2 | plateotty ($0) | Clean the stub-L halo: one component at alpha >= 16, and trim the dark shadow fringe on the hand end. | Removes the dark smudge ahead of the reaching arm, especially over lava. |
| 3 | plateotty, then the user looks | Cyan grin contrast: a darker mouth interior plus a lighter lip rim, or a small tongue tone, on `mouth-grin` only. The calm smile stays unchanged. | The perk grin pops without a bigger scale. The user decides; it is optional. |
| 4 | plateotty ($0) | Erode the hidden top-rear corner of side `cloak-L`, the same way as P5. | Closes maker L2. Not visible today; this is hygiene. |
| 5 | user | Taste: level drape vs R2 flutter. | Keep the level drape (my recommendation), or ask for the (b) per-pose fallback. |

Do NOT: raise the tip flick, add a far-arm reach past A10, grow the profile eye, or scale the grin beyond 1.10. At this size, each of those buys wobble or a tail, not read.

## 8. Only in the running game (confirms spec v4 §4 G1-G11, plus these)
- **G12** Tip, arm and eye against the real maze: the bright lava rows cut tip contrast (sheet 2d k127-k133). Check it over lava, walls and pellets, and under the HUD.
- **G13** Look-ahead frequency in real play: it should read as a special gesture, not as constant head-flicking, when the player queues turns every few cells.
- **G14** The perk grin and the calm smile at real DPR and with filtering (G9): a 1 px mouth delta can vanish with linear sampling.
- **G15** The arm-poke rhythm at real walk speeds on 90/120 Hz: the stub is out for about 6 frames at 60 Hz. Check that it does not strobe or vanish at other rates or on dropped frames.
- **G16** A cyan and thief pass under the thief (ghost overlap): cloak edges and the eroded P5 band, where sprites overlap.
- Aliveness perf gate: UNVERIFIED. This is a baked proof, so the 60 fps with both rigs (G1) is the exit criterion of the integration step. No rubric total is claimed here.

Jev (jev-1.13.0, one call, asked AFTER this judgement on my own observations, so it echoes me):
- verdict SHIP_TO_INTEGRATION 0.49 / NEEDS_A_NARROW_ROUND 0.49 / NEEDS_A_ROUND 0.02, confidence 0.24. That is below 0.5, so it is not used; the verdict is mine.
- far_arm DROP_NEAR_ARM_ONLY 0.79, confidence 0.58.
- judgement_needed (noul) 0.91: the far arm, the drape and the grin contrast are taste calls for the user.
