# STYLE FORMULA — what the board plate's art style actually is, read off the plate

Written 2026-09-04 (SESSION 31e) after Tim: *"kijk wel eerst wat voor stijl onze map is; de art
stijl moet ook overeenkomen met de map, dus dimensie én art stijl, het hoeft alleen niet in magma
te zijn."* Every character candidate is held against this, before any credit is spent on
directions or loops. Read off `characterpacman/board-plate-XL.png` at native resolution
(2752×1536; crops in `output/template-v3/_plate-*.png`), not off memory.

## 1 · The register, in one line

**Stylised hand-painted 3D game art** — the Supercell / Overcooked / Blizzard-cinematic-lite
register: smooth MATTE surfaces, chunky rounded forms with soft bevels, flat colour fills with
gentle painted gradients and soft ambient occlusion, NO micro-texture, NO grain, NO glossy
specular, emissive things bloom softly. Not photoreal, not vinyl-toy CG, not knit/fabric.

## 2 · What the plate does, feature by feature

| feature | what the plate does | what a character must therefore do |
|---|---|---|
| **surface** | basalt slabs are smooth, matte, dusty purple-grey (`#4a3a4a`-ish mid, `#2a2230` shadow), with broad soft shading and no noise | matte body, broad soft shading; no fur strands, no knit loops, no pumice pores, no gloss |
| **form** | chunky rounded blocks with soft bevelled edges, slightly irregular hand-drawn outlines, big simple shapes | round-cornered, chunky, hand-formed silhouettes; detail as SHAPES not texture |
| **edges** | soft, slightly painterly transitions; no hard black outlines; a thin warm rim where lava light catches an edge | soft edges; a warm rim light on the underside; never an ink outline |
| **texture** | cracks and joins are drawn as shapes (a line with its own soft glow), there is no pixel-level texture anywhere | ribs of a beanie, seams, labels drawn as a few clean shapes, not a fabric map |
| **light** | dim cool ambient from above, the dominant light is the WARM ember glow from below and beside; soft bloom around emissive lava; slight haze | key from top-left dim and cool; fill and rim from below, warm; soft bloom on any bright accent |
| **colour** | limited palette: dusty purple-grey, deep saturated red-orange, warm orange bloom, near-black shadows; mid-tones a little desaturated, accents fully saturated | the character's own colours are allowed (brown, pink, purple), rendered with the same rule: mid-tones slightly dusty, one or two fully saturated accents |
| **decor** | the edge mushrooms are simple emissive spheres on stems; smoke is a soft painted plume | small features are simple primitives, not modelled detail |
| **camera** | high-angle front-on one-point perspective, ~60° from above, camera south of the board (Tim's lock, `input/prompt pov.xlsx`) | same angle: the top of the character shows, the south face shows, no side faces |
| **scale of detail** | nothing smaller than ~1/8 of a block reads; everything is built for a 2752-px plate shown at ~1568 | at 26–38 px on screen only 3–4 shapes survive: body, beanie band, glasses, one accent |

## 3 · What each round so far got wrong against this

- **S30 plush (seedream, fur + knit):** fabric micro-texture, photographic fur — off-register, too bright.
- **S30c procedural:** right values, but vector-flat: no painted gradient, no bloom, hard edges.
- **S30d map-material ball:** right register and material, but the cobble+grout pattern read as a brain, and the board's own material is invisible on the board's lane (1.18:1).
- **S31c template v2 (nano-banana lava):** right register, still lava-coloured, dark on the lane.
- **S31c seedream v4:** photoreal pumice and stone — wrong register (grain, pores, real-photo light).
- **S31d template v3 (vinyl):** right dimension and Tim's colours, but glossy CG toy: hard specular on the lenses, plastic sheen, too clean — one step too far from painted.

## 4 · The prompt block that encodes this (use verbatim as the STYLE-LOCK)

> Stylised hand-painted 3D game art, exactly the render style of the reference maze: smooth matte
> surfaces with soft ambient occlusion and gentle painted gradients, chunky rounded forms with soft
> bevelled edges, detail drawn as a few clean shapes, no micro-texture, no grain, no fabric or fur
> texture, no glossy specular highlights, no photorealism. Dim cool key light from the top-left,
> the dominant light a warm glow from below with a soft rim on the underside and a soft bloom on any
> bright accent, slight atmospheric haze. High-angle front-on camera about 60 degrees from above.
> Soft 3D. Soft 3D.

Negative tail: `photoreal, glossy, plastic sheen, fur, knit texture, fabric weave, pores, grain,
hard outline, side view, eye-level`.

## 5 · How to check a candidate (cheap, before anything else)

`python output/cast-proc/_stylecompare.py "<label>=<keyed sprite>"` for the numbers (sat, lum,
edge, light direction) next to the plate's, and the eye on the plate crops next to the sprite at
the same pixel scale. A candidate that needs a gloss highlight or a fabric texture to read is
off-register by definition.
