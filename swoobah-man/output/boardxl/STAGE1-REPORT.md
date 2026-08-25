# XL BOARD — STAGE 1 REPORT (2026-08-22)

**Stage 1 board render: DONE.** **Stage 1 mapping gate: FAIL.** **Stage 2 not started** —
Tim's own instruction was to report Stage 1 first if the mapping bar failed, and it failed
by a distance that no tuning closes.

---

## 1 · The headline

`characterpacman/mapspec-xl.json` is a clean, correct 29 × 19 maze. It is **not the maze
`board-plate-XL.png` paints.** The plate is a *different* maze that happens to look like the
same kind of thing.

Measured against the bar written down in `PREREG.md` **before** any number was computed, and
with the board's four corners left free to move so the grid got its best possible fit:

| | measured | bar |
|---|---|---|
| grid vs the plate's own colour | **73.03 %** (398/545) | 95 % |
| grid vs Tim's traced pools | **73.88 %** (280/379) | 95 % |
| lava recall (colour) | **40.4 %** | 90 % |
| lava recall (trace) | **25.3 %** | 90 % |
| pools Tim outlined / lava regions in mapspec | **21 / 32** | equal |

**The number that settles it is not any of those.** It is the control:

| grid | vs plate colour | vs Tim's trace |
|---|---|---|
| mapspec as written | 73.03 % | 73.88 % |
| mapspec **shifted one cell right** | 72.29 % | 72.82 % |
| mapspec **flipped upside down** | 70.64 % | 73.61 % |

A map that beats being upside-down by two points is not a map of this picture. Roughly 70 % is
just what you score by calling everything "walkway" on a board that is 71 % walkway.

## 2 · The ruler is not the problem

The obvious objection is that my fit, my classifier or my sampler is broken. That objection is
live — the first version of the sampler *was* broken (it collapsed a 33-point disc to a single
pixel; caught, fixed, and every number here is post-fix).

So the identical pipeline was run against `board-blueprint-XL.png`, which **is** mapspec rendered
flat, by construction:

```
MUST-PASS CONTROL — the SAME method on the blueprint mapspec was drawn from
  agreement 100.00%   (545/545)   lava recall 100.0%   walkway recall 100.0%
  shifted one right 76.88%      flipped top-to-bottom 87.71%
```

100.00 %, 545 of 545, **on its first guess with no fitting at all**. The method resolves a grid
it is given correctly. It scores the plate at 73 %.

## 3 · What is different, in plain terms

Open `STAGE1-plate-vs-blueprint.png` — the plate un-projected to a flat top-down board, directly
above the blueprint, same scale, same grid, same magenta pips marking the cells mapspec calls
lava. On the blueprint every pip sits on orange. On the plate they do not.

Three differences you can see without any measurement:

1. **The pools are the wrong shape.** mapspec's lava regions are rectangles — 3×3, 3×2, 1×3.
   The plate's pools are L-shapes and hooks. This one is decisive on its own: a perspective
   projection maps a convex shape to a convex shape, so **no camera solve can turn a rectangle
   into an L.**
2. **The outer bars are missing.** mapspec has four vertical lava bars down column 1 and four
   more down column 27. The plate paints plain stone there — an empty ring road on both sides.
3. **The count is wrong.** 21 pools painted, 32 lava regions specified.

## 4 · Can the spec be re-derived from the art instead?

Asked and answered, because it is the obvious other way out. **No — not automatically.**

`_qa-xl-lattice.mjs` rectifies the plate and searches every lattice from 9×7 to 44×30, with a
sub-cell phase search, scoring how many cells come out decisively one thing rather than
straddling an edge. Art drawn on a lattice shows a sharp peak at that lattice and collapses when
the lattice is moved half a cell off it. The plate shows no such peak:

| lattice | best phase | worst phase | spread |
|---|---|---|---|
| the plate at 29 × 19 | 75.1 % | 66.4 % | **8.7 pts** |
| the plate at 35 × 30 (its best) | 82.8 % | 71.0 % | **11.8 pts** |
| **the blueprint at 29 × 19** (art that IS on a grid) | **100.0 %** | **43.7 %** | **56.3 pts** |

mapspec's own 29 × 19 ranks **338th of 864** candidate lattices. The painting is freehand: there
is no integer grid hiding in it to recover.

## 5 · What that leaves — Tim's call

Three roads, and I am not taking any of them without a decision:

**A · Re-paint the art from the blueprint.** Keep mapspec (it is a good maze: 389 walkable cells,
0 dead ends, fully connected, mirror symmetric — all four claims re-derived and confirmed here).
Regenerate the plate with the blueprint actually enforced. The gate above is the acceptance test
and it is already built: it takes one command and gives a number.

**B · Author a new mapspec by hand from the painting.** The trace is good enough to read a maze
off by eye, cell by cell, and then the *spec* is re-verified for connectivity, dead ends and
symmetry — the picture stops being the authority the moment it disagrees with playability.
Slower, but it keeps the art Tim already approved.

**C · Drop the grid.** Use Tim's traced outline directly as a free-form walkable polygon mask.
The art is then always right by definition — but the game stops being a lattice game, which
changes movement, cornering, dots and hunter targeting. This is a design change, not a mapping
change.

**My recommendation is A**, on one ground: the maze's *playability* properties (connected, no
dead ends, symmetric, tunnel rows) are properties of the spec, and they are already proven. Under
B they have to be re-proven against whatever the painting happens to be, and the painting was not
authored with them in mind. Under C they stop being checkable at all.

## 6 · What IS delivered and standing

`boardxl.html` + `js/boardxl.js` — the new board, clean slate, its own entry point.

* The plate renders full-frame, contain-fit and letterboxed, at any canvas shape.
* `G` toggles the grid overlay, `L` the lava wash.
* Frames: `STAGE1-board-{wide,tall,phone}.png`, `STAGE1-grid-{...}.png` (grid + mapspec's lava
  wash), `STAGE1-lattice-{...}.png` (grid lines only — this is the one that shows the corner
  solve landed; with the magenta on, a bad perspective and a wrong map look identical).
* No page errors, no failed requests, at all three viewports.

**Board fill by viewport** — and there is a finding in here:

| viewport | canvas | board | fills |
|---|---|---|---|
| 1600×900 @2 | 3136×1582 | 2834×1582 | 90.4 % |
| 900×1100 @2 | 1736×1944 | 1736×969 | 49.8 % |
| **412×915 @3 (phone)** | 1140×2184 | 1140×636 | **29.1 %** |

**This board is landscape.** It is 1.79 : 1 where the shipped 25 × 50 board is 1 : 2. On a
portrait phone it is a band across the middle using under a third of the frame. That is a
product decision waiting to happen — landscape lock, a much taller frame, or a different board
proportion — and it is worth deciding before the art is re-generated, because it changes the
plate's aspect ratio.

## 7 · The old board is untouched

`index.html` still loads `js/game.js` and the 25 × 50 board, exactly as before. The switch is the
**entry point**, not a flag: the two boards share no line of code and no constant, so nothing
from the recessed-lava shader, the POV camera solve, `RECESS_*` / `FACE_*` / `COB_*` or the face
material can leak into the new path. Nothing was deleted.

The four money files are byte-identical — nothing in this session opened them:

```
round.js      6305  13b4e581cfe83d73   2026-08-05
math.js      14143  0a59f712d542f846   2026-08-11
tables.js    10070  1114cf59e5cd9e2a   2026-08-14
entities.js  14526  00467a765edf182c   2026-08-13
```

`js/boardxl.js` refuses to answer `isWalkable()` — it throws, naming the gate — while
`GRID_READY` is false. A silent `return true` there is how a character ends up walking on
painted lava with every test green.

## 8 · How to re-run any of it

```
node _qa-xl-decode.mjs        # PNG -> raw RGBA (once; everything else is plain node)
node _qa-xl-align.mjs         # register the traced copy onto the plate
node _qa-xl-trace.mjs         # Tim's outlines -> truth mask + the four board corners
node _qa-xl-fit.mjs 21        # fit the grid, score it against PREREG.md
node _qa-xl-poscontrol.mjs    # the must-pass control on the blueprint
node _qa-xl-lattice.mjs       # what lattice, if any, the painting is on
node _qa-xl-rectify.mjs       # the plate-vs-blueprint comparison sheet
node _qa-xl-boardshot.mjs     # the Stage-1 board frames
```
