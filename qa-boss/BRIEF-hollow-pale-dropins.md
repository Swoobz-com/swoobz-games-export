# BUILDER BRIEF — hollow-pale drop-ins: ko-v2, special_2 append, throw-b feather

Scoped Opus BUILDER, repo root C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/streetfighter.
Do NOT git commit (orchestrator commits). **SCOPE LOCK:** touch ONLY `src/characters/hollow-pale.ts`,
`public/assets/characters/hollow-pale/`, and `qa-boss/` — do NOT touch `src/characters/index.ts` or
`src/engine/fightCampaign.ts` (another builder is editing those concurrently for nodes 1/3). Never edit
fightEngine.ts / fightAi.ts. Report EXACT output; flag defects, don't hide them.

Node 4 (hollow-pale) is already keyed + wired (11 webms in public/assets/characters/hollow-pale/, manifest
src/characters/hollow-pale.ts). These three drop-ins fix two flagged edge overruns and add special_2.

## Proven recipe (reuse EXACTLY — it produced 0.00000% green on this char)
- Extract frames: `ffmpeg -y -i <clip.mp4> <framesDir>/f_%03d.png`
- Key: `node scripts/key-clips-green-pinksafe.mjs --still qa-boss/proc/hollow-pale-anchor-still.png <framesDir> <outDir>`
- Post: `node scripts/green-despill.mjs <outDir>` then `node scripts/green-neutralize.mjs <outDir> 32`
- Encode: `ffmpeg -y -framerate 24 -i <outDir>/f_%03d.png -c:v libvpx-vp9 -pix_fmt yuva420p -b:v 0 -crf 30 -an <out.webm>`
- Contact: `node scripts/measure-contacts.mjs <outDir>` (motion-energy argmax; verify it's the action beat, not recovery)
- Matte proof: composite a mid keyed frame over BLACK and WHITE; assert no green halo, body/crimson intact, no phantom.
- Feather: `node scripts/edge-feather.mjs <keyedFramesDir> [--top N --right N --left N --bottom N]` then re-encode.

## 1) KO RE-ROLL DROP-IN  (raw: qa-boss/raw/hollow-pale-ko-v2.mp4)
The old ko had a ship-blocking right-edge slice of the head/scythe on the held prone pose. This re-roll is a
compact downward collapse. Orchestrator MEASURED the held frames (f64/80/95): right margin 56px, ZERO
right-edge touch; only ~37px of soft SMOKE touches the LEFT edge. Key it (recipe above), matte-proof
black+white. If the left-edge smoke reads as a hard cut, apply a SOFT `--left 48` feather (smoke only —
never feather the body/head). Then:
- Replace `public/assets/characters/hollow-pale/ko.webm` with the new encode.
- Write the new `qa-boss/webm/hollow-pale-ko.cal.json` (emitted by the keyer).
- Update the manifest `ko.cal` (src/characters/hollow-pale.ts ~line 109) to the newly EMITTED value + refresh its comment.
ko is OFF-ANCHOR (ends collapsed, does not return to stance) — that's correct; keep the negative `bottom`.

## 2) SPECIAL_2 (INK BLOOM) APPEND  (raw: qa-boss/raw/hollow-pale-special-2.mp4)
Already rendered. Key it (recipe above) — the crimson/white bloom + black wisps MUST survive the matte
(that's why pinksafe). Measure its contact. Encode to `public/assets/characters/hollow-pale/special-b.webm`
+ `qa-boss/webm/hollow-pale-special_2.cal.json`. APPEND it as a SECOND entry in the manifest
`special: [ ... ]` take-list (special_1 = take A stays first; ink-bloom = take B). Feather any edge overrun
(effect colors, contained); FLAG if it overruns badly instead of hiding. (special_3 is still rendering; it
appends later — leave room for a third take.)

## 3) THROW-B FEATHER  (existing keyed frames: qa-boss/keyed/hollow-pale-attack-throw-b/, 97 frames)
attack-throw-b's clawed hand crosses the RIGHT edge ~50px on the lunge peak (flagged f24-f52). Apply
`node scripts/edge-feather.mjs qa-boss/keyed/hollow-pale-attack-throw-b --right 48` (this fades the edge
band across all frames; the hand only reaches the edge at the peak so off-peak frames are unaffected), then
re-encode `public/assets/characters/hollow-pale/attack-throw-b.webm` with the encode line above. A pure
alpha-edge feather does not move the bbox, so cal is unchanged — but re-emit if the bbox shifts.
(Tim's rule usually prefers a re-roll for a visible overrun; this is an accepted interim feather because it's
a fast lunge and the render queue is congested tonight.)

## VERIFY (paste exact output)
1. `npx tsc --noEmit` clean. 2. `npx vitest run` >=157. 3. `npm run build` ok.
4. `git diff --stat src/engine/fightEngine.ts src/engine/fightAi.ts` EMPTY.
5. `ls -la public/assets/characters/hollow-pale/` — now 12 webms (added special-b.webm), ko.webm + attack-throw-b.webm freshly modified.

## REPORT
- new ko cal + black/white matte verdict (+ whether you left-feathered the smoke).
- special_2 cal + measured contact + matte verdict (crimson/white bloom intact? phantom? edge?).
- throw-b feather confirmation (re-encoded).
- the 4 gate outputs verbatim. Any new flag.
