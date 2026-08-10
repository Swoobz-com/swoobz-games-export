# CONCEPT ART — the PLAYSET direction

**Generated:** 2026-08-09 · Higgsfield `nano_banana_pro` (served as `nano_banana_2`), 4K,
3 images · **12 credits** (4 cr each; balance was 1107.68, `unlim.available: false` so
everything billed).

Repo copies are 1800px JPGs (63MB of 4K PNG → 0.9MB). **Full-res is recoverable** from the
CloudFront URLs below — they are curl-able.

| file | what it proves | full-res |
|---|---|---|
| `01-hero-playset.jpg` | the whole board as a physical toy playset | [4K PNG](https://d8j0ntlcm91z4.cloudfront.net/user_3FzP62OkeSn8OYHW3kjt3xDrWKK/hf_20260809_214233_b2f7e570-195d-4fac-98e1-7d356e401bf2.png) |
| `02-door-moment.jpg` | the door/monster bust mechanic, in-world | [4K PNG](https://d8j0ntlcm91z4.cloudfront.net/user_3FzP62OkeSn8OYHW3kjt3xDrWKK/hf_20260809_214233_5e4844e2-dd57-4dcf-8793-8db2af1798aa.png) |
| `03-wall-block.jpg` | the tiling wall material, isolated | [4K PNG](https://d8j0ntlcm91z4.cloudfront.net/user_3FzP62OkeSn8OYHW3kjt3xDrWKK/hf_20260809_214233_0f275c60-f67f-4523-b81c-141a0893bb66.png) |

---

## Read these before using the art

**1. The generated maze is NOT grid-aligned, and never will be.** That is the whole reason
the credits went where they did. A model cannot produce a maze that maps to the engine's
28×31 tile grid, so if board geometry came from Higgsfield the characters would not walk in
the corridors. **Board geometry stays procedural** (drawn by `game.js`, perfectly aligned);
Higgsfield supplies **materials and characters**. Treat `01` and `02` as *look targets*, not
as shippable boards.

**2. Generated wordmarks are unreliable.** `01` rendered `SWOOBZ` correctly on all three
hoodies; `02` came back slightly malformed. For any shipped asset the wordmark should be
**composited, not generated**.

**3. The material in `03` is the deliverable.** Flocked teal felt, lit top face, darker
sides, soft-rounded edges, on pure black — that is a sliceable, tileable wall block that maps
directly onto the three values `PAL` already defines (`wallMass` / `wall` / `wallLit`).

---

## Prompts, cleaned, for re-rolls

Two of the prompts I submitted contained stray non-Latin characters from a typing slip (a
`需要` in the model-search query and a `no人` inside `03`'s negative block). Neither visibly
harmed the output — `no人` sits in a negative list and reads as "no person" — but the
versions below are the corrected ones. Re-roll from these, not from the job history.

### 01 · HERO PLAYSET — `nano_banana_pro`, 4k, 16:9

> Premium toy product photography of a miniature tabletop maze playset, shot like a
> collectible diorama. STYLE LOCK: photoreal macro product render, soft studio lighting,
> shallow depth of field, matte materials, no illustration, no cartoon shading. THE BOARD: a
> rectangular maze built from extruded rectangular blocks standing about 2cm proud of a matte
> charcoal base; every block is deep teal flocked felt with a slightly lighter teal top face
> and darker shadowed sides; corridors between the blocks are matte near-black. Small
> polished gold metal coins sit spaced along the corridor floors like breadcrumbs. At the far
> top edge of the board stands a narrow glowing cyan-white archway, the only light-emitting
> object on the board. CHARACTERS: three small plush vinyl toy animals stand in the corridors
> at different points, each about the height of two blocks — a black fluffy creature, a
> ginger tabby cat, and a white fluffy bear. All three wear the identical outfit: a ribbed
> orange knit beanie with white horizontal stripes, chunky orange wayfarer sunglasses, an
> oversized white ribbed hoodie and matching shorts with a bold black SWOOBZ wordmark across
> the chest, and white sneakers with orange accents. Real fur and knit fibre texture, visible
> stitching. CAMERA: elevated three-quarter angle looking down across the board, wide
> framing, the whole maze visible, gentle perspective. LIGHT: soft key from the upper left,
> deep soft shadows pooling in the corridors, subtle cool rim light. NEGATIVE: no text or
> logos anywhere except the SWOOBZ wordmark on the hoodies, no orange anywhere on the board
> or walls, no rainbow colours, no confetti, no sparkles, no particles, no glowing dots, no
> UI overlay, no watermark, no humans, no clutter around the board.

### 02 · THE DOOR MOMENT — `nano_banana_pro`, 4k, 16:9

> Premium toy product photography, dramatic low camera looking straight down a narrow
> corridor of a miniature maze playset. STYLE LOCK: photoreal macro product render, soft
> studio lighting, shallow depth of field, matte materials, cinematic, no illustration, no
> cartoon shading. FOREGROUND: a small black fluffy plush vinyl toy animal mid-stride walking
> toward the camera, wearing a ribbed orange knit beanie with white horizontal stripes,
> chunky orange wayfarer sunglasses, an oversized white ribbed hoodie and shorts with a bold
> black SWOOBZ wordmark on the chest, and white sneakers with orange accents; real fur and
> knit fibre texture, sharply focused. THE CORRIDOR: walls are extruded blocks of deep teal
> flocked felt with lighter teal top faces and dark shadowed sides, receding into soft focus;
> the floor is matte near-black with small polished gold metal coins spaced along it.
> MIDGROUND EVENT: set into the left teal wall a small hatch door stands open, and a dark
> silhouetted plush shape is emerging from the black opening behind the walking character,
> lit only by a faint spill; menacing but soft-edged and toy-like. FAR BACKGROUND: a narrow
> glowing cyan-white archway at the end of the corridor, softly out of focus, the only
> light-emitting object. LIGHT: low warm key from the upper left, deep shadow, cool cyan
> spill from the distant archway. NEGATIVE: no text or logos except the SWOOBZ wordmark on
> the hoodie, no orange on the walls or floor, no blood, no gore, no sharp teeth, no rainbow
> colours, no sparkles, no particles, no UI overlay, no watermark, no humans.

### 03 · WALL BLOCK MATERIAL — `nano_banana_pro`, 4k, 1:1

> Studio material study, single object, isolated on pure black. A single rectangular maze
> wall block for a miniature toy playset, photographed at a three-quarter elevated angle so
> the top face and two side faces are all visible. MATERIAL: deep teal flocked felt with fine
> visible fibre nap, a slightly lighter teal top face catching a soft key light from the
> upper left, and noticeably darker shadowed sides; edges very slightly rounded and softly
> worn like an injection-moulded soft-touch toy component; subtle fabric grain, no gloss, no
> reflections. STYLE LOCK: photoreal macro product photography, seamless pure black
> background, soft large key light from the upper left with a gentle fill, crisp focus across
> the whole block, neutral colour, no colour cast. FRAMING: the block centred and filling
> most of the frame with generous even margin, no cropping. NEGATIVE: no text, no logos, no
> branding, no background objects, no props, no table surface, no gradient backdrop, no
> shadow cast onto a floor, no rainbow colours, no orange, no gold, no watermark, no person,
> no other blocks.

---

## Next batch, if the direction is approved

The characters are what the game actually needs, and they are **not** generated yet. A maze
game needs each crew member in **4 headings** (up / down / left / right) at a consistent
elevated 3/4 camera and a consistent scale, keyable. That is 6 characters × 4 = 24 images
≈ 48-96 credits depending on resolution.

Two constraints for that batch, both learned here:
- **Do not use `nano_banana_pro` for keyable sprites** — the `higgsfield-generation` skill
  records that it bakes a foggy background and an opaque checkerboard on transparency
  requests. Pick a keyable path, or budget a `remove_background` pass.
- **Anchor on a reference** so identity holds across 24 images, via `media_import_url` +
  the CloudFront URL of an approved character render.

---

# ROUND 2 — the decisive test: can a generated board actually ship?

**Generated 2026-08-10, +12 credits** (3 × 4 cr at 4K). Committed as 1700px JPGs.

| file | question it answers | verdict |
|---|---|---|
| `30-relight-aligned.jpg` | feed the REAL aligned board back as a reference — will the model re-render it beautifully while preserving the layout? | **NO.** Gorgeous, and the topology drifted. |
| `31-topdown-playset.jpg` | what does the photoreal playset look like from the actual gameplay camera? | good, but same alignment problem |
| `32-premium-2d.jpg` | what does a premium *2D* board look like? | **the answer** |

## The finding

`30` is the important one. It was given `output/BOARD-PLAYSET.jpg` — the real
28×31 topology — as an image reference, with an explicit instruction to change
only materials and lighting and to preserve the maze "wall for wall and corridor
for corridor". It came back **beautiful and wrong**: uniform block rows, a
tidier and more regular layout, not our maze.

So image-to-image does not preserve grid topology either. Which closes the
question: **there is no prompt that yields a shippable photoreal board.** Getting
that look with our layout requires real 3D (three.js) or a 3D scene rendered in
software we control — a large lift — not generation.

## The recommendation: premium 2D, built procedurally

`32-premium-2d.jpg` is made entirely of primitives — rounded rects, an offset
drop shadow, a lighter top edge, gold discs with a highlight slash, a neon arch.
Every one of those is a Canvas2D call, which means it can be drawn **at the exact
grid, with no AI in the render path and no alignment risk.**

Proven, not asserted: `concept-board-2d.mjs` builds that style on the real
topology → `output/BOARD-2D.jpg`. Compare it against `output/BOARD-PLAYSET.jpg`
(the photo-composite attempt) — same maze, and it reads as a designed object
instead of a flat texture map.

Why 2D wins here beyond alignment:
- **Scales crisply** at any DPR; photo textures do not, and they bloat the bundle.
- **Presentation-only** — the engine, the integer grid and the RTP proof are untouched.
- **The palette already fits it**: `PAL`'s three wall values map straight onto
  mass / body / lit edge.

The photoreal plush work is not wasted — it goes where it always belonged, on the
**cabinet**: attract screen, marquee, settle receipt, and the character sprites
themselves. Board 2D, characters photoreal. See `docs/BOARD-DEPTH.md` §2.
