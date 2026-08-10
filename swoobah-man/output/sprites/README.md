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

---

# ROUND 2 — purpose-built drafts. Both work.

**+8 credits** (2 × 4 cr). `50-vector-draft.png`, `51-pixel-draft.png`,
compared at the shipped tile sizes in `DRAFT-COMPARE.png`.

Tim's call: design the character small from the start instead of shrinking a
photoreal render. Correct, and it works.

## The fix that mattered

**The beanie is volt cyan, not orange.** Orange was the largest colour mass on the
plush, so it was the only thing that survived downscale — and it collided with the
gold coins. Volt is the player's own registry colour, so the one feature that
survives at 14px is now the feature that says "this is you". Compare the mobile
panel of `DRAFT-COMPARE.png` against `SPRITE-SIZE-TEST.png`: orange dots in a field
of gold dots, versus figures.

Also: detail budget collapsed to a bold silhouette (big head, tiny body, one visor
bar), and both drafts are drawn in flat-with-depth rather than photoreal.

## Verdict at shipped sizes

| | desktop 23.6px | Pixel 7 14.0px |
|---|---|---|
| **VECTOR** | reads clearly, clean | reads, slightly soft |
| **PIXEL** | reads clearly, more crunch | reads, crisper edges |

**Recommend VECTOR**, on one ground that is not taste: the board is smooth rounded
slabs, and hard pixels against it read as a register clash — the same objection the
maker raised about the pixel Warden death sitting on the vector board. Vector keeps
one language across board and cast. Pixel is genuinely charming and marginally
crisper at 14px (nearest-neighbour preserves its edges where vector goes soft), so
it is a real option if the crunch is wanted deliberately.

**Measurement note:** a pixel sheet MUST be downscaled with
`imageSmoothingEnabled = false`. Smooth-scaling it turns it to mush and the
comparison slanders it. `_qa-sprite-compare.mjs` sets it per sheet.

## The next problem, unsolved

Five hunters must be told apart from each other AND from the player, at 14px,
without gold (money), volt (player + GATE) or orange (money-adjacent). AUTOMAT's
locked map does not leave five free hues. So hue cannot carry this — **silhouette
and value have to**, which is exactly why taste-guardian said "silhouette first".
Workable differentiators at that size: overall body shape, ear/head profile, and
light-vs-dark value. That needs its own draft round and the same size test before
any batch of five.

## Sheet defects
- `50-vector-draft` carries a desaturated-magenta drop-shadow ellipse; a naive
  magenta key leaves it as a grey blob. The key in `_qa-sprite-compare.mjs` reaches
  it (any pixel where red and blue both clearly exceed green is backdrop).
- `51-pixel-draft` has a hard black ground line across the bottom; the slicer drops
  the bottom 7% or every bbox grows to the full sheet height.
