# PROOF ROUND 3c: narrow follow-up judgement (aliveness-director, claude-opus-5-5, 2026-09-26)

**Verdict: SHIP-TO-INTEGRATION.** Cyan GO item 5 is now **MET**. The thief side walk improved where it should and nothing else changed.

Scope: the two open points from `proof-r3-judge/JUDGEMENT.md` (cyan item 5 = PARTLY; the dark smudge at the reaching arm), plus the final call.
Method:
- I pulled every frame of `proof-r3c/video/cyan-main-1x.mp4` (416), `proof-r3c/video/thief-main-1x.mp4` (394) and `proof-r3/video/thief-main-1x.mp4` (394, for R3 vs R3c) into %TEMP% and deleted them afterwards.
- Crops track the character: the cyan body hue for cyan, and the thief's cyan eye as the anchor for the thief.
- Everything is TRUE 1x game px, upscaled NEAREST only. Diffs are max-channel |a-b|; codec noise in these clips is <= 21.
- Plate provenance: the export `mouth-grin.png` / `mouth-grin-side.png` are md5-equal to `plates-v4b/cyan/images/` (b7a8951b / 9dc4158b). R3 had different plates (1a44f47f / b6fd10f9).
- QUIET-BOX-CONFIRMED.txt was absent at start and at write time.

Evidence:
- `sheet1-cyan-perk-taunt-grin-1x.png`
  - Top: perk run k10-k70 and taunt run k250-k330, R2 row over R3c row, x6.
  - Bottom: the mouth crop of EVERY frame from k26 to k53 (R2 over R3c at x8), plus the true 1x pixels.
- `sheet2-thief-arm-r3-vs-r3c-1x.png`: near arm at the cloak front edge, k98-k109 and k126-k132. Rows are R3, R3c and diff x4, at x10.

## 1. Cyan perk grin at 1x: MET
- **Clearly enthusiastic vs the calm smile:** yes.
  - The calm smile (k10, k60) is a thin dark curve.
  - The perk grin (k30-k49) is an open dark D with a near-white upper-teeth strip inside a darker rim.
  - At 1x the teeth strip is the brightest thing on the face after the eye whites, so the grin now reads at a glance. The R2 dark-teal D did not (sheet 1, rows 1-2).
  - Per frame, R3c differs from R2 on 26-33 face px in all 20 grin frames, with a max luma gain of 169-184.
- **Calm-vs-enthusiastic difference kept:** yes.
  - Calm smile, the "o" (k24-k29), idle and float are unchanged vs R2: max diff 12-21, 0 px above 25.
  - The gap between the two expressions is now bigger, not smaller.
- **Same character:** yes. Same body, eyes, palette and silhouette.
  - The teeth white matches the eye-white tone, so it reads as part of the same toy and not as a pasted decal.
- **Not a talking mouth, no flicker:** yes.
  - There is one swap in at k30 and one swap out at k50, with 0 px changed at k28-29 and k50-52.
  - The strip is present in every one of the 20 hold frames (sheet 1, bottom). Its size only follows the body bob at k46-k49; nothing blinks.
  - Runs are unchanged: smile 400 / o 100 / grin 333 ms.
- **Taunt grin:** still reads, and a bit better.
  - Same plate. It is visible on every sampled frame from k252 to k318 (14-21 px changed per frame), and 0 px change before k251 and after k321.
  - It reads as a cheeky open grin. The side taunt grin (face card) shows the same teeth strip.
- Squash and stretch are untouched: the crouch at k20 and the snap at k24-k26 are identical to R2.

## 2. Thief side walk after the far-arm drop and halo removal: IMPROVED, no regression
- **Dark smudge at the reaching arm:** lighter. It is not a hard dark lump any more.
  - Over the whole cycle k98-k134, R3 vs R3c differs ONLY at the lower rim and tip of the near stub: 3-19 px per frame. R3c is 18-40 luma lighter there (sheet 2, diff row).
  - At k102-k104, where the stub meets the cloak front edge, the dark notch R3 showed is now orange-brown, in the cloak's own shade.
- **Far arm dropped:** no visible change. On the step-2 frames k114-k124 the diff is codec noise only, which confirms my r3 read that it was invisible.
- **Unchanged:** silhouette, hood tip, profile eye, bob, lean and equal steps. The diff outside the stub is <= 7 on lava and at noise level on the figure.
- **Watch, not a defect:** with its darker underside gone, the stub's lower edge is a little softer at k128-k132. The stub still reads as an arm in every frame, and its top and front edges carry it.

## 3. Final verdict: SHIP-TO-INTEGRATION
- All five GO items read at 1x in the baked proof. Items 1-4 were already MET in r3 and were not touched visibly in r3c; item 5 is now MET.
- Taste call left to the user: level drape vs R2 hem flutter (R7). My advice is unchanged: keep the level drape.
- Only in the running game (unchanged from the r3 list, G12-G16):
  - G14 now matters most: check the teeth strip at real DPR with linear filtering. It is 1-2 px tall, and filtering can grey it toward the body teal.
  - G12: check the stub against lava, walls and pellets.
  - G1: the 60 fps perf gate with both rigs, which is UNVERIFIED here because this is a baked proof. No rubric total is claimed.

Jev (jev-1.13.0, one call made AFTER this judgement on my own observations, so it echoes me; `jev-request.json` / `jev-answer.json`):
- grin MET 0.99, confidence 0.99
- thief IMPROVED_NO_REGRESSION 0.90, confidence 0.86
- verdict SHIP_TO_INTEGRATION 0.90, confidence 0.79
- judgement_needed (noul) 0.69: the drape taste call
