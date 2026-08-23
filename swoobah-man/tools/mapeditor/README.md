# MAP EDITOR — hand-authoring the XL board (road B)

`mapeditor.html` is standalone: double-click it, no server, no build. Every asset is
inlined as a data URI, so it also honours the project's file:// law.

**What it is.** The plate rectified to a flat top-down board with a live grid over it.
Click cells to paint wall / walkable / dot / power pellet / ghost house / gate / spawn /
tunnel. It never touches the game — its only output is the JSON in the export box.

**Why it exists.** Stage 1 proved `characterpacman/mapspec-xl.json` is not the maze
`board-plate-XL.png` paints (73.0% against a 95% bar; see `output/boardxl/STAGE1-REPORT.md`).
Road B is to author a new spec off the painting instead. This is the tool for that, and the
playability checks are on the same screen so the picture cannot quietly beat the maze.

## Rebuild after changing the template

    node _qa-xl-flatplate.mjs        # plate -> output/boardxl/FLAT-plate.png
    node _qa-xl-preview-pack.mjs     # PNGs  -> output/boardxl/preview/frames.json
    node tools/mapeditor/build.mjs   # template + frames + mapspec -> mapeditor.html
    node tools/mapeditor/_qa-mapeditor.mjs   # drive it in real Chrome

Edit `mapeditor.template.html`, never `mapeditor.html` — the latter is generated.

## Two things worth knowing

**The flat board is rectified through TIM'S TRACED CORNERS**, not the fit optimiser's.
The optimiser wanders when the picture gives it nothing to lock onto; it pulled the top-left
corner ~100 px in and put a pool on the board edge where the plate paints a ring road.
Corners live in `output/boardxl/corner-seeds.json` and are duplicated in the template as
`QUAD` (normalised).

**The seed threshold defaults to 0.35, not 0.50.** This plate is far darker than it looks
-- a "bright" pool centre samples `rgb(123,33,22)` -- so a half-the-pixels-are-lava rule
under-marks badly. The slider re-reads live; sliding it and looking is the intended way to
find the right cut.

## Non-ASCII is escaped on purpose

The artifact wrapper supplies `<head>`, so a `<meta charset>` of ours would land too late.
Everything outside `<script>` uses HTML entities and everything inside uses `\uXXXX`, which
is charset-proof either way. `build.mjs` re-asserts the file is pure ASCII.
