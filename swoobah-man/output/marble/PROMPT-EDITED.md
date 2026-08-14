# The material-swap prompt, edited for the 25-class stencil

Tim's prompt works and is not being rewritten. Four edits, and the reason for each.
Everything not shown here is **unchanged** — copy his original text for those parts.

---

## EDIT 1 — the camera line. **REQUIRED.**

His original says:

> Keep the same elevated three-quarter camera, same framing, same 3D height, same soft rounded
> corners as the input.

The stencil is **not** three-quarter. Its crown is a flat top-down plan view and its side band is a
vertical face seen straight on, because the game applies the camera itself — `povCell()` scales
every tile by its row, which reproduces the 60-degree pitch exactly. Bake a three-quarter view into
the sprite and it is wrong at every row except one. Replace with:

> Keep the EXACT camera of the input and do not re-project it. The CYAN crown is a FLAT TOP-DOWN
> plan view — a square read straight down, with no perspective, no vanishing point, no tilt. The
> ROYAL BLUE band below it is a VERTICAL wall face seen straight on. Do not add perspective. Do not
> make the crown a parallelogram or a trapezoid. Do not foreshorten it. Same framing, same 3D
> height, same soft rounded corners as the input.

## EDIT 2 — the seam rule. **REQUIRED. This is the one that fixes the sugar-cube look.**

Nothing in the original forbids an edge highlight in the middle of a module, so every tile came
back individually bevelled and a 3x6 island read as a stack of separate cubes. Add:

> BEVEL ONLY ON THE OUTER SILHOUETTE. The soft rounded bevel, the rim light and any edge highlight
> appear ONLY on the outside contour of each module, where stone meets green. The INTERIOR of a
> module is one continuous unbroken slab of stone: no seam, no groove, no bevel, no rim, no shadow
> line, and no change of tone anywhere inside the silhouette. Where the crown is wide, it is ONE
> solid mass, not a row of separate blocks pushed together.

## EDIT 3 — course alignment. **REQUIRED for tiling.**

Each module's centre tile is cropped out and placed next to a tile cropped from a *different*
module. If the courses do not land on a common grid, the board shows broken masonry at every tile
boundary. Add:

> Brick courses run on a REGULAR GRID whose cell is the wall thickness, aligned to the image axes
> and identical on every module in the sheet. Courses must be continuous straight lines across the
> whole width of a module. Two modules placed edge to edge must continue each other's courses
> exactly. Do not randomise the course offset per module. Do not rotate the coursing.

## EDIT 4 — the light direction. **Cheap, worth doing.**

The delivered kits are lit from the north-EAST; everything else the game draws is lit from the
north-WEST, measured (vertical bar crown reads L 163.5 on its left 8 columns against 228.9 on its
right). Add one sentence to the WALL MATERIAL block:

> Key light comes from the UPPER LEFT (north-west). The top and left outer edges of every module
> catch the light; the bottom and right outer edges are slightly darker. Identical light direction
> on every module in the sheet.

---

## The material block — swap this one paragraph, keep everything else

**SANDBRICK** — his original text, unchanged:

> WALL MATERIAL: improved cut honey-cream sandstone ashlar. Game-ready masonry, not ugly adobe.
> Large readable rectangular blocks -- about two bricks across the wall thickness on the crown, two
> or three courses on each side face. Not a tiny wallpaper brick stamp. Not crumbly mud bricks. ONE
> color family on every face: warm honey, apricot-cream, pale sandstone. Same stone wraps the crown
> and the side. Tight recessed taupe mortar. Light chips and wear only.

**CARRARA MARBLE** — the same shape of instruction, retuned:

> WALL MATERIAL: polished Carrara marble ashlar. Game-ready cut stone, not raw rock. Large readable
> rectangular blocks -- about two blocks across the wall thickness on the crown, two or three
> courses on each side face. Not a tiny wallpaper stamp. ONE color family on every face: cool
> white, pearl grey, faint blue-grey. Soft grey veining that reads at small size -- a few broad
> veins per block, never fine noise. Same marble wraps the crown and the side. Tight recessed pale
> grey mortar. Light chips and polish wear only.

Note on marble: measured against the game's coin, white Carrara puts an x-rayed coin at **1.12:1**
against a 3:1 floor. That is being solved on the game side (dark coin core plus a coal outline on
the cast), **not** by greying the stone — so the marble may stay white.

---

## What to run it on

`output/marble/stencil/STENCIL-TEST.png` — 4 modules, 1130 x 1476. Run this FIRST and check three
things before committing to the full set:

1. the crown came back as a **flat square**, not a parallelogram;
2. the interior of the 3x3 module is **one slab** with no internal seams;
3. the brick courses are on the **same grid** in all four modules.

If those three land, `node output/marble/stencil.mjs full` writes sheets A, B and C covering all 25
classes, and `output/marble/stencil/CROPS.json` already records the exact pixel rectangle to cut
each centre tile and its face from.

## The classes

25 wall-tile classes cover all 724 wall tiles of the 25x50 board, re-derived from `js/maze.js`
rather than from any document. 13 are four-neighbour classes; the other 12 differ only in a concave
corner, and they matter — 33 tiles get the wrong edge treatment from a four-neighbour set.
`output/marble/WALL-CLASSES.png` is the diagram: gold edge faces air and gets the bevel, green edge
faces stone and must stay flat.

Adding the 3 classes this board does not use (isolated block, cap facing east, cap facing west)
makes the set survive a board change. That is 28 rather than 25.
