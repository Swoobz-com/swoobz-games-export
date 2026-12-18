# STYLE REFERENCE -- the one sheet every 2D cut, fal.ai redraw, Blender render and engine effect must match
game-art-director (claude-fable-5-1), 2026-10-01. Measured off `characterpacman/board-plate-XL.png` and the chosen light-C frame
`output/env-light-20260928/img-r3/full-desktop-C-obsidian.png`; register from `docs/STYLE-FORMULA.md` (binding, not restated).

## 0. Theme sentence (Axis 1)
"A hand-painted volcano cave at the hour the lava is brightest: a cobbled basalt maze above glowing pools, mushrooms on the
ledges, steam from the vents, a thief and his pursuers on the stones." Mario-Party energy comes from the LIFE (flow, bob, bend,
pop), not from more colour: the palette is already saturated and stays as it is (USER-DECISIONS 2 and 4).
References: Supercell Clash-style hand-painted 3D (one brush, matte, soft bevels); Overcooked 2's lava levels (toy scale,
readable lanes); Pragmatic's Big Bass environmental cohesion (one light, every prop in it).

## 1. Palette (hex, measured medians; roles)
| hex | measured where | role |
|---|---|---|
| `#5c273e` | stone network median (plate), `#52273a` under light C | LANE STONE body. Everything walkable. |
| `#803c4f` | stone light p90 | stone bevel highlight (cool key from top-left) |
| `#2a0c24` | stone shadow p10 | form shadow, crack bottoms, contact shadow core |
| `#43172e` / `#3c1327` | wall median plate / under C | WALL mass; the quiet frame |
| `#722b3a` | wall light p90 | wall ridge light |
| `#cb1f04` / `#cd1b0a` | lava median plate / under C | LAVA body |
| `#fe7204` / `#ff9c54` | lava hot p95 plate / under C | LAVA veins (the only bright thing on the board) |
| `#ff980c` | lava p99.5 | vein cores, spark cores, eruption dome rim (cap: never above this) |
| `#611114` / `#591319` | lava dark p10 | CRUST plates floating on the lava |
| `#752e4f` / `#622741` | central structure slab / under C | the one COOL violet accent (ghost house); nothing else may be violet |
| `#ee480f` | mushroom cap (F-A) | emissive growth caps; bulbs of F-C/F-D/F-E |
| `#853532` / `#6a3133` | steam (ST2 / ST1 over the wall) | steam = desaturated WARM grey, never white, never blue |
| warm bounce | tint (1, .42, .10) multiplicative in linear light (env-warmth DELTA §A) | the approved amber lava bounce on stone bevels, plant undersides, lower character halves |
Cyan economy: the ONLY cyan on the board is the cyan ghost and the pellet glints; no cyan in the environment, ever. Gold = warden rim only.

## 2. Materials (what a surface must read as, 2D and 3D)
| material | look | Blender ballpark (Principled) | 2D rule |
|---|---|---|---|
| basalt lane stone | smooth matte, dusty purple-grey, broad soft shading, chunky bevels, drawn joints | base `#5c273e`, roughness 0.85, metallic 0, no normal map finer than 1/8 of a block | no micro-texture, no grain; joints as dark lines with a 1 px warm rim where lava is near |
| crust plate | darker, flat top, a thin hot line where it meets lava | base `#611114`, roughness 0.9, emission 0; the hot line is the lava beneath | plates are SHAPES (3-8 per pool), never noise |
| molten lava | body `#cb1f04` with veins `#fe7204`, soft bloom 4-6 px (plate scale) around veins | emission colour `#fe7204` strength 3 on veins, body emission `#cb1f04` strength 1 | bloom is painted softness, not a glow filter stacked on top |
| mushroom / bulb growth | emissive cap `#ee480f` on a matte stem `#5c273e`-ish | cap emission 2, stem roughness 0.8 | caps are simple spheres/discs on stems (STYLE-FORMULA §2 decor) |
| steam | soft warm-grey plume, 30-55 % opacity, curls readable, thin top | volume not needed: a sprite sheet of 8-12 curl frames rendered on black | emitted from a visible vent; never a sheet of fog |
| obsidian / bronze (structure rails, warden) | dark, one gold rim light | keep as approved (USER-DECISIONS 1) | do not touch |

## 3. Shape language
- Chunky rounded blocks, soft bevels (bevel ~ 1/6 of the block height), slightly irregular hand-drawn outlines, big simple shapes.
- Detail as SHAPES, not texture: nothing smaller than ~1/8 of a block survives at game size (plate 2752 shown at 1516 wide, i.e. x0.55).
- Stones in lava: ovoid, 25-60 plate px (14-33 desktop px), flat-ish top, one dark side; a dark contact ring + a thin hot rim where they sit.
- Plants: 3-6 stems per group, stems bend from a FIXED root, caps are the heavy part (they lag). Volume kept: a stem is a tube,
  not a line, so a bend is a skew of its upper half, never a rubber stretch.
- Steam: one broad curl at the base (about 1 cell wide), thinning upward over 2-3 cells, top wisp detached. Minimum visible amount
  = the baked ST1/ST2 plumes as painted (that is the user's reference).

## 4. Camera, perspective, scale
- Camera: high-angle front-on one-point perspective, about 60 deg from above, camera SOUTH of the board (STYLE-FORMULA §2, Tim's lock).
  Vertical lanes converge upward: the board is 1648 px wide at the top edge (577->2225) and 2463 px at the bottom (149->2612).
- Every separate asset is rendered/painted at the plate's angle: the top AND the south face show, no side faces.
- Scale ladder (plate px -> desktop px -> phone-crop CSS px, x0.5508 / x0.5904):
  one movement cell 29.5 / 43.8 wide (top / bottom rows) -> 16 / 24 -> 17 / 26; a lane 96 (rectified) -> 53; the thief ~ 1.65 cells
  radius drawn (xlplay PLAYER_ART_RADIUS_CELLS); a loose stone 25-60 -> 14-33 -> 15-35; a mushroom group 60-130 -> 33-72; E1 dome r 10
  desktop. Author every new asset at PLATE scale (x1) and check it at x0.55 (desktop) and the portrait follow-cam (js/xlmobile.js
  derives its zoom from the delivered thief; not read in this run).
- Depth order relative to the cast (front = drawn later): back wall W01-W03 < aprons A01-A04 < plants on the back/apron (F-A, F-B,
  F-C, F-D, F-N1) < pools (PROC flow) < crust plates < loose stones + their rings < lane network B01 (the base plate itself) < pellets
  < cast + cast contact shadows < sparks (foreground, occluded only by a real stone body) < steam plumes < tunnel arches W04/W05
  (the cast walks INTO them) < F-E (bottom-left, in front of the board edge) < A05 foreground lava.

## 5. Light model
- BASE = light C (r3 grade, decided 2026-09-29): walls and mass darker and cooler (`#3c1327`), lanes lifted a touch (`#714255` on
  a lane), lava broad surface compressed to about L* 49 with the crack cells carrying the hot spots. Not redder, not more saturated.
- Two lights only: (1) cool dim KEY from top-left, above (stone bevel highlight `#803c4f`, shadows fall down-right, short);
  (2) warm FILL/RIM from the lava, below and beside (tint (1,.42,.10), falloff 0.55 G(6 px) + 0.45 G(22 px) at desktop scale,
  env-warmth DELTA §A). Dominance: warm.
- Warm bounce rules (approved layer, env-warmth): reaches stone bevels, plant undersides, lower 32-92 % of a character, the structure's
  south bevel; NEVER faces/visors/eyes, never highlights L* 62-88, never lava itself; cap +12 L* on the board, +8 on figures;
  multiplicative, no screen blend, no flat orange overlay, no screen-wide pulse. Static part may touch lanes; the time-varying part
  (local lava drift +-10 %, event response tau 380 ms) is zero on lanes/route/dots.
- Shadow direction: contact shadows straight DOWN (camera south, light from above): a stone's ring is darker on its south side, a
  plant's root shadow is a flat ellipse under it, a character's s41 contact shadow is the reference.
- Flicker law: the brightest lava spots never get brighter or blink (USER-DECISIONS 4). All PROC breathing is +-4..6 L*, <= 0.07 Hz.

## 6. Edge / outline rules
- No ink outlines. Edges are soft painted transitions; a thin warm rim (1-2 plate px) where lava light catches a stone edge.
- A cut-out's alpha edge: 1.5 px feather, then re-painted rim (the cut must not carry a halo of the lava it was cut from).
- Clean-plate fill behind a cut: cloned from the same pool/wall within 60 px, flow continues, no visible seam at x0.55 and x1.
- Emissive things bloom softly (4-6 plate px), nothing else blooms. Sparks keep a core/edge treatment so they survive on the brightest
  vein (the "pale ring" defect: a spark core must stay >= +5 L* over the ring behind it, or get its dark edge).

## 7. What 2D and 3D must share so renders match
- The plate's camera (60 deg, south), the two lights above, the palette medians above, matte roughness 0.8-0.9, bevel ratio 1/6.
- Render size: 2x plate scale on a black background with alpha, then downsample to plate scale (box filter), then the x0.55 check.
- A Blender master is only accepted next to a plate crop of the same element at the same pixel scale (STYLE-FORMULA §5 check).
- Hue of anything hot: 8-20 deg (lava median hue 8, hottest 19-20, measured in xlplay ROPE notes); never yellow-white, never pink.

## 8. Numbered DO / DON'T (a generator prompt and a builder follow these verbatim)
1. DO keep every painted pixel that already works; cut, do not repaint. DON'T regenerate a region to "make it move".
2. DO give every moving thing a visible cause (lava under a stone, a vent under steam, a dome under sparks). DON'T add particles as atmosphere.
3. DO vary rhythms per pool (0.03-0.07 Hz, own phase, own direction). DON'T let the whole board pulse together.
4. DO keep lanes, pellets, faces, visors, dark form shadows untouched by any light layer. DON'T bleach a figure.
5. DO keep the original visible steam amount from a visible vent with readable curls. DON'T draw fog over a lane; ST3 is lane stone.
6. DO vary eruptions (3-6 sparks, angles, timing, which stone reacts). DON'T repeat event 1 as event 2.
7. DO author contact shadows and hot rims for every lifted stone and plant. DON'T float a cut-out with no ground.
8. DO author at plate scale and judge at desktop and phone size while following the thief. DON'T judge from enlarged crops only.
9. DO keep the structure violet and quiet. DON'T add a second cool accent anywhere.
10. DO occlude sparks with real stone bodies on the right layer. DON'T mask them with a background hotspot mask.
11. STYLE-LOCK prompt block (STYLE-FORMULA §4) verbatim for any fal.ai redraw, plus: "a single mushroom group / a single basalt stone,
    on a black background, seen from 60 degrees above, front-on, warm orange rim light from below-left, cool dim key from above".
    Negative: photoreal, glossy, plastic, fur, fabric, pores, grain, hard outline, side view, eye-level, white glow, blue light.
12. DON'T touch map layout, lanes, collision, routes, the approved characters or the three protected game hashes. Art fits the coordinates.
