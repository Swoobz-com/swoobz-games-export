# BOARD DEPTH + THE PLUSH CREW — proposal

**Date:** 2026-08-09 · **Status:** proposed, nothing built yet
**Sheet:** `BOARD-DEPTH.png` (this folder) · **Regenerate:** `node concept-board-depth.mjs`

Source art: `C:\Users\Erstr\OneDrive\Bureaublad\characterpacman\` — 16 renders of a
**mascot crew**, not one mascot: the same costume on different animals (black furry, ginger
cat, white bear). Orange beanie with white stripes, orange wayfarers, white SWOOBZ hoodie,
orange-and-white sneakers, blue seamless, photoreal plush/vinyl. That is a player plus five
hunters already cast.

The sheet is rendered from the **real 28×31 topology and the real `PAL`**, so it is a
proposal you can judge rather than a mood board.

---

## 1. Board depth — recommend B, EXTRUDED SLABS

The palette was already built for this and nobody used it. `game.js` `PAL` defines three
wall values with this comment:

> *"Three quantised steps — mass, line, lit core — because one mid-value stroke is a LINE,
> and core-over-dim-over-mass is a tube."*

So `wallMass #071F23` / `wall #126873` / `wallLit #1A96A6` become **shadowed base / top face
/ lit edge**, one light direction (top-left), plus a cast shadow into the corridor below each
block. The board stops being a floor plan and becomes physical slabs.

**What it does NOT touch:** the tile grid, collision, the 224×288 backbuffer, integer scale,
or any engine file. It is a pure draw change inside `game.js`'s render path — so the money
layer, the RTP proof and the "we reproduce 1980 hardware limits" IP defence all survive
unchanged. It ships as a presentation-only round, verified the same way as `6cf472a`,
`e57121b` and `94787ae`.

**Rejected: C, DEEP TILT (axonometric).** More dimensional, and the sheet shows the cost —
once the board shears, "up" on the d-pad is no longer up on screen, and reading pursuit lines
at a glance gets materially harder. In a maze chase, reading pursuit lines *is* the skill.
Not worth the trade.

> **Caveat on the sheet:** panel A ("FLAT — ships today") is a per-tile simplification I drew
> for contrast. The shipped renderer draws merged slab outlines and looks better than panel A
> does. For the true current state see `shots-verify3/pixel7-412x915-live.png`. The A→B gain
> is real, just smaller than the sheet implies.

---

## 2. Where the plush goes — the cabinet, not the maze

Putting the plush **into** the maze as the player sprite loses the pixel identity and the IP
argument in one move, and produces exactly the Frankenstein result
`end-to-end-cohesion-reviewer` exists to catch.

The resolution is already a settled decision (HANDOFF §4): **pixel CRT = the game, DOM chassis
= the cabinet.** A 1980 arcade machine had lush airbrushed side art and blocky sprites on the
screen, and nobody found that incoherent — the art *is* the character, the sprite is the
machine's rendering of him. The plush is therefore not a competing style; it is the same
character at cabinet resolution, and it **explains** the pixels instead of fighting them.

Placements:
- **Attract / bet screen** — the plush at size: who you are about to become.
- **Marquee** — a small bust beside the wordmark in the topbar.
- **Settle receipt** — the plush reacting to banked vs busted.
- **Legend / how-to-play** — the five hunters as the rest of the crew, so a new player learns
  who is chasing them.

All as **stills**. PROTECT #6 in `TASTE-REVIEW-2.md` — "the settled frame is completely
still" — is named as the thing separating this build from actual slop. The plush must not
breathe, sway or loop.

### Hard constraint: the mascot's orange is banned inside the CRT

From `PAL`'s own comment: *"Orange is gone too: at 8px beside gold dots it read as money."*
That was a measured decision. The costume's signature orange therefore cannot enter the
canvas — but at cabinet size it reads as clearly distinct from gold. This is a second,
independent reason the split is the correct home rather than a compromise.

---

## 3. The crew closes the sprite-authorship backlog

`TASTE-REVIEW-2.md` finding 6: the five hunters are one sprite recoloured, differing only by
**side-count and hue**, and two of those hues (mint-green, lavender) are off AUTOMAT's locked
map — the lavender also trips the standing purple ban.

The crew fixes that at the source. Each hunter becomes a **distinct animal silhouette**
reduced to 8px — cat ears, bear ears, round-and-low — so they are told apart by shape first
and hue second, which is exactly what the review prescribed and what the reference genre
earns its legibility from. The black one already reduces cleanly: round body, 1px band for
the beanie, 2px dark visor bar.

---

## 4. How this coheres with Pulse / Vault / Abyss

The lineage is already in the code. This game's maze teal carries its provenance in a comment:

> *"This is Pulse's hologram ink flattened onto black (`PulseSceneBackdrop.tsx:94`,
> rgba(41,230,255,0.45) → #126873)"*

That is how the Originals cohere, and it is worth stating explicitly because it is a rule, not
a vibe:

1. **One locked token map** — AUTOMAT's `AUTOMAT-DOODLE-SKIN-SPEC.md`: volt `#00F0FF`, gold
   `#f0b542`, cyan pinned to four named jobs.
2. **Money is always gold**, in every game, with no exceptions.
3. **Each game's structural hue is derived from a sibling's documented value, with the source
   file cited in a comment.** Traceable lineage, not similar vibes.

The plush crew would extend that with the first shared **character** layer across the line.

---

## 5. Build order if approved

1. **Extruded slabs** — presentation-only round in `game.js`; engine byte-identical.
2. **8px sprite crew** derived from the plush, silhouette-first — closes finding 6 and the
   off-map hues together.
3. **Cabinet placements** of the plush stills in the chassis.
4. Re-run `taste-guardian` — its re-review trigger is already met (`horizOverflow` false and
   the stage is a bezel), and findings 4/5/6 were explicitly partly a function of how small
   the canvas used to be. It is now 373×480 at integer scale 5.
