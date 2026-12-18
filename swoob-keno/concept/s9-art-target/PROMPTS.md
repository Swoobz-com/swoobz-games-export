# S9 art target: prompts and settings (reproduction record)

Date: 2026-09-24. All calls went through the fal MCP (key stays in the MCP config; it is never written here).
Costs are the unit prices `get_pricing` returned before the calls. They are estimates, not a billing readout:
nano-banana-pro/edit $0.15 per image, seedream v4.5 edit $0.04 per image.

| # | Model / endpoint | Request id | Images | Seed | Size | Est. cost |
|---|---|---|---|---|---|---|
| 1 | `fal-ai/nano-banana-pro/edit` | 01a0d4c0-74fd-7150-b643-4e6effdeed14 | 2 | 9101 | aspect 16:9, resolution 2K (returned 2752x1536 png) | $0.30 |
| 2 | `fal-ai/bytedance/seedream/v4.5/edit` | 01a0d4c0-e227-7780-bd9d-2f47b666073b | 2 | 9102 | image_size 2560x1440 (jpg) | $0.08 |
| 3 | `fal-ai/nano-banana-pro/edit` | 01a0d4c2-4b11-7550-a1ab-0eaf7b03d058 | 2 | 9201 | 16:9, 2K | $0.30 |
| 4 | `fal-ai/nano-banana-pro/edit` | 01a0d4c4-5ddd-7520-a378-ddf38587c47d | 2 | 9301 | 16:9, 2K | $0.30 |
| | **Total** | | 8 | | | **$0.98** (cap $3.00) |

Other settings on every nano-banana-pro call: `num_images: 2`, `output_format: png`, all other fields at their defaults
(safety_tolerance 4, limit_generations true, no system prompt, no web search).
Seedream: `num_images: 2`, `max_images: 1`, safety checker default.

## Input images

- **Image 1 / Figure 1 (layout master)**: `_work/in_structure_nonum.png` (= `_work/f_nonum.png`). This is preview-s8
  `keno-s8-motions.html` over file:// at 1920x1080, board 40, SCHAAL 1.15, picks 3, 13, 18, 22, 27, 31, 36, then
  `S8draw.run({draw:[22]})` (one shot, one hit), frozen after the lid opened. Captured with the preview header and
  button bar hidden (opacity 0) and the bar moved to top = 925 px, so the board fits above the production money strip
  (`__s8.measure()` re-fits: S = 76.8 px). Numerals (`.can.nums`) and badges (`.badge`) hidden, so the model gets blank raft tops.
  Script: `_work/cap4.mjs`.
- **Image 2 / Figure 2 (style only)**: `tripo-brief/ref/d14-full.jpg` (2752x1536). Its numbers are wrong and were never used.
- Call 4 takes **candidate 3a** (`_work/gen/nbp_9201_a.png`) as Image 1 instead of the preview capture.

## Call 1: nano-banana-pro, seed 9101 (prompt file `_work/prompts/p1.txt`)

```
TASK: Repaint Image 1 as a finished, premium game screen. Image 1 is the LAYOUT MASTER: keep its exact camera, framing, perspective and the exact position, size and count of every object. Image 2 is a STYLE and QUALITY reference only (material finish, lighting richness, toy-model charm) — do not copy its layout, its objects' positions, its text or its numbers.

LAYOUT LOCK (from Image 1, must match 1:1):
- Same fort: stone corner towers top-left and top-right, wooden palisade walls down both sides, two stone bastions with a bronze cannon on wooden carriage in the bottom-left and bottom-right corners, wooden jetties on the left and right walls, sandy beach with open treasure chest, barrel and small campfire at the top centre.
- Same two big pirate ships at the same places: left ship with cream patched sails, right ship with dark sails and a skull emblem.
- The playfield: exactly 40 positions in a grid of 8 columns x 5 rows, same spacing, same place on the water. 33 positions are plain log rafts, 6 positions are small pirate boats (3/4 view, dark sail with a white skull, sitting on the water), 1 position (row 3, column 6) is an opened treasure chest. Do not add, remove, merge or shift any raft, boat or chest.
- The raft tops are BLANK wood: no numbers, no letters, no symbols painted on them. The boats carry no labels.
- Leave the lower strip of the image (below the last row of rafts) as calm open water.

STYLE LOCK (the upgrade):
- Warm, inviting pirate harbour at golden hour. Playful, adventurous, richly finished — the charm of beautiful handmade painted toy models, soft stylised 3D render.
- Palette: honey wood, warm cream, subtly weathered red, soft brass details, clear teal water. Cooler blue-teal shadows support warm sunlit surfaces. The playfield stays bright and readable.
- SHIPS are the style lead: rounder, sturdier hulls with rounded edges, expressive but believable proportions, warm wood planks with dark seams and sunlit top edges, thick rope rigging, neat brass fittings, a few charming patch repairs, cloth sails with real volume and soft folds, a recognisable skull-and-crossbones emblem, sails in warm anthracite and cream with a modest red patch, small warm glowing window lights on the two big ships.
- The six small play boats share the same material quality and shape language as the big ships, keep their 3/4 view and stay clearly readable as small boats.
- Rafts: rounded honey-coloured logs bound with thick rope, subtle wear, a flat readable top surface, soft contact shadow and a thin ring of foam and ripples where they touch the water.
- The open treasure chest on the board: honey wood with dark iron-brass bands, lid open, heaped recognisable gold coins, a soft warm golden glow spilling from the chest onto the surrounding water.
- Water: light shallow turquoise near the beach, deeper teal along the walls and bastions, calmer and clear under the board, soft broken reflections of ships and walls, gentle ripples.
- Light: warm low sun on top edges, cooler shade on outer faces, soft ambient occlusion. Slightly darker outer edges of the frame (gentle vignette) so the board draws the eye, detail still visible.
- One small story detail: a partly visible purple-pink kraken tentacle rising from the sea OUTSIDE the fort wall at the right edge, well away from the playfield.

AVOID: any text, letters, digits or numbers anywhere; logos; UI panels or buttons; extra rafts or boats; missing rafts; a different grid; objects on the playfield other than the 33 rafts, 6 boats and 1 chest; dolphins, parrots or seagulls on the playfield; a changed camera angle; photorealism; harsh contrast; neon colours; blur; heavy bloom; clutter; watermark.
```

Result: 1a broke the grid (larger rafts, wrong columns): rejected. 1b kept the layout almost 1:1 but was barely
upgraded (same rafts, mint-green water): rejected as a target, kept as the layout proof.

## Call 2: seedream v4.5 edit, seed 9102

```
Figure 1 is the LAYOUT MASTER, Figure 2 is a STYLE and QUALITY reference only. Repaint Figure 1 as a finished premium game screen in the rendering quality of Figure 2. Keep Figure 1's exact camera, framing and perspective and the exact position, size and count of every object: same fort with stone corner towers, wooden palisade walls, stone bastions with bronze cannons in the bottom corners, wooden jetties left and right, sandy beach with open treasure chest, barrel and campfire at top centre, the same two big pirate ships (left cream patched sails, right dark sails with skull). The playfield is exactly 40 positions in 8 columns x 5 rows at the same place: 33 plain log rafts, 6 small pirate boats in 3/4 view with dark skull sails, and 1 opened treasure chest (row 3, column 6). Do not add, remove or move any raft, boat or chest. Raft tops are BLANK wood with no numbers or letters. Leave calm open water below the last row. Style: warm inviting pirate harbour at golden hour, playful and adventurous, the charm of beautiful handmade painted toy models, soft stylised 3D render. Honey wood, warm cream, subtly weathered red, soft brass, clear teal water; cooler blue-teal shadows against warm sunlit surfaces; bright readable playfield. Ships lead the style: rounder sturdy hulls with rounded edges, warm planks with dark seams and sunlit top edges, thick rope, neat brass, a few charming patch repairs, cloth sails with volume and soft folds, skull emblem, anthracite and cream sails with a modest red patch, small warm glowing windows on the big ships; the six small boats share this finish. Rafts: rounded honey logs, thick rope bindings, subtle wear, flat top, soft contact shadow, thin foam ring and ripples. Chest: honey wood, dark brass-iron bands, lid open, heaped gold coins, soft golden glow spilling onto the water. Water: light shallow turquoise near the beach, deeper teal along walls, calm clear water under the board, soft broken reflections. Warm low sun on top edges, cooler shade on outer faces, gentle vignette at the frame edges. A partly visible pink-purple kraken tentacle rising from the sea outside the right fort wall, away from the playfield. No text, no letters, no digits, no numbers anywhere, no logos, no UI, no extra rafts or boats, no dolphins or birds on the playfield, no camera change, not photorealistic, no neon, no blur, no clutter.
```

Result: beautiful golden light, but both images rebuilt the scene: round drum-rafts, 8x6 / wrong grids, camera
changed, and 2b baked a "18" onto a raft. Rejected. Seedream follows the style reference far more than the layout master.

## Call 3: nano-banana-pro, seed 9201 (stronger restyle wording)

```
TASK: A full ART UPGRADE of Image 1. Image 1 fixes WHERE everything is (camera, framing, and the centre and footprint of every object). Everything you draw must be RE-MODELLED and RE-LIT at a much higher level of craft, matching or beating the finish of Image 2 (style reference only; never copy its layout, text or numbers). The result must look clearly more beautiful than Image 1, not a copy of it.

KEEP FROM IMAGE 1: the same camera and perspective; the fort (stone corner towers top-left and top-right, wooden palisade walls down both sides, stone bastions with a cannon in the bottom-left and bottom-right corners, wooden jetties on both walls, the sandy beach at top centre with an open treasure chest, barrel and campfire); the two big pirate ships at the same places; and the playfield: exactly 40 positions in 8 columns x 5 rows at the same place and spacing — 33 log rafts, 6 small pirate boats, 1 open treasure chest (row 3, column 6). Nothing added, removed or moved on the playfield. Raft tops stay BLANK (no numbers, letters or symbols). Calm open water below the last row.

THE UPGRADE (golden-hour handmade toy-model diorama, soft stylised 3D render):
- Light: a warm low golden-hour sun from the upper left. Warm honey light on every top edge and sail, long soft shadows falling toward the lower right, cooler blue-teal shade on outer faces and walls, soft ambient occlusion in every crevice. Gentle darker vignette at the frame edges so the board draws the eye.
- Big ships (the style lead): rounder, sturdier, slightly chubby toy hulls with rounded edges; warm honey planks with dark seams and bright sunlit top rails; thick rope rigging and ratlines; neat brass fittings and a brass figurehead; two or three charming plank patches; billowing cloth sails with real volume and soft folds; the left ship's sails warm cream with a modest faded-red patch, the right ship's sails warm anthracite with a cream skull-and-crossbones emblem; small warm glowing lantern windows at the stern.
- The six small play boats: same material quality and rounded shape language as the big ships (chubby honey hull, sunlit rail, anthracite sail with a cream skull, little red pennant), in 3/4 view, clearly readable as small boats, each with a soft contact shadow and a small foam wake ring.
- Rafts: five rounded, chunky honey-wood logs with soft bevelled ends and visible end grain, tied with thick twisted rope at both ends, subtle wear, a flat readable top, warm sunlit tops and cooler sides, soft contact shadow and a thin foam ring with small ripples where they sit in the water.
- The open treasure chest on the board: honey wood with dark iron bands and brass corners and lock, lid open, heaped chunky gold coins and a few gems, a soft warm golden glow spilling out onto the surrounding water as a warm reflection.
- Water: CLEAR TEAL-TURQUOISE (not mint green): light shallow turquoise with visible sandy bottom near the beach, deeper saturated teal along the walls and bastions, calm glassy water under the board, soft broken reflections of the ships and walls, gentle caustic sparkle.
- Fort: warm grey stone with rounded chunky blocks and moss, honey wood palisade with dark iron bands, terracotta-red roof tiles on the corner towers, little flags, palm trees.
- Story detail: a partly visible pink-purple kraken tentacle curling up from the sea OUTSIDE the right fort wall, far from the playfield.

AVOID: any text, letters, digits or numbers anywhere; logos; UI panels or buttons; extra or missing rafts; a different grid; extra objects on the playfield; dolphins or birds on the playfield; a changed camera; mint-green water; flat lighting; photorealism; neon; heavy bloom; blur; clutter; watermark.
```

Result: 3a kept the layout (all 40 positions within about 2 px) with warmer light, lantern windows, chest glow,
but added a SECOND tentacle inside the harbour and loose coins on the water. 3b looked better (terracotta tower
roofs, stronger sun) but zoomed the camera out and shrank the board by about 17 %: rejected, because the numeral
layer and the game's layout no longer fit.

## Call 4: nano-banana-pro, seed 9301, edit of 3a (targeted fixes)

Image 1 = `_work/gen/nbp_9201_a.png`, Image 2 = d14.

```
Edit Image 1. Keep its camera, framing, composition and the exact position and footprint of every object exactly as they are (the 8 x 5 playfield of 33 rafts, 6 small boats and 1 open chest must stay exactly where they are, same count). Image 2 is a quality reference only; do not copy its layout, text or numbers.

Make these targeted improvements:
1. REMOVE the pink tentacle that rises from the water INSIDE the harbour at the bottom right next to the right bastion; replace it with calm teal water. Keep only the one tentacle OUTSIDE the right fort wall at the top right.
2. REMOVE the loose gold coins lying on the water around the chest; keep the chest's own heaped coins and its soft warm golden glow reflecting on the water.
3. Re-model the six SMALL play boats in the same place and size: chubbier rounded toy hulls in warm honey wood with dark plank seams and a bright sunlit top rail, a little brass trim, the sail in warm anthracite cloth with visible volume and soft folds and a cream skull-and-crossbones, a tiny red pennant on top; soft contact shadow and a small foam ring on the water.
4. Re-model the two BIG ships in the same place: rounder, sturdier hulls with rounded edges, warm honey planks, dark seams, sunlit top rails, thick rope rigging, brass fittings, one or two charming plank patches; left ship sails warm cream with one modest faded-red patch; right ship sails warm anthracite with a cream skull emblem and one small red patch; warm glowing stern windows.
5. Rafts, same place and size: make the logs rounder and chunkier with soft bevelled ends and visible end grain, thick twisted rope bindings at both ends, subtle wear, warm honey sunlit tops, cooler sides, a thin foam ring and tiny ripples where each raft meets the water. Raft tops stay BLANK: no numbers, letters or symbols.
6. Light: stronger warm golden-hour sun from the upper left, warm highlights on every top edge, cooler blue-teal shade on outer faces, a gentle darker vignette at the frame corners. Water stays clear teal-turquoise and bright under the board.

AVOID: any text, letters, digits or numbers; moving, adding or removing any raft, boat or chest; a changed camera; extra creatures inside the harbour; photorealism; neon; blur; clutter; watermark.
```

Result: both images removed the inner tentacle; the loose coins were only partly removed. Boats got chubbier honey
hulls, red pennants and small life rings; big ships got warm stern lanterns and red patches. Rafts changed very little.

## Chosen: 4a (`_work/gen/nbp_9301_a.png`)

Why 4a over 4b: same layout fidelity (rafts within 2 px of the game grid), and 4a's chest has darker wood with
visible iron bands, so it reads as a treasure chest at game size; 4b's chest went pale. Over 3a: no second tentacle,
rounder boats. Over 3b: 3b is prettier as a picture, but it changed the camera and board size, and then it is no
longer our Keno layout.

## Post (no AI in these steps)

1. `_work/decoin.py`: resize to 1920x1080 (Lanczos) and inpaint the 6 loose coins on the water (cv2 Telea, radius 7,
   circles picked by eye on a 4x zoom, chest itself masked out) -> `_work/plate_9301a_decoin.png`.
2. `_work/blobalign.py`: per raft, the wood blob (colour mask) in the plate vs the same raft in the capture:
   offset dx / top edge. Rafts: -2..+2 px. Boats and chest: gradient template match (score 0.49-0.71).
3. `_work/post.py plate_9301a_decoin.png sel 0.15 blob_9301a.json`: the TRUE numeral layer is the preview's own render
   (`_work/f_nums_alpha.png`, captured in the same frozen frame as the layout master, Lilita One, cream, compact dark
   shadow, perspective on the raft top, plus the 7 boat/chest badges). It is cut per cell and placed with that cell's
   offset. Re-composition check of the capture itself: mean error 0.002 / 255. The production marquee + money strip
   (`_work/game_ui_alpha.png`, real `index.html` served with `node serve.mjs 5341`, same 7 picks, pay ladder hidden)
   goes on top.
4. `_work/finalize.py sel`: builds 01-05 and `_work/contact_numerals.png` (every cell 3x, labelled with its position).
   Round-1 outputs are kept as `*_r1.png`.

---

# Round 2 (after REVIEW-artotty.md: NOT YET)

Method changed. I no longer ask one full-frame edit to both keep and upgrade the objects. Instead: an empty AI
plate, hero objects generated separately and keyed off grey, and the two ships edited on 2x crops. Water, contact
shadows and the vignette are done in code. Everything is placed in the preview's OWN sprite rectangles, and the real
numeral layer goes on LAST.

| # | Endpoint / purpose | Request id | Images | Seed | Size | Est. cost |
|---|---|---|---|---|---|---|
| 5 | `fal-ai/nano-banana-pro/edit` rafts a/b/c | 01a0d4d1-89c1-7361-b4f6-6f753f92405e | 2 | 9401 | 16:9, 2K | $0.30 |
| 6 | `fal-ai/nano-banana-pro/edit` empty harbour plate | 01a0d4d1-976b-7472-aa66-5d977b0a48d3 | 1 | 9402 | 16:9, 2K | $0.15 |
| 7 | `fal-ai/nano-banana-pro/edit` chest | 01a0d4d3-71e1-7b43-9b0b-ccd55e6d34f1 | 1 | 9403 | 1:1, 2K | $0.15 |
| 8 | `fal-ai/nano-banana-pro/edit` play boat (2 takes) | 01a0d4d3-879c-76a1-9091-0fa91527d3b5 | 2 | 9404 | 1:1, 2K | $0.30 |
| 9 | `fal-ai/nano-banana-pro/edit` left ship, 2x crop | 01a0d4d4-750b-7f32-a137-c177f95e91bb | 1 | 9405 | auto, 2K | $0.15 |
| 10 | `fal-ai/nano-banana-pro/edit` right ship, 2x crop | 01a0d4d4-8368-79e1-9d4c-12c95e8b19e1 | 1 | 9406 | auto, 2K | $0.15 |
| | **Round 2** | | 8 | | | **$1.20** |
| | **Total, rounds 1 + 2** | | 16 | | | **$2.18** (cap $3.00) |

Call 6 ($0.15) was not in artotty's plan. I needed it because the round-1 plate had the old objects painted in, and
the new objects have different shapes, so the old silhouettes would show around them. The empty plate also removed
the smear at 1080-1140,700-760: that area is now fresh water.

## Inputs (all under `_work/r2/`)
- `ref_rafts_current_sheet.png`: `art/s8/v3/out/raft_{a,b,c}_idle.png`, cropped, 700 px wide each, on #808080, 2400x1350.
- `tripo-brief/ref/d14-galleon.png` (material) and `ref_r1_leftship.png` (crop 500-830,80-380 of the round-1 plate).
- `../plate_9301a_decoin.png`: the chosen round-1 plate, without numerals.
- `ref_chest_preview.png`: the preview's own open chest (cell 22), cut from the frozen frame, scaled onto #808080.
  Plus `tripo-brief/ref/d14-chest-beach.png`.
- `ref_boat_current.png`: `art/s8/boat_idle.png` on #808080. Plus `ref_d14_boat_nodigits.png` (d14-boat-a.png with
  its "22" cropped off).
- `ship_L_in.png` / `ship_R_in.png`: 2x Lanczos crops of the round-1 plate, boxes (480,70,850,390) and (1090,40,1420,390).

## Call 5: rafts
Image 1 = the current raft sheet, Image 2 = the d14 galleon, Image 3 = the round-1 left ship.
```
Image 1 shows three log rafts (variants A, B, C, left to right) on a flat grey background. Re-model these three rafts as premium handmade toy-model game assets and output them in the SAME layout: the same three rafts side by side, same order, same camera (the same 3/4 top-down view), same size and footprint, each raft centred where it is in Image 1, on a perfectly flat, even mid-grey background (#808080) with NO cast shadow, no floor, no water, no reflection.

Keep each raft's own silhouette and log count: A = five logs with a loose rope tail at the right end; B = five slightly longer logs; C = five logs with a knot on the fourth log. The three must stay clearly different from each other.

Upgrade (material quality from Image 2 and Image 3, which are style references only):
- Warm honey-brown wood with visible grain, subtle wear and a few darker scuffs; warm sunlit tops, slightly cooler shaded sides, soft ambient occlusion between the logs.
- Rounded log end-caps facing the viewer with clear growth rings and a lighter end-grain colour.
- THICK twisted hemp rope lashing wrapped around all logs near both ends, with visible fibres, each lashing finished with a knot and a short loose rope tail hanging off the side.
- One individual repair per raft: A = a small nailed wooden patch plank across two logs; B = a split log bound with an extra rope splice; C = a darker replacement log with iron nail heads.
- The top surface stays flat, clean and readable: NO numbers, letters, symbols or paint on top.
- Soft stylised 3D render, gentle warm key light from the upper left.

AVOID: text, digits, letters, numbers, logos; shadows on the background; water; extra objects; a changed camera angle; merged rafts; photorealism; blur.
```
Chosen: image b (`r2/gen/rafts_9401_b.png`). A has the longer rope tail, B a clear split with a splice knot, and C a
darker replacement log with nails. In image a, the split on B was weaker.

## Call 6: empty plate
Image 1 = the round-1 plate.
```
Edit Image 1. Remove EVERY object that floats on the water inside the harbour: all 33 small log rafts, all 6 small pirate boats with black sails, and the small open treasure chest in the middle of the water. Fill those areas with calm, continuous harbour water that matches the surrounding water, with gentle ripples and soft light. Keep EVERYTHING ELSE exactly as it is, pixel for pixel: the camera, the framing, the stone fort, towers, walls, jetties, bastions and cannons, the beach with its chest, barrel and campfire, the two big pirate ships near the beach, the palm trees, and the single pink tentacle outside the right wall. Do not add anything. No text, no numbers.
```
The output came back 0.8 % taller in y and shifted -4.3 px. I registered it back with a cv2 ECC affine (cc 0.947).
After that, the mean abs diff outside the board against round 1 is 3.8/255.

## Call 7: chest
Image 1 = the preview chest on grey, Image 2 = d14-chest-beach.
```
Image 1 is an open treasure chest on a flat grey background. Re-model it as a premium handmade toy-model game asset, keeping EXACTLY the same camera angle (3/4 top-down), the same lid opening angle, the same proportions and the same position and size in the frame, on a perfectly flat even mid-grey background (#808080) with no cast shadow, no floor, no water.

Upgrade (Image 2 is a quality/style reference only):
- Body and lid in dark honey-brown wood planks with visible grain and dark seams.
- Two dark iron bands wrapped around the body and two over the curved lid, each with round rivet heads.
- Brass corner caps on all corners, and a brass hasp/clasp with a lock plate on the front.
- The inside of the lid shows visible wooden planks, slightly darker.
- Heaped, chunky, clearly recognisable round gold coins filling the chest, a few red and green gems, warm golden highlights.
- Soft stylised 3D render, warm key light from the upper left, soft ambient occlusion.

AVOID: coins outside the chest, text, digits, letters, logos, background shadows, water, extra objects, a different lid angle, a taller lid, photorealism, blur.
```

## Call 8: play boat, 2 takes
Image 1 = boat_idle on grey, Image 2 = the d14 boat without digits.
```
Image 1 is a small pirate play boat on a flat grey background. Re-model it as a premium handmade toy-model game asset, keeping EXACTLY the same camera (3/4 view from above, bow toward the lower right), the same mast position, the same silhouette size and the same position in the frame, on a perfectly flat even mid-grey background (#808080) with no cast shadow, no floor, no water.

Upgrade (Image 2 is a quality/style reference only):
- Rounder, chubby toy hull in warm honey-brown wood planks with dark seams and a bright sunlit top rail.
- Small brass details: a brass cleat and brass rim trim; a thick twisted rope from the mast to the bow.
- One square sail of warm anthracite cloth with real volume: billowing forward with soft folds and creases, stitched hem, a cream skull-and-crossbones on it, and ONE small faded-red cloth patch sewn near a lower corner.
- A small black pennant at the mast top.
- Soft stylised 3D render, warm key light from the upper left, soft ambient occlusion.

AVOID: life rings or life buoys, extra props, oars, people, text, digits, letters, logos, background shadows, water, a changed camera angle, photorealism, blur.
```
Chosen: take a (`r2/gen/boat_9404_a.png`), which has deeper sail folds and a visible brass cleat. Take b's sail is
flatter. Neither take has life rings. In the composite, the boat gets +12 % saturation and +8 % value so it reads at game size.

## Calls 9 and 10: big ships
Image 1 = the 2x crop of each ship. Left ship:
```
Edit Image 1 (a close-up of a toy pirate ship in a harbour). Keep the camera, framing, the ship's position, size, hull silhouette and the surroundings (wall, tower, beach, palm, water) exactly the same. Change only the ship:
- Sails: warm cream canvas that BILLOWS with real volume, curved and full of wind, with soft folds and creases, stitched hems and seams. Remove all the mauve/purple patches. Add ONE modest faded-red patch on one sail only, and a small dark skull emblem on the largest sail.
- Remove the red heart-shaped pennant at the top left mast; replace it with a small plain dark pennant.
- Remove the white-and-red life ring on the hull side; show plain honey planks there.
- Hull: slightly rounder toy hull, warm honey planks with dark seams, sunlit top rail, neat brass fittings; keep the warm glowing stern windows and the lantern.
Soft stylised 3D render, warm golden-hour light from the upper left. No text, no digits.
```
The right ship uses the same prompt with two lines changed. The sails line reads: "warm anthracite canvas that
BILLOWS … Keep the cream skull-and-crossbones on the big sail. Replace the grey patches with ONE modest faded-red
patch on one sail only." The pennant line reads: "Remove the mauve pennant on the right mast; replace it with a small
plain dark pennant." Both results were registered back to their crop with ECC (cc 0.929 / 0.973), downscaled x0.5
and blended in with a 24 px feather.

## Code steps (`_work/r2/`, $0)
1. `cap6.mjs` captures preview-s8 over file://, with the same bar move (y=925) and scale as round 1 and picks
   3/13/18/22/27/31/36. It then runs `S8draw.run({draw:[22,2,7,11,16,20,25,30,34,39]})`: a full 10-ball draw with
   1 hit (22) and 9 misses. The frozen board is saved per layer (`M_rafts`, `M_boats`, `M_chest`, `M_rings`,
   `M_nums`, …), plus `M_rects.json`, the DOM rect of every `.fill.raft`, `.fill.hull` and `.fill.rig`. The cell rects
   are identical to round 1.
2. `cap7.mjs` runs the real `index.html` with `node serve.mjs 5341` (my own PID, killed afterwards) and the DEV hook
   `?forceDraw=22,2,7,11,16,20,25,30,34,39`. It clicks the same 7 picks and PLAY, then captures after settle:
   "1/7 · NO PAY", "NEXT · ROUND #2", balance 999.00, THIS ROUND -1.00. It exports the UI as an alpha layer with the
   board and pay ladder hidden. The UI now agrees with the board: 1 hit out of 7 picks.
3. `key.py` keys each object off grey: a quadratic fit of the background on the image border, a flood fill from the
   border, a soft edge, and an unmatte.
4. `compose_r2.py` builds the frame in this order:
   - Empty plate, then the ships.
   - Water regrade: light inside the board rectangle, darker teal within 150 px outside it and along the walls, shallow
     water near the beach, the outside sea graded separately. It forces b >= g and mixes 10-45 % of the original
     reflections back in.
   - TL flare capped at luma 190, with a small blue lift in the darks.
   - Contact shadows: an ellipse, rgb 30,70,80 multiplied at 35 %, offset +5,+5, blur 6. Then broken foam front arcs.
   - A gold light pool under the chest.
   - Rafts in the preview's `.fill.raft` rects, with the variant each cell uses in the preview (`data-raft`).
   - The boat in each hull∪rig rect, fitted to height and centred. The chest in the preview chest's bbox.
   - The preview's miss rings.
   - Vignette: x1.0 within 500 px of (960,660), falling to x0.80 in the corners.
   - The numeral layer `M_nums`, LAST. Then the UI.
5. `../finalize.py sel2` builds 01-05 and the contact sheet.


---

# Round 3 ($0: post-processing only, no fal calls)

Total fal spend stays **$2.18**. Reproduce it from `_work/r2/`:
```
node cap8.mjs            # preview numerals + badges again, same frozen frame, deviceScaleFactor 1.12 -> N_nums.png
python r3_plate.py       # plate + ships + water regrade, light zone = the x1.12 board rect (540,345)-(1380,926)
python compose_r3.py     # everything below -> r3_final.png, r3_geometry.json, cells_r3.json, sel3_offsets.json
cd .. && python finalize.py sel3 r2/cells_r3.json "DOELBEELD (CONCEPT, ronde 3)"   # 01-05 + contact sheet
```
The script's steps, in order:
1. **Board x1.12**, anchored bottom-centre at (960,915). Every preview rect p maps to 960,915 + (p - 960,915) x 1.12.
   The numerals are not rescaled bitmaps. They are a new capture of the same frame at DPR 1.12, cropped at (115,110).
   The plate is the round-2 EMPTY AI plate, so no old object footprints are left to inpaint.
2. **Rafts**: uniform fit inside the box, largest dimension first. Aspect error ≤ 1.1 % (pixel rounding only). Bottom-centre anchored.
   The top faces are lifted x1.15 above 60 % of the height; the bottom 14 % goes to x0.70.
   Each raft gets a tilt of ±2° and an offset of ±2 px, seed 2026. In row 1, dy is always ≥ +1 (never toward the ship hulls).
   The numeral of each raft moves by the same dx/dy and stays upright.
3. **Foam**: a front arc whose lowest point sits 1 px above the object's bottom edge, broken up with noise.
   The contact shadow is as in round 2.
4. **Chest** (keyed sprite, masks by colour and position):
   - Iron (saturation < 28, luma < 120) is left untouched.
   - Wood body gets a per-channel gain toward 170,110,60, the lid interior toward 130,80,45. Brass is kept.
   - Coins get a luma → gold ramp: 196,132,40 / 250,215,110 / 255,245,190.
   - The top edge of the lid gets a warm rim (x1.25/1.15/1.0).
   - Coin glow: additive radial at T(1098,655) = (1114.6,623.8), 35 %.
   - Gold pool on the water: an ellipse under the chest, blur 14, 93 % toward 255,224,146.
5. **Miss rings**: left out on purpose.
6. **Boats**: 13, 27 and 36 are mirrored, all 6 are tilted ±2° (seed 2026). The badges sit in the numeral layer and do not move.
7. **UI bar**: the slate pixels (saturation < 30, luma < 80) are recoloured to #2A2622, keeping their relative luma, at alpha ≥ 248.
   The marquee and the bar each get a 1 px outer rim #B8904A. PLAY stays cyan (0,208,222).
8. **Numerals and badges go on last**, then the UI.
