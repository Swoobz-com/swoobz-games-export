# IN-MAZE SPRITES — the photoreal plush does NOT work at game size

**Test: 2026-08-10 · 4 credits · one character, not six. That was the point.**

`40-player-raw.png` — the player as a 4-view top-down sheet on a magenta screen,
anchored on Tim's reference, with a volt-cyan rim light. At 5504px it is excellent:
on-model, cleanly keyable, crisp rim.

`SPRITE-SIZE-TEST.png` — the same sprite composited onto the real board at the
**actual shipped tile sizes**. This is the only test that mattered, and it fails.

## The finding

| | tile | sprite | what a player sees |
|---|---|---|---|
| desktop | 23.6px | ~47px | an orange blob on a white body; the face is mush |
| Pixel 7 | 14.0px | ~28px | an orange dot on a white dot |

**The orange beanie reads as a gold coin.** On the mobile board the characters sit in
a field of gold dots at nearly the same size and adjacent hue. This is exactly the
failure `PAL` already documented — *"Orange is gone too: at 8px beside gold dots it
read as money"* — and the new, larger tiles do **not** rescue it. It holds at 14px and
at 23.6px.

The volt rim light does not save it either: at 28px the rim is sub-pixel and disappears,
so the findability fix evaporates at exactly the size it was needed.

**Root cause, stated plainly:** everything that makes the plush charming — fur nap, knit
texture, stitching, the sunglasses — lives at a spatial frequency that does not survive
a 200:1 downscale. What survives is the largest colour mass, which is the orange. So the
render resolves to "orange blob", and orange is the one hue this board cannot spend.

## What NOT to do next

Do not generate the remaining five plush turnarounds for in-maze use. They will fail
identically and for the same reason — 20 credits for six illegible blobs. The single
4-credit test bought that.

Do not fix it by scaling the sprites up: to read as characters they would need to be
3-4 tiles tall, in a maze whose corridors are one tile wide.

## What to do instead

**Split the character work by surface, which is what `docs/BOARD-DEPTH.md` §2 already
concluded for the board:**

- **In the maze — authored game sprites.** Bold simplified shapes derived from each
  animal's *silhouette*, high contrast, distinct at 14px, **no orange**, hunters on
  AUTOMAT's locked map, player volt. Tim already chose "silhouette first, hue second".
  These are Canvas2D shapes in the premium-2D board language — consistent with the board,
  legible at size, and they cost zero credits.
- **On the cabinet — the photoreal plush.** Attract screen, marquee, settle receipt,
  the how-to-play legend. At those sizes every bit of the fur and knit reads, and the
  orange is free because there are no coins next to it.

That is the same division the board decision landed on: **board 2D, characters photoreal
— on the cabinet, not in the maze.**

## Sheet defects, for whoever re-rolls it

Worth fixing in the prompt if this sheet is ever regenerated for cabinet use:
1. Views 3 and 4 came back as two near-identical rear three-quarters instead of clean
   left and right profiles — only 3 distinct headings, not 4. Mirroring one profile
   covers the missing heading for free.
2. Two stray blurred beanie artifacts float above the figures. `_qa-sprite-test.mjs`
   drops the top 16% of the sheet before slicing to avoid them.
3. The magenta key is clean and should be kept — magenta was chosen over green precisely
   because the volt rim is cyan and sits too close to chroma green in the keyer.
