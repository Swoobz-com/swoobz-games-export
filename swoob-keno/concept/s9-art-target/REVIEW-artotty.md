# REVIEW: S9 art-target concept (artotty, 2026-09-24, read-only)

> Artotty review: 8 files in `concept/s9-art-target/` against the owner's S9 brief, with `tripo-brief/ref/d14-full.jpg` as the quality bar. Viewport: desktop 1920x1080, checked at 100 % and 50 % (`05`).
Method: I looked at every image. I made 2-4x zoom crops comparing current and target (ships L/R, row 1, rows 2-3, chest, boat 31, kraken) and pixel-sampled water, edges and objects.
All coordinates below are in the 1920x1080 space of `01`. Routing: Jev route_review = artotty 0.98 / conf 0.96 (orchestrator).

## Per item

| Item | Grade | Evidence (01 coords) |
|---|---|---|
| Big ships | PARTIAL | Warm window lights MEET on both ships (L ~545,290 · R ~1350,285). Hulls are only a little rounder. The sails are still flat cards (L 760-900,130-330) with no fold volume, and the left cream sails have no emblem. The patches are mauve (rgb 138,73,87 @640,245) where the brief asks for a modest red one. A red heart-shaped pennant was added (~570,127) and so was a life ring (L ~680,335 · R ~1250,335). None of these were requested. |
| Play boats | PARTIAL | The hull is rounder and honey-coloured (rgb 206,138,69 @1010,570), and the 3/4 view reads. Against that: the sail is a flat anthracite plane with no cloth volume, there is no brass, and there is no red patch. Every boat got TWO unrequested life rings (boat 13 ~1040,545/585, boat 31 ~1225,765). |
| Rafts (3 variants) | MISSES | This is a regression from the current version. The rope tails and lashings are gone (the current game has them at 9/10/16/21/24, e.g. 682,555). The three variants have collapsed into one smooth "plastic" raft with no wear: the current worn log at 20 (~925,690) is gone. There is no contact shadow and no foam ring (compare 612-680,480-500 with the current image). |
| Numerals | MEETS | 40/40 are correct: Lilita, cream, with a compact shadow, sitting on the wood. They were composited from the real layer, and the orchestrator verified this. |
| Chest + gold light | PARTIAL | The coins are recognisable and the warm light pool on the water MEETS (rgb 232,228,153 @1100,720). The body and lid are flat orange (lid rgb 178,60,31 @1100,625) with NO iron bands and NO brass corners, and the lid interior is plain. There is a yellow-green smear under the chest at 1080-1140,700-760. |
| Water zones / reflections / contact | MISSES | Not clear teal: the water went green-grey (g ≥ b: 131,169,155 @960,320 · 113,188,161 @870,720). The zones are INVERTED: under-board 960,500 has luma 141, which is darker than the wall water (158 @470,760 · 169 @1450,760). Broken reflections exist only under the big ships (~560,375 · ~1240,380). There are almost no play-object contact shadows. |
| Lighting warm/cool | PARTIAL | The warm key reads (top edges, window glow, campfire). The shadows are not cool: the water shadows lean green, not blue-teal. The long golden-hour shadows are absent (the maker says so too). |
| Edge darkening + focus | MISSES | Left edge luma 137 against a board centre of 141, so there is no vignette on the left. The TL corner is a blown sun flare (rgb 253,230,181 @60,60) that pulls the eye away from the board. Only the right edge darkens (114). |
| Kraken detail | MEETS | One tentacle outside the right wall (1780-1880,170-310) with a ripple ring. The playfield is clear. Its tone is a slightly candy pink, which is acceptable. |
| UI / presentation | MISSES | The state contradicts itself: the marquee says "7 PICKED · 3 MORE ALLOWED" with PLAY and THIS ROUND 0.00 (1190,995) while the hit chest shows at 22. The board is at 0.80 scale (tile 76.8 px; the grid spans only 595-1325 = 38 % of the width, against ~54 % in d14). The cold slate bar with its cyan PLAY (520-1400,945-1015) fights the warm scene. |
| Cohesion with d14 | PARTIAL | Same fort and the same world. It reads less vivid and less "finished toy" than d14: d14 has saturated clear water, crisp rope rafts and chunky contact shading. The mood upgrade is real, but the object upgrade is not. |
| Game-size read (05) | MEETS* | At 50 % the numerals, boats, chest and hit glow all read. *The boat badges are ~6 px (05 at ~205,105), the same as the current game. That is outside this concept's scope, but it should be noted. |

## Verdict: NOT YET

The concept delivers mood (golden hour, window lights, chest glow, kraken). It does not deliver the thing the owner named as the main style example, which is the objects. The rafts got worse. The chest has no metal. The water is murky, not clear teal, and its zones are inverted. The UI state is self-contradictory.
Holistic cohesion: it reads as one warm world, but as a relit version of the current game rather than the upgraded target. It is not yet a picture you would hand a 3D artist as "build this".

## Ranked fix backlog (one round, ≤ $2.00 fal, nano-banana-pro/edit ≈ $0.15 per image)

Principle: stop asking a full-frame edit to upgrade objects, because it only holds the layout by not touching them. Instead, generate the hero objects separately, grade the plate in code, and composite onto the locked layout.

1. **Rafts a/b/c (MISSES, highest impact, $0.30).** One call, 1 image, 2K 16:9. Inputs: the three current variants cut from `art/s8/raft_idle.png` (Image 1), a crop of d14 rafts `d14-full.jpg` 460-1540,820-920 (Image 2), and a crop of the left-ship hull from `01` (Image 3, material). Prompt for three blank-top rafts side by side on flat mid-grey (#808080), in the same 3/4 camera and the same footprint. Each raft needs thick rope lashing across both ends with a loose tail, rounded log end-caps with growth rings, a warm top and cooler sides, and one individual repair per variant (a patched plank, a split log, a rope splice). No numerals. Re-roll once if a variant loses its silhouette.
2. **Water regrade + vignette (MISSES, $0, PIL over `_work/f_nonum` plate + `water_mask.png`).** Inside the mask, shift the hue toward teal so that b ≥ g everywhere. Targets: beach shallow rgb ~150,220,205 (the 960,320 area); under the board calm and LIGHT, rgb ~90,200,200 at luma ~175; wall bands 60 px deep, darker, rgb ~40,125,140 (470,760 / 1450,760). Radial vignette ×0.80 at the corners and ×1.0 within 500 px of the board centre (960,660). Clamp the TL flare to luma ≤ 190. Cool the shadow lift (+6 b in the darks).
3. **Chest (PARTIAL, $0.15).** One call. Inputs: the current chest crop (1040-1160,580-710 of `00`) and `tripo-brief/ref/d14-chest-beach.png`. Ask for dark honey wood, two riveted iron bands on the body and lid, brass corner caps and hasp, a lid interior with visible planks, and a heaped recognisable coin pile. Grey bg. Keep the lid angle and the lid height (it must stay inside the row gap, not over row 2's numerals at ~1050-1130,555). Composite the existing water light pool underneath and paint out the smear at 1080-1140,700-760.
4. **Play boat (PARTIAL, $0.30 = 2 takes).** Inputs: `art/s8/boat_idle.png` (camera/footprint) and `tripo-brief/ref/d14-boat-a.png`. Ask for an anthracite sail with real cloth volume and soft folds, a cream skull, one small red patch, a brass oarlock/cleat, a thick rope, and a rounder honey hull with a lit rim. Specify "NO life rings, no extra props". Composite this one boat at all 6 anchors (3, 13, 18, 27, 31, 36), each mirrored or with a slight variation.
5. **Big ships (PARTIAL, $0.30).** One call per ship, each on a 2x crop (L 500-830,80-380 · R 1100-1400,50-380 of `01`). Ask for billowed sails with folds; left ship cream with ONE modest red patch (replacing the mauve ones) and a small emblem; right ship anthracite. Keep the window lights and hull silhouette. Remove the heart pennant and the hull life rings.
6. **Contact layer ($0, procedural).** For every raft, boat and the chest: a soft ellipse contact shadow (multiply rgb 30,70,80 @ 35 %, 1.15x the footprint, blur 6 px) plus a 2 px broken foam ring (#EAF6F2 @ 50 %). Offset the shadows toward the lower right by 4-6 px so the low-sun direction reads.
7. **UI state + scale ($0, re-capture).** Capture the production strip AFTER a real draw: `S8draw.run({draw:[10 numbers incl. 22]})`, where the board shows the same count of hits as the marquee/THIS ROUND with a non-zero value. Or keep the pre-draw capture and show NO hit (closed chest). Capture at the real game layout (S = 1.15, board higher) instead of the 0.80 preview fit. Grade the bar to a warm slate (#2A2622 bg, brass 1 px rim #B8904A). Leave PLAY's cyan as the one accent.
8. **Reserve (~$0.45)** for re-rolling the worst object after compositing. Do NOT spend it on another full-frame repaint.

## Must NOT change

- Camera, framing and the fort layout of `_work/f_nonum.png`. The 8x5 grid positions, with 33 rafts, 6 boats and 1 chest in the same cells.
- The numeral layer (Lilita One, cream #F6E8C6, compact shadow). It is composited LAST, from the real preview, and is never AI-drawn.
- Badges anchor at the top-left of each boat/chest, and none may be covered.
- Spatial rules: sails and the open lid may rise into the row gap but never over a numeral or badge of the row above. Nothing floats (no coins on the water). The production money strip layout stays as it is.
- The kraken stays single, outside the wall, off the playfield.

## Round 2 (delta check, read-only, 2026-09-24)

Method: I compared round 2 against round 1 using 2-4x side-by-side crops (row 1, rows 2-3, row 5 right, chest, both ships, rafts 11-12). I pixel-sampled the same points as in round 1 and viewed `05` at half size. The ring markers are the miss rings from the preview draw (NOTES.md:37), not generation artefacts.

| Item | R1 | R2 | Evidence (01 coords) |
|---|---|---|---|
| Big ships | PARTIAL | MEETS | The left sails are billowed with a red patch (~645,240). The heart pennant and the life rings are gone. The right ship has a red patch (~1275,235) and its sails are only slightly fuller (a note, not a block). |
| Play boats | PARTIAL | MEETS | Anthracite sail, cream skull, red patch, brass and rigging, and no rings. Note: the same sprite is used 6 times. |
| Rafts | MISSES | PARTIAL | Rope, tails and repairs are all there (a dark replacement log at ~835,585). But the rafts read as pasted on. The top face went darker and redder (166,103,66 at 895,680; R1 was 208,122,66). The foam dashes float about 6 px below the log ends (~900,592). They are stretched up to 14 %, and all 33 share one flat light with no tilt. |
| Numerals | MEETS | MEETS | 40/40 correct. |
| Chest + gold | PARTIAL | PARTIAL | The metal is now fixed: iron bands and brass corners at ~1085-1125,670-690. Everything else regressed. The chest is dark brown (body 118,82,48 at 1100,675; lid 72,49,32 at 1100,625), off the honey wood. The coins are dull (213,144,68 at 1095,660; R1 was 250,242,139). The water light pool is weaker (173,201,164 at 1100,720; R1 was 233,229,153). |
| Water zones | MISSES | MEETS | Shallow luma 192 at 960,320, under the board 181/190, walls 116/119, and b ≥ g everywhere. Note: flatter than d14. |
| Contact / reflections | MISSES | PARTIAL | There is a contact band (105,159,164 at 912,703 against open water 104,202,208), but the foam is detached (see Rafts). |
| Lighting | PARTIAL | MEETS | Warm key, and the wall shadows are now cool teal (50,133,148). Long shadows are still absent (a note). |
| Edge darkening | MISSES | MEETS | Left edge 112, right 98, top 108, against a board centre of 150. The TL flare is down to luma 156. |
| Kraken | MEETS | MEETS | Unchanged. |
| UI / presentation | MISSES | PARTIAL | The state is consistent: "1/7 · NO PAY" at 960,35 and −1.00 at 1210,996. The board is still at 0.80 scale (grid 595-1325, 38 % of the width), and the bar is still cold slate. |
| Miss rings | – | PARTIAL | This is a legitimate state, but it is drawn as a grey hairline over the numeral that reads as a debug artefact at 1:1: 2 (~728,448), 7 (~1190,448), 11 (~825,555), 39 (~1190,878). It is invisible at 50 %. |
| Cohesion with d14 | PARTIAL | MEETS | The water colour and object finish are now in the d14 family. The water is less lively. |
| Game-size read (05) | MEETS* | PARTIAL | The chest at 22 (05 ~548,328) is now the weakest read on the board, and the hit no longer pops as it did in R1. Badges are still ~6 px. |

**Verdict R2: NOT YET, but close. Only $0 fixes remain; do not spend the $0.82.** The objects and water now carry the brief. What stops it from being the target image is the one item the owner named explicitly: the chest's gold light. At game size the hit reads worse than in R1. On top of that, the rafts read as pasted.

### $0 fixes that lift a grade (ranked, code/compositing only)
1. **Chest regrade + glow (Chest → MEETS, Game-size → MEETS).**
   - Apply curves on the chest layer only, masking out the iron bands. Body toward ~170,110,60, lid interior toward ~130,80,45.
   - Recolour the coins to gold: mids 250,215,110, highlights 255,245,190.
   - Add an additive radial glow (r 45 px, 35 %) at 1098,655, and a warm rim light on the top edge of the lid.
   - Restore the water light pool to luma ≥ 215 at 1100,720.
2. **Raft seating (Rafts → MEETS).**
   - Fit each raft by uniform scale inside its cell, never stretched, with 0 % aspect error.
   - Lift the top faces about 15 % toward 200,120,66.
   - Give each raft a random ±1.5-2° rotation and ±2 px y offset (the numeral moves with its raft).
   - Pull the foam arc up to hug the log ends.
   - Add a 30 % multiply darkening on the front edge where the logs meet the water.
3. **Miss markers (Rings → MEETS).** Either omit them from the concept, or draw them as a designed marker: a ripple ring on the water UNDER the raft, or a cream #F6E8C6 2.5 px ring at 60 % with a 1 px dark outer stroke. Never a grey hairline over a numeral.
4. **Board scale (UI → closer).** Re-composite the object, numeral and badge layers at ×1.12, anchored at bottom-centre 960,915. The grid becomes ~551-1369 and the top row moves to ~y 390. Check that the rafts stay clear of the ship hulls (~y 360) and that the sail/lid gap rules still hold. Fallback: state on the image that the real game board is larger.
5. **Variation + bar.** Mirror 3 of the 6 boats (13, 27, 36) and give each ±2° tilt. Warm the UI bar to #2A2622 with a brass 1 px rim #B8904A, keeping PLAY cyan as the one accent.

Must NOT change (as in R1): layout and camera, 8x5 positions, the numeral layer composited last, the badge anchors, and the sail/lid clearance rules.

## Round 3 (final delta, read-only, 2026-09-24): YES-WITH-NOTES
Round 2 blockers now cleared. Chest: honey wood, bright coins, and the light pool on the water are all back; at 50 % the hit reads first → MEETS. Rafts: uniform scale, ±2° tilt, foam hugs the logs → MEETS. The miss rings are omitted, and the warm bar with its brass rim sits right in the scene.
Notes (not blocking a concept):
- Board scale is PARTIAL: 42.7 % of the frame width, against ~54 % in d14.
- Boat 3 nearly touches the left ship's bowsprit: tip at ~793,308, boat-3 mast top ~810,307, yard end ~782,322, a gap of about 10-14 px. It does not overlap, but the two silhouettes read as one shape. For the build, keep the sail top at least 20 px from the ship silhouette, or nudge the big ship ~15 px up.
- The chest light pool (~1040-1180,640-700) is a slightly defined ellipse. Feather its edge in the build.
- Water is flatter than d14, and the boat badges are about 6 px at 50 %. Both were already known.
Must NOT change: as in R1/R2.
