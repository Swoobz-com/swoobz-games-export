# D14 GAP PLAN — promptotty (gpt-6-astra) advice, 2026-09-19 (transcribed by the orchestrator; promptotty has no Write tool)

Jev routing: promptotty_astra 0.80 (plateotty 0.19), confidence 0.73; "one plate from d14 beats parts" noul 0.77.

## Verdict
Rebuild the environment FROM d14 as the primary image reference (nano-banana-pro/edit, d14 = Image 1, a geometry-only
layout guide from codotty's frozen rects = Image 2), replace the continuous deck with ONE reusable raft-cell sprite
(DOM background, numbers in DOM), keep cannons / pick boats / dolphin / tentacle as separate layers, Blender only for
the repeatable cannon + recoil. The current desktop plate has the WRONG CAMERA (near-overhead vs d14's elevated
three-quarter) and a continuous slab instead of separate rafts; no edit of it reaches d14. The density prompt said
"preserve the overhead plate", which is why every round produced another variation.

## Gap table (d14 vs our composite)
| difference | evidence | change |
|---|---|---|
| camera | d14 shows tower sides, hulls, rear enclosure; ours shows roofs + flat deck | d14's camera is the authority; drop "overhead" from every brief |
| board material | d14 = separate floating rafts with water between; ours = 6-plank slab | slab OUT of the backdrop; per-cell raft sprite |
| rear scene | d14 has beach + rear wall + treasure + two galleons | restore in the plate |
| cannon scale | d14 foreground cannons are big silhouettes | big corner tower tops (plate) + separate cannon assemblies |
| boats | tiers 1-2 have cream sails, d14 picks are black-sailed | keep hulls, darken sails locally |
| chrome | coal-glass dashboard over scenery | material pass: weathered teal-painted wood, bronze edge, cream type |

d14 itself is NOT a valid board (6 rows, repeated numbers, baked PLAY/values): keep its materials and composition only.
d14 shows TWO foreground cannons; four is the game's adaptation.

## Ownership
Backdrop: tower foundations/parapets (EMPTY seating), curtain walls, jetties, beach+chest+coins+barrel, campfire base
(no flame), two large galleons (initially), palm trunks, parrots (static), flagpoles.
Separate layers: cannon assemblies (Blender, 4 orientations under ONE world light, drawn once, never a rest gun in the
plate + an overlay), raft tile sprite (one, reused), pick boats (existing tiers, black sails), dolphin (3 poses, may need
mesh deform), tentacle (mesh deform), palm crowns (cut where animated), gull (one sprite + procedural), flag cloth,
muzzle/smoke/hit = procedural (existing FX frames; NO atlas.png exists yet, only loose PNGs + manifest).
DOM: numbers, PLAY plaque, money, wordmark (d14's gold dimensional wordmark = separate task).
Layer order: backdrop → ambient life → rafts+boats+numbers → socket FX → controls/drawers.

## Backdrop recipe
Endpoint fal-ai/nano-banana-pro/edit (already used successfully in r3). Image 1 = d14, Image 2 = geometry guide (flat
colours: board rect + 24 px margin = "empty water", four 220x220 corner blocks = "empty gun mounts", plaque reservation).
Never supply our current plate as composition reference. 2K proof first ($0.15), 4K final ($0.30). No invented mask_url.
Aspect: d14 is 16:9, desktop view 16:10; edit native 16:10 if supported, else 16:9 master + explicit extend, never a
cover-crop that loses corner towers.

### Desktop prompt (paste)
SUBJECT + ACTION: Edit reference Image 1 into the empty environment layer for the same tropical pirate harbour game.
Image 1 owns the visual identity. Image 2 is a geometry-only layout guide; its flat colours and markings are not artwork.
Preserve the connected stone-and-timber harbour, rear curtain wall, sand beach, open treasure chest with coins, barrel,
palms, projecting wooden jetties, the large cream-sailed galleon on the left and the large black-sailed galleon on the
right. Remove every numbered raft tile, miniature gameplay boat, number, wordmark, button, interface panel, muzzle flash,
smoke cloud and hit effect. Replace their footprints with continuous water or the appropriate underlying architecture.
Remove the dolphins and tentacle from this environment layer because they will be composited separately. Preserve the
campfire stones and logs but remove its flame. Adapt the tower layout to exactly four dominant corner gun mounts in
the corner zones of Image 2. Each mount is a broad stone tower top with a timber cannon seating area and a visible
physical connection to the curtain wall or shore. Leave the seating areas EMPTY: no cannon barrels or carriages are
painted into this plate. Keep the rear beach and both large galleons outside the empty board region.
STYLE-LOCK: stylised 3D game render, chunky proportions, soft global illumination, one sun from the top right, midday,
tropical pirate harbour, turquoise lagoon, sun-bleached timber, bronze fittings, sail cream canvas, no text, no
watermark, no outlines, no photoreal, no low-poly facets
CONSISTENCY-LOCK: Preserve the EXACT harbour identity of Image 1: its elevated three-quarter camera, visible tower
sidewalls, rounded grey masonry, terracotta roof material on retained roofed details, warm timber, turquoise water,
cream sand, palm greens, bronze fittings and soft contact shadows. No redesign into a vertical overhead map. No camera
roll. No sunset grading. No dark channel. Keep the two large galleons distinct: cream sails left, black sails right.
Only the explicit removals and layout-guide relocations may change the scene. Do not introduce another architectural style.
FRAMING + OUTPUT: One connected full-bleed desktop environment, not a collage or asset sheet. Match Image 2 final
canvas aspect and layout. Keep the board rectangle and its safety margin entirely open turquoise water. Keep all four
empty cannon seating surfaces visible inside their corner zones. Keep treasure, jetties, ships and vegetation clear of
the board and control reservations. Water must continue naturally through removed-object footprints without
rectangular patches. No generated interface.
NEGATIVE: numbers, lettering, logo, watermark, buttons, money values, interface panels, numbered tiles, raft grid,
continuous central wooden slab, miniature pick boats, dolphins, tentacle, painted cannons, muzzle flash, smoke, fog,
haze, bloom, projectile, beam, ring, orb, fireball, floating gun pallets, disconnected towers, duplicated ships,
vertical overhead camera, camera roll, night, sunset, photorealism, low-poly facets, cartoon outlines, checkerboard,
blurred repair rectangles

### Phone
Reference-conditioned portrait: Image 1 = d14, Image 2 = accepted desktop plate, Image 3 = portrait geometry guide.
A centre crop keeps only ~31 % of d14 width, so it is a composition ADAPTATION: 5x8 board 92-94 % wide, beach +
galleon silhouettes in the upper band, one or two cannon mounts on the lower perimeter, no four corner blocks.
Prompt = desktop prompt with: "Reframe the harbour for a tall phone without rotating the camera or squeezing the
landscape image ... One native 9:16 full-bleed portrait environment ... No landscape image squeezed into portrait."
+ NEGATIVE "stretched landscape composition".

## Raft cell sprite
One alpha sprite, source 352 px wide for an 88 px cell, four broad logs, two rope bindings, short front bevel, quiet
DARKER central timber for the numeral, one fixed light, never mirrored/rotated per cell. Gates: glyph vs its own face
>= 4.5:1 (do NOT lower to 3:1), state boundaries >= 3:1, measured per state incl. brightest hit frame. Cream numerals on
bright tan will fail: darker centre stain or compact dark backing.
Prompt: "One isolated unnumbered wooden raft tile matching the individual raft tiles in reference Image 1 ... central
face is quiet darker timber reserved for a separately rendered number ... on uniform #00B140, 15 % margin, no shadow /
water / reflection" + style-lock + consistency-lock (raft material, rounded log proportions, rope thickness, elevated
three-quarter view of Image 1) + NEGATIVE (text, number, multiple tiles, grid, continuous deck, metal, glass, water,
foam, motion blur, cropped log ends, checkerboard).

## Blender
Model ONE cannon assembly (bronze barrel, trunnions, timber carriage, wheels; barrel pivot + muzzle socket defined).
Render four orientations under ONE fixed camera + world light (rotate the model, never the PNG). Optional small timber
seating pad to hide the contact join. Towers stay in the plate. Raft tile = second model only if generation fails twice.
Do NOT model pick boats (existing hulls + local sail darkening).
Starting settings (calibrate, not measured from d14): camera elevation 60 deg (compare 50/60/65), no roll, long focal,
warm key screen upper-right, shadows lower-left, soft fill + restrained AO, bronze roughness 0.35-0.5, timber 0.65-0.8,
RGBA at 4x display size, object and contact shadow separate, one exposure/material pass for the whole set.
Recoil (existing 0.4 s curve, scaled to deployed size): 0-0.033 s back along axis; 0.033-0.133 first spring return;
0.133-0.250 smaller counter; 0.250-0.400 settle to exact rest. Barrel + carriage + shadow attached at rest / peak /
return; no duplicate barrel, no repair hole, no frame clipping.

## Order + budget ($5.00 left; prices $0.15 2K / $0.30 4K assumed, confirm live)
1 freeze codotty rects ($0) -> 2 desktop edit proof + 1 correction ($0.30) -> 3 final 4K + 1 cleanup ($0.60) ->
4 raft sprite + 1 correction ($0.30) -> 5 boats sail darkening ($0) -> 6 Blender cannon + recoil ($0) ->
7 portrait proof + correction + final ($0.60) -> 8 gull/flag source if extraction fails ($0.15) -> 9 wordmark source
($0.15) -> 10 three targeted 2K corrections ($0.45) -> 11 one cleanup ($0.15). Planned max $2.70, reserve $2.30.
Stop after two failed attempts on one class; show both, revise the method.

## Drop / simplify
d14 numbering + six rows; baked PLAY/values; continuous deck; perspective on the clickable grid (perspective in the
sprite, regular DOM targets); rigging ropes at 88 px; large drifting smoke; four phone towers; moving galleons +
parrots deferred; three dolphin stills != smooth breach (mesh deform + water occlusion needed); old luminance gates
(derived for coal cells over a deck) re-measured on real raft cells.

## First step
Freeze codotty revised rectangles, then ONE $0.15 desktop edit with d14 as Image 1 and the rect guide as Image 2:
connected harbour, empty board water, empty corner mounts. Composite under the revised live layout before spending on
Blender, portrait or anything else.
