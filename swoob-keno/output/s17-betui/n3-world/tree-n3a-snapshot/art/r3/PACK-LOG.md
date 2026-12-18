# SWOOB KENO round 3 pack log (plateotty, 2026-09-18)

Model for every generation: `fal-ai/nano-banana-pro`, `resolution: "2K"`, `num_images: 1`.
Returned size 2752x1536 for 16:9 and 1536x2752 for 9:16. Unit price $0.15.
**10 generations, $1.50 of an $8 cap.** No re-rolls were needed; every miss was closed with a
solved transform on the plate instead of a new draw.

Prompt structure (all ten): SUBJECT+ACTION / STYLE-LOCK / CONSISTENCY-LOCK / FRAMING+OUTPUT /
NEGATIVE. The exact strings are in `prompts.py`; `STYLE_LOCK` there is the string of record.

## The style-lock amendment, stated so the diff is explicit

THEME-AND-GRAMMAR sec.8 was written for the round-2 painted-2D register. sec.0 ruling 1 supersedes
that register with the d14 anchor's. So sec.8 was amended, verbatim in every generation:

- removed: "hand-painted 2D game illustration, digital gouache, painterly brush texture"; and from
  the negative block "3D render" (it contradicts sec.0) and dolphin / kraken / tentacle / parrot /
  bird (withdrawn by sec.0 ruling 4 for the outer frame).
- added: "polished 3D-stylised mobile game render, Supercell and Playrix and Mario Party register,
  chunky rounded stylised proportions, soft global illumination, one sun from the top right,
  midday".
- kept unchanged: every colour and material noun, "clean readable silhouettes, no text, no UI,
  centred", and the whole remaining negative list.

## Generations

| # | class | variant | cost | measured | verdict |
|---|---|---|---|---|---|
| 1 | backdrop 16:9 | A: dark centre motivated as the DEEP CHANNEL (shoal-to-channel drop) | $0.15 | band mean 41.7 max 149.1 std 7.5, 249 px over L120 all in the band's leftmost 8 columns | ACCEPT after a solved crop |
| 2 | backdrop 16:9 | B: dark centre motivated as the FORT'S SHADOW | $0.15 | band mean 74.5 max 249.5 std 62.0, worst cell 11.1 % | REJECT: the shadow came out as a narrow vertical strip, the rest of the band is full-sun turquoise |
| 3 | backdrop 16:9 | C: dark centre motivated as a BLACK BASALT bed | $0.15 | band mean 31.3 max 225.0 std 27.6 | REJECT: passes on mean only; the bright shoal cuts into the band's left edge over 50 columns and needs a 12 % zoom crop to clear, which throws two cannons out of frame |
| 4 | backdrop 9:16 | phone A: two cannons at the left and right thirds | $0.15 | band mean 35.5 max 244.2 std 26.6 at the default centre crop | ACCEPT after a solved crop |
| 5 | backdrop 9:16 | phone B: three cannons on a curved deck | $0.15 | band mean 46.1 max 250.1 std 45.7, worst cell 59.0 % | REJECT: the deck rides 13 % of the frame height into the band, and the centre cannon sits exactly under the PLAY disc |
| 6 | raft deck | one plank raft, top-down, wet waterline | $0.15 | gutter mean 141.5 max 220.1 as generated | ACCEPT after a solved exposure |
| 7 | boats | sheet A: three tiers, high three-quarter | $0.15 | hull mean L 106.1 / 92.8 / 86.1, all inside sec.4's 70-110 | ACCEPT |
| 8 | boats | sheet B: three tiers, more top-down, bigger shapes | $0.15 | hull mean L 136.9 / 123.0 / 108.8, two of three above the 110 ceiling; keyed residue 2.38 % | REJECT on the ladder. NB the 2.38 % is NOT spill: it is the sloop's teal hull tripping the green-signature statistic; key-distance residue is 0.0000 % on both sheets with a control that reads 100 % on real key pixels |
| 9 | life | dolphin, three poses | $0.15 | residue 0.0 %, partial alpha 1.3-1.4 % of support | ACCEPT |
| 10 | life | kraken tentacle, straight, 10 segments | $0.15 | residue 0.0 %, partial alpha 1.34 %, 437x2483 | ACCEPT |

## What was solved instead of re-rolled

| miss | the solve | before -> after |
|---|---|---|
| desktop band max L 149.1 (249 px, all in the leftmost 8 band columns) | registration: ship the plate already cropped to the 16:10 view at the solved offset ox=160, zoom 1.0 (no content lost, all four cannons stay in frame) | max 149.1 -> 116.7, mean 41.7 -> 41.5, std 7.5 -> 6.0 |
| phone band max 244.2 / std 26.6 (the gun deck reaching into the dilated band) | registration: zoom 1.09, oy=0 so the crop takes the bottom off; the deck's top edge lands at 78.8 % of the height, just under the band's 78.1 % | max 244.2 -> 33.8, std 26.6 -> 0.8 |
| raft deck gutter mean 141.5 / max 220.1 | one solved RGB multiply (0.454 desktop / 0.533 phone) from the gutter mean. A per-channel GAMMA was tried first and turned the tan plank orange-red, because gamma moves hue and saturation; a flat multiply moves luma only | mean 141.5 -> 74.9, max 220.1 -> 101.7 |
| t1 dinghy hull brightest channel 148.3 vs the 148 cap | one bisected gamma to a 138 target, leaving room for the lit state | 148.3 -> 138.0, hull L 105.8 -> 94.6 |
| volt lit state solved to amplitude 0.0003, i.e. invisible | the lit light was rebuilt as a LOCAL lantern instead of a hull wash: the binding gate was hull saturation >= 0.45, and a small high-amplitude source moves the hull-band mean far less | amp 0.0003 -> 0.109 / 0.120 / 0.051 |
| cut guns recoil headroom 4-7 px vs the >= 8 gate | the inpainted hole is dilated by 12 px, not 2: the gate is about how far the repair extends, not about the cut | 4-7 -> 18 / 20 / 46 / 31 (desktop), 59 / 59 (phone) |
| the cut gun carried a wedge of dark sea | the Otsu mask is intersected with NOT-water, using the same water classifier the band gate uses | tl cut 33283 -> 12314 px |

## Instruments and their controls (a number without a control is not evidence)

- object-in-band classifier: 0.0000 % on open water, 100.0 % on a bastion, same plate, same run.
- timber classifier for the raft rect: 0.0 % on open water, 100.0 % on the deck centre.
- key residue: the green-signature statistic (G - max(R,B) > 0.12) reads 2.38 % on a legitimately
  teal hull, so a second statistic (distance to the SOLVED key colour) is printed beside it, with
  its own control of 100 % on raw key pixels. Both are reported; only the second is spill.
- partial-alpha share is printed next to residue on every keyed plate, because residue read 0.000 %
  straight through round 2's fringe defect.


## Backdrop-only revision 2026-09-19
Three 4K generations on fal-ai/nano-banana-pro, $0.30 each (public pricing: 4K doubles $0.15 standard). Desktop 2/$0.60; phone 1/$0.30. This round $0.90; cumulative r3 $2.40; remaining $5.60. No substitution or quota error.
Native masters retained at 5504x3072 and 3072x5504. Canonical plates use actual view aspect at 2880x1800 and 1623x3603, explicitly resolving the contradictory native-ratio and pre-crop instructions in favour of the latter.
Scope exception disclosed: crop/zoom/exposure alone did not register the generated rectangles. After the recorded crop search, timber and bastions were cut from THIS round sources and recomposed; obsolete generated locations were repaired. No accepted gun/deck/boat/life/FX asset was changed. See transforms.json and cut_backdrop_revision.py for every repair and coordinate.

### desktop-A
Model `fal-ai/nano-banana-pro`; request `01a0b9af-f574-7670-ad42-a079224ddfff`; seed requested `19091901`, returned seed unavailable; 4K; $0.30.
REJECT raw registration; ACCEPT harbour and four bastions as sources for explicit procedural reassembly
Raw DEFAULT-cover target-window numbers (ungraded backdrop layer): {"layer": "ungraded generated backdrop", "window_view": [417, 84, 1003, 431], "mean_L": 133.14462066764366, "max_L": 252.26999999999998, "std_L": 32.27999274138036, "outer_mean_L": 138.27269915252532, "all_raft_numbers_pass": false}
Exact submitted five-block prompt:

```text
SUBJECT + ACTION
A polished top-down tropical pirate harbour environment BACKDROP ONLY. Bird's-eye camera nearly orthographic, visible shallow chunky bevels like a premium Mario Party board-game world. Clear saturated turquoise lagoon, chunky sun-bleached wooden and stone fort details on the far left and right margins, cropped palm fronds on the outside edges. One EMPTY rectangular TIMBER RAFT DECK floats in the upper middle of the lagoon. Exact screen-space composition: raft top-left at (31.3 percent width,9.7 percent height), bottom-right at (67.2 percent width,47.5 percent height). Its top face is axis-aligned, not a diamond and not a trapezoid. The raft is a quiet warm mid-tone timber surface, with only EIGHT broad horizontal planks, extremely subtle grain, wide simple shapes, short bevels, thin wet outer edge. Absolutely no objects on the raft. The middle and lower lagoon remain open water. Exactly FOUR small bronze cannons on individual compact timber-and-stone bastions, all within the central x=31 to 69 percent column: two ABOVE the raft, centred at (35%,5%) and (64%,5%); two BELOW it at (35%,61%) and (64%,61%). Each cannon/bastion group fits within about 6% of image width and 8% of image height. Cannons point toward the empty raft; all at rest, no firing. The four groups are distinct, no other cannons anywhere.
STYLE-LOCK
stylised 3D game render, chunky proportions, soft global illumination, one sun from the top right, midday, tropical pirate harbour, turquoise lagoon, sun-bleached timber, bronze fittings, sail cream canvas, no text, no watermark, no outlines, no photoreal, no low-poly facets
CONSISTENCY-LOCK
Hold the polished chunky top-down 3D material language of a playful tropical pirate board game. Refuse painted 2D illustration and angular low-poly. One coherent top-right sun. Water is turquoise, timber is warm walnut-tan, bronze softly rounded. Mid-tone saturated body colour; highlights ONLY as thin rim/bevel specular, no washed-out or pastel surfaces. Raft timber is deliberately quieter and darker than outer water, aiming BT.709 luma 105/255, never black, never a deep dark channel. Outer environment aims luma 130/255. No hard black cracks across the deck, no bright specular on its face.
FRAMING + OUTPUT
One seamless landscape 16:9 native 4K plate, full bleed, no border. All coordinates refer to the entire image with top-left origin. Empty raft is crucial, its stated size and upper position are crucial. Keep the FOUR cannons small enough for the specified column. Water visible around every side of the raft. Environment only, do not paint a game screenshot. No cells, tiles, numbers, grid, buttons, interface panels, boats, characters or symbols.
NEGATIVE
painterly brushwork, flat facets, photoreal, lens flare, bloom, confetti, particles, cartoon outline, text, logo, brand, blurry, night, sunset, black void, dark channel, flames, muzzle flash, fire, ships, boats, gameplay cells, chessboard, fine wood strands, dense grain, UI chrome, extra cannons, cyan wash on timber, violet wash on timber
```

### phone-A
Model `fal-ai/nano-banana-pro`; request `01a0b9b1-4b3d-7c53-8d43-f65ff92503e6`; seed requested `19091902`, returned seed unavailable; 4K; $0.30.
REJECT raw registration; ACCEPT after timber cut/registration, native bottom deck preserved, RGB multiply and highlight shoulder
Raw DEFAULT-cover target-window numbers (ungraded backdrop layer): {"layer": "ungraded generated backdrop", "window_view": [40, 137, 1042, 1715], "mean_L": 140.4746582943112, "max_L": 251.7754, "std_L": 25.841931976289146, "outer_mean_L": 121.7679700314795, "all_raft_numbers_pass": false}
Exact submitted five-block prompt:

```text
SUBJECT + ACTION
A polished top-down tropical pirate harbour environment BACKDROP ONLY for a tall phone. Bird's-eye camera nearly orthographic, visible shallow chunky bevels like a premium Mario Party board-game world. Clear saturated turquoise lagoon. The upper seventy percent of this portrait picture is dominated by ONE huge EMPTY RECTANGULAR TIMBER RAFT DECK floating in water. Its top face edges are parallel to the image edges, no perspective trapezoid. Exact entire-image coordinates: raft left x=13%, right x=87%, top y=5.7%, bottom y=71.4%. This raft MUST be very tall: its height is about 1.6 times its width. One unbroken warm timber slab made from only TWELVE very broad horizontal planks, extremely subtle grain, simple softly rounded edges, thin wet outer rim. Empty raft, no objects or markings on it. Turquoise water along both sides and above it. At y=76% begins a separate compact bottom timber-and-stone gun deck spanning the central 78% of image width down to y=98%. Exactly TWO bronze cannons on this bottom deck, one at x=31%, the other at x=69%, both centred y=84%. Each full cannon and carriage fits within y=77% to 91% and x=23% to 39% or 61% to 77%. Both point straight UP into the picture toward the empty raft. All cannon pixels, wheels and muzzles are below 75% height. Quiet deep tan timber under the guns, chunky stone parapet along the bottom, cropped palms at bottom outer corners only. Water separates the big raft from the bottom deck. No upper cannons.
STYLE-LOCK
stylised 3D game render, chunky proportions, soft global illumination, one sun from the top right, midday, tropical pirate harbour, turquoise lagoon, sun-bleached timber, bronze fittings, sail cream canvas, no text, no watermark, no outlines, no photoreal, no low-poly facets
CONSISTENCY-LOCK
Hold the polished chunky top-down 3D material language of a playful tropical pirate board game. Refuse painted 2D illustration and angular low-poly. One coherent top-right sun. Water is turquoise, timber is warm walnut-tan, bronze softly rounded. Mid-tone saturated body colour; highlights ONLY as thin rim/bevel specular, no washed-out or pastel surfaces. Raft timber is deliberately quieter and darker than outer water, aiming BT.709 luma 105/255, never black, never a deep dark channel. Outer water aims luma 140/255. No hard black cracks across the raft, no bright specular on its face. Broad planks, no thin wood fibres.
FRAMING + OUTPUT
One seamless native PORTRAIT 9:16 4K plate, full bleed, no border. Coordinates refer to the entire image with top-left origin. The tall empty raft filling the upper area and exactly TWO bottom cannons are critical. Central 80 percent width is the portrait safe region: the sides may be cropped, nothing important beyond them. Environment only, do not paint a game screenshot. No cells, tiles, numbers, grid, buttons, interface panels, boats, characters or symbols.
NEGATIVE
painterly brushwork, flat facets, photoreal, lens flare, bloom, confetti, particles, cartoon outline, text, logo, brand, blurry, night, sunset, black void, dark channel, flames, muzzle flash, fire, ships, boats, gameplay cells, chessboard, fine wood strands, dense grain, UI chrome, extra cannons, cyan wash on timber, violet wash on timber
```

### desktop-B
Model `fal-ai/nano-banana-pro`; request `01a0b9b4-f3f9-7633-8fa2-87ee7001d022`; seed requested `19091901`, returned seed unavailable; 4K; $0.30.
REJECT raw registration; ACCEPT broad-plank timber crop only; layout-only patched prompt did not solve geometry
Raw DEFAULT-cover target-window numbers (ungraded backdrop layer): {"layer": "ungraded generated backdrop", "window_view": [417, 84, 1003, 431], "mean_L": 147.0808111860806, "max_L": 231.5204, "std_L": 24.889173974558744, "outer_mean_L": 138.93397418496914, "all_raft_numbers_pass": false}
Exact submitted five-block prompt:

```text
SUBJECT + ACTION
Generate a tropical pirate harbour environment plate with a STRICT OVERHEAD LAYOUT. The layout is the priority: a WIDE HORIZONTAL RECTANGULAR EMPTY TIMBER RAFT occupies x=30% through 69% and y=11% through 49% of the whole landscape image. It is 1.8 TIMES WIDER THAN IT IS TALL in pixels. It must NOT be a small near-square raft. The flat raft top is aligned with the screen, its width fills almost TWO FIFTHS of the entire image. It consists of EIGHT huge smooth horizontal timber planks, broad softly bevelled sides, subtle grain, no dark grooves, no objects on the deck. The raft floats on turquoise water in the upper middle of a tropical harbour. Exactly FOUR small bronze cannons stand on compact individual square stone-and-wood bastions: two on the narrow strip ABOVE the raft at centres (35%,5%) and (64%,5%), their full groups between y=1% and y=10%; two BELOW the raft at centres (35%,63%) and (64%,63%). Do not put the top guns BESIDE the raft. All four gun groups lie inside the central 42% of image width, each no more than 5% of image width. The water is open and unoccupied around the raft. Chunky timber fort walls, rounded stone blocks, cropped palms and plain cream awnings decorate only the leftmost and rightmost 17% of the picture. No rear wall. No horizon. This is an asset plate, not a screenshot.
STYLE-LOCK
stylised 3D game render, chunky proportions, soft global illumination, one sun from the top right, midday, tropical pirate harbour, turquoise lagoon, sun-bleached timber, bronze fittings, sail cream canvas, no text, no watermark, no outlines, no photoreal, no low-poly facets
CONSISTENCY-LOCK
Hold the polished chunky top-down 3D material language of a playful tropical pirate board game. Refuse painted 2D illustration and angular low-poly. One coherent top-right sun. Water is turquoise, timber is warm walnut-tan, bronze softly rounded. Mid-tone saturated body colour; highlights ONLY as thin rim/bevel specular, no washed-out or pastel surfaces. Raft timber is deliberately quieter and darker than outer water, aiming BT.709 luma 105/255, never black, never a deep dark channel. Outer environment aims luma 130/255. No hard black cracks across the deck, no bright specular on its face.
FRAMING + OUTPUT
One seamless landscape 16:9 native 4K plate, full bleed, no border. Screen-space composition above is mandatory, empty raft spans nearly two fifths of full canvas width and nearly two fifths of full canvas height. Top cannons ABOVE its top edge. No cells, tiles, numbers, grid, buttons, interface panels, boats, characters or symbols.
NEGATIVE
painterly brushwork, flat facets, photoreal, lens flare, bloom, confetti, particles, cartoon outline, text, logo, brand, blurry, night, sunset, black void, dark channel, flames, muzzle flash, fire, ships, boats, gameplay cells, chessboard, fine wood strands, dense grain, UI chrome, extra cannons, cyan wash on timber, violet wash on timber
```

### Final shipped measurements (NOT the raw candidate measurements)

desktop: view [1440, 900]; raft view [417, 84, 1003, 431]; shipped [2880, 1800]; shipped raft window [834, 168, 2006, 862].
Crop offset [294.4000000000001, 0.0]; window [4915.2, 3072.0]; zoom 1.0; source-to-shipped scale [0.5859375, 0.5859375]; RGB multiply raft 0.746094942, outer 0.926987648; local hue-preserving highlight shoulder affected 55 pixels.
Backdrop raft L: {"mean": 108.9647, "max": 157.8962, "std": 15.7293}; outer L: {"mean": 130.0028, "max": 236.0, "std": 38.3082}; whole L: {"mean": 126.7019, "max": 236.0, "std": 36.5326}
Gate results: {"raft_mean_80_115": "PASS", "raft_max_le160": "PASS", "raft_std_le28": "PASS", "raft_no_pixels_gt160": "PASS", "outer_mean100_150": "PASS", "cell_timber_contrast_ge4_5": "FAIL", "cannon_column": "PASS", "cannons_visible_in_live_composite": "FAIL"}
Cell-to-timber WCAG: {"min": 1.0002, "mean": 3.298, "max": 6.3106, "percent_pixels_at_least4_5": 0.9403}
Separate live NUMBER-to-cell: {"layer": "Live unpicked glyph against own face, NOT backdrop contrast", "worst_cell_p90_glyph_vs_median_face": 8.9982, "cells_measured": 40, "gate_ge4_5": "PASS"}
Cannon windows and alpha transmission: {"tl": {"bbox_in_view": [468, 8, 538, 78], "visible_fraction_bbox_under_live_chrome": 0.1399, "inside_required_column_or_bottom": true}, "tr": {"bbox_in_view": [882, 8, 952, 78], "visible_fraction_bbox_under_live_chrome": 0.1399, "inside_required_column_or_bottom": true}, "bl": {"bbox_in_view": [466, 545, 562, 643], "visible_fraction_bbox_under_live_chrome": 1.0, "inside_required_column_or_bottom": true}, "br": {"bbox_in_view": [870, 545, 966, 643], "visible_fraction_bbox_under_live_chrome": 1.0, "inside_required_column_or_bottom": true}}
Plank frequency witness: {"window_view": [422, 89, 998, 426], "highpass_rms_L_at_view_pixels": 4.9775, "threshold": "No numeric threshold specified; visual check mandatory; not an invented pass gate"}

phone: view [1082, 2402]; raft view [40, 137, 1042, 1715]; shipped [1623, 3603]; shipped raft window [60, 206, 1563, 2572].
Crop offset [296.33971690258136, 0.0]; window [2479.3205661948373, 5504.0]; zoom 1.0; source-to-shipped scale [0.6546148255813954, 0.6546148255813954]; RGB multiply raft 0.764018238, outer 1.045084357; local hue-preserving highlight shoulder affected 13136 pixels.
Backdrop raft L: {"mean": 109.2004, "max": 158.0, "std": 20.1876}; outer L: {"mean": 129.9749, "max": 254.9278, "std": 50.9217}; whole L: {"mean": 117.3415, "max": 254.9278, "std": 36.9707}
Gate results: {"raft_mean_80_115": "PASS", "raft_max_le160": "PASS", "raft_std_le28": "PASS", "raft_no_pixels_gt160": "PASS", "outer_mean100_150": "PASS", "cell_timber_contrast_ge4_5": "FAIL", "whole_std_ge20": "PASS", "cannons_bottom28_6": "PASS", "cannons_visible_in_live_composite": "PASS"}
Cell-to-timber WCAG: {"min": 1.0, "mean": 3.3713, "max": 6.7918, "percent_pixels_at_least4_5": 1.4208}
Separate live NUMBER-to-cell: {"layer": "Live unpicked glyph against own face, NOT backdrop contrast", "worst_cell_p90_glyph_vs_median_face": 8.9982, "cells_measured": 40, "gate_ge4_5": "PASS"}
Cannon windows and alpha transmission: {"left": {"bbox_in_view": [189.25363372093017, 1798.0087209302326, 424.9149709302325, 2168.9571220930234], "visible_fraction_bbox_under_live_chrome": 0.9146, "inside_required_column_or_bottom": true}, "right": {"bbox_in_view": [669.3045058139535, 1798.0087209302326, 913.6940406976745, 2168.9571220930234], "visible_fraction_bbox_under_live_chrome": 0.9138, "inside_required_column_or_bottom": true}}
Plank frequency witness: {"window_view": [45, 142, 1037, 1710], "highpass_rms_L_at_view_pixels": 3.2862, "threshold": "No numeric threshold specified; visual check mandatory; not an invented pass gate"}

No painted flame seen; broad planks, no fine strand noise seen. These are producer observations, not an independent art approval. TypeSafe Noul classification of supplied observations: {"no_flame": {"type": "noul", "noul": 0.98}, "low_frequency_planks": {"type": "noul", "noul": 0.93}, "all_requirements_satisfied": {"type": "noul", "noul": 0.04}}; no separate confidence field exists for Noul. Intake Noul honest_partial=0.92.

KEEP hash check: 42 files, zero changes. Live chrome captured using intercepted read-only browser requests, no dev server and no game-file writes. Transparent-board proposal is separately labelled; actual panel opacity is retained in the primary composite.

Outcome PARTIAL. Remaining issues: upper desktop guns behind header; literal cell-to-timber 4.5:1 fails; canonical view ratios differ from native requested ratios; phone controls cross gun deck; smoothed water repairs and detached cannon islands; old KEEP gun/base reassembly no longer matches these backdrop sources. No independent Claude gate ran.

Viewed qa_montage.png and final phone preview on 2026-09-19. The live-UI column still looks like dark coal cells on a mostly hidden deck; the labelled transparent-board proposal shows warm timber gutters. Upper desktop cannons remain dark under the header, lower bastions look detached, the phone gun deck competes with controls, and a faint squared grading/repair rim remains around the phone raft. These are residuals, not concealed passes.


## Desktop density correction 2026-09-19 — one generation
Outcome FAIL. One requested nano-banana-pro/edit 4K generation, $0.30; cumulative r3 $2.70, 14 generations. No reroll or substitute. Desktop candidate replaces the requested filename but is NOT accepted. Phone and all KEEP assets checked by hash (count in keep-check.json).
Request 01a0b9d2-e291-7500-a41f-1031a1a1e8be; seed requested 19091903; returned seed unavailable. Native output 5248x3264 retained in backdrop/revision-20260919/desktop-density/desktop-native.png. Previous desktop, manifest and montage preserved in the same directory.
Source anchor art/directions/d14.jpg and prior desktop uploaded by signed binary PUT (HTTP200), no base64. Five-block prompt with section7 style-lock verbatim:

```text
SUBJECT + ACTION
Regenerate ONE desktop tropical pirate harbour BACKDROP. Reference image 1 is the EXACT layout to retain, but its empty lower half and four detached gun pallets are defects to replace. Reference image 2 (d14) is the material, chunky 3D richness, harbour density and coherent-world anchor ONLY: do NOT copy its text, numbered tiles, interface, flames or giant ships. Keep the left and right stone-and-timber fort walls of reference 1. Keep its upper-middle empty six-plank timber raft EXACTLY at the same position, shape and size, without changing its six broad horizontal planks. Remove BOTH upper guns completely: ABOVE the raft there is ONLY naturally detailed turquoise water. There are NO cannons anywhere above halfway down the picture. Rebuild the lower half as a continuous inhabited harbour rather than a turquoise vacancy. Stone shore and timber jetties extend from the side fort walls INTO the central lower field. Include two small moored wooden hulls with cream sails, a chunky rock cluster, curved foamy surf along the shore, dock posts, and palm crowns intruding from both bottom-side corners toward the central field. Connect these features into a single physical place. EXACTLY FOUR bronze cannons at rest are mounted on chunky stone bastions that visibly JOIN these land edges or continuous jetties; no isolated square pallets, no floating gun platforms. Guns aim toward the raft and must all appear below it, two at upper-lower harbour shoulders and two nearer the foreground. Keep the guns distinct and readable. The lower half must have strong local shape and light/shadow variety like d14, not a big empty colour field. Native turquoise water everywhere has crisp SMALL caustic loops, ripples and overlapping light/dark wavelets, continuously resolved at 4K, not broad blurry swirls or smooth repaired patches.
STYLE-LOCK
stylised 3D game render, chunky proportions, soft global illumination, one sun from the top right, midday, tropical pirate harbour, turquoise lagoon, sun-bleached timber, bronze fittings, sail cream canvas, no text, no watermark, no outlines, no photoreal, no low-poly facets
CONSISTENCY-LOCK
Preserve image 1's nearly orthographic overhead camera, raft geometry and left/right fort architecture. Match image 2's polished rounded game-model volumes, smooth material shading and abundant physically connected harbour detail. Refuse painterly 2D and angular low-poly. Mid-tone saturated body colour; highlights ONLY as thin rim/bevel specular, no washed-out or pastel surfaces. Keep the raft a quiet medium warm tan timber, BT.709 luma approximately 109/255, no pixel brighter than 160; six broad planks with understated grain, no fibre/strand noise, no big black cracks. Outer harbour mean luma near 130/255. Preserve fine water texture throughout; no blur or smooth inpaint zones. Sun from top right, contact shadows and depth between shore, jetty, hulls and water. No neon cyan or violet wash on timber.
FRAMING + OUTPUT
One full-bleed landscape 4K backdrop, same 8:5 composition as reference 1, no frame or key screen. Coordinates below refer to a final 1440 by 900 view and scale proportionally to the image. RAFT LOCK: left 417, top 84, right 1003, bottom 431, equivalent to x28.958%-69.653%, y9.333%-47.889%. ALL FOUR gun-and-carriage bboxes must be wholly in x420-1000 and y440-830. Suggested gun centres (490,505), (925,530), (530,738), (900,752), each about 75x85 view pixels, with stone bastions and continuous jetty connections to shore. The central lower field (420,440)-(1000,835) must contain harbour substance, not just empty water: varied shoreline, connected jetty edges, the four bastions, the small moored hulls, rocks and foam. Require local light/dark variety equivalent to luma std at least 12 within most 32-pixel view tiles, rather than large flat patches. Keep the small PICK-disc footprint (655,700)-(765,805) clear of every solid object: only textured water there, do NOT draw a disc. Keep the bottom money-strip zone y835-900 subdued and low contrast, local luma std below 8, without text, panels or artificial horizontal banding. Bottom palms frame this zone from the sides, not across the middle. Small water ripples must remain finely resolved even where the larger contrast is subdued. No scenery or guns on the raft. No guns at all above y440. All cannon stone foundations physically connect to land or a jetty in the picture.
NEGATIVE
painterly brushwork, flat facets, photoreal, lens flare, bloom, confetti, particles, cartoon outline, text, logo, brand, blurry, night, sunset, numbered tiles, game cells, interface, buttons, money strip, disc, skulls, flame, fire, muzzle flash, cannon above raft, cannon beside upper raft, floating cannon pallets, detached platforms, empty turquoise lower half, flat lower lagoon, blurred water, smoothed repair patches, dense timber fibres, strand noise, black void, extra cannons, giant ships, cyan wash on timber, violet wash on timber
```

Transforms: {"source_size": [5248, 3264], "view": [1440, 900], "source_crop": [12.800000000000182, 2.2737367544323206e-13, 5222.4, 3263.9999999999995], "offset": [12.800000000000182, 2.2737367544323206e-13], "zoom": 1.0, "source_to_view_scale": 0.2757352941176471, "source_to_shipped_scale": [0.5514705882352942, 0.5514705882352942], "shipped": [2880, 1800], "raft_view": [417, 84, 1003, 431], "raft_shipped": [834, 168, 2006, 862], "rgb_multiply_raft": 0.9992397427558899, "rgb_multiply_outer": 1.018067717552185, "highlight_shoulder": "RGB-ratio-preserving cap L157.5 inside requested band", "highlight_shoulder_pixels": 74, "repairs": "NONE; water has only cover resampling and RGB exposure", "keying": "N/A, opaque full-bleed environment", "guns": {"upper_left": {"view_bbox": [299, 320, 401, 430]}, "upper_right": {"view_bbox": [1020, 324, 1120, 434]}, "lower_left": {"view_bbox": [464, 543, 563, 648]}, "lower_right": {"view_bbox": [875, 543, 973, 649]}}, "cannon_bbox_method": "conservative hand-marked gun/carriage/platform envelopes, not alpha segmentation", "procedural_registration": false}

Keying/spill: N/A, opaque environment. No repairs, smoothing, texture injection, cannon relocation or component recomposition. RGB multiply and local highlight shoulder only.

Measured shipped-file gates: {"band_mean_80_115": "PASS", "band_max_le160": "PASS", "band_std_le28": "PASS", "band_pixels_over160_zero": "PASS", "outer_mean100_150": "PASS", "density_median_ge12": "PASS", "dead_tiles_le20_percent": "PASS", "gutter_ring_95_percent_ge3": "PASS", "water_all_windows_ge5": "FAIL", "water_no_window_below2": "FAIL", "raft_exact_envelope": "FAIL", "all_four_cannons_in_lower_field": "FAIL", "none_above_y440": "FAIL", "money_strip_local_std_lt8": "FAIL", "pick_footprint_clear": "FAIL"}
Band: {"mean": 109.0825, "max": 157.9238, "std": 16.734}; pixels >160: 0; outer: {"mean": 129.9852, "max": 255.0, "std": 42.4018}
Lower-field density: {"window_view": [420, 440, 1000, 900], "tile_count": 252, "median_tile_std": 16.310163497924805, "dead_tiles": 50, "dead_percent": 19.841269841269842}
Instrument calibration on previous plate: {"window_view": [420, 440, 1000, 900], "tile_count": 252, "median_tile_std": 2.4625672101974487, "dead_tiles": 163, "dead_percent": 64.68253968253968}; reproduces reviewer median 2.46 / dead64.7 to rounding. Lanczos view resize, PIL L, complete32px tiles, dead<3. Band statistics retain BT.709, intentionally a different instrument.
Water: {"definition": "PIL L on SHIPPED 2880x1800; Gaussian sigma2 plate px; RMS in 200x200 windows at every integer top-left without padding", "mask": "G>1.10R and B>1.05R and G>35 and B>40; raft excluded; 100% window coverage; no texture filtering", "scope_limitation": "Every fully colour-classified water window, not exhaustive semantic classification of white foam/shadows; minimum patch visually checked", "qualifying_windows": 232664, "min_rms": 0.7784370579590513, "min_bbox_plate": [1374, 1070, 1574, 1270], "min_bbox_view": [687.0, 535.0, 787.0, 635.0], "windows_below5": 232664, "windows_below2": 227985, "repairs": "none"}
Cannons: {"upper_left": {"bbox_view": [299, 320, 401, 430], "inside_x420_1000_y440_830": false, "above_y440": true, "visible_bbox_fraction_under_live_chrome": 0.08064555590507148, "producer_observation": "platform joins continuous jetty/stone arm from fort, not floating pallet"}, "upper_right": {"bbox_view": [1020, 324, 1120, 434], "inside_x420_1000_y440_830": false, "above_y440": true, "visible_bbox_fraction_under_live_chrome": 0.992124420677362, "producer_observation": "platform joins continuous jetty/stone arm from fort, not floating pallet"}, "lower_left": {"bbox_view": [464, 543, 563, 648], "inside_x420_1000_y440_830": true, "above_y440": false, "visible_bbox_fraction_under_live_chrome": 1.0, "producer_observation": "platform joins continuous jetty/stone arm from fort, not floating pallet"}, "lower_right": {"bbox_view": [875, 543, 973, 649], "inside_x420_1000_y440_830": true, "above_y440": false, "visible_bbox_fraction_under_live_chrome": 1.0, "producer_observation": "platform joins continuous jetty/stone arm from fort, not floating pallet"}}
Gutter ring: {"layer": "adjacent timber on shipped plate at view resolution, before existing opaque board panel", "definition": "union of full live cell rects rounded to view pixels; exterior Euclidean ring <=8px intersect raft; retain gaps", "pixels": 37058, "pass_pixels": 35334, "face_rgb": [27.0, 32.0, 40.0], "face_provenance": "40 live face medians, all [27,32,40]", "threshold_ratio": 3, "required_percent": 95, "actual_percent": 95.34783312645044, "min_ratio": 1.0010742329440399, "p5_ratio": 3.0477587198097478, "live_chrome_composite_percent_ge3": 0.005396945328943818}
Planks: {"new_sigma2_view_rms": 9.274120330810547, "previous_sigma2_view_rms": 8.394620895385742, "window_view": [417, 84, 1003, 431], "count_observed": 6, "strand_noise_observed": false, "threshold": "Approximate 8.6; no tolerance specified; no invented PASS margin"}
Raft envelope: {"target_view": [417, 84, 1003, 431], "observed_warm_envelope_view": [416, 82, 1004, 431], "method": "warm-colour largest component restricted to expected raft neighbourhood", "max_abs_delta_view_px": 2}
Money strip: {"window_view": [420, 835, 1000, 900], "tiles": 36, "max_tile_std": 30.90535545349121, "median_tile_std": 18.297672271728516, "max_sliding32_std": 34.485955835154066, "note": "Central region alone fails; whole-width includes side walls too"}
PICK: {"footprint_view": [655, 700, 765, 805], "producer_observation": "left hull/sail intrudes into lower-left part, see pick-footprint.png", "status": "FAIL"}

Montage viewed. Lower harbour is substantially filled by connected stone/wood arms, small hulls, rocks, surf and bottom palms. Upper-left gun is obscured by paytable; upper-right is exposed but outside the column. Water-min crop is visibly soft native water, not a local repair. Six broad planks retained, no fine strand noise observed. New plank sigma2 RMS9.27 vs8.39 previous under this precise instrument; approximate8.6 has no tolerance, so no numerical PASS invented.

Asset gutter passes95.35%; live-chrome gutter is0.0054% >=3:1 because unchanged board panel covers timber. These are different layers; passing asset gate does not certify integrated contrast. No independent art review ran.
TypeSafe Noul scope probability0.84; withholding approval from supplied observations {"not_approved": {"type": "noul", "noul": 0.94}}. Noul has no separate confidence; not image review. All threshold comparisons are deterministic Python, not Jev calls.

Self-evaluation and reusable lessons recorded as run-self-evaluation.json within authorized art/r3, not outside scope. Bash long-heredoc creation failed before writing; switched to dedicated Write tool. No generation retry.


### Same-run gutter shape correction
Primary gutter measurement now follows the ACTUAL rounded cell edge, radius8 CSS pixels, using analytic rounded-box signed distance at pixel centres and subpixel DOM rects. Previous bounding-rectangle figure95.35% is a diagnostic only and is superseded. No image changed. Final asset gutter {"layer": "adjacent timber on shipped plate at view resolution, before existing opaque board panel", "definition": "union of live subpixel cell rounded rectangles, CSS radius8px; analytic exterior distance (0,8] at view-pixel centres, intersect raft; retain plank gaps", "pixels": 37912, "pass_pixels": 36302, "face_rgb": [27.0, 32.0, 40.0], "face_provenance": "40 live face medians, all [27,32,40]", "threshold_ratio": 3, "required_percent": 95, "actual_percent": 95.7533234859675, "min_ratio": 1.0010742329440399, "p5_ratio": 3.077537335913887, "live_chrome_composite_percent_ge3": 0.0}
Outcome remains FAIL; all other numbers unchanged.


## D14 desktop proof — 2026-09-19 — REJECTED, generation stopped

Operational generation ledger. Endpoint fal-ai/nano-banana-pro/edit; request 01a0ba3b-9922-7762-bb5b-f63e0d751c9c; 2K, 16:9, PNG, num_images1, limit_generations true, seed20260919. Fields: prompt, image_urls [d14, geometry guide], aspect_ratio, resolution, output_format, num_images, limit_generations, seed. No mask.
Prompt SHA256 50d23d2468a3926fdeee7ffe069b4ef0dd0380c556d256f4c8167cdeaa2381d7. Cost $0.15; prior r3 $2.70; cumulative r3 $2.85. No correction or 4K. Current production desktop.png and all44 protected files unchanged. No pre-d14 archive created because nothing was replaced.
Image1 https://v3b.fal.media/files/b/0aab10a9/bG-28IJox0LVA-sUZNfVf_d14.jpg
Image2 https://v3b.fal.media/files/b/0aab10a9/sUFeKG8kJ1sGTB-LDV2_p_d14-guide-master-16x9.png
Result https://v3b.fal.media/files/b/0aab10ae/y2mh-q_YY-Mj5tZ8TVsmU_ufogRYBj.png

```text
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
```

Guide: desktop1440x900, board+24 margin [307,211,1133,739], four322px corners, plaque[324,774,1116,846]. Colours {"neutral": "#808080", "empty_gun_mount": "#D89040", "plaque": "#B040C0", "empty_water": "#20C8D8"}. Water takes precedence in15px corner-margin overlaps. Actual Image2 is aspect-adapted guide1440x810, crop of guide y45:855; original guide saved at backdrop/d14-guide-desktop.png.
Transform {"uniform_scale": 0.5232558139534884, "rounded_resized_size": [1440, 804], "reflection_padding_top_bottom_px": [48, 48], "source_crop": "none", "tone_or_colour_grade": "none"}. Native output2752x1536. Explicit reflection extension48px per edge has visible mirrored roof/palm artifacts; diagnostic only, not a final. No grading, repainting, object repair, local warp or crop of generated content.
Board {"bbox_xyxy": [331, 235, 1109, 715], "pixels": 373440, "water_colour_pixels": 162809, "water_colour_pct": 43.59709725792631, "nonwater_colour_pixels": 210631, "warm_colour_pixels": 183496, "warm_colour_pct": 49.13667523564696, "luma_mean": 152.0623578781062, "luma_max": 254.99999999999997, "luma_std": 51.87341205668542}
Board+margin {"bbox_xyxy": [307, 211, 1133, 739], "pixels": 436128, "water_colour_pixels": 203264, "water_colour_pct": 46.60650084378898, "nonwater_colour_pixels": 232864, "warm_colour_pixels": 195626, "warm_colour_pct": 44.85518013060386, "luma_mean": 153.37655902854203, "luma_max": 254.99999999999997, "luma_std": 51.4135914521557}
Plaque {"bbox_xyxy": [324, 774, 1116, 846], "pixels": 57024, "water_colour_pixels": 57024, "water_colour_pct": 100.0, "nonwater_colour_pixels": 0, "warm_colour_pixels": 0, "warm_colour_pct": 0.0, "luma_mean": 133.09668243546577, "luma_max": 177.659, "luma_std": 12.545875357998629}
Water numbers are colour proxies, not semantic segmentation. No spill metric: opaque full-bleed plate, no chroma key. Headroom gates N/A for non-additive backdrop.
Mounts {"top_left": {"tower_bbox": [128, 120, 288, 335], "seating_bbox": [154, 149, 253, 198], "empty": true, "seating_inside_corner": true, "sidewalls_visible": true}, "top_right": {"tower_bbox": [1161, 118, 1326, 362], "seating_bbox": [1200, 148, 1305, 199], "empty": true, "seating_inside_corner": true, "sidewalls_visible": true}, "bottom_left": {"tower_bbox": [0, 600, 301, 900], "seating_bbox": [12, 626, 253, 783], "empty": false, "carriage_bbox": [61, 636, 190, 752], "seating_inside_corner": true, "sidewalls_visible": true}, "bottom_right": {"tower_bbox": [1145, 596, 1440, 900], "seating_bbox": [1190, 619, 1439, 792], "empty": false, "carriage_bbox": [1227, 635, 1386, 763], "seating_inside_corner": true, "sidewalls_visible": true}}
Features {"cream_galleon": [388, 95, 608, 326], "black_galleon": [842, 95, 1035, 328], "rear_beach": [512, 151, 927, 274], "numbered_rafts": [330, 354, 1109, 712], "campfire_flame": [740, 178, 773, 216]}
Camera: YES tower sidewalls and both hull sides visible, camera-crop.png viewed. Hand-marked bboxes in1440x900 frame, not precise segmentation.
Density {"whole": {"bbox_xyxy": [0, 0, 1440, 900], "tiles": 1260, "median_tile_std": 28.710949897766113, "mean_tile_std": 26.29354252370577, "dead_tiles_std_lt3": 97, "dead_pct": 7.698412698412699}, "top_left": {"bbox_xyxy": [0, 0, 720, 450], "tiles": 308, "median_tile_std": 28.693008422851562, "mean_tile_std": 26.098417674566242, "dead_tiles_std_lt3": 40, "dead_pct": 12.987012987012985}, "top_right": {"bbox_xyxy": [720, 0, 1440, 450], "tiles": 308, "median_tile_std": 25.077985763549805, "mean_tile_std": 24.73382832709845, "dead_tiles_std_lt3": 27, "dead_pct": 8.766233766233766}, "bottom_left": {"bbox_xyxy": [0, 450, 720, 900], "tiles": 308, "median_tile_std": 29.641357421875, "mean_tile_std": 27.380543295826232, "dead_tiles_std_lt3": 12, "dead_pct": 3.896103896103896}, "bottom_right": {"bbox_xyxy": [720, 450, 1440, 900], "tiles": 308, "median_tile_std": 29.987722396850586, "mean_tile_std": 26.895591000457863, "dead_tiles_std_lt3": 18, "dead_pct": 5.844155844155844}}
Method: complete32px tiles on PIL L at1440x900; std<3 dead; full/quadrant origin distinct; reflection strips included, native-only results in numbers.json. No density approval: retained unwanted numbered tiles drive much of this density.
Raft-band: FAIL (mean152.06, max255, std51.87). Cannot honestly state no raft: continuous slab absent, but numbered raft grid remains.
Live composite captured from current game with html.gfx, board rect and all40 cells match live-rects.json. Opaque cell faces retained; body ground removed in preview only. Cells obscure ships at upper row; baked raft numerals remain visible between DOM cells. Montage and camera crop VIEWED.
Jev Noul stop_required0.89, modeljev-1.13.0; no separate Noul confidence. Text-observation consistency only, not independent visual QA.
Decision REJECT; explicit paints-into-board stop rule wins, no guide correction spent. Proof/composite/montage/numbers/recipe under backdrop/revision-20260919/d14/. Rerun diagnostics: cut_d14_proof.py; live capture: capture_d14.mjs (browser profile in OS TEMP, removed in finally).


## D14 masked fill attempt - 2026-09-19 - rejected

Generation ledger: fal-ai/flux-pro/v1/fill; request01a0ba4a-04d3-7dc0-8ee7-05ef3ce13857; seed20260919; num_images1; output_format png; enhance_prompt false; safety_tolerance2; sync_mode false. Native input2752x1536, returned1440x800 PNG (API MIME incorrectly says image/jpeg). One attempt; no model substitution or retry.
Price $0.05/MP. Unrounded submitted-input estimate $0.2113536; conservatively reserve $0.25 of $0.30 cap. Actual debit and billing rounding/input-output basis unavailable; do not book estimate as a verified charge.
Mask native exclusive XYXY[586,311,2166,1321]; 1,595,800px; feather12px inward. Detected raft protrusion additions0px after8px dilation. Full payload, URL, prompt, before/after diagnostics and denominators: backdrop/revision-20260919/d14/desktop-proof-filled-numbers.json.
Rejected output retained at returned size. No native desktop-proof-filled.png: no upscale permitted. No promotion; backdrop/desktop.png untouched. Current html.gfx chrome captured with TEMP browser profile, all40 cells exact to live-rects.json; rejected composite and montage viewed. Only returned-resolution diagnostic has proved outside-mask diff0/717,524; native diff unverified because native repair does not exist.
