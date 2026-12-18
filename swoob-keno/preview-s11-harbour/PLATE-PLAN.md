# S11 harbour — plate plan (art round 1: environment + big ships)

Written 2026-09-29 by game-asset-generator (phase A, $0). Budget for phase B: $3.00 cap, stop at $2.70 (Tim, via orchestrator).
Measured numbers: `layout/SUMMARY.json` (+ `layout/<layout>.json`); method in `_s11/measure-layout.mjs` / `_s11/keepout.py`.

## 1. What the real layout says (the facts that drive every plate decision)

| layout | S (px) | board rect | top-row cell top | idle mast top | pick-beat top (tallest) | chest lid open top | coin-spray apex (derived) |
|---|---|---|---|---|---|---|---|
| desktop 1920x1080 | 74.76 | 604,408 – 1316,900 | 407.8 | 371 | 351 | 393 | 325 |
| desktop 1440x900 | 59.65 | 431,338 – 1009,730 | 338.3 | 309 | 293 | 327 | 272 |
| Pixel 7 412x915 | 50.49 | 60,111 – 352,652 | 110.7 | 84 | 71 | 100 | 55 |
| iPhone 14 Pro 393x852 | 45.47 | 64,102 – 329,589 | 101.9 | 79 | 67 | 92 | 52 |

In units of S above a cell's top edge (same on every layout within 0.04 S): idle masts 0.49-0.53, pick beat 0.76-0.79
(the first ~100 ms of the drop), open lid 0.19-0.22, the TEMPORARY coin spray 1.10-1.11.

1. **The board's top is set by the water mask, not by the picture.** `board-fx.js layoutBoard()` puts the top row at
   `shoreY + 0.49 S`, where shoreY = the lowest non-water pixel of `WATER_MASK` (js/s8-art-data.js) above the board's x-range.
   On desktop that is the two big ships' hull bottoms (backdrop y ≈ 520). So in d14 the ships always sit 0.49 S above the top
   row, whatever we paint.
2. **Current clearance to the big ships (d14, desktop):** idle masts +6 to +8 px, pick beat -8 to -14 px (overlap),
   coin spray -30 to -40 px (overlap), columns 1-3 under the left ship, 6-8 under the right one (both desktop layouts).
   Phones: no ship above any column (the phone window is backdrop x 1106-1646, y 365-1536).
3. **Phone:** the phone shows the SAME 2752x1536 plate, zoomed, window ≈ 540 x 1170 backdrop px, stretched over 1179 x 2556
   (iPhone) device px = 2.2x upsampled. All 40 cells sit 100 % on water (mask share 1.000 on both phones).
4. **Cannons:** desktop rig plates (basepatch, shadow, carriage, barrel, occluder) are cut from d14 at fixed backdrop
   offsets (bl ≈ x 120-410, y 1100-1380; br ≈ x 2372-2675, y 1100-1380; `art/r3/gun-d14/MANIFEST.md`). The phone gun is a
   separate 540x506 bastion sprite cut from d14. Any regraded plate shows the rig's d14-coloured floor patch around the gun
   (seen in the $0 pass, §4). → the rig atlas regions must be regraded with the SAME colour transform (RGB only, alpha and
   geometry untouched), or the plate must keep d14 pixels inside those boxes.

## 2. Plate decisions

**Desktop plate — "layout-locked, ships raised":** same 2752x1536 frame and camera as d14; the WATER MASK STAYS
BYTE-IDENTICAL, so the board, S and every cell stay exactly where they are on every viewport (no layout change at all).
The two big ships move UP by 72 backdrop px (and 28 px outward) so their hull bottoms end at y ≈ 454 instead of ≈ 526.
Rule: no big-ship pixel below y = 455 inside x 860-1890 (the coin-spray apex is at y 467 on 1920 and 470 on 1440;
12 px margin). Resulting clearance (backdrop px → 1920 screen px): coin spray +13 → +9, pick beat +49 → +35,
idle masts +77 → +55. Cost of this choice: the strip where the old hulls were (≈ y 455-526) is water in the picture but
still "land" in the mask, so the water-light shimmer skips it (soft-light, subtle). A new mask would move the whole board
up to the new hull line again and eat the clearance.
Layout master: `art/s11/masters/desktop-layout-master.png` (d14, ships cut by hand polygons and moved, vacated water
cloned from 130 px below). Guide: `art/s11/masters/desktop-keepout-guide.png`.

**Phone plate — "phone window at native detail":** a portrait plate that covers backdrop window x 1000-1752, y 199-1536
(752 x 1337 = 9:16) of the NEW desktop plate, re-rendered at 1536 x 2752 (2.04 px per backdrop px; iPhone needs 2.18,
Pixel 7 1.91). It covers both measured phone windows with ≥ 100 px to spare left/right and ≥ 160 px at the top.
Why not a separate composition: the phone layout reads the desktop mask for the shoreline and the hero band; a crop of
the same harbour keeps that true for free. Wiring = 1 const + 3 lines in `js/board-fx.js applyBackdrop()` (phone branch
sets the phone image, size W·s, position ox + X0·s), plus the CSS url.

**Cannon rig:** keep the rig geometry; regrade the rig atlas regions (basepatch_bl/br, carriage_bl/br, barrel_bl/br,
occluder_bl/br, bastion_bl) with a per-channel transform fitted d14 → new plate on the bastion stone around each gun
(gun footprint excluded). New atlas copy `art/s11/rig/swoob_rig_v2_s11.png`, `js/rig-data.js` "texture" path line
repointed. FX regions (muzzle, fire, splash, spray) untouched. If the generated bastions drift > 1 px from d14 inside the
rig boxes, paste the regraded d14 bastion top back instead.

## 3. Generation (phase B)

Model: `fal-ai/nano-banana-pro/edit` (live get_pricing 2026-09-29: $0.15 per image; 2K 16:9 returns 2752x1536, the
backdrop size, so no resampling). Seedream v4.5 edit ($0.04) is NOT used: in S9 it rebuilt the layout.

| # | plate | inputs | settings | images | est. cost |
|---|---|---|---|---|---|
| B1 | desktop | 1 = desktop-layout-master.png (layout), 2 = style-sheet-from-concept01.png (style only) | 16:9, 2K, png, seed 11101 | 2 | $0.30 |
| B2 | phone | 1 = window crop of the chosen B1 plate upscaled to 1536x2752, 2 = same style sheet | 9:16, 2K, png, seed 11201 | 2 | $0.30 |
| B1r / B2r | one planned retry each, ONLY if both takes of a call fail a gate (geometry > 2 px at the rig boxes / shore, a ship in the ship-free zone, text or objects on the water) | same, prompt fix named in COSTS.md | | 2 + 2 | $0.60 |
| | **planned max** | | | 8 | **$1.20** (cap $3.00, stop at $2.70) |

### B1 prompt (desktop)
```
TASK: Repaint Image 1 as the finished golden-hour version of this pirate harbour. Image 1 is the LAYOUT MASTER: keep its exact camera, framing, perspective, horizon and the exact position, size and outline of every object. Image 2 is a STYLE and QUALITY reference only (lighting, materials, colour) — do not copy its layout, its objects' positions or anything from its grey areas.

LAYOUT LOCK (from Image 1, must match 1:1):
- Stone corner towers top-left and top-right, wooden palisade walls down both sides, the wooden jetties on the left and right walls, the sandy beach at the top centre with the open treasure chest, barrel, campfire, palms and parrot.
- The two stone bastions in the bottom-left and bottom-right corners with their cannons on wooden carriages: same shape, same stone blocks, same cannon positions and angles.
- The two big pirate ships exactly where Image 1 has them (higher up, beside the beach): left ship cream sails, right ship dark sails with a skull emblem. Their hulls end where they end in Image 1; below them there is only open water.
- The whole centre of the harbour is calm open water with NOTHING on it: no rafts, no boats, no chests, no buoys, no rocks.
- Fix the rough areas of Image 1 (soft patches, ghost shapes and dark smudges on the water under and beside the ships): paint them as clean continuous water.

STYLE LOCK (the upgrade):
- Warm, inviting pirate harbour at golden hour; the charm of beautiful handmade painted toy models, soft stylised 3D render.
- Richer honey wood and warm grey stone with rounded, slightly soft edges and neat material transitions (stone to wood, wood to sand, sand to water).
- Big ships: rounder sturdy wooden hulls with fine planks and dark seams, sunlit top edges, thick rope rigging, brass fittings, cloth sails with real volume and soft folds (cream with patches on the left ship, warm anthracite with a cream skull on the right ship), small warm glowing cabin windows.
- Light: low warm sun from the upper left; warm light on all top edges, cooler blue-violet shade along the wall faces and bastion sides, soft ambient occlusion.
- Water: clear blue-teal, light and shallow turquoise near the beach, deeper teal along the walls and bastions, calm and even in the centre, soft broken reflections of ships and walls, a thin foam line where water meets stone, wood and sand. Never green.
- Slightly darker frame edges (gentle vignette); the centre stays the brightest calm area.

AVOID: any text, letters, digits or numbers; logos; UI; rafts, small boats, chests or any object on the open water; a kraken or tentacle; seagulls; changed camera; moved towers, walls, jetties, bastions or cannons; ships lower than in Image 1; photorealism; harsh contrast; neon colours; heavy bloom; blur; watermark.
```

### B2 prompt (phone)
```
TASK: Image 1 is a crop of our pirate harbour, upscaled and soft. Re-render it at full detail and sharpness as the same finished golden-hour painting. Keep EVERYTHING exactly where it is: the beach edge at the top, every foam line, every wall edge, the water pattern and the light. Add only fine detail (wood grain, sand grain, small ripples, crisp foam). Image 2 is a style reference only.
STYLE LOCK: same as the desktop plate — warm golden-hour light from the upper left, clear blue-teal water, light near the beach, calm and even in the middle, soft broken reflections.
AVOID: text, digits, numbers; any object on the water (rafts, boats, chests, buoys); new objects; moved edges; a changed camera; green water; blur; watermark.
```

### After each call ($0)
1. ECC-register the take to its master (affine), then per-region translation checks: rig boxes, beach shore, jetties,
   ship hulls (≤ 1 px to keep; > 2 px → fail that take).
2. Measure the ship hull bottoms in the ship-free band; reject a take with a ship pixel below y 455 in x 860-1890.
3. Water colour: hue/luma under the board, near the beach, along the walls (numbers in COSTS.md / REPORT).
4. Install in this preview, render the 4 layouts × 3 states with `_s11/render.mjs`, re-run `_s11/measure-layout.mjs`
   (layout must re-measure identical to M3g), look at every image.

## 4. The $0 pass (A4) — result

`art/s11/work/a4_e9402_regraded.png` = the S9 empty concept plate (`concept/s9-art-target/_work/r2/gen/empty_9402.png`),
ECC-registered to d14 (affine; every checked region within 0.8 px: rig boxes, ships, beach, jetties), water pulled from
green (hue 158°) to teal (177-188°). Rendered in `renders/a4-e9402/`. Honest failures:
- the ships sit where d14 has them: the pick beat and the coin spray still overlap the hulls (same numbers as §1.2);
- the rig's d14 floor patch shows as a lighter grey rectangle around both cannons (proof that the rig atlas needs the regrade);
- the kraken tentacle is in it (the brief says leave it out); the water is flatter and hazier than d14.

## 5. Deliverables (phase B)
1. `art/s11/backdrop/desktop-s11.png` — the empty desktop plate (2752x1536).
2. `art/s11/backdrop/phone-s11.png` — the empty phone plate (1536x2752, window x 1000-1752, y 199-1536).
3. `renders/b-s11/<layout>-{idle,picks,result}.png` — both plates in the running preview, real objects, numbers, UI:
   1920x1080, 1440x900, Pixel 7, iPhone 14 Pro.
4. `compare/<layout>-old-vs-new.png` — M3g (d14) vs new at the same screen size, same state.
5. `LAYERS.md` — layers that must move separately later.

## 6. Files that differ from M3g in this preview (the complete list)
- `framework/arcade.css` lines 960 and 965: backdrop url → `../art/s11/backdrop/desktop-s11.png`.
- `js/board-fx.js` applyBackdrop(): the phone plate (1 const + 3 lines).
- `js/rig-data.js` "texture": → the regraded atlas copy (only if the regrade is applied).
- New files only under `art/s11/`, `layout/`, `renders/`, `compare/`, `_s11/` and the .md files. `js/s8-art-data.js`
  (WATER_MASK) is NOT changed: that is what keeps the layout identical.

## 7. Phase B outcome (2026-09-29)
- B1 take b kept → `art/s11/backdrop/desktop-s11.png` (registered to the master); B2 take b kept → `art/s11/backdrop/phone-s11.png`. $0.60 total (COSTS.md).
- Rig regrade applied: `art/s11/rig/swoob_rig_v2_s11.png` (per-channel mean-ratio gain; bl 0.773/0.756/0.863, br 0.962/0.878/0.887; REGRADE.json).
- Layout re-measured on the new build (`layout/<layout>-s11.json`): every cell rect and UI rect identical to M3g (max |diff| 0 px) on all four layouts.
- New-plate clearance, top-row columns under a ship (desktop): coin-spray apex +11.9 px (1920 and 1440), pick beat +33 to +38, idle masts +49 to +58, open lid +67 to +80 (`layout/SUMMARY-s11.json`). Phones: no ship above any column; all 40 cells on water.
- Exact code diff vs M3g: `s11-preview.diff` (arcade.css 2 lines, board-fx.js 1 const + 2 lines, rig-data.js 1 value). Note: an earlier `sed -i` had turned arcade.css CRLF into LF; the three files were rebuilt byte-exactly from the snapshot + the listed replacements before the final check.

## 8. Round 2 (2026-09-29, after REJECT of round-1 art) — what is installed now
- Desktop `art/s11/backdrop/desktop-s11.png` = env take R2-D1 b (no ships; ECC to the ship-free master cc 0.971, every region ≤ 0.22 px)
  + ships R2-S1 a (keyed off #808080, left-sail cyan cast recoloured, composited by `_s11/composite_ships.py`: 0.9x d14, hull bottoms y 448,
  left x ≥ 780, right x ≤ 1950 (sterns off the palisades), reflection ≤ 60 px at ≤ 22 %, contact shadow + broken foam)
  + `_s11/grade_plate.py` ($0): water relight to a bright calm centre (target 210) falling to ~101 at the walls, water B ≥ G, dehaze
  (+30 % large-radius contrast, sat x1.2 on non-water), outer sea to deep teal, symmetric vignette, top-left glare dimmed.
- artotty acceptance on the installed plate (`python _s11/plate_metrics.py art/s11/backdrop/desktop-s11.png`):
  ghost reflections luma<150 share 0.000 / 0.000 (≤ 0.05), p5 175 / 174 (≥ 160) · sat 0.548 (≥ 0.49) · luma std 53.1 (≥ 47) ·
  water luma at (1376,1000) 198.5 (≥ 195) · board hue 187.0° (180-190) · b ≥ g 100 % (≥ 60 %) · board luma std 10.3 (≤ 12) ·
  corners 77 / 99 / 94 / 105 (≤ 130) · edges L/R/T/B 105 / 110 / 99 / 110 (100-125: T 98.7 is 1.3 under) · centre/edge 1.89 (≥ 1.5) ·
  wall water L/R 114 / 120 (110 ± 10).
  NOT measured by me: top/face ≥ 1.5 and R−B ≥ +60 on warm tops (artotty's own instrument), sail luma range ≥ 60.
- Ship clearance (desktop, both layouts): coin spray +11.9 px, pick beat +33 to +38, idle masts +49 to +58, open lid +67 to +80.
  d1440: 0 flag pixels in the marquee rect [410,8,1030,64]; mast tips and crow's nests (plate y 33-120) DO pass behind the glass pill.
- Phone `art/s11/backdrop/phone-s11.png` = R2-P1 b (ECC to the portrait master cc 0.947; beach ≤ 0.16 px, jetties ≤ 1.6 px) + a column
  luma smoothing. Window changed to backdrop x 1028-1724, y 289-1536 (`js/board-fx.js PHONE_PLATE`). Beach + fire + chest glint behind and
  under the marquee, shore at ≈ CSS y 95, big-ship bows only in the top corners (≥ 2.1 S from any top-row cell), one jetty end per side
  inside the margins, deep wall-shadowed water in the side bands, bottom-left = the rig's bastion sprite.
- Layout re-measured on the round-2 build (`layout/<layout>-r2.json`): every cell and UI rect 0 px vs M3g on all four layouts.

## 9. Round 3 (2026-09-29, artotty r2 blockers) — $0, installed now
Pipeline: env take R2-D1 b (flag painted out) → `_s11/grade_plate3.py` → `_s11/ships_r3.py` (ships composited AFTER the grade) →
`_s11/post_r3.py` (fire box). Phone: R2-P1 b → `_s11/phone_r3.py` → `_s11/post_r3.py`. Round-2 plates kept in `art/s11/r2-installed/`.
- B1 halos: open sea = WATER_MASK components that touch the image border (not the harbour, not small islands), guided-filter snapped,
  + colour-matched extension around palms/battlements; sea luma from a sea-only normalised mean; land dehaze with a land-only blur.
  Profiles (sea → edge): tower-L 86..92 then stone (was 80→159 halo); tower-R 105..118; tower-L column 89..98; back wall 109..115.
- B2 ships: hull mean 139,89,56 / 149,96,58, lit planks (top 30 %) 212,143,80 / 239,159,83. Cream sails per sail p5/p95/max:
  foresail 139/211/243, mainsail top 131/211/239, mainsail low 148/204/234 (ranges 72/80/57). Dark sails 38..126 (range 87).
  One skull flag per ship on the stern pole; d1440 flag screen rects L 358-394 x 72-102, R 1036-1072 x 70-100 vs marquee
  [410,8,1030,64] = no overlap. Hull bottom max y 447 (≤ 455).
- B3 phone: jetties dropped (Poisson water clone); side bands lifted: real renders top-row..ladder, CSS margins L/R
  iPhone 166.6 / 186.5, Pixel 7 165.5 / 187.8 (was 120-143 in r2; old M3g 172-196).
- B4 fire core: 0 bluish px in (1420-1450, 270-300) (r2: 62); brightest 255,255,255.
- B5 caustics: board hf std (L - G(L, σ5)) 2.16 (≤ 2.2; r2 2.77), board max luma 234, 0 % at 255 in any channel (r2 21.9 %).
- Metrics r2 → r3: sat 0.548 → 0.540 · luma std 53.1 → 52.2 · water@(1376,1000) 198.5 → 198.4 · board hue 187.0 → 186.5 · b≥g 100 % ·
  board std 10.3 → 9.5 · corners 77/99/94/105 → 86/110/94/105 · edges L/R/T/B 105/110/99/110 → 107/115/106/110 (top now in band) ·
  centre/edge 1.89 → 1.83 · wall water 114/120 → 114/120 · ghosts 0.000/0.000, p5 176/174.
- Layout re-measured (`layout/<layout>-r3.json`): every cell and UI rect 0 px vs M3g on all four layouts; rig = spine.

### Residuals (left for the next round, per orchestrator)
- Tower/palisade faces not cooled (top/face ratio untouched this round); right-bastion mauve blotch; phone texture softness.
- Cream-sail p95 is 204-211 (max 234-243): highlights exist but the 95th percentile sits just under 215; mainsail-low range 57 (< 60).
- Phone: a faint vertical tone line ~9 CSS px inside each screen edge (from the generated take); no wall/jetty in the side margins now.
- Rig atlas regrade (per-channel gain) is still a preview stop-gap; real re-cut + gateotty 0 px check open.
