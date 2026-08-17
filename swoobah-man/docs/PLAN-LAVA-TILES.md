# PLAN — THE LAVA TILES (HANDOFF item #1)

**Status: PROPOSAL. Not one credit is spent until Tim says yes to the list below.**
Balance verified this session: **851.43 credits** (HANDOFF's "~918" was stale).

---

## WHY THIS EXISTS

Tim's instruction on `C:\Users\Erstr\OneDrive\Bureaublad\characterpacman\map new.jpg`:
*"use this art 100%, not the map structure"*.

The build today has a flat `#f4671b` where the reference has **cracked basalt causeways,
molten flow with cooled crust islands, and glowing ember dots with bloom**. A colour is
not the art. That needs generated TILES.

The mapping is already right and is NOT in question: **dark basalt = walkable, glowing
pool = wall**. Session 10 established that (`012f759`, "the lava field inverts what a wall
is") and looking at the reference confirms it.

## WHAT THE REFERENCE ACTUALLY CONTAINS — read off the image, not remembered

1. **Basalt causeway** — irregular polygonal cobbles, dark, with a warm rim-light along
   every edge that faces a pool. This is the WALKABLE surface and it carries the dots.
2. **Lava pool** — the wall. Bright orange flow with **darker cooled-crust islands**
   floating in it, and a **yellow-white hot lip** where it meets the causeway.
3. **Ember dots** — the money. White-hot centres with an orange halo, sitting ON the
   causeway. Brighter than the lava around them.
4. Deep cavern surround, smoke wisps, and a back cliff face — **out of scope**, the board
   is the board.

The single most important property: in the reference the read is **dark path, bright
pool**. That is what makes route-vs-lava legible at a glance, and it is the thing the
generated tiles must not lose.

## THE PALETTE DECISION THIS DEPENDS ON — SETTLED 2026-08-17

Tim chose: **the player and the GATE go white-hot ember; cyan retires from this game.**
The board stays lava. `#00F0FF` registry volt against a saturated warm board was a BAN 1
violation ("warm + cyan is TOTAL") and the volt lost.

Consequence for these tiles: the lava must NOT climb so bright that it competes with the
white-hot player, the white-hot GATE, or the gold money. **The pool is the second
brightest thing on the board, never the first.**

## BUILDABILITY — settled before spending, per session 10 lesson 1

A concept render cannot answer this, so it was checked against the renderer:

- Under camera 2 `POV_KX = 1.000`, so `povS(u) == 1` at every depth and **every cell is an
  axis-aligned rectangle**, not a trapezoid. A square tile blits without distortion. This
  is the property that makes the whole idea cheap.
- `js/game.js` already keeps a `boardCache` offscreen canvas and blits it whole. With the
  follow camera live the cache is currently bypassed, which would make a textured board
  repaint per frame.
- **Therefore the implementation is: bake the whole textured board ONCE into a full-board
  offscreen canvas, then blit only the visible window each frame.** One `drawImage` per
  frame, so texture complexity costs nothing at runtime. This is the standard scrolling
  tilemap technique and it is why tile detail is affordable here.
- Tile authoring size: at `CAM_Z 1.62` on a Pixel 7 a tile is **24.19 CSS px = ~63 device
  px**. Author at **128px** so it is never upscaled on any phone, and downsample.

## THE BATCH — the exact list, and the count

One **seedream 4K sheet**, flat key screen, containing all of:

| # | tile | what it must be |
|---|---|---|
| 1 | basalt causeway, field | irregular dark cobbles, tileable on all four edges, no directional light baked in |
| 2 | basalt causeway, lip | the edge course that faces a pool — carries the warm rim-light |
| 3 | lava pool, field | molten flow, tileable, with cooled-crust islands |
| 4 | lava pool, hot rim | the yellow-white lip where flow meets stone |

**Cost: ~1–3 credits for the sheet.** Sliced locally into four 128px tiles, keyed and
verified in-repo — no further generation.

**Prompt discipline** (`~/.claude/skills/prompt-craft`, `higgsfield-generation`): one
style-lock block, one consistency-lock, one NEGATIVE block. The NEGATIVE block must
exclude, at minimum: any cyan or teal, any purple/lila, pure white, pure black, baked
directional shadows, text, logos, characters, and any perspective — these are FLAT
top-down tiles, and the camera supplies the tilt.

## THE GATE THIS MUST PASS — agreed before generating

1. **The board at ~380 CSS px still reads route-vs-lava at a glance.** Judged at that
   size, never on a contact sheet (session 10 lesson 2). If a stranger cannot tell where
   they may walk in one second, the tiles are wrong however pretty they are.
2. `node validate.mjs` stays at its current PASS count.
3. The dead coin and the live coin both stay legible **against the new causeway**, measured
   by contrast ratio and CIEDE2000 — this is the check that measured only **3.02:1 against
   a 3:1 floor** in session 9 and has since gone red. A texture under the money is exactly
   what breaks it.
4. Frame cost stays inside the 8.33 ms half-budget gate.

## WHAT IS EXPLICITLY NOT IN THIS BATCH

The cavern surround, the back cliff, smoke, the ember-dot sprite itself (the money is a
separate baked sprite — `js/coinsheet.js` — and re-baking it is HANDOFF item #3), and the
cast. One thing at a time.
