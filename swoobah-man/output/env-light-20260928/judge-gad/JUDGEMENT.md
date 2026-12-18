# Light comparison A / B / C: art judgement (game-art-director, claude-opus-5-5, 2026-09-28)

I judged readability and appeal together, at game size first: desktop 1:1 (full board + 1x context crops) and phone (css + dev1x). I used the 3x crops only to explain what I had already seen at 1x. The measurements come from build/measurements.json. They support the verdict but do not decide it.
Jev (typesafe) scored the structured part (see jev-judge-light-compare.json): recommend C 0.56 / A 0.42 / now 0.02 / B 0.00, confidence 0.40. The chance that C is fit to show unfixed is 0.10. Warden obsidian 0.98.

## Verdict (ranked)

1. **C (recommended), with a fix pass before the user sees it.** Confidence: about 0.7 that C is the right direction, and about 0.1 that it can be shown as rendered.
2. **A (close second).** Its lava is still the painted original, so of all three it is the best-looking frame right now. It also has the strongest cast contrast. It is darker and less festive than the goal, and the lifted cast is starting to go pale.
3. **B (reject).** The lane gets lighter while the cast stays as it was, so the cast loses contrast against its own ground: violet 1.56, white 1.89, cyan 1.96 WCAG vs ring, all below `now`. The lava is also flattened and bleeds onto the stone. B fails the "instantly followable" goal. It is not brown, though, so the old option ii failure is avoided.

## Per variant, per context (at game size)

| | dark lane | next to bright lava | busy crossing | board as a whole |
|---|---|---|---|---|
| now | thief and warden readable, lane busy | pale pink and white ghosts are weak against lava-lit stone | readable | lava looks rich and painted, walls compete |
| A | best: thief 5.4:1 | best: pink 4.7, white 5.2 | best, but cyan and violet start to look pale | darker and moodier, lava unchanged (good), less party |
| B | fine | weakest: ghosts sink into the lighter stone | weakest: violet 1.56 | washed lane, flat orange slabs |
| C | good: thief 4.1, walls recede nicely | good: 2.8-3.0, better than now | good, but a yellow hotspot sits right behind the cyan's head | right hierarchy (cast > lava > lane > walls), but the lava material is broken (below) |

## What is wrong with C, visible at 1:1 (so it must be fixed)

The orchestrator's three leads are confirmed, and I found two more:
- **Orange bleeds onto the stone.** The lava grade reaches the raised stone rims and bevels around the pools, so block sides and the rim of the outer ring read as orange slabs. The crenellated block edge below the warden and the bottom-left pool rim are the clearest cases, desktop 1x and even more on phone. The pools lose their "sunk into the stone" depth.
- **Painted lava detail erased.** The flowing darker vein pattern is gone: big-surface texture SD L* drops from 12.7 in `now` to 5.7. The pools read as flat red-orange cut-outs.
- **Hotspots are crude yellow blobs.** Some sit on the pool edge right against the lane, so the brightest thing on screen lands next to a passing ghost.
- **Boulders in the lava are washed out.** At 1x they read as pale ghost-like smudges.
- **The wall grade goes sepia.** The glowing mushroom clusters and wall cracks turn muddy olive-brown (wall C* 26 -> 13). That is brown creeping in by another door, and on desktop the sides are a large area.

## Fix list for C (max 6, in priority order)

1. **Protect the stone from the lava grade.** Grade only the molten surface inside the pool, eroded a few px from the rim. Stone bevels, rims and block sides keep their `now` colour and shading, plus at most a thin warm rim-light at the lava contact line.
2. **Keep the painted lava.** Start from the original lava pixels (as A does) and push saturation and warmth. Do not smooth or replace them. The dark vein network must survive, with texture SD close to `now`, never half.
3. **Hotspots shaped from the painting, placed in the pool interior.** Derive the bright spots from the lava's own existing highlights (brightest veins and cells), so their shapes follow the flow instead of being blobs. Keep a calm margin of about 1 tile of big-surface orange between any hotspot and the lane edge, so the lava next to the walk route is the calm part.
4. **Keep the boulders dark and solid.** Exclude them from the lift, or restore their `now` value, so they stay cold crust on the hot surface.
5. **Quiet the walls by value, not by hue.** Darken the cave walls, but keep their mauve and red-purple hue and let the mushrooms and cracks stay orange (small accents, lower intensity). No olive, no sepia. The wrap-tunnel mouths and their approach lanes belong to the playfield and must not be darkened.
6. **Cast lift: keep C's amount, go no further.** C's lift is right: 0 % clipping, chroma held at 1.07-1.10. A shows where more lift leads: cyan and bronze tip toward pale. With fixes 1-3 in place, recheck the busy crossing and bright-lava crops. The ghost-vs-ring contrast must not drop below the current C values.

## Warden: obsidian, under every light

Obsidian reads better in A, B and C alike. It is the only dark member of the cast, so its silhouette class is unique: a black hood with a gold rim and a red visor that reads instantly at 1x and on phone. Bronze sits in the same tan and beige family as the white ghost and close to the mauve stone, so it muddies. In A (extra lift) bronze even drifts toward cream. Obsidian's luminance is close to the lane (dL* about 3 vs ring), so its read depends on the gold rim and the visor. Keep both at full strength and do not darken them in any grade. Untested: the warden was never placed next to lava. That spot is where obsidian should pop most, and it is worth one crop in the fix round.

## Must be fixed before showing the user

- Fixes 1 and 2 (stone bleed and erased lava paint). Both are visible at game size on desktop and phone, and they make C look worse than `now` in material quality.
- Fix 5 (olive/sepia walls): brown is the one colour the user has explicitly rejected.
- Fixes 3, 4 and 6 are strongly advised in the same pass, since they are cheap once the pool mask is eroded.
- Show the fixed C next to `now` and A. A is the honest control for "did we keep the lava beautiful".
