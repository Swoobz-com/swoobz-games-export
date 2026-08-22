/* Swoobah Man — GAME LOOP + RENDERER (spec §6.3, §7).
 *
 * PLAIN ARCADE BUILD. No money, no ladder, no cash-out, no server. This is the
 * §11 step-4 deliverable: "playable with a debug HUD, no money."
 *
 * Logic runs on a FIXED TIMESTEP at 60.60606 Hz (the arcade rate) via an
 * accumulator; rendering is decoupled and runs on rAF. Logical resolution is
 * 224×288, integer-scaled to the viewport. Collision is TILE-BASED — same tile
 * = contact, no pixel hitboxes.
 */
(function (root) {
  'use strict';

  var M = root.SwoobahMaze, T = root.SwoobahTables, E = root.SwoobahEntities;
  var SM = root.SwoobahMath, Round = root.SwoobahRound;
  /* Headless fallback: the node gate loads the engine with no DOM, so the
   * chassis is absent. The engine must never depend on it existing. */
  var NOOP = function () {};
  var UI = root.SwoobahUI || {
    init: NOOP, render: NOOP, flyMote: NOOP, cancelMotes: NOOP, onCta: NOOP,
    setScore: NOOP,
    /* The death sequence's three chassis beats: HOLD the instrument through the
     * reveal, LOCK it on the frame the pursuer spawns, RELEASE the receipt when
     * he comes to rest. No-ops headlessly, like everything else here. */
    holdRun: NOOP, lockRun: NOOP, releaseRun: NOOP,
  };
  var TILE = 8, COLS = M.W, ROWS = M.H;

  /* ── THE LOGICAL BOARD ────────────────────────────────────────────────────
   * The tile grid is UNTOUCHED: every draw call is still `col * TILE`, every
   * entity position is still in the same logical pixels, and collision has not
   * moved by so much as a sub-pixel. What changed is what a logical pixel
   * BECOMES on screen.
   *
   * It used to become an integer number of device pixels, because the board was
   * a real 224x288 backbuffer blitted at `floor(min(w,h))` with smoothing off.
   * That reproduced 1980 hardware limits, and the board is no longer trying to:
   * it is a vector slab (see PREMIUM 2D below), so the integer-scale quantiser
   * has nothing left to protect and costs both phones real width — at scale 5
   * a 412px Pixel and a 393px iPhone were forced to the SAME 373px canvas.
   *
   * Two rows of in-canvas HUD (SCORE / LAYER) and two of dead bezel came off
   * with it: the arcade score now lives in exactly one typographic register, in
   * the chassis, with `NO CASH VALUE` directly under it where it always was.
   * That is 5 rows = 40px of the old 288 handed back to the maze.
   *
   * PAD is the slab's own margin inside the canvas, over a TRANSPARENT canvas,
   * so the board's rounded outer corners and the thickness lip under its bottom
   * row sit on the bezel rather than inside a black box drawn over it.
   *
   * It is ONE logical pixel, and that number was measured rather than chosen.
   * At PAD 4 the margin ate 3.4% of the canvas width, which on a 393px iPhone
   * made the MAZE 364 CSS px — narrower than the 373 it had before this change,
   * even though the canvas itself got wider. Every pixel of margin is taken off
   * the game on the one device with none to spare. So the slab's drop shadow
   * onto the bezel moved OUT of the canvas and onto the element, as a CSS
   * box-shadow with a JS-driven border-radius that tracks the same logical
   * corner (see `resize()`): same shadow, same silhouette, zero margin cost. */
  /* 200. The `// 224` that stood here was STALE — left over from a 28-column
   * board that was retired, and `COLS` is `M.W` which is 25. It cost real time
   * on 18 Aug: the wedge the pitched camera opens was reasoned about as "131.7
   * logical px of board against a 139.5 px window" off the wrong width, and the
   * conclusion was right while the magnitude was nearly half of the truth. A
   * comment carrying a number that the line above it computes is a trap; if you
   * change COLS or TILE, delete these rather than update them. */
  var BOARD_W = COLS * TILE;                  // 200 = 25 x 8
  /* THE BOARD'S OWN HEIGHT, IN LOGICAL PX — and deliberately NOT the camera's
   * `BOARD_H` below, which is the DEPTH that height projects to (124, not 248).
   *
   * Everything the engine decides is decided in this space: entities carry x/y
   * in board px, collision is a tile index, and the Warden's spawn ray is a
   * distance across the board an entity can stand on. Only the RENDER is
   * projected. The two numbers were briefly the same thing and are not any
   * more, so the one place that reasons about the board rather than about the
   * screen (`pursuerSpawn`) reads this. */
  var BOARD_PX_H = ROWS * TILE;               // 248

  /* ── THE CAMERA ────────────────────────────────────────────────────────────
   * `input/prompt pov.xlsx` — Tim's camera lock, verbatim:
   *
   *   high-angle front-on ONE-POINT perspective. Camera sits south of the board,
   *   above it, looking north and down (~60 degrees). Show wall tops and the
   *   near/south wall faces. Hide the left/right faces. Near walls larger, far
   *   walls smaller. Left and right bars converge toward the top center. Not
   *   orthographic top-down. Not isometric. Not corner 3/4. Not eye-level.
   *
   * Every constant below is MEASURED off `input/template how dimenson work.png`
   * by `_qa-povtemplate.mjs`, not read off the prose. Where the drawing and the
   * prose disagree, the drawing wins — it is the thing he actually made.
   *
   *   POV_KX 1.3125  the near row is 1.3125x the width of the far row. Vanishing
   *                  point measured 1.1px off the centreline of a 2657px frame,
   *                  so "front-on" is exact and there is NO yaw. That is what
   *                  keeps the d-pad and the swipe axis test alive.
   *   POV_KY 1.500   near row HEIGHT over far row height. NOT KX^2 (1.723): a
   *                  pinhole forces that, and this is not a pinhole — see below.
   *                  Measured off the wall footprint bands, 20px far -> 30px near.
   *   POV_SQUASH .50 the ground foreshortening, cos(60deg). Two independent
   *                  things agree on it: the lock says ~60 degrees, and the
   *                  template's floor quad is 2608 wide by 1397 deep, which for
   *                  a square-ish maze is a squash of 0.484.
   *   POV_WALL  4    the extrusion, in LOGICAL PX, CONSTANT with depth. Written
   *                  as POV_WALL_TILES x TILE, because it is a HEIGHT IN TILES
   *                  and the px number stops meaning the same thing the moment
   *                  TILE moves. It was a bare 14 (1.75 tiles) — the value
   *                  measured off the template — and that is the value that hid
   *                  59.6% of the playfield and EVERY east-west corridor on the
   *                  real board (`output/ruin/POV-GAME.png`). A wall hides
   *                  `wallTiles / POV_SQUASH` rows of ground behind it: 3.9 rows
   *                  at 1.75, and a Pac-Man corridor is ONE row. 0.50 tile hides
   *                  1.0 row, which is the most a 1-wide lattice can afford
   *                  before a corridor is gone rather than shortened.
   *
   *                  THIS IS THE FLOOR'S CONSTRAINT, NOT THE DOTS'. Height is
   *                  no longer what keeps a dot on screen — dots and cast draw
   *                  AFTER all stone and are never occluded (see NEVER-OCCLUDE
   *                  in the painter's note below). Tim's template measures 1.15
   *                  tiles and that stays the art target; raising it back is a
   *                  one-constant change whose only cost is FLOOR visibility,
   *                  measured by `_qa-pacshot.mjs`: 91.6% at 0.15, 80.4% at
   *                  0.35, 68.6% at 0.75, 62.7% at 1.15.
   *
   * THE EXTRUSION IS CONSTANT AND THAT IS THE WHOLE POINT. In the template the
   * wall face measures 105px at the far edge and 106px at the near edge — x1.010
   * — while the ground moves x1.31. A true pinhole would shrink the far walls
   * toward nothing; his drawing does not, and a faithful pinhole would therefore
   * NOT look like the thing he handed us. It is also the friendlier choice: the
   * back of the board stays readable. Do not "fix" this into a real camera.
   *
   * Depth coordinate `u` runs 0 (far/north) to ROWS (near/south), and is a float
   * so an entity between rows projects correctly.
   *
   *   s(u)      = 1 / (1 + (KX-1)(1 - u/ROWS))        width magnification
   *   povX(c,u) = centre + (c - COLS/2) * TILE * s(u)
   *   povY(u)   = BOARD_H * (u + ky*u^2/(2*ROWS)) / (ROWS*(1 + ky/2))
   *
   * povY integrates a row height that is linear in depth, which is the simplest
   * curve hitting both measured endpoints exactly. NEAR IS PINNED: s(ROWS) = 1,
   * so the near row is exactly TILE wide and NO tile ever grows. That is not a
   * preference — the near row is the widest, so it binds the view, and pinning
   * the far edge instead needs 294px of a 226px view. */
  /* CAMERA 2 (OBLIQUE) — Tim's call, 16 Aug, off output/povlab/POV-LAB.png.
   * Oblique is NOT a new renderer: it is this projection with POV_KX = 1, which
   * makes povS(u) === 1 at every depth, so no tile ever converges and the wall
   * set can bake ONCE. POV_KY = 1 likewise makes povY linear in the row index.
   * POV_SQUASH is now the TILT knob: 1.00 is dead overhead, 0.86 is the "a bit
   * more on top, maybe a little bit tilted" he picked. */
  /* ── PERSPECTIVE RESTORED, 17 Aug — Tim's call, off his own template ───────
   * POV_KX goes back to the measured 1.3125 and POV_WALL_TILES to 1.15. POV_KY
   * and POV_SQUASH are UNCHANGED: this is camera 2 with its convergence put
   * back, not a third camera. */
  /* ── AND NOW BOTH AXES COME OFF THE REFERENCE ITSELF, 18 Aug ───────────────
   * Tim's call from the five-panel side-by-side (output/pitch/PITCH-SHEET.png):
   * "A and B are current, squashed; C is the only panel that actually recedes."
   *
   * EVERY NUMBER ABOVE THIS LINE CAME FROM `input/template how dimenson work.png`
   * — Tim's hand drawing. That was a stand-in while the reference was
   * unmeasured, and it stood in for six sessions. `characterpacman/map new.jpg`
   * is now MEASURED, on both axes, so the template retires.
   *
   *   reference   frame KX 1.4405   frame KY 1.9727
   *   C           frame KX 1.4406   frame KY 1.9878
   *
   * KY IS THE MEASURED ONE, NOT KX^2. A true pinhole forces KY = KX^2 = 2.0751;
   * the ladder measures 1.9727, a 5.2% residual. Measured beats derived, and
   * that 5.2% is recorded rather than smoothed away — it is also the strongest
   * evidence the two axes are real, because they were measured independently
   * (bead spacing down a corridor, bead spacing across a row) and agree through
   * a law neither of them was fitted to.
   *
   * THE CONSTANTS BELOW ARE FRAME QUANTITIES SOLVED BACK TO BOARD ONES. The
   * reference shows its whole board; our camera at CAM_Z 1.62 shows 37 of 50
   * rows, so POV_KX/POV_KY over the full board are NOT the frame's KX/KY. They
   * are a 2-D fixed point — compressing the far rows pulls more rows into the
   * window, which moves the depth range the frame's convergence is measured
   * across — and `output/pitch/solve.mjs` is that solve. Do not re-derive them
   * by hand; re-run it.
   *
   * WHAT THIS COSTS, ALL MEASURED, NONE OF IT SOFTENED:
   *   the far row is 3.24 logical px against a flat 6.88 — the stone tile is
   *     authored square and is drawn at 0.53x its height there;
   *   the lip's ridge excess at the far row falls from +50.6% to +7.2%, which
   *     is a RE-BAKE of the lip, not a reason to soften the camera (Tim, 18 Aug);
   *   the board's far row is 131.7 logical px wide against a 139.5 px window,
   *     so the slab's own edge comes into frame. That is not a defect either:
   *     the reference's board ends too, and the silhouette against dark cave is
   *     what makes it an OBJECT. See THE CAVE below.
   *   +5 rows in frame, which partly refunds the look-ahead the camera cost.
   *
   * THE CAST IS UNAFFECTED IN SIZE. povSCast -> povS -> povS0 carry no POV_KY
   * term and `standOn` scales uniformly, so pitch moves cast POSITION only.
   * Measured at 32.0 CSS px far / 48.0 near against the 24.0 floor. */
  var POV_KX     = 1.7224;
  var POV_KY     = 3.4584;
  var POV_SQUASH = 0.86;
  /* ── WHERE THE CAST'S SCALE IS NORMALISED, AND WHY IT IS NOT THE BOARD'S ────
   *
   * `s(u) = 1 / (1 + (KX-1)(1 - u/ROWS))` pins s(ROWS) = 1: the NEAR row is
   * exactly one tile wide and every other row can only be SMALLER. Under camera
   * 2 (KX = 1) that was vacuous — s was 1 everywhere — and restoring KX made it
   * expensive in the one place it is not about the board at all: THE CAST.
   * `standOn` scales the sprite by `povS(row + 0.5)` and `castSnapH` quantises
   * the result to a whole multiple of the 24 px atlas cell. Pinning the far end
   * of the range at 1.0 put the whole middle of the board just under a snap
   * boundary, so the figure dropped a WHOLE RUNG — 30.0 -> 24.0 CSS px on a
   * 393 px iPhone. That is not 24% of gradual convergence; it is one integer.
   *
   * THE FIX IS ONE MULTIPLY, AND IT IS ON THE CAST, NOT ON povS.
   *
   * Dividing povS itself by s(ANCHOR) also works and was tried first. It is a
   * pure scalar, so it leaves the convergence at exactly 1/KX — but it scales
   * the BOARD too, and the board is the one thing that must not move:
   *
   *   the near row goes 200 -> 231.25 base px against a 202 px VIEW_W, so at
   *   CAM_Z 1 (the OFF switch and the regression control) the board's near
   *   corners are CLIPPED. Measured: validate.mjs's death-sequence check goes
   *   red with the spawn point projecting to x = 204.0 of 202.
   *
   *   and it costs field of view — the near column goes 12.96 -> 14.99 logical
   *   px, so the view holds 13.48 columns instead of 15.58. 13.5% of the
   *   horizontal board, given up to make a sprite bigger.
   *
   * Neither is necessary. A cast sprite is already 13 logical px on an 8 px
   * tile — 1.63 tiles tall — so "one cast cell per tile" was never a claim this
   * renderer made, and the number that relates the two is free. POV_S_CAST is
   * that number, and it is DERIVED rather than tuned: it is exactly the
   * reciprocal of s at the anchor row, so the cast is drawn at 1.0 there and the
   * whole ±15.6% swing across the board is bit-identical to what the povS
   * version produced. Same rung table, same swing, no board movement, no FOV.
   *
   * ROWS/2 and not a tuned anchor. It is the middle of the world, and it is
   * within 0.4% of the value that centres the cast's snap rung inside the
   * board's scale range (24.376 — solved, not guessed).
   *
   * THE SWING IS A FEATURE AND TIM TOOK IT, 17 Aug: "keep it, don't compensate.
   * Nearer being bigger is also just correct." What it is NOT is smooth — the
   * snap quantises it into rungs, so the cast steps rather than drifts. Where
   * the steps fall is measured per device by `output/extrude/shot.mjs` and
   * printed; it is not a number this comment is allowed to assert. */
  var POV_S_ANCHOR = ROWS / 2;
  /* Written out rather than calling povS0, because povS0 is defined below and a
   * hoisted call here would read POV_KX before this line has run. */
  var POV_S_CAST = 1 + (POV_KX - 1) * (1 - POV_S_ANCHOR / ROWS);
  /* 1.15 TILES — Tim's call, 14 Aug, off the four-height ladder in
   * output/preview/. It is the value his own camera template measures: the wall
   * face over the row height is 2.3, and at the 0.50 squash that is 1.15 tiles.
   *
   * It was 0.50 while legibility still depended on it. It does not any more —
   * the never-occlude rule (render()'s three passes) x-rays every coin that
   * stands behind stone, so no wall height can hide the money. That made this a
   * FREE choice, and it is now spent on the art rather than on the gate.
   *
   * It is also the proportion the STENCIL is authored at (output/marble/
   * stencil.mjs), so the generated masonry courses land undistorted: pick a
   * different height later and the side-face art is drawn for the wrong ratio. */
  /* 0.25 TILES under camera 2. Measured, not taste: at 0.25 a character one row
   * behind stone loses ~16% of its height, at 0.45 ~29%, at 0.65 ~42%
   * (output/povlab/POV-LAB-2.png). Low walls are how the never-occlude rule
   * survives a tilted camera, and they are also the overhead read Tim asked for. */
  /* 0.10 under the lava art: a pool is FLUSH with the causeway, not a block
   * standing on it, so the only extrusion left is the causeway's own lip. */
  /* ── AND NOW IT IS ZERO, BECAUSE THERE ARE NO RAISED BLOCKS ────────────────
   *
   * THE RECESS (see the section of that name) makes the board ONE SLAB of
   * cracked basalt with the lava cut DOWN INTO it. The reference has no walls
   * standing on a floor — it has a floor with holes in it — so the extrusion
   * that carried the old block has nothing left to lift. What is left of the
   * drop is a LIT LIP, and a lip is an EDGE TREATMENT painted into the surface,
   * not geometry: it is two bands either side of the boundary, authored in
   * CELLS and measured against the reference's own crossing profile (FAR peak
   * 2.29 · NEAR minimum 0.74 · lava-side contact 0.67-0.78 of plateau).
   *
   * WHAT THIS COSTS, NAMED: `behindStone` can no longer be true for anything,
   * so the never-occlude x-ray premise is unsatisfiable — nothing can occlude a
   * dot. validate.mjs's x-ray check goes with it. That is CORRECT rather than a
   * regression: the check asserted that a dot the stone would have covered is
   * drawn through it, and no stone covers anything now. */
  var POV_WALL_TILES = 0;
  var POV_WALL   = POV_WALL_TILES * TILE;   // 0 logical px — the lip is paint

  var BOARD_H = Math.round(ROWS * TILE * POV_SQUASH);   // the PROJECTED depth

  /* PAD is the slab's own margin (see the long note above). The camera adds an
   * asymmetric top margin: walls used to stand POV_WALL above the projected far
   * edge, so without it the entire back row of stone was clipped off the canvas.
   *
   * IT IS FROZEN AT THE EXTRUDED BOARD'S VALUE AND DOES NOT FOLLOW POV_WALL TO
   * ZERO, DELIBERATELY. PAD_TOP sets VIEW_H, VIEW_H sets the canvas aspect, and
   * the canvas aspect sets the size of every screenshot this build has ever been
   * judged on. Letting it collapse with the wall would mean the before/after
   * pairs were not the same size — which is the one thing the comparison cannot
   * give up — and would move every followcam / x-ray / povverify baseline for a
   * reason that has nothing to do with the surface. The margin is now simply the
   * view's own top margin, and it is a constant. */
  var POV_HEADROOM = 1.15 * TILE;
  var PAD = 1;
  var PAD_TOP = PAD + POV_HEADROOM;
  var VIEW_W = BOARD_W + PAD * 2;             // 202 — see BOARD_W: the old 226 was stale too
  var VIEW_H = BOARD_H + PAD + PAD_TOP;
  var MAZE_X = PAD, MAZE_Y = PAD_TOP;

  var POV_CX = MAZE_X + BOARD_W / 2;
  var POV_KYD = POV_KY - 1;
  var POV_YDEN = ROWS * (1 + POV_KYD / 2);

  /* ── THE FOLLOW CAMERA ─────────────────────────────────────────────────────
   *
   * WHY IT EXISTS. The board is 25 x 50 and the panel is ~380 CSS px, so a
   * column gets ~15 CSS px and a 24 px atlas cell is drawn into 13 LOGICAL px —
   * about 24 CSS px on a phone, a figure the size of a fingernail with no room
   * for a face. SHOWING FEWER COLUMNS IS THE ONLY LEVER that makes the cast
   * bigger: a bigger sprite would just draw over its neighbours, and more art
   * cannot buy screen space it is not given. See the Z LADDER below for the
   * measured numbers.
   *
   * WHAT IT IS. ONE screen-space similarity applied INSIDE the projection:
   *
   *     screen = (base - cam) * CAM_Z + (VIEW_W/2, VIEW_H/2)
   *
   * so every caller still speaks `col * TILE`, and povS / povX / povY / povCell
   * / povPoint keep their names, arity and return shape — validate.mjs and the
   * ~80 `_qa-*` probes bind to those signatures and none of them had to change.
   *
   * IT IS DELIBERATELY NOT `ctx.scale()`. A transform wrapper would also scale
   * the banner plate, the debug HUD and shadowBlur (the one 2D-API number that
   * does not go through the transform, see drawGate), and would then have to be
   * undone in five places. Folding it into the projection means only things that
   * are ON THE BOARD move, which is the actual requirement.
   *
   * CAM_Z === 1 IS THE OFF SWITCH AND THE REGRESSION CONTROL. At 1 the mapping
   * is SKIPPED — not computed and found to be an identity, skipped — so the
   * output is byte-for-byte the build that had no camera in it. `(x - c) * 1 + c`
   * is NOT guaranteed to return x in IEEE 754, so "it multiplies by one" would
   * have been a hope rather than a control; the branch makes it a fact.
   *
   * ── THE Z LADDER — the knob, and what each value buys ──────────────────────
   *
   * MEASURED by `_qa-followcam.mjs` on the real page at a 393 x 852 iPhone 14
   * Pro viewport, DPR 3, board panel 377 CSS px, 5.599 device px per logical px.
   * The cast cell is read off the renderer's OWN drawImage call with the live
   * transform, not worked out from 13 x dscale x Z:
   *
   *     Z     cols   rows   column      cast cell         the FIGURE   GATE off
   *                         CSS px      dev px / CSS px    CSS px      the route
   *    1.00   25.0   50.0    14.9        73  /  24.3        18.2        0.0%  <- was
   *    1.25   20.2   40.2    18.7        91  /  30.3        22.7       61.8%
   *    1.62   15.6   31.0    24.2       118  /  39.3        29.5       71.3%  <- ships
   *    1.92   13.2   26.1    28.7       140  /  46.6        34.9       76.7%
   *
   * THIS CAMERA DOES NOT FIX CRISPNESS, AND THE RECORD SAID IT WOULD. HANDOFF's
   * ranked item 2 says "a 24px sprite draws at ~13px and the pixel art turns to
   * mush — nothing else fixes it". That is wrong twice. `13` is the LOGICAL
   * argument to `castBlit` and stopped being a screen size the day the 224x288
   * backbuffer came out (see THE LOGICAL BOARD above): measured off the real
   * drawImage, one atlas pixel already had 3.03 DEVICE pixels at CAM_Z 1.
   * Nothing was downsampled. And zoom RAISES the upscale factor, so if lumpy
   * upscaling were the problem this camera would make it worse. The actual
   * resampling defect is a non-integer scale, and its fix is THE INTEGER SNAP
   * (see castBlit), which shares nothing with this constant.
   *
   * WHAT THIS CAMERA IS FOR IS THE LAST COLUMN OF THE TABLE. The figure inside
   * the 24px cell occupies only 14 x 18 of it, so at CAM_Z 1 the character
   * stands 18.2 CSS px — the height of a lowercase letter in body text —
   * against the "~39px" HANDOFF lesson 2 sets as the size to judge art at. The
   * whole cast is built on head and ear SHAPE (the crew shares one uniform, so
   * shape and value are the only identity carriers), and shape needs size. That
   * is a real problem and showing less board is the only lever on it.
   *
   * IT SHIPS AT 1.62 — TIM'S CALL, 17 Aug, made against the measured cost above
   * and against the two prices below, both of which he was shown first.
   *
   * WHY 1.62 AND NOT A GENTLER RUNG. It is the smallest Z at which a column is
   * at least one atlas cell wide (377/24 = 15.71 columns). 1.60 misses by a hair
   * — 15.78 columns, 23.89 CSS px — which is the kind of thing only a
   * measurement finds. And the last column is a CLIFF, not a gradient: the
   * moment the view stops showing the whole board AT ALL the GATE is gone for
   * most of the run (0% -> 61.8% on the very first rung, and only 61.8% ->
   * 76.7% over the whole rest of the ladder), so a gentle Z does not protect it.
   * The off-screen-GATE problem is created by HAVING a follow camera, not by how
   * far it is zoomed, and choosing 1.25 to protect the GATE would buy 9.5 points
   * of it while costing the cast a third of its size.
   *
   * THE TWO PRICES, AND WHAT NOW PAYS THEM — neither is left as a report.
   *
   *   THE GATE is off screen for 71.3% of the 58-tile spawn->GATE route. Cash-out
   *   is a PLACE, so a player walking toward something he cannot see is not a
   *   trade-off, it is a broken instruction. `drawGateGlow` below is the answer:
   *   the GATE's own light, banked against the inside of the view at the true
   *   bearing, reaching further in as you close. It is a LIGHT, not a HUD.
   *
   *   THE WARDEN'S BOLT spawns off canvas from 93.7% of the 526 open tiles, so
   *   the beat "it visibly came from the far edge" was dying in the first frames.
   *   `boltEntry` below fixes it AS PRESENTATION ONLY: the drawn bolt enters at
   *   the edge of the VIEW along the true ray from the real spawn. `pursuerSpawn`
   *   and `PURSUER_REACH` are not touched by one byte — they are RG-C5-sensitive
   *   (camera position is a session value and may never reach the spawn), and at
   *   CAM_Z 1 the drawn entry IS the projected spawn, to 0 ulp.
   *
   * THE PICTURES DECIDE, NOT THIS COMMENT. `output/camera-on/*.png` are the
   * board, the indicator at three distances and the bolt mid-flight, all at the
   * size a phone hands the eye. CAM_Z 1 is still the off switch and still the
   * regression control, and `_qa-followcam.mjs` proves it is still exact. */
  var CAM_Z = 1.62;
  /* Cheap and read on every projected point: hoisted so the hot path is one
   * boolean test rather than a float compare. Set by setZoom() below — the
   * literal here is only what it is before that call runs. */
  var CAM_ON = false;

  /* THE DEADZONE, in TILES. Nothing moves the camera until the player leaves a
   * box this big around it — which is what stops a corridor jiggle from turning
   * into a world that shivers. 1.5 tiles is 12 base px, and the player's own
   * step is 1.25 base px, so ten frames of walking are absorbed before the
   * camera admits anything happened. */
  var CAM_DEAD_TILES = 1.5;
  /* THE LAG, in LOGIC FRAMES, as a FIRST-ORDER filter: cam += (want - cam) * a,
   * a = 1 - e^(-1/tau).
   *
   * A first-order lag is the zero-overshoot limit and that is why it is here
   * rather than a spring. A critically-damped spring has no overshoot for a STEP
   * — but the input here is not a step, it is a RAMP that stops (a player walks
   * a corridor at 9.47 tiles/s and hits a wall), and a second-order system
   * carries velocity through that stop and sails past. This one cannot: `cam`
   * only ever moves a fraction of the remaining gap, so it approaches from one
   * side and never crosses. That is the whole anti-wobble argument, and
   * `_qa-followcam.mjs` measures it at the real speed rather than trusting it —
   * HANDOFF lesson 3, the walk cycle that was cute at 2.2 tiles/s and 37.9 bobs
   * per second at 9.47.
   *
   * THE COST IS LAG, AND IT IS BOUNDED AND STATED: against a target moving at v
   * base px per frame the steady-state error settles at v/a — 1.25 / 0.1535 =
   * 8.1 base px = 1.02 tiles. Total offset from centre at full speed is
   * therefore deadzone + lag = 2.52 tiles, and the player sits that far AHEAD of
   * centre in the direction of travel. That is the wrong way round for a chase
   * (you would rather see where you are going), and LOOK-AHEAD IS A DELIBERATE
   * NON-GOAL here: a lead term is a second mode with its own sign, and a sign
   * that flips on every direction change is exactly the oscillation this whole
   * block is written to avoid. If Tim wants it, it is a separate change with its
   * own measurement. */
  var CAM_TAU_F = 6;
  var CAM_A = 1 - Math.exp(-1 / CAM_TAU_F);
  /* Below this the camera is AT its target, exactly. An exponential approach
   * never arrives, and "never arrives" means a SETTLED BOARD GOES ON CHANGING
   * for ever by sub-device-pixel amounts. PROTECT #6 (nothing chews at rest) is
   * not satisfied by "small", only by "identical", so the tail is snapped off.
   * 0.01 base px is 1/500th of a device pixel at the phone scale. */
  var CAM_SNAP_PX = 0.01;
  /* ── THE TUNNEL WRAP IS A TELEPORT, AND THE CAMERA CUTS ────────────────────
   *
   * `entities.js:155` wraps the player from x < 0 to x + PIX_W on the two
   * TUNNEL_ROWS. To a follow camera that is a target that jumped 200 base px in
   * one frame, and a smooth filter answers it by sliding the view across the
   * ENTIRE board — several seconds during which the player is off screen on the
   * other side, and the fastest the camera ever moves is on the one frame it
   * should not move at all. So it CUTS: one frame, no interpolation, exactly
   * what the player did.
   *
   * The test is not "did entities.js wrap" — it is how far THE TARGET ITSELF
   * moved since last frame, so it also covers the respawn, the layer clear and
   * the first frame of a round, all of which are teleports too and all of which
   * want the same answer.
   *
   * IT IS THE TARGET'S OWN STEP AND NOT THE CAMERA-TO-TARGET DISTANCE, and that
   * distinction is not academic — it was a bug, and `_qa-followcam.mjs` caught
   * it. The camera is deliberately allowed to sit a long way from the player:
   * the CLAMP holds it inside the board while he walks into the bottom row, and
   * there the gap reaches 86 base px with nothing teleporting at all. Keyed on
   * that gap, the cut fired spuriously in open play — the measured symptom was
   * a 12.33 base px camera jolt on a frame the player moved 2 px, at (84, 374).
   * A teleport is a property of the thing being followed, not of how far behind
   * the camera happens to be, so that is what is measured.
   *
   * 4 TILES. The largest step the player can take in one logic frame is 2 board
   * px per axis (pxPerFrame 1.25 accumulates to a 1-or-2 px step, and cornering
   * spends it on two axes rather than doubling either) — so the threshold has
   * 16x of margin and cannot be reached by walking, while a tunnel wrap is 199
   * board px and clears it by 6x. `_qa-followcam.mjs` proves both halves: the
   * cut lands on exactly ONE frame of a real wrap, and a camera without it goes
   * red on the same trace. */
  var CAM_CUT_TILES = 4;
  var CAM_CUT_X = CAM_CUT_TILES * TILE;
  var CAM_CUT_Y = CAM_CUT_TILES * (BOARD_H / ROWS);

  /* THE CAMERA, in BASE screen space: the point the view is centred on. It is
   * NOT a board position — it is where the un-zoomed projection put the thing we
   * are following, which is what lets the mapping be a plain similarity. */
  var camX = VIEW_W / 2, camY = VIEW_H / 2, camReady = false;
  /* Last frame's TARGET, so the teleport test can be about the target's own step
   * rather than about how far the camera is trailing. See CAM_CUT_TILES. */
  var camTX = 0, camTY = 0;
  /* Half the visible base-space extent, i.e. how much board the view holds.
   * Recomputed by setZoom, never by hand. */
  var CAM_HX = VIEW_W / 2, CAM_HY = VIEW_H / 2;
  /* The screen extrusion of a wall, THROUGH the camera. POV_WALL itself must
   * stay unzoomed: it is baked into PAD_TOP and therefore into VIEW_H, and the
   * canvas may not change size when the zoom does. */
  var POV_WALL_Z = POV_WALL;
  /* THE GATE STANDS UP ON ITS OWN NOW. Its springing line used to be
   * `POV_WALL_Z * 0.55` — a fraction of the extrusion every block shared — and
   * that extrusion is ZERO under THE RECESS, which would have collapsed the arch
   * into a hoop lying flat on the causeway. So the height is its own named
   * constant, set to exactly what the extruded board gave it (1.15 tiles x
   * 0.55), and the arch draws where `_qa-followcam`'s lock box was measured.
   * The GATE is architecture cut into the board's far rim, and it is the ONE
   * thing here allowed to have height, because it is a DOORWAY. */
  var GATE_RISE   = 1.15 * 0.55;             // in TILES
  var GATE_RISE_Z = GATE_RISE * TILE;        // through the camera; see setZoom

  /** Width magnification at depth u, BEFORE the camera. s(ROWS) === 1 — the
   *  near row is pinned, so the board is exactly BOARD_W wide at its widest and
   *  fits VIEW_W. See POV_S_ANCHOR for where the CAST's scale is normalised, and
   *  why that is a different question from where the BOARD's is. */
  function povS0(u) { return 1 / (1 + (POV_KX - 1) * (1 - u / ROWS)); }
  /** Screen x of the LEFT edge of column `col` at depth u, before the camera. */
  function povX0(col, u) { return POV_CX + (col - COLS / 2) * TILE * povS0(u); }
  /** Screen y of the far edge of row u, before the camera. */
  function povY0(u) { return MAZE_Y + BOARD_H * (u + POV_KYD * u * u / (2 * ROWS)) / POV_YDEN; }

  /** Width magnification at depth u, for THE BOARD — near row pinned to 1. */
  function povS(u) { return CAM_ON ? povS0(u) * CAM_Z : povS0(u); }
  /** ── THE CAST'S SCALE. ONE DEFINITION, AND THIS IS IT. ────────────────────
   *
   *  THE ANCHOR NORMALISATION IS APPLIED HERE AND NOWHERE ELSE. It used to be a
   *  bare `povS(row + 0.5) * POV_S_CAST` at the one call site that needed it,
   *  which put the rule in two places — the renderer knew about the factor and
   *  every other reader of `povS` did not. The seam guard found that the honest
   *  way (all six cast members wrong by exactly 1.15625) and the next consumer
   *  of `povS` would have found it the expensive way.
   *
   *  ── WHY IT IS NOT INSIDE `povS` ITSELF, WHICH WAS TRIED AND MEASURED ──────
   *
   *  Because `povS` is THE BOARD'S scale and the board is the one thing that
   *  must not move. Fold the factor into `povS0` and every consumer scales with
   *  it, including `povX`, so the board grows 15.625% while the cast — which
   *  already had the factor — does not change by a single pixel. Run, not
   *  reasoned about (`output/extrude/shot.mjs`, 17 Aug):
   *
   *      povS(ROWS)            1        ->  1.15625   (the near row stops being unity)
   *      near row, base px     200      ->  231.25    against a VIEW_W of 202
   *      overflow at CAM_Z 1   none     ->  29.25 px  (14.63 each side, CLIPPED)
   *      cast rung, iPhone     24/30/36 ->  24/30/36  (bit-identical — no gain)
   *      validate.mjs                       RED: the Warden's spawn point
   *                                         projects to x = 204.0 of 202
   *
   *  So "inside povS" buys nothing and costs the board's near corners at CAM_Z 1
   *  — which is the OFF switch and the regression control. The reason is worth
   *  stating because it is not obvious: THE CAST'S GAIN IS A RATIO BETWEEN THE
   *  CAST AND THE BOARD. A factor applied to both leaves the ratio at 1, so it
   *  cannot be expressed by any single number inside a scale both of them read.
   *  It needs two named scales, which is what these two functions are.
   *
   *  WHAT THE ONE-DEFINITION RULE ACTUALLY REQUIRES IS MET, AND EXACTLY:
   *  `standOn` multiplies by nothing, the export below is THIS FUNCTION rather
   *  than a constant an instrument has to remember to apply, and the seam guard
   *  reads it — so the cast, the export and the gate cannot disagree, because
   *  there is only one of them. */
  function povSCast(u) { return povS(u) * POV_S_CAST; }
  /** Screen x of the LEFT edge of column `col`, at depth u. */
  function povX(col, u) {
    return CAM_ON ? (povX0(col, u) - camX) * CAM_Z + VIEW_W / 2 : povX0(col, u);
  }
  /** Screen y of the far edge of row u. */
  function povY(u) {
    return CAM_ON ? (povY0(u) - camY) * CAM_Z + VIEW_H / 2 : povY0(u);
  }
  /** Width of one tile, in logical px, at depth u. */
  function povTileW(u) { return TILE * povS(u); }
  /** Centre of tile (col,row) — the point coins, hunters and the mark hang on.
   *  povY is quadratic, so the centre is povY(row + 0.5) — the projection of the
   *  tile's mid-depth — NOT the average of its two edges. Those differ, and the
   *  averaged form drifts the coins off the corridor centreline. */
  function povCX(col, row) { return povX(col + 0.5, row + 0.5); }
  function povCY(row) { return povY(row + 0.5); }

  /* ══ THE DEPTH GRADE — JOB 2. ONE FUNCTION, ROW INDEX IN, WARMTH OUT ══════
   *
   * IT GRADES COLOUR TEMPERATURE AND NOT LUMINANCE, and that is a MEASUREMENT
   * overturning the brief, not a preference. output/depthgrade/DEPTHGRADE.txt
   * ranked four rival orderings of the reference's own stones (n = 333):
   *
   *     stone luminance <- DEPTH    rho  0.026   p 0.636   R^2 0.0007   (nothing)
   *     stone luminance <- RADIUS   rho -0.412   p 0.0005  R^2 0.1695
   *     WARMTH          <- DEPTH    rho -0.356   p 0.0005  R^2 0.1264   <- this
   *
   * Depth is LAST of four for luminance and FIRST of four for warmth, on BOTH
   * subjects. The reference's far rows are not darker, they are WARMER: its
   * warmth (linear r-chromaticity over b-chromaticity) runs 2.75 at the far edge
   * to 1.71 at the near one, a factor of 1.60; ours ran 1.59 to 1.40, a factor
   * of 1.14. Tim took the call on 2026-08-20 (PREREG-REAUTHOR A4-3): grade
   * warmth, depth-keyed only. GF / SF / BF of grade.mjs are NOT wired — the
   * luminance clause is retired as REFUTED, not as unfinished.
   *
   * ── RADIUS IS EXCLUDED BY NAME, AND THE MEASURED REASON IS RECORDED HERE SO
   *    NOBODY REVIVES IT CASUALLY. The reference's centre vignette is real and
   *    it is the strongest thing in that picture — but it is a LUMINANCE term,
   *    and against WARMTH radius reads R^2 0.0492 on the reference and 0.0000
   *    at p 0.827 on ours. There is no radius signal on this board to key to.
   *    Nothing here reads a radius, a distance-to-lava or an across-board
   *    offset: `v` is the only argument, and `v` is the row.
   *
   * ── ONE DEFINITION, BECAUSE THE ANIMATION PASS WILL MODULATE THIS RAMP.
   *    A second copy of a gradient is this project's exact recurring defect
   *    (the duplicate `lipProfile`, the two hoisted gradients in recessRaster).
   *    `gradeWarm` is the ramp; `gradeWarmApply` is the operator; the shader
   *    calls each of them once, at one site, and `VIEW.GRADE` hands both out so
   *    an instrument reads the renderer's own function instead of re-deriving
   *    it.
   *
   * ── THE DEPTH COORDINATE IS THE BOARD'S OWN, AND IT IS RULER-FREE.
   *        d(v) = ( ln w(v) - ln w(farRow) ) / ( ln w(nearRow) - ln w(farRow) )
   *    with w the projected COLUMN WIDTH at depth v. Every ratio of widths kills
   *    TILE and CAM_Z outright, so `povS0` is the whole of it and the grade does
   *    NOT move when the camera zooms — which is what keeps `recRaster` a bake
   *    that survives a zoom. DO NOT substitute the row index for d: row index is
   *    linear and d is log-scale, and the two differ by up to 0.15 in the middle
   *    of this frame.
   *
   * ── WHY THE ENDS ARE THE BOARD'S ROWS 0 AND 49 AND NOT "THE ROWS ON SCREEN".
   *    Three reasons, in order of weight.
   *      (a) W-3 requires a function of ROW INDEX and of nothing else. The rows
   *          on screen are a function of where the player is standing.
   *      (b) Anchored at the board's NEAREST row the ramp is warm-only: warm(d)
   *          runs from GRADE_WF at row 0 down to exactly 1 at row 49 and is
   *          never below 1. It cannot cool anything, so it cannot walk the board
   *          toward blue — which is the one thing the colour law bans outright.
   *          An anchor inside the frame would COOL every row behind it.
   *      (c) It is what the log-linear form makes exact rather than intended:
   *          warm(1) === 1 is a property of the FORM.
   *    The measurement normalises each subject to its OWN median, so a constant
   *    factor cancels out of W1 and W2 entirely; the choice of anchor is
   *    therefore free in the bars and NOT free in the picture, and it was made
   *    on (b). What it costs is stated too: the visible window spans only
   *    0.6468 of the board's own depth range, so the amplitude solved for in
   *    this coordinate is the window amplitude raised to 1/0.6468. That is why
   *    GRADE_WF is not grade.mjs's fitted WF and why W-2 solves for it instead
   *    of reading it off a fit.
   *
   * ── THE OPERATOR IS LUMINANCE-PRESERVING BY CONSTRUCTION. warmth is a RATIO
   *    of r-chroma to b-chroma, so it is applied as an OPPOSED scaling of linear
   *    R and B — R x k, B / k, k = sqrt(warm) — which multiplies R/B by exactly
   *    `warm`; and then the triple is renormalised so Y is unchanged. G is left
   *    alone because it carries 0.7152 of Y and moving it makes the
   *    renormalisation do all the work. This is what makes V5 ("stone luminance
   *    per depth bin must barely move") a property of the arithmetic rather than
   *    a hope: in linear light it moves by 0, and the only thing that can move
   *    it is the 8-bit encode. */
  /* THE WARMTH FACTOR AT THE BOARD'S FAR ROW. SOLVED, NOT FITTED, AND NOT THE
   * SAME NUMBER AS grade.mjs's WF 1.1788 — that one is a LEAST-SQUARES fit to
   * six residual bins in the MEASUREMENT WINDOW's coordinate, and a
   * least-squares fit through a nearly-flat middle does not put the ENDPOINTS
   * anywhere in particular. W1 is an endpoint bar.
   *
   * ── RE-SOLVED 2026-08-20 FOR THE **REORDERED** PIPELINE ───────────────────
   * The grade now runs on the stone's OWN TONE, before the spill (see its call
   * site). That changes the transfer function between this constant and the
   * measured warmth, so the previous round's solve (2.0408, against a grade
   * applied AFTER the spill) is stale and was NOT reused. Declared before the
   * probes were rendered in output/depthgrade/PROBES-DECLARED-2B.txt; run in
   * WARMFIT-2B-PROBES.txt and WARMFIT-2B-CONFIRM.txt:
   *     zero point  WF 1.00   Gw 0.8879   ln Gw -0.11891   fp256 c596ad24...
   *     probe A     WF 1.45   Gw 0.7593   ln Gw -0.27540   fp256 be7d5059...
   *     probe B     WF 2.00   Gw 0.6402   ln Gw -0.44600   fp256 cb5ae111...
   *     straight line   slope -0.47055   fit rms 0.0089 ln   n 3
   *     target      ln Gw(REF) -0.47108   ->   GRADE_WF 2.1400
   *     CONFIRMING RUN at 2.1400:  W1 0.0008 against a bar of 0.1398.
   * The confirming run landed the target to four decimal places, so the
   * straight-line form survives the move and no non-linearity solve was needed.
   *
   * THE ZERO POINT IS THE SAME BYTES BEFORE AND AFTER THE MOVE — fp256
   * c596ad24..., identical to the hash output/pitch/grab.mjs published for the
   * pinned condition before this job existed. At WF 1 the shader takes gK === 1
   * and skips the branch, so WHERE the branch sits cannot matter. That is
   * W-1's off switch re-proved on the moved pipeline rather than assumed.
   *
   * HOW MUCH AUTHORITY THE MOVE COST, MEASURED: slope went -0.50116 (grade
   * after the spill) -> -0.47055 (grade before it) on the SAME three declared
   * amplitudes, so the dilution D = 0.939. Only 6% of the grade's leverage on
   * stone warmth came through the spill. The step-2 independent slope
   * prediction -(d6 - d1) = -0.53384 is now an UPPER BOUND rather than a
   * prediction, and the measured slope is under it, as the arithmetic requires.
   *
   * ── AND IT IS NOT THE SOLVED VALUE THAT SHIPS. THE GRADE IS CLAMPED. ──────
   *
   * output/dots/measure.mjs's S_W arm (the spill WARMTH ratio: mean
   * r-chromaticity of stone 1..8 px from lava over stone >= 18 px from it,
   * bar 1.2535) is what bounds this constant, and THE MOVE MADE THAT BOUND
   * TIGHTER, NOT LOOSER. Both tables are on the pinned instrument, measure.mjs
   * byte-identical (a038196b) throughout:
   *
   *              GRADE AFTER THE SPILL        GRADE BEFORE THE SPILL (SHIPPED)
   *   GRADE_WF   S_W ON    S_W OFF            S_W ON    S_W OFF       W1
   *     1.00     1.2850    1.2975  PASS       1.2850    1.2975 PASS   0.3522 RED
   *     1.10        -         -               1.2691    1.2804 PASS   0.2926 RED
   *     1.15        -         -               1.2581    1.2677 PASS   0.2740 RED  <- SHIPPED
   *     1.20        -         -               1.2527    1.2618 FAIL   0.2675 RED
   *     1.25     1.2542    1.2620  PASS       1.2475    1.2561 FAIL   0.2553 RED
   *     1.30     1.2501    1.2574  FAIL       1.2425    1.2506 FAIL   0.2360 RED
   *     1.45     1.2392    1.2448  FAIL       1.2288    1.2356 FAIL   0.1957 RED
   *     2.00        -         -               1.1876    1.1894 FAIL   0.0251 GREEN
   *
   * SO THE ANSWER TO "IS THERE AN AMPLITUDE WHERE BOTH ARE GREEN" IS NO, AND
   * THE MOVE MOVED IT FURTHER AWAY. W1 needs WF >= 1.590 (from the fit); S_W
   * tolerates WF <= 1.193 (interpolated between the 1.15 that passes and the
   * 1.20 that fails). Before the move the same two numbers were 1.536 and
   * 1.267. The shortfall widened from a factor of 1.21 to a factor of 1.33.
   *
   * WHY A WARMTH GRADE EATS THAT ARM, and why moving it EARLIER makes it worse
   * — stated because the second half is counter-intuitive and it is what this
   * round measured. r-chromaticity is R/(R+G+B), bounded above by 1, so warming
   * both populations pushes both toward that ceiling and the near-lava one,
   * already higher, compresses more: the ratio falls even though the underlying
   * R/B of both is multiplied by the same factor. Applying the grade to the
   * BASE ONLY does not spare the near-lava population — it warms it LESS than
   * the far one, because a larger share of its chroma is ungraded lava light.
   * The two effects push the same way. `S_W` is not a defect here; it is
   * measuring a real consequence of a real grade in a saturating coordinate.
   *
   * THAT ARGUMENT CHANGES NOTHING, AND THAT IS THE POINT. PREREG-DEPTHGRADE
   * W-7 / B8: if the grade tips an existing check, THE GRADE IS CLAMPED, NEVER
   * THE CHECK — no gate file, no threshold, no ROI, and not an argument that
   * the instrument is wrong either, because the party a check blocks is not the
   * party who gets to retire it. So the single scalar this file is allowed to
   * move was moved until the check went green again, and 1.15 is that value:
   * green on BOTH gated frames, one 0.05 step below the 1.20 that is red.
   *
   * WHAT THE CLAMP COSTS, PRINTED RATHER THAN BURIED: W1 stays RED at 0.2740,
   * 1.96x its bar, and the shipped amplitude closes 22.2% of the warmth gap
   * (against 30.1% at the 1.25 the previous ordering could carry). The solved
   * 2.1400 is recorded above so that raising this constant is a one-line change
   * the day that call is made — and it EXCEEDS GRADE_WMAX 2.00, which is
   * reported here as a finding and is NOT a reason to raise the bound.
   *
   * NOT DONE, and recorded so it is not quietly revived: the obvious way to
   * keep both is to spare the near-lava stone from the grade. That is folding
   * DISTANCE TO LAVA into the ramp, which W-3 excludes by name along with
   * radius and across-board offset. It would also make the grade a function of
   * something other than the row, which is the one thing this ramp promises. */
  var GRADE_WF      = 1.15;
  /* THE BOUND. It is not decoration and it is not a tuning knob: it is what
   * stops a modulation of this ramp — the animation pass is going to have one —
   * shipping an amplitude nobody measured.
   *
   * 2.00 IS IN THE BOARD'S COORDINATE AND grade.mjs's W_MAX 1.40 IS IN THE
   * MEASUREMENT WINDOW'S, and the two are not comparable as written. The window
   * spans 0.6468 of the board's depth range, so 2.00 here is 2.00^0.6468 = 1.566
   * there. That is LOOSER than grade.mjs's 1.40 and the reason is stated rather
   * than buried: grade.mjs set 1.40 beside a fitted WF of 1.1788, whose
   * endpoint correction is 1.147 — a bound with 22% of headroom over the value
   * it guarded. This ramp's solved amplitude needs the same kind of headroom,
   * and 1.80 did not give it: at 1.80 an absurd probe of WF 6 came back as a
   * UNIFORM 1.80 warm over every visible row, i.e. the clamp ate the ramp and
   * the control measured the clamp. That was found by rendering it and looking,
   * which is the only reason it is not in the shipped number. */
  var GRADE_WMAX    = 2.00;
  var GRADE_FAR_V   = 0.5;          // the FAR row's own mid-depth, in rows
  var GRADE_NEAR_V  = ROWS - 0.5;   // the NEAR row's
  var GRADE_SHIP_WF = GRADE_WF;     // what `null` restores: the SOURCE's value, never
  var GRADE_SHIP_WMAX = GRADE_WMAX; // whatever a probe last left behind

  /** normalised log-width depth of the continuous row coordinate `v`.
   *  0 at the board's far row, 1 at its near one. */
  function gradeDepth(v) {
    var a = Math.log(povS0(GRADE_FAR_V)), b = Math.log(povS0(GRADE_NEAR_V));
    if (!(Math.abs(b - a) > 1e-9)) return 1;             // a flat camera: no depth
    var t = (Math.log(povS0(v)) - a) / (b - a);
    return t < 0 ? 0 : t > 1 ? 1 : t;
  }
  /** THE RAMP. Row in, warmth multiplier out. GRADE_WF at the far row, exactly
   *  1 at the near one, monotone, never below 1. */
  function gradeWarm(v) {
    var w = Math.pow(GRADE_WF, 1 - gradeDepth(v));
    return w < 1 ? 1 : w > GRADE_WMAX ? GRADE_WMAX : w;
  }
  /** THE OPERATOR. Linear RGB in, linear RGB out, luminance preserved exactly.
   *  `k` is sqrt(warm), hoisted per row by the caller. Writes into a scratch so
   *  the per-pixel path allocates nothing. */
  var GRADE_OUT = [0, 0, 0];
  function gradeWarmApply(lr, lg, lb, k) {
    var Y0 = 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
    var r = lr * k, b = lb / k;
    var Y1 = 0.2126 * r + 0.7152 * lg + 0.0722 * b;
    var s = Y1 > 1e-9 ? Y0 / Y1 : 1;
    GRADE_OUT[0] = r * s; GRADE_OUT[1] = lg * s; GRADE_OUT[2] = b * s;
    return GRADE_OUT;
  }

  /** Trace one board cell as the TRAPEZOID it now is, lifted by `dy`.
   *  `bleed` closes the hairline seam between neighbouring trapezoids. */
  function povCell(x, col, row, dy, bleed) {
    var b = bleed || 0, yT = povY(row) + (dy || 0), yB = povY(row + 1) + (dy || 0);
    x.moveTo(povX(col, row) - b, yT);
    x.lineTo(povX(col + 1, row) + b, yT);
    x.lineTo(povX(col + 1, row + 1) + b, yB + b);
    x.lineTo(povX(col, row + 1) - b, yB + b);
    x.closePath();
  }

  /** Convert a free logical-px board position (entities carry x/y in board px,
   *  not tiles) into screen space. This is the ONE place that conversion lives;
   *  before the camera there were 21 inline copies of `MAZE_X + col * TILE`. */
  function povPoint(bx, by) {
    var u = by / TILE;
    return { x: povX(bx / TILE, u), y: povY(u), s: povS(u) };
  }

  /* ── THE CAMERA'S OWN MACHINERY ────────────────────────────────────────────
   *
   * All of it is in BASE screen px (the projection before the zoom), because
   * that is the one space where the deadzone, the clamp and the cut threshold
   * are all the same kind of number and none of them changes when Z does.
   *
   * The deadzone is stated in TILES and converted THROUGH THE PROJECTION rather
   * than by multiplying by TILE, so it stays 1.5 tiles if POV_SQUASH or POV_KY
   * ever move again: a tile is `povX0(1) - povX0(0)` wide and a row is the
   * board's depth over its row count deep. Under camera 2 (KX = KY = 1) those
   * are 8.00 and 6.88 base px, so the deadzone is a 24 x 20.6 px box — WIDER
   * than it is tall, in the same ratio the ground itself is squashed. */
  var CAM_DZ_X = CAM_DEAD_TILES * (povX0(1, ROWS) - povX0(0, ROWS));
  var CAM_DZ_Y = CAM_DEAD_TILES * (BOARD_H / ROWS);

  /** THE CLAMP. The view may not leave the board — scroll past the slab and its
   *  rounded outer corner and its thickness lip stop reading, and the player is
   *  looking at the bezel through a hole.
   *
   *  Clamped against the whole VIEW box (board + PAD), not against the board
   *  alone, so at the extremes the slab's outer edge sits exactly where it sits
   *  today: at the canvas edge, with its own 1 px margin. */
  function camClamp() {
    camX = CAM_HX >= VIEW_W / 2 ? VIEW_W / 2
         : Math.min(Math.max(camX, CAM_HX), VIEW_W - CAM_HX);
    camY = CAM_HY >= VIEW_H / 2 ? VIEW_H / 2
         : Math.min(Math.max(camY, CAM_HY), VIEW_H - CAM_HY);
  }

  /** Where the camera wants to be: the player's own position, projected by the
   *  UNZOOMED camera. `povPoint`'s y is the entity's centre depth, so this is
   *  the middle of the tile he is standing in, not his feet. */
  function camTarget(s) {
    var p = s && s.player;
    if (!p) return { x: VIEW_W / 2, y: VIEW_H / 2 };
    var u = p.y / TILE;
    return { x: povX0(p.x / TILE, u), y: povY0(u) };
  }

  /** CUT: put the camera on its target this frame, with no interpolation. */
  function camCut(s) {
    var t = camTarget(s);
    camX = t.x; camY = t.y;
    camTX = t.x; camTY = t.y;
    camClamp();
    camReady = true;
  }

  /** One logic frame of follow. Returns nothing; the whole point is that the
   *  render path reads camX/camY and never computes them.
   *
   *  Order is deliberate: TELEPORT first (a wrap is not a movement), then the
   *  deadzone (does the camera care?), then the lag (how fast may it care), then
   *  the clamp (may it go there at all). Clamping before the lag would let the
   *  filter chase a point outside the board and stall against the edge. */
  function camFollow(s) {
    if (!CAM_ON) return;
    var t = camTarget(s);
    if (!camReady || Math.abs(t.x - camTX) > CAM_CUT_X || Math.abs(t.y - camTY) > CAM_CUT_Y) {
      camCut(s);
      return;
    }
    camTX = t.x; camTY = t.y;
    var wantX = camX, wantY = camY;
    if (t.x > camX + CAM_DZ_X) wantX = t.x - CAM_DZ_X;
    else if (t.x < camX - CAM_DZ_X) wantX = t.x + CAM_DZ_X;
    if (t.y > camY + CAM_DZ_Y) wantY = t.y - CAM_DZ_Y;
    else if (t.y < camY - CAM_DZ_Y) wantY = t.y + CAM_DZ_Y;
    var dx = wantX - camX, dy = wantY - camY;
    camX += Math.abs(dx) < CAM_SNAP_PX ? dx : dx * CAM_A;
    camY += Math.abs(dy) < CAM_SNAP_PX ? dy : dy * CAM_A;
    camClamp();
  }

  /** Set the zoom live. THIS IS AN INSTRUMENT SEAM, in the same family as
   *  `__setContextsForTest`: `_qa-followcam.mjs` renders the whole Z ladder in
   *  one page load, and a probe that reloads the page per rung measures four
   *  different boards. CAM_Z above is still the source of truth and the shipped
   *  value — this only lets a measurement move it. */
  function setZoom(z) {
    CAM_Z = (typeof z === 'number' && isFinite(z) && z > 0) ? z : 1;
    CAM_ON = CAM_Z !== 1;
    POV_WALL_Z = CAM_ON ? POV_WALL * CAM_Z : POV_WALL;
    GATE_RISE_Z = CAM_ON ? GATE_RISE * TILE * CAM_Z : GATE_RISE * TILE;
    /* THE RASTER IS NOT DROPPED HERE. A zoom changes the PROJECTION of the
     * board's surface, not the surface — see recRaster. Dropping it cost a
     * 600 ms re-shade on every zoom change and bought nothing. */
    CAM_HX = VIEW_W / (2 * CAM_Z);
    CAM_HY = VIEW_H / (2 * CAM_Z);
    camReady = false;                      // next follow CUTS onto the target
    boardCache = null;                     // the floor is drawn through the camera
    texBake = null;                        // the bake's density is dscale * CAM_Z
    plateBake = null;                      // and so is the plate behind it
  }
  setZoom(CAM_Z);

  /* Where the status banners sit, and where the maker's mark sits. Both used to
   * be written as bare tile literals — `21 * TILE` and `14 * TILE, 15 * TILE` —
   * which silently encoded THIS board's shape into the render path. On a board
   * of a different height the banner lands off the visible area or over the
   * stonework and the player loses the only feedback that says READY, THE
   * WARDEN, BUST or what they banked: wrong, with nothing thrown.
   *
   * Derived instead, from the thing each one is actually anchored to. The
   * banner's own comment below already says it sits on the lower tunnel row, so
   * that is what it reads now. On the shipped 28x31 board these evaluate to
   * exactly 21 and (14, 15) — the numbers they replace — so this changes no
   * pixel today and stays correct when the topology moves. */
  var BANNER_ROW = M.TUNNEL_ROWS[M.TUNNEL_ROWS.length - 1];
  var MARK_COL = Math.floor(COLS / 2), MARK_ROW = Math.floor(ROWS / 2);

  /* ── THE BANNER IS A READOUT, NOT A THING LYING ON THE BOARD ───────────────
   *
   * It was anchored to tunnel row 33 of 50, and under a follow camera that is a
   * BREAK, not a polish item: READY fires at the spawn (row 48), BUST fires
   * wherever the player died, and row 33 is on screen for neither. The plate
   * carries READY / THE WARDEN / BUST / BANKED — the player's ONLY feedback for
   * how a run ended — so "usually visible" is not a state it may have.
   *
   * SO IT IS PINNED TO THE CANVAS, exactly the way the debug HUD below is
   * (`drawOverlays`: PAD, not MAZE_Y, "precisely so it cannot be mistaken for
   * an object on the board"). Same mechanism, same reason, no new one invented.
   *
   * ITS VALUE IS SEEDED FROM WHERE IT HAS ALWAYS SAT — the projected mid-depth
   * of the lower tunnel row, evaluated ONCE against the UNZOOMED projection. So
   * at CAM_Z 1 this is bit-for-bit the number `povCY(BANNER_ROW)` returned
   * yesterday and the plate does not move by a millionth of a pixel; from here
   * on it is a screen y and the camera cannot take it away. That is also why it
   * is `povY0` and not a hand-typed 232.3: change POV_SQUASH and the plate still
   * lands where the board's own proportions put it.
   *
   * KNOWN AND NAMED: validate.mjs:1324-1332 asserts `banner anchor === povY(33.5)`
   * to 1e-9, and that identity is exactly what this change breaks at any Z > 1.
   * The premise of that assertion — that the whole board is on the canvas — is
   * what the camera removes. It is left red rather than retargeted; retargeting
   * a check is Tim's call (session 9 §49). The honest retarget is "the plate lies
   * wholly inside the CANVAS and clear of the GATE", which the two assertions
   * either side of it already make and which this change satisfies at every Z. */
  var BANNER_Y = povY0(BANNER_ROW + 0.5);

  /* PLACEHOLDER PALETTE — see docs/02-palette.md (pending the swoobz.com brand
   * answer). Constraints held from §6.2: one saturated hue for the maze,
   * quantised ramps, NEVER pure #FFFFFF for text. Hues deliberately occupy
   * different roles than the arcade original.
   *
   * §6.2's "pure #000 void" is retired for the BOARD and only for the board. It
   * was a CRT-phosphor constraint from the pixel era, and depth cannot read on
   * a surface that has no surface. Every measured consequence is in the wall
   * comment below; black is still what plates behind text are made of. */
  var PAL = {
    bg: '#000000',                             // plates behind text; never the board
    /* THE MAZE IS STRUCTURE, NOT AN ACCENT. It was violet, which measured
     * 2.79:1 against the void — under the 3:1 UI floor — and violet-on-black
     * beside a cyan halo is the banned pair. No shipped Original spends an
     * accent on structure; Pulse/Assay/Vending all keep chrome neutral.
     * This is Pulse's hologram ink (`PulseSceneBackdrop.tsx:94`,
     * rgba(41,230,255,0.45) -> #126873): the world's grid is dim holo ink and
     * it stops competing with the money and the player.
     *
     * RETUNED for the premium 2D slab, against colours MEASURED out of
     * output/concept-art/32-premium-2d.jpg (body #1f6a6f, thickness #104048,
     * lit rim #48a8a8, floor #091b25). Three quantised steps survive, but they
     * are now MATERIAL rather than ink: `wallMass` is the block's thickness
     * seen edge-on, `wall` is its face, `wallLit` is the rim where the face
     * meets open air on the light side.
     *
     * The face went #126873 -> #17727d for one measured reason: the corridor
     * floor is no longer pure black (the slab has to sit ON something for any
     * of this depth to read), and against the new floor #0a1c26 the old face
     * measures 2.70:1 — under the 3:1 structural floor. #17727d restores it to
     * 3.10:1. The concept art's own face/floor pair measures 2.77:1; this is
     * deliberately a little better than the reference.
     *
     * THE LIT RIM IS PINNED TO THE REFERENCE'S OWN LUMINANCE, and that is a
     * PROTECT #2 decision, not an aesthetic one. The rim rose from #1A96A6
     * (relative luminance 0.248) because at the old value it did not read as a
     * moulded edge at all. It was briefly at #4ab4bd (0.378) — BRIGHTER than
     * the reference's #48a8a8 (0.322) — which pulled the volt-to-maze gap down
     * to 1.84x. The gate wins against its own maze purely on that gap, and it
     * is named as fragile. #42a8b0 sits on our hue at the reference's exact
     * luminance (0.323): 6.18:1 against the floor, and volt (0.695) is still
     * 2.15x above it — on top of being fully saturated, and glowing. */
    /* LAVA FIELD — from characterpacman/'map new.jpg', Tim 16 Aug. The art
     * INVERTS what a Pac-Man wall is: there are no raised walls, only ROUTES.
     * The walkable causeway is dark cracked basalt; the impassable mass is
     * molten lava, flush with it. So the non-walkable tile is now the BRIGHT
     * thing and the corridor is the dark thing, which is the reverse of the
     * sandstone pass — and it is why the wall lip drops to almost nothing.
     * `wall` is the pool, `wallLit` its glowing edge, `wallMass` the cooled crust. */
    wallMass: '#7a2d12', wall: '#f4671b', wallLit: '#ffc46b',
    /* The board is a physical slab lying in the bezel. `floor` is the corridor
     * it is cut out of and `pit` is the shadow it throws.
     *
     * The floor is #0a1c26, not black and not #071720 either. This maze runs
     * ONE-TILE corridors, so a shadow tuned by eye on the reference (whose
     * corridors are wider relative to its blur) pooled across the entire width
     * of every corridor and the whole board went uniformly black — the depth
     * cancelled itself out. The floor had to come up far enough for the shadow
     * to have somewhere to fall, and the blur had to come down. #0a1c26 is
     * within a hair of the reference's own #091b25 and still leaves the block
     * face at 3.06:1 against it, above the 3:1 structural floor. */
    /* MEASURED AGAINST THE REFERENCE, not adjusted by eye. The aligned-edge
     * audit reads the unshadowed corridor floor at L 23.0 in
     * 32-premium-2d.jpg and read OURS at L 31.1 — 35% too light, and that gap
     * was the whole of the ladder deficit: our block face is already within 9%
     * of the reference's (98.8 vs 90.4) and our face/thickness ratio already
     * matches it (1.60 vs 1.62). So the ladder is opened from the FLOOR end,
     * which is also the end that cannot cost anything: a darker floor RAISES
     * gold-on-floor contrast (8.9:1 -> 9.5:1) instead of eating it.
     *
     * Two thirds of the 8-point excess was not the floor colour at all but the
     * CHECKER on top of it: rgba(255,255,255,0.028) lifts #0a1c26 from L 24.9
     * to L 31.4, and the reference's corridors show no checker lift worth
     * measuring (its p90 sits at its own bare floor). The checker earns its
     * keep as a width cue in motion, so it is reduced rather than deleted —
     * 0.008 keeps the cue at a third of the strength and stops it flooding the
     * corridor.
     *
     * The face/floor WCAG pair IMPROVES: #17727d on #081a23 is 3.18:1, against
     * 3.10:1 on the old floor, so the 3:1 structural minimum that pinned the
     * face colour is still met with more margin than before. */
    floor: '#2b2329', floorLift: 'rgba(255,196,107,0.030)', pit: '#160f14',
    orb: '#f0b542', power: '#f5d98a',          // gold = money (shared registry)
    /* A coin is a MINTED DISC, not a dot: one lighter slash across it and one
     * darker rim under it. Both are shades of the SAME registry gold — the hue
     * does not move, only its value, so "gold means money, one hue" survives a
     * material treatment (PROTECT #4). */
    orbHi: '#ffdc91', orbLo: '#8a6320',
    /* THE DEAD COIN. From the frame the run LOCKS, no dot on this board can be
     * counted any more, so the field stops wearing money's hue. This is not an
     * exception to "gold means money" (PROTECT #4) — it is that rule enforced in
     * the one state where the proposition is false. Same three-step material
     * (seat / face / slash) on a dead slate: 2.51:1 on the corridor floor, so
     * the field still reads as objects rather than disappearing, and 3.9x
     * dimmer than gold so it can never be mistaken for it. */
    orbDead: '#4d5a66', orbDeadHi: '#63717e', orbDeadLo: '#2a333c',
    /* ── WHITE-HOT EMBER — Tim's call, 17 Aug. CYAN IS RETIRED FROM THIS GAME.
     *
     * WHY IT HAD TO GO. The board is saturated lava orange and `#00F0FF` is
     * registry volt: warm + cyan is a TOTAL ban (`swoobz-color-discipline`
     * BAN 1), and this palette turned the whole field warm in one commit. Volt
     * measured 2.19:1 on the pool with dE00 58.5 — it separated beautifully and
     * it separated by being the one thing in the frame that did not belong.
     *
     * WHERE THE REPLACEMENT COMES FROM — the art, not a colour picker.
     * `output/camera-on/_ember-derive.mjs` reads `characterpacman/map new.jpg`
     * and isolates the DOTS from the lava by their surround (a bright pixel
     * ringed by dark basalt is a pellet; a bright pixel ringed by more bright is
     * a crack in the pool). 4478 pixels qualify; their core measures #fdab74 —
     * HUE 24.1 deg. That hue, pushed to the top of the value scale, is this ink:
     * HSL(24.1, 100%, 92%).
     *
     * IT IS A VALUE ACCENT, NOT A HUE ACCENT, and that is the whole switch. Volt
     * said "you" by being the coolest thing on a warm board; this says it by
     * being the BRIGHTEST thing on any board. Measured (see
     * `output/camera-on/_pick-ramp.mjs`, and gated in `_qa-followcam.mjs`):
     *
     *     L 0.8327 — 1.60x the gold money, 1.35x the lava's lit rim,
     *                2.87x the pool itself, 44x the basalt causeway
     *     12.84:1 on the basalt it lives on   (body-text floor is 4.5:1)
     *      2.60:1 on the lava pool            — and #ffffff itself only reaches
     *                                           3.09:1 there, so this is 84% of
     *                                           a ceiling no legal ink can pass
     *     dE00 22.60 from the gold            — it can never be read as money
     *     dE00 32.39 from the pool, 18.37 from the pool's lit rim
     *
     * THE COST IS STATED: swapping volt for ember drops the separation from the
     * pool from dE00 58.5 to 32.4. That is still ~32 JND and it buys BAN 1
     * compliance plus the brightest-value crown, but it is a real loss and the
     * arch's bloom is now carrying more of the read than it used to.
     *
     * NOT #FFFFFF (BAN 5). R-B spread is 41/255, so it is visibly a warm cream
     * rather than a white, and `_qa-followcam.mjs` asserts both halves. */
    player: '#FFE7D6', playerDim: '#A67859',   // white-hot ember = player + GATE
    text: '#E8ECF1', textDim: '#9AA3B2',       // never pure white
    /* BLOOD IS THE WARDEN'S AND NOTHING ELSE'S. It used to be the chaser's
     * colour too, so the first death read as "the red hunter got me" — which
     * destroys the "hunters cost time, never money" promise exactly when it
     * matters. No hunter wears blood, gold (money) or volt (you). Orange is
     * gone too: at 8px beside gold dots it read as money. */
    danger: '#FF5D5D',
    /* THE HUNTER HUES USED TO LIVE HERE (`hunters: { chaser: '#FF2E7E', ... }`)
     * and they are gone with the polygons they coloured. The cast owns its own
     * palette now — see CAST_PAL below — and it is a VALUE RAMP rather than five
     * hues, for a reason that was measured rather than preferred: mint-green and
     * lavender were off AUTOMAT's locked map (the lavender also tripped the
     * standing purple ban), and every hue that survives the gold / volt / blood /
     * orange / purple bans lands next to something it is confused with at 14px. */
  };

  /* Hunter contact behaviour. Now that the ladder is live this is 'stun' —
   * hunter contact costs ~0.7 s and a knockback, NEVER money. Only the Warden
   * ends a run, and the Warden is the reveal of a sealed outcome. */
  var CONTACT_MODE = 'stun';

  // ── deterministic cosmetic PRNG (fragile wander only — never an outcome) ──
  function mulberry32(seed) {
    var s = seed >>> 0;
    return function () {
      s = (s + 0x6d2b79f5) >>> 0;
      var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  var S = null;   // the whole game state

  function newGame() {
    return {
      grid: M.build(),
      player: E.makePlayer(),
      hunters: E.makeHunters(),
      rand: mulberry32(0x53574f42),                // "SWOB" — cosmetic wander only
      round: Round.makeState(),
      warden: null, settleFrames: 0, idleFrames: 0,
      layer: 1, score: 0, high: loadHigh(), lives: 3,
      phase: 'idle', phaseFrames: T.TIMING.READY_DELAY_FIRST,
      waveIdx: 0, waveFrames: 0,
      fragileFrames: 0, fragileChain: 0, freezeFrames: 0,
      stunFrames: 0, deathFrames: 0, flashFrames: 0, justAte: 0,
      trail: [], frame: 0, cornerGain: 0, paused: false,
    };
  }

  function loadHigh() {
    try { return parseInt(localStorage.getItem('swoobah-high') || '0', 10) || 0; } catch (e) { return 0; }
  }
  function saveHigh(v) {
    try { localStorage.setItem('swoobah-high', String(v)); } catch (e) { /* private mode */ }
  }

  function resetPositions(s) {
    /* Everything on the board TELEPORTS back to spawn, so the camera cuts with
     * it instead of gliding across the maze after it. The distance test in
     * camFollow would catch this on its own; saying it here means the intent
     * survives someone changing the threshold. */
    camReady = false;
    s.player = E.makePlayer();
    s.hunters = E.makeHunters();
    s.waveIdx = 0; s.waveFrames = 0;
    s.fragileFrames = 0; s.fragileChain = 0;
    s.trail = [];
  }

  // ── §7.1 wave scheduler ──────────────────────────────────────────────────
  function advanceWaves(s) {
    if (s.fragileFrames > 0) return;                 // waves PAUSE during Fragile
    var waves = T.wavesFor(s.layer);
    var len = waves[s.waveIdx];
    if (len === Infinity) return;                    // phase 8 runs forever
    s.waveFrames++;
    if (s.waveFrames >= len) {
      s.waveFrames = 0;
      s.waveIdx = Math.min(s.waveIdx + 1, waves.length - 1);
      // Forced reversal for every hunter outside the den on EVERY patrol↔stalk
      // transition — overrides the never-reverse rule (§7.1).
      for (var i = 0; i < s.hunters.length; i++) {
        var h = s.hunters[i];
        if (h.mode !== 'den' && !h.eaten) h.pendingReverse = true;
      }
    }
  }
  function currentMode(s) { return T.waveMode(s.waveIdx); }

  // ── one logic tick ───────────────────────────────────────────────────────
  /** ONE LOGIC FRAME: the world, and then the camera that is looking at it.
   *
   * THE CAMERA MOVES ON THE LOGIC CLOCK, not on rAF, and it moves LAST. Three
   * reasons, all load-bearing:
   *
   *   1  DETERMINISM. The smoothing is a per-frame filter; hang it off rAF and
   *      its time constant becomes a function of the player's refresh rate, so a
   *      120 Hz phone gets a different camera from a 60 Hz one. On the fixed
   *      timestep it is the same camera everywhere and a probe can replay it.
   *   2  AFTER, not before, so the camera answers where the player IS this
   *      frame rather than where he was last one. Before-the-body would put a
   *      permanent one-frame lag into every measurement, and it would land the
   *      tunnel-wrap CUT on the frame after the wrap — which is a real bug, not
   *      just an awkward number: for one frame the view is still on the far side
   *      of the board with nothing in it.
   *   3  OUTSIDE the early returns, so `freeze`, `ready`, `dying` and `settled`
   *      still advance it. Those are exactly the frames where the camera most
   *      needs to be allowed to come to REST on whatever it was chasing.
   *
   * It reads the state and writes only camX/camY. Nothing about an outcome, a
   * wager or a multiplier is in scope here and nothing may be: the camera is
   * presentation, and RG-C5 is structural (see THE SPIN). */
  function tick(s) {
    stepLogic(s);
    camFollow(s);
  }

  function stepLogic(s) {
    s.frame++;

    if (s.freezeFrames > 0) { s.freezeFrames--; return; }   // fragile-hunter eat freeze

    if (s.phase === 'idle') return;                // waiting on a bet — nothing moves
    if (s.phase === 'ready') {
      if (--s.phaseFrames <= 0) { s.phase = 'play'; }
      return;
    }
    if (s.phase === 'dying') {                     // the Warden's beat, then the receipt
      if (--s.deathFrames <= 0) {
        s.phase = 'settled'; s.settleFrames = T.frames(2);
        UI.releaseRun();                           // the receipt, once he is at rest
      } else if (DEATH_TOTAL_F - s.deathFrames === DEATH_LOCK_AT) {
        /* THE LOCK, on the same frame the pursuer spawns and not one frame
         * later. Everything that could still read as a live run stops here: the
         * multiplier greys and is tagged LOCKED, the CTA reads RUN OVER, the
         * arcade score greys, the gold leaves every dot on the board and the
         * GATE is barred. The player can therefore SEE that the outcome was
         * decided at spawn — which is the only thing that makes a chase
         * legitimate rather than a manufactured near-miss (RTS 7C). A run that
         * reached the gate two tiles later would otherwise feel robbed. */
        UI.lockRun();
      }
      return;
    }
    if (s.phase === 'settled') {
      if (s.settleFrames > 0) s.settleFrames--;
      return;
    }
    if (s.phase === 'clear') {
      if (--s.flashFrames <= 0) {
        s.layer++;
        s.grid = M.build();
        resetPositions(s);
        s.phase = 'ready'; s.phaseFrames = T.TIMING.READY_DELAY;
      }
      return;
    }
    if (s.phase !== 'play') return;

    var spd = T.speedFor(s.layer);
    var p = s.player;

    // ── player ──
    if (s.stunFrames > 0) {
      s.stunFrames--;
    } else {
      var eating = s.justAte > 0;
      var pPct = s.fragileFrames > 0 ? (spd.fPlayer || spd.player) : (eating ? spd.eating : spd.player);
      p.acc += T.pxPerFrame(pPct);
      var px = 0; while (p.acc >= 1) { px++; p.acc -= 1; }
      E.updatePlayer(p, s.grid, px);
      if (s.justAte > 0) s.justAte--;
    }

    // trail buffer — the STALKER targets where you WERE, so it cuts the corner
    // you just turned instead of following you round it.
    s.trail.push({ col: p.col, row: p.row });
    if (s.trail.length > 24) s.trail.shift();
    var trailTile = s.trail.length >= 20 ? s.trail[s.trail.length - 20] : null;

    collect(s);
    if (s.phase !== 'play') return;

    /* THE GATE — walking onto it banks the run. Cash-out is a destination, not
     * a button, so it can never be instant. */
    if (p.col === M.GATE.col && p.row === M.GATE.row && s.round.phase.kind === 'active') {
      Round.cashOut(s.round, false);
      s.phase = 'settled'; s.settleFrames = T.frames(2);
      UI.cancelMotes(); UI.render();
      return;
    }

    /* ANTI-STALL. Standing still must never walk you UP the ladder (that would
     * be the laziest possible bot). Idling forces a CASH-OUT at the current
     * multiplier instead — it resolves the round, and it is player-favourable. */
    s.idleFrames = (s.justAte > 0) ? 0 : s.idleFrames + 1;
    if (s.idleFrames > T.frames(30) && s.round.phase.kind === 'active') {
      Round.cashOut(s.round, true);
      s.phase = 'settled'; s.settleFrames = T.frames(2);
      UI.cancelMotes(); UI.render();
      return;
    }

    // ── fragile window ──
    if (s.fragileFrames > 0) {
      s.fragileFrames--;
      if (s.fragileFrames === 0) {
        for (var i = 0; i < s.hunters.length; i++) {
          if (s.hunters[i].mode === 'fragile') s.hunters[i].mode = currentMode(s);
        }
        // NOTE: no forced reversal when Fragile ENDS (§7.1). Deliberate.
      }
    } else {
      advanceWaves(s);
    }

    // ── hunters ──
    var chaser = s.hunters[0];
    var elroy1 = s.grid.remaining <= spd.elroy1At;
    var elroy2 = s.grid.remaining <= spd.elroy2At;
    for (var j = 0; j < s.hunters.length; j++) {
      var h = s.hunters[j];
      h.trail = trailTile;

      if (h.mode === 'den') {                                  // staggered release
        if (s.frame > h.releaseOrder * T.TIMING.RELEASE_STAGGER + T.frames(0.5)) {
          h.mode = currentMode(s);
        }
        continue;
      }
      if (h.mode !== 'fragile' && !h.eaten) h.mode = currentMode(s);

      // ELROY — the CHASER speeds up and IGNORES patrol entirely once the board
      // thins out. This is what makes the endgame of every maze feel like a hunt.
      h.elroy = false;
      var pct;
      if (h.eaten) {
        pct = 130;                                             // eyes hurry home, never slowed
      } else if (h.mode === 'fragile') {
        pct = spd.fHunter || 50;
      } else if (h.id === 'chaser' && elroy2) {
        pct = spd.elroy2; h.elroy = true;
      } else if (h.id === 'chaser' && elroy1) {
        pct = spd.elroy1; h.elroy = true;
      } else {
        pct = spd.hunter;
      }
      // §7.2 tunnel: hunters drop to 40-50%. The player is NOT slowed, and
      // returning eyes are not slowed. Biggest player advantage in the game.
      if (!h.eaten && M.isTunnel(h.col, h.row)) pct = Math.min(pct, spd.tunnel);

      h.acc += T.pxPerFrame(pct);
      var hpx = 0; while (h.acc >= 1) { hpx++; h.acc -= 1; }

      var prevCol = h.col, prevRow = h.row;
      E.updateHunter(h, s.grid, hpx, p, { col: chaser.col, row: chaser.row }, s.rand);

      if (h.eaten && h.col === h.den.col && h.row === h.den.row) {
        h.eaten = false; h.mode = currentMode(s);
      }
      checkContact(s, h, prevCol, prevRow);
      if (s.phase !== 'play') return;
    }
  }

  /** Screen position of a maze tile, for launching a mote into the ladder.
   *  Null when there is no canvas (headless gate). */
  function tileScreen(col, row) {
    if (!canvas || !canvas.getBoundingClientRect) return null;
    var r = canvas.getBoundingClientRect();
    /* CSS px per logical px, read off the element's REAL box rather than from
     * `cssScale`. The board's CSS size is now a fraction of a device pixel
     * divided by DPR, so deriving it from the rect is both exact and immune to
     * a stale resize. */
    var k = r.width / VIEW_W;
    /* Through the camera, like every other tile→screen mapping in the file. A
     * mote that launched from the flat position would leave the ladder from a
     * point the coin it represents was never drawn at. */
    return {
      x: r.left + povCX(col, row) * k,
      y: r.top + povCY(row) * k,
    };
  }

  /** THE PURSUER'S SPAWN POINT — a pure function of where you were standing,
   *  in board-local logical px. It is placed PURSUER_REACH along the ray to the
   *  farthest board corner: the longest sightline available from that tile, and
   *  therefore the direction with the most room to run in. The corners are
   *  scanned in a fixed order and ties keep the first, so this is deterministic
   *  and takes no RNG, no rung, no wager and no clock.
   *
   *  `room` is the distance to that corner, i.e. how much board the ray had.
   *  It is returned so the gate can prove PURSUER_REACH still fits from EVERY
   *  open tile of the real topology rather than from the four it was eyeballed
   *  on. */
  function pursuerSpawn(px, py) {
    var best = -1, ux = 0, uy = 0;
    for (var i = 0; i < 4; i++) {
      /* BOARD_PX_H, not the camera's projected BOARD_H: the corners scanned here
       * are the corners of the board the player is standing on, and this whole
       * function runs in board px. Reading the projected depth would shorten
       * every southbound ray by half and put the spawn point off the board. */
      var dx = ((i & 1) ? BOARD_W : 0) - px, dy = ((i & 2) ? BOARD_PX_H : 0) - py;
      var d = Math.sqrt(dx * dx + dy * dy);
      if (d > best) { best = d; ux = dx / d; uy = dy / d; }
    }
    return { x: px + ux * PURSUER_REACH, y: py + uy * PURSUER_REACH, room: best };
  }

  /** THE WARDEN — a sixth entity that exists only to end a run. Never patrols,
   *  never bluffs, appears exactly once. It is the REVEAL of an outcome sealed
   *  at bet acceptance, not a roll of its own.
   *
   *  The whole run is pinned HERE, on the frame of the fatal eat: the capture
   *  point is where you were standing and the spawn point is derived from it,
   *  both frozen into `s.warden` and never recomputed. Beat 3 is then a linear
   *  interpolation between two constants — there is no chase to win, no
   *  pathfinding, no per-frame decision, and nothing for a player to influence,
   *  which is §4's "never dodgeable" expressed as arithmetic instead of as a
   *  promise. */
  function summonWarden(s) {
    var spawn = pursuerSpawn(s.player.x, s.player.y);
    s.warden = {
      col: s.player.col, row: s.player.row, start: s.frame,
      run: { x0: spawn.x, y0: spawn.y, x1: s.player.x, y1: s.player.y },
    };
    UI.cancelMotes();                       // nothing lands on the ladder after you die
    s.phase = 'dying';
    s.deathFrames = DEATH_TOTAL_F;
    /* NOT `UI.render()`. The chassis is HELD exactly as the last live frame
     * left it for the six frames of the reveal, so the instrument does not
     * resolve the run before the board has said anything. It is a freeze, not a
     * fabrication: no value is invented, the previous paint simply stays up.
     * The lock lands with the pursuer, on DEATH_LOCK_AT, from tick(). */
    UI.holdRun();
  }

  function collect(s) {
    var p = s.player, i = M.key(p.col, p.row);
    if (s.grid.orbs[i]) {
      s.grid.orbs[i] = false; s.grid.remaining--;
      s.score += T.SCORE.ORB;
      s.player.stall = T.TIMING.EAT_STALL_ORB;                 // 1-frame movement stall
      s.justAte = 8;
      // ── the rung ──
      var res = Round.eatDot(s.round);
      if (res === 'bust') { summonWarden(s); return; }
      if (res === 'climb' || res === 'cap') {
        var pt = tileScreen(p.col, p.row);
        if (pt) UI.flyMote(pt.x, pt.y);
        UI.render();
        if (res === 'cap') { s.phase = 'settled'; s.settleFrames = T.frames(2); }
      }
      onCollect(s);
    } else if (s.grid.power[i]) {
      s.grid.power[i] = false; s.grid.remaining--;
      s.score += T.SCORE.POWER_ORB;
      s.player.stall = T.TIMING.EAT_STALL_POWER;               // 3-frame stall
      s.justAte = 8;
      var spd = T.speedFor(s.layer);
      if (spd.fragileSec > 0) {
        s.fragileFrames = T.frames(spd.fragileSec);
        s.fragileChain = 0;                                    // chain resets on each Power Orb
        for (var j = 0; j < s.hunters.length; j++) {
          var h = s.hunters[j];
          if (h.mode !== 'den' && !h.eaten) { h.mode = 'fragile'; h.pendingReverse = true; }
        }
      } else {
        // Layer 17+ / 19+: the Power Orb still REVERSES hunters but no longer
        // makes them Fragile (§7.2). The scariest moment in the game.
        for (var k = 0; k < s.hunters.length; k++) {
          if (s.hunters[k].mode !== 'den' && !s.hunters[k].eaten) s.hunters[k].pendingReverse = true;
        }
      }
      onCollect(s);
    }
  }

  function onCollect(s) {
    if (s.score > s.high) { s.high = s.score; saveHigh(s.high); }
    if (s.grid.remaining <= 0) {
      s.phase = 'clear';
      s.flashFrames = T.TIMING.LAYER_CLEAR_FLASHES * T.TIMING.LAYER_CLEAR_FLASH_F * 2;
    }
  }

  /* Tile-based collision. §7.2 PASS-THROUGH QUIRK: if the player and a hunter
   * swap tiles in the same frame, no contact registers. Deterministic, and part
   * of the feel — keep it. */
  function checkContact(s, h, prevCol, prevRow) {
    var p = s.player;
    var same = (h.col === p.col && h.row === p.row);
    var swapped = (prevCol === p.col && prevRow === p.row && h.col !== p.col);
    if (!same || swapped) return;
    if (h.eaten) return;

    if (h.mode === 'fragile') {
      var idx = Math.min(s.fragileChain, T.SCORE.FRAGILE_CHAIN.length - 1);
      s.score += T.SCORE.FRAGILE_CHAIN[idx];
      s.fragileChain++;
      h.eaten = true; h.mode = currentMode(s);
      s.freezeFrames = T.TIMING.FRAGILE_CONTACT_FREEZE;        // ~1 s, everything halted
      if (s.score > s.high) { s.high = s.score; saveHigh(s.high); }
      return;
    }

    if (CONTACT_MODE === 'stun') {
      // MONEY DESIGN (§5.3): costs time and position, never money.
      if (s.stunFrames <= 0) s.stunFrames = T.TIMING.STUN_FRAMES;
      return;
    }
    s.phase = 'dying';
    s.deathFrames = DEATH_TOTAL_F;
  }

  // ── rendering ────────────────────────────────────────────────────────────
  /* PREMIUM 2D VECTOR BOARD — the look of output/concept-art/32-premium-2d.jpg,
   * built procedurally on the real 28x31 topology.
   *
   * This replaces the TRUE PIXEL PIPELINE (a 224x288 backbuffer blitted at an
   * integer scale with smoothing off, plus scanlines). That pipeline existed to
   * reproduce 1980 hardware limits and it did so honestly — but the board is no
   * longer pretending to be 1980 hardware, so every constraint that only served
   * that claim is gone with it: the blit, the integer quantiser and the
   * scanlines. Everything now draws ONCE, straight to the visible canvas,
   * through a single fractional `setTransform(k,0,0,k,0,0)` where
   * `k = canvas.width / VIEW_W` — so a DPR-3 phone renders the board at DPR 3
   * and there is no reason for any edge on it to be soft.
   *
   * ── THE PAINTER'S ALGORITHM, AND WHY THE ONE-IMAGE BOARD HAD TO GO ────────
   *
   * The board USED to be one cached image drawn UNDER every entity. Under the
   * camera that is not an optimisation, it is a wrong answer: a wall now stands
   * POV_WALL px above its own footprint, so a wall one row SOUTH of you is
   * BETWEEN you and the camera and has to cover you, while the identical wall
   * one row NORTH must not. One image cannot express that, in either order.
   *
   * So the frame is painted FAR TO NEAR, one row at a time:
   *
   *     the floor                       (cached — it no longer changes)
   *     for row = 0 .. ROWS-1:
   *         the coins of that row
   *         every entity standing in that row
   *         the walls of that row        (top face, south face, contact)
   *     the pursuer                      (over everything, by design)
   *     the overlays
   *
   * A wall at row r covers `povY(r) - POV_WALL` down to `povY(r+1)`, which is
   * three-and-a-half rows of screen at this squash, so occlusion is not a
   * detail here — it is most of what makes the extrusion read as height rather
   * than as a pattern. Everything an entity can hide behind is drawn after it;
   * everything it can stand in front of is drawn before it. There is no
   * per-object depth sort and no z buffer, because the row IS the depth key.
   *
   * The stack inside one row, per the reference:
   *   1  the corridor floor + its faint checker  (whole board, cached, layer 0)
   *   2  the SOUTH FACE — the block's thickness seen edge-on, drawn only where
   *      the tile in front of it is open, plus a short contact gradient where
   *      that face meets the floor
   *   3  the lit TOP FACE — the footprint, lifted by the constant POV_WALL
   *   4  a lit rim on the top face's north and west edges where they meet open
   *      air, so one light direction still reads across the whole board.
   *
   * WHAT THE DEPTH IS MADE OF NOW. The two blurred `withShadow` compound-path
   * passes are GONE with the one-image board — they were the expensive part, and
   * a Gaussian around an offset silhouette was a drawing of thickness. The
   * thickness is now geometry: an actual face, of an actual height, with the
   * floor darkening under it. That is also why two of the cast constants
   * survive: CAST_DY (the 4.2 board px of measured reach) and CAST_A (its
   * measured depth) now set how far the contact gradient spills off the foot
   * and how dark it is there, rather than a shadowOffset and a shadowBlur.
   *
   * PERFORMANCE. Only the floor is cached (slab + checker), and it depends on
   * nothing that changes. The walls are drawn live, ~540 trapezoids of four
   * points each, which is what buys the occlusion. Coins batch PER ROW instead
   * of per board — three paths a row rather than three for the whole board. The
   * node gate has no `document`, so it takes the uncached path and therefore
   * still exercises every line of the real board code. */
  /** The stage's horizontal rail, in CSS px. This USED to be a bare constant
   *  that had to be kept in lockstep with `#stage { padding }` by hand — a
   *  mismatch silently overflowed the canvas out of its own bezel and nothing
   *  caught it (HANDOFF §5.6). The bezel now runs a different rail on a phone
   *  (8px, so the maze reaches integer scale 5) than on desktop (16px), so a
   *  single hand-kept number could no longer be right in both places.
   *  `stagePadX()` reads the real computed padding instead; this constant is
   *  the headless fallback AND the desktop value, and validate.mjs now asserts
   *  it against the `--stage-pad-x` token in styles.css so the two cannot
   *  drift. */
  var STAGE_PAD = 16;
  /* Device pixels per LOGICAL pixel. Fractional on purpose — a vector board has
   * no integer-scale constraint, and that constraint was costing both phones
   * real width (a 412px Pixel and a 393px iPhone were quantised to the same
   * 373px canvas). `cssScale` is the same number in CSS px, for hit-testing. */
  var canvas, ctx, dscale = 2, cssScale = 2, showDebug = false;
  /* Share of the viewport height the board may occupy, and a hard ceiling.
   * WIDTH still binds on both phones (at 412x915 the height term is 679 CSS px
   * against a width term of 396), so this only ever moves desktop — which is
   * the point: desktop was using 65% of its available width and leaving 276px
   * of dead panel each side (taste-guardian finding 4). */
  var BOARD_H_FRAC = 0.82, BOARD_H_CAP = 900, BOARD_W_MIN = 160;

  /* ── THE WARDEN'S DEATH — render timings ──────────────────────────────────
   *
   * The fatal eat is the most emotionally loaded frame in the product, so it is
   * AUTHORED, in FIVE beats. These are presentation constants — they change
   * what you SEE at the fatal eat, never when or whether it happens. The
   * outcome was sealed at bet acceptance (`Round.eatDot` has already settled
   * the round before a single one of these frames is drawn) and `tick()`
   * accepts no input in this phase, so nothing below can be played against.
   *
   *  REVEAL     6f  The dot you already ate flickers gold→blood ON ITS TILE,
   *                 at the exact 2×2 geometry every other dot is drawn at,
   *                 while the world holds still. "It looked like every other
   *                 dot, and which one it was was decided before you moved" —
   *                 shown, not stated. ~99 ms, and NOT a tell: the outcome was
   *                 sealed at bet acceptance, the dot is already eaten, and
   *                 `tick()` accepts no input in this phase. There is nothing
   *                 left to dodge — which is the point (§4: never dodgeable).
   *  RUN       37f  THE PURSUER. It spawns 185 logical px away on the frame the
   *                 run LOCKS, and closes at 5 px/frame — five times the
   *                 layer-1 player (T.pxPerFrame(80) = 1.0 px/frame), 37.9
   *                 tiles/second. It runs a straight line THROUGH the maze, not
   *                 along it, because a thing you might outmanoeuvre is a
   *                 manufactured near-miss and §4 settles that the Warden is
   *                 never dodgeable. Capture is not a chase resolved in flight:
   *                 the spawn point and the capture point are both computed ONCE
   *                 at `summonWarden()` and the position is a linear
   *                 interpolation between them, so arrival on frame
   *                 DEATH_SEIZE_AT is arithmetic rather than an outcome.
   *
   *                 CONSTANT DURATION, therefore CONSTANT DISTANCE. The frame
   *                 count is the fixed quantity and the spawn point follows from
   *                 it: spawn = player + 185px along the ray to the FARTHEST
   *                 board corner, which is the direction with the most room.
   *                 Measured over every open tile of the real 28x31 topology the
   *                 tightest such ray is 187.02px (tile 12,13, beside the den),
   *                 so the spawn point is always inside the board and the
   *                 pursuer is on screen from the frame it exists. validate.mjs
   *                 asserts that over all 610 open tiles, so it fails loudly if
   *                 the maze ever changes shape.
   *  SEIZE      3f  The whole avatar goes blood — one flat silhouette. The
   *                 colour flash is also where the sprite hands over from the
   *                 vector body to the hard pixel body, so the material change
   *                 has no seam.
   *  WINDING   88f  11 sprite poses × 8 game frames — §7.3's own documented
   *                 grammar, which this build had never actually used. He is
   *                 WOUND DOWN onto the dot he swallowed: the body is drawn
   *                 into a bar, the bar turns 45° per pose and shortens, and
   *                 the blood grows out of the core along it until the bar IS
   *                 the dot. Discrete held poses, not a per-frame erosion — a
   *                 smooth version was built first and reads as a dissolve,
   *                 because 6 px of radius is not enough room for a continuous
   *                 rotation to register. A TURNING BAR is the one rotational
   *                 signal that survives at this size.
   *  REST      52f  Nothing is left but a 2×2 blood pixel on the tile: the same
   *                 2×2 every gold dot on this board is drawn as, in the
   *                 Warden's colour, where it always was. The sequence ENDS
   *                 there and never moves again.
   *
   * The whole thing is integer 1×1 fillRects on integer coordinates — no paths,
   * no rotate, no globalAlpha — so nothing anti-aliases at any scale and the
   * 4-colour-per-sprite budget is a fact rather than a claim (§5.7: the pixel
   * pipeline is legally load-bearing).
   *
   * RG-C5: every number below is a module constant. Nothing in this sequence
   * takes a win size, a rung, a multiplier, a streak or a session value as a
   * parameter — a bust at 1.01× and a bust at 400× render identical frames.
   */
  var DEATH_PROLOGUE_F   = 6;      // ~99 ms at 60.60606 Hz
  var DEATH_SEIZE_F      = 3;
  var DEATH_POSES        = 11;     // §7.3: "11 sprite frames × 8 game frames"
  var DEATH_POSE_F       = 8;      //        11 × 8 = 88 = DEATH_ANIM_FRAMES exactly
  /* BEAT 3. 46 frames = 759 ms at 60.60606 Hz. This is the ONE number that sets
   * the pursuer's reach, and it is a frame count rather than a distance
   * precisely so the beat cannot get longer or shorter with where you died.
   *
   * WAS 37 (610 ms), AND 37 STILL PASSED — that is exactly why this moved.
   * `PURSUER_REACH` is `DEATH_RUN_F * PURSUER_PX_PER_F`, and the gate proves it
   * fits from EVERY open tile. On the old 224x248 board 185 px was 98.92% of
   * the tightest ray available (187.02 px at tile 12,13) and 74.60% of the
   * board's height: the bolt visibly came from the far edge. On the 200x400
   * board the tightest ray is 234.67 px, so 185 px passes with 1.27x slack —
   * and covers 46.25% of the height. A constant that still passes while meaning
   * something different is the most expensive kind of silence, and it is the
   * risk this whole board change is full of.
   *
   * 46 restores it: 230 px is 98.01% of the tightest ray, the same reading as
   * before. 47 (235 px) FAILS LOUDLY — the gate names the tile and the
   * shortfall — so 46 is the ceiling, not a preference.
   *
   * THE COST IS REAL AND IS NOT HIDDEN: this is a duration, so every death now
   * takes 149 ms longer to resolve (`DEATH_TOTAL_F` 186 -> 195). It is a fixed
   * frame count, identical at 1.01x and at 400x, so RG-C5 is untouched. */
  var DEATH_RUN_F        = 46;
  /* The dying window grows by exactly the run, and by nothing else: the reveal,
   * the seize, the winding and the 52 frames of rest are all untouched, so
   * every beat that existed before this change still occupies the same number
   * of frames it always did. The round resolves 610 ms later than it used to
   * and on a fixed frame, not a variable one. */
  var DEATH_TOTAL_F      = T.TIMING.PRE_DEATH_PAUSE + T.TIMING.DEATH_ANIM_FRAMES
                         + DEATH_RUN_F;                                          // 186
  /* Beat boundaries, all DERIVED. `deathElapsed()` is compared against these
   * and nothing else, so a beat cannot drift out of step with its own comment. */
  var DEATH_LOCK_AT      = DEATH_PROLOGUE_F;                       //   6 — spawn + lock
  var DEATH_SEIZE_AT     = DEATH_LOCK_AT + DEATH_RUN_F;            //  43 — capture
  var DEATH_WIND_AT      = DEATH_SEIZE_AT + DEATH_SEIZE_F;         //  46 — pose 0
  var DEATH_REST_AT      = DEATH_WIND_AT + DEATH_POSES * DEATH_POSE_F;  // 134 — still

  /* ── THE PURSUER ──────────────────────────────────────────────────────────
   * FIVE TIMES the player, as a module constant. The player is 1.0 px/frame at
   * layer 1 (80% of BASE_PX_PER_FRAME 1.25) — 7.58 tiles/s — so this is 5.0
   * px/frame, 303 px/s, 37.9 tiles/s. It is NOT read off `speedFor(s.layer)`:
   * a pursuer whose reach changed with the layer would change the spawn
   * distance, and the whole beat is built on the distance being fixed.
   *
   * FORM. Deliberately NOT a yellow wedge-mouth circle: gold is money on this
   * board and would collide with the coins at exactly the size where it
   * matters, and a yellow gobbling disc is the single most recognisable
   * protected element in the genre. This is a blood BOLT — a barbed head drawn
   * along its own heading, with no eyes, no visor, no mouth and no gold. It is
   * larger than a corridor is wide (20 x 13 px against an 8 px tile) so it
   * visibly does not belong to the maze it is crossing. PLACEHOLDER: the shape
   * is one path and two colours on purpose — the motion is the authored part.
   *
   * The GHOSTS are a motion smear, not a particle system: the same silhouette,
   * on the same line, at the positions it occupied on the previous three
   * frames, at fixed alphas. They exist because a 5 px/frame object rendered
   * without one reads as a slow object in every still frame, and stills are how
   * this sequence gets reviewed. Nothing is emitted, nothing has a lifetime,
   * and the count is a constant. */
  var PURSUER_PX_PER_F   = 5.0;
  var PURSUER_REACH      = DEATH_RUN_F * PURSUER_PX_PER_F;   // 185 logical px
  var PURSUER_LEN        = 10;     // nose-to-tail half-length, along heading
  var PURSUER_WID        = 6.5;    // half-width at the shoulders
  var PURSUER_BARB       = 3.4;    // how far the tail notch bites in
  var PURSUER_GHOST_A    = [0.42, 0.26, 0.13];   // 3 afterimages, 1 frame apart
  /* The bar's angle per pose. 45° a pose, EXCEPT the last turns: by pose 9 the
   * bar is 2 px across, and a 2 px bar at 45° does not quantise to a bar — it
   * quantises to a five-pixel asterisk, which is precisely the shape this whole
   * change exists to get rid of. The last turns snap to the axes instead. */
  var DEATH_ANGLE = [0, 45, 90, 135, 180, 225, 270, 315, 0, 90, 0];
  /* Half-length and half-width of the bar, per pose. Authored by eye against a
   * printed pixel preview of all 11 poses, not by formula — the silhouette has
   * to change by a readable amount every single pose. */
  var DEATH_HALF_LEN = [6.6, 6.3, 5.8, 5.2, 4.5, 3.8, 3.1, 2.5, 2.1, 1.6, 1.1];
  var DEATH_HALF_WID = [3.8, 3.0, 2.6, 2.2, 2.0, 1.8, 1.6, 1.4, 1.3, 1.2, 1.1];
  var DEATH_CORE_GROW    = 0.18;   // how fast the blood eats outward per pose
  /* Two-state, arcade grammar, resolving to blood so the seize inherits it.
   * Gold is money and gold means money with NO exceptions — this table is the
   * one sanctioned exception in the build, six frames long, on one tile. */
  var WARDEN_FLICKER     = ['orb', 'danger', 'orb', 'danger', 'danger', 'danger'];
  var AVATAR_MOUTH_REST  = 3;      // frozen intake aperture — the avatar stops
  /* 1x1 logical pixels are now drawn at a FRACTIONAL device scale, so two
   * adjacent ones leave an anti-aliased hairline between them and the wound-down
   * body reads as a mesh instead of a silhouette. A hair of overlap kills the
   * seam without moving a single pixel's origin. */
  var PX_BLEED           = 0.06;

  /* ── PREMIUM 2D BOARD — every number a module constant (RG-C5) ─────────────
   * Logical units, TILE = 8. Ratios carried over from the reference art, where
   * the tile is 40px: R 13/40, mass lift 5/40, coin radius 8/40. */
  /* The board's own outer corner. It used to be SLAB_R * 1.6 — 1.6x the
   * per-tile corner the corner rule rounded — and that ratio is recorded here
   * because SLAB_R retired with the rule and nothing can show the relationship
   * any more. 2.6 * 1.6 = 4.16. It is the canvas border-radius and the radius
   * boardOutline() feeds arcTo; both are live. */
  var SLAB_CORNER = 4.16;
  /* THE BLOCK'S THICKNESS, seen edge-on under its own face.
   *
   * 1.15 shipped first and the board read FLAT. Measured rather than argued
   * about, by `_qa-depth-audit.mjs`, which aligns every block-bottom edge in
   * both images on that edge and averages the luminance profile (2318 edges in
   * the reference, 1651 in ours) instead of trusting one hand-placed column:
   *
   *     reference 32-premium-2d.jpg   thickness band = 0.30 of a tile
   *     ours at MASS_LIFT 1.15        thickness band = 0.14 of a tile
   *
   * 0.14 x 8 = 1.15, so the instrument recovers the constant exactly and the
   * gap is real, not an artefact. 0.30 x 8 = 2.4. This is the single biggest
   * lever on whether the board reads as blocks above a floor: at 3 device
   * pixels the darker side is a LINE, and a line is a drawing of an edge rather
   * than the side of a solid.
   *
   * `MASS_LIFT` IS GONE, and the number it carried is now POV_WALL. The two
   * disagreed by 5.8x while POV_WALL was 14 (1.75 tiles) — the height
   * `_qa-ruinshot.mjs` drew through the whole ruin build — and that gap was
   * recorded here rather than silently rescaled, because 2.4 was measured off
   * 32-premium-2d.jpg, a near-top-down board showing a thickness LIP, and the
   * two are not the same claim about the same picture.
   *
   * POV_WALL IS NOW 4 (0.50 tile), so the gap has closed to 1.7x and from the
   * other side: the camera's extrusion is now SHORTER than the old lip-derived
   * 2.4 rather than 5.8x taller. That is a floor-visibility decision (a 1-wide
   * corridor cannot afford to lose more than one row behind stone), not an art
   * one. Which height the board ships at is still art direction — Tim's own
   * template measures 1.15 tiles — and the old measurement stays here as the
   * record of what the OLD reference showed. */
  /* THE LIT RIM. Now measured off the reference by the same aligned-edge method
   * as everything else (flip the image and a block's TOP edge becomes the
   * profiler's bottom-edge case), and the reference turns out to draw a
   * CHAMFER, not a glow:
   *
   *     reference   body 89.5 flat, hard step to 153, FLAT across 0.16 t,
   *                 hard step down at the block's outer edge
   *     ours (1.0/2.4/0.32)
   *                 a 0.26 t RAMP — 97 → 103 → 109 → 119 → 135 → peak 137 for
   *                 0.04 t → 113 → edge. Never flat, never at full value.
   *
   * So the gap was mostly SHAPE. 1.3 of 8 is the reference's own 0.16 t, and a
   * narrower, fainter companion stops the core smearing into a halo — the
   * companion exists so the edge is not vector clip-art, not so it becomes a
   * glow around the block.
   *
   * The rim COLOUR is deliberately not touched. The reference's lip renders at
   * L 153 against our 147, and closing that 4% would mean brightening
   * PAL.wallLit, whose relative luminance is PINNED at 0.323 because the volt
   * GATE wins against its own maze on exactly that gap (PROTECT #2, named as
   * fragile). L 153 would take volt/maze from 2.15x to 1.97x. Six luminance
   * points is not worth spending a protected margin on. */
  var RIM_W       = 1.3;    // the crisp lit core on the top/left faces — 0.16 tile
  var RIM_SOFT_W  = 1.9;    // its soft companion, at RIM_SOFT_A
  var RIM_SOFT_A  = 0.22;
  /* THE CAST SHADOW — and the reason it is DIRECTIONAL rather than merely big.
   *
   * The first attempt at depth used the reference's apparent blur radially, and
   * because this maze runs ONE-TILE corridors it filled every corridor from all
   * four sides and the whole board went black. Backing the blur off to 1.6
   * fixed the black board and left no shadow at all: the measured profile below
   * a block was DEAD FLAT at 0.85-0.86 of the open floor from 0.2 t to 0.8 t —
   * a uniform pool, not a shadow. That is the finding this round exists to fix.
   *
   * The fix is not more blur, it is DIRECTION. A canvas shadow is a Gaussian
   * around an offset silhouette, so it bleeds upward by (blur - dy) and leftward
   * by (blur - dx). Hold dy >= blur and the shadow can never climb ABOVE its own
   * caster — a horizontal corridor is then lit from below no matter how long the
   * shadow gets, which is what makes a deep shadow safe here.
   *
   * The numbers come from the reference's own two profiles (down, and right via
   * the transposed pass), not from taste:
   *     DOWN   floor darkens to 0.65x under the block and recovers by ~0.65 t
   *            -> visible shadow ends 5.3 px below an 8 px tile: dy + blur.
   *     RIGHT  floor darkens to 0.80x and recovers by ~0.28 t
   *            -> 2.5 px: dx + blur.
   * dy 4.2 / dx 1.4 / blur 1.1 satisfies both. And because BOTH offsets now
   * exceed the blur, the shadow bleeds neither upward nor leftward at all: it
   * exists only down and to the right of the thing casting it, which is the
   * whole reason a shadow this deep is safe in a one-tile corridor.
   *
   * Measured result against the reference, same instrument on both:
   *     down   ref 15.0 (0.65x floor) at 0.32 t, flat, recovered by 0.70 t
   *            us  15.9 (0.64x floor) at 0.34 t, flat, recovered by 0.70 t
   *     right  ref 22.7 of 28.4 (0.80x) over 0.25 t
   *            us  19.3 of 22.8 (0.84x) over 0.25 t
   *
   * WHAT SURVIVES THE CAMERA. `CAST_DY` and `CAST_A` — the measured reach and
   * the measured depth — now drive the contact gradient at the foot of every
   * south face (see drawWallRow). `CAST_DX`, `CAST_BLUR`, `CONTACT_DY`,
   * `CONTACT_BLUR` and `CONTACT_A` described a canvas Gaussian and are gone with
   * it: there is no offset silhouette any more, because the thickness is drawn
   * as an actual face. The RIGHT-hand profile above is unrepresented for the
   * same reason the camera hides the east and west faces — nothing on this board
   * casts sideways any more. */
  var CAST_DY = 4.2, CAST_A = 0.50;

  /* ── THE EXTRUDED, LIT BOARD — every number the baked stone is painted with.
   *
   * ALL OF THEM ARE MODULE CONSTANTS AND NONE OF THEM READS STATE. Not the
   * clock, not the balance, not the streak, not the rung, not the session. That
   * is RG-C5 satisfied by construction rather than by audit, and it is also what
   * makes a settled board byte-identical (PROTECT #6): the whole of this
   * lighting is a pure function of (col,row) and these values, evaluated once
   * into the bake. There is no per-frame paint here at all. */
  var HEAT_COLD    = 0.060; // below this a pool has skinned over completely
  var LIP_BUCKETS  = 5;     // heat classes for the cliff's hot lip
  var LIP_CORE_A   = 0.55;  // the chamfer right under the pool's edge
  var LIP_MID_A    = 0.34, LIP_T1 = 0.13;
  var LIP_LOW_A    = 0.09,  LIP_T2 = 0.46;
  var FACE_AO_A    = 0.72;  // the cliff darkening into the floor it stands on
  var FACE_AO_T    = 0.42;
  var WALL_SHADOW_K = 2.4;  // a 1.15-tile cliff throws further than a 1-tile object
  var WALL_SHADOW_A = 0.62;
  var ISLAND_N     = 4;     // cooled plates per cell at full cold, 0 at full heat
  var ISLAND_R0    = 0.09, ISLAND_R1 = 0.21;   // plate radius, in tile widths
  var ISLAND_FLAT  = 1.35;  // plates lie ON the pool, so they take its foreshortening
  var ISLAND_SHADE_A = 0.16;// and sit a little below its surface
  var JITTER_STEPS = 4;     // per-block value variation, so no two blocks match
  var JITTER_A     = 0.06;
  var BEVEL_K      = 0.26;  // the top face's moulded edge, as a share of the lift
  var BEVEL_LIT_A  = 0.13, BEVEL_DARK_A = 0.30;
  var RIM_BUCKETS  = 4;     // heat classes for the lit edge
  var RIM_CORE_K   = 0.55;  // the crisp core, against a pool that now carries its own edge
  var DOT_SEAT_A   = 0.16;  // the ember's own scorch on the causeway
  var DOT_SEAT_R   = 2.9;   // in coin radii
  var DOT_SEAT_IN  = 1.5;   // and the coin's own footprint, left unlit
  var DOT_HALO_A   = 0.065; // the live coal's glow, on screen only
  /* ── THE DOT IS A COAL, NOT A STUD ─────────────────────────────────────────
   *
   * WHAT WAS WRONG. The dot was painted from `js/coinsheet.js` — a rendered
   * 3D gold disc with a dark bezel — and at board scale, on 1-tile corridors,
   * 509 of them read as RIVETS punched along the border of every stone strip.
   * The reference does not have rivets. It has live coals: a warm cream core
   * bleeding into orange, with the light spilling onto the stone underneath.
   *
   * WHAT DID NOT CHANGE, AND MAY NOT. THE COUNT, THE POSITIONS AND THE
   * COLLECTION LOGIC. 509 dots ARE the 509 rungs of the exact-96.000000% ladder
   * — every one of them is money — so this is a change of ART and of nothing
   * else. `drawCoinRow` still walks the same cells, `collect()` is untouched,
   * and `_qa-recess.mjs` counts the dots on the rendered board rather than
   * trusting this paragraph.
   *
   * DOT_STUD IS A SEAM, NOT A SETTING. It exists so the stud check has a
   * must-fail control: with it true the old sheet paints again and the counter
   * has to go red. It is false in the source and nothing in the game sets it. */
  var DOT_STUD     = false;
  var DOT_CORE_R   = 0.27;  // the cream centre, in coin radii — THE ASH ONLY
  var DOT_BODY_R   = 0.68;  // the orange body around it   — THE ASH ONLY
  /* ── THE COAL'S INK, SAMPLED OFF THE REFERENCE RATHER THAN REMEMBERED ──────
   *
   * "A warm cream core bleeding into orange" is what the note below this block
   * says the reference's dots are, and it is wrong — it was taken from the
   * single hottest PIXEL in the picture (#ffdb8d) rather than from the dots.
   * Read at radius over all 189 dots in the ROI (output/dots/refcolour.mjs):
   *
   *     band px    hex        Ylin     sat    hue    Y/peak
   *     0-1.5      #e88451   0.3461   0.651     20    0.908
   *     1.5-3      #c35f45   0.1967   0.646     12    0.516
   *     3-4.5      #83322a   0.0763   0.679      5    0.200
   *     4.5-6      #542528   0.0338   0.560    356    0.089
   *     6-8        #46232a   0.0271   0.500    348    0.071
   *
   * THE REFERENCE'S COAL IS A SATURATED ORANGE AND IT NEVER LOSES ITS COLOUR:
   * saturation 0.65 at the centre and it stays above 0.44 all the way out. It
   * COOLS TOWARD RED as it goes — hue 20 to 5 to 356 — the way a real coal does.
   * The pale cream belongs to the few brightest coals only, which is why it is
   * one small stop at the very centre here and not the body of the thing.
   *
   * THIS IS NOT COSMETIC. The board's white core measured saturation 0.000, so
   * the warm classifier that this project measures everything with did not see
   * the dots as fire at all — they fell through into the STONE population and
   * dragged its 99.9th percentile to 1.0000. Ink that is warm enough to be
   * classified as warm is ink that reads as fire. */
  var DOT_TIP_C    = '#ffb968';   // the pale kernel the brightest coals show
  var DOT_CORE_C   = '#ff9a48';   // the coal itself — hue 27, sat 0.72
  var DOT_BODY_C   = '#ff6e28';   // cooling outward
  var DOT_EDGE_C   = '#d8431a';   // and going red at the rim, as the reference does
  var DOT_VAR      = 0.19;  // ash-to-ash size variation, a function of POSITION
  var DOT_LONG     = 1.62;  // the halo, stretched along the corridor
  var DOT_SHORT    = 0.72;  // ... and pulled in across it
  /* ── THE LIVE COAL IS A BLOOM, NOT A BULLSEYE ──────────────────────────────
   *
   * WHAT WAS WRONG, AND WHY NOTHING CAUGHT IT. `emberPaint` draws a solid
   * #ffa03c body with a solid #ffdda4 core on top of it, both at full alpha
   * under `lighter`. Those two sum to (255, 255, 224) before the halo is added,
   * so EVERY COAL ON THIS BOARD HAD A PURE WHITE CENTRE — 1142 #FFFFFF pixels
   * in a 700x700 ROI at the reference's own 50 px/tile, all of them dot
   * centres, and the board's brightest pixel was #ffffff at Ylin 1.0000 against
   * a stated ceiling of 0.7769 and a stated law that says never #FFFFFF.
   *
   * It survived because the colour law is measured on the DOTS-OFF frame
   * (output/recess/measure.mjs, `const img = noDot`) — the one render in the
   * file that cannot contain a dot. Dots off, the same ROI has 0 white pixels
   * and a ceiling of 0.7656, which is the number the checkpoint reports. The
   * instrument was pointed one frame to the left of the object under test.
   *
   * THREE THINGS FOLLOW FROM THAT CLIP AND ALL THREE ARE THE PEGBOARD:
   *
   *   IT IS THE LOUDEST OBJECT THE FRAME CAN HOLD. 2.62x the reference's peak,
   *   at the top of the encodable range, 509 times, on near-black basalt.
   *
   *   IT CANNOT VARY. `meta` scaled the ellipse RADII and the fill under them
   *   was opaque, so a smaller coal clipped to exactly the same white as a
   *   larger one: CV of peak luminance across the whole field 0.0000, against
   *   the reference's 0.582. Identical repeated elements ARE a lattice.
   *
   *   IT HAS AN EDGE. D50/D10 measured 0.826 against the reference's 0.520 —
   *   0.52 is a Gaussian to two decimals and 0.83 is a top hat. The stretch
   *   along the corridor is real (2.7x / 4.1x) and INVISIBLE, because the whole
   *   of the bead's visible extent (D10 radius 6.8 px) sits inside the annulus
   *   the stretch is measured over: the ribbon lives below the 10% level while
   *   the eye is reading a round bullseye above it.
   *
   * WHAT REPLACES IT. ONE GRADIENT SPRITE with the falloff of a bloom, blitted
   * at a per-dot alpha. The peak becomes a dial (`lighter` adds alpha x colour,
   * so it cannot run away to white), the edge goes out instead of stopping, and
   * the variation can finally reach the BRIGHTNESS, which is where the
   * reference keeps almost all of its own.
   *
   * THE ASH IS NOT TOUCHED. `emberPaint`, DOT_BODY_R, DOT_CORE_R and DOT_VAR
   * are the DEAD path only from here on, so the dead coin's contrast against
   * the floor — this project's open blocker at 2.73:1 — is the same number
   * after this change as before it, by construction and not by measurement. */
  /* THE BEAD IS WIDER THAN THE REFERENCE'S AND THAT IS THE ARITHMETIC, NOT A
   * PREFERENCE. The reference runs 2.62 dots per tile and we run exactly 1.010,
   * because 509 dots are 509 rungs of the exact-96.000000% ladder and the count
   * cannot move. Its coal carries a half-amplitude width of 4.5 px at 50 px per
   * tile; matching that at our pitch would put 38% of the reference's light
   * along a given yard of causeway. Integrated light goes as amplitude x width
   * squared, so holding the light per unit of corridor at the reference's own
   * peak needs a bead about 1.6x as wide. That is what this is. */
  var DOT_BEAD_R   = 1.80;  // the live coal's sprite radius, in coin radii
  var DOT_BEAD_A   = 0.88;  // and the alpha its centre is stamped at
  /* HOW MUCH OF THE HALO'S ANISOTROPY THE BEAD ITSELF TAKES. Not a second
   * elongation setting: it is a fraction of DOT_LONG/DOT_SHORT, so
   * `VIEW.RECESS.roundGlow(true)` — the must-fail control — flattens the bead
   * and the halo together and stays ONE variable. A bead that carried its own
   * pair would leave the control measuring half the change. */
  var DOT_BEAD_AN  = 0.62;
  /* THE COAL-TO-COAL BRIGHTNESS VARIATION, and it only ever goes DOWN.
   *
   * DOWNWARD BECAUSE OF THE CEILING AND BECAUSE OF THE REFERENCE. A symmetric
   * +/- would put the brightest coal at 1.5x DOT_BEAD_A and straight back
   * through 0.7769; and the reference's own field is not symmetric either —
   * its dots run from a bright few down to some that have nearly gone out.
   * So DOT_BEAD_A is the CEILING of the field, not its centre.
   *
   * IT IS A FUNCTION OF THE CELL'S OWN COORDINATES AND OF NOTHING ELSE — never
   * the streak, the rung, the wager or the session (RG-C5). Identical on frame
   * 1 and on frame 100,000, and identical at 1.01x and at 400x.
   *
   * THE FLOOR IS A MONEY DECISION. 509 dots are 509 rungs; a rung the player
   * cannot see is a rung they cannot take. Even at the bottom of the range the
   * dimmest coal carries ~8:1 against its own stone, where the dead coin —
   * which this project accepts as legible — sits at 2.73:1.
   *
   * SQUARED, AND THAT IS THE SHAPE OF THE REFERENCE'S FIELD RATHER THAN A
   * CONVENIENCE. A flat draw takes the median coal down by half the range and
   * costs the field its brightness for no gain in how VARIED it looks: what
   * reads as variation is a few coals well away from the rest, not everything
   * uniformly greyed. Squaring puts the median at 0.82 of full and still sends
   * the tail to 0.28 — measured, the median peak goes UP and the coefficient of
   * variation goes up with it, which a linear draw cannot do at once. */
  var DOT_BEAD_VA  = 0.72;
  /* Ash and light are keyed off DIFFERENT hashes of the same cell, so a coal
   * that is small is not also automatically the dim one — one lattice with two
   * independent variations does not read as a lattice with one. */
  var DOT_VAR_KX   = 7, DOT_VAR_KY = 11;
  var PLATE_ROCK_A = 0.30;  // how much rock the cavern plate shows at all
  var PLATE_FADE_A = 0.55;  // and how far away it is
  /* TIGHTENED from 3.1 to 2.35, then WIDENED AND HALVED to 3.10 / 0.105.
   *
   * The 2.35 note below is right about the failure it names and wrong about the
   * cure. "Every one of them the same size and the same strength" was the
   * defect — and tightening the halo did not fix it, it moved it: the strength
   * was never varying at all (see THE LIVE COAL IS A BLOOM), and pulling the
   * glow in only made the bright bullseye a larger share of what a coal is.
   *
   * A HALO THAT REACHES ITS NEIGHBOUR IS THE POINT OF HAVING ONE. At 2.35 coin
   * radii the glow covered 69% of the gap to the next dot along the corridor
   * and stopped; at 3.10 it covers 88% of it, so a run of money is a run of
   * LIGHT with beads in it rather than beads with light around them. The alpha
   * is halved at the same time, so the causeway gains reach and loses ink —
   * which is the direction ROUTE-vs-LAVA needs, and it is measured, not hoped.
   *
   * THE OLD NOTE, kept because its diagnosis is the one this pass acted on:
   *   "At 3.1 coin radii the halo was 0.56 of a tile across and every one of
   *    them was the same size and the same strength, so the field read as
   *    wallpaper rather than as light." */
  var DOT_HALO_R   = 3.10;
  var CHECKER     = 1;      // checker cell, in tiles
  var COIN_R      = 1.45;   // 0.18 tile — leaves the corridor floor some air
  var COIN_SHADE  = 0.45;   // how far the coin's own shadow sits below it
  /* THE X-RAY DIM, as ONE constant. It was a bare 0.62 inside coinPaths, which
   * was fine while there was one way to paint a coin; there are two now (the
   * sheet and the paths) and "behind that block" has to be the SAME tell in
   * both or the fallback reads as a different rule rather than as the same coin
   * drawn a different way. */
  var COIN_XRAY_A = 0.62;
  /* The dark seat an x-rayed dot sits in — see xraySeat. */
  var XRAY_SEAT_A = 0.72, XRAY_SEAT_R = 1.85, XRAY_SEAT_IN = 1.02;
  /* THE SPIN, in frames per sheet cell. A MODULE CONSTANT, and that is the
   * whole of RG-C5 here: the coin turns at one rate for every player, on every
   * rung, at every wager, in every session. 6 frames a cell over the sheet's 10
   * cells is 60 frames — one full turn a second at the arcade's 60.606 Hz. The
   * same 6 the power orb breathes on, deliberately: two clocks on one board
   * that are ALMOST the same rate beat against each other. */
  var COIN_SPIN_F = 6;
  /* Where the spin RESTS once the round resolves. `boardIsSettled()` stops the
   * power orb breathing so the death can come to rest, and a field of 509
   * spinning coins is a far larger idle loop than one pulsing orb — so it stops
   * on the same predicate. Cell 0 is the widest face the sheet has (22 of its
   * 48 px, against 2 px edge-on): the coin comes to rest showing its money,
   * which is the same reasoning as POWER_REST_R resting at the orb's mid
   * radius rather than wherever the sine happened to be. */
  var COIN_REST_CELL = 0;
  var POWER_R     = 2.3;    // 0.29 tile
  var POWER_BREATH= 0.4;    // ± while a run is LIVE. Never while it is settled.
  var POWER_REST_R= POWER_R;// power-orb radius once the board is a still life
  var GATE_W      = 0.95, GATE_GLOW = 3.4;
  /* The gate when no run is live. It is the SAME ember object at 42% — dimmed,
   * not recoloured. It used to be `#3a2b10`, a cold brown filament, chosen when
   * the gate was an 8px square on pure black; on a lit slab a brown arch reads
   * as rust rather than as an unpowered light, and PROTECT #2 wants the gate on
   * the ember side of the two-value split whether or not it is charged. */
  var GATE_IDLE_A = 0.5;
  /* The SHUT gate is dimmer than the idle one on purpose: idle means "not yet",
   * shut means "not any more", and the second has to be the quieter of the two
   * or the board keeps pointing at a destination that no longer exists. */
  var GATE_SHUT_A = 0.34;
  var GATE_BAR_H  = 1.2;    // the blood lintel, in logical px
  var SHADOW_A    = 0.32;   // sprite contact shadows

  /* ── THE COIN SHEET ───────────────────────────────────────────────────────
   *
   * `js/coinsheet.js` carries the coin as two 480x48 sprite sheets — ten 48px
   * cells of one turn about the vertical axis, live and dead — as data URIs.
   * Why a sprite at all, and why a data URI rather than a linked PNG, is
   * documented at the top of that file; the short of the second is that a
   * file://-loaded <img> TAINTS the canvas and every pixel instrument in this
   * repo reads the board back with getImageData().
   *
   * TWO Image OBJECTS, MADE ONCE, HERE. Not per frame, not per row, not per
   * coin: 509 coins reach the screen every frame and anything allocated inside
   * that loop is 509 allocations at 60 Hz. Made at module load rather than in
   * boot() because the node gate never calls boot() — it loads this file and
   * renders — and a coin the gate cannot see is a coin the gate cannot check.
   *
   * `typeof Image` is the headless guard. Every `_qa-*` probe that drives the
   * renderer in bare node has no Image constructor, gets no sheet, and paints
   * the procedural coin exactly as it did before this change. */
  /* THE PIXEL CAST. Same contract as the coin sheet directly below: built at
   * module load, guarded on `typeof Image` so every bare-node _qa probe gets
   * null and keeps painting the procedural cast exactly as before. A missing
   * atlas is therefore a VISUAL fallback, never a crash and never a silent
   * blank — castCell() returns null and the caller draws the old art. */
  var castImg = null, CAST_CELL = 0;
  var CAST_ROW = { player: 0, chaser: 1, ambusher: 2, flanker: 3, erratic: 4, stalker: 5 };
  (function () {
    var C = root.SwoobahCast;
    if (!C || typeof Image === 'undefined') return;
    CAST_CELL = C.CELL;
    var im = new Image();
    im.src = C.src;
    castImg = im;
  }());
  /* Ear pose is a STATE, never a clock: RG-C5 forbids a celebration that varies
   * with value, and a looping ear would also be the 38 Hz problem again. */
  var CAST_DANGER_TILES = 5;
  /* render() parks the frame's state here so the cast draws, which are reached
   * through several call depths, can read the player position without threading
   * a parameter through code the QA harness pins by signature. */
  var S_CAST = null;
  function castPose(s, col, row, isPlayer) {
    if (!castImg || !castImg.complete || !castImg.naturalWidth) return -1;
    if (isPlayer) return s.justAte ? 3 : 0;          // PLAYFUL when eating, else UP
    var p = s.player;
    if (p && Math.abs(col - p.col) + Math.abs(row - p.row) <= CAST_DANGER_TILES) return 1;  // FLAT
    return ((col + row) & 1) ? 2 : 4;                // NEUTRAL / TILT
  }
  /* blit one atlas cell centred on (cx, cy) at h logical px tall. */
  /* ── THE INTEGER SNAP ──────────────────────────────────────────────────────
   * ENTIRELY SEPARATE FROM THE CAMERA. It shares no constant with CAM_Z, it is
   * off by its own switch, and it fixes a different defect. Do not entangle them.
   *
   * WHAT IT FIXES, AND WHAT THE RECORD GOT WRONG. HANDOFF's ranked item 2 says
   * "a 24px sprite draws at ~13px and the pixel art turns to mush". Measured off
   * this very drawImage call with `getTransform()` read at the instant of the
   * call (`_qa-followcam.mjs`, real device emulation):
   *
   *     Pixel 7      412x915 DPR 2.625   66.93 device px   =  2.7888x the atlas
   *     iPhone 14Pro 393x852 DPR 3       72.79 device px   =  3.0328x
   *
   * The cast is UPSCALED ~3x on a phone. `13` is the LOGICAL argument below, and
   * it stopped being a screen size the day the 224x288 backbuffer came out —
   * `setTransform(dscale)` multiplies it by 5.1 to 5.6. NOTHING IS BEING
   * DOWNSAMPLED. And zooming in RAISES dscale, so a follow camera makes the
   * upscale LARGER, not sharper: the camera cannot fix this and never could.
   *
   * The defect is that the upscale is NON-INTEGER. `imageSmoothingEnabled=false`
   * is honoured, so each source pixel gets a run of floor(s) or ceil(s)
   * destination pixels: at 2.7888x a single source column lands 2 px wide in one
   * place and 3 px in another, in the same row. Sharp, but LUMPY — some of the
   * artist's pixels are 50% fatter than their neighbours, and which ones changes
   * with sub-pixel position. That is what reads as "wrong".
   *
   * THE FIX IS TO PICK THE DESTINATION SIZE SO THE RATIO IS A WHOLE NUMBER. The
   * scale is read LIVE off the context rather than recomputed from dscale x povS,
   * because the transform in force is the ground truth and a re-derivation can
   * drift from it (it is a different number inside `standOn`'s ctx.scale, and a
   * different one again under the camera). Only the SCALE has to be integral —
   * the origin does not: a half-open destination interval of length N contains
   * exactly N pixel centres wherever it starts, so a fractional origin shifts the
   * sprite by under a pixel and leaves every run exactly N wide.
   *
   * IT SHIPS ON, AND ONLY WHERE IT WINS — Tim's call, 17 Aug, off the measured
   * table below. The snap is not a boolean about the BUILD, it is a question
   * asked of the SURFACE, and the answer differs by surface:
   *
   *     Pixel 7        66.93 -> 72.00   3x   +7.6%   SNAP
   *     iPhone 14 Pro  72.79 -> 72.00   3x   -1.1%   SNAP
   *     iPhone SE      41.00 -> 48.00   2x  +17.1%   SNAP
   *     desktop 1440   27.67    1.15x       -13.3%   SKIP
   *     desktop 1920   33.21    1.38x       -27.7%   SKIP
   *
   * 1x IS THE ONE ANSWER THAT IS ALWAYS WRONG, and that is the whole rule. Every
   * other rung is a small move onto an exact pixel grid; 1x is a COLLAPSE onto
   * the atlas's own 24 px, which throws away everything the surface was giving.
   * It is reached only when 13 x scale / 24 rounds down to 1 — i.e. below 1.5,
   * where the sprite is already so close to native that the snap has nothing
   * left to buy and 13-28% of the figure to spend. So: snap at 2x and above,
   * pass through at 1x.
   *
   * THE CONDITION IS ON THE ACHIEVED SCALE, NOT ON devicePixelRatio, and that is
   * deliberate. DPR is a proxy that happens to correlate today (a DPR-1 board
   * maxes at 524 CSS px, so dscale tops out at 2.594 and desktop lands at 1x at
   * CAM_Z 1) and it stops correlating the moment anything else moves — a zoom, a
   * wider panel, a 1.5x Windows display. Reading the live transform asks the only
   * question that matters: what would this blit actually land on. NOTE that the
   * camera moves this number: povS carries CAM_Z into the transform, so at
   * CAM_Z 1.62 the DPR-1 desktop is no longer at 1x and DOES snap. That is the
   * rule working, not an exception to it — `_qa-followcam.mjs` prints the whole
   * table at every rung so the consequence is on the page rather than in a head. */
  var CAST_SNAP = true;
  /* The lowest integer the snap is allowed to land on. Below this it passes the
   * unsnapped height straight through. See the block above: 1x is a collapse,
   * every other rung is an alignment. */
  var CAST_SNAP_MIN_X = 2;

  /** The live device-px-per-logical-px in force on `x`, or 0 if it cannot be
   *  read. Guarded because the node gate and several probes drive the render
   *  path through a stub context that has no getTransform; those never reach
   *  here anyway (castBlit returns false with no `Image`), but a renderer that
   *  throws inside a QA harness is worse than one that skips an optimisation. */
  function ctxScaleY(x) {
    if (!x || typeof x.getTransform !== 'function') return 0;
    var t = x.getTransform();
    return (t && isFinite(t.d) && t.d > 0) ? t.d : 0;
  }

  /** `h` adjusted so that h x (device scale) is a whole multiple of CAST_CELL —
   *  i.e. every source pixel gets the same number of screen pixels.
   *
   *  THREE WAYS OUT, and each is a passthrough of the ORIGINAL `h` rather than a
   *  clamp, so the unsnapped path is byte-identical wherever the snap declines:
   *    • the scale cannot be read (stub context, node gate)  -> h
   *    • the nearest multiple is below CAST_SNAP_MIN_X       -> h
   *  Only when it lands on 2x or better does it return a snapped height. */
  function castSnapH(x, h) {
    var d = ctxScaleY(x);
    if (!d) return h;
    var n = Math.round(h * d / CAST_CELL);
    if (n < CAST_SNAP_MIN_X) return h;
    return n * CAST_CELL / d;
  }

  function castBlit(rowIdx, pose, cx, cy, h) {
    if (!castImg || !castImg.complete || !castImg.naturalWidth || pose < 0) return false;
    var dh = CAST_SNAP ? castSnapH(ctx, h) : h;
    var sm = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;               // pixel art: never resample soft
    /* FEET STAY ON THE GROUND when the size changes: the anchor is (cx, cy) with
     * the sprite hanging above it, which is the same anchor the unsnapped path
     * uses, so the snap moves the sprite's TOP and never the tile it stands on. */
    ctx.drawImage(castImg, pose * CAST_CELL, rowIdx * CAST_CELL, CAST_CELL, CAST_CELL,
                  cx - dh / 2, cy - dh, dh, dh);
    ctx.imageSmoothingEnabled = sm;
    return true;
  }

  /* ── THE BOARD'S TWO SURFACES, AS TILES ────────────────────────────────────
   *
   * `PAL.floor` and `PAL.wall` were a COLOUR where the reference
   * (characterpacman/'map new.jpg') has cracked basalt and molten flow with
   * cooled-crust islands. A colour is not the art. `js/lavatiles.js` carries the
   * two generated 128px tiles and this is where they land on the board:
   *
   *     TILE-TL-floor  the basalt causeway  -> every PAL.floor fill
   *     TILE-BL-lava   the molten pool      -> every wall TOP FACE
   *
   * NOTHING ELSE CHANGES. The south faces, the contact gradients, the lit rims,
   * the checker, the watermark and the GATE all still paint exactly what they
   * painted — which is why the hot edge on a pool is still there without a lip
   * tile: `PAL.wallLit` strokes it in code, on the north and west edges of every
   * top face, and it is visible in the render Tim approved. The generated lip and
   * rim tiles are deliberately NOT wired (they are pictures of an EDGE, not
   * tiles: any crop either repeats the feature as a rigid lattice or discards
   * the art).
   *
   * THE REPEAT IS TWO CELLS, and that is the one decision here. One tile per
   * cell puts an identical crust blob in every single wall block and the pool
   * reads as wallpaper. Two cells breaks the lattice and is also 1:1 with the
   * device on a Pixel 7 (2 cells = 48.4 CSS = 127 device px), so the tile is
   * never upscaled on the phone the board is judged on.
   *
   * THE SWITCH IS `TEX_ON`, IT DEFAULTS ON, AND OFF IS BYTE-IDENTICAL. Off,
   * `drawBoardTex` returns false on its first line and render() walks the
   * unchanged flat path — the same relationship `CAM_Z === 1` has to the camera,
   * and proved the same way (a bit-identical frame hash, `_qa-lavatex.mjs`).
   *
   * A DATA URI, NOT A LINKED PNG, for the reason js/coinsheet.js and
   * js/castsheet.js are: this game is opened by double-clicking index.html, and
   * under file:// a linked <img> TAINTS the canvas — which would leave the board
   * looking right while every getImageData in the QA suite threw.
   *
   * IT FALLS BACK, IT NEVER HALF-PAINTS. Guarded on `typeof Image` (so every
   * bare-node probe, and validate.mjs, keeps measuring the flat board exactly as
   * before) and on BOTH tiles reporting decoded — a data URI still decodes
   * asynchronously, and a frame with a textured causeway inside a flat pool
   * would be worse than either. */
  var TEX_ON = true;
  var TEX_CELLS = 2;
  /* THE BEAT LAYER — see texRowPat2. 3.7 shares no period with 2 inside 37
   * cells, which is wider than the board, and the phase offset stops the two
   * layers from starting on the same pixel at the board's own corner. */
  var TEX_CELLS2 = 3.7, TEX_PHASE2 = 0.37, TEX_BEAT_A = 0.50;
  var texFloor = null, texLava = null;
  (function () {
    var T = root.SwoobahLavaTiles;
    if (!T || typeof Image === 'undefined') return;
    texFloor = new Image(); texFloor.src = T.floor;
    texLava = new Image(); texLava.src = T.lava;
  })();

  /** Can the textured board be painted THIS frame? Read live, per frame, for the
   *  same reason `coinSheet()` reads `complete && naturalWidth` live: it is the
   *  browser's own answer and there is no second flag to fall out of step. */
  function texReady() {
    if (!TEX_ON || !texFloor || !texLava) return false;
    if (!texFloor.complete || !texFloor.naturalWidth) return false;
    if (!texLava.complete || !texLava.naturalWidth) return false;
    return true;
  }

  /** One tile laid across ROW `row` at a TEX_CELLS-cell repeat, lifted by `dy`.
   *
   *  ANCHORED TO THE BOARD, NOT THE SCREEN. The pattern's transform is built
   *  from the projection itself — its origin is the row's own left edge and its
   *  step is TEX_CELLS columns wide — so the texture is a property of the stone
   *  rather than of where the stone happens to be drawn.
   *
   *  IT IS PER ROW, AND THAT IS A FIX, NOT A REFINEMENT. It used to be ONE
   *  pattern for the whole board, whose step was `povX(1,0) - povX(0,0)` — the
   *  FAR row's column width. That is correct only while povX is affine in the
   *  column INDEPENDENTLY OF DEPTH, which is true at POV_KX = 1 and false at
   *  1.3125: the near row is 1.3125x wider than the far one, so a far-row step
   *  laid across the whole board put the crust down 31.2% too DENSE at the near
   *  edge and slid it ~189 device px against the blocks it belongs to. A
   *  converging quad is not expressible as one affine pattern; a ROW is, because
   *  every point in it is at (very nearly) one depth. Fifty setTransforms, at
   *  bake time, once.
   *
   *  THE RESIDUAL IS THE ROW'S OWN CONVERGENCE and it is named: the row's top
   *  edge is at s(row) and its bottom at s(row+1), and this uses the mid-depth
   *  s(row+0.5) for both. At POV_KX 1.3125 over 50 rows that is 0.60% of a
   *  column width across one row — a quarter of a device pixel. `_qa-extrude.mjs`
   *  measures the convergence of the PAINT against the geometry rather than
   *  taking this sentence's word for it, and its must-fail control is this
   *  function with the old whole-board step put back.
   *
   *  Y IS PER ROW TOO, AND FOR THE SAME REASON. It used to take the step from
   *  `povY(1) - povY(0)` — the FAR row's height — and anchor once at `povY(0)`.
   *  That was correct only while POV_KY is 1, which makes povY linear in the row
   *  index so every row is exactly the same depth; the comment here used to say
   *  so, and say it deliberately. The moment POV_KY leaves 1 the far row is the
   *  SHORTEST on the board, so a far-row step laid down the whole board puts the
   *  crust too dense at the near edge and slides it against the stone it belongs
   *  to — the identical defect the paragraph above describes for x at POV_KX
   *  1.3125, in the other axis.
   *
   *  THE ANCHOR IS THE BOARD, NOT THE SCREEN, AND THAT IS WHAT KEEPS IT FLOWING.
   *  x is anchored at board COLUMN 0 (`povX(0, u)`) with the row's own step;
   *  y is now anchored at board ROW 0 with the row's own step. Solving
   *
   *      povY(row) = translateY + (rowH * n / img.height) * (row / n) * img.height
   *
   *  for translateY gives `povY(row) - rowH * row`: the pattern's phase at this
   *  row is exactly `row / n` tiles, so advancing n rows advances exactly one
   *  tile and the crust runs continuously down the board instead of restarting
   *  at every seam. `n` is allowed to be fractional (TEX_CELLS2 is 3.7), which
   *  is why this is arithmetic and not a modulo.
   *
   *  IT PAINTS AN IDENTICAL FRAME AT POV_KY 1, which is what makes it safe to
   *  land ahead of any camera decision. With a constant pitch P, povY(row) =
   *  povY(0) + P*row, so translateY collapses to povY(0) — the old literal.
   *
   *  MEASURED, NOT ARGUED, and the two claims are not the same claim:
   *    the ARITHMETIC residual is 2.871e-12 px, not zero — povY(row) goes
   *    through the camera transform and rowH*row through a multiply, so they
   *    differ by an ulp or two and "the same number" would be false;
   *    the RENDERED frame is 0 px different — old body vs new body, 1131x1989,
   *    every channel.
   *  `output/pitch/texrow-identity.mjs` is that check. It carries a CONTROL of
   *  two loads of the SAME code because this frame is not reproducible across a
   *  reload: the control differs by 217,789 px on its own. The first version of
   *  that file had no control, read the reload as the treatment, and declared
   *  this fix unsafe.
   *
   *  `dy` is the wall's extrusion: a top face is drawn POV_WALL above its own
   *  footprint, so its texture has to be lifted by the same amount or the pool
   *  would slide against the board it is part of. */
  function texRowPat(x, img, row, dy, cells, phase) {
    var p = x.createPattern(img, 'repeat');
    if (!p || !p.setTransform || typeof DOMMatrix === 'undefined') return null;
    var u = row + 0.5, n = cells || TEX_CELLS, ph = phase || 0;
    var w = (povX(1, u) - povX(0, u)) * n;
    var rowH = povY(row + 1) - povY(row);
    var h = rowH * n;
    var y0 = povY(row) - rowH * row;
    p.setTransform(new DOMMatrix()
      .translateSelf(povX(0, u) + w * ph, y0 + (dy || 0) + h * ph * 1.7)
      .scaleSelf(w / img.width, h / img.height));
    return p;
  }

  /** The SAME tile, twice, at two scales that share no common period — and this
   *  is what actually stops the board reading as wallpaper.
   *
   *  A tile at a 2-cell repeat puts an identical crust blob every 2 cells, which
   *  on a 377 CSS px view is twelve identical stamps across the frame. Every
   *  per-cell fix for that (a tint, a mirror, a phase jump) draws the CELL GRID
   *  while removing the tile grid, which is a worse artefact than the one it
   *  replaces: rock does not come in 8 px squares.
   *
   *  Two incommensurate scales have no such boundary anywhere. 2 cells and 3.7
   *  cells beat against each other with a period of 37 cells — wider than the
   *  whole board — so no stamp is ever repeated inside a frame, and the seam
   *  count is zero because neither layer has a seam. It is one extra fill.
   *
   *  IT IS NOT NOISE AND IT IS NOT RANDOM. Both layers are the same authored
   *  tile at the same board anchor; the board is still deterministic to the bit,
   *  and both still CONVERGE with the geometry because both go through the same
   *  per-row transform. */
  function texRowPat2(x, img, row, dy) {
    return texRowPat(x, img, row, dy, TEX_CELLS2, TEX_PHASE2);
  }

  /** The same tile laid on a wall's SOUTH FACE — a vertical section, not more
   *  ground stood on its end. Same horizontal step as the row's floor (so the
   *  rock is continuous around the lip), one whole tile over the face's height.
   *
   *  The face's two vertical edges are both at depth row+1, so unlike the top
   *  face this quad is a plain rectangle and the pattern lands on it exactly. */
  function texFacePat(x, img, row, tiles) {
    var p = x.createPattern(img, 'repeat');
    if (!p || !p.setTransform || typeof DOMMatrix === 'undefined') return null;
    var u = row + 1, t = tiles || TEX_FACE_TILES;
    var w = (povX(1, u) - povX(0, u)) * TEX_CELLS * (t / TEX_FACE_TILES);
    p.setTransform(new DOMMatrix()
      .translateSelf(povX(0, u) + (tiles ? w * TEX_PHASE2 : 0), povY(u) - POV_WALL_Z)
      .scaleSelf(w / img.width, (POV_WALL_Z * t) / img.height));
    return p;
  }

  /* ── THE HEAT FIELD — WHY THE POOL IS NOT ONE COLOUR ───────────────────────
   *
   * THE PROBLEM IT SOLVES, AS A NUMBER. 724 of 1250 cells are wall, so painting
   * every wall top face as open molten rock puts 55.8-60.4% of the frame at one
   * saturated mid-orange (`output/extrude/lavafrac.mjs`, the loose ruler).
   * Tim's own reference — `characterpacman/map new.jpg`, cropped to its board —
   * measures 22.7% on the SAME ruler. The board was not 95% orange because the
   * tile is wrong; it was 95% orange because a lava field is mostly CRUST and we
   * were painting all of it as pool.
   *
   * WHAT IT IS. A deterministic scalar over the board: 1 is open molten rock, 0
   * is rock that cooled over long enough ago to be black. Two octaves of value
   * noise (one at region scale, one at block scale) times a falloff from the
   * board's outer edge. Nothing in it reads the clock, the balance, the streak
   * or the session — it is a pure function of (col,row) and the constants below,
   * which is what makes it RG-C5 safe by construction and what makes a settled
   * board byte-identical (PROTECT #6).
   *
   * IT DOES FOUR OF TIM'S SIX SCOPE ITEMS AT ONCE, which is why it is one field
   * and not four systems:
   *
   *   VALUE STRUCTURE  most cells are cold, so most of the frame is dark stone
   *   NON-REPEATING    neighbouring cells get different vein variants, so the
   *                    SAME tile art reads differently cell to cell
   *   THE LIGHT        the field IS the light source. Floor spill, wall-top rim,
   *                    the lip chamfer and the ambient dim are all read off it,
   *                    so the light and the thing emitting it cannot disagree
   *   THE PALETTE RAMP white-hot core -> orange -> deep red -> cooled crust is
   *                    the vein ramp, and where a cell sits on it is its heat
   *
   * THE EDGE FALLOFF IS THE VIGNETTE, AND IT IS STRUCTURAL RATHER THAN POST.
   * "Falls off to near-black at the board's outer edges" is not a darkening laid
   * over the frame (that would be scope item 9, which Tim cut) — it is that
   * there is no lava out there to light it. Same picture, honest cause. */
  var HEAT_REGION = 8.5;      // cells across one region of the coarse field
  var HEAT_DETAIL = 5.0;      // cells across one blotch of the fine field
  var HEAT_MIX    = 0.86;     // how much of the field is region rather than blotch
  var HEAT_EDGE   = 3.5;      // cells of cooling inward from the board's rim
  var HEAT_BIAS   = 0.383;     // the field's own centre; above it a cell is hot
  var HEAT_GAIN   = 2.60;     // how hard the field is pushed to its two ends
  /* Integer hash -> [0,1). Math.imul so the multiply stays 32-bit on every
   * engine; a float multiply here would lose the low bits and the field would
   * differ between browsers, which a byte-identical board cannot afford. */
  function heatHash(i, j) {
    var n = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ 0x5f356495;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }
  /** Smooth value noise — bilinear between four hashed lattice points, with the
   *  cubic smoothstep that stops the lattice showing as a grid. */
  function heatNoise(x, y) {
    var i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j;
    var u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    var a = heatHash(i, j), b = heatHash(i + 1, j);
    var c = heatHash(i, j + 1), d = heatHash(i + 1, j + 1);
    var t = a + (b - a) * u;
    return t + ((c + (d - c) * u) - t) * v;
  }
  var heatCache = null;
  /** The heat of cell (c,r), 0..1. Built once for the whole board — it is a
   *  function of the LAYOUT's dimensions and of nothing that changes. */
  function heatAt(c, r) {
    if (!heatCache) {
      heatCache = new Float32Array(COLS * ROWS);
      for (var rr = 0; rr < ROWS; rr++) {
        var ey = Math.min(rr + 0.5, ROWS - 0.5 - rr) / HEAT_EDGE;
        ey = ey >= 1 ? 1 : ey * ey * (3 - 2 * ey);
        for (var cc = 0; cc < COLS; cc++) {
          var ex = Math.min(cc + 0.5, COLS - 0.5 - cc) / HEAT_EDGE;
          ex = ex >= 1 ? 1 : ex * ex * (3 - 2 * ex);
          var n = HEAT_MIX * heatNoise(cc / HEAT_REGION + 3.71, rr / HEAT_REGION + 11.37)
            + (1 - HEAT_MIX) * heatNoise(cc / HEAT_DETAIL + 61.13, rr / HEAT_DETAIL + 17.91);
          var v = (n - HEAT_BIAS) * HEAT_GAIN + 0.5;
          v = v < 0 ? 0 : v > 1 ? 1 : v;
          heatCache[rr * COLS + cc] = v * ex * ey;
        }
      }
    }
    return (c < 0 || c >= COLS || r < 0 || r >= ROWS) ? 0 : heatCache[r * COLS + c];
  }

  /* ── THE TWO MATERIALS ARE ONE TILE ────────────────────────────────────────
   *
   * `texLava` is a photograph of molten rock: bright channels around dark cooled
   * islands. Both materials the board needs are already in it — what was missing
   * is the ability to say HOW MUCH of a given cell is channel.
   *
   * So the tile is re-mapped ONCE, at bake time, into:
   *
   *   texCrust    every pixel pushed down onto a cooled-basalt ramp. The crack
   *               STRUCTURE survives; only its value and saturation leave. This
   *               is what a pool looks like once it has skinned over.
   *   texVein[k]  the channels alone, on a transparent ground, on the hot ramp —
   *               five variants whose only difference is HOW WIDE a channel has
   *               to be to survive. k = 0 keeps only the whitest cores; k = 4
   *               keeps everything the eye would call lava.
   *
   * A cell is then CRUST + the vein variant its heat asks for. Because both come
   * from the same source pixels the two register exactly, so a cell reads as one
   * continuous piece of rock that is more or less crusted over — not as two
   * textures cross-faded.
   *
   * THE NORMALISATION IS READ OFF THE TILE, NOT TYPED. The ramps are indexed by
   * the tile's own luminance normalised between its 2nd and 98th percentile, so
   * re-rolling the tile art does not silently re-tune every threshold below.
   *
   * getImageData IS SAFE HERE and that is not luck: js/lavatiles.js is a DATA
   * URI (see the note above), so the canvas is never tainted. A linked PNG under
   * file:// would throw here and take the whole board down. */
  var TEX_FACE_TILES = 1.0;                  // whole tiles down one wall face
  var TEX_FACE_TILES2 = 1.85;                // its beat layer, incommensurate
  var VEIN_STEPS = 5;
  /* Where a channel has to sit on the tile's own value range to survive, per
   * variant. Tuned against the measured lava fraction, not by eye — see
   * `output/extrude/lavafrac.mjs` and the LAVA IS AN ACCENT check. */
  var VEIN_T = [0.860, 0.700, 0.530, 0.330, 0.100];
  var VEIN_SOFT = 0.075;                     // the channel's own soft shoulder
  var texCrust = null, texVein = null;
  var texDerived = false;

  /** Interpolate a stop table `[[t, r,g,b], ...]` at t. */
  function rampAt(tab, t) {
    var i = 0;
    while (i < tab.length - 2 && t > tab[i + 1][0]) i++;
    var a = tab[i], b = tab[i + 1];
    var f = b[0] === a[0] ? 0 : (t - a[0]) / (b[0] - a[0]);
    f = f < 0 ? 0 : f > 1 ? 1 : f;
    return [a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f, a[3] + (b[3] - a[3]) * f];
  }
  /* COOLED BASALT. Darker than the causeway at its floor and lighter at its
   * peak, so a wall top is a different MATERIAL from the corridor it stands over
   * rather than the same grey at a different height. */
  var CRUST_RAMP = [[0, 26, 19, 18], [0.42, 62, 47, 42], [0.78, 100, 76, 65], [1, 138, 107, 90]];
  /* THE FIRE RAMP — white-hot core, orange, deep red, cooled crust. Its middle
   * two stops ARE `PAL.wall` and `PAL.wallLit`, and its bottom stop is
   * `PAL.wallMass`: the palette did not need new colours, it needed the ones it
   * had put in an order. The top stop is a warm off-white and never #FFFFFF. */
  var FIRE_RAMP = [[0, 122, 45, 18], [0.42, 178, 62, 22], [0.68, 244, 103, 27],
                   [0.87, 255, 196, 107], [1, 255, 233, 192]];

  function texDeriveTiles() {
    if (texDerived) return !!texCrust;
    texDerived = true;
    if (!texLava || !texLava.naturalWidth) { texDerived = false; return false; }
    var w = texLava.naturalWidth, h = texLava.naturalHeight;
    var s0 = surface(w, h);
    if (!s0) return false;
    s0.x.drawImage(texLava, 0, 0);
    var src;
    try { src = s0.x.getImageData(0, 0, w, h); } catch (e) { return false; }
    var d = src.data, n = w * h, i;
    var lum = new Float32Array(n);
    for (i = 0; i < n; i++) {
      lum[i] = (0.2126 * d[i * 4] + 0.7152 * d[i * 4 + 1] + 0.0722 * d[i * 4 + 2]) / 255;
    }
    /* the tile's own 2nd/98th percentile, by histogram — no sort of 16k floats */
    var hist = new Int32Array(256), k;
    for (i = 0; i < n; i++) hist[Math.min(255, (lum[i] * 255) | 0)]++;
    var lo = 0, hi = 255, acc = 0;
    for (k = 0; k < 256; k++) { acc += hist[k]; if (acc >= n * 0.02) { lo = k / 255; break; } }
    acc = 0;
    for (k = 255; k >= 0; k--) { acc += hist[k]; if (acc >= n * 0.02) { hi = k / 255; break; } }
    var span = Math.max(1e-3, hi - lo);

    var cs = surface(w, h);
    if (!cs) return false;
    var cim = cs.x.createImageData(w, h), cd = cim.data;
    var vs = [], vim = [], vd = [];
    for (k = 0; k < VEIN_STEPS; k++) {
      var sv = surface(w, h);
      if (!sv) return false;
      vs.push(sv); vim.push(sv.x.createImageData(w, h)); vd.push(vim[k].data);
    }
    for (i = 0; i < n; i++) {
      var t = (lum[i] - lo) / span;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      var c = rampAt(CRUST_RAMP, t);
      cd[i * 4] = c[0]; cd[i * 4 + 1] = c[1]; cd[i * 4 + 2] = c[2]; cd[i * 4 + 3] = 255;
      var f = rampAt(FIRE_RAMP, t);
      for (k = 0; k < VEIN_STEPS; k++) {
        var a = (t - VEIN_T[k]) / VEIN_SOFT;
        a = a < 0 ? 0 : a > 1 ? 1 : a;
        a = a * a * (3 - 2 * a);
        vd[k][i * 4] = f[0]; vd[k][i * 4 + 1] = f[1]; vd[k][i * 4 + 2] = f[2];
        vd[k][i * 4 + 3] = (a * 255) | 0;
      }
    }
    cs.x.putImageData(cim, 0, 0);
    texCrust = cs.cv;
    texVein = [];
    for (k = 0; k < VEIN_STEPS; k++) { vs[k].x.putImageData(vim[k], 0, 0); texVein.push(vs[k].cv); }
    return true;
  }

  /* ══════════════════════════════════════════════════════════════════════════
   * THE RECESS — the board is ONE SLAB and the lava is CUT INTO IT
   * ══════════════════════════════════════════════════════════════════════════
   *
   * WHAT CHANGED, IN ONE SENTENCE. There are no blocks. The board is a flat
   * slab of near-black cracked basalt, the causeway is its top surface, and the
   * impassable cells are a HOLE in it with molten rock at the bottom.
   *
   * WHY THE OLD BOARD COULD NOT GET THERE. It painted one authored TILE per
   * cell, so every pool was a CELL: a rounded rectangle on an 8 px lattice,
   * repeating on the tile's own 2-cell period. The reference's pools are none of
   * those things — they are large, connected, POURED shapes whose outline
   * wanders across cells and whose edge is a lit lip. No per-cell fill can
   * express an outline that does not respect the cell.
   *
   * SO THE SURFACE IS A FIELD, NOT A TILING. One signed distance field over the
   * whole board, and every pixel of the board is a function of it:
   *
   *     D(p)  = distance in CELLS from the nearest OPEN cell, warped by noise
   *     t(p)  = D(p) - RECESS_M          t >= 0 is lava, t < 0 is stone
   *
   * THE INSET RECESS_M IS THE WHOLE GEOMETRY, and it is SUB-CELL. Eroding the
   * blocked mask by a whole cell leaves 5.12% of the board molten, where a sub-cell
   * m leaves multiples of that — the per-rung field areas are the measured column in
   * output/veins/VEINS.txt PART A, before the crust islands and the edge darkening
   * take them back down. [The "reference's ~22%" that used to close this sentence as
   * a TARGET is retired: it counts the reference's own coins as lava. See the box at
   * RECESS_M's declaration below — the targets are closed, not merely unmet.]
   * It also has to be UNDER half a cell, and that is not a coincidence: this
   * layout runs 1-cell-wide walls, whose greatest distance from open ground is
   * exactly 0.5, so any m >= 0.5 deletes them entirely and a quarter of the maze
   * stops reading as impassable.
   *
   * ⚠⚠ THE NEXT SENTENCE IS STALE AND IT HAS NOW CAUSED THREE SEPARATE ERRORS.
   * READ THIS BOX BEFORE YOU QUOTE ANY VEIN NUMBER FROM ANYWHERE IN THIS FILE.
   *
   * THE VEIN IS NOT 2*(0.5 - RECESS_M). That formula ignores CHAN_WIDEN. Inside a
   * blocked mass the inset is RELAXED — `recessInset(ck) = RECESS_M - CHAN_WIDEN*ck`
   * — and a 1-cell wall is a full channel (measured: ck >= 0.9856 for horizontal
   * thin walls, >= 0.7306 for vertical, output/gated/CKDIST.txt). So:
   *
   *     vein(m) = 2 * (0.5 - (m - CHAN_WIDEN*ck))     ck ~ 1 in a 1-cell wall
   *     worked at m = 0.469:       2 * (0.5 - 0.407) = 0.186 cells DERIVED
   *                                                    0.250 cells MEASURED (warp)
   *     [m = 0.469 IS NO LONGER THE SHIPPED VALUE — see the declaration below. The
   *      worked example is kept because the POINT is the gap between the derived
   *      and the measured column, which exists at every rung. The shipped rung's
   *      own row is in output/veins/VEINS.txt PART A.]
   *
   * WHY IT KEEPS BITING: CHAN_WIDEN's CURRENT VALUE IS ALSO 0.062. So the stale
   * number below looks like it was freshly derived from the constant beside it,
   * and an agent checking "does my formula reproduce the comment?" gets a YES from
   * a coincidence. That is exactly how it caught the third one — a ladder sheet
   * printed 0.010 cells at m = 0.495 where the truth is ~0.134, i.e. it told the
   * reader a vein was dead when it was not.
   *
   * MEASURE IT. `output/face3c/census3c.mjs` counts dead veins directly; there is
   * no reason to derive a number this file can hand you.
   *
   * (Kept, struck, rather than deleted, so a reader who finds the old value quoted
   * elsewhere in the repo can see WHY it disagrees.)
   *   ~~At 0.469 a 1-cell wall keeps a 0.062-cell VEIN of lava down its spine~~
   * — the SPINE OF LAVA is real and it is what the reference does with its thin
   * walls, and what the ROUTE-vs-LAVA gate needs to see. Only the NUMBER is stale.
   *
   * ── THE TRAP, NAMED, BECAUSE IT IS SILENT ─────────────────────────────────
   * D MUST COME FROM A TRUE EUCLIDEAN DISTANCE TRANSFORM. The obvious cheap
   * substitute — the min of a box SDF per blocked cell — SATURATES at half a
   * cell, because a point inside a 1x1 box is never more than 0.5 from that
   * box's own edge. Taking a min over the boxes cannot exceed it either. So at
   * m = 0.469 that version reports 0.00% lava: a board with no lava on it at
   * all, from code that looks correct. Measured both ways:
   *
   *      m        true EDT      min-of-box-SDF
   *     0.300      39.74%           8.14%
   *     0.400      31.41%           3.62%
   *     0.469      27.41%           0.00%          <- the whole pool, deleted
   *
   * `recessEDT` below is the exact Felzenszwalb & Huttenlocher transform, the
   * same algorithm output/tilemock2/metric.mjs measures with.
   *
   * ── WHY THE OUTLINE POURS ─────────────────────────────────────────────────
   * D is warped by two octaves of the board's own value noise before the
   * threshold, so the pool edge wanders 0.3 of a cell either way and no pool has
   * a straight side. The warp is SCALED BY THE LOCAL THICKNESS of the blocked
   * mass, which is the part that matters: a 3-cell island gets the full wander,
   * and a 1-cell wall — whose vein is the NARROWEST on the board — gets
   * none, so the thin veins stay continuous instead of breaking into dashes.
   *   [⚠ THIS LINE READ "whose vein is only 0.062 wide" UNTIL 2026-08-21. It was a
   *    FOURTH live copy of the stale number the box above strikes, sitting 25 lines
   *    below its own warning, and it survived the session-15 sweep that reported all
   *    three fixed. The vein is
   *        vein(m) = 2 * (0.5 - recessInset(ck)),   ck ~ 1 in a 1-cell wall
   *    and the WARP widens it further, so the rendered vein exceeds that derivation.
   *    DO NOT WRITE THE ANSWER HERE AGAIN — the measured per-rung column is
   *    output/veins/VEINS.txt PART A, and output/face3c/census3c.mjs counts dead
   *    veins directly off the rendered board.]
   *
   * ── AND WHY IT IS A RASTER ────────────────────────────────────────────────
   * The surface is drawn ONCE into a board-space raster and projected row by
   * row into the same bake `texBakeBoard` already builds, so it is still
   * bake-once-blit-window and still costs one drawImage a frame. Board space
   * also happens to be the space the pre-registered instrument measures in,
   * which is not the reason for it but is what makes the measurement honest.
   */
  var RECESS_ON   = true;
  var RECESS_M    = 0.420;      // THE INSET, in CELLS. Tim, 2026-08-21. See above; must be < 0.5.
  /* WHY 0.420, AND WHY THE LAVA-FRACTION TARGETS ARE CLOSED. Tim picked it by eye
   * off the dots-off ladder (output/sheets2/SHEET-M-DOTSOFF.png) and the measurement
   * concurs on every axis it has — read the rung's OWN row in output/veins/VEINS.txt,
   * never a number retyped here. The two lava-fraction targets it used to be solved
   * against are RECORDED UNREACHABLE BY CONSTRUCTION and are not to be chased: the
   * "22.0%" reading counts the REFERENCE'S OWN COINS as lava (its own source says so
   * — output/tilemock/refprofile.mjs:96), the dots-out reading needs an m past the
   * 0.5 wall-deletion ceiling, and the census crosses its bound before either is
   * reached. The board being MORE MOLTEN than that number is the accepted OUTCOME,
   * not a defect. More lava also means more route/lava contrast, so legibility
   * improves as the board gets hotter. */
  var RECESS_DFP  = 16;         // distance-field samples per cell
  var RECESS_PPC  = 48;         // surface raster pixels per CELL

  /* the outline's wander */
  var RECESS_W1   = 2.70;       // cells per lobe of the low warp octave
  var RECESS_W2   = 0.95;       // ... and of the high one
  var RECESS_WARP = 0.50;       // cells the edge may move, at full thickness
  var RECESS_WT0  = 0.55;       // local half-thickness where warping starts
  var RECESS_WT1  = 1.10;       // ... and where it is full.
  /* A FLOOR UNDER THE WANDER, AND IT IS NEWLY AFFORDABLE. This used to read
   * "a 1-wide vein (0.5) never warps", and at the time that was correct: the
   * vein was 0.062 of a cell, so any wander at all broke it into dashes. THE
   * CHANNEL PASS CHANGED THE PREMISE — a 1-cell wall now carries [0.212 STALE:
   * that was computed at CHAN_WIDEN 0.075, which is now 0.062. Derived today it is
   * 0.186; MEASURED on the shipped board it is 0.250, because the warp widens it.
   * See the box at RECESS_M's declaration — do not derive this, measure it] of a
   * cell, several times the room, and with none of this wander it renders as a
   * straight-sided ribbon whose width STEPS wherever the thickness field does.
   * That is half of what "uniform vertical bars" was describing; the value was
   * the other half. The floor is small enough that it cannot close a channel:
   * the additive octaves move the edge by at most +-0.036 of a cell against the
   * channel's own molten half-width, so the channel breathes and never pinches
   * shut.
   *   [⚠ THIS READ "a half-width of 0.106, so the channel breathes between 0.070
   *    and 0.142" UNTIL 2026-08-21. 0.106 is a CHAN_WIDEN 0.075-era number and was
   *    stale twice over by then. The half-width is
   *        (0.5 - recessInset(ck)),   ck ~ 1 in a 1-cell wall
   *    and the WARP widens the rendered result beyond it. The measured per-rung
   *    column is output/veins/VEINS.txt PART A. The SAFETY claim — that the floor
   *    cannot close a channel — survives, because it compares a +-0.036 wander
   *    against a half-width that only GREW when RECESS_M fell. Do not retype the
   *    answer here again.] */
  var RECESS_WMIN = 0.030;      // cells the edge may move even in the thinnest mass
  /* ── AND A DOMAIN WARP, WHICH IS WHAT ACTUALLY UNBUILDS THE RECTANGLE ──────
   *
   * Adding noise to the distance moves the contour ALONG ITS OWN NORMAL, so a
   * rectangle stays a rectangle with a wobbly edge — which is exactly what the
   * first build looked like, and exactly the gap that was ranked first. Moving
   * the SAMPLE POINT instead lets the contour travel sideways, so a pool bulges
   * out here and necks in there and its corners stop being corners. It is the
   * difference between a rounded rectangle and something POURED.
   *
   * THE SLACK IS A SAFETY CAP AND IT IS NOT COSMETIC. A domain warp reads the
   * field from somewhere else, so without a bound it can read a deep-inside-the-
   * mass distance while standing on a CAUSEWAY and put lava on a tile the player
   * may walk. The result is clamped to the true field plus RECESS_SLACK, and
   * since RECESS_SLACK < RECESS_M holds (write the inequality, not the pair of
   * numbers — the right-hand side moves) a pixel on open ground can never reach
   * the threshold however the warp is rolled. The maze stays exactly
   * the maze the LAYOUT says it is. */
  var RECESS_WD   = 3.20;       // cells per lobe of the domain warp
  var RECESS_DOM  = 1.50;       // its amplitude, as a multiple of RECESS_WARP
  /* 0.26 IS A MEASURED TRADE, NOT A ROUND NUMBER. The slack is what bounds the
   * wander, so it is also what decides how much lava a convex corner tile can
   * lose — and ROUTE-vs-LAVA, the plan's own readability gate, is priced in it
   * directly: 0.26 -> 8 of 1100 cells misclassifiable, 0.32 -> 33. The extra
   * 0.06 of a cell bought a wander the eye can barely separate and cost four
   * times the error on the one number this pass is judged by. */
  var RECESS_SLACK= 0.26;       // and the cap: lava may never leave its own cell run

  /* THE STONE. Near-black basalt: the reference's own darkest quartile is
   * linear rgb (0.0228, 0.0064, 0.0099) — a desaturated cool maroon-purple, NOT
   * a neutral grey and not black. Authored in LINEAR light because every value
   * operation below (the bevel, the grout, the spill) is a multiply, and a
   * multiply on an sRGB byte is not a multiply on light. */
  var STONE_LIN   = [0.0272, 0.0116, 0.0212];
  var LIGHT_L     = [0.298, -0.955];   // THE FROZEN LIGHT AXIS — tilemock2's
  /* MEASURED, NOT CHOSEN. The first build ran this stone at Ylin 0.0093 and the
   * instrument called it: the reference's stone is 0.0093 / 0.0194 / 0.0379 at
   * d1 / median / d9, so our whole slab was sitting at the reference's DARKEST
   * decile. Every ratio that has the stone in its denominator — the lip's own
   * crossing profile above all — was therefore 2x too large from that alone. */
  var COB_S       = 0.286;      // cobble lattice spacing, in cells
  var COB_JIT     = 0.40;       // how far a site may leave its lattice cell
  var COB_MERGE   = 0.20;       // chance two neighbouring cells are ONE cobble
  var COB_BIG     = 3.40;       // cells per lobe of the slab-size field
  var COB_GROUT   = 0.062;      // grout half-width, cells
  var COB_GROUT_D = 0.60;       // and how far down the grout goes
  /* ── THE THIRD TONE, AND THE LIGHT THAT MAKES THE FIRST TWO MEAN SOMETHING ──
   * COB_CONTACT is the directional part of the grout: the seam at a stone's base
   * is darker on its shaded flank and lighter on its lit one, which is the base
   * shadow the field had none of. At 0 the grout is symmetric again and the
   * board reverts to a mosaic — that is the must-fail control for tone 3.
   * COB_LIT_D0/D1 are where the light stops being the nearest pool and becomes
   * plain 'up', in CELLS of distance into the stone.
   * AMPLITUDES ARE PENDING THE REFERENCE MEASUREMENT (output/stones/) and are
   * set here at the structure's plausible values, not at measured ones. */
  var COB_CONTACT = 0.22;       // directional depth of the base shadow
  var COB_LIT_D0  = 0.10;       // cells: lava-lit until here
  var COB_LIT_D1  = 0.55;       // ... and plain 'up' beyond here
  /* ── TONE 0 — THE BODY'S OWN BASE SHADOW, AND IT IS NOT A SECOND BEVEL ─────
   * WHAT IT IS. A broad darkening across the LOWER BODY of each cobble, on the
   * frozen DOWN axis in board space, in units of the stone's OWN radius — so
   * it is scale-free and a slab and a chip get the same shadow in proportion,
   * not the same shadow in pixels.
   *
   * WHAT IT IS NOT, and both halves matter:
   *   - NOT THE KEY LIGHT. It never turns with the lava. That was measured:
   *     keying the contact term to the local lava light moved the shell
   *     statistic 0.999 -> 1.029, i.e. AWAY from the reference's 0.945, while
   *     the reference itself has per-stone light agreement R 0.253 — no key at
   *     all — and still reads 0.945 on a frozen axis. A shadow that survives
   *     having no key light is AMBIENT OCCLUSION and its direction is DOWN.
   *   - NOT A SEAM. COB_CONTACT modulates the crack; this shades the BODY. The
   *     two are the same physical fact at two scales and they agree on axis by
   *     construction (COB_CONTACT picks its owner by `C.gy[k1] <= C.gy[k2]`,
   *     which is this same DOWN). Neither replaces the other: the seam term was
   *     measured under-powered by ~9x and the grout depth clamps long before it
   *     could carry this, which is why a second, broader term exists at all.
   *   - NOT AN OUTLINE. The whole point is that it must not hug the edge. The
   *     statistic it answers to reads only the outer 2-px ring, so a thin edge
   *     darkening would satisfy the number and reproduce the very defect being
   *     removed. The stops below are chosen to shade the lower THIRD of the
   *     body and are stated here so that narrowing them is visible as a change.
   *
   * THE STOPS, IN RADII. The body runs n = (v - centroid) / radius over about
   * [-1, +1]. D0 0.33 starts the ramp a third of the way down from the centre;
   * D1 1.00 reaches full at the bottom of the body. That is the bottom third of
   * the stone's height, ~0.12 cells of smooth ramp on a p50 stone against the
   * grout's 0.062-cell half-width — four times the seam's scale, which is what
   * "broad, not seam-hugging" means in numbers.
   *
   * WHAT IT ANSWERS TO. `baseMed` in output/stones/stones.mjs `amplitude()` —
   * the shell's down-light / up-light on the frozen axis, reference 0.945. The
   * bar is PREREG-REAUTHOR.txt AMENDMENT 1 B7, |SHELL - 0.945| <= 0.0146, and
   * it was written by another party before this term existed.
   *
   * HOW 1.4994 WAS ARRIVED AT, AND IT WAS NEVER NUDGED. §D's named remedy for
   * the tripped guard G1 moved COB_BEV 0.30 -> 0.18 (see that constant below),
   * and §D requires A* to be re-solved after it moves, so the whole of §C was
   * run again from the beginning on the remedied build. One absurd probe first
   * (A = 2 -> SHELL 0.9301, against 0.9955 at A = 0) to show the mechanism
   * still drives the statistic on the new shader; then the two amplitudes
   * DECLARED IN ADVANCE from that chord (BASEGRAD-PREDECLARED.txt round 2:
   * a1 0.60, a2 1.20 — the same pair, because the same rule applied to a chord
   * that barely moved returns the same numbers); then the straight line through
   * the three measured points,
   *        SHELL(A) = 1.00125 - 0.03752 A     (0.9955 / 0.9902 / 0.9505)
   * solved at 0.945; then ONE confirming run, which read 0.9343 — in band on
   * the first attempt, so the single further solve the amendment allows for a
   * non-linearity was not needed and not used.
   *
   * WHICH BUILD THAT SOLVE RAN AGAINST IS RECORDED, NOT ASSERTED. Round 1's
   * BASEGRAD-SOLVE.txt was taken off a build that had no encoder floor and a
   * different COB_AO_A, and an auditor reading it would have concluded the job
   * failed its own must-fail control. `solve` mode now reads js/game.js back
   * OVER THE WIRE from the server it is measuring and prints its sha256 and
   * every COB_* constant into the artefact. The recorded solve is the shipped
   * solve because the record says which bytes it served.
   *
   * VIEW.RECESS.baseAO(0) is its must-fail control, one variable in one
   * process: it returns the shell to 0.9955 on the measurement path this solve
   * ran on, and to 1.0079 on the second path (see COB_BEV below). Against the
   * published 1.018 those are |0.0225| and |0.0101| — clause (ii)'s 0.0146
   * tolerance falls BETWEEN them, so that clause's verdict is a property of
   * which instrument path measured it. Clause (i) — the treatment-off board
   * must FAIL B7's band — holds on both, with room. */
  var COB_AO_A    = 1.4994;     // amplitude — SOLVED, see above. Never nudged.
  var COB_AO_D0   = 0.33;       // radii: the ramp starts here, below the centre
  var COB_AO_D1   = 1.00;       // ... and is full at the bottom of the body
  var COB_VAR     = 0.30;       // per-cobble value jitter
  /* 0.30 -> 0.18 IS GUARD G1's NAMED REMEDY, APPLIED. The base shadow added
   * above is nearly collinear with the frozen light axis, so it inflates the
   * per-stone lit/shadow ratio this bevel carries and trips AMENDMENT 1 §D's
   * |G1 - 1.046| > 0.070. §D names the fix in its own words: "lower COB_BEV and
   * re-solve A*". Both halves were done, in that order, and A* above is the
   * root of a fit re-run on THIS bevel and not carried over from the old one.
   *
   * WHAT IT BUYS, at the solved amplitude, on both measurement paths:
   *     COB_BEV 0.30   G1 1.1604 (path 1) · 1.1273 (path 2)   TRIPPED, both
   *     COB_BEV 0.18   G1 1.1158 (path 1) · 1.0959 (path 2)   inside, both
   * On path 1 that is |G1 - 1.046| = 0.0698 against a 0.070 trip-wire — inside
   * by 0.0002, which is NOT a margin. It is quoted as "inside" only because the
   * trip-wire is a stated number; nobody should read it as headroom.
   *
   * WHY ROUND 1 DECLINED THIS AND WHY THAT IS NOW SUPERSEDED. Round 1 read
   * SHELL(0) = 1.0135 at bevel 0.30 and 0.9955 at bevel 0.18 and concluded the
   * bevel drags the must-fail control's clause (ii) out of tolerance. Those two
   * numbers are from DIFFERENT MEASUREMENT PATHS, not from one path at two
   * bevels. Measured within one path, three loads each, bit-identical:
   *     path 1 (probe/solve, the main page)    0.30 -> 1.0104   0.18 -> 0.9955
   *     path 2 (mut, a secondary page)         0.30 -> 1.0135   0.18 -> 1.0079
   * The bevel moves SHELL(0) by 0.0056 on path 2; the PATH moves it by 0.0124
   * at the same bevel. The path term is larger than the effect round 1
   * attributed to the bevel, and larger than half of clause (ii)'s own
   * tolerance. Its cause is NOT established: the projection ladder, the ROI and
   * the amplitude are bit-identical across the two paths, and grabRef was ruled
   * out (the base shot and a probe row at the same amplitude either side of it
   * agree on every field). That is an open instrument finding, recorded here
   * because a verdict quoted without its path is not a verdict. */
  var COB_BEV     = 0.18;       // per-cobble shading along LIGHT_L — GAP 1
  var COB_GRAIN   = 0.10;       // fine grain inside a cobble

  /* ── JOB 3 — THE MOLTEN SEAM, AND IT IS A COLOUR EVENT ─────────────────────
   *
   * WHAT THE MEASUREMENT SAID, AND IT IS NOT WHAT THE BRIEF SAID.
   * output/cracks/CRACKS.txt measured both boards on one instrument:
   *
   *     crack peak / adjacent stone     REFERENCE 1.901    OURS 2.450
   *     crack warmth / adjacent stone   REFERENCE 1.888    OURS 0.972
   *     ...on long seams (>= 10 px)     REFERENCE 4.178    OURS 1.611
   *     glowing share of seam length    REFERENCE 0.652    OURS 0.419
   *
   * OURS IS ALREADY BRIGHTER. What our seams are not is WARMER than the stone
   * they run through: 0.972 is indistinguishable from 1. Two thirds of what the
   * ridge detector finds on our board is COB_BEV — a colourless highlight on a
   * cobble crown (C-FLAT: switching every per-stone term off drops the
   * bright-ridge density only to 0.726x). A bevel highlight and a molten seam
   * are the same LUMINANCE event and a completely different COLOUR event.
   *
   * AND THERE IS NO DISTANCE-TO-LAVA AXIS. rho(distance-to-lava, crack
   * luminance) = 0.0015 at p 0.965 over 1188 reference segments, and the five
   * robustness arms split 2 positive / 1 negative / 2 null. An axis whose arms
   * disagree in SIGN is not an axis. The term below is therefore CONSTANT along
   * the seam and reads no distance field. It is added at the very END of the
   * stone branch, AFTER the trough, precisely so that the trough — which IS a
   * distance-to-lava function — cannot modulate it back into one.
   *
   * WHAT THE TERM IS. A molten seam EMITS, and what it emits is the board's own
   * lava light. `LIGHT_LIN` is #f4671b, whose linear r/b is 98.5 against the
   * stone's 1.28, so a small emission moves the seam's colour a long way and
   * its luminance only a little. It is expressed as a MULTIPLE OF THE STONE'S
   * OWN LUMINANCE, which is the exact form SPILL_A already uses — so the seam's
   * measured contrast against its own flanks is the same wherever it runs, and
   * a seam through a shaded stone cannot blow out to white.
   *
   * HOW 1.4523 WAS ARRIVED AT, AND THE FIRST ANSWER WAS WRONG FOR A REASON THAT
   * IS WORTH MORE THAN THE NUMBER. The full record is CRACKS-PREDECLARED.txt
   * (written before any probe was rendered) and CRACKS-SOLVE.txt.
   *
   *   THE PREDICTION, from this file's own constants and nothing else: the
   *   warmth statistic is linear r/b at the ridge over linear r/b at its flanks,
   *   the flank measures 1.750, and one unit of emission carries r/b 98.5, so
   *       r/b(seam) = (1.750 B + 0.8963 e) / (B + 0.0091 e)
   *   which reaches 1.888 at A = 0.698 — and the SAME A puts the seam at 1.70x
   *   its flanks' luminance against the reference's own measured 1.901. One
   *   emission explaining both of the reference's headline numbers is what made
   *   this look like a mechanism rather than a knob.
   *
   *   IT MEASURED 0.9859. The two DECLARED probes and the anchor came back
   *   NON-MONOTONE — 0.9720 at A = 0, 0.9231 at 0.35, 0.9859 at 0.70 — the
   *   straight line through them had R^2 0.0444 and a slope 65x below the
   *   prediction, and its solve of A* = 47.07 confirmed at 17.95. The colour
   *   arithmetic was never wrong: at A = 12 it predicted 12.4 against a measured
   *   12.38. WHAT IT WAS WRONG ABOUT IS WHICH PIXELS THE STATISTIC IS MADE OF.
   *
   *   A seam pixel sits at Ynog x (1 - gd), and gd is COB_GROUT_D 0.60 +/-
   *   COB_CONTACT, so the median seam starts at 0.40 of the cobble beside it. It
   *   only enters the detector's BRIGHT population once (0.40 + A) clears
   *   K.RATIO_MIN 1.20 — i.e. A >= 0.80. BOTH DECLARED AMPLITUDES WERE BELOW
   *   THAT. Under the threshold the emission takes the seam out of the DARK
   *   population without putting it in the bright one, and the only thing it
   *   does to B-C1 is warm the FLANK WINDOWS of the pre-existing COB_BEV crown
   *   ridges, which pushes their warmth DOWN. A molten seam has to climb out of
   *   its own grout shadow before an instrument will call it a crack.
   *
   *   THE ONE FURTHER SOLVE, form stated before it was rendered: a straight line
   *   in log(warmR) against log(A) through the two measured points that BRACKET
   *   1.888 — 0.70 (0.9859) and 12 (12.3775). An interpolation, not the 67x
   *   extrapolation that failed. A* = 1.4523, and it read 1.9630 in a band of
   *   [1.7048, 2.0712]. An independent route that shares none of that
   *   arithmetic — set the seam's own luminance ratio to the reference's 1.901,
   *   giving A = 1.901 - 0.40 = 1.501 — lands 3.3% away.
   *
   * NOT EVERY SEAM GLOWS — 0.652 IS THE REFERENCE'S SHARE, NOT 1.00. Which
   * seams are molten is a pure function of the SEAM'S OWN IDENTITY (the
   * unordered pair of cobble roots it separates), so it is stable across every
   * bake and every page load. That is a gate requirement, not tidiness: the
   * settled-board byte-identity checks break outright if one board bakes two
   * different dark-seam sets. It is also orthogonal to the maze by
   * construction — the cobble lattice is seeded on the board's own geometry and
   * has never heard of a corridor — so a player cannot read the safe path off
   * which seams glow. Both properties are measured, not asserted. */
  var CRACK_A     = 1.4523;     // the seam's emission, in the stone's own luminance
                                // SOLVED, see above. Never nudged toward a pass.
  var CRACK_LIT   = 0.667;      // the share of seams that are molten (B-C4's third)

  /* THE SPILL AND THE LIP. Every number here is in CELLS and every one of them
   * is the reference's own, converted at its 50 px per tile:
   *
   *   the spill curve  3.36 / 1.99 / 1.50 / 1.30 / 1.20 / 1.14 / 1.09 at 1,3,
   *                    5,7,9,11,13 px  ->  1 + 2.18 exp(-d / 3.80 px)
   *   the crossings    FAR peak 2.29 · NEAR peak 1.60 · LEFT 1.94 · RIGHT 1.90
   *                    NEAR trough 0.74 at -4 px · LEFT 0.85 · RIGHT 0.80 · FAR none
   *
   * THE ASYMMETRY IS THE RECESS ITSELF and it is why the lip is not a stroke.
   * A hole lit from inside shows you its FAR wall — the wall on the pool's north
   * edge faces the camera and catches the light, which is the 2.29 — and hides
   * its NEAR wall behind the lip, which is why the south edge only reaches 1.60
   * and carries a shadow band behind it instead. A symmetric glow round every
   * pool is a sticker; this is a hole. */
  /* SPILL_A AND SPILL_L ARE A FIT, and the thing they are fitted to is the
   * REFERENCE'S OWN BAND CURVE — 1.99 / 1.50 / 1.30 / 1.20 / 1.14 / 1.09 at
   * 3 / 5 / 7 / 9 / 11 / 13 px. Two points (3, 1.989) and (11, 1.140) fix both:
   *
   *     0.989 / 0.140 = exp(8 / lambda)  ->  lambda = 4.09 px = 0.0818 cells
   *     A = 0.989 / exp(-3 / 4.09)       ->  A      = 2.06
   *
   * and the fit then predicts 1.61 / 1.37 / 1.09 at 5 / 7 / 13 against the
   * reference's 1.50 / 1.30 / 1.09. It also predicts S_Y — the pre-registered
   * gap-3 statistic — at 1.74 against the reference's own 1.7385, which is the
   * check that the fit is of the right shape and not just of the right size. */
  var SPILL_A     = 1.80;       // the near-lava lift, in the stone's own luminance
  var SPILL_L     = 0.0818;     // its e-folding distance in CELLS (4.09 px)
  var SPILL_TILT  = 0.30;       // the FAR wall is lit and the NEAR wall is hidden
  var CONTACT_A   = 0.30;       // the lit recess wall, at the very edge
  var CONTACT_L   = 0.036;      // its width, cells (1.5 px)
  var CONTACT_TILT= 0.42;       // and the same asymmetry, sharper
  /* CUT FROM 0.46, WHICH INVERTED THE WHOLE SPILL. At 0.46 the shadow band took
   * the stone 2-16 px from a pool DOWN to 0.55 of the stone further away, so the
   * board's near-lava stone was darker than its far stone and S_Y read 0.98 —
   * the reference's own 4-6 px band is 1.50. The band is real (the reference's
   * NEAR crossing dips to 0.74) but it is a shallow directional trough, not a
   * moat. */
  var TROUGH_A    = 0.62;       // the shadow band behind the near lip
  var TROUGH_D    = 0.105;      // its centre, cells from the edge
  var TROUGH_L    = 0.048;      // its width
  /* ── WHICH CLASS OF EDGE CARRIES THE TROUGH IS A SIGN, NOT A TUNING VALUE ──
   *
   * `uy` points TOWARD the lava. On a CAMERA-FACING edge — stone above, pool
   * below — uy = +1; on a FAR edge uy = -1. The RECESS form below the switch
   * (`0.42 - 0.58 * uy`) therefore hands the FULL trough to the FAR class and
   * clamps the camera-facing class to ZERO. That is right for a hole cut into a
   * slab, where the near lip hides its own unlit wall and the far wall is lit;
   * it is wrong for a slab STANDING IN A SEA, where the camera-facing edge is
   * the one that owns a wall and the far edge has nothing behind it at all.
   *
   * MEASURED, both subjects, one instrument (output/dropface/DROPFACE.txt 1):
   *   the REFERENCE  camera-facing trough 0.199 · far 0.048 · ratio 4.13x
   *   OURS, shipped                 0.136 · far 0.224 · ratio 0.61x
   * The board's only dark edge band sat on the class that structurally cannot
   * carry a wall. The face fixes the NUMERATOR of that ratio; this sign is the
   * DENOMINATOR, and the two were landed and measured SEPARATELY —
   * output/face3c/FACE3C.txt, states S0 / S1 / S2. */
  /* ⭐ SHIPPED 2026-08-21 ON TIM'S EYE VERDICT, AND IT LANDED ALONE.
   *
   * "S0F is visibly the best far-row state — veins intact, inversion corrected
   * 0.61x -> 1.53x, census better than shipped, one word." (Tim, from
   * output/sheets/SHEET-FACE.png)
   *
   * IT SHIPS WITHOUT THE FACE, AND THAT IS THE WHOLE POINT OF HOW IT WAS
   * MEASURED. The face and this sign were built in the same round and measured
   * as FOUR SEPARATE STATES — S0 shipped, S1 face, S2 face+sign, S0f sign alone.
   * The ratio crosses 1.0 on the FACE alone (0.61x -> 1.30x), so "the face fixed
   * the inversion" would have been LITERALLY TRUE and still the wrong entry: the
   * sign alone crosses it further (1.53x), for one line, with no cost. Only the
   * pre-registered decomposition could tell those two apart, and the face went
   * on to be blocked by its own bar for eating 46 of 46 horizontal lava veins.
   *
   * WHAT IT COSTS, MEASURED (output/face3c/FACE3C.txt, S0 vs S0f):
   *   camera-facing trough  0.136 -> 0.181   against the reference's 0.199
   *   far trough            0.224 -> 0.119   against the reference's 0.048
   *   ratio                 0.61x -> 1.53x   against the reference's 4.13x
   *   ROUTE-vs-LAVA         13 -> 9 of 1150  BETTER than the board it replaced
   *   veins dead            2/46 H, 1/201 V  UNCHANGED
   * It is a whisker of edge shading in pixel terms — mean delta 0.41, max 31 —
   * and it moves the one ratio three art rounds could not move.
   *
   * THE RESIDUAL, NAMED: 1.53x is not 4.13x, and the far trough stops at 0.119
   * rather than the reference's 0.048. That remainder is OUR COBBLE CONTRAST,
   * not this sign; no value of this switch reaches it. Do not chase it here. */
  var TROUGH_FACING = true;     // true = the DROP sign. SHIPPED. See above.
  /* ══════════════════════════════════════════════════════════════════════════
   * THE DROP FACE — THE WALL THE SLAB STANDS ON
   * ══════════════════════════════════════════════════════════════════════════
   *
   * WHAT IT IS. Not another band in the lip stack: a band is stone shaded near
   * a boundary, and this is STONE PAINTED OVER PIXELS THE FIELD CALLS LAVA. In
   * the raster's own terms it is a second threshold on the same field —
   *     stone   t <  0
   *     FACE    t >= 0  AND the nearest t = 0 crossing UP the column is
   *                     within H of this pixel
   *     lava    otherwise
   * so a face appears on exactly the edges that can own one (stone above, pool
   * below = camera-facing) and nowhere else, with no class test written down.
   *
   * ── THE ONE LINE THAT WOULD SILENTLY REPEAT AN OLD DEFECT ─────────────────
   * `lipComp` is the flat row's pitch over this row's; `lipW = 1 + (lipComp-1)
   * * uy*uy` weights it by how much of a BAND lies in the squashed axis. A FACE
   * LIES ENTIRELY IN THE SQUASHED AXIS BY CONSTRUCTION — it is a vertical screen
   * extent and nothing else — so it takes the FULL row factor and never the
   * uy-weighted one. The recess lip shipped exactly that defect once (session
   * 13, `6b73f82`: the lip's FAR/NEAR arms stepped in the HORIZONTAL cell size).
   *     H_row = FACE_K * bandWidth(row) * lipComp        NOT * lipW
   *
   * ⚠ AND `FACE_COMP` IS AN ARM, BECAUSE THE INHERITED SPEC IS AMBIGUOUS ABOUT
   * WHICH SPACE `bandWidth(row)` IS IN. In BOARD cells the band width is a
   * constant of the layout and the lipComp factor makes the face's SCREEN height
   * constant with depth; the mock's own coupling arithmetic
   * (output/dropface/DROPMOCK.txt:79-86) took H from a band half-width measured
   * in the RENDER, where the same quantity already carries the row's pitch. The
   * two readings differ by lipComp and by nothing else. Shipped ON per the
   * pre-registered line; `VIEW.RECESS.faceComp(false)` is the other reading, and
   * both are measured in output/face3c/FACE3C.txt rather than argued.
   *
   * ── THE BAND WIDTH IS THE MOCK'S OWN, PORTED ──────────────────────────────
   * `bandCoord` (output/cracks/crackdet.mjs:350) defines it as 2 x hb, where hb
   * is the distance-to-lava AT THE BAND'S OWN RIDGE. Ported here as: a true EDT
   * of the pool mask (`recessLavaDT`, the same Felzenszwalb transform the field
   * itself uses), and the running MAXIMUM of it down each raster column over the
   * stone run that ends at the crossing. For a strip that maximum IS the ridge
   * value, and unlike the run's LENGTH it does not blow up where a corridor runs
   * away up the column past a junction.
   *
   * ── THE PROFILE IS MEASURED, NOT STYLED ───────────────────────────────────
   * DROPMOCK.txt:110-128, which is DROPFACE.txt A5 split into the two things
   * that make it: a WALL whose own value runs FACE_BODY of the top surface and
   * recovers to it over the top FACE_CROWN..1 of its height, and the BOARD'S OWN
   * LAVA LIGHT delivered underneath it in the amount the reference's luminance
   * profile calls for. u = 0 at the foot (in the lava), u = 1 at the crown.
   * Nothing here was tuned to warmth, so the warmth the foot comes out at is a
   * test of the mechanism and not a fit: mock 1.458 against the reference's
   * 1.351, ratio of ratios 1.079. */
  /* ══════════════════════════════════════════════════════════════════════════
   * ⚠ THE STOP. BOTH SWITCHES ARE OFF ON DISK AND THAT IS THE ROUND'S RESULT.
   * ══════════════════════════════════════════════════════════════════════════
   * The face is BUILT, WIRED and MEASURED. It is OFF because PREREG-3c B2 has a
   * hard stop on it and the face went straight through it:
   *
   *   ROUTE-vs-LAVA, the plan's own readability gate     bound 40 of 1150
   *     shipped board            13 of 1150  (_qa-recess reads 14)
   *     + the face              168 of 1150   *** 4.2x THE BOUND ***
   *     + the far-trough sign   173 of 1150
   *     the far-trough sign ALONE, no face    9 of 1150   — BETTER than shipped
   *
   *   THE VEIN DOWN EVERY 1-CELL WALL, on the whole-board frame
   *     shipped     2 of 46 horizontal dead ·  1 of 201 vertical dead
   *     + the face 46 of 46 horizontal dead · 25 of 201 vertical dead
   *
   * AND THE SECOND NUMBER EXPLAINS THE FIRST, STRUCTURALLY RATHER THAN BY
   * DEGREE. In a VERTICAL 1-cell wall the vein runs DOWN the screen and a face
   * can only ever cover its top. In a HORIZONTAL 1-cell wall the vein runs
   * ACROSS the screen and the face hangs over the whole of it: at m = 0.469 that
   * band is 2 x (0.5 - 0.407) = 0.186 cells deep and the face over it
   * is 0.458 x 0.814 = 0.373 cells tall, so it is covered TWICE OVER and no
   * amount of care about the profile changes that. Every one of the 46 goes out.
   *
   * ⚠⚠ THAT ARITHMETIC WAS WORKED AT m = 0.469 AND RECESS_M IS NOW 0.420, WHICH
   * DOES NOT MERELY RESTATE IT — IT WEAKENS THE CONCLUSION. The vein DEEPENS as
   * the inset falls, while the face does not grow: derived, the band goes
   * 2 x (0.5 - 0.358) = 0.284 cells against a K 0.367 face of 0.299 cells, so
   * "covered twice over" becomes "covered by 5%". Measured is stronger still —
   * the m 0.420 board's H median vein is 0.375 cells (output/veins/VEINS.txt
   * PART A), which EXCEEDS the face. **SO THE PREMISE THAT THE UNGATED FACE KILLS
   * ALL 46 HORIZONTAL VEINS IS NO LONGER ESTABLISHED AT THE SHIPPED INSET.**
   * It was measured (46 of 46) at 0.469 and has NEVER been measured at 0.420.
   * This is not a licence to switch the gate off — it is an OPEN MEASUREMENT that
   * belongs to the map round, where FACE_ON is re-judged per Tim's 2026-08-21
   * decision. It matters there because the gate is what produces the 29.2%
   * inconsistent coverage he rejected the face's LOOK for; if the ungated face is
   * survivable at this inset, the thing he disliked may not be necessary.
   * DO NOT ASSUME EITHER WAY. MEASURE THE UNGATED FACE AT 0.420 FIRST.
   * K IS TIM'S AND IS NOT A FREE PARAMETER, so the face cannot be shrunk to fit.
   *
   * PREREG-3c B2: "Above 40 of 1150 STOPS THE ROUND — that is a playability
   * change wearing an art solve's clothes and it is TIM'S CALL." So it stopped
   * there, at the switch, rather than at the keyboard: with both flags false the
   * board is BYTE-IDENTICAL to git c2d37de (output/face3c/SMOKE.txt control C1,
   * raw-RGBA SHA-256 04461f849bf5df2f… on both), and one `true` turns each half
   * on. Nothing is lost and nothing was landed that Tim has not seen.
   *
   * ══════════════════════════════════════════════════════════════════════════
   * ⭐ 2026-08-21 — THAT BLOCK IS HISTORY NOW. THE STOP IS LIFTED, AND THE
   *    SWITCH IS STILL false, AND THOSE ARE TWO DIFFERENT STATEMENTS.
   * ══════════════════════════════════════════════════════════════════════════
   * "THE OBVIOUS NEXT MOVE, FLAGGED AND NOT TAKEN" above was: gate the face by
   * `ck` the way the cooled rocks are gated by `room`. Tim took it. It is built,
   * it is THE CHANNEL GATE below, and both bars that stopped the last round now
   * PASS — measured in one run each, the shipped board as its own control:
   *
   *                              ROUTE-vs-LAVA    1-cell veins dead
   *   shipped board (control)       9 of 1150      2 of 46 H · 1 of 201 V
   *   the face UNGATED, K 0.367   153 of 1150     46 of 46 H · 22 of 201 V
   *   THE GATED FACE               36 of 1150      2 of 46 H · 1 of 201 V
   *
   * B1 is not merely passed, it is RESTORED EXACTLY: the gated face kills not
   * one vein the shipped board was not already missing. B2 is passed with four
   * cells of margin. The full record is output/gated/ — SWEEP.txt, SWEEP2.txt,
   * CENSUS2.txt, CKDIST.txt, JOINTA.txt, JOINTB.txt, FRAMES.txt.
   *
   * SO WHY IS `FACE_ON` STILL false? Because passing the bar is permission, not
   * instruction. The census moved 9 -> 36; that is inside the bound and it is
   * still a 4x move in the number that measures whether a player can tell a
   * route from lava, and PREREG-3c called that number TIM'S CALL rather than the
   * maker's. And the face is now PARTIAL by construction — 29.2% of the
   * camera-facing pool edge carries one — which Tim accepted in the abstract and
   * has not yet SEEN. output/gated/FRAME-GATED-dotsoff.png and
   * FOOTPRINT-GATED.png are that picture. ONE `true` HERE TURNS IT ON and
   * nothing else has to move.
   * ══════════════════════════════════════════════════════════════════════════ */
  /* ══════════════════════════════════════════════════════════════════════════
   * ⭐⭐ 2026-08-22 — IT IS ON. TIM TOOK THE CALL THE TWO BLOCKS ABOVE RESERVED
   *     FOR HIM, AND IT IS AN INSTRUCTION AND NOT A DEFAULT.
   * ══════════════════════════════════════════════════════════════════════════
   * "the instruction was MAP + 3D, together. No more frames without the 3D on.
   *  … EVERY frame that reaches me from the map round renders with the FULL 3D
   *  stack: FACE_ON true (gated, K=0.367) … A flat frame is not a deliverable,
   *  it's a dev artefact." — Tim, 2026-08-22, the map round's ordering.
   *
   * SO THE 29.2% PARTIAL COVERAGE AND THE 9 -> 36 CENSUS ARE NOW ACCEPTED COSTS
   * RATHER THAN OPEN QUESTIONS, and the gate stays exactly where CKDIST put it.
   * The one thing that was NOT established when the stop was written — the ⚠⚠
   * block above, "the ungated face at m = 0.420 has never been measured" — was
   * measured before this line was flipped and it is in
   * output/facemat/build/GATES.txt. The gate is KEPT and the numbers say why. */
  var FACE_ON     = true;       // ⭐ Tim, 2026-08-22. See the block immediately above.
  /* ⭐ K IS 0.367 BY EYE VERDICT (Tim, 2026-08-21, the second panel of the mock
   * sheet). THE 0.458 ANCHOR IS NOT DELETED: it is the two-reference MEASURED
   * anchor and it stays here beside the pick, because which one governs is a
   * decision and not an arithmetic. The eye does — this project's own law is
   * that a term entering on an eye verdict exits past one, and its converse is
   * that a measured anchor does not silently outrank a POSTED eye verdict.
   * Every number taken before 2026-08-21 (output/face3c/, output/joint/) was
   * taken at 0.458 and is not comparable to one taken here without saying so. */
  var FACE_K      = 0.367;      // of the LOCAL STONE BAND WIDTH. Tim's eye, LOCKED.
  var FACE_K_ANCH = 0.458;      // the measured two-reference anchor, kept on the record
  var FACE_COMP   = true;       // see the arm above
  /* ══════════════════════════════════════════════════════════════════════════
   * THE CHANNEL GATE — WHY THE FACE IS DRAWN ON POOL EDGES AND NOWHERE ELSE
   * ══════════════════════════════════════════════════════════════════════════
   * ⚠ LOWERING K IS NOT WHAT SAVES THE VEINS, AND THE ARITHMETIC SAYS SO. At
   * m = 0.469 a horizontal 1-cell wall's vein is 2 x (0.5 - 0.407) = 0.186
   * cells deep. The face over it is K x the local band width x lipComp:
   *   [⚠ WORKED AT m = 0.469; RECESS_M IS 0.420 SINCE 2026-08-21 AND THE MARGINS
   *    BELOW SHRINK ACCORDINGLY — see the fuller note at the FACE_ON stop above.
   *    The CONCLUSION of this box (that lowering K is not the remedy) survives,
   *    because it is a statement about K's LEVER, not about the margin's size:
   *    K only scales the face, and the gate is what confines it. The "covered
   *    twice over" MARGIN does not survive. Re-measure before relying on it.]
   *     K 0.458 x 0.814 = 0.373 cells      covered twice over
   *     K 0.367 x 0.814 = 0.299 cells      STILL covered twice over
   * so the 46-of-46 kill at K 0.458 is not a matter of degree and no admissible
   * K removes it. ONLY THE GATE DOES. Anyone reading this file later who sees
   * the veins alive and the height lower must not attribute the first to the
   * second.
   *
   * ── IT IS THE COOLED ROCKS' GATE, IN THE COOLED ROCKS' SHAPE ──────────────
   * js/game.js:4291-4292 already refuses to draw a rock where the molten mass is
   * a channel, and it does it as a SMOOTH RAMP producing a SCALE — `cs` — rather
   * than as a boolean, because the quantity it ramps on varies continuously
   * along a wall and a hard cut in it draws a hard edge that is not in the
   * geometry. `fg` below is the same statement about the same board, on the
   * renderer's own channel measure `ck` (:4118, the one `recessInset` consumes),
   * and it scales the ONE thing a face has that a rock's radius is the analogue
   * of: its HEIGHT. A second idiom for the same job is a second thing to get
   * wrong, so there is not one.
   *
   * ── IT IS FROZEN AT THE CROSSING, WITH FC_bw, AND THAT IS NOT AN OPTIMISATION
   * `ck` is read per pixel and the face descends through ~0.3 of a cell, over
   * which the local mass thickens; a per-pixel gate would therefore make the
   * face's own foot decide where the face ends, which is a second, undeclared
   * height law fighting the first. The gate is a property of the EDGE — "is the
   * mass this wall belongs to a channel?" — so it is sampled once, where the
   * band width is sampled, and held for the whole face. It varies smoothly
   * ACROSS columns because `th` is smoothed (:3723-3743), so the face tapers
   * out along a wall rather than stopping dead in the middle of one.
   *
   * ── THE TWO CONSTANTS ARE A MEASUREMENT, NOT A TASTE (output/gated/CKDIST) ─
   * `ck` at the 2417 crossings the face is cut from, by the three classes
   * census3c.mjs:142 counts veins over, on the shipped board:
   *     THIN-H  n 736   min 0.9856   p05 1.0000   median 1.0000
   *     THIN-V  n 129   min 0.7306   p05 0.9076   median 1.0000
   *     THICK   n 1552  min 0.0000   median 0.2983   p95 0.7097
   * The classes are DISJOINT at the bottom: no thin-wall crossing anywhere on
   * the board reads below 0.7306. So a gate that is fully closed at or before
   * 0.73 kills 100% of both thin classes by construction and not by luck, and
   * every value in [0.02, 0.72] does it. What the choice inside that run buys is
   * COVERAGE — THICK survival runs 0.20 at 0.02 to 0.96 at 0.72 — and what it
   * costs is ROUTE-vs-LAVA, because a face dims a wall cell whether or not the
   * cell had a vein. That trade is swept in output/gated/SWEEP.txt and the pair
   * below is the widest one whose census stays under PREREG B2's bound of 40.
   *
   * ── AND THE VEINS ARE NOT THE BINDING CONSTRAINT. THE CENSUS IS. ──────────
   * Measured over the whole family (output/gated/SWEEP.txt, SWEEP2.txt), with
   * the shipped board measured in the same run as its own control:
   *
   *   arm                          face px   ROUTE-vs-LAVA   deadH   deadV
   *   S0 shipped, no face                0        9 of 1150      2       1
   *   the face UNGATED at K 0.367   188572      153 of 1150     46      22
   *   gate [0.000, 0.200]            46048       33 of 1150      2       1
   *   gate [0.000, 0.300]   SHIPPED  52299       36 of 1150      2       1
   *   gate [0.000, 0.340]            54740       39 of 1150      2       1
   *   gate [0.000, 0.360]            56035       40 of 1150      2       1
   *   gate [0.000, 0.400]            58633       42 of 1150      2       1
   *   gate [0.000, 0.720]            84006       48 of 1150      2       1
   *
   * EVERY GATED ARM RESTORES THE VEINS EXACTLY — 2 H and 1 V dead, which is the
   * shipped board's own baseline and not a smaller number than it. The UNGATED
   * arm at the SAME K still kills 46 of 46 and 22 of 201, which is what makes
   * "the gate is the cause" a measurement and not an attribution. So B1 does not
   * choose the threshold; B2 does, and it bites long before the veins do,
   * exactly as the PREREG warned: a face DIMS A WALL CELL whether or not that
   * cell had a vein to lose.
   *
   * WHY 0.300 AND NOT 0.360. 0.360 reads 40 of 1150 — the bound EXACTLY, on a
   * bar whose two sentences say "under 40" and "above 40 stops", which do not
   * agree about 40 itself. A constant landed on an ambiguity in its own bar is a
   * constant that will be re-argued. 0.300 keeps four cells of margin for 7% of
   * the face, and it is not a number fitted to a bound: it is where the THICK
   * class's own MEDIAN ck sits (0.2983, CKDIST.txt). The face is therefore at
   * full height on the pool-like half of the camera-facing edge and tapers out
   * across the other half.
   *
   * FACE_CK1 IS THE LOAD-BEARING ONE: it is where the face reaches exactly zero,
   * and it is what must stay under 0.7306. FACE_CK0 only sets how long the taper
   * is — and it is 0, not because a taper that long looks best but because it is
   * the widest one available: any NEGATIVE FACE_CK0 scales the face down on POOL
   * EDGES TOO, which is K by another name, and K is Tim's. */
  var FACE_CK0    = 0.000;      // ck at or below which the face is at FULL height
  var FACE_CK1    = 0.300;      // ck at or above which there is NO face at all
  /* ── THE FACE'S SHADING BELONGS IN `flat`, AND THE GATE PROVED IT ─────────
   * `VIEW.RECESS.flat` is "my own shader with the shading terms switched off",
   * and _qa-recess's LIP control compares the treated board's near-lava stone
   * lift against the flat board's. The face is TWO things — a threshold on the
   * field (geometry) and a value profile with a lava lift (shading) — and the
   * first version of it put only the geometry behind a switch. Measured, in one
   * run: _qa-recess printed "1 CONTROL(S) DID NOT GO RED — this probe is blind",
   * because the flat board's near-lava sample now lands on a face that is still
   * carrying its full 4.28x foot lift. That is the file's own named defect,
   * twice over ("a shading term that survives `flat` makes every check that
   * uses `flat` weaker without saying so"), and this constant is the fix.
   * At 0 the wall is the top surface's own value and the foot is unlit; the
   * GEOMETRY is untouched, so the two arms still compare the same board. */
  var FACE_SHADE  = 1;
  var FACE_BODY   = 0.6916;     // the wall's own value, x its top surface's
  var FACE_CROWN  = 0.64;       // above this u the wall recovers to the top level
  /* the lava light down the wall, as a MULTIPLE OF THE WALL'S OWN LUMINANCE —
   * identical in form to SPILL_A / SEAT_A / CRACK_A, deliberately, because a
   * second way of saying "this much lava light" is a second thing to get wrong */
  var FACE_LIFT   = [[0.00, 4.2833], [0.05, 3.1357], [0.10, 1.9600], [0.15, 0.9801],
                     [0.20, 0.6249], [0.30, 0.3091], [0.40, 0.1738], [0.50, 0.0831],
                     [0.60, 0.0288], [0.64, 0.0000], [1.00, 0.0000]];
  function faceLift(u) {
    var i = 0;
    while (i < FACE_LIFT.length - 2 && u > FACE_LIFT[i + 1][0]) i++;
    var a = FACE_LIFT[i], b = FACE_LIFT[i + 1];
    var k = b[0] === a[0] ? 0 : (u - a[0]) / (b[0] - a[0]);
    k = k < 0 ? 0 : k > 1 ? 1 : k;
    return a[1] + (b[1] - a[1]) * k;
  }
  /* the foot profile as a SHAPE — faceLift normalised by its own value at the
   * foot, so it runs 1 at the lava contact and 0 above FACE_CROWN whatever the
   * amplitude is. v2's crack glow rides this and NOT a second ramp, because a
   * second way of saying "how far down the wall am I" is a second thing to get
   * wrong — the same argument SPILL_A / SEAT_A / CRACK_A are all one form for. */
  var FACE_LIFT_0 = FACE_LIFT[0][1];
  function faceFoot(u) { return faceLift(u) / FACE_LIFT_0; }
  /* ══════════════════════════════════════════════════════════════════════════
   * FACE MATERIAL v2 — THE MOLTEN SEAM ON A WALL IS EMISSIVE, AND THE WALL'S
   * OWN DIFFUSE MULTIPLY WAS BEING APPLIED TO IT
   * ══════════════════════════════════════════════════════════════════════════
   * WHAT v1 DID, AND WHY IT IS THE FILE'S OWN NAMED DEFECT SHAPE. A face pixel
   * runs the whole cobble path first, so it arrives carrying `seamW` — JOB 3's
   * molten-seam emission weight — and `Ynog`, the stone's value before the
   * grout took it down. v1 then wrote `Ynog *= wallV`, i.e. it scaled the
   * EMISSION by the wall's DIFFUSE shading factor (FACE_BODY 0.6916 over most
   * of the wall). That is the same sign error :4673-4677 already refuses one
   * paragraph earlier — "a seam would glow in proportion to how deep its own
   * shadow is, which is backwards". A crack full of molten rock is as bright on
   * a wall as on a top surface; how the wall faces the light does not reach it.
   *
   * AND IT IS NOT ONLY WRONG, IT IS THE MEASURED INVERSION'S OWN MECHANISM.
   * output/facemat/FACEMAT.txt:237 reads our dark-seam density face 0.0423 /
   * top 0.0312 = ratio 1.357, against the reference's 0.0316 / 0.0841 = 0.376
   * (FACEMAT.txt:89) — our face is ROUGHER than its top and the reference's is
   * SMOOTHER, the ordering inverted by 3.6x. CRACK_LIT 0.667 of our seams are
   * MOLTEN, i.e. BRIGHT, so on the top surface they are not dark ridges and do
   * not enter that density at all. Dimming them by 0.6916 on the face pushes
   * exactly those seams back down toward the dark-ridge detector's floor, which
   * ADDS to the face's dark-seam count and to nothing else. Undoing the dim
   * therefore moves 1.357 toward 0.376 FROM THE RIGHT SIDE — by taking dark
   * seams off the face — without touching the top surface at all, which is the
   * one lever available that does not collide with the OPEN cobble-scale binary
   * (output/stonescale/, git 4f0035a: "every quantitative arm now reduces to
   * one unclosed binary", and it is Tim's to close, not this round's).
   *
   * ── THE GLOW IS CONCENTRATED LOW, AND THAT IS THE MEASUREMENT'S OWN SHAPE ──
   * FACEMAT.txt:398-408 published PROCEDURAL: NO LATTICE — the reference's face
   * is a FOOT-LIT COBBLED BAND and the round's build note is explicit: "the
   * bright structure that IS on the face is bottom-weighted and dies with
   * height", area fraction by s/h 0.327 / 0.180 / 0.058 / 0.047 / 0.110 against
   * a top surface 0.084, i.e. ABOVE s/h 0.4 THE FACE CARRIES FEWER BRIGHT
   * PIXELS THAN ITS OWN TOP. Tim's eye asks for glowing cracked faces (his law
   * (5), 2026-08-21) and that is what is built; FACE_SEAM_G puts the extra
   * emission ON THE MEASURED PROFILE rather than flat up the wall, so the two
   * agree everywhere they can. No lattice is authored: every seam painted here
   * is the cobble field's OWN seam, carried down the wall exactly as v1 carried
   * it, and CRACK_LIT still decides which of them are molten.
   *
   * ── BOTH TERMS ARE SHADING AND BOTH DIE UNDER `flat` ──────────────────────
   * via FACE_SHADE, the same gate the wall value and the foot light already
   * take (:3331-3343 — a shading term that survives `flat` makes every check
   * that uses `flat` weaker without saying so, and _qa-recess caught exactly
   * that once). The GEOMETRY is untouched by either, so the two arms still
   * compare the same board. */
  var FACE_SEAM_EMIT = true;    // the seam's emission does NOT take `wallV`
  var FACE_SEAM_G    = 3.0;     // extra emission at the foot, x the seam's own,
                                // decaying on faceFoot(). 0 = v1's flat seam.
  /* ── THE LIP IS AUTHORED IN CELLS AND DRAWN IN SCREEN PX, AND UNDER PITCH
   *    THOSE STOPPED BEING PROPORTIONAL ─────────────────────────────────────
   *
   * Every width above is in CELLS, painted into a board-space raster that does
   * not know the camera, and `recessProject` then warps each row to screen. At
   * POV_KY 1 every row warped by the same amount, so a band authored at 0.036
   * cells was the same thickness on screen wherever it sat. At POV_KY 3.4584 it
   * is not: the far row draws at 0.449x the flat row's height and the near row
   * at 1.551x, so the lip THINS exactly where it is already hardest to see.
   *
   * Measured at 377 CSS px, the ridge's excess over the stone plateau at the
   * far row: +50.6% flat, +7.2% pitched. Not a dimmer lip — very nearly no lip.
   *
   * THE COMPENSATION IS ANISOTROPIC, AND THAT IS THE WHOLE POINT. Only the
   * VERTICAL extent is compressed. A boundary whose normal is vertical has its
   * band running across the screen and squashed; a boundary whose normal is
   * horizontal has its band running down the screen, and the y-compression does
   * not touch it. `uy` is already the gradient's vertical component, so
   * `uy * uy` weights the correction by exactly how much of the band is in the
   * squashed axis. Widening isotropically would fatten every east-west edge for
   * a compression it never suffered.
   *
   * IT RESTORES, IT DOES NOT INVENT. The factor is the flat row pitch over this
   * row's pitch, so a fully-compensated lip is the SAME SCREEN TREATMENT AT
   * EVERY DEPTH — which is what an edge treatment is, and which is the flat
   * camera's behaviour that the reference bounds in `_qa-recess` were set
   * against. At POV_KY 1, POV_KYD is 0 and the factor is exactly 1 at every
   * row: this is bit-identical on an unpitched board, by construction.
   *
   * The clamp exists so that raising POV_KY further cannot make the far rows'
   * bands run into each other; it binds at POV_KY above ~4.6. */
  var LIP_COMP_ON  = true;
  var LIP_COMP_MAX = 2.6;
  var LIGHT_LIN   = [0.8963, 0.1329, 0.0091];   // #f4671b, in linear light
  /* The luminance of one unit of that light, so "lift" below is a MULTIPLE OF
   * THE STONE'S OWN LUMINANCE and reads the same as the reference's own
   * profile — rather than an arbitrary amount of red added to a linear buffer.
   * That distinction is the difference between a measured lip and a wash. */
  var LIGHT_Y     = 0.2126 * 0.8963 + 0.7152 * 0.1329 + 0.0722 * 0.0091;

  /* THE LAVA. The ceiling is the REFERENCE'S OWN brightest pixel, #ffe542 at
   * Ylin 0.7769, and nothing here may exceed it — the top ramp stop IS that
   * colour. What the board was short of is not the ceiling, it is the RANGE:
   * deciles 101-139 against the reference's 89-164. So the crust goes darker at
   * the bottom and the caustic cores go white-hot at the top, and only rarely —
   * the reference's own lava is past Ylin 0.59 on 1% of its pixels. */
  /* THE TOP STOP IS 1.7% UNDER THE REFERENCE'S OWN CEILING, DELIBERATELY. At
   * exactly #ffe542 (Ylin 0.7769) the board measured 0.7798 — over the line by
   * 0.4% — and the cause is not the ramp: it is the projection's own resampling,
   * which RINGS at a high-contrast edge and overshoots both ends. The rule is
   * "must not exceed", so the head-room is spent at the source rather than
   * argued about at the measurement. */
  var RECESS_FIRE = [[0.00,  70,  20,  16], [0.20, 132,  36,  18],
                     [0.44, 194,  60,  22], [0.66, 232, 100,  30],
                     [0.85, 255, 168,  58], [1.00, 255, 227,  63]];
  var LAVA_EDGE_L = 0.035;      // the lava's own darkened contact, cells
  var LAVA_EDGE_LO= 0.76;       // solved 18 Aug: 4 of 4 in the reference band
  /* THE RING SITS DEEPER THAN IT DID. At 0.150 cells it landed 7.5 px inside the
   * pool — inside the window the contact ratio takes its PLATEAU from — so it
   * inflated the denominator and read as a bright hoop rather than as the pool's
   * own flow. The reference's brightest band is 12-15 px in and is broad.
   *
   * AND IT WAS STILL THREE TIMES THE REFERENCE'S, WHICH NOBODY HAD MEASURED. The
   * paragraph above set RING_D against the right statistic — "the reference's
   * plateau rises 7% from t=4 to t=13; a fixed ring took ours to 30%" — and then
   * never re-read it after the move. Read now, through the gate's own
   * output/recess/lip.mjs, over the plateau window t=4..14:
   *
   *                     FAR      NEAR     LEFT    RIGHT
   *     reference      + 7.5%   - 2.0%   - 3.1%   + 9.1%
   *     0d68afb        +23.0%   +26.6%   + 5.1%   +12.2%
   *     with the rind  +15.8%   +21.1%   + 2.5%   - 1.2%
   *
   * The rind takes the LEVEL down and most of the SHAPE with it, but what is left
   * on FAR and NEAR is the ring: it is the only term on the board whose strength
   * is a function of depth into the pool, so it is the only thing that can still
   * be tilting the window. So its amplitude comes down to where the statistic the
   * comment above already named puts it, and its wander goes deeper so more of it
   * falls beyond t=14 and stays visible in the pools big enough to hold it. This
   * is the pool's own caustic band, not a lip term — LAVA_EDGE_LO, CONTACT_A and
   * TROUGH_A are untouched by this pass and by the rind. */
  var RING_D      = 0.295;      // the caustic ring that follows the outline
  var RING_L      = 0.120;
  var RING_A      = 0.178;
  var CAUST_S1    = 0.66;       // cells per lobe of the flow
  var CAUST_S2    = 0.27;       // ... and of its detail
  var CAUST_WARP  = 1.30;       // domain warp, so the flow bends instead of blotching
  var CAUST_WS    = 1.90;
  var CAUST_MID   = 0.378;      // the ramp index the pool sits at
  var CAUST_SD    = 0.150;
  var CAUST_RIDGE = 0.46;       // the white-hot cores
  var CAUST_POW   = 8;
  var CRACK_T0    = 0.56;       // local thickness at which a channel becomes a pool
  var CRACK_T1    = 1.05;       // ... and where it is fully a pool

  /* ── THE CHANNEL — a 1-cell wall's lava is a NARROW POOL, not a bright stroke.
   *
   * WHAT WAS HERE BEFORE, AND WHY IT WAS WRONG. This slot used to hold
   * CRACK_A = 0.34, "how much hotter a fissure runs than a pool", justified in
   * the block below by the claim that "the reference does not paint its thin
   * walls as narrow pools either — it paints them as FISSURES: near-white
   * hairlines, brighter than any pool interior on the board." That claim was
   * never measured. It is now, over the reference's own 950x480 ROI at its own
   * 50 px/tile, by binning every lava pixel on its LOCAL HALF-WIDTH — the
   * radius of the largest inscribed disc that covers it, which is the only
   * statistic that can tell a pixel in the middle of a 3 px vein from a pixel
   * 3 px inside a big pool (output/channels/chanstat.mjs):
   *
   *     half-width      0-3    3-5    5-8    8-12   12-18    18+   px
   *     reference med  .1265  .1527  .1492  .1508  .1636   .1700  Ylin
   *
   * THE REFERENCE'S NARROW LAVA IS ITS COOLEST LAVA, monotonically, and the
   * free-standing channels — narrow AND far from any pool, which is the object
   * a 1-cell wall actually is — run at 0.704 of the pool median with 41.2% of
   * their pixels at or below the lava's own p15. They are largely CRUST.
   *
   * The shipped board ran them at 1.692 of the pool median with 11.2% crust and
   * a top decile pinned on the ramp's ceiling — 2.40x the reference's ratio, and
   * clipped, which is exactly why they read as uniform full-brightness bars.
   *
   * WHAT CRACK_A WAS REALLY COMPENSATING FOR IS WIDTH, NOT HEAT. At the shipped
   * inset a 1-cell wall keeps a vein 0.062 of a cell wide — under one pixel of a
   * fifteen-pixel cell at 377 CSS px — so it disappeared into the causeway and
   * ROUTE-vs-LAVA put 51 of 1100 cells on the wrong side of the best brightness
   * threshold. Painting that same hairline WHITE-HOT is a brightness answer to a
   * geometry question, and it buys the gate at the cost of the material: a
   * 3-pixel line has nowhere to put a crust, a hole or a band.
   *
   * SO THE INSET IS RELAXED WHERE THE MASS IS THIN, and the heat handed back.
   * A channel 0.34 of a cell wide can carry the pool's own language at the
   * pool's own value, and it carries MORE energy per cell than the hot hairline
   * did — the gate is bought by area rather than by brightness:
   *
   *     cell mean over ROUTE's own 60% sample box, wall cell
   *       hairline   0.103 x 0.34 (vein) + 0.897 x 0.029 (lit stone) = 0.061
   *       channel    0.603 x 0.14 (vein) + 0.397 x 0.037            = 0.099
   *
   * THE WIDENING IS BOUNDED BY THE MAZE, NOT BY TASTE. The domain warp is
   * clamped to the true field plus RECESS_SLACK, so a pixel on open ground can
   * never read a distance above 0.26 — and the local inset may therefore never
   * go to or below 0.26 without letting lava onto a tile the player may walk.
   * RECESS_M - CHAN_WIDEN keeps a MARGIN over that 0.26, and `recessInset`
   * asserts it rather than trusting it.
   *   [THE ARITHMETIC HERE WAS STALE TOO: it read "= 0.319 keeps 0.059", which is
   *    0.469 - 0.15, i.e. CHAN_WIDEN's value TWO passes ago. Today CHAN_WIDEN is
   *    0.062 (:3456), so it is 0.469 - 0.062 = 0.407, a margin of 0.147 over
   *    RECESS_SLACK's 0.26 — more than twice the headroom the stale line claimed.
   *    THE THIRD OF THREE STALE VEIN/CLAMP NUMBERS IN THIS FILE. They are stale
   *    because each was written as an ARITHMETIC RESULT beside a constant that
   *    later moved. Write the EXPRESSION, not the answer — nothing re-runs a
   *    comment. See the box at RECESS_M's declaration.]
   *   [AND IT WENT STALE AGAIN THE MOMENT IT WAS FIXED — 2026-08-21, RECESS_M moved
   *    to 0.420, so "0.469 - 0.062 = 0.407, a margin of 0.147" is history the day
   *    after it was written. THIS IS THE POINT, not an embarrassment: the bracket
   *    above re-derived an ANSWER where it should have written the INEQUALITY. The
   *    durable statement, true at every m the file can hold:
   *        recessInset(ck) = clamp_lo(RECESS_M - CHAN_WIDEN*ck, RECESS_MIN_M)
   *        RECESS_MIN_M    = RECESS_SLACK + 0.02  >  RECESS_SLACK
   *    so the local inset is ABOVE the slack BY CONSTRUCTION, at any RECESS_M, and
   *    the safety argument does not depend on the margin's size at all. The margin
   *    does shrink as m falls (it is RECESS_M - CHAN_WIDEN - RECESS_SLACK where the
   *    clamp is not biting); whether the clamp bites at the shipped m is MEASURED,
   *    per rung, in output/veins/VEINS.txt PART A's recessInset column. Do not
   *    retype it here.]
   *
   * WHERE THIS CHANGE REACHES, STATED EXACTLY. Every term below is multiplied by
   * ck, so the change is confined to where ck is not 0 — but ck is a ramp on the
   * LOCAL THICKNESS and it is worth writing down what that means rather than
   * claiming "pools are untouched", which is very nearly true and not true:
   *
   *   [⚠ THE inset COLUMN BELOW IS WORKED AT m = 0.469 AND IS THEREFORE HISTORY —
   *    RECESS_M is 0.420 as of 2026-08-21. The ck COLUMN IS NOT: ck is a ramp on
   *    LOCAL THICKNESS and is independent of m, so the SHAPE of this table is the
   *    durable part. To read it at the shipped m, apply the expression, do not read
   *    the last column:  inset = RECESS_M - CHAN_WIDEN*ck.]
   *   a 1-cell wall            thk 0.50   ck 1.000   inset 0.394   the channel
   *   a 1.5-cell mass          thk 0.75   ck 0.647   inset 0.421
   *   a 2-cell wall            thk 1.00   ck 0.029   inset 0.467
   *   a pool's own boundary    thk 0.97   ck 0.072   inset 0.464
   *   a pool 0.2 cells in      thk 1.18   ck 0.000   inset 0.469   untouched
   *
   * So a pool INTERIOR is byte-identical, and a pool's outermost ~0.2 of a cell
   * moves by about 0.005 of a cell — a quarter of a raster pixel — and picks up
   * 7% of the banding. That residue is why the geometric lava area moves by more
   * than the channels alone account for, and it is not swept into the channel
   * total in the report. */
  /* THE WIDTH IS SET BY THE AREA CHECK, NOT BY TASTE, and the two are in direct
   * tension — every cell of channel widened is board area that stops being
   * stone. Every number below is `V.RECESS.lava()` off the shipping field, and
   * 25.00% is the area check's own ceiling, which does not move:
   *
   *   git bd089bb, no channel pass                      21.73%
   *   CHAN_WIDEN 0.150, before the wander and the blur  27.52%
   *   CHAN_WIDEN 0.075, before the wander and the blur  24.51%
   *   CHAN_WIDEN 0.075, shipped field                   24.96%   0.04 of margin
   *   CHAN_WIDEN 0.062, field at m 0.469                24.38%   <- was SHIPPED
   *   [the word SHIPPED was removed here on 2026-08-21: RECESS_M moved to 0.420
   *    and the field is 28.01%. THE LADDER ABOVE IS A CHAN_WIDEN LADDER, so it is
   *    still valid as a comparison AT ITS OWN INSET — only the label was wrong.
   *    "SHIPPED" in a comment is a timestamp in invisible ink: true when written,
   *    silently false afterwards, and it never looks wrong. Cite the artefact.]
   *
   * The wander floor and the thickness blur below cost 0.45 of a point between
   * them, which is why the width is 0.062 and not the 0.075 the first pass
   * landed on: a bar with 0.04 of a point under it has not been cleared, it has
   * been touched.
   *
   * IT IS ALSO WHAT KEEPS THE LIP INSTRUMENT POINTED AT LIPS. output/recess's
   * lipProfile only accepts a crossing with 14 px of pool going inward, so at
   * 50 px/tile a channel wider than 0.28 of a cell starts supplying crossings of
   * its own — and a channel is 9 px of lava with its far wall right behind it,
   * so its "plateau" is not a plateau. Measured: at CHAN_WIDEN 0.15 the lip
   * check went red with 1 of 4 contact ratios in band and its flat control went
   * blind. At 0.062 the channel is 0.186 of a cell and cannot qualify. */
  var CHAN_WIDEN  = 0.062;      // how far the inset relaxes in a full channel, CELLS
  var CHAN_HEAT   = 0.00;       // residual heat of a channel OVER a pool, ramp units
  /* the molten half-width, in cells, at which a cooled rock starts to fit at all
   * and at which it reaches its full pool size. A 2-cell wall sits at 0.32 and
   * carries them fully.
   *   [⚠ THIS READ "A 1-cell wall sits at 0.106 and so carries none" UNTIL
   *    2026-08-21, AND THAT CLAIM IS NOT SAFE AT EITHER INSET. 0.106 is a
   *    CHAN_WIDEN 0.075-era half-width. Derived today: 0.093 at m 0.469 and
   *    0.142 at m 0.420, against CHAN_ROCK0 0.150 — so the stated margin fell
   *    from 0.057 to 0.008 of a cell. MEASURED is past the gate outright: the
   *    m 0.420 board's H median vein is 0.375 cells = 0.1875 half-width, ABOVE
   *    CHAN_ROCK0.
   *      An independent probe on the real blurred thickness field found the
   *    cs > 0.02 gate (see the rock branch below) ALREADY OPEN inside cells
   *    classified as 1-cell walls at BOTH constants — 628 lattice samples at
   *    m 0.469 and 1677 at m 0.420, worst cell (12,13) — with its own must-fail
   *    control able to see the gate open (30090 samples at m 0.30/0.24).
   *      STATED WITH ITS LIMITS, because it is a bound and not a sighting: that
   *    probe used the DFP-lattice thickness rather than the shader's bilinear
   *    sample, and it did NOT model the second gate on t, so IT IS NOT A CLAIM
   *    THAT ROCKS ARE BEING DRAWN IN CHANNELS. It is a claim that this comment's
   *    reassurance is not established. It is PRE-EXISTING and was not caused by
   *    the 0.420 landing. Measure it properly in the map round.] */
  var CHAN_ROCK0  = 0.150;
  var CHAN_ROCK1  = 0.330;
  /* ── AND THE BANDING, WHICH IS THE PART A SHIFT CANNOT BUY ────────────────
   * Cooling the channel to the reference's median still left it too EVEN: the
   * reference's free-standing channels run at CV 0.550 with 41.2% of their
   * pixels at or below the lava's own p15, ours at CV 0.425 and 26.6%. A pure
   * shift cannot fix that — to reach 41.2% by dimming alone the channel would
   * have to go to 0.52 of the pool median, well under the reference's own 0.704,
   * and the board would simply lose its thin walls again.
   *
   * The reference's channel is BIMODAL: molten stretches interrupted by crusted
   * ones. So the term is a ZERO-MEAN modulation along the run rather than more
   * cooling — two octaves, incommensurate, at the scale of a cell, which leaves
   * the median where the heat term put it and moves only the spread. Being
   * zero-mean in ramp units it is also very slightly POSITIVE in luminance (the
   * ramp is convex), so it cannot cost the readability gate. */
  var CHAN_BAND   = 0.115;      // half-swing of the along-run modulation, ramp units
  var CHAN_BS1    = 1.15;       // cells per lobe of its low octave
  var CHAN_BS2    = 0.43;       // ... and of its high one, at half amplitude
  /* ── HOW MUCH ROCK A POOL CARRIES, AND WHY IT IS THE ROCKS THAT CARRY IT ────
   *
   * The reference's dark crust IS NOT LAVA. Sampled with the project's own
   * classifier, a cooled plate in one of its pools fails `isLavaPx` outright —
   * it is basalt, and it is therefore a HOLE in the reference's own lava mask,
   * which is why the reference measures 19-22% pool where the eye sees more.
   * That is the fact the first three builds of the crust skin missed: they tried
   * to paint the crust as DARK LAVA, and dark lava has a floor at Ylin 0.09 (the
   * classifier's) below which it stops being pool at all. A skin bounded there
   * can be measured but it cannot be SEEN as rock, because rock is under it.
   *
   * So the split is: the ROCKS are the crust and they are the picture, the SKIN
   * is the flow structure of what is left and it is the lip number. This lattice
   * therefore goes from 0.72 rocks per square cell to 1.72 — the reference runs
   * 2-4 in the pools it crusts and none at all in the ones it does not, which is
   * what CRUST_CS/CRUST_C0 below reproduce. */
  var CRUST_S     = 0.58;       // cells per cooled-rock lattice cell
  /* GROWN FROM 0.085/0.145, AND THE SPREAD MATTERS MORE THAN THE MEAN. At the
   * old pair every rock in the pool was between 8.5 and 14.5 px across at the
   * reference's own 50 px/tile, which is a uniform sprinkle of identical dots;
   * the reference's rocks run from ~12 px to ~60 px and come in families. */
  var CRUST_R0    = 0.082, CRUST_R1 = 0.245;   // rock radius, cells
  var CRUST_P     = 0.52;       // how many of those lattice cells carry a rock
  var CRUST_WOB   = 0.30;       // how far the outline leaves the circle
  /* A ROCK, NOT A HOLE. This was (0.0150, 0.0052, 0.0072) — Ylin 0.0067, under
   * HALF the causeway's own stone at 0.0156 — painted as a flat fill, so at 15 px
   * it read as a punched void rather than as a plate of cooled basalt. It is now
   * 0.72 of the causeway's value and it is SHADED, on the same frozen light axis
   * every cobble on the board is shaded on. Nothing here approaches #000000 and
   * the darkest pixel a rock can produce is #190c12. */
  var CRUST_LIN   = [0.0250, 0.0107, 0.0195];  // the rock itself
  var CRUST_BEV   = 0.55;       // ... and its own bevel, along LIGHT_L
  var CRUST_CS    = 2.10;       // cells per lobe of the FAMILY field
  var CRUST_C0    = 0.28;       // how empty its emptiest stretch gets
  var CRUST_RIM   = 0.055;      // the lava glowing round it

  /* ── THE CRUST SKIN — WHY THE POOLS READ AS ORANGE SHAPES WITH HOLES IN THEM
   *
   * Tim, on the reference: "the reference carries dark cooled crust INSIDE the
   * pool body so bright liquid reads as breaking through; ours read as filled
   * orange shapes with holes punched in."
   *
   * That is a FIGURE/GROUND claim and it is measurable. output/channels/chanstat
   * §2 component-labels the dark and the bright halves of every pool interior at
   * the interior's OWN q30, so the split is scale-free and cannot be tuned:
   *
   *                        dark blobs   median blob   dark:bright count
   *     reference              48           67 px          1.17
   *     0d68afb                41           95 px          1.37
   *
   * Ours are FEWER and BIGGER — a field with islands on it. The reference's
   * cooled skin is finely divided and its bright is what runs BETWEEN the
   * pieces, which is what "breaking through" means.
   *
   * AND IT IS THE SAME DEFECT AS THE LIP RED, WHICH IS THE PART WORTH WRITING
   * DOWN. The lip gate reads contact / plateau, and the plateau is the pool's own
   * value 3..13 px inside its edge. Measured with output/interiors/lipdump.mjs,
   * through the SAME output/recess/lip.mjs the gate imports:
   *
   *                        t=4     t=14    the climb across the plateau window
   *     reference FAR      8.49     9.13    + 7.5%
   *     reference NEAR     7.10     6.96    - 2.0%
   *     reference LEFT     8.17     7.92    - 3.1%
   *     0d68afb   FAR     10.07    13.11    +30.2%
   *     0d68afb   NEAR    12.99    16.77    +29.1%
   *     0d68afb   LEFT    12.51    14.19    +13.4%
   *
   * THE REFERENCE'S POOL DOES NOT GET BRIGHTER AS YOU GO INTO IT. Ours gains a
   * third. A denominator that climbs is a contact ratio that falls, and that is
   * the 0.655 / 0.600 / 0.637 / 0.609 the gate reports.
   *
   * PROOF THAT THE RED IS NOT IN THE LIP, AND IT IS CHEAP: the FLAT control —
   * `VIEW.RECESS.flat`, which switches the ENTIRE lip off, bevel and spill and
   * contact and trough — reads contact 0.630 / 0.612 / 0.659 / 0.604. The same
   * numbers. Contact cannot be moved from the stone side because contact is
   * lava. It is an interior statistic wearing a lip's name.
   *
   * SO THE RIND IS DEPTH-RAMPED, and that is the one design decision here. Crust
   * forms where the surface is oldest and slowest, which is away from the wall
   * the lava is fed against, and the reference paints it that way — its rims run
   * clean and its rocks sit in the middle. Ramping the skin in across exactly the
   * plateau window therefore does the picture and the number with one term, and
   * because it starts BEYOND the contact pixel the ratio moves by lowering its
   * denominator rather than by lifting its edge. Nothing on the stone side of the
   * boundary is touched by any line below.
   *
   * THE COOLING CANNOT DELETE LAVA, AND THAT IS ENFORCED RATHER THAN HOPED. The
   * fire ramp falls under the classifier's own floor (Ylin 0.09, which the ramp
   * crosses at xv 0.295) well before its bottom, so an unbounded subtraction
   * would quietly turn interior pixels into NON-POOL — deleting lip crossings,
   * shrinking the pool mask and costing ROUTE-vs-LAVA, all silently. The cooling
   * is therefore CLAMPED at CSKIN_FLOOR, which is where that floor sits on the ramp:
   * the skin cools the MOLTEN part of the pool, which is also what a crust does.
   *
   * THE FIRST BUILD OF THIS TERM WAS A GIRAFFE, and the three things that made
   * it one are worth keeping written down, because each is a different mistake:
   *
   *   · the plates were 0.38 of a cell — 19 px at the reference's own scale,
   *     where the reference's vein cells run 40-70 px. Small cells read as a
   *     CRACKLE GLAZE, which is a surface pattern, not a raft of rock.
   *   · the seam was painted HOTTER than the pool (a +0.055 lift). That makes the
   *     network the figure and inverts the very thing being fixed. The seam is
   *     now simply the lava the crust has NOT covered — "breaking through" is an
   *     absence, and painting it as a presence is how a skin becomes a lattice.
   *   · nothing varied at a scale larger than one plate, so every square inch of
   *     every pool was equally crusted. Real crust rafts: crusted stretches and
   *     open molten ones. That is CSKIN_CS/CSKIN_C0, and it is what actually
   *     stopped it looking printed.
   *
   * A WORLEY CELL IS A CONVEX POLYGON and a plate of cooled basalt is not, so the
   * cell field is read through the caustic's own domain warp at CSKIN_W. Warping
   * the SAMPLE rather than the distance is the same trick, and for the same
   * reason, as RECESS_DOM on the pool outline itself.
   *
   * AND THE PLATE'S EDGE IS A THRESHOLD, NOT A RAMP. The second build made the
   * seam a smoothstep over its whole half-width, which is a BLUR: the plates
   * stopped being plates and the pool went back to being a soft field with soft
   * veins in it — 2 of 4 contact ratios, and no crust the eye can name. A cooled
   * raft has an EDGE. So the crack is a width (CSKIN_VEIN, in gap units, which
   * for two seeds is twice the distance from their bisector — so it is the
   * crack's full width in cells) with a narrow soft band on it (CSKIN_SOFT) and
   * a flat interior behind it. Crisp edge, flat plate, molten crack.
   *
   * THE FLOOR IS A CLAMP, AND IT HAD TO BECOME ONE. The first build wrote it as
   * `cool * smoothstep((xv - FLOOR)/KNEE)`, which is not a floor at all: at
   * xv = 0.39 with a knee of 0.10 that smoothstep is 1.0, so the whole 0.29 of
   * cooling was subtracted and the pixel landed at 0.10 — a third of the way
   * UNDER the bound it was advertised as respecting. The second was an honest
   * soft minimum, `cool * room / (room + cool)`, provably above the floor — and
   * it never delivered the cooling: a plate sat at 0.62 of the pool's own value
   * where the reference's sits at a quarter, so the crust could be measured but
   * not SEEN. A cooled raft is FLAT, so the floor is now a plain clamp: the plate
   * cools until it reaches the floor and then stops, which is both what the
   * picture wants and the only form of the three that is trivially provable.
   *
   * AND THE FLOOR IS FLAT, AFTER A DEPTH-GATED ONE WAS BUILT AND MEASURED AND
   * THROWN AWAY. The idea was sound and the measurement killed it, so it is worth
   * a paragraph rather than a silent deletion. The classifier floor exists to
   * protect the POOL MASK — a plate under Ylin 0.09 stops being pool, which
   * deletes lip crossings and shrinks everything downstream — and past 0.30 of a
   * cell there is no lip window left to protect, so the floor was relaxed there
   * and the deep middles were allowed to go to real basalt values. It made the
   * crust darker and it cost far more than it bought (output/interiors/interstat,
   * dark set at the interior's own q30, same ROI):
   *
   *                        interior px   dark/10k   median   largest    d:b
   *     reference               22750      21.10       67    11%       1.17
   *     0d68afb                 24295      11.11      190    21%       1.69
   *     deep floor -0.200        4640      25.86      117    21%       0.71
   *     deep floor -0.105        4952      28.27      114    19%       0.88
   *     flat floor (shipped)    18944      19.53      115    10%       1.85
   *
   * The relaxed floor collapsed the pool interior to a FIFTH of the reference's
   * and overshot its blob density by a third, because a rind that leaves the
   * classifier chops the mask everywhere at once — the pools stop being pools
   * with crust on them and become gravel. The flat floor lands within 8% of the
   * reference on blob density and within a point on the largest blob's share.
   *
   * WHAT IT COSTS, STATED PLAINLY: the d:b column, which is §2's own verdict
   * line, goes the WRONG WAY (1.69 -> 1.85 against the reference's 1.17). Our
   * cooled crust is bounded at Ylin 0.09 because it is LAVA; the reference's is
   * not bounded at all because it is ROCK. Inside that bound the darkest thirty
   * per cent of our interior cannot be made to BE the crust, so the bright stays
   * one connected field. The rocks are the part of this pass that answers that,
   * and they are not in this statistic — the reference's are not either. */
  var CSKIN_S     = 0.95;       // cells per plate of cooled rind
  var CSKIN_JIT   = 0.85;       // how far a plate's seed leaves its lattice cell
  var CSKIN_W     = 0.35;       // how much of the caustic's warp the plates take
  var CSKIN_A     = 0.310;      // how far a plate's middle cools, RAMP UNITS
  var CSKIN_VEIN  = 0.165;      // the molten crack between two plates, cells
  var CSKIN_SOFT  = 0.050;      // ... and how sharply the plate's edge meets it
  var CSKIN_VS    = 2.40;       // cells per lobe of the CRACK-WIDTH field
  /* THE RAMP IS SHORT AND IT SITS WHERE IT DOES FOR A MEASURED REASON. The lip's
   * plateau runs 3..13 px inside the boundary — 0.06 to 0.26 of a cell — and its
   * contact pixel is the FIRST lava pixel, one px in. A rind that fades in across
   * the whole window (0.075 -> 0.265, which the third build used) is only half
   * present where the window is, so it cools the denominator by half of what it
   * looks like it should: measured 0.685 / 0.626 against 0.712 / 0.671 for a
   * WEAKER rind with a shorter ramp. Full by 6 px is what the statistic asks for,
   * and it still leaves the boundary pixel and its resample neighbours clean. */
  /* AND IT KEEPS THICKENING AFTER IT HAS FORMED, which is a second gradient and
   * not the same one. The ramp above decides WHERE there is a rind at all; this
   * decides how heavy it is, and it grows all the way across the plateau window.
   * Both the picture and the number want it: crust is oldest and thickest
   * furthest from the wall the lava is fed against, and the reference's plateau
   * is FLAT (FAR +7.5%, NEAR -2.0%, LEFT -3.1% from t=4 to t=14) where a build
   * with a formed-but-uniform rind still climbed +20% / +23% / +5%. A rind of
   * constant weight lowers the whole plateau and leaves its SHAPE alone, and the
   * contact ratio is a shape. */
  var CSKIN_T0    = 0.055;      // where the rind starts, cells from the pool's edge
  var CSKIN_T1    = 0.125;      // ... and where it is fully formed
  var CSKIN_G     = 1.25;       // how much heavier it gets by CSKIN_TG, as a fraction
  var CSKIN_TG    = 0.400;      // where it has finished thickening, cells
  var CSKIN_MOT   = 0.075;      // the fine speckle on top of it, ramp units
  var CSKIN_MS    = 0.155;      // its scale, cells
  var CSKIN_L0    = 0.360;      // the ramp index below which the flow reads COLD
  var CSKIN_L1    = 0.300;      // ... and how much of the ramp that fades over
  var CSKIN_CS    = 3.10;       // cells per lobe of the CRUSTED-vs-OPEN field
  var CSKIN_C0    = 0.26;       // below this the stretch is open molten lava
  var CSKIN_FLOOR = 0.300;      // the ramp index the classifier's Ylin 0.09 sits at

  /* THE EMBER SEATS — the light a coal throws on the stone it sits on, BAKED.
   * Elongated along the corridor the dot is standing in, so consecutive seats
   * overlap and the run reads as a RIBBON rather than as beads. */
  /* PULLED IN FROM 0.34 / 0.58 / 0.24, and the reason is the instrument rather
   * than taste. The ember seats sit on the CORRIDOR CENTRELINE, which on a
   * 1-tile causeway is 20-25 px from the nearest pool — i.e. squarely inside the
   * "far" band that gap 3 divides BY. A seat as strong as the lava's own spill
   * therefore makes the stone far from the lava as bright as the stone next to
   * it, and S_Y collapses toward 1 no matter what the lip does. Measured: at
   * 0.34 the board read S_Y 1.04 with the spill working perfectly. */
  var SEAT_A      = 0.20;
  var SEAT_LONG   = 0.46;       // cells, along the corridor
  var SEAT_SHORT  = 0.20;       // cells, across it

  /* THE SHIPPED VALUES OF THE FIVE TERMS THE FLAT CONTROL SWITCHES OFF, kept so
   * `VIEW.RECESS.flat(false)` restores exactly what the source says rather than
   * whatever the control left behind. See RECESS.flat. */
  var REC_SHIP = { bev: COB_BEV, spill: SPILL_A, contact: CONTACT_A,
                   trough: TROUGH_A, seat: SEAT_A,
                   long: DOT_LONG, short: DOT_SHORT, ao: COB_AO_A,
                   crack: CRACK_A, crackLit: CRACK_LIT, cobS: COB_S,
                   /* the STONE LADDER's three further axes — see RECESS.cobGrout */
                   cobGrout: COB_GROUT, cobGroutD: COB_GROUT_D, cobMerge: COB_MERGE,
                   faceK: FACE_K, faceShade: FACE_SHADE,
                   faceCk0: FACE_CK0, faceCk1: FACE_CK1,
                   faceSeamG: FACE_SEAM_G, faceSeamEmit: FACE_SEAM_EMIT };
  var recFlat = false;

  /* THE FIRE RAMP, RESOLVED ONCE INTO LINEAR LIGHT. Built lazily as three
   * Float32 tables of RECESS_LUT entries.
   *
   * IT IS A TABLE FOR A MEASURED REASON AND NOT FOR TIDINESS: `rampAt` returns a
   * fresh three-element ARRAY, and the pool is ~780,000 pixels of a 48 px/cell
   * board — so the honest version allocated 780k arrays and called Math.pow
   * 2.3M times inside the one loop that has to finish before the first frame.
   * The table is exact at 1024 steps (the output is 8-bit) and costs one lerp. */
  var RECESS_LUT = 1024;
  var fireR = null, fireG = null, fireB = null;
  function recessFireLUT() {
    if (fireR) return;
    fireR = new Float32Array(RECESS_LUT + 1);
    fireG = new Float32Array(RECESS_LUT + 1);
    fireB = new Float32Array(RECESS_LUT + 1);
    var s2l = function (b) {
      var c = b / 255;
      return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    };
    for (var i = 0; i <= RECESS_LUT; i++) {
      var c = rampAt(RECESS_FIRE, i / RECESS_LUT);
      fireR[i] = s2l(c[0]); fireG[i] = s2l(c[1]); fireB[i] = s2l(c[2]);
    }
  }

  /** Exact squared Euclidean distance transform (Felzenszwalb & Huttenlocher).
   *  Two separable passes of a lower envelope of parabolas, O(n).
   *
   *  IT IS A TRUE EDT AND THAT IS THE POINT — see the trap in THE RECESS above.
   *  Returns distance in SAMPLES; the caller divides by RECESS_DFP for cells. */
  function recessEDT(mask, w, h) {
    var INF = 1e20, n = Math.max(w, h);
    var D = new Float64Array(w * h);
    var f = new Float64Array(n), dd = new Float64Array(n);
    var v = new Int32Array(n), z = new Float64Array(n + 1);
    var i, q, k, s, x, y;
    for (i = 0; i < w * h; i++) D[i] = mask[i] ? 0 : INF;
    /* one 1-D pass over `f`, leaving the result in `dd` */
    function pass(m) {
      k = 0; v[0] = 0; z[0] = -INF; z[1] = INF;
      for (q = 1; q < m; q++) {
        for (;;) {
          s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
          if (s <= z[k]) k--; else break;
        }
        k++; v[k] = q; z[k] = s; z[k + 1] = INF;
      }
      k = 0;
      for (q = 0; q < m; q++) {
        while (z[k + 1] < q) k++;
        dd[q] = (q - v[k]) * (q - v[k]) + f[v[k]];
      }
    }
    for (x = 0; x < w; x++) {
      for (y = 0; y < h; y++) f[y] = D[y * w + x];
      pass(h);
      for (y = 0; y < h; y++) D[y * w + x] = dd[y];
    }
    for (y = 0; y < h; y++) {
      for (x = 0; x < w; x++) f[x] = D[y * w + x];
      pass(w);
      for (x = 0; x < w; x++) D[y * w + x] = Math.sqrt(dd[x]);
    }
    return D;
  }

  function smooth01(t) { return t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t); }

  /** THE LOCAL INSET, in cells, as a function of how much of a CHANNEL this is.
   *
   *  ck = 0 (a pool) returns RECESS_M exactly, so every pool pixel on the board
   *  is byte-identical to the build before the channel pass. ck = 1 (a 1-cell
   *  wall) relaxes it by CHAN_WIDEN.
   *
   *  THE FLOOR IS THE MAZE ITSELF AND IT IS ASSERTED, NOT ASSUMED. The domain
   *  warp is clamped to the true field plus RECESS_SLACK, so the largest
   *  distance a pixel standing on OPEN GROUND can ever report is RECESS_SLACK.
   *  An inset at or below that would put lava on a tile the player may walk —
   *  silently, and only on some rolls of the warp, which is the worst kind of
   *  bug this renderer can have. The clamp below is not reached at the shipped
   *  constants — the condition is RECESS_M - CHAN_WIDEN > RECESS_MIN_M, and it is
   *  MEASURED per rung as the recessInset column of output/veins/VEINS.txt PART A
   *  — and it exists so that moving CHAN_WIDEN *or* RECESS_M can never open the
   *  maze without someone noticing.
   *    [THIS SENTENCE CARRIED "(0.469 - 0.15 = 0.319 against 0.26)" UNTIL
   *     2026-08-21: BOTH operands stale at once — 0.15 was CHAN_WIDEN two passes
   *     ago (it is 0.062) and 0.469 was RECESS_M until Tim moved it to 0.420 — and
   *     the two errors happened to leave a result that still looked safe. A stale
   *     arithmetic line that still reads SAFE is the dangerous kind. Note also
   *     that the clamp CLAMPS, it does not throw: safety comes from
   *     RECESS_MIN_M > RECESS_SLACK holding by construction, not from the assert
   *     this comment's word "asserted" implies.] */
  var RECESS_MIN_M = RECESS_SLACK + 0.02;
  function recessInset(ck) {
    var m = RECESS_M - CHAN_WIDEN * ck;
    return m < RECESS_MIN_M ? RECESS_MIN_M : m;
  }

  /** The board's warped distance field, in CELLS, on a RECESS_DFP lattice with
   *  a one-cell OPEN margin all round.
   *
   *  THE MARGIN IS OPEN ON PURPOSE. It is what keeps the board's outer ring a
   *  stone FRAME — the reference has a stone border with its dot ring running
   *  along it, not a moat — because a border cell is never more than half a cell
   *  from the open air outside the slab and so never reaches the inset. */
  var recDF = null;
  function recessField(grid) {
    if (recDF) return recDF;
    var P = RECESS_DFP, pad = P;
    var w = COLS * P + 2 * pad, h = ROWS * P + 2 * pad, i, x, y, c, r;
    var open = new Uint8Array(w * h);
    for (y = 0; y < h; y++) {
      r = Math.floor((y - pad) / P);
      for (x = 0; x < w; x++) {
        c = Math.floor((x - pad) / P);
        open[y * w + x] = wallAt(grid, c, r) ? 0 : 1;
      }
    }
    var raw = recessEDT(open, w, h);
    for (i = 0; i < w * h; i++) raw[i] /= P;                 // samples -> cells

    /* HOW THICK IS THE MASS HERE — a separable max over half a cell. It is the
     * only thing that tells a 3-cell island from a 1-cell wall, and it is what
     * decides whether this stretch of edge is allowed to wander. */
    var R = P >> 1;
    var t1 = new Float64Array(w * h), th = new Float64Array(w * h), m, j;
    for (y = 0; y < h; y++) {
      for (x = 0; x < w; x++) {
        m = 0;
        for (j = x - R; j <= x + R; j++) {
          if (j < 0 || j >= w) continue;
          if (raw[y * w + j] > m) m = raw[y * w + j];
        }
        t1[y * w + x] = m;
      }
    }
    for (x = 0; x < w; x++) {
      for (y = 0; y < h; y++) {
        m = 0;
        for (j = y - R; j <= y + R; j++) {
          if (j < 0 || j >= h) continue;
          if (t1[j * w + x] > m) m = t1[j * w + x];
        }
        th[y * w + x] = m;
      }
    }
    /* SMOOTHED HERE, BEFORE ANYTHING READS IT, so the warp amplitude and the
     * shader's inset are driven by the SAME field. See the note at `thf`. */
    (function () {
      var tmp = new Float64Array(w * h), r = P >> 2, pass, xx, yy, jj, ss, nn;
      for (pass = 0; pass < 2; pass++) {
        for (yy = 0; yy < h; yy++) {
          for (xx = 0; xx < w; xx++) {
            ss = 0; nn = 0;
            for (jj = xx - r; jj <= xx + r; jj++) { if (jj < 0 || jj >= w) continue; ss += th[yy * w + jj]; nn++; }
            tmp[yy * w + xx] = ss / nn;
          }
        }
        for (xx = 0; xx < w; xx++) {
          for (yy = 0; yy < h; yy++) {
            ss = 0; nn = 0;
            for (jj = yy - r; jj <= yy + r; jj++) { if (jj < 0 || jj >= h) continue; ss += tmp[jj * w + xx]; nn++; }
            th[yy * w + xx] = ss / nn;
          }
        }
      }
    })();

    var d = new Float32Array(w * h);
    /* raw, sampled bilinearly at a fractional SAMPLE position */
    var at = function (sx, sy) {
      if (sx < 0) sx = 0; else if (sx > w - 1.001) sx = w - 1.001;
      if (sy < 0) sy = 0; else if (sy > h - 1.001) sy = h - 1.001;
      var ix = sx | 0, iy = sy | 0, fx2 = sx - ix, fy2 = sy - iy;
      var a0 = raw[iy * w + ix], a1 = raw[iy * w + ix + 1];
      var b0 = raw[(iy + 1) * w + ix], b1 = raw[(iy + 1) * w + ix + 1];
      return (a0 + (a1 - a0) * fx2) * (1 - fy2) + (b0 + (b1 - b0) * fx2) * fy2;
    };
    for (y = 0; y < h; y++) {
      var v = (y + 0.5 - pad) / P;
      for (x = 0; x < w; x++) {
        i = y * w + x;
        var u = (x + 0.5 - pad) / P;
        var a = RECESS_WARP * smooth01((th[i] - RECESS_WT0) / (RECESS_WT1 - RECESS_WT0));
        if (a < RECESS_WMIN) a = RECESS_WMIN;      // see A FLOOR UNDER THE WANDER
        var dx2 = (heatNoise(u / RECESS_WD + 33.17, v / RECESS_WD + 9.71) - 0.5) * 2;
        var dy2 = (heatNoise(u / RECESS_WD + 61.33, v / RECESS_WD + 77.09) - 0.5) * 2;
        var k2 = a * RECESS_DOM * P;
        var rv = at(x + dx2 * k2, y + dy2 * k2);
        var n1 = heatNoise(u / RECESS_W1 + 13.71, v / RECESS_W1 + 5.29) - 0.5;
        var n2 = heatNoise(u / RECESS_W2 + 71.13, v / RECESS_W2 + 29.87) - 0.5;
        rv += a * (n1 * 2 + n2) * 0.80;
        /* THE SLACK IS SYMMETRIC, AND THE LOWER HALF OF IT IS A READABILITY FIX
         * THE ROUTE GATE FOUND. With only the upper cap, the warp could read the
         * field from far enough away to take ALL the lava out of a convex corner
         * cell — a 3x4 block's south-east tile, say, whose lava is a triangle in
         * one corner to begin with. Measured: 51 of 1100 cells sat on the wrong
         * side of the best brightness threshold and every one of them was a wall
         * tile the warp had emptied. Bounded both ways, a tile can lose a little
         * of its lava to the wander but never all of it. */
        var cap = raw[i] + RECESS_SLACK, flr = raw[i] - RECESS_SLACK;
        d[i] = rv > cap ? cap : rv < flr ? flr : rv;
      }
    }
    /* `th` is kept, not discarded: the shader needs to know whether it is
     * standing in a POOL or in a CHANNEL. See THE CHANNEL.
     *
     * AND IT IS SMOOTHED, BECAUSE IT IS A CONTROL NOW AND NOT A LABEL. `th` is a
     * separable MAX, so along a wall it is a staircase: the running max holds a
     * plateau until the window's edge picks up or drops a larger sample, and
     * near a junction — where the mass thickness genuinely jumps — that step is
     * the full jump, taken in one field sample. While `th` only fed a soft heat
     * term nobody could see it. It now sets the local INSET, so every one of
     * those steps became a lateral JOG in the channel's edge of about one field
     * sample, which at 50 px/tile is 3 px and reads as a mis-cut ribbon
     * (output/channels/LOOK-v6-wander.png, panels 2-4).
     *
     * Two separable box passes at a quarter cell: cheap, C1, and it cannot move
     * the middle of a long run because a max field is already flat there — it
     * only ramps the junctions, which is exactly where the staircase was. */
    var thf = new Float32Array(w * h);
    for (i = 0; i < w * h; i++) thf[i] = th[i];
    recDF = { w: w, h: h, pad: pad, P: P, d: d, th: thf };
    return recDF;
  }

  /** DISTANCE TO THE LAVA, in CELLS, on the field's own lattice.
   *
   *  THE DROP FACE'S ONLY NEW FIELD, and it exists because the board has never
   *  had one. `d` is the distance from OPEN GROUND, which SATURATES at 0 the
   *  moment you stand on a causeway — so `s = -t` is the perpendicular distance
   *  to the pool edge only INSIDE a wall, and is a flat `inset` everywhere on
   *  the corridor. A band's own half-width cannot be read off it at all: at the
   *  centre of a 1-cell causeway the true distance to lava is 0.5 + m and `s`
   *  says m. This is the same true EDT, run on the POOL mask instead.
   *
   *  THE MASK IS THE SHADER'S OWN THRESHOLD, channel widening included — the
   *  same `recessInset(ck)` off the same `th`, so the band widths the face is
   *  cut from belong to the board the renderer actually draws and not to a
   *  second geometry that could be right while this one is wrong.
   *
   *  Memoised beside `recDF` and invalidated with it (never: both are functions
   *  of the LAYOUT and of RECESS_M, and neither has a live setter). */
  var recLDT = null;
  function recessLavaDT(grid) {
    if (recLDT) return recLDT;
    var F = recessField(grid), n = F.w * F.h, i;
    var pool = new Uint8Array(n);
    for (i = 0; i < n; i++) {
      pool[i] = F.d[i] >= recessInset(1 - smooth01((F.th[i] - CRACK_T0) / (CRACK_T1 - CRACK_T0))) ? 1 : 0;
    }
    var D = recessEDT(pool, F.w, F.h);
    var L = new Float32Array(n);
    for (i = 0; i < n; i++) L[i] = D[i] / F.P;              // samples -> cells
    recLDT = L;
    return L;
  }

  /** The cobble lattice: one jittered site per lattice cell, cells UNIONED into
   *  bigger cobbles where the slab-size field says the stone is coarse.
   *
   *  MERGING RATHER THAN DROPPING SITES, and that is not a style choice: a
   *  dropped site makes the nearest live site two lattice cells away, so a 3x3
   *  scan returns the wrong neighbour and the crack lands in the wrong place.
   *  A union keeps every site — the Worley cells are unchanged and correct — and
   *  simply stops drawing the crack between two cells of the same cobble. It
   *  also gives IRREGULAR cobbles rather than big round ones, which is what the
   *  reference's slabs actually look like.
   *
   *  The reference's own cobbles measure 11.4 / 14.9 / 23.6 px equivalent width
   *  (p10 / median / p90) at 50 px per tile, and the extruded board reached only
   *  18.0 at p90 — big slabs that were not big enough. */
  var recCob = null;
  function recessCobbles() {
    if (recCob) return recCob;
    var nx = Math.ceil(COLS / COB_S) + 2, ny = Math.ceil(ROWS / COB_S) + 2, i, j;
    var sx = new Float32Array(nx * ny), sy = new Float32Array(nx * ny);
    var par = new Int32Array(nx * ny);
    for (j = 0; j < ny; j++) {
      for (i = 0; i < nx; i++) {
        var k = j * nx + i;
        sx[k] = (i - 1 + 0.5 + (heatHash(i * 3 + 11, j * 5 + 7) - 0.5) * 2 * COB_JIT) * COB_S;
        sy[k] = (j - 1 + 0.5 + (heatHash(i * 13 + 3, j * 17 + 29) - 0.5) * 2 * COB_JIT) * COB_S;
        par[k] = k;
      }
    }
    function find(a) { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a]; } return a; }
    function join(a, b) { a = find(a); b = find(b); if (a !== b) par[b] = a; }
    for (j = 0; j < ny; j++) {
      for (i = 0; i < nx; i++) {
        var k2 = j * nx + i;
        /* coarse where the slab field is high — that is where the big slabs go */
        var big = heatNoise(sx[k2] / COB_BIG + 51.7, sy[k2] / COB_BIG + 8.3);
        var p = COB_MERGE * big * 1.7;
        if (i + 1 < nx && heatHash(i * 101 + 5, j * 61 + 13) < p) join(k2, k2 + 1);
        if (j + 1 < ny && heatHash(i * 37 + 91, j * 149 + 23) < p) join(k2, k2 + nx);
      }
    }
    /* per-cobble centroid + value jitter, off the ROOT so a merged cobble has one */
    var cx = new Float64Array(nx * ny), cy = new Float64Array(nx * ny);
    var cn = new Int32Array(nx * ny);
    for (i = 0; i < nx * ny; i++) { var rt = find(i); cx[rt] += sx[i]; cy[rt] += sy[i]; cn[rt]++; }
    var gx = new Float32Array(nx * ny), gy = new Float32Array(nx * ny);
    var gr = new Float32Array(nx * ny), gv = new Float32Array(nx * ny);
    for (i = 0; i < nx * ny; i++) {
      var r2 = find(i);
      gx[i] = cx[r2] / cn[r2]; gy[i] = cy[r2] / cn[r2];
      gr[i] = COB_S * Math.sqrt(cn[r2]) * 0.62;
      gv[i] = (heatHash(r2 * 7 + 3, r2 * 31 + 17) - 0.5) * 2 * COB_VAR;
    }
    var root = new Int32Array(nx * ny);
    for (i = 0; i < nx * ny; i++) root[i] = find(i);
    recCob = { nx: nx, ny: ny, sx: sx, sy: sy, root: root, gx: gx, gy: gy, gr: gr, gv: gv };
    return recCob;
  }

  /** Which way does the corridor run at (c,r)? DERIVED FROM THE NEIGHBOUR MASK
   *  and from nothing else: 1 east-west, 2 north-south, 3 a junction (round).
   *  0 means the cell carries no dot. */
  var recAxis = null;
  function recessAxes() {
    if (recAxis) return recAxis;
    var a = new Uint8Array(COLS * ROWS), full = M.build(), c, r;
    for (r = 0; r < ROWS; r++) {
      for (c = 0; c < COLS; c++) {
        var k = M.key(c, r);
        if (!full.orbs[k] && !full.power[k]) continue;
        var hN = (wallAt(full, c - 1, r) ? 0 : 1) + (wallAt(full, c + 1, r) ? 0 : 1);
        var vN = (wallAt(full, c, r - 1) ? 0 : 1) + (wallAt(full, c, r + 1) ? 0 : 1);
        a[r * COLS + c] = hN > vN ? 1 : vN > hN ? 2 : 3;
      }
    }
    recAxis = a;
    return recAxis;
  }

  /** ── JOB 3'S ONE FUNCTION — THE MOLTEN SEAM ───────────────────────────────
   *
   *  Evaluated ONCE per seam pixel, at the ONE call site in the stone branch.
   *  A second copy of it is this repo's exact recurring defect, so there is one
   *  and the constant it reads is the one the hook writes.
   *
   *  IN:  the two cobble ROOTS the seam separates, and `gw` — the seam's own
   *       profile, 1 on the Voronoi midline and 0 at COB_GROUT out.
   *  OUT: the emission weight, in multiples of the stone's OWN luminance.
   *
   *  THE PAIR IS SORTED BEFORE IT IS HASHED and that is not tidiness: a grout
   *  pixel is owned by whichever site is nearer, so the SAME physical seam
   *  arrives here as (a,b) on one side of the midline and (b,a) on the other.
   *  An unsorted hash would light half of every seam and leave the other half
   *  dark — a checkerboard, not a crack network.
   *
   *  IT READS NOTHING BUT THE SEAM. No distance to lava (the measurement found
   *  no such axis, p 0.965), no row, no draw order, no frame counter, no
   *  Math.random. `C.root` is a pure function of the cobble lattice, which is a
   *  pure function of COB_S / COB_JIT / COB_MERGE and the file's own heatHash —
   *  so the same board hands back the same molten set on every bake and every
   *  load, and the maze cannot leak into it because the lattice does not know
   *  the maze exists. */
  var CRACK_STONE_Y = 0.2126 * STONE_LIN[0] + 0.7152 * STONE_LIN[1] + 0.0722 * STONE_LIN[2];
  function crackSeam(ra, rb, gw) {
    if (!(CRACK_A > 0) || !(gw > 0)) return 0;
    var a = ra < rb ? ra : rb, b = ra < rb ? rb : ra;
    return heatHash(a * 7 + 13, b * 29 + 5) < CRACK_LIT ? CRACK_A * gw : 0;
  }

  /* THE SURFACE, in board space, at RECESS_PPC px per cell.
   *
   * IT IS BUILT ONCE AND KEPT, AND THAT IS A CORRECTNESS POINT AS MUCH AS A
   * PERFORMANCE ONE. The raster is a pure function of the LAYOUT, of
   * RECESS_PPC and — since Job 2 — of the two constants POV_KX and GRADE_WF.
   * It still does not know the ZOOM or the device density, because it is the
   * board's own SURFACE and neither of those changes it. Only the PROJECTION of
   * it depends on the density.
   *
   * POV_KX IS IN THAT LIST AND IT IS NOT A LEAK OF THE CAMERA INTO THE SURFACE.
   * The depth grade's coordinate is a RATIO of projected column widths, so TILE
   * and CAM_Z cancel out of it exactly and only the convergence constant
   * survives — which is a property of the board's shape, fixed at build time,
   * and the one thing about the camera that a surface may legitimately know.
   * `VIEW.CAM.zoom()` therefore still does not invalidate this bake, and
   * `VIEW.GRADE.wf()` explicitly does.
   *
   * The first version released it after every bake, to save 10 MiB, and the
   * price of that was measured rather than guessed: a re-bake (a rotation, or
   * any probe that drops the context) paid the whole shader again at ~600 ms,
   * `_qa-lavatex` priced the rebake path at 500 ms/frame, and `_qa-rgc5.mjs` —
   * which renders a resolved board at many frame counters — TIMED OUT on the
   * CDP protocol. Kept, a re-bake costs the projection alone. */
  var recRaster = null;
  var recCounts = null;

  function recessRaster(grid) {
    if (recRaster) return recRaster;
    var F = recessField(grid), C = recessCobbles(), AX = recessAxes();
    recessFireLUT();
    var P = RECESS_PPC, W = COLS * P, H = ROWS * P;
    var surf = surface(W, H);
    if (!surf) return null;
    var im = surf.x.createImageData(W, H), d = im.data;
    var fw = F.w, fd = F.d, ft = F.th, fpad = F.pad, fp = F.P;
    var Lx = LIGHT_L[0], Ly = LIGHT_L[1];
    var px, py, i, j, o;

    /* ── THE DROP FACE'S PER-COLUMN STATE ─────────────────────────────────────
     * One downward scan IS "the nearest t = 0 crossing UP the column": going
     * down, the crossing is already behind us. Four arrays, all in raster px /
     * cells, all reset by the bake they belong to:
     *   FC_stone  is this column currently in stone?
     *   FC_run    the largest distance-to-lava the current stone run has reached
     *             — the band's own ridge value, see recessLavaDT
     *   FC_bw     the band width frozen AT the crossing (2 x that ridge value)
     *   FC_gap    raster rows of lava since the crossing
     *   FC_gate   THE CHANNEL GATE, frozen at the crossing beside FC_bw — see
     *             THE CHANNEL GATE. A property of the edge, not of the pixel.
     * FC_stone starts 0, so a column whose FIRST row is already lava has band
     * width 0 and can never grow a face out of the top of the raster. */
    var LDT = FACE_ON ? recessLavaDT(grid) : null;
    var FC_stone = new Uint8Array(W), FC_run = new Float32Array(W);
    var FC_bw = new Float32Array(W), FC_gap = new Float32Array(W);
    var FC_gate = new Float32Array(W);
    var faceN = 0, stoneN = 0, lavaN = 0;
    /* B4's number, counted where it happens rather than re-derived afterwards:
     * every camera-facing crossing is one raster column of pool edge, so an
     * UNWEIGHTED count over crossings is already length-weighted in board space.
     * `edgeGate` sums the gate itself, which is the difference between "an edge
     * carries some face" and "an edge carries a full-height face". */
    var edgeN = 0, edgeOn = 0, edgeGate = 0;

    /* the sRGB encode, as a table on the linear side — 4096 steps is finer than
     * the 8-bit output can resolve, so the table costs nothing in accuracy */
    var ENC = new Uint8Array(4097);
    for (i = 0; i <= 4096; i++) {
      var lv = i / 4096;
      var cv = lv <= 0.0031308 ? lv * 12.92 : 1.055 * Math.pow(lv, 1 / 2.4) - 0.055;
      ENC[i] = Math.round(cv * 255);
    }
    function enc(v) { return ENC[v <= 0 ? 0 : v >= 1 ? 4096 : (v * 4096) | 0]; }

    /* ── THE TWO LATTICES, RESOLVED ONCE ──────────────────────────────────────
     *
     * The crust skin reads NINE plate seeds per lava pixel and the cooled rocks
     * read nine rock sites, and both used to re-hash every site at every pixel:
     * 18 hashes for the skin and about 50 for the rocks, over a 1200x2400
     * surface. Measured with output/interiors/bakebench.mjs, alternated A/B/A/B
     * in one browser so neither build pays the other's JIT, the bake went from
     * 822 ms to 988 ms — a fifth, on the one loop that has to finish before the
     * first frame.
     *
     * Both lattices are a few thousand entries. They are resolved here, in the
     * SAME ORDER and with the SAME hash arguments, so the tables are the values
     * the per-pixel code was computing and the board is BYTE-IDENTICAL — which
     * is not asserted, it is checked: output/interiors/shoot.mjs hashes every
     * panel, and all seven matched across this change.
     *
     * The margin is 3 lattice cells on every side. The skin samples a WARPED
     * coordinate that can leave the board by CSKIN_W x the caustic warp — about
     * 0.23 of a cell — and then looks one further cell out, so two would do; the
     * third is there so that moving CSKIN_W or the warp cannot silently walk off
     * the table and change the art at the board's rim. */
    var LAT_PAD = 3;
    var skW = Math.ceil(COLS / CSKIN_S) + 2 * LAT_PAD + 2;
    var skH = Math.ceil(ROWS / CSKIN_S) + 2 * LAT_PAD + 2;
    var skX = new Float64Array(skW * skH), skY = new Float64Array(skW * skH);
    var skA = new Float64Array(skW * skH);
    for (j = 0; j < skH; j++) {
      for (i = 0; i < skW; i++) {
        var gi = i - LAT_PAD, gj = j - LAT_PAD, q = j * skW + i;
        skX[q] = (gi + 0.5 + (heatHash(gi * 31 + 17, gj * 47 + 5) - 0.5) * CSKIN_JIT) * CSKIN_S;
        skY[q] = (gj + 0.5 + (heatHash(gi * 59 + 83, gj * 71 + 29) - 0.5) * CSKIN_JIT) * CSKIN_S;
        skA[q] = 0.50 + heatHash(gi * 13 + 7, gj * 17 + 3);
      }
    }
    var rkW = Math.ceil(COLS / CRUST_S) + 2 * LAT_PAD + 2;
    var rkH = Math.ceil(ROWS / CRUST_S) + 2 * LAT_PAD + 2;
    var rkX = new Float64Array(rkW * rkH), rkY = new Float64Array(rkW * rkH);
    var rkR = new Float64Array(rkW * rkH), rkP1 = new Float64Array(rkW * rkH);
    var rkP2 = new Float64Array(rkW * rkH), rkOn = new Uint8Array(rkW * rkH);
    for (j = 0; j < rkH; j++) {
      for (i = 0; i < rkW; i++) {
        var ri = i - LAT_PAD, rj = j - LAT_PAD, p = j * rkW + i;
        var ex0 = (ri + 0.5 + (heatHash(ri * 7 + 41, rj * 11 + 3) - 0.5) * 1.4) * CRUST_S;
        var ey0 = (rj + 0.5 + (heatHash(ri * 29 + 13, rj * 37 + 61) - 0.5) * 1.4) * CRUST_S;
        var fam = heatNoise(ex0 / CRUST_CS + 63.11, ey0 / CRUST_CS + 12.97);
        rkX[p] = ex0; rkY[p] = ey0;
        rkOn[p] = heatHash(ri * 19 + 5, rj * 23 + 91) < CRUST_P * (CRUST_C0 + (1 - CRUST_C0) * 2 * fam) ? 1 : 0;
        rkR[p] = CRUST_R0 + Math.pow(heatHash(ri * 43 + 77, rj * 53 + 19), 1.7) * (CRUST_R1 - CRUST_R0);
        rkP1[p] = heatHash(ri * 97 + 31, rj * 89 + 7) * 6.2832;
        rkP2[p] = heatHash(ri * 61 + 23, rj * 101 + 53) * 6.2832;
      }
    }

    for (py = 0; py < H; py++) {
      var v = (py + 0.5) / P;
      /* THE ROW'S OWN SCREEN COMPRESSION, hoisted because it is a function of
       * depth alone. flat pitch / this row's pitch — see the LIP_COMP block. */
      var lipComp = (LIP_COMP_ON && POV_KYD !== 0)
        ? Math.min(LIP_COMP_MAX, (1 + POV_KYD / 2) / (1 + POV_KYD * v / ROWS))
        : 1;
      /* JOB 2'S DEPTH GRADE, hoisted here for the same reason lipComp is: it is
       * a function of depth alone. One call to the ONE ramp, per row. `gK` is
       * the operator's opposed-scaling factor; 1 means the term is off and the
       * per-pixel branch below is skipped entirely, so the OFF state is not a
       * "grade of amplitude 1" that still perturbs the arithmetic — it is the
       * same code the board ran before this term existed. */
      var gK = Math.sqrt(gradeWarm(v));
      /* THE FACE'S ROW FACTOR — see the FACE block: the FULL row compression,
       * never the uy-weighted `lipW`, because a face is a vertical screen extent
       * and nothing else. `FACE_COMP` is the declared arm, not a tuning knob. */
      var faceHK = FACE_K * (FACE_COMP ? lipComp : 1);
      /* the field, bilinear, and its gradient — the direction the lava lies in */
      var fy = v * fp + fpad - 0.5;
      var y0 = Math.floor(fy), ty = fy - y0;
      if (y0 < 0) { y0 = 0; ty = 0; } else if (y0 > F.h - 2) { y0 = F.h - 2; ty = 1; }
      for (px = 0; px < W; px++) {
        var u = (px + 0.5) / P;
        var fx = u * fp + fpad - 0.5;
        var x0 = Math.floor(fx), tx = fx - x0;
        if (x0 < 0) { x0 = 0; tx = 0; } else if (x0 > fw - 2) { x0 = fw - 2; tx = 1; }
        var a00 = fd[y0 * fw + x0], a10 = fd[y0 * fw + x0 + 1];
        var a01 = fd[(y0 + 1) * fw + x0], a11 = fd[(y0 + 1) * fw + x0 + 1];
        var D = (a00 + (a10 - a00) * tx) * (1 - ty) + (a01 + (a11 - a01) * tx) * ty;
        /* ── WHICH WAY IS THE LAVA — HOISTED, BECAUSE BOTH SIDES NEED IT ───────
         * The field's gradient tells a band whether it is looking at a recess's
         * FAR wall or hiding its NEAR one, and `uy` is the part of that which
         * the camera's y-compression acts on. It used to be computed inside the
         * STONE branch only, which is why the LAVA-side rim was the one band in
         * this raster that never received the anisotropic correction — and that
         * is exactly why VIEW.RECESS.lipComp(false) moved the contact ratios by
         * under 0.005 while moving the stone-side ridge by half. One
         * definition, above the branch, so the two sides cannot drift. */
        var gxg = (fd[y0 * fw + x0 + 1] - fd[y0 * fw + x0]) + (fd[(y0 + 1) * fw + x0 + 1] - fd[(y0 + 1) * fw + x0]);
        var gyg = (fd[(y0 + 1) * fw + x0] - fd[y0 * fw + x0]) + (fd[(y0 + 1) * fw + x0 + 1] - fd[y0 * fw + x0 + 1]);
        var gm = Math.sqrt(gxg * gxg + gyg * gyg);
        var uy = gm > 1e-9 ? gyg / gm : 0;
        var lipW = 1 + (lipComp - 1) * uy * uy;
        /* how thick is the blocked mass here — a POOL or a CHANNEL? This is
         * read BEFORE the threshold now, because the threshold depends on it:
         * see THE CHANNEL. ck is 1 in a 1-cell wall and 0 in any pool.
         *
         * AND IT IS BILINEAR, WHICH IT DID NOT USED TO NEED TO BE. As a nearest
         * sample this fed nothing but a soft heat term, where a step of one
         * field sample was invisible. It now sets the local INSET, so the same
         * step becomes a step in the channel's WIDTH — and a channel whose
         * width jumps by a field sample every 1/16 of a cell reads as a stack of
         * mismatched bars, which is a worse artifact than the one being fixed.
         * Seen at 5x in output/channels/LOOK-v4-band.png before this line. */
        var t00 = ft[y0 * fw + x0], t10 = ft[y0 * fw + x0 + 1];
        var t01 = ft[(y0 + 1) * fw + x0], t11 = ft[(y0 + 1) * fw + x0 + 1];
        var thk = (t00 + (t10 - t00) * tx) * (1 - ty) + (t01 + (t11 - t01) * tx) * ty;
        var ck = 1 - smooth01((thk - CRACK_T0) / (CRACK_T1 - CRACK_T0));
        var t = D - recessInset(ck);
        var R, G, B;

        /* ── THE DROP FACE'S SECOND THRESHOLD ON THE SAME FIELD ───────────────
         * `faceU` is 0 at the foot (in the lava) and 1 at the crown (against the
         * stone that owns the wall); < 0 means this pixel is not a face pixel.
         * The whole classification is here, above the branch, for the same
         * reason `uy` and `lipW` are: two copies of a geometry is this
         * project's exact recurring defect shape. */
        var faceU = -1;
        if (LDT) {
          if (t < 0) {
            var l00 = LDT[y0 * fw + x0], l10 = LDT[y0 * fw + x0 + 1];
            var l01 = LDT[(y0 + 1) * fw + x0], l11 = LDT[(y0 + 1) * fw + x0 + 1];
            var dL = (l00 + (l10 - l00) * tx) * (1 - ty) + (l01 + (l11 - l01) * tx) * ty;
            if (!FC_stone[px]) { FC_stone[px] = 1; FC_run[px] = 0; }
            if (dL > FC_run[px]) FC_run[px] = dL;
          } else {
            if (FC_stone[px]) {
              FC_stone[px] = 0; FC_bw[px] = 2 * FC_run[px]; FC_gap[px] = 0;
              /* ── THE CHANNEL GATE, FROZEN HERE WITH THE BAND WIDTH ─────────
               * See THE CHANNEL GATE above the constants. Same shape as the
               * cooled rocks' `cs` (:4292): a smooth ramp on the channel
               * measure producing a SCALE, not a boolean. 1 on a pool edge,
               * 0 in a channel, and it reaches exactly 0 — smooth01 clamps —
               * so a full channel gets NO face, the way a full channel gets
               * NO rock. */
              FC_gate[px] = 1 - smooth01((ck - FACE_CK0) / (FACE_CK1 - FACE_CK0));
              edgeN++; edgeGate += FC_gate[px];
              if (FC_gate[px] > 0) edgeOn++;
            }
            /* H_row = FACE_K * bandWidth(row) * lipComp   —   NOT * lipW
             * and then GATED. The gate is dimensionless and is not a second
             * space factor: B0's identity is untouched, `faceHK` still carries
             * lipComp and never lipW. */
            var faceH = faceHK * FC_bw[px] * FC_gate[px];
            if (faceH > 0) {
              var gapC = (FC_gap[px] + 0.5) / P;                 // raster px -> cells
              if (gapC < faceH) faceU = 1 - gapC / faceH;
            }
            FC_gap[px] += 1;
          }
        }
        if (faceU >= 0) faceN++; else if (t >= 0) lavaN++; else stoneN++;

        if (t >= 0 && faceU < 0) {
          /* ── LAVA ──────────────────────────────────────────────────────── */
          var wx = (heatNoise(u / CAUST_WS + 3.11, v / CAUST_WS + 8.77) - 0.5) * CAUST_WARP;
          var wy = (heatNoise(u / CAUST_WS + 21.33, v / CAUST_WS + 41.09) - 0.5) * CAUST_WARP;
          var n1 = heatNoise(u / CAUST_S1 + wx + 2.5, v / CAUST_S1 + wy + 6.5);
          var n2 = heatNoise(u / CAUST_S2 + wx * 2 + 17.9, v / CAUST_S2 + wy * 2 + 31.7);
          var ridge = 1 - Math.abs(n1 * 2 - 1);
          var rr = ridge * ridge; rr = rr * rr * rr;            // ridge^6
          var xv = CAUST_MID + (n1 - 0.5) * 2 * CAUST_SD + (n2 - 0.5) * 2 * CAUST_SD * 0.45
                 + CAUST_RIDGE * rr;
          /* THE CAUSTIC RING THAT FOLLOWS THE OUTLINE — the reference's own
           * brightest band, and its DEPTH WANDERS. Held at a fixed distance it
           * is a contour offset: coherent all the way round every pool, so it
           * reads as a drawn hoop AND it shows up as a bump in the averaged
           * crossing profile (the reference's plateau rises 7% from t=4 to t=13;
           * a fixed ring took ours to 30%). A caustic is a property of the FLOW,
           * not of the edge, so its distance is modulated by the same kind of
           * field the flow is. */
          var rgw = RING_D * (0.45 + 1.20 * heatNoise(u / 1.40 + 5.11, v / 1.40 + 7.33));
          var rg = (t - rgw) / RING_L;
          xv += RING_A * Math.exp(-rg * rg);
          /* ── AND THE CHANNEL RUNS AT THE POOL'S OWN VALUE. See THE CHANNEL:
           * the reference's narrow lava is its COOLEST lava (0.704 of the pool
           * median), so the residual is a hair, not a third of the ramp. The
           * width that makes the gate is bought in `recessInset` above. */
          if (ck > 0) {
            xv += CHAN_HEAT * ck;
            var b1 = heatNoise(u / CHAN_BS1 + 51.71, v / CHAN_BS1 + 13.93) - 0.5;
            var b2 = heatNoise(u / CHAN_BS2 + 88.17, v / CHAN_BS2 + 67.41) - 0.5;
            xv += CHAN_BAND * ck * (b1 * 2 + b2) * 0.667;
          }
          /* ── THE COOLED RIND. See THE CRUST SKIN above for why this is the
           * same change as the lip red.
           *
           * A WORLEY CELL FIELD, AND THE CHOICE OF STATISTIC IS THE WHOLE POINT.
           * q1 is the distance to the nearest plate seed and q2 to the second,
           * so their DIFFERENCE is zero exactly on a plate boundary and largest
           * in a plate's middle. Cooling the middle and leaving the boundary hot
           * makes the bright set a CONNECTED NETWORK by construction — a skin the
           * liquid comes through — where a blob field (which is what the cooled
           * ROCKS are, and what the pools read as today) can only ever be islands
           * laid on a ground. The two are not the same picture at any amplitude.
           *
           * The 3x3 search is EXACT because CSKIN_JIT is under 1.0: a seed may
           * leave its own lattice cell by at most 0.425 of a spacing, so no seed
           * outside the ring can ever be the nearest or the second nearest. */
          if (ck < 1) {
            var dp = smooth01((t - CSKIN_T0) / (CSKIN_T1 - CSKIN_T0)) * (1 - ck);
            /* CRUSTED HERE, OPEN THERE — read at a scale of three cells, so a
             * pool is not uniformly rafted over and the eye gets somewhere for
             * the liquid to be liquid */
            if (dp > 0.004) dp *= smooth01((heatNoise(u / CSKIN_CS + 71.19, v / CSKIN_CS + 26.83) - CSKIN_C0) / 0.34);
            if (dp > 0.004) {
              var su = u + wx * CSKIN_W, sv = v + wy * CSKIN_W;
              var ki = Math.floor(su / CSKIN_S), kj = Math.floor(sv / CSKIN_S);
              var q1 = 1e9, q2 = 1e9, pa = 1;
              for (j = kj - 1; j <= kj + 1; j++) {
                var sjr = j + LAT_PAD; if (sjr < 0 || sjr >= skH) continue;
                for (i = ki - 1; i <= ki + 1; i++) {
                  var sic = i + LAT_PAD; if (sic < 0 || sic >= skW) continue;
                  var sq = sjr * skW + sic;
                  var qx = su - skX[sq], qy = sv - skY[sq], qd = qx * qx + qy * qy;
                  if (qd < q1) { q2 = q1; q1 = qd; pa = skA[sq]; } else if (qd < q2) { q2 = qd; }
                }
              }
              /* ── AND THE PLATES ARE NOT ALL THE SAME PLATE, WHICH IS THE WHOLE
               * DIFFERENCE BETWEEN CRUST AND A GIRAFFE. One Worley lattice at one
               * spacing with one crack width and one amplitude produces cells of
               * one size, one darkness and one outline weight — a printed pattern,
               * which is what a build with the numbers already in band still
               * looked like in the small pools. Two terms fix it and both are free:
               *
               *   the CRACK WIDTH is a field, so where it runs low the crack
               *   closes and two plates FUSE into one bigger one. That is what
               *   gives plate SIZES a distribution instead of a value, and it
               *   cannot be got by moving CSKIN_S, which only rescales them all.
               *
               *   the AMPLITUDE is hashed off the plate's OWN SEED, so one raft
               *   is nearly cold and its neighbour is barely crusted. Hashing off
               *   the seed and not the pixel is what makes a plate one plate. */
              var vw = CSKIN_VEIN * (0.30 + 1.40 * heatNoise(su / CSKIN_VS + 33.71, sv / CSKIN_VS + 84.13));
              var seam = smooth01((Math.sqrt(q2) - Math.sqrt(q1) - vw) / CSKIN_SOFT) * pa;
              var mot = heatNoise(su / CSKIN_MS + 91.37, sv / CSKIN_MS + 57.13);
              /* AND IT FOLLOWS THE FLOW IT IS FORMING ON. A rind divided ONLY by
               * its own cell lattice is a pattern laid over the pool — the thing
               * that made the first build a giraffe — because nothing about it
               * knows where the lava is already moving. Crust forms where the
               * flow is slowest, which the caustic has already decided: `cold` is
               * simply how far this pixel sits BELOW the ramp the flow put it on.
               * The plate still cools where the flow is hot (the 0.42 term), so
               * the plates stay plates; it cools much harder where the flow is
               * cold, so the rind and the flow are the same event. */
              var cold = 1 - smooth01((xv - CSKIN_L0) / CSKIN_L1);
              /* ONLY EVER A SUBTRACTION. The seam is not lit; it is the lava the
               * rind has not reached, so the bright network is an ABSENCE of
               * crust and the crust is the only thing being painted. */
              var cool = dp * seam * (CSKIN_A + CSKIN_MOT * mot) * (0.46 + 0.54 * cold)
                       * (1 + CSKIN_G * smooth01((t - CSKIN_T1) / (CSKIN_TG - CSKIN_T1)));
              xv -= cool;
              if (xv < CSKIN_FLOOR) xv = CSKIN_FLOOR;
            }
          }
          /* and the lava's own darkened contact against the recess wall — which
           * a channel now gets TOO. It used to be faded out by ck on the grounds
           * that a crack has no wall to model; at 0.062 of a cell that was true
           * only because there was no room for one. A 0.34-cell channel is a
           * recess with two walls like any other, and this is its cooled edge. */
          /* WIDENED BY THE ROW'S OWN COMPRESSION, like every band on the stone
           * side. See the hoisted `lipW` above: this rim is on the LAVA side of
           * the same boundary and is squashed by the same amount. */
          var eLw = LAVA_EDGE_L * lipW;
          if (t < eLw) {
            var eL = LAVA_EDGE_LO + (1 - LAVA_EDGE_LO) * (t / eLw);
            xv *= eL;
          }
          if (xv < 0) xv = 0; else if (xv > 1) xv = 1;
          var fi = xv * RECESS_LUT, f0 = fi | 0, ff = fi - f0;
          if (f0 >= RECESS_LUT) { f0 = RECESS_LUT - 1; ff = 1; }
          R = fireR[f0] + (fireR[f0 + 1] - fireR[f0]) * ff;
          G = fireG[f0] + (fireG[f0 + 1] - fireG[f0]) * ff;
          B = fireB[f0] + (fireB[f0 + 1] - fireB[f0]) * ff;

          /* THE COOLED ROCKS. They are what the reference floats in its pools,
           * and they are also how the value range reaches its bottom decile —
           * a pool of one orange has no low end. Kept off the edge (t large
           * enough) so they never eat the lip. */
          /* SCALED TO THE ROOM THERE ACTUALLY IS, AND THE LATTICE DELIBERATELY
           * NOT. Only the RADIUS scales; scaling the lattice spacing too would
           * move the sites as the mass thins across the join between a wall and
           * a block, and a rock whose centre moves while it is being drawn
           * tears. Fixed sites, shrinking rocks.
           *
           * AND IT SCALES TO ZERO RATHER THAN TO SOMETHING SMALL. The pool's
           * rock wants 0.145 plus a 0.055 rim, against a 1-cell wall's molten
           * half-width — which is NOT the 0.106 this line claimed until
           * 2026-08-21 (see the note at CHAN_ROCK0: derived 0.142 at the shipped
           * m 0.420, measured 0.1875, and the margin is no longer comfortable) —
           * so a rock cannot fit in a channel at
           * ANY useful size — and a rock that does not fit is not a small rock,
           * it is a rock with the t-gate cut through it, which renders as a
           * 2-pixel black cross (visible top-left of panel 1 in LOOK-v4-band).
           * The scale is therefore a smooth ramp on the room available, hitting
           * zero before the clipping starts: a full channel gets NO rock and
           * takes its crust from the banding instead, and rocks fade back in as
           * soon as the mass is thick enough to hold one whole. */
          var room = thk - recessInset(ck);
          var cs = smooth01((room - CHAN_ROCK0) / (CHAN_ROCK1 - CHAN_ROCK0));
          /* THE GATE GREW WITH THE ROCK, AND IT HAD TO. It is what keeps a rock
           * from being SLICED by its own depth threshold (the 2-pixel black cross
           * in LOOK-v4-band), so it has to clear the largest radius the wobble can
           * reach plus the rim — not the old circle's radius. It also puts every
           * rock beyond t = 0.316 cells = 15.8 px, which is past the lip's own
           * plateau window: a rock and its bright rim can no longer land inside
           * the 3..13 px band the contact ratio is divided by, so the rocks are
           * out of that measurement entirely and the SKIN carries it alone. */
          if (cs > 0.02 && t > (CRUST_R1 * (1 + CRUST_WOB) + CRUST_RIM + 0.02) * cs) {
            var gi = Math.floor(u / CRUST_S), gj = Math.floor(v / CRUST_S);
            for (j = gj - 1; j <= gj + 1; j++) {
              var rjr = j + LAT_PAD; if (rjr < 0 || rjr >= rkH) continue;
              for (i = gi - 1; i <= gi + 1; i++) {
                var ric = i + LAT_PAD; if (ric < 0 || ric >= rkW) continue;
                var rq = rjr * rkW + ric;
                /* CLUSTERED, NOT SPRINKLED. The reference's rocks come in FAMILIES
                 * — four or five together and then a clear stretch — and a flat
                 * per-site probability cannot produce that at any density. The
                 * family field is read AT THE SITE and never at the pixel (see the
                 * lattice table above): read at the pixel a rock would appear and
                 * vanish across its own body. */
                if (!rkOn[rq]) continue;
                var ex = rkX[rq], ey = rkY[rq];
                /* THE SIZE IS SKEWED, NOT UNIFORM, and that is measured. A
                 * uniform roll gives every rock the same size to within a
                 * factor of two; the reference runs median 127 px with a p90 of
                 * 649 and a max of 960 — a 7.6x spread where a uniform roll can
                 * only ever produce 3x. Skewing the roll and raising the top
                 * gives the same median with the reference's tail, so a pool
                 * carries mostly small rubble and occasionally a raft. */
                var er = rkR[rq] * cs;
                var crim = CRUST_RIM * cs;
                var dx = u - ex, dy = (v - ey) * 1.25;
                var dr = Math.sqrt(dx * dx + dy * dy);
                if (dr > er * (1 + CRUST_WOB) + crim) continue;
                /* THE OUTLINE IS NOT A CIRCLE. Two angular harmonics with hashed
                 * phases, so no rock is any other rock rotated — which a single
                 * harmonic, or a shared phase, would have made them. */
                var an = Math.atan2(dy, dx);
                var erw = er * (1 + CRUST_WOB * (
                  Math.sin(an * 2 + rkP1[rq]) * 0.62 +
                  Math.sin(an * 3 + rkP2[rq]) * 0.38));
                if (dr > erw + crim) continue;
                if (dr < erw) {
                  var kk = smooth01((erw - dr) / (0.02 * cs));
                  /* and it is SHADED, on the board's own frozen light axis, so it
                   * reads as a plate of rock floating in the pool rather than as a
                   * hole cut out of it */
                  var rb = 1 + CRUST_BEV * (dx * Lx + dy * Ly) / (erw + 1e-6);
                  R += (CRUST_LIN[0] * rb - R) * kk;
                  G += (CRUST_LIN[1] * rb - G) * kk;
                  B += (CRUST_LIN[2] * rb - B) * kk;
                } else {
                  var kr = 1 - (dr - erw) / crim;
                  R += LIGHT_LIN[0] * kr * 0.55; G += LIGHT_LIN[1] * kr * 0.55; B += LIGHT_LIN[2] * kr * 0.55;
                }
              }
            }
            /* THE CEILING IS THE REFERENCE'S OWN BRIGHTEST PIXEL and nothing on
             * this board may go past it. The ramp cannot — its top stop IS
             * #ffe542 at Ylin 0.7769 — but the rim above ADDS light to lava that
             * may already be at the top, and it took the board to 0.8109 on a
             * handful of pixels. Clamped per channel against the ramp's own top
             * so the hue stays in the fire family instead of washing out. */
            if (R > fireR[RECESS_LUT]) R = fireR[RECESS_LUT];
            if (G > fireG[RECESS_LUT]) G = fireG[RECESS_LUT];
            if (B > fireB[RECESS_LUT]) B = fireB[RECESS_LUT];
          }
        } else {
          /* ── STONE ─────────────────────────────────────────────────────── */
          var s = -t;
          /* the cobble: nearest and second-nearest site over the 3x3 lattice */
          var ci = Math.floor(u / COB_S) + 1, cj = Math.floor(v / COB_S) + 1;
          var f1 = 1e9, f2 = 1e9, k1 = -1, k2 = -1;
          for (j = cj - 1; j <= cj + 1; j++) {
            if (j < 0 || j >= C.ny) continue;
            for (i = ci - 1; i <= ci + 1; i++) {
              if (i < 0 || i >= C.nx) continue;
              var kk2 = j * C.nx + i;
              var ddx = u - C.sx[kk2], ddy = v - C.sy[kk2];
              var dd2 = ddx * ddx + ddy * ddy;
              if (dd2 < f1) { f2 = f1; k2 = k1; f1 = dd2; k1 = kk2; }
              else if (dd2 < f2) { f2 = dd2; k2 = kk2; }
            }
          }
          var Y = 1;
          /* JOB 3: the seam's emission weight, and the stone's value BEFORE the
           * grout takes it down. A molten seam's brightness is its own, not the
           * shadow it sits in, so the emission is scaled by the cobble the seam
           * runs beside rather than by the darkened grout pixel itself —
           * otherwise a seam would glow in proportion to how deep its own
           * shadow is, which is backwards. */
          var seamW = 0, Ynog = 1;
          if (k1 >= 0) {
            Y += C.gv[k1];
            /* ── THE LIGHT COMES FROM THE NEAREST LAVA, AND 'UP' IN DEEP STONE ──
             * GAP 1 was a bevel along ONE frozen axis, which is right for a board
             * lit from off-stage and wrong for a slab with molten holes cut into
             * it: a cobble beside a pool is lit BY the pool, from whichever side
             * the pool is on. The field increases into lava (`t = D - inset`), so
             * its gradient — hoisted above the branch — points AT the nearest
             * lava, and that is the light vector near a pool. Far from any pool
             * there is nothing to be lit by and it falls back to LIGHT_L, which
             * is [0.298, -0.955]: up the screen. One blend, by distance. */
            var glm = gm > 1e-9 ? 1 / gm : 0;
            var wl = 1 - smooth01((-t - COB_LIT_D0) / COB_LIT_D1);
            var Lxs = (gxg * glm) * wl + Lx * (1 - wl);
            var Lys = (gyg * glm) * wl + Ly * (1 - wl);
            var lnm = Math.sqrt(Lxs * Lxs + Lys * Lys);
            if (lnm > 1e-9) { Lxs /= lnm; Lys /= lnm; } else { Lxs = Lx; Lys = Ly; }
            /* TONE 1 and TONE 2 — the lit top and the shadowed flank */
            var bx = u - C.gx[k1], by = v - C.gy[k1];
            Y += COB_BEV * (bx * Lxs + by * Lys) / C.gr[k1];
            /* TONE 0 — THE BASE SHADOW ACROSS THE LOWER BODY. Board-space DOWN,
             * in radii of this cobble, through the file's ONE smooth01. See the
             * COB_AO_* block for what this is, what it is not, and which
             * measurement it answers to. It is applied BEFORE the grout multiply
             * so the seam sits inside the shadow the body is already casting,
             * rather than beside it. */
            var aoN = (v - C.gy[k1]) / (C.gr[k1] + 1e-9);
            var aoK = COB_AO_A * smooth01((aoN - COB_AO_D0) / (COB_AO_D1 - COB_AO_D0));
            /* the clamp is a floor on the stone, not a shape on the ramp: it is
             * unreachable at any solved amplitude and exists so an ABSURD probe
             * cannot drive the body negative and flip the statistic's sign. */
            if (aoK > 0.95) aoK = 0.95;
            Y *= 1 - aoK;
            Ynog = Y;                       /* JOB 3: the stone, ungrouted */
            if (k2 >= 0 && C.root[k2] !== C.root[k1]) {
              var gsep = Math.sqrt(f2) - Math.sqrt(f1);
              var gw = 1 - smooth01(gsep / COB_GROUT);
              /* ── THE SEAM BELONGS TO THE UP-LIGHT STONE, NOT TO THE NEARER ONE
               * A grout pixel is owned by whichever site is NEARER, and every
               * shading term above keys off that owner. For the seam at stone
               * A's dark base the nearer site is usually the neighbour B — and
               * relative to B that seam is on B's LIT side, so the bevel
               * BRIGHTENS exactly the pixel that should be A's base shadow.
               * Measured: our shell reads down-light/up-light 0.999 (a stone
               * with no base at all, i.e. a drawn outline) against the
               * reference's 0.945 — and switching the bevel OFF moves us to
               * 0.971, MORE directional than leaving it on. A term that gets
               * better when you disable it is a term with its sign flipped by
               * ownership.
               *
               * A seam is physically at the base of one particular stone, and
               * that is the same stone whichever side of the midline the pixel
               * falls on — so choosing it by geometry rather than by proximity
               * is what makes the term survive ownership.
               *
               * AND THE AXIS IS NOT THE LIGHT. Keying this to the local light —
               * which now points at the nearest pool — moved the measured shell
               * from 0.999 to 1.029, i.e. further from the reference's 0.945,
               * and the reason is in the reference itself: its per-stone light
               * agreement is R 0.253, no single key at all, yet it still reads
               * 0.945 on a FROZEN axis. A base shadow that survives having no
               * key light is not a shading term, it is AMBIENT OCCLUSION — the
               * seam under a stone is dark because the stone is over it. That
               * has one direction and it is DOWN, always, whatever the lava is
               * doing. So the seam belongs to the stone ABOVE it. */
              var upx, upy;
              if (C.gy[k1] <= C.gy[k2]) { upx = C.gx[k1]; upy = C.gy[k1]; }
              else { upx = C.gx[k2]; upy = C.gy[k2]; }
              var sx2 = u - upx, sy2 = v - upy;
              var sn = Math.sqrt(sx2 * sx2 + sy2 * sy2);
              /* +1 where the seam sits BELOW the stone above it (its base, in
               * shadow), -1 where it sits above (its lit top edge) */
              var seamSide = sn > 1e-9 ? sy2 / sn : 0;
              /* ── TONE 3 — THE CONTACT SHADOW, AND IT IS THE ONE WE HAD NONE OF
               * The grout was SYMMETRIC: every crack darkened by the same amount
               * whichever side of the stone it lay on. A real stone occludes the
               * crack at its own base — the seam on the shaded flank sits in the
               * stone's shadow and the seam on the lit side catches light — and
               * that base shadow is the strongest volume cue a cobble has. A
               * uniform crack draws a MOSAIC; a directional one draws STONES.
               *
               * `side` is +1 where the seam is on the lit side of this stone's
               * centroid and -1 where it is on the shaded side, so the depth runs
               * GROUT_D -/+ COB_CONTACT. Clamped, because a crack may not go
               * negative (a glowing seam) or eat the whole value. */
              var gd = COB_GROUT_D + COB_CONTACT * seamSide;
              if (gd < 0) gd = 0; else if (gd > 0.95) gd = 0.95;
              /* JOB 3'S ONE CALL SITE. It sits INSIDE the block that already
               * established this pixel is on a real seam between two DIFFERENT
               * cobbles, so the term cannot fire on a cobble's own interior and
               * cannot fire on the merge line inside one merged slab. */
              seamW = crackSeam(C.root[k1], C.root[k2], gw);
              Y *= 1 - gd * gw;
            }
          }
          Y *= 1 + COB_GRAIN * (heatNoise(u * 27.3 + 4.1, v * 27.3 + 9.7) - 0.5) * 2;
          /* THE STONE'S DARK FLOOR, AND 0.060 IS DERIVED FROM THE ENCODER, NOT
           * PICKED. 0.02 let the board paint pure #000000 once the base shadow
           * went in, and `output/dots/measure.mjs`'s colour law rejects a single
           * pure-black pixel outright — measured 0 before the shadow and 1172
           * after. THE STONE FIELD IS CLAMPED, NOT THE CHECK.
           *
           * AND IT IS NOT ENOUGH, WHICH IS THE JOB'S OPEN BLOCKER. The bound
           * below is derived for the BOARD's own encode. measure.mjs reads a
           * LOBBY frame, and the PLACE A BET plate is 0.9-alpha black, so every
           * board byte under it is multiplied by 0.1 before it is counted. At
           * Y = 0.060 the stone encodes to roughly #050204; a tenth of that is
           * #000000 in all three channels. The floor is therefore short by
           * about an order of magnitude AGAINST THE PLATE, and no floor that
           * closed that gap would still be a floor — it would be a tenfold lift
           * of the darkest stone, i.e. the shadow deleted. Measured on the
           * final build: 480 / 452 pure-black pixels through measure.mjs, and
           * ZERO on the un-paused PLAY frame at device resolution, which has no
           * plate over the board. The board never reaches the black point; the
           * plate takes it there. Raising this floor was NOT attempted: it is
           * the wrong lever and the decision is the plate's owner's.
           *
           * The arithmetic. `enc` is a 4096-step table indexed by `(v*4096)|0`,
           * so ANY linear channel below 1/4096 = 2.4414e-4 encodes to byte 0.
           * The only term that MULTIPLIES this stone after Y is fixed is the
           * trough, which reaches 1 - TROUGH_A = 0.38; the spill, the contact
           * and the ember seat all ADD, so they can only help. The tightest
           * channel is GREEN at STONE_LIN[1] = 0.0116. So the floor must satisfy
           *     0.0116 x Y x 0.38  >=  1/4096      ->  Y >= 0.0554
           * and 0.060 is that bound with 8% of margin. It is a floor on VALUE,
           * not a floor on the shadow: it binds only where the stone would have
           * quantised to black anyway.
           *
           * THE "BYTE-IDENTICAL" CLAIM THAT USED TO END THIS BLOCK IS RETRACTED.
           * It rested on `basegrad.mjs`'s frame fingerprint, and that hash is
           * not fit to certify identity: it samples one channel of every 997th
           * pixel across the WHOLE canvas, including surfaces that are not the
           * board. Measured here, three page loads of the identical build
           * returned SHELL/G1/G2/G3/band-n agreeing to sixteen significant
           * figures while the fingerprint took three different values — so the
           * hash moves when the picture does not, and a claim of identity built
           * on it says nothing. An independent verifier's SHA-256 comparison of
           * the A = 0 board with and without this floor found 15 of 1,723,590
           * pixels differing by 1 LSB. Not byte-identical; 8.7e-6 of the frame,
           * one code value each. That is the honest statement of the check. */
          if (Y < 0.060) Y = 0.060;
          R = STONE_LIN[0] * Y; G = STONE_LIN[1] * Y; B = STONE_LIN[2] * Y;

          /* ── JOB 2 — THE DEPTH GRADE, AND THIS IS ITS ONE CALL SITE ────────
           * FIRST — on the stone's OWN TONE, before one photon of lava light is
           * added — and inside the STONE branch only.
           *
           * IT USED TO BE LAST, and the move is Tim's call and it is PHYSICAL
           * rather than tactical: atmospheric depth warms the stone's own
           * response to light, but the direct light off a pool of lava is
           * lava-coloured at any depth. Grading the spill graded the fire.
           *
           * WHAT IT IS NOT: it is not a second predictor and it is not a
           * distance-to-lava key. `gradeWarm(v)` is the SAME single function of
           * the row, called at the same one place per row; only the point in the
           * arithmetic where its result is applied has moved. W-3 still binds —
           * one ramp, one definition, row index in.
           *
           * WHY THE TROUGH AND THE SEAT MAY SIT WHERE THEY SIT. `gradeWarmApply`
           * is homogeneous of degree 1 (scaling its input scales its output by
           * the same factor, because the renormalisation is a ratio), so the
           * trough's `1 - dark` MULTIPLY commutes with it exactly and moving the
           * grade across it would change nothing. The spill, the contact and the
           * ember seat ADD, and addition does not commute with it — those three
           * are what this move is about, and they are now all downstream.
           *
           * STONE ONLY, unchanged: a depth grade over FIRE would tint the one
           * thing the board reads its depth from, and the dots are not in this
           * raster at all (a bead is a light source, not a lit surface, and it
           * is painted per-frame since it can be eaten) — which is what makes
           * V2's dot-core floor a property of WHERE this line is rather than of
           * an exemption written into it. */
          if (gK !== 1) {
            var GW = gradeWarmApply(R, G, B, gK);
            R = GW[0]; G = GW[1]; B = GW[2];
          }

          /* `uy` and `lipW` are HOISTED above the lava/stone branch now — the
           * lava-side rim needs the same two numbers, and two copies of a
           * gradient is this project's exact recurring defect shape. */

          var near, cb, tb, dd2, dark, lift;
          if (faceU >= 0) {
            /* ── THE FACE'S OWN PROFILE, AND IT REPLACES THE EDGE BANDS ───────
             * `near`, `cb` and `tb` are all functions of the distance to lava
             * ACROSS a top surface. A face pixel is not on a top surface at all
             * — it is the wall hanging under one — so it takes none of them and
             * carries the measured profile instead: the WALL's own value here,
             * and the board's own lava light in `lift` below, exactly the split
             * DROPMOCK.txt:126-128 makes.
             *
             * EVERYTHING ABOVE THIS LINE STILL RAN. The cobbles, the seams, the
             * base shadow and the depth grade are the ones the top surface would
             * have had at this board position, which is what "the cobble field
             * carries DOWN the face" means and what DROPFACE.txt's texture arms
             * measured (ratio 0.376 against a cobbled pole of 0.081). The
             * cobble's own light vector is the lava direction here by
             * construction: `wl` above keys on `-t`, which is negative on a face,
             * so smooth01 returns 0 and the blend is fully lava-lit. */
            var wallV = 1 - FACE_SHADE * (1 - (FACE_BODY + (1 - FACE_BODY)
                      * smooth01((faceU - FACE_CROWN) / (1 - FACE_CROWN))));
            R *= wallV; G *= wallV; B *= wallV;
            /* ── FACE MATERIAL v2. See the FACE_SEAM_EMIT block at the constant.
             * v1 wrote `Ynog *= wallV` unconditionally, which scaled an EMISSION
             * by a DIFFUSE factor. Under the v2 arm the wall multiply does not
             * reach the seam at all, and the seam takes the wall's OWN foot
             * light instead — the same faceLift profile the body takes, as a
             * SHAPE (faceFoot), so the glow is concentrated in the bottom fifth
             * where the reference's is and dies with height where the
             * reference's does. Both are FACE_SHADE-gated: at 0 this whole
             * block is `Ynog *= 1` and `seamW *= 1`, i.e. exactly v1's flat
             * board, so `VIEW.RECESS.flat` still removes every shading term. */
            if (!FACE_SEAM_EMIT) Ynog *= wallV;
            if (seamW > 0 && FACE_SEAM_G !== 0 && FACE_SHADE !== 0)
              seamW *= 1 + FACE_SEAM_G * FACE_SHADE * faceFoot(faceU);
            dark = 0;
            lift = FACE_SHADE * faceLift(faceU);
          } else {
          /* the band widths, corrected for THIS row's vertical compression and
           * weighted by how much of this boundary lies in the squashed axis */
          near = Math.exp(-s / (SPILL_L * lipW));
          cb = s / (CONTACT_L * lipW);
          tb = (s - TROUGH_D * lipW) / (TROUGH_L * lipW);
          /* THE TROUGH IS DIRECTIONAL AND ITS DIRECTION IS A SIGN — see
           * TROUGH_FACING. Under the RECESS reading (`- 0.58 * uy`) you are on
           * the pool's NEAR edge looking at the top of the lip with the unlit
           * wall hidden under it, so the stone just behind it goes DOWN, and on
           * its FAR edge you look straight at the lit wall and there is no
           * shadow at all. Under the DROP reading (`+ 0.58 * uy`) the wall is
           * BELOW the camera-facing edge and visible, so that edge is the one
           * whose stone is shadowed and the far edge has nothing behind it. The
           * clamp is what stops the other class borrowing a shadow it cannot
           * have; east and west sit between either way. */
          dd2 = TROUGH_FACING ? 0.42 + 0.58 * uy : 0.42 - 0.58 * uy;
          dark = TROUGH_A * (dd2 < 0 ? 0 : dd2 > 1 ? 1 : dd2) * Math.exp(-tb * tb);
          lift = SPILL_A * (1 + SPILL_TILT * uy) * near
               + CONTACT_A * (1 + CONTACT_TILT * uy) * Math.exp(-cb * cb);
          }
          /* LIFT IS A MULTIPLE OF THE STONE'S OWN LUMINANCE, converted into an
           * amount of the LAVA'S OWN LIGHT — so the near-lava stone is exactly
           * (1 + lift) times as bright as it would be with no pool beside it,
           * and it gets there by being warmer rather than by being greyer. */
          var Yb = 0.2126 * R + 0.7152 * G + 0.0722 * B;
          var kl = Yb * lift / LIGHT_Y;
          R += LIGHT_LIN[0] * kl; G += LIGHT_LIN[1] * kl; B += LIGHT_LIN[2] * kl;
          if (dark > 0) { R *= 1 - dark; G *= 1 - dark; B *= 1 - dark; }

          /* THE EMBER SEATS — the ribbon. Elongated along the corridor, so the
           * halo of one dot reaches the next and a run reads as a line of light
           * rather than as a row of beads. Baked, and off the LAYOUT's dots:
           * a re-bake mid-run must not repaint the causeway. */
          var ec = Math.floor(u), er2 = Math.floor(v), seat = 0;
          for (j = er2 - 1; j <= er2 + 1; j++) {
            if (j < 0 || j >= ROWS) continue;
            for (i = ec - 1; i <= ec + 1; i++) {
              if (i < 0 || i >= COLS) continue;
              var ax = AX[j * COLS + i];
              if (!ax) continue;
              var sdx = u - (i + 0.5), sdy = v - (j + 0.5);
              var rx = ax === 1 ? SEAT_LONG : SEAT_SHORT;
              var ry2 = ax === 2 ? SEAT_LONG : SEAT_SHORT;
              var e2 = (sdx * sdx) / (rx * rx) + (sdy * sdy) / (ry2 * ry2);
              if (e2 < 6) seat += SEAT_A * Math.exp(-e2);
            }
          }
          if (seat > 0) {
            var ks = (0.2126 * R + 0.7152 * G + 0.0722 * B) * seat / LIGHT_Y;
            R += LIGHT_LIN[0] * ks; G += LIGHT_LIN[1] * ks; B += LIGHT_LIN[2] * ks;
          }

          /* ── JOB 3 — THE MOLTEN SEAM EMITS. LAST, AND THE POSITION IS THE
           *    WHOLE OF "CONSTANT ALONG THE SEAM" ────────────────────────────
           *
           * Everything above this line is keyed on distance to lava: `near`,
           * `cb` and `tb` are all functions of `s`, and the trough MULTIPLIES.
           * Adding the seam before them would hand it a distance-to-lava axis
           * by the back door — the exact axis the reference does not have
           * (rho 0.0015, p 0.965) — so it goes after all of them.
           *
           * IT IS AFTER THE DEPTH GRADE TOO, for the reason the grade's own
           * block gives: atmospheric depth warms the stone's response to light,
           * but light emitted by molten rock is lava-coloured at any depth.
           * Grading it would grade the fire.
           *
           * `Ynog` and not the local Y: see the declaration. Dividing by
           * LIGHT_Y is what makes CRACK_A a MULTIPLE OF THE STONE'S OWN
           * LUMINANCE rather than an arbitrary quantity of red — identical in
           * form to the spill and the ember seat above, deliberately, because a
           * second way of saying "this much lava light" is a second thing to
           * get wrong. */
          if (seamW > 0) {
            var kc = CRACK_STONE_Y * Ynog * seamW / LIGHT_Y;
            R += LIGHT_LIN[0] * kc; G += LIGHT_LIN[1] * kc; B += LIGHT_LIN[2] * kc;
          }

        }
        o = (py * W + px) * 4;
        d[o] = enc(R); d[o + 1] = enc(G); d[o + 2] = enc(B); d[o + 3] = 255;
      }
    }
    surf.x.putImageData(im, 0, 0);
    /* the three populations, counted BY THE SHADER as it classified them, so
     * "the face ate this much lava" is read out of the code that painted it and
     * not out of a second implementation of the same threshold */
    recCounts = { face: faceN, stone: stoneN, lava: lavaN, tot: W * H,
                  /* B4's partial coverage, from the same pass — see edgeN */
                  edge: edgeN, edgeOn: edgeOn, edgeGate: edgeGate };
    recRaster = { cv: surf.cv, w: W, h: H, P: P };
    return recRaster;
  }

  /** THE SURFACE, PROJECTED. One drawImage per row, clipped to that row's own
   *  trapezoid.
   *
   *  A ROW IS DRAWN AT ITS NEAR EDGE'S WIDTH, which over-covers the trapezoid
   *  everywhere (the near edge is the widest), and the clip takes the overshoot
   *  off. Drawing at the mid-depth width instead would leave an uncovered sliver
   *  at the two near corners of every row. The cost is the same residual
   *  `texRowPat` already carries — the row's own convergence, 0.6% of a column
   *  across one row — spent in the direction that cannot open a hole.
   *
   *  HALF A SOURCE PIXEL OF VERTICAL OVERLAP, so neighbouring rows share their
   *  antialiased seam instead of leaving a hairline of slab between them. */
  function recessProject(x, grid, row0) {
    var R = recessRaster(grid);
    if (!R) return false;
    var P = R.P, row, hy = 0.5;
    x.save();
    x.beginPath(); boardOutline(x); x.clip();
    for (row = row0 || 0; row < ROWS; row++) {
      var xl = povX(0, row + 1), xr = povX(COLS, row + 1);
      var yT = povY(row), yB = povY(row + 1);
      var pxh = (yB - yT) / P;                       // logical px per source px
      var sy0 = row * P - hy, sy1 = (row + 1) * P + hy;
      var dy0 = yT - hy * pxh, dy1 = yB + hy * pxh;
      if (sy0 < 0) { dy0 += (0 - sy0) * pxh; sy0 = 0; }
      if (sy1 > R.h) { dy1 -= (sy1 - R.h) * pxh; sy1 = R.h; }
      x.save();
      x.beginPath();
      x.moveTo(povX(0, row) - 0.08, yT - 0.08);
      x.lineTo(povX(COLS, row) + 0.08, yT - 0.08);
      x.lineTo(povX(COLS, row + 1) + 0.08, yB + 0.08);
      x.lineTo(povX(0, row + 1) - 0.08, yB + 0.08);
      x.closePath();
      x.clip();
      x.drawImage(R.cv, 0, sy0, R.w, sy1 - sy0, xl, dy0, xr - xl, dy1 - dy0);
      x.restore();
    }
    x.restore();
    return true;
  }

  /* Set ONLY while the bake is painting. The two fill sites that carry a surface
   * read it; every other line of paintFloor and drawWallRow is untouched, which
   * is the point — the tiles replace two fillStyles and nothing else. */
  var texPaint = false;

  /* THE BAKE. The whole board, painted once into an offscreen canvas, at the
   * device density the window will be blitted at.
   *
   * WHY BAKE-ONCE-BLIT-WINDOW AND NOT A PATTERN PER FRAME. `drawFloor` already
   * had a `boardCache` blitted whole, and the follow camera BYPASSED it: the
   * slab depends on camX/camY now, so the cache could not be keyed. This
   * replaces that bypass instead of fighting it. The bake takes the camera OUT
   * by pinning it at the board's centre, so what is left is a pure function of
   * the LAYOUT and the device scale — and the live camera becomes a source
   * RECTANGLE into it rather than a repaint. Texture complexity is therefore
   * free at runtime: one drawImage per frame however much detail the tiles carry.
   *
   * IT IS 1:1. The bake is at `dscale * CAM_Z` device px per logical px, so the
   * window's source rect is exactly canvas.width x canvas.height source texels
   * into exactly that many device pixels — a straight copy, no resampling, and
   * the tile art reaches the phone at the density it was authored for.
   *
   * THE CAMERA IS PINNED, NOT SWITCHED OFF, AND THAT DISTINCTION IS THE WHOLE
   * FIDELITY OF THIS BAKE. Painting it in BASE space (CAM_ON false) and scaling
   * the result up is the obvious thing to do and it is WRONG: every line width,
   * every arc radius and every bleed in this renderer is a constant in LOGICAL
   * px, so scaling the paint scales those too and the lit rims come out CAM_Z
   * times too thick. Measured, that was 6.26% of the frame badly wrong against
   * the render Tim approved. Pinning `camX/camY` at the view centre instead
   * leaves the projection exactly as the live path computes it — same zoom, same
   * rim, same radius — and the extra `translate` below is only what puts the
   * board's own corner back at the bake's origin. The residual is then 0.19%.
   *
   * WHAT IS NOT IN IT. The GATE (it is state — a charge level and a lock, not a
   * surface) and the layer-clear FLASH (the flash inverts the board's ink, which
   * is the one thing a static bake cannot be). Both fall back to the paint path
   * they already had. Everything else — the slab, its rounded corners, the
   * checker, every south face, every contact shadow, every top face, every lit
   * rim and the maker's mark — is baked.
   *
   * THE WALLS DO NOT MOVE, so this survives a layer clear without a rebake:
   * `M.build()` reads the same LAYOUT every time and only the orbs are ever
   * removed (the same fact `occlusionTable` is built on). The key is the device
   * density alone. */
  var texBake = null;
  /* THE STONE THAT STANDS IN FRONT OF THE GATE, on its own small layer.
   *
   * WHY THIS EXISTS, AND IT IS NOT AN OPTIMISATION. The GATE cannot go in the
   * bake (it is a readout — a charge level and a lock), so render() draws it
   * after the blit. That puts it one step LATER in the painter's order than the
   * row loop did, and the row loop's order was load-bearing: the arch is set
   * into row 1's south face and its bloom is a 3.4 x dscale DEVICE-px shadow,
   * which the stone in the row in front of it used to paint over.
   *
   * MEASURED, NOT ARGUED. `_qa-followcam.mjs`'s lock check counts the device
   * pixels that respond to `round.phase.kind`; with the gate drawn last that
   * count went 1734 -> 2800 and its box widened from 72 to 107 device px, which
   * took a green check red. The bloom really was escaping.
   *
   * SO THE ORDER IS PUT BACK, at O(1): the rows NEARER than the GATE are baked a
   * SECOND time into a small transparent patch covering the arch's own box plus
   * its bloom, and that patch is blitted over the gate. Three drawImages a frame
   * instead of one, the third about 200 x 150 px. It carries EVERY row nearer
   * than the gate rather than just the next one, so it does not depend on an
   * argument about which row can reach — the small canvas does the clipping.
   *
   * The patch's transform offset is an INTEGER number of device pixels, so its
   * stone is antialiased on the same sub-pixel phase as the board bake's and
   * lands bit-identically on top of it. */
  var texFront = null;
  /* How many times the bake has actually RUN. Exported: "the bake happens ONCE,
   * not per frame" is a claim about a counter, and a probe that re-derived it
   * from frame timings would be measuring its own model. */
  var texBakes = 0;

  /* The LAYOUT the bake was painted from. paintFloor's lighting passes need the
   * grid and are called through one argument-less hook; this is that argument,
   * set for exactly the duration of the bake beside `texPaint`. */
  var texGrid = null;
  /* Did paintFloor put the RECESS down for this bake? drawWallRow reads it, and
   * so does bakeGateFront — the rows in front of the GATE come off the same
   * raster and not out of a wall loop that no longer draws walls. */
  var recPainted = false;

  function texBakeBoard(grid) {
    var k = dscale * CAM_Z;
    if (texBake && texBake.k === k) return texBake;
    var w = Math.ceil(VIEW_W * k), h = Math.ceil(VIEW_H * k);
    var surf = surface(w, h);
    if (!surf) return null;                                   // headless: no bake
    texDeriveTiles();          // crust + the five vein widths, once, from texLava
    /* PIN THE CAMERA AT THE VIEW CENTRE and shift the paint back by what that
     * costs. With `cam` at the centre, `povX(p) = p * CAM_Z - (VIEW_W/2)(CAM_Z-1)`
     * — so the board's own left edge lands at the bake's x = 0 once that constant
     * is translated back in, and a base-space point p sits at exactly `p * k`
     * device px. That identity is what makes the source rect below trivial. */
    var wasX = camX, wasY = camY, row;
    var ox = (VIEW_W / 2) * (CAM_Z - 1), oy = (VIEW_H / 2) * (CAM_Z - 1);
    camX = VIEW_W / 2; camY = VIEW_H / 2;
    texPaint = true;
    texGrid = grid;
    try {
      surf.x.setTransform(dscale, 0, 0, dscale, ox * dscale, oy * dscale);
      paintFloor(surf.x);
      var grad = wallGradient(surf.x, PAL.wall);   // the fallback if a pattern fails
      /* `null` for the state, which is how the GATE stays out: drawWallRow only
       * draws it when it is given one. */
      for (row = 0; row < ROWS; row++) drawWallRow(null, surf.x, grid, row, grad, false);
      texFront = bakeGateFront(grid, ox, oy);
    } finally {
      texPaint = false;
      texGrid = null;
      camX = wasX; camY = wasY;
    }
    texBake = { cv: surf.cv, k: k, w: w, h: h };
    texBakes++;
    return texBake;
  }

  /** The GATE's own box plus its bloom, re-baked with ONLY the rows nearer than
   *  the GATE in it. Called from inside texBakeBoard's pinned-camera block, so
   *  every povX/povY here is already in the bake's space.
   *
   *  `ox`/`oy` are that block's translate; the patch's own origin is subtracted
   *  as a WHOLE number of device pixels so the stone keeps the board bake's
   *  sub-pixel phase and overlays it exactly. */
  function bakeGateFront(grid, ox, oy) {
    var g0 = M.GATE.row, row;
    var yB = povY(g0 + 1);
    var xl = povX(M.GATE.col, g0 + 1), xr = povX(M.GATE.col + 1, g0 + 1);
    var cx = (xl + xr) / 2, half = (xr - xl) * 0.40;
    /* shadowBlur is in DEVICE px and skips the transform, so `GATE_GLOW * dscale`
     * device px is GATE_GLOW LOGICAL px here. Four blur radii plus the stroke is
     * well past where a gaussian has anything left. */
    var pad = GATE_GLOW * 4 + GATE_W * 2;
    var lx = cx - half - pad, ly = yB - GATE_RISE_Z - half - pad;
    var rx = cx + half + pad, ry = yB + pad;
    var bx = Math.floor((lx + ox) * dscale), by = Math.floor((ly + oy) * dscale);
    var w = Math.ceil((rx + ox) * dscale) - bx, h = Math.ceil((ry + oy) * dscale) - by;
    if (!(w > 0 && h > 0)) return null;
    var surf = surface(w, h);
    if (!surf) return null;
    surf.x.setTransform(dscale, 0, 0, dscale, ox * dscale - bx, oy * dscale - by);
    /* THE ROWS IN FRONT OF THE GATE COME OFF THE SAME RASTER. Under THE RECESS
     * there is no wall loop left to re-run — the surface is a field, so "every
     * row nearer than the gate" is a row RANGE into the projection and not a
     * different code path. Same pixels, same sub-pixel phase, by construction. */
    if (recPainted) {
      recessProject(surf.x, grid, g0 + 1);
      return { cv: surf.cv, bx: bx, by: by, w: w, h: h };
    }
    var grad = wallGradient(surf.x, PAL.wall);
    for (row = g0 + 1; row < ROWS; row++) drawWallRow(null, surf.x, grid, row, grad, false);
    return { cv: surf.cv, bx: bx, by: by, w: w, h: h };
  }

  /* ── THE PLATE BEHIND THE SLAB ─────────────────────────────────────────────
   *
   * WHY IT EXISTS NOW AND DID NOT BEFORE. At POV_KX 1 the board was a rectangle
   * exactly as wide as the view, so the canvas was always full. At 1.3125 it is
   * a TRAPEZOID: the far row is 176 base px against a 202 px view, so as soon as
   * the camera clamps against the left or right edge of the board a wedge of
   * canvas opens beside the far rows — measured at up to 39 CSS px on a 377 px
   * panel. Through that wedge you saw the bezel, which reads as the board having
   * a hole in it rather than as a world.
   *
   * IT IS A DARK PLATE AND NOTHING ELSE. Tim descoped the cavern: no lava falls,
   * no mushrooms, no steam. This is cooled rock, far away and unlit, and its
   * whole job is to be something rather than nothing.
   *
   * IT MOVES SLOWER THAN THE BOARD, which is the only reason it reads as being
   * BEHIND rather than as a border painted on the canvas. PARALLAX_K of the
   * board's own window offset — one number, module-const, and it is a function
   * of the camera and of nothing else, so a settled board still does not move.
   *
   * IT IS BAKED AT A QUARTER DENSITY, deliberately: it carries no detail the eye
   * can resolve at this value, it is behind everything, and a full-density plate
   * would cost as much memory as the board. 0.28 Mpx / 1.1 MiB against the
   * board's 5.9 Mpx / 22.5 MiB. */
  var PARALLAX_K = 0.42;
  var PLATE_DIV = 4;
  var PLATE_CELLS = 5.5;
  /* THE GRAIN — the second crust pass, laid AFTER the darkening gradient so the
   * fade cannot crush it. Solved against a pre-registered pair of bars rather
   * than picked: the exposed region must stay DARKER THAN THE DARKEST STONE
   * (Tim's bar, board p01) and must show a texture contrast the eye can find.
   * A coarser repeat than PLATE_CELLS on purpose — this is a cavern wall metres
   * behind the slab, and matching the board's own stone scale would read as
   * more board. `output/pitch/cave.mjs` is the instrument; do not retune these
   * by eye, re-run it. */
  var PLATE_GRAIN_A = 0.16;
  var PLATE_GRAIN_CELLS = 9.0;
  /* THE SINK — one black wash AFTER the grain, so it scales the level and the
   * grain's contrast TOGETHER. The grain is a normal composite, so it lifts the
   * cavern as well as texturing it: at GRAIN_A 0.16 the exposed region measured
   * median 0.00579 against the board's darkest-stone p01 of 0.00550, i.e. it
   * broke Tim's bar to buy the texture. Lowering GRAIN_A would trade the
   * contrast away one-for-one; a wash trades neither, it just moves both down.
   *
   * SOLVED, NOT NUDGED. Compositing is in sRGB, so a black wash at alpha a
   * scales relative luminance by about (1 - a)^2.4. Wanting the median at
   * ~0.0040 from 0.00579 is a factor of 0.69, so a = 1 - 0.69^(1/2.4) = 0.143.
   * Verified by re-running output/pitch/cave.mjs, which is the only thing
   * allowed to say whether it landed. */
  var PLATE_SINK_A = 0.15;
  var plateBake = null;

  function bakePlate() {
    var k = dscale * CAM_Z / PLATE_DIV;
    /* ── THE CACHE KEY INCLUDES THE CRUST, AND IT HAD TO ──────────────────────
     * `render()` calls drawPlate() BEFORE drawBoardTex(), and the crust is
     * derived lazily by the board's own bake — so on the very first frame
     * texCrust is still null, both crust passes below are skipped, and the
     * plate caches as a bare fill plus a gradient. Keying only on `k` meant it
     * never re-derived: the cavern has been shipping FLAT since the plate was
     * written, and no amount of tuning PLATE_ROCK_A could have shown up.
     *
     * Found by making the plate magenta and looking (output/pitch/platewho.mjs)
     * after a grain pass changed the exposed region by exactly nothing — to
     * five decimal places, which is not a tuning problem, it is a change that
     * never ran. The zoom-cycle "rebake" I tried first proved nothing, because
     * returning the zoom to 1.62 returns `k` to the same value and hits the
     * same cache. */
    if (plateBake && plateBake.k === k && plateBake.crust === !!texCrust) return plateBake;
    var w = Math.ceil(VIEW_W * k), h = Math.ceil(VIEW_H * k);
    var surf = surface(w, h);
    if (!surf) return null;
    var x = surf.x;
    x.fillStyle = PAL.pit;
    x.fillRect(0, 0, w, h);
    if (texCrust) {
      var p = x.createPattern(texCrust, 'repeat');
      if (p && p.setTransform && typeof DOMMatrix !== 'undefined') {
        var t = (w / COLS) * PLATE_CELLS;
        p.setTransform(new DOMMatrix().scaleSelf(t / texCrust.width, t / texCrust.width));
        x.globalAlpha = PLATE_ROCK_A;
        x.fillStyle = p;
        x.fillRect(0, 0, w, h);
        x.globalAlpha = 1;
      }
    }
    /* darkest at the far edge, where the cavern goes away from the light */
    var g = x.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, fade(PAL.bg, PLATE_FADE_A));
    g.addColorStop(1, fade(PAL.bg, PLATE_FADE_A * 0.45));
    x.fillStyle = g;
    x.fillRect(0, 0, w, h);
    /* ── THE GRAIN GOES ON AFTER THE FADE, AND THAT IS THE WHOLE FIX ──────────
     * The crust above is laid down BEFORE the darkening gradient, so the fade
     * crushes it: measured in the exposed region at POV_KX 1.7224, the plate's
     * texture contrast (p95 - p05 of relative luminance) was 0.00009 — flat to
     * three decimal places, a void rather than rock. The plate was doing the
     * half of its job it was written for (it IS darker than the darkest stone:
     * 0.00236 against the board's p01 of 0.00550) and none of the other half.
     *
     * A second, lighter pass of the SAME crust after the gradient gives the
     * grain back without lifting the level, because the two knobs are now
     * separate: PLATE_FADE_A sets how dark the cavern is, PLATE_GRAIN_A sets
     * how much rock you can see in it. Tim's bar — darker than the darkest
     * stone — is the constraint on the first and is re-measured by
     * output/pitch/cave.mjs, which is where both numbers above come from.
     *
     * NOT A NEW BAKE. This is the plate that already exists, at the same
     * quarter density, with one extra fillRect at bake time. Per frame it is
     * still the one drawImage drawPlate() already did. */
    if (texCrust && PLATE_GRAIN_A > 0) {
      var pg = x.createPattern(texCrust, 'repeat');
      if (pg && pg.setTransform && typeof DOMMatrix !== 'undefined') {
        var tg = (w / COLS) * PLATE_GRAIN_CELLS;
        pg.setTransform(new DOMMatrix().scaleSelf(tg / texCrust.width, tg / texCrust.width));
        x.globalAlpha = PLATE_GRAIN_A;
        x.fillStyle = pg;
        x.fillRect(0, 0, w, h);
        x.globalAlpha = 1;
      }
    }
    if (PLATE_SINK_A > 0) {
      x.fillStyle = fade(PAL.bg, PLATE_SINK_A);
      x.fillRect(0, 0, w, h);
    }
    plateBake = { cv: surf.cv, k: k, w: w, h: h, crust: !!texCrust };
    return plateBake;
  }

  /** The plate, blitted under the board at PARALLAX_K of its travel. */
  function drawPlate() {
    if (!TEX_ON || !CAM_ON || !canvas || !canvas.width) return;
    var p = bakePlate();
    if (!p) return;
    var kb = dscale * CAM_Z;
    var sx = (camX - CAM_HX) * kb * PARALLAX_K / PLATE_DIV;
    var sy = (camY - CAM_HY) * kb * PARALLAX_K / PLATE_DIV;
    var sw = canvas.width / PLATE_DIV, sh = canvas.height / PLATE_DIV;
    if (sx < 0) sx = 0; else if (sx + sw > p.w) sx = p.w - sw;
    if (sy < 0) sy = 0; else if (sy + sh > p.h) sy = p.h - sh;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(p.cv, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
    ctx.restore();
  }

  /** THE WINDOW. One drawImage: the slice of the baked board the camera is
   *  looking at, into the whole canvas. Returns false if the textured board
   *  cannot be painted, and the caller then walks the untouched flat path.
   *
   *  THE SOURCE ORIGIN IS ROUNDED TO A WHOLE TEXEL, deliberately. A fractional
   *  source rect makes drawImage resample — a half-texel box blur over the whole
   *  board, whose strength would change with the camera, i.e. a board that
   *  breathes when you walk. Rounding costs at most half a DEVICE pixel of slip
   *  between the board and the sprites drawn over it (0.06 logical px, 0.008 of
   *  a tile) and buys a straight copy. It is also constant while the camera is
   *  at rest, which is most frames, so nothing shimmers. */
  function drawBoardTex(s, flash) {
    if (!TEX_ON || !CAM_ON || flash || CAM_Z < 1 || !texReady()) return false;
    if (!canvas || !canvas.width) return false;
    var b = texBakeBoard(s.grid);
    if (!b) return false;
    var sw = canvas.width, sh = canvas.height;
    if (sw > b.w || sh > b.h) return false;
    var sx = Math.round((camX - CAM_HX) * b.k);
    var sy = Math.round((camY - CAM_HY) * b.k);
    if (sx < 0) sx = 0; else if (sx + sw > b.w) sx = b.w - sw;
    if (sy < 0) sy = 0; else if (sy + sh > b.h) sy = b.h - sh;
    texWinX = sx; texWinY = sy;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(b.cv, sx, sy, sw, sh, 0, 0, sw, sh);
    ctx.restore();
    return true;
  }
  /* Where the last window blit read from, so the GATE's front patch lands on the
   * same board pixels the board did. Kept here rather than recomputed, so the
   * two can never drift by a rounding. */
  var texWinX = 0, texWinY = 0;

  /** The stone in front of the GATE, put back over it. See texFront. */
  function drawBoardTexFront() {
    if (!texFront) return;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(texFront.cv, 0, 0, texFront.w, texFront.h,
                  texFront.bx - texWinX, texFront.by - texWinY, texFront.w, texFront.h);
    ctx.restore();
  }

  /* THE MONEY LAYER'S PREVIEW SWITCH. See the note at its one consumer, the
   * `if (DOTS_DRAW)` guard on the drawCoinRow loop in render(). Declared here,
   * beside the coin sheet, so it is found by anyone reading the money layer. */
  var DOTS_DRAW = true;
  var COIN_CELL = 0, COIN_CELLS = 0;
  var coinLive = null, coinDead = null;
  (function () {
    var S = root.SwoobahCoinSheet;
    if (!S || typeof Image === 'undefined') return;
    COIN_CELL = S.CELL; COIN_CELLS = S.CELLS;
    coinLive = new Image(); coinLive.src = S.live;
    coinDead = new Image(); coinDead.src = S.dead;
  })();

  /** The sheet to paint `dead` coins from, or NULL if it cannot be painted yet.
   *
   *  A DATA URI STILL DECODES ASYNCHRONOUSLY. It is same-origin and it never
   *  hits the network, but it is not ready on the frame it is assigned, and the
   *  board must never render without money on it — not for one frame. Until
   *  BOTH sheets report decoded this returns null and drawCoinRow falls back to
   *  the procedural coin, which is why that code is still here.
   *
   *  BOTH, not either. The lock signal is the whole field going grey; a live
   *  sheet that had decoded while the dead one had not would show a locked
   *  board still paying gold, which is the one thing a lock signal may not do.
   *
   *  `complete && naturalWidth` is the browser's own answer and it is read
   *  live, per frame — cheap (two property reads per row), and it means there
   *  is no second flag to fall out of step with the images themselves. */
  function coinSheet(dead) {
    if (!coinLive || !coinDead) return null;
    if (!coinLive.complete || !coinLive.naturalWidth) return null;
    if (!coinDead.complete || !coinDead.naturalWidth) return null;
    return dead ? coinDead : coinLive;
  }

  /** THE SPIN: ONE cell index for the WHOLE BOARD, and it is a function of the
   *  frame counter and nothing else.
   *
   *  RG-C5 IS STRUCTURAL HERE, not a comment. The index cannot vary with the
   *  rung, the wager, the multiplier or the session because none of those is in
   *  scope — the only argument is the state's frame counter. A per-coin phase
   *  offset would be a defect of the same family: the board spins in sync, so
   *  the field reads as one object turning rather than as 509 independent
   *  animations, and no coin can ever be made to look more alive than another. */
  function coinCell(s) {
    if (boardIsSettled(s)) return COIN_REST_CELL;
    return Math.floor(s.frame / COIN_SPIN_F) % COIN_CELLS;
  }

  function setupCanvas() {
    canvas = document.getElementById('screen');
    /* ALPHA ON. The slab has rounded outer corners and throws its own shadow;
     * both need the bezel to show through, or the board is a rounded rectangle
     * sitting inside a visible black square. */
    ctx = canvas.getContext('2d');
    resize();
    window.addEventListener('resize', resize);
  }

  /** Total horizontal padding of the bezel, measured rather than assumed. */
  function stagePadX(wrap) {
    if (typeof window === 'undefined' || !window.getComputedStyle) return STAGE_PAD * 2;
    var cs = window.getComputedStyle(wrap);
    var l = parseFloat(cs.paddingLeft), r = parseFloat(cs.paddingRight);
    if (!isFinite(l) || !isFinite(r)) return STAGE_PAD * 2;
    return l + r;
  }

  function resize() {
    var wrap = document.getElementById('stage');
    /* Height must come from the VIEWPORT, not from #stage — the stage sizes
     * itself to the canvas, so reading its height to size the canvas is a
     * chicken-and-egg that pins the board at its minimum.
     *
     * WIDTH still binds on a phone and HEIGHT still binds on desktop, but there
     * is no `floor()` any more, and that is the whole point of the change: the
     * board takes exactly the space it is given. At 412x915 that is 396 CSS px
     * and at 393x852 it is 377 — two different numbers, where the integer
     * quantiser used to force both phones down to the same 373.
     *
     * The backing store is sized in DEVICE pixels and the CSS size is derived
     * back from it, so the mapping is exactly 1:1 and nothing is resampled. */
    var dpr = window.devicePixelRatio || 1;
    var availW = wrap.clientWidth - stagePadX(wrap);
    var availH = Math.min(window.innerHeight * BOARD_H_FRAC, BOARD_H_CAP);
    var cssW = Math.min(availW, availH * (VIEW_W / VIEW_H));
    if (!(cssW > BOARD_W_MIN)) cssW = BOARD_W_MIN;      // pre-layout / hidden
    var devW = Math.round(cssW * dpr);
    dscale = devW / VIEW_W;
    var devH = Math.round(VIEW_H * dscale);
    canvas.width = devW;
    canvas.height = devH;
    canvas.style.width = (devW / dpr) + 'px';
    canvas.style.height = (devH / dpr) + 'px';
    cssScale = dscale / dpr;
    /* The element's corner tracks the SLAB's corner, in CSS px, so the
     * box-shadow that stands in for the board's drop shadow follows the same
     * silhouette the canvas draws. A fixed CSS radius would be right at one
     * scale and wrong at the other two. PAD is added so the element's rounded
     * corner sits just outside the board's and cannot clip it. */
    canvas.style.borderRadius = ((SLAB_CORNER + PAD) * cssScale).toFixed(2) + 'px';
    boardCache = null;                                  // scale changed, repaint
    texBake = null;                                     // and rebake at the new density
  }

  function render(s) {
    S_CAST = s;
    /* THE FIRST FRAME HAS TO BE FRAMED. `tick` owns the camera, but a probe is
     * entitled to call render() against a state that has never been ticked (a
     * dozen `_qa-*` scripts do exactly that), and a camera still sitting at the
     * view centre would frame the middle of the board instead of the player. So
     * the first render CUTS onto the target — the same cut a teleport gets, for
     * the same reason: there is nothing to interpolate from. */
    if (CAM_ON && !camReady) camCut(s);
    var cw = canvas.width, ch = canvas.height;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cw, ch);
    /* ONE transform, applied once: logical units in, device pixels out. Every
     * draw function below still speaks `col * TILE`. */
    ctx.setTransform(dscale, 0, 0, dscale, 0, 0);

    /* FAR TO NEAR, IN THREE PASSES — see NEVER-OCCLUDE above.
     *
     * It used to be ONE pass of coins-entities-stone per row, which gives the
     * stone real occlusion over both. It still gives the stone real occlusion
     * over STONE and over the GROUND, which is where the depth comes from — but
     * the money and the cast now come out from under it, because a 1-wide
     * corridor cannot afford to lose a whole row to the block in front of it.
     *
     *   1  every row of stone, far to near   (occludes stone + ground)
     *   2  every row of coins, far to near   (x-rayed where stone is in front)
     *   3  every row of cast,  far to near   (never dimmed)
     *
     * Within passes 2 and 3 the row is still the depth key, so a near hunter
     * still covers a far one and the cast still covers the coin it is standing
     * on. Only stone-over-cast is given up, and that is the trade. */
    var flash = boardFlash(s);
    var body = flash ? PAL.wallLit : PAL.wall;
    var row;
    /* THE BOARD, one of two ways. Textured: one drawImage of the window into the
     * bake, then the GATE — which is the one thing on the board that is state
     * rather than surface and therefore cannot be baked. Flat: the untouched
     * path, floor then every row of stone, with the GATE drawn inside its own
     * row exactly as before.
     *
     * THE GATE IS SANDWICHED, NOT APPENDED. Drawing it after the whole board
     * would let its bloom sit on stone that used to cover it — measured at
     * 1734 -> 2800 device pixels of extra response, which took
     * `_qa-followcam.mjs`'s lock check red. So the rows NEARER than the gate go
     * back over it from their own small baked patch, and the painter's order the
     * row loop had is restored exactly. */
    /* THE PLATE, first, under everything. It only paints where the board does
     * not reach — the wedges the trapezoid opens beside the far rows — because
     * the board blit is opaque and lands on top of it. */
    drawPlate();
    if (!drawBoardTex(s, flash)) {
      drawFloor(s);
      var grad = wallGradient(ctx, body);
      for (row = 0; row < ROWS; row++) drawWallRow(s, ctx, s.grid, row, grad, flash);
    } else {
      drawGate(s);
      drawBoardTexFront();
    }
    /* THE GATE'S LIGHT, between the stone and the money — see drawGateGlow. It
     * is placed HERE and not with the overlays for a reason that is structural
     * rather than aesthetic: after this line every coin and every character is
     * painted over it at full alpha, so an additive wash cannot reach one
     * coin's own pixels. The banner plate's 44 damaged coins are the defect
     * this ordering exists to not repeat. */
    drawGateGlow(s);
    /* ── THE MONEY LAYER, AND THE ONE SWITCH THAT HIDES IT ────────────────────
     * DOTS_DRAW is a PREVIEW FLAG AND NOTHING ELSE. Tim's standing rule
     * (2026-08-21): every art-judgment sheet renders DOTS OFF as the primary and
     * with-dots as the companion, because in every crop so far the ember grid and
     * its rings dominate the eye and the pools and stone bodies were being judged
     * through a curtain of money. The board is judged as a PLACE first and the
     * money layer on top second.
     *
     * ⚠ IT IS RENDER-ONLY, AND THE PLACEMENT IS WHAT MAKES THAT TRUE. This is a
     * DRAW call, the last consumer of the money layer and the only one. The grid,
     * the dot count, `s.grid.remaining`, every collection test and every payout
     * read `s.grid` and are upstream of it — nothing below this line is ever
     * asked a question by the game. Suppressing it changes what a CAMERA sees and
     * cannot change what the RUN does. THE MONEY IS NOT A DRAWING.
     *
     * It also invalidates NO cache, unlike the recess seams: the money layer is
     * painted per frame and never baked, so there is nothing to drop.
     *
     * DEFAULT true. A preview flag whose default hid the money would be a
     * shipping defect wearing a debug switch's clothes. */
    if (DOTS_DRAW) for (row = 0; row < ROWS; row++) drawCoinRow(s, row);
    for (row = 0; row < ROWS; row++) drawEntityRow(s, row);
    /* LAST before the banner, and over everything: the bolt crosses walls, the
     * den, hunters and coins alike. Drawing it under the maze would make it a
     * thing moving THROUGH corridors, which is the one reading this beat cannot
     * afford — nothing about it may look navigable. Under the camera that is
     * also the one object exempt from the row loop, deliberately: it is not on
     * the board, it is crossing in front of it. */
    drawPursuer(s);
    drawOverlays(s);
  }

  /** Everything standing in row `row`, in the order it may occlude: hunters,
   *  then the player, then the Warden's dot (which is the last thing left on
   *  the board and must never be buried by a corpse drawn over it). */
  function drawEntityRow(s, row) {
    drawHunters(s, row);
    drawPlayer(s, row);
    drawWarden(s, row);
  }

  /** Is (c,r) a wall, treating everything OFF the board as open?
   *
   *  Deliberately not `M.isWall`, which reports out-of-range rows as solid and
   *  wraps columns through the tunnels. For DRAWING, off-board is open air:
   *  that is what rounds the four outer corners of the slab, and what puts a
   *  finished edge on the eight wall stubs that flank the two tunnel mouths. */
  function wallAt(grid, c, r) {
    if (c < 0 || c >= COLS || r < 0 || r >= ROWS) return false;
    return M.isWall(grid, c, r);
  }

  /* ── NEVER-OCCLUDE: WHY THE MONEY AND THE CAST LEFT THE ROW LOOP ───────────
   *
   * Tim, on the wall height: "all dots have to be seen and the character
   * eventually also." Measured, that is geometrically impossible to satisfy
   * with height alone. A dot sits at its tile's CENTRE — half a row behind the
   * tile's south edge — and a row draws only POV_SQUASH of a tile deep, so a
   * dot clears the stone in front of it only while the wall is shorter than
   * 0.30 x POV_SQUASH = 0.15 tiles. That is a 2.5px lip, not a wall. At Tim's
   * own template height of 1.15 tiles, 175 of 505 dots — 34.7% — never reach
   * the screen at all, and at the 0.50 tile the board ships at a wall still
   * hides exactly 1.0 row, which is exactly one whole east-west corridor.
   * THERE IS NO HEIGHT THAT SOLVES THIS on a lattice whose corridors are one
   * tile wide. Lowering the wall until the dots appear means having no walls.
   *
   * So the walls stop being ALLOWED to hide them. Stone occludes stone and
   * ground, in strict painter's order — that is what carries the depth, and it
   * is untouched. The dots and the cast are drawn AFTER all of it and always
   * reach the screen. A dot the stone would have covered is drawn THROUGH it:
   * same position, dimmed, with a dark ring, so it reads as "behind that
   * block" rather than as floating on top of it. It is the standard x-ray
   * silhouette every 3D game with collectibles behind geometry uses.
   *
   * WHAT THIS BUYS is not readability, it is FREEDOM: wall height is now a
   * pure art choice, because nothing about the game's legibility depends on it
   * any more. The camera can go back to the template's 1.15 tiles the moment
   * the art wants it, and no dot moves.
   *
   * The cast is NOT dimmed. A coin you cannot quite see costs you a coin; a
   * player or a hunter you cannot quite see costs you the run, and this game
   * kills you on contact. At 0.50 tile the point is nearly moot anyway — a
   * sprite stands 1.75 tiles and the wall is 0.50, so only its feet were ever
   * behind stone — but it is stated rather than assumed, and step 4 of the
   * HANDOFF measures it in real pixels rather than trusting this sentence. */

  /** For every tile, the SCREEN Y of the TOP of the nearest stone to its SOUTH
   *  (between it and the camera), or +Infinity where there is none.
   *
   *  Only the NEAREST wall south needs testing: `povY` increases with depth, so
   *  the nearest wall's top edge is the HIGHEST on screen of any wall south of
   *  the tile. If that one does not reach the dot, none behind it can.
   *
   *  Walls do not move for the life of a grid — only orbs are removed — so this
   *  is built ONCE per layer and cached on the grid, not recomputed per frame.
   *  A per-coin southward scan would be ~25k iterations a frame on a 505-dot
   *  board, which is exactly the kind of cost that shows up as a dropped frame
   *  on a phone three sessions later. */
  function occlusionTable(grid) {
    if (grid._occTop) return grid._occTop;
    var t = new Float64Array(COLS * ROWS), c, r, top;
    for (c = 0; c < COLS; c++) {
      top = Infinity;
      for (r = ROWS - 1; r >= 0; r--) {
        t[r * COLS + c] = top;                       // rows SOUTH of r only
        if (wallAt(grid, c, r)) top = povY(r) - POV_WALL_Z;
      }
    }
    grid._occTop = t;
    return t;
  }

  /** Would stone have covered something drawn at tile (col,row) with half-height
   *  `ry` on screen? */
  function behindStone(grid, col, row, ry) {
    return occlusionTable(grid)[row * COLS + col] < povCY(row) + ry;
  }

  /* ── THE CORNER RULE IS GONE, AND SO IS ITS GATE ───────────────────────────
   * It said: a corner is rounded ONLY where both of its neighbours are empty,
   * and that predicate fused 600 identical 8x8 tiles into one continuous slab.
   * It died with `roundRect` — every wall tile is a TRAPEZOID now, and there is
   * no argument list that expresses a converging quad — but `slabCorners()` and
   * the check that pinned it outlived the render by three sessions. Tim retired
   * both on 14 Aug. The gate was NOT vacuous (removing the export turned it red,
   * alone); it was a faithful unit test of a function nothing called, which is
   * worse in one specific way: a green line reading "THE CORNER RULE" is read by
   * the next session as proof that corners round, when nothing drew one.
   *
   * What says "this is one mass and not a grid of tiles" is the EXTRUSION:
   * neighbouring blocks share a top face at the same height and only the
   * outermost of a run gets a south face, so a run of stone reads as one solid
   * from its silhouette rather than from its corner radii.
   *
   * IF THE MARBLE / SANDBRICK KIT LANDS, the four-neighbour test comes back —
   * but as `wallMask()` returning the mask itself, not roundRect radii, and
   * extended to eight neighbours: the board carries 13 four-neighbour classes
   * and 25 once concave diagonals count, and 33 tiles get the wrong edge from a
   * four-mask. That is a different function with a different gate (a PIXEL one),
   * which is why reviving this one was not the way to get there. */

  /* `traceWalls()` and `withShadow()` ARE GONE.
   *
   * traceWalls built the whole wall set as ONE compound roundRect path, which
   * was the right shape for a board painted in a single pass and is the wrong
   * shape for one painted row by row: a compound path cannot be interleaved with
   * the things it has to occlude. withShadow existed only to blur that path
   * twice, and those two passes were the expensive part of the old frame.
   *
   * The one fact worth keeping from withShadow's comment, because it is still
   * live in drawGate(): SHADOW PARAMETERS DO NOT GO THROUGH THE TRANSFORM.
   * Every other number in this section is logical and is carried into device
   * pixels by the single `setTransform(dscale)`; shadowBlur/OffsetX/OffsetY are
   * the one exception in the whole 2D API and must be multiplied by `dscale`
   * by hand. Verified rather than assumed (`_qa-shadowprobe.mjs`): the same
   * 10-unit shadowOffsetY lands at device y=59 under setTransform(1) AND under
   * setTransform(3). */

  /** Trace the projected board's outline — a TRAPEZOID with the slab's own
   *  rounded outer corners, which is what the canvas element's border-radius is
   *  tracking (see `resize()`). roundRect cannot express it; arcTo can. */
  function boardOutline(x) {
    var pts = [
      [povX(0, 0), povY(0)], [povX(COLS, 0), povY(0)],
      [povX(COLS, ROWS), povY(ROWS)], [povX(0, ROWS), povY(ROWS)],
    ];
    var n = pts.length, i, a = pts[n - 1], b = pts[0];
    x.moveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
    for (i = 0; i < n; i++) {
      b = pts[i];
      var c = pts[(i + 1) % n];
      x.arcTo(b[0], b[1], c[0], c[1], SLAB_CORNER);
    }
    x.closePath();
  }

  /**
   * Paint the FLOOR into `x` — the slab and its checker, and nothing else.
   *
   * This is everything that is left of the old cached board: the walls moved out
   * of the cache the moment they had to be interleaved with the entities they
   * occlude. What remains depends on nothing that changes at all (not even the
   * layer-clear flash, which only ever touched the stone), so it is still
   * painted once per size and blitted thereafter.
   */
  /* ── HOW MUCH POOL-LIGHT REACHES A CORRIDOR CELL ───────────────────────────
   * The lava is the ONLY light source, so a stretch of causeway with a hot pool
   * beside it is warm and a stretch out at the board's rim, where the field has
   * cooled to nothing, is nearly black. Inverse-square-ish over a small
   * neighbourhood, normalised by the same weights so a cell hemmed in by hot
   * stone reaches 1 and a cell with one hot neighbour does not. */
  var FLOOR_LIT_R = 2;
  var FLOOR_SPILL_A = 0.30;      // the warm wash at full light
  var FLOOR_DARK_A = 0.50;       // the dim at no light — this is the "vignette"
  var LIT_BUCKETS = 12;          // quantised so the whole board is 2x12 fills
  function floorLit(grid, c, r) {
    var sum = 0, wsum = 0, dc, dr, w, d2;
    for (dr = -FLOOR_LIT_R; dr <= FLOOR_LIT_R; dr++) {
      for (dc = -FLOOR_LIT_R; dc <= FLOOR_LIT_R; dc++) {
        d2 = dc * dc + dr * dr;
        if (d2 === 0 || d2 > FLOOR_LIT_R * FLOOR_LIT_R + 0.5) continue;
        w = 1 / (1 + d2);
        wsum += w;
        if (wallAt(grid, c + dc, r + dr)) sum += w * heatAt(c + dc, r + dr);
      }
    }
    return wsum ? sum / wsum : 0;
  }

  /**
   * Paint the FLOOR into `x` — the slab, its checker, and (in the bake only)
   * the light the pools throw onto it.
   *
   * This is everything that is left of the old cached board: the walls moved out
   * of the cache the moment they had to be interleaved with the entities they
   * occlude. What remains depends on nothing that changes at all (not even the
   * layer-clear flash, which only ever touched the stone), so it is still
   * painted once per size and blitted thereafter.
   */
  function paintFloor(x) {
    var c, r, i;

    /* 0 — THE RECESS OWNS THE WHOLE SURFACE, and that is the change. Stone and
     *     lava are two sides of ONE field, so they cannot be painted by two
     *     passes that do not know about each other — the lip is literally the
     *     boundary between them and has to be drawn from both sides at once.
     *     When this fires, `drawWallRow` has nothing left to paint but the GATE
     *     and the maker's mark: there is no block to extrude. */
    recPainted = false;
    if (RECESS_ON && texPaint && texGrid && recessProject(x, texGrid)) {
      recPainted = true;
      return;
    }

    /* 1 — THE SLAB. The corridor floor, with the board's own soft outer
     *     corners. Its shadow onto the bezel is the element's box-shadow (see
     *     the PAD comment at the top of the file) — keeping it out here is what
     *     lets the margin be 1px instead of 4, which is 3.4% of the maze back
     *     on the one device that had none to spare.
     *
     *     TEXTURED, IT IS ONE FILL PER ROW rather than one for the slab. See
     *     texRowPat: a single whole-board pattern is only correct while povX is
     *     affine independently of depth, and at POV_KX 1.3125 it is not. Fifty
     *     fills, at bake time, once. */
    if (texPaint && texFloor) {
      x.save();
      x.beginPath(); boardOutline(x); x.clip();
      for (r = 0; r < ROWS; r++) {
        x.beginPath();
        var yT = povY(r) - 0.06, yB = povY(r + 1) + 0.06;
        x.moveTo(povX(-1, r), yT); x.lineTo(povX(COLS + 1, r), yT);
        x.lineTo(povX(COLS + 1, r + 1), yB); x.lineTo(povX(-1, r + 1), yB);
        x.closePath();
        x.fillStyle = texRowPat(x, texFloor, r, 0) || PAL.floor;
        x.fill();
        x.globalAlpha = TEX_BEAT_A;
        x.fillStyle = texRowPat2(x, texFloor, r, 0) || PAL.floor;
        x.fill();
        x.globalAlpha = 1;
      }
      x.restore();
    } else {
      x.beginPath();
      boardOutline(x);
      /* `|| PAL.floor` is not decoration: a context that cannot make a pattern
       * (a stubbed one, an old engine) paints the flat colour rather than
       * nothing. */
      x.fillStyle = (texPaint && texRowPat(x, texFloor, 0, 0)) || PAL.floor;
      x.fill();
    }

    /* 2 — the corridor floor's checker. Two neighbouring cells differ by 1.8%
     *     of white: at rest you do not see it, in motion it gives the corridors
     *     a measurable width. Batched into one path, one trapezoid per cell —
     *     and the checker is now also the clearest read of the convergence
     *     itself, because it is the only thing on the board drawn on every tile.
     *     The bleed closes the hairline between neighbouring trapezoids. */
    x.save();
    x.beginPath();
    boardOutline(x);
    x.clip();
    x.beginPath();
    for (r = 0; r < ROWS; r++) {
      for (c = 0; c < COLS; c++) {
        if (((Math.floor(c / CHECKER) + Math.floor(r / CHECKER)) & 1) !== 0) continue;
        povCell(x, c, r, 0, 0.05);
      }
    }
    x.fillStyle = PAL.floorLift;
    x.fill();
    x.restore();

    /* 3 — THE POOLS' LIGHT ON THE CAUSEWAY, and its absence. Baked only: this
     *     is a property of the LAYOUT (which cells are hot stone) and of nothing
     *     that changes, so it belongs in the one-off paint and not in a frame.
     *
     *     TWO PASSES, BOTH BUCKETED. Every open cell is put in one of twelve
     *     light buckets and each bucket is ONE path and ONE fill, so the whole
     *     board's lighting costs 24 fills rather than 1052. The dim pass is what
     *     takes the board's outer edges to near-black — there is no lava out
     *     there, so nothing lights them. It is not a vignette laid over the
     *     frame; scope item 9 (post-FX) is cut and this is not it. */
    if (!texPaint || !texGrid) return;
    var bins = [], b;
    for (i = 0; i <= LIT_BUCKETS; i++) bins.push(null);
    for (r = 0; r < ROWS; r++) {
      for (c = 0; c < COLS; c++) {
        if (wallAt(texGrid, c, r)) continue;
        b = Math.round(floorLit(texGrid, c, r) * LIT_BUCKETS);
        (bins[b] || (bins[b] = [])).push(c, r);
      }
    }
    x.save();
    x.beginPath(); boardOutline(x); x.clip();
    for (b = 0; b <= LIT_BUCKETS; b++) {
      if (!bins[b]) continue;
      var lit = b / LIT_BUCKETS;
      x.beginPath();
      for (i = 0; i < bins[b].length; i += 2) povCell(x, bins[b][i], bins[b][i + 1], 0, 0.06);
      if (lit < 1) {
        x.fillStyle = fade(PAL.pit, FLOOR_DARK_A * (1 - lit) * (1 - lit));
        x.fill();
      }
      if (lit > 0) {
        x.globalCompositeOperation = 'lighter';
        x.fillStyle = fade(PAL.wall, FLOOR_SPILL_A * lit * lit);
        x.fill();
        x.globalCompositeOperation = 'source-over';
      }
    }
    x.restore();

    /* 4 — THE EMBER SEATS. Every dot on this board is a live coal sitting on
     *     the causeway, and a coal warms the stone it sits on. One low warm
     *     patch per dot position, baked, batched into one fill per row.
     *
     *     IT IS THE LAYOUT'S DOTS, NOT THE LIVE GRID'S, and that is deliberate:
     *     a bake triggered mid-run (a rotation changes dscale and re-bakes) must
     *     produce the SAME board as the bake at spawn, or the causeway would
     *     visibly change under the player. What survives a collection is a faint
     *     scorch, which is what a coal that has sat somewhere leaves. */
    var full = M.build();
    x.save();
    x.globalCompositeOperation = 'lighter';
    x.fillStyle = fade(PAL.orbHi, DOT_SEAT_A);
    for (r = 0; r < ROWS; r++) {
      var sc = povS(r + 0.5), sq = rowSquash(r), any = false;
      x.beginPath();
      for (c = 0; c < COLS; c++) {
        var k = M.key(c, r);
        if (!full.orbs[k] && !full.power[k]) continue;
        any = true;
        /* A RING, NOT A DISC, and that is a MONEY decision rather than a
         * lighting one. A coal does not light the stone it is sitting ON — it
         * lights the stone AROUND it — and the difference is not cosmetic: a
         * warm patch directly under a coin raises the surface the coin has to
         * be read against, and the dead coin is already this project's open
         * blocker at 2.5:1. Punched with the even-odd rule, so the ring is one
         * path and still one fill for the whole row. */
        x.moveTo(povCX(c, r) + COIN_R * DOT_SEAT_R * sc, povCY(r));
        x.ellipse(povCX(c, r), povCY(r), COIN_R * DOT_SEAT_R * sc,
                  COIN_R * DOT_SEAT_R * sc * sq, 0, 0, Math.PI * 2);
        x.moveTo(povCX(c, r) + COIN_R * DOT_SEAT_IN * sc, povCY(r));
        x.ellipse(povCX(c, r), povCY(r), COIN_R * DOT_SEAT_IN * sc,
                  COIN_R * DOT_SEAT_IN * sc * sq, 0, 0, Math.PI * 2);
      }
      if (any) x.fill('evenodd');
    }
    x.restore();
  }

  /** THE BODY GRADIENT — one ramp down the whole board rather than a per-tile
   *  one, so the light falls ACROSS the composition instead of restating itself
   *  on every block. Built once per frame and handed to every row.
   *
   *  IT RUNS THE OTHER WAY NOW. It used to be bright at the top, which was the
   *  right answer while the top of the screen was simply the top of a flat
   *  board. The top of the screen is the FAR edge under this camera, and a
   *  far-brighter ramp fights the convergence it is drawn over — near things
   *  read as receding. Bright at the near edge, 1.10 down to 0.90 at the far
   *  one: the same 20% spread, inverted.
   *
   *  IT STAYS ANCHORED TO THE BOARD UNDER THE FOLLOW CAMERA, AND THAT IS A
   *  DECISION, NOT AN OVERSIGHT. The endpoints are `povY(0)` and `povY(ROWS)` —
   *  the board's own far and near edges — so a cropped view sees a SLICE of the
   *  ramp rather than all of it: at CAM_Z 1.62 the window holds 31.0 of 50 rows,
   *  so the authored 20% spread reads as 12.4% on screen. Re-anchoring the two
   *  stops to the CANVAS would restore the full contrast in two lines, and it
   *  was NOT done, because it would make the light belong to the CAMERA — walk
   *  north and every block brightens as it slides down the screen. That is
   *  exactly what "THE LIGHT IS THE BOARD'S" exists to forbid (validate.mjs
   *  gates it on the player's own ramp), and a world whose lighting swims when
   *  you walk is a worse defect than a ramp showing less of its range.
   *
   *  If the compression turns out to matter by eye, the honest fix is to WIDEN
   *  the two stops in proportion to the visible fraction — still board-anchored,
   *  same contrast on screen. That is an art call with a colour-law cost (0.90
   *  and 1.10 stretched to 0.84/1.16 clips the red channel of the lava #f4671b),
   *  so it is Tim's, not this function's. */
  function wallGradient(x, body) {
    var g = x.createLinearGradient(0, povY(0) - POV_WALL_Z, 0, povY(ROWS));
    g.addColorStop(0, shade(body, 0.90));
    g.addColorStop(1, shade(body, 1.10));
    return g;
  }

  /** Is the board mid layer-clear flash? */
  function boardFlash(s) {
    return (s.phase === 'clear') &&
           (Math.floor(s.flashFrames / T.TIMING.LAYER_CLEAR_FLASH_F) % 2 === 0);
  }

  /** ONE ROW OF STONE, far edge to near edge.
   *
   *  Order inside the row is the order the camera meets the surfaces: the SOUTH
   *  FACE and its contact shadow first (they sit lowest on screen and belong to
   *  the block behind them as much as to this one), then the lit TOP FACE over
   *  it, then the rim. Every block in the row is batched per pass, so a row of
   *  stone costs four fills and two strokes however many tiles it holds.
   *
   *  The SOUTH FACE is drawn ONLY where the tile in front is open. Where it is
   *  not, the neighbour's own top face lands on exactly that band and the face
   *  would be painting under it — which is also why a run of stone reads as one
   *  mass: only the outermost tile of the run has a visible thickness. */
  function drawWallRow(s, x, grid, row, grad, flash) {
    var mass = flash ? PAL.wall : PAL.wallMass;
    var rim = flash ? PAL.text : PAL.wallLit;
    var c, yB = povY(row + 1), yT = yB - POV_WALL_Z, any = false;
    var litBake = texPaint && texCrust && !flash;      // the baked, lit board

    /* THE RECESS ALREADY PAINTED THIS ROW. There is no block to extrude, no
     * south face to see edge-on and no top face to lift — the surface came off
     * the field in one piece. What is left in this function is the two things
     * that are NOT surface: the maker's mark struck into the stone, and the
     * GATE, which is a readout. */
    if (recPainted) {
      if (row === MARK_ROW) paintWatermark(x);
      if (s && row === M.GATE.row) drawGate(s);
      return;
    }

    /* 2a — the thickness, seen edge-on. Both of its vertical edges are at the
     *      same depth, so the face is a plain quad: converged in x, constant
     *      POV_WALL in y (the extrusion does not shrink with depth — see THE
     *      CAMERA). */
    x.beginPath();
    for (c = 0; c < COLS; c++) {
      if (!M.isWall(grid, c, row) || wallAt(grid, c, row + 1)) continue;
      any = true;
      var xl = povX(c, row + 1) - 0.05, xr = povX(c + 1, row + 1) + 0.05;
      x.moveTo(xl, yT); x.lineTo(xr, yT); x.lineTo(xr, yB); x.lineTo(xl, yB);
      x.closePath();
    }
    if (any && litBake) {
      /* THE FACE IS A CLIFF OF ROCK, NOT A BROWN RECTANGLE. At WALL 0.10 the
       * thickness was a 1.3 px lip and a flat fill was the honest amount of
       * detail for it; at 1.15 tiles it is 14.9 screen px and 13.7-18% of the
       * frame, and the single ugliest thing in the render. Three passes, all
       * batched across the whole row:
       *
       *   MATERIAL   the crust tile laid as a vertical section (texFacePat), so
       *              the rock is continuous around the lip
       *   THE LIP    a hot chamfer under the pool's edge, fading down the cliff.
       *              Bucketed by the cell's own HEAT, so a cliff under cooled
       *              crust is not lit by a pool that is not there
       *   AO         the face darkening into the corridor floor it stands on
       *
       * The lip pass is `lighter` because it is LIGHT — a source-over warm
       * would flatten the rock's own value into a wash. */
      x.fillStyle = texFacePat(x, texCrust, row) || mass;
      x.fill();
      x.globalAlpha = TEX_BEAT_A;
      x.fillStyle = texFacePat(x, texCrust, row, TEX_FACE_TILES2) || mass;
      x.fill();
      x.globalAlpha = 1;

      var gd = x.createLinearGradient(0, yT, 0, yB);
      gd.addColorStop(0, fade(PAL.pit, 0));
      gd.addColorStop(FACE_AO_T, fade(PAL.pit, FACE_AO_A * 0.28));
      gd.addColorStop(1, fade(PAL.pit, FACE_AO_A));
      x.fillStyle = gd;
      x.fill();

      var hb = [], hi, ci;
      for (c = 0; c < COLS; c++) {
        if (!M.isWall(grid, c, row) || wallAt(grid, c, row + 1)) continue;
        hi = Math.round(heatAt(c, row) * LIP_BUCKETS);
        (hb[hi] || (hb[hi] = [])).push(c);
      }
      x.save();
      x.globalCompositeOperation = 'lighter';
      for (hi = 1; hi <= LIP_BUCKETS; hi++) {
        if (!hb[hi]) continue;
        var hv = hi / LIP_BUCKETS;
        var gl = x.createLinearGradient(0, yT, 0, yB);
        gl.addColorStop(0, fade(PAL.wallLit, LIP_CORE_A * hv));
        gl.addColorStop(LIP_T1, fade(PAL.wallLit, LIP_MID_A * hv));
        gl.addColorStop(LIP_T2, fade(PAL.wall, LIP_LOW_A * hv));
        gl.addColorStop(1, fade(PAL.wall, 0));
        x.fillStyle = gl;
        x.beginPath();
        for (ci = 0; ci < hb[hi].length; ci++) {
          var cc = hb[hi][ci];
          x.rect(povX(cc, row + 1) - 0.05, yT,
                 povX(cc + 1, row + 1) - povX(cc, row + 1) + 0.1, POV_WALL_Z);
        }
        x.fill();
      }
      x.restore();
    } else if (any) {
      x.fillStyle = mass;
      x.fill();
    }
    if (any) {
      /* 2b — THE CONTACT, and it is the whole of what the two blurred
       *      compound-path passes used to buy. A short gradient standing on the
       *      foot of the face: darkest exactly where the two surfaces meet, up
       *      the bottom third of the face (the ambient-occlusion line, which has
       *      no direction) and forward onto the floor in front of it.
       *
       *      The forward reach is not a taste number — it is CAST_DY, the 4.2
       *      board px the reference's own profile measured below a block, put
       *      through the projection like everything else on the ground: 4.2
       *      board px is ~2 px of screen at this squash. It cannot climb ABOVE
       *      its caster, which is the property that made a deep shadow safe in a
       *      one-tile corridor and is now free — the face is in the way. */
      var climb = POV_WALL_Z * 0.34;
      /* THE SHADOW GREW WITH THE BLOCK THAT CASTS IT. CAST_DY is the reference's
       * measured drop below a 1-tile object; a 1.15-tile cliff throws further,
       * and WALL_SHADOW_K is that proportion — the ONE new number here, and it
       * is a ratio of heights rather than a taste value. Baked only: on the flat
       * path the wall is still whatever POV_WALL_TILES says and the old reach is
       * still the right answer for it. */
      var reach = povY(Math.min(ROWS, row + 1 + CAST_DY * (litBake ? WALL_SHADOW_K : 1) / TILE)) - yB;
      /* NaN GUARD, AND IT IS A REAL CRASH THIS BUILD FOUND. `climb` is a
       * fraction of POV_WALL_Z and POV_WALL_Z IS NOW ZERO, so on the very last
       * row — where `reach` clamps to zero because there is no row after it to
       * project to — the stop position `climb / (climb + reach)` is 0/0. Chrome
       * throws on a non-finite addColorStop and the whole frame dies. The
       * extruded board never saw it: climb was 4.9 logical px, so the
       * denominator could not be zero. */
      if (climb + reach > 1e-9) {
        var g = x.createLinearGradient(0, yB - climb, 0, yB + reach);
        g.addColorStop(0, fade(PAL.pit, 0));
        g.addColorStop(climb / (climb + reach), fade(PAL.pit, litBake ? WALL_SHADOW_A : CAST_A));
        g.addColorStop(1, fade(PAL.pit, 0));
        x.fillStyle = g;
        x.beginPath();
        for (c = 0; c < COLS; c++) {
          if (!M.isWall(grid, c, row) || wallAt(grid, c, row + 1)) continue;
          x.rect(povX(c, row + 1) - 0.05, yB - climb,
                 povX(c + 1, row + 1) - povX(c, row + 1) + 0.1, climb + reach);
        }
        x.fill();
      }
    }

    /* 3 — THE LIT TOP FACE: the footprint, lifted by the constant extrusion.
     *
     * THE POOL. Textured, this is the lava tile, lifted by the same extrusion
     * the face is, so the flow is locked to the board. It REPLACES the body
     * gradient rather than tinting it — that is what the render Tim approved
     * shows, and a 0.90->1.10 ramp multiplied over a photographic tile would be
     * a second light on a surface that already carries its own. */
    x.beginPath();
    for (c = 0; c < COLS; c++) {
      if (!M.isWall(grid, c, row)) continue;
      povCell(x, c, row, -POV_WALL_Z, 0.05);
    }
    if (litBake) {
      /* THE POOL IS MOSTLY CRUST, AND THAT IS THE WHOLE VALUE FIX. Base coat is
       * the cooled tile; the molten channels are then painted back ONLY as wide
       * as the cell's own heat asks for. Six classes (cold, plus five vein
       * widths), each ONE path and ONE fill for the row — so the pool costs six
       * fills a row however many blocks it holds, and neighbouring cells get
       * DIFFERENT classes, which is what stops the same tile reading as
       * wallpaper. See THE HEAT FIELD. */
      x.fillStyle = texRowPat(x, texCrust, row, -POV_WALL_Z) || PAL.wallMass;
      x.fill();
      x.globalAlpha = TEX_BEAT_A;
      x.fillStyle = texRowPat2(x, texCrust, row, -POV_WALL_Z) || PAL.wallMass;
      x.fill();
      x.globalAlpha = 1;
      var vb = [], vi, vj;
      for (c = 0; c < COLS; c++) {
        if (!M.isWall(grid, c, row)) continue;
        var hh = heatAt(c, row);
        if (hh < HEAT_COLD) continue;                     // skinned right over
        vi = Math.floor(hh * VEIN_STEPS);
        if (vi > VEIN_STEPS - 1) vi = VEIN_STEPS - 1;
        (vb[vi] || (vb[vi] = [])).push(c);
      }
      for (vi = 0; vi < VEIN_STEPS; vi++) {
        if (!vb[vi]) continue;
        x.beginPath();
        for (vj = 0; vj < vb[vi].length; vj++) povCell(x, vb[vi][vj], row, -POV_WALL_Z, 0.05);
        x.fillStyle = texRowPat(x, texVein[vi], row, -POV_WALL_Z) || PAL.wall;
        x.fill();
        x.globalAlpha = TEX_BEAT_A;
        x.fillStyle = texRowPat2(x, texVein[vi], row, -POV_WALL_Z) || PAL.wall;
        x.fill();
        x.globalAlpha = 1;
      }
      /* ── THE COOLED PLATES — WHAT ACTUALLY KILLS THE WALLPAPER ─────────────
       *
       * The heat field varies at REGION scale (5-8.5 cells), which is what makes
       * one part of the board a pool and another a cold mass — but inside one
       * pool every cell is in the same vein class, so what you see there is the
       * tile, repeating on its own 2-cell lattice. That is the repetition Tim
       * named, and no amount of per-cell tinting fixes it: a flat tint over a
       * cell is a RECTANGLE, and drawing the grid on top of the grid is worse
       * than the grid.
       *
       * So the thing that breaks it is not aligned to the lattice at all.
       * Islands of cooled crust, placed by hash at CONTINUOUS positions inside
       * (and across) each cell, at hashed radii, denser where the pool is
       * cooler. They are not painted flat — they are a CLIP through which the
       * crust tile is drawn, so a plate is made of the same rock as everything
       * else and carries its own cracks.
       *
       * This is the answer to "author 25 wall classes", arrived at from the
       * other end: an authored class set says which EDGES a block has, and the
       * repetition is not on the edges, it is in the middle. One path, one clip,
       * one fill per row.
       *
       * `heatHash` again, on a different lattice offset, so the plates are a
       * different field from the heat and the two do not correlate. */
      var isl = false;
      x.save();
      x.beginPath();
      for (c = 0; c < COLS; c++) {
        if (!M.isWall(grid, c, row)) continue;
        var ih = heatAt(c, row);
        if (ih < HEAT_COLD) continue;                 // already all crust
        var nIs = Math.round(ISLAND_N * (1 - ih) + 0.35);
        for (var q = 0; q < nIs; q++) {
          var h1 = heatHash(c * 5 + q * 131 + 17, row * 7 + q * 251 + 41);
          var h2 = heatHash(c * 11 + q * 313 + 71, row * 13 + q * 97 + 5);
          var h3 = heatHash(c * 17 + q * 59 + 29, row * 19 + q * 181 + 83);
          var ex = povX(c, row) + (povX(c + 1, row) - povX(c, row)) * (0.10 + h1 * 0.80);
          var ey = povY(row) - POV_WALL_Z + (povY(row + 1) - povY(row)) * (0.10 + h2 * 0.80);
          var er = povTileW(row + 0.5) * (ISLAND_R0 + h3 * ISLAND_R1);
          isl = true;
          x.moveTo(ex + er, ey);
          x.ellipse(ex, ey, er, er * rowSquash(row) * ISLAND_FLAT, h1 * Math.PI, 0, Math.PI * 2);
        }
      }
      if (isl) {
        x.clip();
        x.beginPath();
        for (c = 0; c < COLS; c++) {
          if (!M.isWall(grid, c, row)) continue;
          povCell(x, c, row, -POV_WALL_Z, 0.05);
        }
        x.fillStyle = texRowPat(x, texCrust, row, -POV_WALL_Z) || PAL.wallMass;
        x.fill();
        x.fillStyle = fade(PAL.pit, ISLAND_SHADE_A);
        x.fill();
      }
      x.restore();

      /* PER-BLOCK VARIATION, on top of the class variation. A hash-driven value
       * jitter in four steps, so two neighbouring cells that happen to land in
       * the same vein class still do not read as one repeated stamp. */
      var jb = [], ji;
      for (c = 0; c < COLS; c++) {
        if (!M.isWall(grid, c, row)) continue;
        ji = Math.floor(heatHash(c + 7, row + 3) * JITTER_STEPS);
        (jb[ji] || (jb[ji] = [])).push(c);
      }
      for (ji = 0; ji < JITTER_STEPS; ji++) {
        if (!jb[ji] || ji === (JITTER_STEPS >> 1)) continue;
        x.beginPath();
        for (vj = 0; vj < jb[ji].length; vj++) povCell(x, jb[ji][vj], row, -POV_WALL_Z, 0.05);
        var jd = (ji - (JITTER_STEPS >> 1)) / (JITTER_STEPS >> 1);
        x.fillStyle = jd < 0 ? fade(PAL.pit, -jd * JITTER_A)
                             : fade(PAL.wallLit, jd * JITTER_A * 0.55);
        x.fill();
      }
      /* THE CHAMFER on the top face's own moulded edges — light where the block
       * faces the board's light (north and west), dark where it turns away
       * (east). Flat strips rather than gradients: at 377 CSS px the bevel is
       * ~1.3 px wide and a gradient inside it is not resolvable, so the strip
       * buys the same read for one fill per direction per row. */
      var bw = POV_WALL_Z * BEVEL_K, bi;
      for (bi = 0; bi < 3; bi++) {
        x.beginPath();
        var drew = false;
        for (c = 0; c < COLS; c++) {
          if (!M.isWall(grid, c, row)) continue;
          var xl2 = povX(c, row), xr2 = povX(c + 1, row);
          var yt2 = povY(row) - POV_WALL_Z, yb2 = povY(row + 1) - POV_WALL_Z;
          if (bi === 0 && !wallAt(grid, c, row - 1)) { drew = true; x.rect(xl2, yt2, xr2 - xl2, bw * 0.45); }
          if (bi === 1 && !wallAt(grid, c - 1, row)) { drew = true; x.rect(xl2, yt2, bw * 0.40, yb2 - yt2); }
          if (bi === 2 && !wallAt(grid, c + 1, row)) { drew = true; x.rect(xr2 - bw * 0.40, yt2, bw * 0.40, yb2 - yt2); }
        }
        if (!drew) continue;
        x.fillStyle = bi === 2 ? fade(PAL.pit, BEVEL_DARK_A) : fade(PAL.wallLit, BEVEL_LIT_A);
        x.fill();
      }
    } else {
      x.fillStyle = (texPaint && texRowPat(x, texLava, row, -POV_WALL_Z)) || grad;
      x.fill();
    }

    /* 4 — THE LIT EDGE, on the top face's north and west edges where they meet
     *     open air, so one light direction still reads across the whole board.
     *     A soft companion under a crisp core: the reference's rim is not a hard
     *     line, and a hard line is what made the 2D mock read as vector clip-art
     *     rather than a moulded surface. The rounded shoulder that used to close
     *     the two into a corner went with the corner rule. */
    /* KEYED TO HEAT WHEN THE BOARD IS LIT. A rim is the pool's own edge catching
     * its own light; a block whose pool has skinned over has nothing to catch,
     * and painting `#ffc46b` along every edge of every block regardless was a
     * large part of what made the frame one orange field. Four buckets, so the
     * whole row still costs a bounded number of strokes. */
    var rimB = [], rimI;
    if (litBake) {
      for (c = 0; c < COLS; c++) {
        if (!M.isWall(grid, c, row)) continue;
        rimI = Math.round(heatAt(c, row) * RIM_BUCKETS);
        if (rimI > 0) (rimB[rimI] || (rimB[rimI] = [])).push(c);
      }
      for (rimI = 1; rimI <= RIM_BUCKETS; rimI++) {
        if (!rimB[rimI]) continue;
        rimStroke(x, grid, row, rimB[rimI], rim, rimI / RIM_BUCKETS);
      }
      if (row === MARK_ROW) paintWatermark(x);
      if (s && row === M.GATE.row) drawGate(s);
      return;
    }
    x.beginPath();
    var lit = false, inset = RIM_W / 2;
    for (c = 0; c < COLS; c++) {
      if (!M.isWall(grid, c, row)) continue;
      var up = wallAt(grid, c, row - 1), lf = wallAt(grid, c - 1, row);
      if (!up) {
        lit = true;
        x.moveTo(povX(c, row), povY(row) - POV_WALL_Z + inset);
        x.lineTo(povX(c + 1, row), povY(row) - POV_WALL_Z + inset);
      }
      if (!lf) {
        lit = true;
        /* THE WEST RIM CARRIES THE SAME `inset` AS THE NORTH ONE, and on the far
         * row that is not symmetry for its own sake. PAD_TOP is PAD + POV_WALL
         * exactly — room for the wall's top FACE and not a pixel more — so a
         * vertical line starting flush with that face hangs its round cap
         * (RIM_SOFT_W/2 = 0.95 px) off the top of the canvas. `_qa-povverify.mjs`
         * caught it as 3 stray ink pixels in device row 0, which also poisoned
         * its near/far span ratio and its yaw reading. Inset, the cap tops out at
         * 0.70 px, inside the canvas, and the segments still join between
         * vertically adjacent tiles because both ends move by the same amount. */
        x.moveTo(povX(c, row) + inset, povY(row) - POV_WALL_Z + inset);
        x.lineTo(povX(c, row + 1) + inset, povY(row + 1) - POV_WALL_Z + inset);
      }
    }
    if (lit) {
      x.save();
      x.lineCap = 'round';
      x.strokeStyle = rim;
      x.globalAlpha = RIM_SOFT_A;
      x.lineWidth = RIM_SOFT_W;
      x.stroke();
      x.globalAlpha = 1;
      x.lineWidth = RIM_W;
      x.stroke();
      x.restore();
    }

    /* The maker's mark is struck into the stone, so it is painted WITH the stone
     * it is struck into — one row, once. Inside the cached floor it would have
     * been buried under every block on top of it. */
    if (row === MARK_ROW) paintWatermark(x);
    /* The GATE is architecture set into the top wall, so it belongs to that
     * wall's row and not to a pass of its own after the board.
     *
     * ONLY WHEN THERE IS A STATE. The gate is a READOUT — its gold charge is the
     * live multiplier and its lintel is the lock — so it is the one thing on
     * this board that is not a surface. `texBakeBoard` paints the surface with
     * no state and gets no gate; render() draws it itself, one step later. */
    if (s && row === M.GATE.row) drawGate(s);
  }

  /** The lit edge for ONE set of columns in a row, at one intensity. Same
   *  geometry the flat path strokes (north and west edges only, same inset, same
   *  soft-under-crisp pair) — only the alpha is the cell's own heat. */
  function rimStroke(x, grid, row, cols, rim, k) {
    var inset = RIM_W / 2, i, c, any = false;
    x.beginPath();
    for (i = 0; i < cols.length; i++) {
      c = cols[i];
      if (!wallAt(grid, c, row - 1)) {
        any = true;
        x.moveTo(povX(c, row), povY(row) - POV_WALL_Z + inset);
        x.lineTo(povX(c + 1, row), povY(row) - POV_WALL_Z + inset);
      }
      if (!wallAt(grid, c - 1, row)) {
        any = true;
        x.moveTo(povX(c, row) + inset, povY(row) - POV_WALL_Z + inset);
        x.lineTo(povX(c, row + 1) + inset, povY(row + 1) - POV_WALL_Z + inset);
      }
    }
    if (!any) return;
    x.save();
    x.lineCap = 'round';
    x.strokeStyle = rim;
    x.globalAlpha = RIM_SOFT_A * k;
    x.lineWidth = RIM_SOFT_W;
    x.stroke();
    x.globalAlpha = k * RIM_CORE_K;
    x.lineWidth = RIM_W;
    x.stroke();
    x.restore();
  }

  /** A palette hex at an alpha. The contact gradient at the foot of every wall
   *  needs PAL.pit fading to nothing, and writing that as an `rgba(1,7,11,...)`
   *  literal would fork the palette at the one place nobody would look. */
  function fade(hex, a) {
    var n = parseInt(hex.slice(1), 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }

  /** Multiply a #rrggbb by a factor, clamped. Used for the board's one light. */
  function shade(hex, f) {
    var n = parseInt(hex.slice(1), 16);
    var r = Math.min(255, Math.round(((n >> 16) & 255) * f));
    var g = Math.min(255, Math.round(((n >> 8) & 255) * f));
    var b = Math.min(255, Math.round((n & 255) * f));
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }

  /* THE FLOOR CACHE. The slab and its checker are a pure function of the device
   * size and of nothing else — not even the layer-clear flash, which only ever
   * touched the stone — so they are painted once at device resolution and
   * blitted after that.
   *
   * IT USED TO BE THE WHOLE BOARD, and that is the change this camera forced:
   * the walls had to leave the cache to be interleaved with the entities they
   * occlude. What that costs is real (~540 trapezoids a frame, plus their faces
   * and rims) and what it bought back is the two blurred compound-path passes,
   * which were the expensive part of the old paint and are gone.
   *
   * The node gate has no `document`, so `surface()` returns null there and
   * render() takes the direct path — which is deliberate: the gate then walks
   * every line of the real floor code instead of a drawImage. */
  var boardCache = null;

  function surface(w, h) {
    if (typeof document === 'undefined' || !document.createElement) return null;
    var cv = document.createElement('canvas');
    if (!cv || typeof cv.getContext !== 'function') return null;
    cv.width = w; cv.height = h;
    var c2 = cv.getContext('2d');
    return c2 ? { cv: cv, x: c2 } : null;
  }

  function drawFloor(s) {
    var w = canvas.width, h = canvas.height;
    /* A MOVING CAMERA HAS NO CACHEABLE FLOOR. The cache exists because the slab
     * and its checker depend on nothing that changes; under the follow camera
     * they depend on camX/camY, which change on most frames of a walk. Keying
     * the cache on the camera would buy a blit on the frames the deadzone
     * absorbs and cost a FULL-CANVAS drawImage on top of the repaint on every
     * other one — worse, on the frames that are already the busiest. So the
     * cache is simply not used while the camera is live, and the direct path
     * (the one the headless gate has always taken) is used instead.
     *
     * It is still deterministic, so a settled board is still byte-identical
     * frame to frame (PROTECT #6): paintFloor is a pure function of the camera,
     * and the camera snaps to rest rather than approaching it. */
    if (CAM_ON) { paintFloor(ctx); return; }
    if (boardCache && boardCache.w === w && boardCache.h === h) {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(boardCache.cv, 0, 0);
      ctx.restore();
      return;
    }
    var surf = surface(w, h);
    if (!surf) { paintFloor(ctx); return; }                  // headless gate
    surf.x.setTransform(dscale, 0, 0, dscale, 0, 0);
    paintFloor(surf.x);
    boardCache = { cv: surf.cv, w: w, h: h };
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(surf.cv, 0, 0);
    ctx.restore();
  }

  /* Once the round is RESOLVED the board is a still life. Nothing on it may go
   * on breathing: the death has to come to rest, and a power orb pulsing beside
   * the corpse is exactly the idle loop this build is careful not to have.
   * Scoped to the two resolved phases only — live play is untouched. */
  function boardIsSettled(s) { return s.phase === 'dying' || s.phase === 'settled'; }

  /* —— coinPaths IS GONE, AND ITS ABSENCE IS THE POINT —————————————————
   *
   * It painted A MINTED DISC: a dark seat, a gold face and a specular slash,
   * with a dark ring on the x-ray branch. That was the right object while a dot
   * was a COIN. Under the reference it is the wrong object entirely — 509 of
   * them lining 1-tile causeways read as RIVETS punched down every border — and
   * a dead function that still knows how to paint one is how the next session
   * puts them back. emberPaint replaces it, and it is now the ONLY dot paint
   * there is: the sheet path is behind DOT_STUD (false, a must-fail seam), so
   * both branches of drawCoinRow lead to the same coal.
   *
   * WHAT SURVIVED IT: COIN_XRAY_A (still one constant, still the x-ray dim) and
   * xraySeat (the dark socket that says BEHIND rather than SPENT). Neither can
   * fire on this board — POV_WALL is zero, so nothing occludes anything — but
   * they are the never-occlude rule’s own code and the rule outlives the wall. */

  /* THE SAME COINS, PAINTED FROM THE SHEET.
   *
   * One `drawImage` per coin, from the one cell the whole board is turned to.
   * The batching that coinPaths does — three paths per row whatever the row
   * holds — has no analogue here: a blit is a blit. What it keeps is the
   * BATCH's other job, which is that the four lists (orb / power x open-air /
   * x-rayed) each arrive already sorted into one treatment, so the alpha is set
   * once for a whole list rather than per coin.
   *
   * THE FOOTPRINT IS THE COIN'S OWN, UNCHANGED. `r` is the same
   * `COIN_R * povS(row + 0.5)` the ellipse used for its half-WIDTH, and the
   * destination is the square of side 2r centred on the tile's projected
   * centre. The sheet's cells are square and the coin inside them stands up
   * rather than lying down, so the sprite is taller than the ellipse it
   * replaces and exactly as wide — which is the point: a flat gold disc
   * measured 1.40:1 on sandstone and could not be seen, and a struck coin
   * carries its own near-black.
   *
   * NOTHING IS ALLOCATED IN HERE. No object, no array, no closure — 509 coins
   * a frame at 60 Hz is the one loop in this renderer where that matters. */
  function coinSprites(x, list, img, cell, r, alpha) {
    var i, sx = cell * COIN_CELL, d = r * 2;
    if (alpha !== 1) x.globalAlpha = alpha;
    for (i = 0; i < list.length; i += 2) {
      x.drawImage(img, sx, 0, COIN_CELL, COIN_CELL, list[i] - r, list[i + 1] - r, d, d);
      studBlits++;
    }
    if (alpha !== 1) x.globalAlpha = 1;
  }
  /* HOW MANY TIMES THE GOLD STUD WAS PAINTED, counted at the one call site that
   * can paint it. Exported: "zero rivets remain" is a claim about a COUNTER, and
   * a check that re-derived it from pixels would be arguing with antialiasing.
   * `_qa-recess.mjs` reads it, and its must-fail control sets DOT_STUD true and
   * watches it go to 509. */
  var studBlits = 0;

  /** ONE COAL, and the whole batch of them. A warm orange body with a cream
   *  core, lying flat on the ground it is sitting on.
   *
   *  NO RING AND NO SLASH. Both were the coin's: the ring was a struck bezel and
   *  the slash a specular highlight off metal, and between them they are what
   *  made 509 dots read as rivets down the side of every causeway. A coal has
   *  neither. What it has instead is its GLOW (drawDotHalos) and its SCORCH
   *  (the ember seats, baked into the surface) — light, in the air and on the
   *  stone, which is what the reference's dots actually are.
   *
   *  DEAD IS COLD ASH. Same geometry, same place, no glow, the slate ink the
   *  lock has always used — so the whole field going grey is still the largest
   *  lock signal on this board, and it is still one predicate (`runLocked`). */
  function emberPaint(x, list, meta, rx, ry, dead) {
    var i, m, k;
    /* THE BODY IS LIGHT, NOT PAINT, and that is what stops 509 of these reading
     * as a pegboard of identical discs. Drawn with `lighter` it fuses into its
     * own halo instead of stamping a hard-edged orange coin over it, so a coal
     * has an EDGE THAT GOES OUT rather than a rim. Dead coals are `source-over`:
     * ash is not a light source, and the whole field going grey is the lock.
     *
     * THAT ARGUMENT WAS RIGHT ABOUT THE COMPOSITE AND WRONG ABOUT THE OBJECT,
     * and the measurement is above at THE LIVE COAL IS A BLOOM: two opaque
     * ellipses under `lighter` do not fuse into anything, they sum to white.
     * The live coal is `drawDotBeads` now and this is the ASH ONLY — same
     * geometry, same ink, same constants as the day the lock was tuned, so the
     * dead coin's 2.73:1 is untouched by the pass that fixed the live one. */
    x.beginPath();
    for (i = 0, m = 0; i < list.length; i += 2, m += 3) {
      /* THE ASH IS NOT ALL THE SAME SIZE. `meta[m+1]` is a function of the
       * dot's own COORDINATES — never of the streak, the rung, the wager or the
       * session (RG-C5). Identical on frame 1 and on frame 100,000. */
      k = rx * DOT_BODY_R * meta[m + 1];
      x.moveTo(list[i] + k, list[i + 1]);
      x.ellipse(list[i], list[i + 1], k, ry * DOT_BODY_R * meta[m + 1], 0, 0, Math.PI * 2);
    }
    x.fillStyle = dead ? PAL.orbDead : DOT_BODY_C;
    x.fill();
    x.beginPath();
    for (i = 0, m = 0; i < list.length; i += 2, m += 3) {
      k = rx * DOT_CORE_R * meta[m + 1];
      x.moveTo(list[i] + k, list[i + 1]);
      x.ellipse(list[i], list[i + 1], k, ry * DOT_CORE_R * meta[m + 1], 0, 0, Math.PI * 2);
    }
    x.fillStyle = dead ? PAL.orbDeadHi : DOT_CORE_C;
    x.fill();
  }

  /** Has the run LOCKED? True from the frame the pursuer spawns onward, and
   *  keyed on the death clock alone — never on the rung, the wager or the
   *  multiplier, so it flips on the same frame at 1.01x and at 400x. */
  function runLocked(s) { return !!s.warden && deathElapsed(s) >= DEATH_LOCK_AT; }

  /* The coal's glow, rendered ONCE into its own small canvas. Null in bare node
   * (no document), which is why every headless probe still counts exactly the
   * draw calls it counted before. */
  var haloSprite = null, haloTried = false;
  var HALO_PX = 48;
  function dotHalo() {
    if (haloTried) return haloSprite;
    haloTried = true;
    var surf = surface(HALO_PX, HALO_PX);
    if (!surf || typeof surf.x.createRadialGradient !== 'function') return null;
    var h = HALO_PX / 2;
    var g = surf.x.createRadialGradient(h, h, 0, h, h, h);
    /* WARM-WHITE CORE INTO ORANGE, which is the reference's own coal and not the
     * gold the sheet wore. The stop at 0.38 is where the cream has given way
     * entirely, so the halo is a HOT CENTRE with an orange skirt rather than a
     * uniform gold blob at three alphas. */
    g.addColorStop(0, fade(DOT_CORE_C, DOT_HALO_A));
    g.addColorStop(0.30, fade(DOT_EDGE_C, DOT_HALO_A * 0.52));
    g.addColorStop(0.62, fade(PAL.wall, DOT_HALO_A * 0.20));
    g.addColorStop(1, fade(PAL.wall, 0));
    surf.x.fillStyle = g;
    surf.x.fillRect(0, 0, HALO_PX, HALO_PX);
    haloSprite = surf.cv;
    return haloSprite;
  }

  /* ── THE LIVE COAL ─────────────────────────────────────────────────────────
   *
   * The bead itself, rendered ONCE into its own small canvas, for the same
   * reason the halo is: 509 of them a frame at 60 Hz, and the falloff is a
   * fixed shape. Null in bare node, so every headless probe still counts the
   * draw calls it counted before.
   *
   * THE STOPS ARE A GAUSSIAN, and that is not a figure of speech. The
   * reference's dots measure D50/D10 = 0.520 and a true Gaussian is
   * sqrt(ln2/ln10) = 0.549; the board's stacked ellipses measured 0.826, which
   * is a disc with an edge. These five stops put the half-amplitude crossing at
   * 0.295 of the sprite radius and the tenth at 0.571 — a ratio of 0.517 in
   * alpha, and a little under that in luminance because the ink cools from
   * cream to orange on the way out, which is what a coal does.
   *
   * IT COOLS OUTWARD, IT DOES NOT JUST FADE. Cream only for the innermost
   * third; orange from there. A bloom that keeps its core colour to the edge
   * reads as a lamp behind frosted glass. */
  var beadSprite = null, beadTried = false;
  var BEAD_PX = 64;
  function dotBead() {
    if (beadTried) return beadSprite;
    beadTried = true;
    var surf = surface(BEAD_PX, BEAD_PX);
    if (!surf || typeof surf.x.createRadialGradient !== 'function') return null;
    var h = BEAD_PX / 2;
    var g = surf.x.createRadialGradient(h, h, 0, h, h, h);
    g.addColorStop(0.00, fade(DOT_TIP_C, DOT_BEAD_A));
    g.addColorStop(0.07, fade(DOT_TIP_C, DOT_BEAD_A * 0.94));
    g.addColorStop(0.16, fade(DOT_CORE_C, DOT_BEAD_A * 0.74));
    g.addColorStop(0.30, fade(DOT_CORE_C, DOT_BEAD_A * 0.44));
    g.addColorStop(0.44, fade(DOT_BODY_C, DOT_BEAD_A * 0.19));
    g.addColorStop(0.56, fade(DOT_EDGE_C, DOT_BEAD_A * 0.055));
    g.addColorStop(0.74, fade(DOT_EDGE_C, DOT_BEAD_A * 0.012));
    g.addColorStop(1.00, fade(DOT_EDGE_C, 0));
    surf.x.fillStyle = g;
    surf.x.fillRect(0, 0, BEAD_PX, BEAD_PX);
    beadSprite = surf.cv;
    return beadSprite;
  }

  /** THE LIVE COALS OF ONE ROW. `lighter`, because a coal is light — the same
   *  reason the halo is, and the reason the DEAD branch is not: ash is paint.
   *
   *  IT LIES FLAT ON ITS OWN ROW (`ry` carries the row's squash, exactly as
   *  `emberPaint` did) and it leans along the corridor, at DOT_BEAD_AN of the
   *  halo's own anisotropy — so the ribbon is finally something the eye can
   *  see rather than a statistic living under the tenth-amplitude line.
   *
   *  NOTHING IS ALLOCATED IN HERE. Two cursors, no divide: `list` is
   *  x,y pairs and `meta` is axis,size,alpha triples. */
  function drawDotBeads(x, list, meta, rx, ry) {
    var img = dotBead();
    if (!img) return;
    var i, m, ax, lx, ly, sz;
    var lo = 1 + (DOT_LONG - 1) * DOT_BEAD_AN;
    var sh = 1 + (DOT_SHORT - 1) * DOT_BEAD_AN;
    x.save();
    x.globalCompositeOperation = 'lighter';
    for (i = 0, m = 0; i < list.length; i += 2, m += 3) {
      ax = meta[m]; sz = meta[m + 1];
      lx = rx * DOT_BEAD_R * sz; ly = ry * DOT_BEAD_R * sz;
      if (ax === 1) { lx *= lo; ly *= sh; }
      else if (ax === 2) { lx *= sh; ly *= lo; }
      x.globalAlpha = meta[m + 2];
      x.drawImage(img, list[i] - lx, list[i + 1] - ly, lx * 2, ly * 2);
    }
    x.globalAlpha = 1;
    x.restore();
  }

  /* ── THE X-RAYED DOT'S DARK SEAT ───────────────────────────────────────────
   *
   * "SAME POSITION, DIMMED, WITH A DARK RING, so it reads as BEHIND that block
   * rather than as floating on top of it" is what the NEVER-OCCLUDE note above
   * promises, and it is what `coinPaths`'s x-ray branch draws. The SHEET path
   * never got the ring: it dims the blit and stops there. That was survivable
   * while the only thing behind a dot was a flat pool — and it stopped being
   * survivable the moment the extrusion put a LIT CLIFF FACE behind some of
   * them, because a dimmed gold coin on lit rock is nearly isoluminant with it.
   * Measured on the worst tile on the board: 1.082:1 without this, and the whole
   * separation was carried by 6.17 dE00 of hue.
   *
   * It is a SEAT, not an outline: a dark disc slightly wider than the coin,
   * under it, so the dot sits in its own shadow. An outline would read as a
   * highlight and say "in front"; a shadow underneath says "behind".
   *
   * NOT A NEW RULE, and deliberately the same alpha the paths branch uses, so
   * the sheet and the fallback tell the same story — which is the reason
   * COIN_XRAY_A was made one constant in the first place. */
  function xraySeat(x, pts, r, sq) {
    var i;
    x.save();
    x.fillStyle = fade(PAL.pit, XRAY_SEAT_A);
    x.beginPath();
    for (i = 0; i < pts.length; i += 2) {
      x.moveTo(pts[i] + r * XRAY_SEAT_R, pts[i + 1]);
      x.ellipse(pts[i], pts[i + 1], r * XRAY_SEAT_R, r * XRAY_SEAT_R * sq, 0, 0, Math.PI * 2);
      /* A RING, punched with the even-odd rule. A filled DISC would be drawn
       * under a coin that is itself painted at COIN_XRAY_A — so it would show
       * THROUGH the coin and darken the dot as much as its surround, which
       * measured 1.082:1 -> 1.001:1 and made the dot LESS visible, not more.
       * The ring darkens only what is around it. */
      x.moveTo(pts[i] + r * XRAY_SEAT_IN, pts[i + 1]);
      x.ellipse(pts[i], pts[i + 1], r * XRAY_SEAT_IN, r * XRAY_SEAT_IN * sq, 0, 0, Math.PI * 2);
    }
    x.fill('evenodd');
    x.restore();
  }

  /** Stamp the coal glow under every dot of this row that is ON SCREEN.
   *
   *  ── THE X-RAYED DOTS GET IT TOO, AND THAT WAS MEASURED, NOT ASSUMED ───────
   *
   *  The argument against is good and it is wrong. A glow is light IN THE AIR
   *  between the coal and the eye; an x-rayed dot has a block standing in that
   *  air, so its bloom is light in front of the stone — which sounds exactly
   *  like the "the dot is sitting ON the block" reading the treatment exists to
   *  prevent. Behind an x-rayed dot is now a LIT SIDE FACE (POV_WALL_TILES
   *  1.15), not the dark pool it was at 0.10, so the glow also lands on the very
   *  surface the dot has to be read against.
   *
   *  Both alternatives were BUILT AND SHOT — one browser process, one textual
   *  patch each, the same five tiles, at 377 CSS px on a DPR-3 phone
   *  (`output/extrude/xraytreat.mjs`). Separation is the dot's own ink against
   *  the MATERIAL at 2.4-3.4 coin radii, so none of the treatments is measuring
   *  its own shadow:
   *
   *     tile      bloom FULL   bloom at COIN_XRAY_A   NO bloom
   *     ( 9, 1)     2.687:1          2.459:1          2.826:1
   *     (13, 1)     3.162:1          2.927:1          2.605:1
   *     (21, 8)     3.114:1          2.937:1          2.632:1
   *     (17,26)     3.272:1          3.081:1          2.764:1
   *     (11,30)     3.121:1          2.906:1          2.594:1
   *     worst       2.687            2.459            2.594
   *
   *  FULL BLOOM WINS ON THE WORST CASE AND ON THE MEDIAN, and the reason is that
   *  the gradient is CENTRED ON THE DOT: most of it lands on the dot's own
   *  footprint, so taking it away dims the dot more than it dims the surround.
   *  Dimming it to COIN_XRAY_A is worse than either end at (9,1) rather than
   *  between them, and that is not noise — on the BRIGHTEST face the dot reads
   *  by its DARK ink, and a partial glow fills exactly that in.
   *
   *  WHAT CARRIES "BEHIND" IS THE RING, NOT THE BLOOM. Measured over the same
   *  five tiles, the seat band is 2.43-3.17x darker than the material with the
   *  bloom at any of the three settings, and 1.02-1.84x with `xraySeat` removed.
   *  The tell is the socket; the bloom is legibility, and legibility is the
   *  money. Do not re-argue this one from first principles — it was shot. */
  function drawDotHalos(x, lists, metas, sc) {
    var img = dotHalo();
    if (!img) return;
    var r = COIN_R * DOT_HALO_R * sc, i, m, L, list, meta;
    x.save();
    x.globalCompositeOperation = 'lighter';
    for (L = 0; L < lists.length; L++) {
      list = lists[L]; meta = metas[L];
      for (i = 0, m = 0; i < list.length; i += 2, m += 3) {
        var px = list[i], py = list[i + 1];
        /* THE RIBBON. The halo is stretched ALONG the corridor this coal is
         * standing in and pulled in ACROSS it, so the glow of one dot reaches
         * its neighbour and a run of money reads as a line of light rather than
         * as a row of separate beads. The axis comes from the cell's own open-
         * neighbour mask (recessAxes) — a junction gets the round one. */
        /* THE GLOW IS THIS COAL'S GLOW. It takes the same SIZE variation the
         * bead takes and the same BRIGHTNESS variation, because a small dim
         * coal that threw a full-sized full-strength halo would put the
         * variation back where it started: identical from a step away. */
        var rr = r * meta[m + 1];
        var axis = meta[m], rx = rr, ry = rr;
        if (axis === 1) { rx = rr * DOT_LONG; ry = rr * DOT_SHORT; }
        else if (axis === 2) { rx = rr * DOT_SHORT; ry = rr * DOT_LONG; }
        if (px < -rx || px > VIEW_W + rx || py < -ry || py > VIEW_H + ry) continue;
        /* AND THEY ARE NOT ALL THE SAME COAL. A per-dot strength, keyed on the
         * dot's own POSITION and on nothing else — never on the streak, the
         * rung, the wager or the session (RG-C5). It is the same value on frame
         * 1 and on frame 100,000, and the same at 1.01x and at 400x. */
        x.globalAlpha = meta[m + 2];
        x.drawImage(img, px - rx, py - ry, rx * 2, ry * 2);
      }
    }
    x.globalAlpha = 1;
    x.restore();
  }

  /** The local ground foreshortening of row `row`: its own screen height over
   *  its own screen tile width. POV_SQUASH is the AVERAGE of this across the
   *  board; a coin has to lie flat on the row it is actually on. */
  function rowSquash(row) {
    return (povY(row + 1) - povY(row)) / povTileW(row + 0.5);
  }

  function drawCoinRow(s, row) {
    /* FOUR batches now, not two: each of coins and power orbs splits into the
     * ones in open air and the ones with stone in front of them. The split is
     * per TILE and costs one array lookup per coin — the southward search that
     * answers it ran once, when the layer was built (see occlusionTable). */
    var dots = [], dotsX = [], pow = [], powX = [], c, k, cx, cy;
    /* THE PARALLEL META LISTS carry, for each dot, the two things its GLOW needs
     * and its position does not: which way the corridor runs here (from the
     * cell's own open-neighbour mask) and how strong this particular coal is
     * (from the cell's own coordinates). Both are pure functions of WHERE the
     * dot is — never of the streak, the rung or the session. */
    var mD = [], mDX = [], mP = [], mPX = [];
    var AX = recessAxes();
    var sc = povS(row + 0.5), sq = rowSquash(row);
    for (c = 0; c < COLS; c++) {
      k = M.key(c, row);
      var isOrb = s.grid.orbs[k], isPow = !isOrb && s.grid.power[k];
      if (!isOrb && !isPow) continue;
      cx = povCX(c, row); cy = povCY(row);
      var axis = AX[row * COLS + c] || 3;
      var jv = 1 + DOT_VAR * (heatHash(c * 5 + 1, row * 3 + 2) - 0.5) * 2;
      /* THE SECOND VARIATION, AND THE ONE THAT WAS MISSING. `jv` moves the
       * coal's SIZE and always did; what it could never move is how BRIGHT the
       * coal is, because the ink under it was opaque — CV of peak luminance
       * across the whole field measured 0.0000. `ja` is that, keyed on a
       * DIFFERENT hash of the same cell so size and strength do not travel
       * together, and it only ever subtracts (see DOT_BEAD_VA: the ceiling and
       * the reference both want the base to be the top of the field, not its
       * middle). A pure function of (c, row) — never the streak, the rung, the
       * wager or the session. RG-C5. */
      var jh = heatHash(c * DOT_VAR_KX + 3, row * DOT_VAR_KY + 5);
      var ja = 1 - DOT_BEAD_VA * jh * jh;
      /* Tested against the COIN's own half-height, not the tile's: a coin is a
       * flat ellipse lying on the ground, and it is behind the stone only if
       * the stone reaches below its top edge. */
      var hid = behindStone(s.grid, c, row, COIN_R * sc * sq);
      if (isOrb) { (hid ? dotsX : dots).push(cx, cy); (hid ? mDX : mD).push(axis, jv, ja); }
      else { (hid ? powX : pow).push(cx, cy); (hid ? mPX : mP).push(axis, jv, ja); }
    }
    if (!dots.length && !dotsX.length && !pow.length && !powX.length) return;
    /* DOTS STOP COUNTING, and you can see it. From the lock frame the field
     * loses its gold — not because the dots were removed (they are all still
     * there, in the same places, at the same size) but because none of them is
     * money any more. It is the largest and least missable of the four lock
     * signals, and it is the same change at dot 1, where 307 coins go out at
     * once, as at dot 400. */
    var dead = runLocked(s);
    /* THE COAL'S OWN GLOW. A dot is an ember sitting on cold stone, and the
     * stone under it carries a baked scorch (see paintFloor's EMBER SEATS);
     * this is the part of that light that is IN THE AIR, so it cannot be baked —
     * it has to leave with the dot when the dot is eaten.
     *
     * ONE SPRITE, BLITTED. A radial gradient built per coin would be 509
     * gradient objects a frame; the falloff is a fixed shape, so it is rendered
     * once into a small canvas and stamped. `lighter`, because it is light.
     *
     * ON-SCREEN ONLY, and that is the whole of its cost control: the row loop
     * walks all 50 rows and most of them are outside a 31-row window, so the
     * blit is skipped for every dot the camera cannot see.
     *
     * NOT WHEN THE RUN IS LOCKED. From the lock frame no dot on this board can
     * be counted, the field stops wearing money's hue, and a dead coal does not
     * glow. Same predicate the sheet swap uses — there is no second source of
     * truth for the lock. */
    if (!dead) drawDotHalos(ctx, [dots, dotsX, pow, powX], [mD, mDX, mP, mPX], sc);
    /* ONE decision for the row, taken once: is there a STUD to paint?
     * There is not — see THE DOT IS A COAL, NOT A STUD. `DOT_STUD` is the
     * must-fail seam and is false in the source, so this walks the ember path
     * and `studBlits` stays at zero for the whole frame. `dead` still picks the
     * ink, and it is still the one predicate `runLocked(s)`. */
    var img = DOT_STUD ? coinSheet(dead) : null;
    var cell = img ? coinCell(s) : 0;
    if (img) {
      if (dots.length) coinSprites(ctx, dots, img, cell, COIN_R * sc, 1);
      if (dotsX.length) {
        xraySeat(ctx, dotsX, COIN_R * sc, sq);
        coinSprites(ctx, dotsX, img, cell, COIN_R * sc, COIN_XRAY_A);
      }
    } else if (dead) {
      /* ASH. Flat slate ink, `source-over`, the geometry the lock was tuned on. */
      if (dots.length) emberPaint(ctx, dots, mD, COIN_R * sc, COIN_R * sc * sq, true);
      if (dotsX.length) {
        xraySeat(ctx, dotsX, COIN_R * sc, sq);
        emberPaint(ctx, dotsX, mDX, COIN_R * sc, COIN_R * sc * sq, true);
      }
    } else {
      /* A LIVE COAL. One bloom sprite, `lighter`, at this coal's own strength. */
      if (dots.length) drawDotBeads(ctx, dots, mD, COIN_R * sc, COIN_R * sc * sq);
      if (dotsX.length) {
        xraySeat(ctx, dotsX, COIN_R * sc, sq);
        drawDotBeads(ctx, dotsX, mDX, COIN_R * sc, COIN_R * sc * sq);
      }
    }
    /* The power orb breathes while a run is LIVE and is a still life the instant
     * it resolves. Both the rate and the amplitude are module constants — this
     * is identical at rung 1 and at rung 400 (RG-C5). The x-rayed orbs breathe
     * on the SAME clock and by the same amount: an orb behind stone that
     * pulsed differently from one in the open would be a second signal riding
     * on board position, and RG-C5 is about what the signal is keyed on. */
    if (pow.length || powX.length) {
      var rad = (boardIsSettled(s) ? POWER_REST_R : POWER_R + Math.sin(s.frame / 6) * POWER_BREATH) * sc;
      if (img) {
        if (pow.length) coinSprites(ctx, pow, img, cell, rad, 1);
        if (powX.length) { xraySeat(ctx, powX, rad, sq); coinSprites(ctx, powX, img, cell, rad, COIN_XRAY_A); }
      } else if (dead) {
        if (pow.length) emberPaint(ctx, pow, mP, rad, rad * sq, true);
        if (powX.length) { xraySeat(ctx, powX, rad, sq); emberPaint(ctx, powX, mPX, rad, rad * sq, true); }
      } else {
        if (pow.length) drawDotBeads(ctx, pow, mP, rad, rad * sq);
        if (powX.length) { xraySeat(ctx, powX, rad, sq); drawDotBeads(ctx, powX, mPX, rad, rad * sq); }
      }
    }
  }

  /* The maker's mark, struck into the monolith at the heart of the maze — the
   * one large solid face the board has. Every shipped Original carries one
   * (AUTOMAT's canvas marquee, Pulse's maker's mark); this build had none.
   * Deliberately quiet: it is a mark on the cabinet, not a message to read.
   *
   * It is struck into the TOP FACE of the monolith, so it rides the same
   * POV_WALL lift the stone does — a mark drawn on the footprint would be
   * underneath the block it is struck into. It is not scaled with the row: at
   * 5px it is already at the floor of legibility, and the row scale spans only
   * 0.76-1.00 across the whole board. */
  function paintWatermark(x) {
    var cx = povX(MARK_COL, MARK_ROW + 0.5), cy = povCY(MARK_ROW) - POV_WALL_Z;
    x.save();
    x.font = '5px "Geist Mono", ui-monospace, monospace';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.globalAlpha = 0.14;
    x.fillStyle = PAL.text;
    x.fillText('SWOOBZ', cx, cy);
    x.globalAlpha = 0.20;
    x.fillStyle = PAL.player;                   // the OO chain, the player ink, per house
    x.fillRect(cx - 5, cy + 3.4, 10, 0.6);
    x.restore();
    x.textAlign = 'left';
  }

  /* The GATE, in-canvas. It charges on SwoobahMath.meterFrac() — which is now
   * this projection's only consumer, since the chassis instrument is a ladder
   * of literal rungs rather than a needle. Keep the call: an 8px-tall bar has
   * room for a fraction and none for numerals, so the log projection is exactly
   * right here, and it stays the ONE place that decides where a multiplier sits
   * on a scale. Dark and inert until a run is live. */
  /* THE GATE, as the reference draws it: a NEON ARCH. Not a pickup, not a
   * pellet, not a square — a piece of architecture set into the top wall, and
   * the only white-hot object on the board.
   *
   * PROTECT #2 is what this drawing is for. The maze lattice is a demoted teal
   * whose brightest step is a 0.55px rim at luminance 0.30; the gate is a 0.9px
   * arch at 0.695 WITH a bloom. It wins against its own maze on that value gap,
   * and it can never read as a collectible because nothing else on the board is
   * a hollow arch you walk through.
   *
   * The gold charge inside it is the one place a value reaches the canvas: the
   * gate is where your money is, and it fills as your money grows. It is a
   * READOUT, not animation timing or intensity — nothing about the arch's
   * shape, stroke, bloom or hum changes with the rung. Flagged in the build
   * report because it is the only rung-keyed pixel left on the board. */
  function drawGate(s) {
    var live = s.round.phase.kind === 'active';
    /* THE GATE STOPS ACCEPTING — on the lock frame, visibly, on the board.
     *
     * The gold charge inside the arch already leaves at the fatal eat, one beat
     * earlier, and that is deliberate: the fill is the one rung-keyed pixel in
     * the build, so holding it through the reveal would make six frames of this
     * sequence render differently at rung 1 and at rung 400. It goes when the
     * money goes. What lands on the LOCK frame is the closure itself, and it is
     * rung-invariant: the ember filament drops to a dead slate and a blood
     * lintel is drawn across the mouth. The arch is the only hollow shape on
     * the board — barring it is the one change here that needs no caption.
     *
     * This deliberately spends PROTECT #2 (the gate wins against its own maze
     * purely on its value gap against its own maze) in the one state the gate is
     * supposed to lose: it is no longer a destination, so it no longer gets to
     * be the brightest thing on the board. It is restored in full the moment a
     * new round arms, because `s.warden` is cleared there. */
    var shut = runLocked(s);
    var frac = live ? SM.meterFrac(Round.liveMultiplierBps(s.round)) : 0;
    /* IT STANDS UP IN THE WALL NOW. The arch used to be drawn on the gate tile's
     * own 8x8 footprint, which was correct while the camera was overhead and is
     * a hoop lying on the floor under this one. It is set into the SOUTH FACE of
     * the wall the tile sits in, so it shares that face's geometry exactly: its
     * feet on the tile's near edge, its width the tile's near-edge width, and
     * its height a fraction of the same constant POV_WALL every block is
     * extruded by. 0.55 + half/POV_WALL is ~0.72 of the wall, so the whole arch
     * fits inside the stone it is cut through — which is the entire read. */
    var row = M.GATE.row;
    var foot = povY(row + 1);
    var xl = povX(M.GATE.col, row + 1), xr = povX(M.GATE.col + 1, row + 1);
    var cx = (xl + xr) / 2, half = (xr - xl) * 0.40;
    var springs = foot - GATE_RISE_Z;

    /* The mouth, so the arch reads as a way THROUGH rather than a hoop laid on
     * the floor: the corridor behind it goes dark. */
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx - half, foot);
    ctx.lineTo(cx - half, springs);
    ctx.arc(cx, springs, half, Math.PI, 0);
    ctx.lineTo(cx + half, foot);
    ctx.closePath();
    ctx.fillStyle = PAL.pit;
    ctx.fill();

    if (live) {                                    // gold: the money inside
      var h = (foot - (springs - half) - 1.2) * frac;   // the arch's own height
      ctx.save();
      ctx.clip();
      ctx.fillStyle = PAL.orb;
      ctx.fillRect(cx - half, foot - h, half * 2, h);
      /* Low-frequency hum, not a flicker (2-state, arcade grammar) — and now
       * gated on boardIsSettled() like everything else that moves.
       *
       * Found by _qa-rgc5.mjs's new stillness probe, which renders a RESOLVED
       * board at eight different frame counters and counts what moves: this
       * hum was the last thing on the board still breathing after the round was
       * over, 12 px of it. The engine does not normally produce a resolved
       * `phase` with a live `round` — but "normally" is not a guarantee, and
       * PROTECT #6 is the one property this build is not allowed to lose. */
      if (!boardIsSettled(s) && Math.floor(s.frame / 26) % 2 === 0) {
        ctx.fillStyle = PAL.power;
        ctx.fillRect(cx - half, foot - h, half * 2, 0.5);
      }
      ctx.restore();
    }

    // the arch itself, with its bloom
    ctx.beginPath();
    ctx.moveTo(cx - half, foot);
    ctx.lineTo(cx - half, springs);
    ctx.arc(cx, springs, half, Math.PI, 0);
    ctx.lineTo(cx + half, foot);
    ctx.strokeStyle = shut ? PAL.textDim : PAL.player;
    ctx.globalAlpha = live ? 1 : (shut ? GATE_SHUT_A : GATE_IDLE_A);
    ctx.lineWidth = GATE_W;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    /* `* dscale` because shadowBlur is in DEVICE pixels and skips the transform
     * — the one exception in the whole 2D API (see the note where withShadow()
     * used to be). Unscaled, GATE_GLOW made the bloom a different size on every
     * device. */
    if (live) { ctx.shadowColor = PAL.player; ctx.shadowBlur = GATE_GLOW * dscale; }
    ctx.stroke();
    if (live) ctx.stroke();                        // twice: the bloom accumulates

    /* THE LINTEL. One blood bar across the springing line, so the arch stops
     * being a way through and becomes a wall with a mark on it. Blood is the
     * Warden's and nothing else's (see PAL.danger) — and closing this is the
     * Warden's act, so the hue is carrying its one meaning, not leaking. */
    if (shut) {
      ctx.globalAlpha = 1;
      ctx.fillStyle = PAL.danger;
      ctx.fillRect(cx - half - GATE_W / 2, springs - GATE_BAR_H / 2,
                   half * 2 + GATE_W, GATE_BAR_H);
    }
    ctx.restore();

    /* THE "GATE" LABEL IS GONE, and the arch carries the meaning alone.
     *
     * It was illegible at every size and it could not be fixed in place, for
     * three reasons that compound:
     *
     *  1. CYAN ON CYAN, measured. Volt at the alpha it was drawn with, over the
     *     block face it sat on, is 2.45:1 — against a 4.5:1 floor for body text
     *     and a 3:1 floor for anything structural. It cannot be recoloured out
     *     of the problem either: the gate is the player's ink by PROTECT #2, and the block
     *     under it is the maze's teal by construction.
     *  2. IT STRADDLED TWO BACKGROUNDS. The label centred on the GATE's own
     *     column (13.5 tiles) while the solid block beneath spans columns 13-14
     *     (centre 14.0), so 2.25 logical px of a 12.5 px word hung off the face
     *     and over the dark corridor. Half the word had one contrast, half had
     *     another.
     *  3. AT 5.2 LOGICAL PX it is 9.2 CSS px on a 393px iPhone. Four mono
     *     glyphs at 9 px are texture, not type, at ANY contrast — and the one
     *     treatment that would have carried them, an opaque plate, was already
     *     rejected here as a UI tooltip pasted onto the game world.
     *
     * Nothing is lost, because the chassis already says the word FIVE times at
     * readable sizes, including on the primary CTA during a live run:
     *     index.html:92   "Walk to the GATE to bank what you have."
     *     index.html:103  "Cash out by walking into the GATE"
     *     ui.js:287       the CTA itself — "CASH OUT AT THE GATE"
     *     ui.js:290       "Drive to the GATE to bank ..."
     *     ui.js:304       "Cash out by walking into the GATE"
     * The canvas label was the same word in the one register where it could not
     * be read. The referent is unambiguous: the arch is the only hollow shape
     * on the board, the only white-hot object on it, and the only thing that fills
     * with gold as your money grows — and §4 settles that cash-out is a PLACE,
     * which is why no other place here (the tunnels, the power orbs) is
     * labelled either. */
  }

  /* ── THE VIEW CLIP — one Liang-Barsky, two customers ───────────────────────
   *
   * The GATE beacon and the Warden's bolt both need the same question answered:
   * where does the straight line between two projected points meet the edge of
   * the canvas. Writing it twice is how the two answers drift apart, and both of
   * them are load-bearing (one is the only way a player finds cash-out, the
   * other is the only thing keeping a presentation fix out of the spawn logic).
   *
   * Returns the [t0, t1] sub-interval of the segment that lies INSIDE the view
   * box, or null if the segment misses it entirely. `t` is the usual 0..1 along
   * (x0,y0) -> (x1,y1), so `t0 === 0` means "this segment starts on screen" —
   * which is exactly the test both callers turn out to want. */
  function viewClip(x0, y0, x1, y1) {
    var dx = x1 - x0, dy = y1 - y0;
    var t0 = 0, t1 = 1;
    var p = [-dx, dx, -dy, dy];
    var q = [x0, VIEW_W - x0, y0, VIEW_H - y0];
    for (var i = 0; i < 4; i++) {
      if (p[i] === 0) { if (q[i] < 0) return null; continue; }
      var r = q[i] / p[i];
      if (p[i] < 0) { if (r > t1) return null; if (r > t0) t0 = r; }
      else { if (r < t0) return null; if (r < t1) t1 = r; }
    }
    return { t0: t0, t1: t1 };
  }

  /* ── THE GATE BEACON — how you find a PLACE you cannot see ─────────────────
   *
   * THE PROBLEM, MEASURED, NOT ARGUED. Cash-out is a PLACE: `M.GATE` is one tile
   * at row 1 and the spawn is row 48, 57 tiles away. At CAM_Z 1.62 the view
   * holds 31 of 50 rows, so `_qa-followcam.mjs` measures the GATE off screen for
   * 71.3% of the walk. A player is being told to go somewhere that is not there.
   *
   * WHAT THIS IS. The GATE's own LIGHT, banked against the inside of the view at
   * the true bearing. It is not an arrow, a compass, a minimap or a chrome
   * element: an exit throws light back down the corridor it opens onto, and the
   * light is stronger the closer you are to it. It is the same object as the
   * arch's bloom in `drawGate`, seen from too far away to see the arch.
   *
   * IT ANSWERS THE TWO QUESTIONS AND IT IS GATED ON BOTH:
   *
   *   WHICH WAY  the source sits where the ray from YOU to the GATE leaves the
   *              canvas — not where the GATE's point clamps to the rim, which is
   *              the nearest edge and is a different (and sometimes wrong)
   *              direction. Walk into the light and you are walking at the gate.
   *              `_qa-followcam.mjs` sweeps the whole route and asserts the
   *              bearing agrees with the true one to 1e-9 at every step.
   *   HOW FAR    reach and intensity, together, monotone in the board-space
   *              distance. Big and bright is close; small and faint is far. The
   *              probe asserts STRICT monotonicity over the route, so the cue
   *              can never lie about which way it is moving — and the discrete
   *              beat is arrival: the beacon ends on exactly the frame the arch
   *              itself enters the view, so there is never two of it.
   *
   *   Stated as a limitation rather than dressed up: "how far" is an ANALOGUE
   *   channel. It is monotone and redundant (two quantities move together) but
   *   it is not countable — it says nearer/further, not "eleven tiles".
   *
   * WHAT IT DELIBERATELY DOES NOT DO: solve the maze. It is a BEARING, not a
   * route. A drawn path would hand the player the corridor sequence, and the
   * corridor sequence is the game.
   *
   * WHY IT IS DRAWN BETWEEN THE STONE AND THE MONEY. The banner plate already
   * damages 44 of 509 coins by lying over them (session 9 §51) and that is an
   * open complaint; a second offender is not acceptable. Painting the beacon
   * after the stone pass and BEFORE the coin pass makes it structurally
   * impossible for it to touch a coin's own pixels — the money and the cast are
   * drawn on top of it at full alpha, unchanged. It is also physically right:
   * the light is far away and the money is in front of you. What it CAN do is
   * lift the floor a coin sits on, so that is measured rather than assumed.
   *
   * RG-C5. Every input is a POSITION: the player's board px and `M.GATE`'s tile.
   * No rung, no wager, no multiplier, no streak, no balance and no clock reaches
   * it — there is no frame counter in this function at all, which is also why a
   * settled board stays byte-identical (PROTECT #6). */
  /** How close counts as "you are on top of it", in BOARD px. Four tiles: the
   *  beacon is at full strength for the last stretch rather than snapping. */
  var BEACON_NEAR_PX = 4 * TILE;
  /** The far end of the ramp is the board's own DIAGONAL, so the normalisation
   *  is a property of the board rather than a tuned number — change the topology
   *  and the ramp still spans exactly "next to it" to "as far as it gets". */
  var BEACON_FAR_PX  = Math.sqrt(BOARD_W * BOARD_W + BOARD_PX_H * BOARD_PX_H);
  /** Reach, in LOGICAL px, at each end of that ramp. The canvas is 202 x 347, so
   *  78 is well over a third of its width — a wash you cannot miss — and 26 is a
   *  rumour. This is the FULL radius of the source; see BEACON_PUSH_F for how
   *  much of it is on screen. */
  var BEACON_R_NEAR = 66, BEACON_R_FAR = 30;
  /** Peak alpha at each end.
   *
   * THESE TWO NUMBERS WERE SET BY A MEASUREMENT THAT WENT RED, not by taste. At
   * 0.42/0.12 with the source only 6 px outside the rim, `_qa-followcam.mjs`
   * measured the beacon costing ONE coin 56.7% of its separation and pushing it
   * under 3:1 — my own light eating the money, which is the exact defect the
   * draw-order was chosen to make impossible and which the draw-order alone does
   * NOT prevent (it stops the light touching a coin's pixels; it does not stop
   * the light lifting the floor out from under one).
   *
   * The constraint is therefore: additive light bright enough to read at the rim
   * and dim enough that no coin loses more than 5% of its separation anywhere on
   * the route. That is measured, per coin, as a DIFFERENCE between the same
   * frame with and without — see the probe. */
  var BEACON_A_NEAR = 0.30, BEACON_A_FAR = 0.13;
  /** How far outside the rim the SOURCE sits, as a fraction of its own reach.
   *
   * It was a flat 6 px, which put the gradient's hot core just inside the frame.
   * As a fraction the core is always off screen and what the player gets is the
   * OUTER shoulder of the falloff — which is both what distant light looks like
   * and what keeps the lift off the money. At 0.55 the on-screen part starts
   * where the gradient has already dropped to about a quarter of its peak. */
  var BEACON_PUSH_F = 0.25;

  /** The beacon, as data: null when the GATE is on screen (you can see the arch,
   *  so there is nothing to point at), otherwise where the light comes from, how
   *  far it reaches and how hard it burns. Pure — reads positions and nothing
   *  else. Exported so an instrument measures the renderer's own answer. */
  function gateBeacon(s) {
    var p = s && s.player;
    if (!p) return null;
    var gx = povCX(M.GATE.col, M.GATE.row), gy = povCY(M.GATE.row);
    if (gx >= 0 && gx <= VIEW_W && gy >= 0 && gy <= VIEW_H) return null;
    var me = povPoint(p.x, p.y);
    var ux = gx - me.x, uy = gy - me.y;
    var ul = Math.sqrt(ux * ux + uy * uy);
    if (!(ul > 0)) return null;
    ux /= ul; uy /= ul;
    /* WHERE THE RAY LEAVES THE VIEW, not where the GATE's point clamps to it.
     * Those differ whenever the camera is against its clamp — i.e. exactly at
     * the top of the board, where the player is closest to cashing out. */
    var seg = viewClip(me.x, me.y, gx, gy);
    var ex, ey;
    if (seg && seg.t0 === 0) { ex = me.x + (gx - me.x) * seg.t1; ey = me.y + (gy - me.y) * seg.t1; }
    else { ex = Math.min(Math.max(gx, 0), VIEW_W); ey = Math.min(Math.max(gy, 0), VIEW_H); }
    /* THE DISTANCE IS BOARD-SPACE, not screen-space, and that matters: screen
     * distance is a function of the zoom, so a beacon keyed on it would say
     * "closer" when the camera pushed in. This says how far you have to WALK. */
    var bx = (M.GATE.col + 0.5) * TILE - p.x, by = (M.GATE.row + 0.5) * TILE - p.y;
    var d = Math.sqrt(bx * bx + by * by);
    var q = (d - BEACON_NEAR_PX) / (BEACON_FAR_PX - BEACON_NEAR_PX);
    if (q < 0) q = 0; else if (q > 1) q = 1;
    var rr = BEACON_R_NEAR + (BEACON_R_FAR - BEACON_R_NEAR) * q;
    var push = rr * BEACON_PUSH_F;
    return {
      x: ex + ux * push, y: ey + uy * push,
      ex: ex, ey: ey, ux: ux, uy: uy, dist: d, q: q, push: push,
      r: rr,
      a: BEACON_A_NEAR + (BEACON_A_FAR - BEACON_A_NEAR) * q,
    };
  }

  /** `#rrggbb` at alpha `a`, as an rgba() string. The beacon's three stops are
   *  the SAME ink at three alphas — one colour, three densities — so the light
   *  cannot drift off the palette by being written out three times. */
  function inkA(hex, a) {
    var h = hex.charAt(0) === '#' ? hex.slice(1) : hex;
    return 'rgba(' + parseInt(h.slice(0, 2), 16) + ',' + parseInt(h.slice(2, 4), 16) + ',' +
           parseInt(h.slice(4, 6), 16) + ',' + a.toFixed(4) + ')';
  }

  function drawGateGlow(s) {
    /* THE OFF SWITCH, stated rather than implied. At CAM_Z 1 the whole board is
     * on screen and `gateBeacon` would return null anyway — but returning here
     * makes the pre-camera frame byte-for-byte identical instead of identical-
     * by-argument, which is the same standard `CAM_ON` holds everywhere else. */
    if (!CAM_ON) return;
    /* ONLY WHILE THE GATE IS ACCEPTING, and that is BOTH of drawGate's own two
     * conditions rather than one of them. RG-C5 standing is unchanged: both are
     * STATES, not values, and rung 1 and rung 400 produce byte-identical light.
     *
     *   phase.kind === 'active'   nothing beckons before a bet is placed
     *   !runLocked(s)             and nothing beckons after the Warden spawns
     *
     * THE SECOND CLAUSE WAS MISSING AND THE RENDER FOUND IT. `phase.kind` stays
     * 'active' all the way through the dying window — the round does not settle
     * until the receipt — so a beacon gated on it alone kept burning through the
     * whole death beat, pointing at an arch that had just been barred. Three
     * costs, and the third is not cosmetic:
     *   1  it is a LIE. From the lock frame there is nothing left to walk to;
     *      drawGate draws the blood lintel across the mouth on that exact frame.
     *   2  it competes with the bolt, which is the one thing that beat is for.
     *   3  THE DEAD COIN. From the lock frame the whole field repaints in
     *      `orbDead`, which measures 2.16:1 ink-on-ink against this floor — a
     *      known, bisected, separately-owned defect that arrived with the lava
     *      floor at 012f759. This light is ADDITIVE and would lift the ground
     *      out from under exactly those coins. Ending here means this change
     *      cannot touch that number AT ALL, rather than touching it a little. */
    if (!(s && s.round && s.round.phase.kind === 'active')) return;
    if (runLocked(s)) return;
    var b = gateBeacon(s);
    if (!b) return;
    ctx.save();
    /* ADDITIVE, so it is LIGHT and not a plate. `lighter` can only ever raise a
     * pixel's value, so this can never darken, hide or punch a hole in anything
     * — which is precisely the failure the banner plate has. */
    ctx.globalCompositeOperation = 'lighter';
    var g = typeof ctx.createRadialGradient === 'function'
      ? ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r) : null;
    if (g && g.addColorStop) {
      g.addColorStop(0, inkA(PAL.player, b.a));
      g.addColorStop(0.45, inkA(PAL.player, b.a * 0.34));
      g.addColorStop(1, inkA(PAL.player, 0));
      ctx.fillStyle = g;
    } else {
      /* The node gate's stub context has no gradients. Paint the same ink as a
       * flat disc at the same geometry so a headless check still sees the light
       * reach the canvas — the SHAPE is not what those checks are about. */
      ctx.fillStyle = inkA(PAL.player, b.a * 0.34);
    }
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  /** Frames elapsed inside the dying window, clamped. Holds at DEATH_TOTAL_F
   *  once the phase flips to 'settled', so the rest state renders identically
   *  on both sides of that boundary and nothing twitches at the seam. */
  function deathElapsed(s) {
    var e = DEATH_TOTAL_F - s.deathFrames;
    return e < 0 ? 0 : (e > DEATH_TOTAL_F ? DEATH_TOTAL_F : e);
  }

  /* THE WARDEN IS THE DOT. Not a monster that shows up — the collectible that
   * was always the one, revealed on the tile it was always on. It is drawn at
   * exactly the geometry drawCoinRow() uses for every other coin (COIN_R at the
   * tile centre, scaled and squashed by ITS OWN ROW like every other coin),
   * because that identity IS the story: for six frames it is still an ordinary
   * gold coin, and then it isn't, and it never moved. It is also what is left on
   * the board when everything else stopped. */
  function drawWarden(s, row) {
    if (!s.warden || s.warden.row !== row) return;
    var e = deathElapsed(s);
    var reveal = e < DEATH_PROLOGUE_F;
    /* IT NEVER LEAVES THE TILE. The blood coin is on screen continuously from
     * the second frame of the reveal to the last frame of rest — through the
     * run it sits ON the held avatar, which is the dot he swallowed still
     * inside him, and it is the mark the bolt is coming to.
     *
     * The seize and the winding are the two beats it is NOT drawn in: there the
     * Warden IS the blood core inside the bar, and drawing a second disc as well
     * put two red marks on screen a few pixels apart. The last pose's core lands
     * on this centre, so the handover back to it at rest is exact. */
    if (!reveal && e >= DEATH_SEIZE_AT && deathPose(e) < DEATH_POSES) return;
    var rx = COIN_R * povS(row + 0.5);
    ctx.beginPath();
    ctx.ellipse(povCX(s.warden.col, row), povCY(row), rx, rx * rowSquash(row),
                0, 0, Math.PI * 2);
    ctx.fillStyle = reveal ? PAL[WARDEN_FLICKER[e]] : PAL.danger;
    ctx.fill();
  }

  /** Sprite-pose index for a point in the dying window: -1 through the reveal,
   *  the run and the seize, >= DEATH_POSES once he is wound down and at rest.
   *  Only the winding reads this; the beats before it are keyed on their own
   *  boundaries, which is why the run could be inserted without touching a
   *  single number in the pose tables. */
  function deathPose(e) {
    return (e < DEATH_WIND_AT) ? -1 : Math.floor((e - DEATH_WIND_AT) / DEATH_POSE_F);
  }

  /* ── CAST C · THE PIXEL CAST ───────────────────────────────────────────────
   * Six characters as pixel grids, authored in code and drawn in the grammar
   * drawAvatarPixels already uses for the death: ONE 1x1 fillRect per lit cell,
   * on integer coordinates, batched by ink. Source of record for the art is
   * `output/sprites/cast-C-behaviour.mjs` (the bake-off winner); this is the
   * wired copy and it is ink-for-ink identical to it.
   *
   * INK: '.' transparent · '#' body · '+' light · '-' shade · 'o' dark (coal).
   *
   * WHY PIXELS, on a board made of smooth slabs. Hard pixels beside vector
   * slabs are a register clash on paper, and every other option loses the one
   * thing that has to survive: five hunters plus a player must stay tellable
   * apart at a 14.0px tile on a Pixel 7, which is about 1.75 DEVICE PIXELS PER
   * CELL. At that size a curve is a smear, a 1px flourish does not exist, and
   * only whole-body proportion reads. So every silhouette here is a proportion
   * — where the mass sits, which diagonal it runs on, how far its eye is from
   * its body — derived from that hunter's actual rule in entities.js
   * targetFor(), not from a wish to look different. The full per-character
   * derivation is in the cast file's header; the one-liners are on each grid.
   *
   * COLOUR IS A VALUE RAMP, not five hues (measured relative luminance 0.856 /
   * 0.712 / 0.541 / 0.429 / 0.306, alternating warm/cool), so two hunters that a
   * one-tile corridor crops to a similar blob still separate. Bodies sit at
   * 6.0:1 or better on the corridor floor.
   *
   * THE LIGHT RIM, stated accurately: FOUR of the five hunters carry a '+' rim
   * along their top edge, and that rim is what keeps the silhouette closed when
   * one crosses a lit wall. THE CHASER CARRIES NONE — its grid has zero '+'
   * cells and its `light` is its `body`, so the rim would be a no-op twice over
   * — and it is the one hunter that does not need one: it is the top of the ramp
   * and therefore the highest-contrast hunter over the lit slab in the cast
   * (2.43:1 on PAL.wallLit, where the stalker's body manages 1.05:1). Porcelain
   * on teal closes its own silhouette. Any NEW hunter drawn below the chaser on
   * the ramp needs the rim; the chaser is the stated exception, not the pattern.
   *
   * Coal is used ONLY INSIDE A HUNTER'S BODY — a coal cell on the outer edge
   * dissolves into the dark floor (coal #0D0F15 is 1.08:1 on floor #081a23) and
   * eats the silhouette there. That was NOT true when this comment was first
   * written: the flanker had two such cells and they were exactly the failure
   * described. They are fixed (see the flanker's own note) and validate.mjs now
   * gates the rule on all five grids instead of asserting it in prose.
   * The PLAYER's coal is the one deliberate exception in the cast and it is a
   * different thing: his intake slot is an APERTURE cut in from the leading
   * edge — open to air on exactly one side, by design, because that opening IS
   * the gesture — and it is pinned cell-for-cell to PLAYER_SLOT by the gate.
   *
   * THE LIGHT IS THE BOARD'S, AND IT DOES NOT TURN WITH ANYONE. contactShadow()
   * already assumes a fixed light from above; the '+' / '-' ramps are authored
   * to the same light. See PLAYER_SLOT for how the player keeps that ramp world-
   * anchored while still facing four ways, and drawHunters() for why the hunters
   * mirror rather than rotate. */
  var CAST_PAL = {
    /* WHITE-HOT EMBER — see PAL.player for where the hue comes from and what it
     * measures. body === PAL.player and shade === PAL.playerDim, which is what
     * keeps the stun flash exactly one step down its own ramp.
     *
     * THIS RAMP PAINTS THE FALLBACK, NOT THE SHIPPED FIGURE, and saying so is
     * the honest half of "the player goes white-hot". In a browser `castBlit`
     * wins and the player on screen is the RABBIT CELL OF THE ATLAS — photo-
     * derived pixel art in the crew uniform, which never wore volt and does not
     * wear this either. These four inks reach the canvas in bare node (every
     * `_qa-*` probe), while the atlas decodes, and in the death winding. Making
     * the shipped figure white-hot is a re-bake of `js/castsheet.js`, i.e. art. */
    player:   { body: '#FFE7D6', light: '#FFF3EB', shade: '#A67859', dark: '#0D0F15' },
    /* chaser is the TOP of the ramp on purpose: it is the only hunter that goes
     * ELROY and stops patrolling entirely, so it is the one that must always be
     * findable. It is flat (light === body) because there is nothing above
     * porcelain in the locked palette. */
    chaser:   { body: '#F2EEE4', light: '#F2EEE4', shade: '#C2B8A6', dark: '#0D0F15' },
    ambusher: { body: '#d7dce3', light: '#F2EEE4', shade: '#a7b0bc', dark: '#0D0F15' },
    flanker:  { body: '#C9C2B0', light: '#F2EEE4', shade: '#8f97a3', dark: '#0D0F15' },
    erratic:  { body: '#a7b0bc', light: '#d7dce3', shade: '#8f97a3', dark: '#0D0F15' },
    /* stalker is the BOTTOM of the ramp — it hunts your past from behind and
     * low, so it reads as a shadow on the floor. It is the only hunter whose
     * `shade` is coal, and that is safe HERE and nowhere else: its shaded cells
     * are its ground line, which is exactly where contactShadow() already
     * darkens the slab. Its legibility is carried by the long unbroken lit top
     * edge — and that edge is the THINNEST margin in the cast, so quote the
     * worst surface, not the flattering one. Rim #c9d0d9 measures 3.61:1 over
     * PAL.wall (the mid-teal slab face) but only 1.81:1 over PAL.wallLit (the
     * lit rim of that slab), and the stalker's BODY over the same lit rim is
     * 1.05:1 — i.e. on the lit edge of a wall this hunter IS its top line and
     * nothing else. On the corridor floor where it actually lives it is 6.02:1.
     * That is not a regression: the retired #98A1B3 rim measured 1.08:1 on the
     * lit rim, so this is a 1.7x improvement on the worst case. It is still the
     * floor of the whole cast, and any further darkening of the ramp has to
     * start by fixing THIS number. */
    stalker:  { body: '#8f97a3', light: '#c9d0d9', shade: '#0D0F15', dark: '#0D0F15' },
  };

  /* THE PLAYER'S BODY, 12x12, WITHOUT its intake slot.
   *
   * This is cast C's player pose with the coal slot filled back in, so there is
   * exactly ONE copy of the body in this file and no second grid to drift out of
   * step: stamping PLAYER_SLOT onto it in the facing-RIGHT orientation
   * reproduces the authored pose cell for cell.
   *
   * He is the only ROUNDED body in the cast, and that is behaviour, not taste:
   * entities.js updatePlayer() §7.2 CORNERING lets the PLAYER begin a turn
   * before the tile centre and finish after it, and says in as many words that
   * hunters cannot — they turn only on tile centres, at 90 degrees. So every
   * hunter below is cut on hard orthogonal or diagonal edges, and he is not.
   *
   * The occupancy is the SAME rounded box drawAvatarPixels clips the death to
   * (verified: 132 cells, 0/144 mismatch against the qa^2+qb^2 <= 16 mask), which
   * is what makes the seize land on the silhouette he was still wearing. */
  var PLAYER_BODY_ART = [
    '..++++++++..',
    '.+########+.',
    '+##########-',
    '+##########-',
    '+##########-',
    '+##########-',
    '+##########-',
    '-##########-',
    '-##########-',
    '-##########-',
    '.-########-.',
    '..--------..',
  ];

  /* THE INTAKE SLOT, as a rectangle in the facing-RIGHT pose: three cells deep,
   * cut in from the LEADING edge, four cells tall.
   *
   * WHY ONLY THE SLOT MOVES WITH THE HEADING. The body's occupancy is exactly
   * 4-fold symmetric — 0 of 144 cells differ under a 90-degree rotation, and 0
   * of 144 under a mirror — so rotating the body is a NO-OP. That is not a
   * shortcut, it is the whole reason the ramp survives: the board's light is
   * fixed from above, and a '+' rim that rotated with the sprite would light him
   * from the SIDE the moment he walked up. Rotating the slot alone gives four
   * correct headings with the ramp still pinned to the world, at zero cost. */
  var PLAYER_SLOT = { x1: 11, y0: 4, y1: 7, depth: 3 };

  /* THE FIVE HUNTERS, 14x14, ONE canonical pose each, FACING RIGHT. */
  var HUNTER_ART_SRC = {
    /* CHASER — `targetFor` returns the tile you are standing on, recomputed
     * every tile centre, and it is the only hunter that goes Elroy. So: the
     * leanest thing in the cast, perfectly symmetric about its own travel axis
     * (no lateral mass anywhere, because it never deviates), tapering to a point
     * with ONE coal visor dead on the centre line behind it — its eye is on the
     * axis because its target is on the axis. Reads as: shortest line to me,
     * and it does not stop. */
    chaser: [
      '..............',
      '..............',
      '.###..........',
      '.#####........',
      '.#########....',
      '.###########..',
      '...#####oo####',
      '...#####oo##--',
      '.#########--..',
      '.#####----....',
      '.###--........',
      '.---..........',
      '..............',
      '..............',
    ],
    /* AMBUSHER — `offsetAhead(player, 4)`. It never targets you; it targets four
     * tiles ahead of your heading. One gesture: the mass is dumped at the BACK
     * and a small head is thrown forward and UP on a long neck, with the only
     * visor in the sprite out in that far head. Its eye is nowhere near its
     * body. Reads as: it is already where I am going. */
    ambusher: [
      '..............',
      '..........++++',
      '.........+#oo#',
      '.........##oo-',
      '.........----.',
      '.++++++++#....',
      '+#######-.....',
      '#######-......',
      '#######.......',
      '-######.......',
      '.-#####.......',
      '..-----.......',
      '..............',
      '..............',
    ],
    /* FLANKER — reflects the CHASER through a 2-ahead pivot, so it arrives on
     * the side opposite the chaser. The only laterally-massed hunter: two arms
     * swept forward at the outer tips, above and below, a thin waist, and only a
     * stub of nose on the travel axis — nearly all of its area sits OFF the line
     * it moves along. TWO visors, one per arm: it is half of a pincer and it is
     * watching the flank. The waist gap is the largest hole in the cast.
     *
     * ROUND-2 CORRECTION, 2 cells. (10,2) and (10,11) were coal, and each had a
     * TRANSPARENT neighbour — (10,3) below the upper visor, (10,10) above the
     * lower one — so on the corridor floor those two cells were the only place
     * in the cast where the rule three paragraphs up was actually broken: coal
     * #0D0F15 is 1.08:1 on floor #081a23, so both cells dissolved and each visor
     * ate a bite out of its own arm's outline. They are now the ink the board's
     * fixed overhead light dictates for the edge they sit on — (10,2) is a
     * BOTTOM edge, so shade; (10,11) is a TOP edge, so light — which also closes
     * each arm's ramp run into an unbroken line. Occupancy is untouched (still
     * 100 lit cells): only the ink moved. Each visor is now a 3-cell L, and the
     * two remain each other's 180-degree partner, which is the pincer read. */
    flanker: [
      '.....+++++++++',
      '...######oo##.',
      '..-------o--..',
      '.....+####....',
      '......+##-....',
      '......+##-....',
      '......+#####++',
      '......-#####--',
      '......-##-....',
      '......-##-....',
      '.....#####....',
      '..+++++++o++..',
      '...######oo##.',
      '.....---------',
    ],
    /* ERRATIC — not random: a BINARY flip at eight tiles. Far away it charges
     * you, close up it abandons the chase and bolts for its corner. The shape is
     * that contradiction held still: a top-heavy head-mass displaced BACKWARD
     * over a narrow front foot — already tipping away down the diagonal it flees
     * along — while a short nose still points at you. Two visors, deliberately
     * misaligned in height and depth, so its two halves look at different
     * things. It runs the opposite diagonal to the ambusher, which is what keeps
     * those two apart in silhouette. */
    erratic: [
      '.+++++++......',
      '.+####oo#.....',
      '.+####oo-.....',
      '..+######-....',
      '...+######-...',
      '....+####oo-..',
      '.....+###oo#-.',
      '......+######-',
      '......-####-..',
      '.......+##-...',
      '.......###-...',
      '........+#-...',
      '........##-...',
      '........--....',
    ],
    /* STALKER — targets the tile you occupied twenty frames ago, so it cuts the
     * corner you just turned instead of following you round it. LOW AND LONG,
     * for a thing that reads the floor: the only sprite that does not use the
     * top half of its box at all — a long ramp bottom-aligned on the corridor
     * floor, tapering to a tail behind it (the trail it is standing in) and
     * rising to a blunt head at the front. Its visor is the only WIDE, low,
     * horizontal slit in the cast, set just above the ground line: it is
     * scanning the floor, not the corridor. */
    stalker: [
      '..............',
      '..............',
      '..............',
      '..............',
      '..............',
      '..............',
      '..............',
      '..........++++',
      '........++####',
      '......++#oooo#',
      '...+++###oooo#',
      '.++###########',
      '+############-',
      '.------------.',
    ],
  };

  /* ── the cast, compiled ───────────────────────────────────────────────────
   * Ink codes: 0 transparent · 1 body · 2 light · 3 shade · 4 dark. Compiled
   * once at load into flat byte arrays so a frame is a tight integer loop and
   * never a string index. */
  var INK_CODE = { '.': 0, '#': 1, '+': 2, '-': 3, o: 4 };

  function compileArt(rows) {
    var n = rows.length, a = new Uint8Array(n * n), y, x;
    for (y = 0; y < n; y++) {
      for (x = 0; x < n; x++) a[y * n + x] = INK_CODE[rows[y].charAt(x)] || 0;
    }
    return a;
  }

  /** [body, light, shade, dark] — ink codes 1..4 in order. */
  function inkList(p) { return [p.body, p.light, p.shade, p.dark]; }

  var PLAYER_BODY_PX = compileArt(PLAYER_BODY_ART);

  /** The player's grid for one heading, with the slot cut `depth` cells in from
   *  the leading edge. The slot rectangle is authored facing RIGHT and mapped
   *  onto the heading here; the BODY is untouched, because it is invariant. */
  function playerArt(dir, depth) {
    var g = new Uint8Array(PLAYER_BODY_PX), s = PLAYER_SLOT, x, y, gx, gy;
    for (y = s.y0; y <= s.y1; y++) {
      for (x = s.x1 - depth + 1; x <= s.x1; x++) {
        if (dir === 'left')      { gx = 11 - x; gy = y; }
        else if (dir === 'up')   { gx = y;      gy = 11 - x; }
        else if (dir === 'down') { gx = 11 - y; gy = x; }
        else                     { gx = x;      gy = y; }
        g[gy * 12 + gx] = 4;                             // coal
      }
    }
    return g;
  }

  /** PLAYER_ART[dir] = [shallow aperture, authored aperture]. Eight grids, built
   *  ONCE at load — nothing about the sprite is computed inside a frame.
   *
   *  The two states are the whole of the chew, and the deep one is the AUTHORED
   *  pose: drawAvatar picks it whenever `open >= AVATAR_MOUTH_REST`, and at rest
   *  `open` IS AVATAR_MOUTH_REST, so the settled frame is pinned to the authored
   *  aperture and does not chew. That coupling is why the rest state cannot
   *  drift into an idle loop (PROTECT #6). */
  var PLAYER_ART = (function () {
    var out = {}, dirs = ['up', 'left', 'down', 'right'], i, d;
    for (i = 0; i < dirs.length; i++) {
      d = dirs[i];
      out[d] = [playerArt(d, PLAYER_SLOT.depth - 1), playerArt(d, PLAYER_SLOT.depth)];
    }
    return out;
  })();

  /** The player's OCCUPANCY (1 per lit cell) and its cell count. drawAvatarPixels
   *  clips the seize to this, so "the seize lands on the silhouette he was still
   *  wearing" is a coupling in code rather than a comment in one. Heading-free,
   *  by the 4-fold symmetry documented on PLAYER_SLOT. */
  var PLAYER_MASK = (function () {
    var m = new Uint8Array(144), i;
    for (i = 0; i < 144; i++) m[i] = PLAYER_BODY_PX[i] ? 1 : 0;
    return m;
  })();
  var PLAYER_PX = (function () {
    var n = 0, i;
    for (i = 0; i < 144; i++) n += PLAYER_MASK[i];
    return n;                                            // 132
  })();

  var PLAYER_INKS = inkList(CAST_PAL.player);
  /* THE STUN DIM-FLASH, preserved. Every body ink collapses onto the shade step
   * — which IS PAL.playerDim, one step down the player's own ramp and the exact
   * relationship the flash has always had (the ink itself moved from volt's
   * #00848C to the ember's #A67859 on 17 Aug; the STRUCTURE did not) — while the
   * coal intake stays, so he dims without going to a flat blob and the slot
   * still says which way he is facing. */
  var PLAYER_INKS_DIM = [CAST_PAL.player.shade, CAST_PAL.player.shade,
                         CAST_PAL.player.shade, CAST_PAL.player.dark];

  var HUNTER_ART = {}, HUNTER_INKS = {}, HUNTER_EYE_INKS = {};
  (function () {
    var ids = ['chaser', 'ambusher', 'flanker', 'erratic', 'stalker'], i, id;
    for (i = 0; i < ids.length; i++) {
      id = ids[i];
      HUNTER_ART[id] = compileArt(HUNTER_ART_SRC[id]);
      HUNTER_INKS[id] = inkList(CAST_PAL[id]);
      /* THE EATEN STATE, as an ink list rather than a second grid: null skips a
       * pass entirely, so painting a hunter's own grid with this list paints
       * ONLY its coal cells — its own visor, and nothing else. In its own BODY
       * value, because coal on the corridor floor is invisible. */
      HUNTER_EYE_INKS[id] = [null, null, null, CAST_PAL[id].body];
    }
  })();

  /** Paint a compiled n x n grid centred on the current origin, one fillRect per
   *  lit cell on integer coordinates.
   *
   *  Batched into ONE PASS PER INK, so fillStyle is assigned at most four times
   *  per sprite instead of once per colour change down a row. `mirror` flips
   *  horizontally (the hunters' left-facing pose). A null ink skips its pass —
   *  that is what the eaten state uses to paint a visor with no body around it.
   *
   *  PASS ORDER IS VISIBLE, at the sub-pixel scale, and the comment that used to
   *  sit here ("cells never overlap, so pass order is not visible") was wrong.
   *  No two cells share an ORIGIN — that part is true and the gate checks it —
   *  but every rect is drawn 1 + PX_BLEED wide, so each cell laps PX_BLEED into
   *  its right and lower neighbour and THE LATER PASS WINS THE SHARED BOUNDARY
   *  PIXEL. Order is body -> light -> shade -> coal, so a coal cell always
   *  bleeds outward over the body cell to its right/below, and never the other
   *  way. Measured in review at the real pitch (5.2566 device px per logical px
   *  at DPR 3): the boundary pixel reads 46,49,54 painted body-then-coal and
   *  143,144,141 painted coal-then-body — a 97/255 shift on roughly 0.32 of a
   *  device pixel. It is uniform across the cast and it is the price of the seam
   *  guard below, not a defect; but it means REORDERING THESE PASSES IS AN ART
   *  CHANGE, not a refactor.
   *
   *  PX_BLEED is the existing seam guard: logical pixels land at a FRACTIONAL
   *  device scale, so two exactly-abutting rects leave an anti-aliased hairline
   *  and the sprite reads as mesh instead of silhouette. A hair of overlap kills
   *  it without moving any cell's origin. */
  function drawArt(px, n, inks, mirror) {
    var half = n / 2, k, col, x, y, row, set;
    for (k = 1; k <= 4; k++) {
      col = inks[k - 1];
      if (!col) continue;
      set = false;
      for (y = 0; y < n; y++) {
        row = y * n;
        for (x = 0; x < n; x++) {
          if (px[row + x] !== k) continue;
          if (!set) { ctx.fillStyle = col; set = true; }
          ctx.fillRect((mirror ? n - 1 - x : x) - half, y - half,
                       1 + PX_BLEED, 1 + PX_BLEED);
        }
      }
    }
  }

  /* §2 — the protagonist must NOT be a circle with a V-wedge mouth, and must
   * not gobble open/closed about its centre. Swoobah Man is a rounded CORE with
   * a leading INTAKE SLOT. Different silhouette, different gesture. */
  function drawPlayer(s, row) {
    if (s.player.row !== row) return;                // another row owns him
    /* Keyed on the WARDEN, not on the phase: once he has been taken he stays
     * taken. Keying it on `dying` alone let the corpse pop back to life —
     * alive, chewing — the instant the phase flipped to 'settled'. */
    if (s.warden) return drawDeath(s);
    var rest = boardIsSettled(s);
    var open = rest ? AVATAR_MOUTH_REST : 1.6 + Math.abs(Math.sin(s.frame / 5)) * 2.4;
    var dim = (!rest && s.stunFrames > 0 && (s.frame >> 2) % 2) ? 1 : 0;
    drawAvatar(s.player, open, dim);
  }

  /** The living avatar: cast C's 12x12 player pose, one fillRect per lit cell,
   *  on the same contact shadow every other object on this board stands on.
   *
   *  THE SQUASH-SWALLOW IS GONE, and that is a deletion rather than a fake. It
   *  scaled the body to 12 x 0.78 along travel and 12 / 0.78 across it, and on a
   *  pixel grid there are only three ways to say that, all of which cost more
   *  than the gesture is worth: resample the grid (9 x 15 cells — which destroys
   *  the authored rounded corners at this size AND breaks the fixed 12x12
   *  footprint the death sequence and the collision read against), drop rows
   *  (same, plus it eats the ramp), or wrap it in ctx.scale() (which anti-aliases
   *  every cell, i.e. the one thing this whole grammar exists to avoid). So it
   *  is dropped and said out loud. The contact shadow, which used to breathe
   *  with it, is now the constant 6 x 6 it had whenever he was not mid-swallow.
   *
   *  WHAT SURVIVES. The stun dim-flash (see PLAYER_INKS_DIM). The heading, via
   *  the intake slot, which is cut three cells deep from the LEADING edge and
   *  is the only part of him that turns — the body is rotation-invariant, so the
   *  light ramp stays anchored to the board's own light (see PLAYER_SLOT). And
   *  the chew, as a two-state ink swap between a three-cell and a two-cell
   *  aperture: it re-inks four cells and moves nothing, so the silhouette and
   *  the lit-cell count are identical on every frame. At rest `open` is the
   *  frozen AVATAR_MOUTH_REST, so the settled frame does not chew — the board
   *  stays completely still, which is PROTECT #6 and not negotiable. */
  function drawAvatar(p, open, dim) {
    var art = PLAYER_ART[p.dir] || PLAYER_ART.right;
    ctx.save();
    standOn(p);
    contactShadow(6, 6);
    /* PIXEL CAST FIRST, authored grid as the fallback. castBlit returns false in
     * bare node (no Image) and while the atlas is still decoding, so every _qa
     * probe and the first frames paint exactly what they painted before. */
    if (!castBlit(CAST_ROW.player, castPose(S_CAST, p.col, p.row, true), 0, 0, 13)) {
      drawArt(art[open >= AVATAR_MOUTH_REST ? 1 : 0], 12,
              dim ? PLAYER_INKS_DIM : PLAYER_INKS, false);
    }
    ctx.restore();
  }

  /** PUT A SPRITE ON THE BOARD: move the origin to where the entity is standing
   *  and take the size of the row it is standing in.
   *
   *  POSITION is continuous — `povPoint` projects the free board-px position, so
   *  a sprite crossing a tile boundary does not step. SIZE is quantised to the
   *  ROW, `povS(row + 0.5)`, and that is deliberate rather than lazy: scaling by
   *  the exact depth makes a sprite breathe as it walks up a corridor, which
   *  reads as a defect, and the whole span of the projection is 0.762 to 1.000
   *  over 31 rows — 0.77% a row, which is nothing to step by and everything to
   *  wobble by.
   *
   *  The origin is still ROUNDED. Entity positions only ever move in whole board
   *  pixels; the projection makes their screen position fractional, and rounding
   *  it back keeps the pixel cast landing on the same sub-pixel phase in a row
   *  instead of shimmering along it. */
  function standOn(e) {
    var pt = povPoint(e.x, e.y);
    ctx.translate(Math.round(pt.x), Math.round(pt.y));
    /* POV_S_CAST is where the CAST's scale is normalised — the board's mid row
     * rather than its near edge. See the POV_S_ANCHOR block: it is one multiply,
     * it moves no board pixel, and it is what puts the figure back on the 30.0
     * CSS px snap rung that restoring POV_KX knocked it off. */
    var k = povSCast(e.row + 0.5);
    ctx.scale(k, k);
  }

  /** One soft ellipse under a sprite, in the board's own light direction, so it
   *  sits ON the slab instead of floating over it. Module-const geometry. */
  function contactShadow(w, h) {
    ctx.save();
    ctx.globalAlpha = SHADOW_A;
    ctx.beginPath();
    ctx.ellipse(0.4, h * 0.62, w * 0.78, h * 0.34, 0, 0, Math.PI * 2);
    ctx.fillStyle = PAL.pit;
    ctx.fill();
    ctx.restore();
  }

  /* The five beats. See the DEATH_* block above for what each one is for. */
  function drawDeath(s) {
    var e = deathElapsed(s);
    /* REVEAL and RUN — he is held exactly where he was, mid-swallow, and stops.
     * The reveal belongs to the dot (drawWarden) and the run belongs to the
     * pursuer (drawPursuer); he does not flinch, twitch or brace at either.
     * That stillness is the point: the thing crossing the board is not
     * something he is reacting to, it is something that has already happened to
     * him. He is also the only object in the frame still wearing the player's
     * own ember, which is what makes the bolt findable at a glance. */
    if (e < DEATH_SEIZE_AT) return drawAvatar(s.player, AVATAR_MOUTH_REST, 0);
    var pose = deathPose(e);                               // -1 = SEIZE
    if (pose >= DEATH_POSES) return;                       // wound down. REST.

    /* The winding is anchored on the BODY where he was caught and lands on the
     * TILE where the dot is, so the last pose is pixel-for-pixel the 2×2 that
     * drawWarden leaves behind. Without the migration the final nub would hop
     * up to 4 px at the very end.
     *
     * THE MIGRATION IS INTERPOLATED IN BOARD SPACE and projected once, not
     * interpolated on screen: the two ends are a body position and a tile
     * centre, both board px, and projecting each end separately would put the
     * path through the camera twice. */
    var t = pose < 0 ? 0 : pose / (DEATH_POSES - 1);
    var bx = s.player.x, by = s.player.y;
    var gx = s.warden.col * TILE + TILE / 2, gy = s.warden.row * TILE + TILE / 2;
    ctx.save();
    standOn({ x: bx + (gx - bx) * t, y: by + (gy - by) * t, row: s.warden.row });
    drawAvatarPixels(0, 0, pose);
    ctx.restore();
  }

  /* The avatar as ACTUAL PIXELS: one 1×1 fillRect per lit pixel, on integer
   * coordinates. The 12×12 clip IS the living body's occupancy, so the seize
   * lands on the silhouette he was still wearing.
   *
   * That clip used to be a hardcoded rounded-box formula (`qa*qa + qb*qb <= 16`,
   * radius 4) which reproduced the vector avatar the living render no longer
   * draws. It now reads PLAYER_MASK — cast C's actual player occupancy — so the
   * two bodies cannot drift apart. This is a behaviour-preserving swap TODAY —
   * the cast's rounded core was authored ONTO that mask, and the two were
   * measured to agree on all 144 cells (132 lit, 0 mismatch) before the formula
   * came out. It is a real coupling GOING FORWARD: change the player's shape and
   * the death follows it, instead of seizing a body he never had. validate.mjs
   * gates the consequence — the seize must paint exactly CAST.AVATAR_PX rects,
   * and the living body must paint the same silhouette.
   *
   * `pose` < 0 is the solid seize frame. Otherwise it is the index of a sprite
   * pose: a bar of DEATH_HALF_LEN × DEATH_HALF_WID turned to DEATH_ANGLE, with
   * the Warden's blood growing out of the core along it and a 1 px dim rim down
   * the long edges (the maze's own mass/line/core tube grammar, applied to the
   * thing being wound into it). */
  function drawAvatarPixels(cx, cy, pose) {
    var seize = pose < 0, ca = 0, sa = 0, L = 0, W = 0, cl = 0, cw = 0;
    if (!seize) {
      var a = DEATH_ANGLE[pose] * Math.PI / 180;
      ca = Math.cos(a); sa = Math.sin(a);
      L = DEATH_HALF_LEN[pose]; W = DEATH_HALF_WID[pose];
      cl = 1 + pose * DEATH_CORE_GROW;
      cw = 1 + pose * DEATH_CORE_GROW * 0.34;
    }
    var last = null;
    for (var iy = -6; iy <= 5; iy++) {
      for (var ix = -6; ix <= 5; ix++) {
        var u = ix + 0.5, v = iy + 0.5;
        if (!PLAYER_MASK[(iy + 6) * 12 + (ix + 6)]) continue;   // outside his body
        var col;
        if (seize) {
          col = PAL.danger;
        } else {
          var along = Math.abs(u * ca + v * sa), across = Math.abs(v * ca - u * sa);
          if (along > L || across > W) continue;          // wound in already
          col = (along <= cl && across <= cw) ? PAL.danger
              : (across > W - 1) ? PAL.playerDim
              : PAL.player;
        }
        if (col !== last) { ctx.fillStyle = col; last = col; }
        ctx.fillRect(cx + ix, cy + iy, 1 + PX_BLEED, 1 + PX_BLEED);
      }
    }
  }

  /** WHERE THE PURSUER IS on a given frame of the dying window, or null if it
   *  does not exist on that frame. Board-local logical px.
   *
   *  Pure, exported, and the ONLY place its position is decided — the gate
   *  drives this directly to prove that the distance to the capture point falls
   *  monotonically to zero on DEATH_SEIZE_AT from every starting tile, rather
   *  than inferring it from pixels. `k` may run past the run window (the smear
   *  reads earlier frames) and is clamped, never wrapped. */
  function pursuerAt(w, e) {
    if (!w || !w.run) return null;
    if (e < DEATH_LOCK_AT || e > DEATH_SEIZE_AT) return null;
    var t = (e - DEATH_LOCK_AT) / DEATH_RUN_F;
    if (t < 0) t = 0; else if (t > 1) t = 1;
    var r = w.run;
    return { x: r.x0 + (r.x1 - r.x0) * t, y: r.y0 + (r.y1 - r.y0) * t, t: t };
  }

  /* ── THE BOLT'S VISUAL ENTRY — AND WHY IT IS NOT THE SPAWN ─────────────────
   *
   * THE BEAT THAT WAS DYING. `PURSUER_REACH` (230 board px, 28.75 tiles) was
   * tuned so the bolt "visibly came from the far edge" — 98.01% of the tightest
   * ray on this board, the same reading the 224x248 board had. At CAM_Z 1.62 the
   * view holds 15.6 x 31 tiles, so the spawn point is off the canvas from 93.7%
   * of the 526 open tiles. For roughly the first half of its 46 frames the bolt
   * is simply not on screen, and then it is: it materialises mid-flight, and the
   * wind-up — the whole reason the reach is what it is — is spent invisibly.
   *
   * THE FIX IS THE DRAWN GEOMETRY AND NOTHING ELSE, and the separation is
   * structural rather than promised:
   *
   *   `pursuerSpawn` is NOT touched. Not a byte. It is RG-C5-sensitive — camera
   *   position is a session value and may never reach it — and it stays a pure
   *   function of the tile you were standing on.
   *   `PURSUER_REACH` is NOT retuned. The bolt still crosses 230 board px in 46
   *   frames at 5.0 px/frame, still 5x the player, still unoutrunnable.
   *   `pursuerAt` is NOT touched. It is the exported pure function the gate
   *   drives to prove capture is arithmetic, and this reads its `t` — the
   *   logic's OWN normalised time — rather than replacing it. Spawn frame,
   *   arrival frame and every frame between are identical to the byte.
   *
   * WHAT MOVES IS ONE POINT: where the drawn line STARTS. The bolt is painted
   * from where the true ray from the real spawn crosses the edge of the view,
   * instead of from a spawn that is behind the viewer. It is the same ray, the
   * same heading (the entry point is ON the segment, so `p1 - entry` is parallel
   * to `p1 - p0` by construction), and the same arrival. It reads as erupting
   * from far away because it IS coming from far away — the camera just cannot
   * see that far, so the drawing starts where the seeing does.
   *
   * IT IS ITS OWN OFF SWITCH. When the spawn is already inside the view the clip
   * returns t0 === 0 and this hands back the projected spawn UNCHANGED, and
   * drawPursuer then takes the original `povPoint` path rather than an
   * algebraically-equal one — so at CAM_Z 1, where the spawn is on canvas from
   * all 526 open tiles, the rendered bolt is byte-identical to the build that
   * had none of this. `validate.mjs` asserts exactly that, over every tile.
   *
   * The entry is pushed one PURSUER_LEN back beyond the rim so the head is fully
   * outside on frame 0 and SLIDES in over the next two, rather than appearing
   * already half on screen — which would be the same pop one frame earlier. */
  function boltEntry(p0x, p0y, p1x, p1y) {
    var dx = p1x - p0x, dy = p1y - p0y;
    var len = Math.sqrt(dx * dx + dy * dy);
    var seg = viewClip(p0x, p0y, p1x, p1y);
    if (!seg || seg.t0 <= 0 || !(len > 0)) return { x: p0x, y: p0y, t: 0, clipped: false };
    var t = seg.t0 - PURSUER_LEN / len;
    if (t < 0) t = 0;
    return { x: p0x + dx * t, y: p0y + dy * t, t: t, clipped: true };
  }

  /** The bolt's drawn entry point for a frozen `run`, in SCREEN px. Exported so
   *  the gate measures the renderer's own answer rather than re-deriving a clip
   *  that could disagree with it. */
  function boltDrawEntry(run) {
    if (!run) return null;
    var p0 = povPoint(run.x0, run.y0), p1 = povPoint(run.x1, run.y1);
    var en = boltEntry(p0.x, p0.y, p1.x, p1.y);
    var dx = p1.x - en.x, dy = p1.y - en.y;
    var d = Math.sqrt(dx * dx + dy * dy) || 1;
    return { x: en.x, y: en.y, t: en.t, clipped: en.clipped,
             spawn: { x: p0.x, y: p0.y }, capture: { x: p1.x, y: p1.y },
             ux: dx / d, uy: dy / d };
  }

  /* THE BOLT. One convex head drawn along its own heading: a nose, two
   * shoulders, two swept-back barbs and a notched tail. No eyes, no visor, no
   * mouth, no gold, and nothing circular — it must not be mistaken for a hunter
   * (angular polygons with a horizontal visor slit), for the player (rounded
   * core with an intake slot), or for a coin. It is deliberately wider than the
   * 8 px corridor it is crossing.
   *
   * PLACEHOLDER, and the effort is in the timing rather than the detailing: two
   * colours, one path, one rim. Art direction owns the final form. */
  function boltPath(cx, cy, ux, uy) {
    var vx = -uy, vy = ux;                     // the across-heading axis
    var L = PURSUER_LEN, W = PURSUER_WID, B = PURSUER_BARB;
    /* [along, across], nose first, clockwise. A hard arrowhead with a
     * swallowtail: the notch B bites FORWARD into the tail, which is what stops
     * it reading as a triangle and gives the smear something to interleave
     * with. Every vertex is a ratio of L/W, so the shape is one edit away from
     * being replaced wholesale by art direction. */
    var pts = [
      [ L, 0],
      [-0.20 * L,  W], [-L,  0.55 * W], [-L + B, 0],
      [-L, -0.55 * W], [-0.20 * L, -W],
    ];
    ctx.beginPath();
    for (var i = 0; i < pts.length; i++) {
      var px = pts[i][0] * ux + pts[i][1] * vx;
      var py = pts[i][0] * uy + pts[i][1] * vy;
      if (i === 0) ctx.moveTo(cx + px, cy + py); else ctx.lineTo(cx + px, cy + py);
    }
    ctx.closePath();
  }

  /** BEAT 3. The pursuer, its smear, and nothing else.
   *
   *  RG-C5: every number this reads is a module constant or comes off
   *  `s.warden.run`, which was frozen from a TILE at the fatal eat. No rung, no
   *  wager, no multiplier, no streak and no wall-clock reaches this function,
   *  so the bolt spawns in the same place, moves at the same speed and arrives
   *  on the same frame at 1.01x as at 400x. */
  function drawPursuer(s) {
    if (!s.warden) return;
    var e = deathElapsed(s);
    var head = pursuerAt(s.warden, e);
    if (!head || e >= DEATH_SEIZE_AT) return;

    /* THE HEADING IS TAKEN ON SCREEN, not on the board. The run is a straight
     * line in board px, but the camera converges x with depth, so the projected
     * chord does not point where the board vector points — and a bolt drawn
     * along the wrong axis reads as skidding sideways. Project both ends and
     * take the direction between them.
     *
     * THE BOLT ITSELF IS NOT SCALED with the row, deliberately: it is not on the
     * board, it is crossing in front of it, and `_qa-povresolve.mjs` S13 measured
     * the one property that has to hold — 13px of bolt against a tile that is
     * 8px near and 6.1px far, so it stays wider than the corridor everywhere,
     * and relatively wider toward the far edge rather than narrower. */
    var r = s.warden.run;
    var p0 = povPoint(r.x0, r.y0), p1 = povPoint(r.x1, r.y1);
    /* WHERE THE DRAWING STARTS — see boltEntry above. `en` IS `p0` whenever the
     * spawn is already on the canvas, so the heading below is the same vector it
     * has always been, and the `!en.clipped` branch takes the original code path
     * rather than an algebraically-equal one. */
    var en = boltEntry(p0.x, p0.y, p1.x, p1.y);
    var dx = p1.x - en.x, dy = p1.y - en.y;
    var d = Math.sqrt(dx * dx + dy * dy) || 1;
    var ux = dx / d, uy = dy / d;
    /* The DRAWN position for a logic frame. It rides `pursuerAt`'s own `t`, so
     * the beat's timing belongs to the logic and only its start point is the
     * camera's business. */
    var drawAt = en.clipped
      ? function (q) { return { x: en.x + dx * q.t, y: en.y + dy * q.t }; }
      : function (q) { return povPoint(q.x, q.y); };

    ctx.save();
    // the smear first, so the head sits on top of its own history
    for (var i = PURSUER_GHOST_A.length - 1; i >= 0; i--) {
      var g = pursuerAt(s.warden, e - (i + 1));
      if (!g) continue;
      var gp = drawAt(g);
      ctx.globalAlpha = PURSUER_GHOST_A[i];
      ctx.fillStyle = PAL.danger;
      boltPath(gp.x, gp.y, ux, uy);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    var hp = drawAt(head);
    boltPath(hp.x, hp.y, ux, uy);
    ctx.fillStyle = PAL.danger;
    ctx.fill();
    /* One dark rim, for the same reason every other object on this board has
     * one: without it a flat shape is pasted onto a lit surface rather than
     * moving across it. It is the board's own pit shade, not a second red. */
    ctx.strokeStyle = PAL.pit;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 0.7;
    ctx.stroke();
    ctx.restore();
  }

  /* §2 — hunters must NOT have a domed top + scalloped skirt, and must NOT have
   * two white ovals with direction-tracking pupils. Five distinct 14x14 pixel
   * silhouettes (HUNTER_ART above) that stay tellable apart on SHAPE and VALUE
   * alone, which is what satisfies the §9 colour-blind rule.
   *
   * They used to be five regular polygons — a diamond, a triangle, a pentagon, a
   * chevron and a hexagon — sharing one identical visor rect, which is programmer
   * placeholder: five shapes that differ only in vertex count all crop to the
   * same blob in a one-tile corridor, and the shared visor said nothing about
   * which one had you.
   *
   * Fragile presentation is UNCHANGED and is protected: translucency + shrink +
   * a tightening warning ring — NOT a blue body, NOT a white flash. */
  function drawHunters(s, row) {
    for (var i = 0; i < s.hunters.length; i++) {
      var h = s.hunters[i];
      if (h.row !== row) continue;                   // another row owns him
      /* HEADING, and no further. Mirror for left; up and down REUSE the
       * horizontal pose, which is exactly what shipped before this change (the
       * polygons had no heading at all), so nothing regresses. They are not
       * rotated: several of these have a ground line — the stalker never uses
       * the top half of its box — and turning one on its side would stand its
       * floor up against a wall. Stateless, so determinism is untouched. */
      var mirror = (h.dir === 'left');
      ctx.save();
      standOn(h);

      if (h.eaten) {
        /* EATEN: that hunter's OWN visor, in its own colour, hurrying home.
         *
         * All five used to draw one identical grey bar, which threw away the
         * only moment in the game where the cast is reduced to its single most
         * identifying feature. These cells are lifted straight out of its own
         * grid (a null ink skips a pass, so ONLY the coal cells paint), so the
         * chaser's one centred eye, the ambusher's eye out on its far head, the
         * flanker's two wide-set arm eyes, the erratic's two misaligned ones and
         * the stalker's low wide slit each read as themselves — 4 to 8 rects.
         * Painted in the hunter's BODY value, because coal is invisible on the
         * corridor floor, and with no body and no contact shadow around it, so
         * it can never be mistaken for a live hunter. */
        drawArt(HUNTER_ART[h.id], 14, HUNTER_EYE_INKS[h.id], mirror);
        ctx.restore();
        continue;
      }

      contactShadow(7, 7);
      var fragile = (h.mode === 'fragile');
      if (fragile) {
        var pulses = T.speedFor(s.layer).pulses || 5;
        var warn = s.fragileFrames < pulses * T.TIMING.WARN_PULSE_FRAMES;
        var tighten = warn ? (s.fragileFrames % T.TIMING.WARN_PULSE_FRAMES) / T.TIMING.WARN_PULSE_FRAMES : 1;
        ctx.globalAlpha = 0.45;
        ctx.scale(0.72, 0.72);
        // the tightening warning ring replaces the protected blue→white flash
        ctx.strokeStyle = PAL.text;
        ctx.globalAlpha = warn ? 0.35 + 0.5 * (1 - tighten) : 0.25;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(0, 0, 8 + (warn ? tighten * 4 : 3), 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 0.5;
      }

      /* The body last, inside whatever transform the fragile block left in
       * place: the 0.72 shrink and the 0.5 alpha are applied by the CONTEXT, so
       * the protected fragile presentation is byte-identical to the one the
       * polygons got. The visor is part of the grid now rather than an identical
       * rect stamped over five different shapes.
       *
       * THE SEAM GUARD AT THE SHRUNK SIZE, measured rather than asserted. This
       * used to say "PX_BLEED is a fraction of a cell, so it shrinks with it and
       * the seam guard holds at either size", which claimed something nobody had
       * measured. What a synthetic control at the game's own pitch actually
       * shows is that PX_BLEED never fully closes the seam at EITHER size: at
       * alpha 1 the joins still under-cover (238 -> 206 of 255 across a
       * boundary), and at the fragile alpha 0.5 the doubled coverage inside the
       * overlap overshoots the other way into a slightly brighter lattice
       * (130 -> 143). Edge roughness rises 1.19-2.39x across the sprite at
       * NORMAL alpha too, so this is the ordinary edge structure of 1px cells at
       * a fractional device scale — it is NOT a fragile-specific regression, and
       * shrinking does not make it worse. That is the true and weaker claim:
       * the guard degrades no worse shrunk than it does at full size. */
      if (!castBlit(CAST_ROW[h.id] !== undefined ? CAST_ROW[h.id] : 1,
                    castPose(S_CAST, h.col, h.row, false), 0, 0, 13)) {
        drawArt(HUNTER_ART[h.id], 14, HUNTER_INKS[h.id], mirror);
      }
      ctx.restore();
    }
  }

  /* THE IN-CANVAS HUD IS GONE — `SCORE 000150` in the 8px pixel font and
   * `LAYER 01` in the opposite corner, plus the two rows of dead bezel under
   * them. That is 40px of the old 288 handed back to the maze, and it settles
   * taste-guardian finding 4b: the same arcade score was being printed twice,
   * in two typographic registers, 200px apart, and neither register trusted the
   * other to carry it.
   *
   * The score did NOT get deleted with the rows. It moved, whole, into the
   * chassis (`#score` under the ladder) — and `NO CASH VALUE` moved WITH it,
   * still directly under the number it disclaims, because that separation of
   * arcade score from money is the RG affordance in this build and it belongs
   * to the score, not to the canvas. */

  /* Banners sit on the row-21 tunnel, clear of the den cluster, and carry their
   * own backing plate so they stay legible over coins and hunters. The plate is
   * a rounded, slightly translucent slab with a hairline rim now, not a hard
   * black box: on a lit board a hard black box is a hole punched in the floor. */
  /** The banner's anchor: the MID-DEPTH of the lower tunnel row, projected.
   *
   *  It used to be `MAZE_Y + BANNER_ROW * TILE + 4`, and the `+ 4` was half a
   *  tile — i.e. the flat projection of the row's own centre. So the projected
   *  form is not a re-choice, it is the same sentence through the camera: the
   *  plate stays centred on the row its comment has always said it sits on, and
   *  it now moves with that row instead of landing 44 px below the board.
   *
   *  The plate itself keeps its FLAT 92 px width and 10 px line spacing. It is
   *  a legibility surface, not a thing lying on the ground — converging it would
   *  make the type on it smaller at the back of the board for no reason. */
  /* SCREEN-ANCHORED — see BANNER_Y. This used to be `povCY(BANNER_ROW)` and
   * returns the identical number at CAM_Z 1; the difference is that it no longer
   * moves when the camera does. */
  function bannerY() { return BANNER_Y; }
  /* ── THE PLATE'S INK IS LOAD-BEARING. DO NOT PUT #000000 BACK. ─────────────
   *
   * This plate is filled at globalAlpha 0.9 OVER THE BOARD, so whatever it is
   * painted with, one tenth of the board survives underneath it. Painted pure
   * black, that tenth is the whole story: at the stone's encoder floor the board
   * reads about #050204 there, a tenth of that rounds to #000000, and
   * output/dots/measure.mjs — which bans a pure-black literal anywhere in its
   * ROI, and whose ROI overlaps this plate — counted 2006 / 1562 pure-black
   * pixels on the shipped board, every one of them inside this rect.
   *
   * THE FIX IS THE PLATE, NOT THE CHECK AND NOT THE STONE. Tim's call, recorded
   * in output/stones/PREREG-REAUTHOR.txt A4-3. The gate bans painting a
   * pure-black literal; we stop painting one. COB_AO_A does not move.
   *
   * WHY THIS VALUE AND NOT A TUNED ONE. Chrome quantises globalAlpha 0.9 to an
   * 8-bit alpha of 230, and premultiplies, so over a board byte of ZERO the
   * composite is round(v * 230/255) = round(0.902 v). For that to be non-zero on
   * the pessimistic (truncating) reading needs v >= 2, in EVERY channel — one
   * channel surviving is not enough, because the check tests r==0 && g==0 && b==0.
   *
   * ── TWO VALUES ARE PROVEN, AND EITHER MAY SHIP. ───────────────────────────
   * Tim's call, 2026-08-20: the plate becomes the board's OWN STONE TONE rather
   * than a near-black, so it reads as a darkened piece of the same rock instead
   * of a hole cut in the floor. #2d1c28 is not picked by eye — it is STONE_LIN
   * [0.0272, 0.0116, 0.0212] encoded to sRGB, i.e. the board's stone at full
   * value. And because Job 3's crack glow will change the light AROUND this
   * plate, he may want the near-black back; so BOTH values carry their full
   * colour-law proof HERE, and a flip between them is one constant and NO
   * re-verification. Numbers from output/depthgrade/PLATEBLIND.txt, on the
   * pinned instrument, with output/dots/measure.mjs's own arm IMPORTED:
   *
   *                              #0b0709 (11,7,9)     #2d1c28 (45,28,40)
   *   composite over board 0     (10, 6, 8)           (41, 25, 36)
   *   tightest channel           G at 6               G at 25      (2 is enough)
   *   identity vs the real frame EXACT                EXACT
   *   measure.mjs cyan/black/white, dots OFF and dots ON:  0/0/0 on all four
   *   text #e8ecf1  best / WORST 16.98 / 14.34 : 1     14.06 / 10.69 : 1
   *   text #9aa3b2  best / WORST  7.92 /  6.69 : 1      6.56 /  4.99 : 1
   *        (WORST = over the brightest board px under the plate, (255,212,61),
   *         read off the PLAY frame which draws no banner. Bar 4.5:1 body.)
   *   isLavaPx(ink)              false                false
   *   isLavaPx(composite over 0) false                false — Y 0.0129 vs the
   *        classifier's 0.09, and hue 318.8deg vs its 0..60 band: it fails BOTH
   *        gates independently, so the plate is not a new subject for the lava
   *        segmentation and feeds no new POOL to cc (13 pools at both inks, and
   *        13 at #000000 too).
   *
   * The structural argument holds at both: the board only ever ADDS, so no
   * stone at any darkness can drive either plate to #000000.
   *
   * ── AND THE NAMED BLIND SPOT TRAVELS WITH THEM. ───────────────────────────
   * Neither value fixes it and neither was expected to: an art-side defect UNDER
   * this plate is invisible to the colour law over the 38480 px = 7.85% of
   * measure.mjs's ROI the plate covers. Measured by injection at both inks —
   * pure black, pure white AND cyan are all hidden under the plate and all fire
   * outside it. HANDOFF §4.4 carries the full table; it is named, not silent.
   *
   * DO NOT PUT #000000 BACK. It is the one value with NO margin: composite over
   * a black board is (0,0,0), it counted 2006/1562 pure-black px on the shipped
   * board, and the same injection under it reads RED — which is why it stays in
   * PLATEBLIND.txt as the control that makes the arm fire. */
  var PLATE_INK = '#2d1c28';
  function banner(lines, colour) {
    var y = bannerY();
    var w = 92, h = lines.length * 10 + 6;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.beginPath();
    ctx.roundRect(VIEW_W / 2 - w / 2, y - 9, w, h, 2.2);
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = PLATE_INK;      // NOT PAL.bg — see the note above bannerY()
    ctx.fill();
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 0.5;
    ctx.strokeStyle = PAL.wallLit;
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.font = '8px "Geist Mono", ui-monospace, monospace';
    ctx.textBaseline = 'top';
    for (var i = 0; i < lines.length; i++) {
      ctx.fillStyle = i === 0 ? colour : PAL.textDim;
      if (i > 0) ctx.font = '7px "Geist Mono", ui-monospace, monospace';
      ctx.fillText(lines[i], VIEW_W / 2, y - 6 + i * 10);
    }
    ctx.restore();
    ctx.textAlign = 'left';
  }

  /* Guard: if a render ever throws, the rAF chain would die silently and the
   * game would freeze mid-frame with no console trace. Log once and keep the
   * loop alive instead. */
  function safeRender(s) {
    try { render(s); }
    catch (err) {
      if (!safeRender.warned) { safeRender.warned = true; console.error('[swoobah] render failed:', err); }
    }
  }

  function drawOverlays(s) {
    var o = s.round.outcome;
    if (s.phase === 'idle') banner(['PLACE A BET', 'START RUN →'], PAL.text);
    else if (s.phase === 'ready') banner(['READY'], PAL.power);
    /* THE REVEAL AND THE RUN ARE BOTH UNACCOMPANIED — the dot gets its six
     * frames and the bolt gets its 37, and the word lands on the impact.
     *
     * This is the same rule the build already had ("the banner lands with the
     * seize"), restored: it was written when the seize WAS DEATH_PROLOGUE_F, so
     * leaving the condition on that constant would have quietly moved the
     * caption onto the spawn frame and named the Warden before it had done
     * anything. It also cost real pixels — the banner plate sits on row 21 and
     * the probe measured it occluding 70% of the bolt for the five frames the
     * bolt crossed it. Silence, then the hit, then the word. */
    else if (s.phase === 'dying') {
      if (deathElapsed(s) >= DEATH_SEIZE_AT) banner(['THE WARDEN'], PAL.danger);
    }
    else if (s.phase === 'settled' && o) {
      banner(o.won
        ? [SM.formatMultiplier(o.multiplierBps), 'BANKED ' + SM.formatUsd(o.payoutLamports)]
        : ['BUST', 'DOT ' + (s.round.survived + 1)], o.won ? PAL.power : PAL.danger);
    }
    else if (s.paused) banner(['PAUSED'], PAL.text);

    if (showDebug) {
      var spd = T.speedFor(s.layer);
      var lines = [
        'mode ' + currentMode(s) + ' w' + s.waveIdx + ' ' + s.waveFrames + 'f',
        'orbs ' + s.grid.remaining + '/' + s.grid.orbCount,
        'spd p' + spd.player + ' h' + spd.hunter + ' t' + spd.tunnel,
        'elroy ' + (s.grid.remaining <= spd.elroy2At ? '2' : s.grid.remaining <= spd.elroy1At ? '1' : '-'),
        'fragile ' + s.fragileFrames + 'f  chain ' + s.fragileChain,
        'corner px ' + s.player.cornerPx,
        'tile ' + s.player.col + ',' + s.player.row + ' dir ' + s.player.dir,
        'contact ' + CONTACT_MODE,
      ];
      /* THE ONE SITE DELIBERATELY LEFT UNPROJECTED. This is a dev HUD pinned to
       * the CANVAS's own corner, not an object on the board — `PAD`, not
       * `MAZE_Y`, precisely so it cannot be mistaken for one. Projecting it
       * would put the debug text on the ground plane, in perspective. */
      ctx.save();
      ctx.textBaseline = 'top';
      ctx.fillStyle = 'rgba(0,0,0,0.72)';
      ctx.fillRect(PAD + 2, PAD + 2, 104, lines.length * 8 + 4);
      ctx.fillStyle = PAL.player;
      ctx.font = '6px "Geist Mono", ui-monospace, monospace';
      for (var i = 0; i < lines.length; i++) ctx.fillText(lines[i], PAD + 5, PAD + 5 + i * 8);
      ctx.restore();
    }
  }

  /* `drawScanlines()` IS GONE, with the integer blit it lived on. It painted one
   * black line per rendered pixel row onto the SCREEN canvas after the blit, and
   * it only made sense while the board was claiming to be a 224x288 CRT. On a
   * vector slab rendered at device resolution it is a moiré generator over
   * anti-aliased curves, and it was costing `canvas.height / (2*scale)` full
   * width fillRects on every single frame. */

  /* The hand-rolled `roundRect(c,x,y,w,h,r)` helper IS GONE with the vector
   * avatar, which was its only caller — the living body is a pixel grid now (see
   * CAST C above). The board and the banner use the NATIVE ctx.roundRect(), which
   * takes a per-corner radius array and is what the corner rule needs. Leaving a
   * dead path-builder next to a pixel cast is an invitation to re-path the
   * avatar, so it went out with the shape it drew. */

  // ── input ────────────────────────────────────────────────────────────────
  var KEYS = {
    ArrowUp: 'up', ArrowLeft: 'left', ArrowDown: 'down', ArrowRight: 'right',
    w: 'up', a: 'left', s: 'down', d: 'right',
    W: 'up', A: 'left', S: 'down', D: 'right',
  };

  function bindInput() {
    window.addEventListener('keydown', function (ev) {
      var dir = KEYS[ev.key];
      if (dir) { S.player.wantDir = dir; ev.preventDefault(); return; }
      if (ev.key === 'Enter' && S.phase === 'over') { S = newGame(); return; }
      if (ev.key === 'p' || ev.key === 'P') S.paused = !S.paused;
      if (ev.key === 'F1' || ev.key === '`') { showDebug = !showDebug; ev.preventDefault(); }
    });

    var t0 = null;
    var stage = document.getElementById('stage');
    stage.addEventListener('touchstart', function (ev) {
      t0 = { x: ev.touches[0].clientX, y: ev.touches[0].clientY };
    }, { passive: true });
    stage.addEventListener('touchend', function (ev) {
      if (!t0) return;
      var t = ev.changedTouches[0];
      var dx = t.clientX - t0.x, dy = t.clientY - t0.y;
      if (Math.abs(dx) < 16 && Math.abs(dy) < 16) return;
      S.player.wantDir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
      t0 = null;
    }, { passive: true });

    document.querySelectorAll('[data-dir]').forEach(function (b) {
      var fire = function (ev) { ev.preventDefault(); S.player.wantDir = b.getAttribute('data-dir'); };
      b.addEventListener('touchstart', fire, { passive: false });
      b.addEventListener('mousedown', fire);
    });
    var dbg = document.getElementById('btn-debug');
    if (dbg) dbg.addEventListener('click', function () { showDebug = !showDebug; });
    var rst = document.getElementById('btn-reset');
    if (rst) rst.addEventListener('click', function () { S = newGame(); });
  }

  // ── the fixed-timestep loop ──────────────────────────────────────────────
  var acc = 0, last = 0, fps = 0, fpsAcc = 0, fpsN = 0;

  function frame(now) {
    if (!last) last = now;
    var dt = Math.min(now - last, 250);       // clamp after a tab-switch
    last = now;
    acc += dt;
    var guard = 0;
    while (acc >= T.FRAME_MS && guard < 8) {
      if (!S.paused) tick(S);
      acc -= T.FRAME_MS; guard++;
    }
    safeRender(S);
    /* The arcade score moved off the canvas into the chassis, so someone has to
     * keep the two in step. `setScore` writes the DOM only when the number
     * actually changes, so at rest this is a compare and nothing else. */
    UI.setScore(S.score);
    fpsAcc += dt; fpsN++;
    if (fpsAcc >= 500) { fps = Math.round(1000 / (fpsAcc / fpsN)); fpsAcc = 0; fpsN = 0; }
    var el = document.getElementById('fps');
    if (el) el.textContent = fps + ' fps';
    requestAnimationFrame(frame);
  }

  function boot() {
    setupCanvas();
    S = newGame();
    bindInput();
    UI.init(S.round);

    /* The one CTA. In bet-entry it commits (which RESOLVES the whole round
     * server-side before a pixel moves); once settled it arms the next run.
     * While a run is live the CTA is disabled — you cash out at the GATE. */
    UI.onCta(function () {
      if (S.round.phase.kind === 'bet-entry') {
        Round.commit(S.round).then(function (ok) {
          if (!ok) return;
          S.grid = M.build();
          resetPositions(S);
          S.warden = null; S.idleFrames = 0; S.score = 0;
          S.phase = 'ready'; S.phaseFrames = T.TIMING.READY_DELAY;
          UI.render();
        });
      } else if (S.round.phase.kind === 'settled') {
        Round.newRound(S.round);
        S.warden = null; S.phase = 'idle';
        resetPositions(S);
        UI.render();
      }
    });

    requestAnimationFrame(frame);
  }

  /* `newGame` + `tick` are exported so the node gate can run the real engine
   * headlessly (no canvas, no DOM) — see validate.mjs. */
  root.SwoobahGame = {
    boot: boot, state: function () { return S; }, PAL: PAL,
    newGame: newGame, tick: tick, currentMode: currentMode, CONTACT_MODE: CONTACT_MODE,
    render: render,
    /** THE VIEW GEOMETRY, as data.
     *
     *  Six probe scripts used to hardcode `224` and `288` and `MAZE_Y = 24`,
     *  which meant the instruments could go quietly wrong the moment the board
     *  changed shape — and an instrument that is wrong while reporting a PASS
     *  is worse than no instrument. Read it from here instead. */
    VIEW: {
      W: VIEW_W, H: VIEW_H, TILE: TILE, COLS: COLS, ROWS: ROWS,
      /** X/Y are the projected board's BOUNDING BOX origin, and under the camera
       *  that is all they can be: X is the near (widest) row's left edge and Y is
       *  the far edge's screen y. There is no longer any single origin such that
       *  `X + col * TILE` is a tile — use the projection below for that. */
      X: MAZE_X, Y: MAZE_Y, PAD: PAD, BOARD_W: BOARD_W,
      /** The projected DEPTH of the board (124), and its LOGICAL height (248).
       *  Anything reasoning about where an entity can stand wants the second;
       *  anything reasoning about the screen wants the first. Conflating them is
       *  what put the Warden's spawn point off the board the day the camera
       *  landed. */
      BOARD_H: BOARD_H, BOARD_PX_H: BOARD_PX_H,
      /** THE CAMERA, as functions, so an instrument can never re-derive it
       *  slightly differently from the renderer. Six probe scripts used to
       *  hardcode `MAZE_Y + row * TILE`; that mapping no longer exists.
       *    povS(u)        width magnification at depth u (rows, 0 = far)
       *    povX(col, u)   screen x of a column edge at that depth
       *    povY(u)        screen y of the far edge of row u
       *    cell(col,row)  the tile's projected box + its scale, for crops
       *    point(bx,by)   a free board-px position -> screen
       *    WALL           the constant screen extrusion of a wall block */
      /*    COIN_R  the coin's half-width in BOARD px. Exported because the
       *            never-occlude gate has to know how big a coin is to re-derive
       *            which coins stone covers: the renderer x-rays a coin when the
       *            stone reaches its BOTTOM edge, not its centre, and a gate that
       *            tests the centre silently under-counts. It agreed at a 0.50
       *            wall and disagreed by 8 coins at 1.15. */
      /** WALL IS A GETTER, and that is not decoration. It is the wall's screen
       *  extrusion, so it scales with CAM_Z like every other screen distance —
       *  and validate.mjs's never-occlude cross-check compares `povY(q) - WALL`
       *  against a projected coin centre. Export the UNZOOMED 0.8 and the two
       *  sides of that comparison stop being in the same space, which is an
       *  instrument that is wrong while reporting a PASS. A plain property would
       *  also be frozen at whatever the zoom was when this literal was built. */
      get WALL() { return POV_WALL_Z; },
      povS: povS, povX: povX, povY: povY, point: povPoint,
      COIN_R: COIN_R,
      /** THE FOLLOW CAMERA, as data + one seam.
       *
       *  `zoom()` reads CAM_Z, `zoom(z)` sets it — an INSTRUMENT SEAM in the
       *  same family as `__setContextsForTest`, so `_qa-followcam.mjs` can
       *  measure the whole Z ladder in one page load instead of measuring four
       *  different boards across four reloads. CAM_Z in the source is still the
       *  shipped value.
       *
       *  `at()` is the camera's own position in BASE screen px, read live. A
       *  probe that re-derived it from the player's position would be measuring
       *  its own model of the filter rather than the filter — which is the
       *  failure mode `_qa-pacaudit.mjs`'s header is about.
       *
       *  `HALF` is how much board the view holds, in base px, so an instrument
       *  can ask "is this tile on screen" without re-inventing the clamp. */
      CAM: {
        zoom: function (z) { if (z !== undefined) setZoom(z); return CAM_Z; },
        at: function () { return { x: camX, y: camY, ready: camReady }; },
        get HALF() { return { x: CAM_HX, y: CAM_HY }; },
        DEAD_TILES: CAM_DEAD_TILES, TAU_F: CAM_TAU_F, A: CAM_A,
        get DEAD() { return { x: CAM_DZ_X, y: CAM_DZ_Y }; },
        CUT: { x: CAM_CUT_X, y: CAM_CUT_Y }, SNAP_PX: CAM_SNAP_PX,
      },
      /** THE TILED BOARD, as data + one seam — the same family as
       *  `VIEW.CAM.zoom` and `CAST.snap`, and there for the same reason: the OFF
       *  path has to be provable BYTE-IDENTICALLY, and a probe that reloads the
       *  page between ON and OFF is comparing two boards rather than two paints.
       *  `TEX_ON` in the source is still the shipped value.
       *
       *    on()        read the switch · on(bool) set it
       *    ready()     are both tiles decoded (a data URI decodes async)
       *    bakes()     how many times the bake has RUN. "Once, not per frame" is
       *                a claim about this counter; a probe that inferred it from
       *                frame timings would be measuring its own model.
       *    size()      the bake's pixel dimensions and its texels-per-logical-px,
       *                or null if it has not been built
       *    CELLS       the repeat, in board cells */
      TEX: {
        on: function (v) { if (v !== undefined) TEX_ON = !!v; return TEX_ON; },
        ready: texReady,
        bakes: function () { return texBakes; },
        size: function () { return texBake ? { w: texBake.w, h: texBake.h, k: texBake.k } : null; },
        CELLS: TEX_CELLS,
      },
      /** THE RECESS, as data + the two seams its checks need.
       *
       *  Nothing here is a number a probe could safely re-derive: `M` is THE
       *  inset the board is cut at, and an instrument that hardcoded 0.469 would
       *  keep passing the day someone moved it — WHICH HAS NOW HAPPENED: RECESS_M
       *  is 0.420 as of 2026-08-21, and this sentence's own example number was
       *  stale within the day. `lava(m)` runs the SAME true EDT the renderer runs,
       *  on the SAME field, so "the lava area at the shipped inset" is measured
       *  through the shipping code path
       *  rather than through a second implementation that could be right while
       *  the renderer is wrong.
       *
       *    M / PPC / DFP    the inset, the raster density, the field density
       *    lava(m)          the geometric lava area fraction at inset m
       *    axis(c,r)        the corridor direction the dot's glow is stretched
       *                     along — 1 east-west, 2 north-south, 3 junction,
       *                     0 no dot. Derived from the OPEN-NEIGHBOUR MASK.
       *    stud(bool)       the must-fail seam: put the gold sheet back
       *    studs()          how many stud blits the last frame painted
       *    resetStuds()     zero that counter before a frame */
      RECESS: {
        get on() { return RECESS_ON; },
        M: RECESS_M, PPC: RECESS_PPC, DFP: RECESS_DFP,
        /* THE ANCHOR, HANDED OUT SO IT IS ON THE RECORD AND NOT DEAD CODE.
         * K is 0.367 by Tim's eye; FACE_K_ANCH is the measured two-reference
         * value it replaced. A report that quotes one must be able to quote
         * the other from the same place. */
        faceKAnchor: FACE_K_ANCH,
        /* WITH NO ARGUMENT THIS IS THE SHIPPED GEOMETRY, INCLUDING THE CHANNEL
         * WIDENING — the same `recessInset(ck)` the shader thresholds on, off
         * the same field, so the number the area check reads is the area the
         * board actually has. Passing an explicit m pins the inset to that
         * constant instead, which is what the two must-fail controls need
         * (m = 1.0, the whole-cell erosion; m = 0.5, the saturation boundary).
         * A first version of this pass left `lava()` on the constant RECESS_M
         * and the check would then have been green about a board it was not
         * measuring — the same defect class as reading the dots-off frame. */
        lava: function (m) {
          var F = recDF || recessField(M.build());
          var n = 0, tot = 0, x, y, i, mi;
          for (y = F.pad; y < F.h - F.pad; y++) {
            for (x = F.pad; x < F.w - F.pad; x++) {
              i = y * F.w + x;
              tot++;
              mi = m === undefined
                ? recessInset(1 - smooth01((F.th[i] - CRACK_T0) / (CRACK_T1 - CRACK_T0)))
                : m;
              if (F.d[i] >= mi) n++;
            }
          }
          return n / tot;
        },
        axis: function (c, r) { return recessAxes()[r * COLS + c] || 0; },
        /** THE FLAT CONTROL, and it is the PRE-REGISTERED one: "my own shader
         *  with the per-stone bevel and the spill term switched off", which must
         *  read ~1.00 on gap 1 and ~1.00 on S_Y. An instrument that cannot show
         *  itself failing is decoration, and this is the seam that makes it fail
         *  on demand — in the SAME browser process, off the SAME field, with one
         *  variable. It is false in the source and nothing in the game sets it. */
        flat: function (v) {
          if (v !== undefined) {
            var on = !!v;
            if (on !== recFlat) {
              recFlat = on;
              COB_BEV = on ? 0 : REC_SHIP.bev;
              /* THE BASE SHADOW IS A PER-STONE SHADING TERM AND IT BELONGS IN
               * THIS LIST. Leaving it out was tried and _qa-recess caught it in
               * one run: its LIP control compares the near-lava stone lift on
               * the treated board against the flat one, and a flat board that
               * still carries a broad body shadow is not flat — the control
               * stopped going red, i.e. the probe went BLIND. A shading term
               * that survives `flat` makes every check that uses `flat` weaker
               * without saying so. */
              COB_AO_A = on ? 0 : REC_SHIP.ao;
              /* JOB 3'S SEAM IS A PER-STONE SHADING TERM AND IT BELONGS IN THIS
               * LIST FOR THE SAME REASON THE BASE SHADOW DOES. A term that
               * survives `flat` makes every check that uses `flat` weaker
               * without saying so — and C-FLAT, the control that proves the
               * crack detector is looking at OUR shading, is one of them. */
              CRACK_A = on ? 0 : REC_SHIP.crack;
              SPILL_A = on ? 0 : REC_SHIP.spill;
              CONTACT_A = on ? 0 : REC_SHIP.contact;
              TROUGH_A = on ? 0 : REC_SHIP.trough;
              SEAT_A = on ? 0 : REC_SHIP.seat;
              /* THE DROP FACE'S VALUE PROFILE AND ITS FOOT LIGHT ARE SHADING
               * TERMS AND THEY BELONG IN THIS LIST — see FACE_SHADE. The face's
               * GEOMETRY deliberately does NOT: `flat` has never zeroed the
               * board's shape, and an arm that compared a faced board against a
               * faceless one would be two variables, not one. */
              FACE_SHADE = on ? 0 : REC_SHIP.faceShade;
              recRaster = null;
              texBake = null;
            }
          }
          return recFlat;
        },
        /** THE MUST-FAIL CONTROL FOR THE BASE SHADOW — AMENDMENT 1's C-G1.
         *  `baseAO(0)` must put the shell statistic back OUTSIDE the bar's band
         *  and back on the board's own published pre-change value; if it does
         *  not, the bar is not measuring this term. It is also how every probe
         *  amplitude is served, so no amplitude is ever explored by writing the
         *  file — one variable, one browser process, one field, the pattern
         *  `flat` above already uses.
         *
         *  IT MUST DROP recRaster AND texBake AND THAT IS NOT HOUSEKEEPING. The
         *  stone is baked into a board-space raster and then into a texture; a
         *  hook that changed the constant without dropping both would re-measure
         *  the PREVIOUS bake and return a byte-identical number, which is this
         *  project's most expensive recurring mistake (HANDOFF learning 1: a
         *  number that does not move at all is a change that never ran).
         *
         *  `null` restores the shipped amplitude from REC_SHIP, so restoring
         *  gives back what the SOURCE says rather than whatever a probe left. */
        baseAO: function (a) {
          if (a !== undefined) {
            var na = a === null ? REC_SHIP.ao : +a;
            if (na !== COB_AO_A) { COB_AO_A = na; recRaster = null; texBake = null; }
          }
          return COB_AO_A;
        },
        /** ── THE COB_S ROUND'S PROBE SEAM — THE STONE LATTICE'S OWN SPACING ──
         *
         *  `cobS(x)` sets the cobble lattice spacing in CELLS. It is how C-S1's
         *  must-fail control, C-S2's absurd probe and C-S3's two DECLARED
         *  amplitudes are served: one variable, one browser process, off the
         *  same field, never by writing the file — a file write is a different
         *  build and a different bake, and the comparison would then be between
         *  two things instead of one.
         *
         *  IT DROPS recCob AS WELL AS recRaster AND texBake, AND recCob IS THE
         *  ONE THAT MATTERS HERE. `recessCobbles()` memoises the whole lattice
         *  — the sites, the union-find merge, the per-cobble centroids and radii
         *  — in `recCob`, and every one of those is a function of COB_S. A hook
         *  that dropped only the two rasters would rebuild them from the OLD
         *  lattice and return a board that is byte-identical to the one before
         *  the probe: HANDOFF learning ① exactly, "a number that does not move
         *  at all is a change that never ran". The 3x3 scan at the shader's
         *  `Math.floor(u / COB_S)` reads the constant live, so a stale lattice
         *  would also be scanned with the NEW cell size — the two would
         *  disagree and the field would tear. Both are avoided by dropping all
         *  three, UNCONDITIONALLY: setting the value already on disk still
         *  costs a rebake, which is the price of never handing back a stale
         *  number (§4.0a carry-item 1 — a hook that races at exactly the
         *  shipped value is a stale-number generator).
         *
         *  `null` restores what the SOURCE says, never what a probe left. */
        cobS: function (x) {
          if (x !== undefined) {
            COB_S = x === null ? REC_SHIP.cobS : +x;
            recCob = null; recRaster = null; texBake = null;
          }
          return COB_S;
        },
        /** ── THE STONE LADDER'S THREE FURTHER SEAMS — WIDTH, CONTRAST, SLAB ──
         *
         *  `cobS` above is the SIZE axis and it was the only cobble seam that
         *  existed. The STONE RE-TEXTURE LADDER (output/stoneladder/PREREG.txt)
         *  needs three more, and it needs them for a reason that is arithmetic
         *  rather than convenience: the measured seam density goes as
         *  COB_GROUT / COB_S, so an arm that moves ONLY `cobS` moves the
         *  statistic the WRONG WAY and there is no way to hold it — let alone
         *  raise it — without a second axis in the same browser process. A round
         *  that had to write js/game.js once per arm would be comparing five
         *  BUILDS, not five boards, which is the defect `cobS`'s own header
         *  exists to prevent.
         *
         *    cobGrout(x)   COB_GROUT   the grout HALF-WIDTH in cells   <- WIDTH
         *    cobGroutD(x)  COB_GROUT_D how far DOWN the grout goes  <- CONTRAST
         *    cobMerge(x)   COB_MERGE   chance two cells are ONE cobble <- SLAB
         *
         *  WHICH BAKES EACH ONE DROPS IS NOT UNIFORM AND THAT IS DELIBERATE.
         *  `recessCobbles()` memoises the lattice — the sites, the union-find
         *  merge, the per-cobble centroids and radii — in `recCob`, and it is a
         *  function of COB_S, COB_JIT, COB_MERGE, COB_BIG and COB_VAR
         *  (js/game.js:4192-4225). COB_MERGE is in that list, so `cobMerge`
         *  MUST drop `recCob` for the same reason `cobS` does: rebuilding only
         *  the two rasters would re-derive them from the OLD union-find and hand
         *  back a board that is byte-identical to the one before the probe.
         *  COB_GROUT and COB_GROUT_D are NOT in that list — they are read live
         *  by the shader at js/game.js:4789 and :4838, inside the block that has
         *  already established the pixel lies between two DIFFERENT cobbles — so
         *  dropping the lattice for them would be a cost with no effect, and
         *  claiming otherwise in a comment would be worse than not writing one.
         *
         *  ALL THREE INVALIDATE UNCONDITIONALLY. Setting the value already on
         *  disk still costs a rebake. A hook that is inert at exactly the
         *  shipped value is a stale-number generator (§4.0a carry item 1), and
         *  this whole round is five boards measured against each other, so a
         *  stale one would be indistinguishable from a result.
         *
         *  `null` restores what the SOURCE says, never what a probe left. */
        cobGrout: function (x) {
          if (x !== undefined) {
            COB_GROUT = x === null ? REC_SHIP.cobGrout : +x;
            recRaster = null; texBake = null;
          }
          return COB_GROUT;
        },
        cobGroutD: function (x) {
          if (x !== undefined) {
            COB_GROUT_D = x === null ? REC_SHIP.cobGroutD : +x;
            recRaster = null; texBake = null;
          }
          return COB_GROUT_D;
        },
        cobMerge: function (x) {
          if (x !== undefined) {
            COB_MERGE = x === null ? REC_SHIP.cobMerge : +x;
            recCob = null; recRaster = null; texBake = null;
          }
          return COB_MERGE;
        },
        /** THE BEVEL ALONE, and it exists because `flat` is SEVEN variables.
         *
         *  E-S1 has to answer whether the seam-spacing instrument is counting
         *  our COB_BEV crown highlights as seams (C-FLAT measured that two
         *  thirds of our bright ridges are that highlight). `flat(true)` cannot
         *  answer it: it also zeroes the base shadow, the crack term, the
         *  spill, the contact, the trough and the seat, so a ridge-density drop
         *  under it is attributable to any of seven terms. This is the one.
         *  Same unconditional invalidation, same `null` restore. */
        bev: function (a) {
          if (a !== undefined) {
            COB_BEV = a === null ? REC_SHIP.bev : +a;
            recRaster = null; texBake = null;
          }
          return COB_BEV;
        },
        /** ── JOB 3'S OFF SWITCH AND ITS ONE PROBE SEAM ─────────────────────
         *
         *  `crackA(0)` is C-C1's must-fail control: the molten seam removed and
         *  NOTHING else moved, in the same browser process, off the same field.
         *  `crackA(null)` restores what the SOURCE says, never what a probe
         *  left behind. Any other number is a probe amplitude, and that is how
         *  C-C2's absurd probe and C-C3's two declared amplitudes are served —
         *  never by writing the file, because a file write is a different build
         *  and a different bake, and the comparison is then between two things
         *  instead of one.
         *
         *  IT INVALIDATES recRaster AND texBake UNCONDITIONALLY, AND THE WORD
         *  IS LOAD-BEARING. `VIEW.GRADE.wf()` drops the bakes only when the new
         *  value differs from the current one, so probing the value already on
         *  disk invalidates nothing and races the page's own rAF bake — it is
         *  reachable at exactly one amplitude, the shipped one, and it is
         *  §4.0a carry-item 1: "an instrument hook that races at exactly the
         *  shipped value is a stale-number generator". Six fresh pages at the
         *  shipped WF gave five of one number and one of another. This hook has
         *  no such amplitude: setting it costs a rebake whatever it is set to,
         *  which is the price of never handing back a stale number. */
        crackA: function (a) {
          if (a !== undefined) {
            CRACK_A = a === null ? REC_SHIP.crack : +a;
            recRaster = null; texBake = null;
          }
          return CRACK_A;
        },
        /** The SELECTION's own control, same unconditional discipline: at 1 every
         *  seam is molten, which must push the glow share OUT of its band from
         *  ABOVE. B-C4 says "all seams glow" is false for both boards, and a
         *  clause with no way to fail is decoration. */
        crackLit: function (p) {
          if (p !== undefined) {
            CRACK_LIT = p === null ? REC_SHIP.crackLit : +p;
            recRaster = null; texBake = null;
          }
          return CRACK_LIT;
        },
        stud: function (v) { if (v !== undefined) { DOT_STUD = !!v; } return DOT_STUD; },
        /** THE MUST-FAIL CONTROL FOR THE PITCHED LIP: the same board with the
         *  per-row compensation switched OFF, i.e. the lip authored in cells and
         *  left to be squashed by the camera. It is what the far rows looked
         *  like before the re-bake (+7.2% ridge excess against +50.6% flat), and
         *  it is the only way to show that the far-row lip is carried by the
         *  compensation rather than by something else that happens to be there.
         *  One variable, same process, same field. False restores the shipped
         *  board. */
        lipComp: function (v) {
          if (v !== undefined) {
            var on = !!v;
            if (on !== LIP_COMP_ON) { LIP_COMP_ON = on; recRaster = null; texBake = null; }
          }
          return LIP_COMP_ON;
        },
        /** ── THE DROP FACE'S FOUR SEAMS — THE S0 / S1 / S2 LADDER ───────────
         *
         *  `face(false)` + `farTrough(false)` together IS the shipped board of
         *  commit 0bad3d6, and that is not a claim: output/face3c/face3c.mjs
         *  serves the PRE-FACE js/game.js from git alongside this one and
         *  compares raw-RGBA fingerprints. Both OFF must be byte-identical to
         *  it, or every number in the ladder is a number about two boards.
         *
         *    face(v)       the face itself. S0 -> S1.
         *    farTrough(v)  which class of edge carries the trough. S1 -> S2.
         *    faceComp(v)   the DECLARED depth-policy arm, not a knob: see the
         *                  FACE block for why `bandWidth(row)`'s space is
         *                  ambiguous in the spec this face was built from.
         *    faceK(x)      the height, for the absurd probe and for a ladder.
         *                  `null` restores what the SOURCE says. THE VALUE
         *                  ITSELF IS TIM'S AND IS NOT A FREE PARAMETER.
         *
         *  ALL FOUR DROP recRaster AND texBake UNCONDITIONALLY — setting the
         *  value already on disk still costs a rebake. A hook that is inert at
         *  exactly the shipped value is a stale-number generator (§4.0a carry
         *  item 1), and this whole round is three boards measured against each
         *  other, so a stale one would be indistinguishable from a real result.
         *  `recLDT` is NOT dropped: it is a function of the LAYOUT and of
         *  RECESS_M, and none of these four moves either. */
        face: function (v) {
          if (v !== undefined) { FACE_ON = !!v; recRaster = null; texBake = null; }
          return FACE_ON;
        },
        faceK: function (x) {
          if (x !== undefined) {
            FACE_K = x === null ? REC_SHIP.faceK : +x;
            recRaster = null; texBake = null;
          }
          return FACE_K;
        },
        faceComp: function (v) {
          if (v !== undefined) { FACE_COMP = !!v; recRaster = null; texBake = null; }
          return FACE_COMP;
        },
        /** ── FACE MATERIAL v2's TWO SEAMS, AND THE FIRST IS A MUST-FAIL CONTROL
         *
         *  `faceSeamG(0)` is v2's own null: the extra foot glow removed and
         *  NOTHING else moved. `faceSeamEmit(false)` restores v1's arithmetic
         *  exactly — the wall's diffuse multiply back on the seam's emission —
         *  so "the dim was the inversion's mechanism" is a measurement in one
         *  browser process off one field, and not an attribution. Together at
         *  (false, 0) the face is byte-for-byte the v1 face, which is what makes
         *  the v1-vs-v2 seam ratio a comparison between two boards and not two
         *  builds. `null` restores what the SOURCE says, never what a probe left.
         *
         *  BOTH DROP recRaster AND texBake UNCONDITIONALLY, like their five
         *  siblings above: a hook that is inert at exactly the shipped value is
         *  a stale-number generator (§4.0a carry item 1). */
        faceSeamG: function (a) {
          if (a !== undefined) {
            FACE_SEAM_G = a === null ? REC_SHIP.faceSeamG : +a;
            recRaster = null; texBake = null;
          }
          return FACE_SEAM_G;
        },
        faceSeamEmit: function (v) {
          if (v !== undefined) {
            FACE_SEAM_EMIT = v === null ? REC_SHIP.faceSeamEmit : !!v;
            recRaster = null; texBake = null;
          }
          return FACE_SEAM_EMIT;
        },
        /** ── THE CHANNEL GATE'S SEAM, AND ITS MUST-FAIL CONTROL ─────────────
         *
         *  `faceGate(a, b)` sets the ramp [FACE_CK0, FACE_CK1] in ONE browser
         *  process off ONE field, which is how the threshold sweep in
         *  output/gated/SWEEP.txt is served — never by writing the file, because
         *  a file write is a different build and a different bake and the sweep
         *  would then be a comparison between many things instead of one.
         *
         *  `faceGate(null)` restores what the SOURCE says, never what a probe
         *  last left behind. `faceGate(9, 9)` is the UNGATED arm — every ck a
         *  board can produce is under 1, so the ramp never starts and the gate
         *  is identically 1: that is the "gate removed" control, expressed in
         *  the gate's own variable, and it is what makes "the gate is what saved
         *  the veins" a measurement rather than an attribution. It restores the
         *  exact face of PREREG-3c up to K.
         *
         *  IT DROPS recRaster AND texBake UNCONDITIONALLY, like its four
         *  siblings: setting the value already on disk still costs a rebake,
         *  because a hook that is inert at exactly the shipped value is a
         *  stale-number generator and this whole round is boards measured
         *  against each other. */
        faceGate: function (a, b) {
          if (a !== undefined) {
            if (a === null) { FACE_CK0 = REC_SHIP.faceCk0; FACE_CK1 = REC_SHIP.faceCk1; }
            else { FACE_CK0 = +a; FACE_CK1 = b === undefined ? +a : +b; }
            recRaster = null; texBake = null;
          }
          return [FACE_CK0, FACE_CK1];
        },
        farTrough: function (v) {
          if (v !== undefined) { TROUGH_FACING = !!v; recRaster = null; texBake = null; }
          return TROUGH_FACING;
        },
        /** The three populations as the SHADER classified them, board space.
         *  `null` until a raster has been baked in this page. */
        counts: function () { return recCounts; },
        /** THE MUST-FAIL CONTROL FOR THE RIBBON: the same halo, made ROUND.
         *  The elongation check needs something that is provably NOT elongated
         *  measured through the same code — and the obvious candidate (the old
         *  build) is not it, because its dot is a standing coin sprite and reads
         *  1.38x tall before anything is stretched. This is one variable. */
        roundGlow: function (v) {
          if (v !== undefined) {
            var on = !!v;
            DOT_LONG = on ? 1 : REC_SHIP.long;
            DOT_SHORT = on ? 1 : REC_SHIP.short;
          }
          return DOT_LONG === 1 && DOT_SHORT === 1;
        },
        studs: function () { return studBlits; },
        /** Throw the board-space raster away, so the COLD shade can be timed
         *  against the WARM re-bake. The one number this change makes worse is
         *  the one it has to be possible to measure. */
        drop: function () { recRaster = null; },
        resetStuds: function () { studBlits = 0; },
      },
      /** ── JOB 2'S DEPTH GRADE, AS THE RENDERER'S OWN FUNCTIONS ────────────
       *
       *  `d` and `warm` are THE functions the shader calls, handed out rather
       *  than described, for the same reason `povSCast` and `VIEW.RECESS.lava`
       *  are: an instrument that re-implemented the ramp would be checking its
       *  own arithmetic against itself, and the day someone modulates this ramp
       *  for the animation pass the gate would keep passing about a board it is
       *  no longer measuring.
       *
       *  ── `wf` IS THE OFF SWITCH, AND IT IS W-1's MUST-FAIL CONTROL ────────
       *  `wf(1)` switches the grade off, `wf(null)` restores what the SOURCE
       *  says (never whatever a probe last left behind), and any other number
       *  is a probe amplitude. That is how W-2's two declared probes are
       *  served: ONE VARIABLE, one browser process, one field — never by
       *  writing the file, because a file write is a different build and a
       *  different bake, and the comparison is then between two things instead
       *  of one.
       *
       *  IT DROPS recRaster AND texBake AND THAT IS THE WHOLE POINT, not
       *  housekeeping. The graded stone is baked into a board-space raster and
       *  then into a texture; a hook that moved the constant without dropping
       *  both would re-measure the PREVIOUS bake and hand back a
       *  BYTE-IDENTICAL number. In this repo a number that does not move at all
       *  is not a null result, it is a change that never ran — it happened four
       *  times in one session with an identical signature every time (HANDOFF
       *  learning 1). Same shape as `VIEW.RECESS.baseAO`, deliberately: a
       *  second pattern for the same job is a second thing to get wrong. */
      GRADE: {
        get WF() { return GRADE_WF; },
        get WMAX() { return GRADE_WMAX; },
        SHIP_WF: GRADE_SHIP_WF, SHIP_WMAX: GRADE_SHIP_WMAX,
        FAR_V: GRADE_FAR_V, NEAR_V: GRADE_NEAR_V,
        d: gradeDepth, warm: gradeWarm, apply: gradeWarmApply,
        wf: function (a) {
          if (a !== undefined) {
            var na = a === null ? GRADE_SHIP_WF : +a;
            if (na !== GRADE_WF) { GRADE_WF = na; recRaster = null; texBake = null; }
          }
          return GRADE_WF;
        },
        /** THE BOUND, PROBEABLE — because a control that runs into the clamp
         *  measures the clamp. An absurd amplitude is the cheapest proof that a
         *  switch really drives the picture, and at GRADE_WMAX the absurd probe
         *  WF 6 came back as a flat 1.80 warm on every visible row: the right
         *  answer for the shipped build and a useless one for the control. This
         *  seam lets the control lift the bound, see the RAMP, and put the
         *  bound back — `null` restores what the SOURCE says. Nothing in the
         *  game calls it. */
        wmax: function (a) {
          if (a !== undefined) {
            var na = a === null ? GRADE_SHIP_WMAX : +a;
            if (na !== GRADE_WMAX) { GRADE_WMAX = na; recRaster = null; texBake = null; }
          }
          return GRADE_WMAX;
        },
      },
      /** THE LIGHT, as the functions that make it — not as numbers a probe
       *  would have to re-derive. `_qa-extrude.mjs` asks "is this floor cell as
       *  bright as the pools next to it say it should be", and an instrument
       *  that re-implemented `floorLit` would be checking its own arithmetic
       *  against itself. Same family as `VIEW.cell` and `COIN.cell`.
       *
       *    heat(c,r)   the heat field, 0..1 — 1 is open molten rock
       *    lit(g,c,r)  how much pool light reaches open cell (c,r)
       *    COLD        below this heat a pool has skinned over completely
       *    FACE_TILES  whole tiles down one wall face
       *    VEIN        the vein thresholds, so a probe reads the real ramp */
      LIGHT: {
        heat: heatAt, lit: floorLit, COLD: HEAT_COLD,
        FACE_TILES: TEX_FACE_TILES, VEIN: VEIN_T, CELLS2: TEX_CELLS2,
      },
      /** THE CAST'S SCALE, AS THE FUNCTION THE RENDERER ITSELF CALLS.
       *
       *  A FUNCTION AND NOT A CONSTANT, deliberately. `CAST_S: POV_S_CAST` was
       *  exported here first and it is the same bug one indirection along: an
       *  instrument still has to know to multiply by it, so the rule lives in
       *  the gate as well as in the renderer and the two can drift. Handing out
       *  `povSCast` means the seam guard measures the sprite against the very
       *  expression `standOn` scales it by — they cannot disagree because they
       *  are the same code. The anchor row is where it equals the zoom exactly,
       *  which is the one identity a gate should pin. */
      povSCast: povSCast, S_ANCHOR_ROW: POV_S_ANCHOR,
      /** THE DOT'S TWO SURROUNDS, in coin radii, as the real constants.
       *
       *  `_qa-xray.mjs` asserts "the coin layer paints inside the coins and
       *  nowhere else" — a claim written when a coin was a disc and nothing
       *  else. It is now false by design: a live dot is a coal and carries a
       *  glow (drawDotHalos), and an x-rayed one sits in a dark seat
       *  (xraySeat). An instrument that hardcoded the old footprint scores the
       *  glow as a defect; one that hardcoded a new radius keeps passing the
       *  day someone changes DOT_HALO_R. So the radii are exported and the
       *  gate reads them.
       *
       *    HALO_R / HALO_A  the live coal's glow — `lighter`, so it only ever
       *                     ADDS light. That direction is what lets the wire
       *                     check stay sharp: a connector stroke DARKENS.
       *    SEAT_R / SEAT_IN the x-rayed dot's dark socket, outer and inner. */
      DOT: {
        HALO_R: DOT_HALO_R, HALO_A: DOT_HALO_A,
        SEAT_R: XRAY_SEAT_R, SEAT_IN: XRAY_SEAT_IN, SEAT_A: XRAY_SEAT_A,
      },
      cell: function (col, row) {
        return {
          x0: povX(col, row + 1), x1: povX(col + 1, row + 1),
          y0: povY(row), y1: povY(row + 1),
          cx: povCX(col, row), cy: povCY(row), s: povS(row + 0.5),
        };
      },
      /** Device px per logical px, live. Fractional — there is no integer
       *  scale any more; that is the point of the change. */
      scale: function () { return dscale; },
      /** The banner plate's logical box: the ONE region where a value (which
       *  dot the Warden was under, what you banked) legitimately reaches the
       *  canvas. RG-C5 probes measure inside and outside it separately. */
      banner: function (lines) {
        var y = bannerY(), w = 92;
        return { x0: VIEW_W / 2 - w / 2, x1: VIEW_W / 2 + w / 2,
                 y0: y - 9, y1: y - 9 + (lines || 2) * 10 + 6 };
      },
    },
    /** THE COIN, as data. Exported for the same reason AVATAR_PX and PX_BLEED
     *  are: the gate has to prove the spin is one board-wide index off the
     *  frame counter, and a gate that hardcodes 6 keeps passing the day someone
     *  sets COIN_SPIN_F to 1. `ready()` is what lets the gate drive BOTH paint
     *  paths — the sheet and the procedural fallback — in one process, so the
     *  fallback is checked in the state it actually runs in rather than assumed
     *  to work. */
    COIN: {
      R: COIN_R, SPIN_F: COIN_SPIN_F, REST_CELL: COIN_REST_CELL,
      CELL: COIN_CELL, CELLS: COIN_CELLS, XRAY_A: COIN_XRAY_A,
      cell: coinCell,
      ready: function () { return !!coinSheet(false); },
      /** THE MONEY LAYER'S PREVIEW SWITCH — Tim's standing rule, 2026-08-21.
       *
       *  `draw()` reads, `draw(bool)` sets, `draw(null)` restores the shipped
       *  value. Same seam shape as VIEW.CAM.zoom and VIEW.CAST.snap, and for the
       *  same reason: a sheet that reloads the page between its dots-on and
       *  dots-off panels is comparing two BOARDS rather than two draws.
       *
       *  ⚠ WHAT THIS IS NOT. It is not a game change and it may never become
       *  one. It suppresses ONE DRAW CALL — the drawCoinRow loop in render() —
       *  which is the last consumer of the money layer and the only one. The
       *  grid, the dot count, `s.grid.remaining`, every collection test and
       *  every payout are UPSTREAM of it and cannot see it. If a future round
       *  ever finds this flag reachable from anything that decides money, that
       *  is a defect in whatever reached it, not a licence to keep the reach.
       *
       *  It drops no cache because the money layer is painted per frame and
       *  never baked. Nothing to invalidate. */
      draw: function (v) {
        if (v !== undefined) DOTS_DRAW = v === null ? true : !!v;
        return DOTS_DRAW;
      },
    },
    /** CAST C, as data. The gate reads AVATAR_PX rather than hardcoding 132, and
     *  the standalone cast renderers can read the WIRED grids rather than the
     *  design-bake-off file — an instrument that measures a different copy of
     *  the art than the game draws is an instrument that lies. */
    CAST: {
      palette: CAST_PAL,
      player: PLAYER_BODY_ART, slot: PLAYER_SLOT, hunters: HUNTER_ART_SRC,
      /** Lit cells in the player's silhouette — the size of the body the seize
       *  has to land on. See drawAvatarPixels(). */
      AVATAR_PX: PLAYER_PX,
      /** The seam guard, exported for the same reason AVATAR_PX is: the gate
       *  asserts that every cast cell is drawn 1 + PX_BLEED wide, and reading
       *  the real constant is what stops that assertion from being a hardcoded
       *  1.06 that keeps passing after someone sets the guard to 0. */
      PX_BLEED: PX_BLEED,
      /** THE INTEGER SNAP, as a seam. `snap()` reads it, `snap(bool)` sets it —
       *  the same instrument seam `VIEW.CAM.zoom` is, and for the same reason:
       *  `_qa-followcam.mjs` shoots SNAPPED and UNSNAPPED versions of the SAME
       *  frame, and a probe that reloads the page between them is comparing two
       *  boards rather than two blits. CAST_SNAP in the source is still the
       *  shipped value. */
      snap: function (on) { if (on !== undefined) CAST_SNAP = !!on; return CAST_SNAP; },
      /** The lowest integer multiple the snap will accept. Exported so the probe
       *  can find the 1x|2x boundary from the real constant rather than from a
       *  hardcoded 1.5 that keeps passing after someone sets it to 1. */
      SNAP_MIN_X: CAST_SNAP_MIN_X,
      /** IS THE ATLAS PAINTABLE YET — the COIN.ready() pattern above, and it is
       *  here because its ABSENCE was the last named hole in the instrument's
       *  sight (HANDOFF section 4.4).
       *
       *  WHAT THE HARNESS WAS ACTUALLY TESTING. Every measuring harness gated on
       *  `window.SwoobahCast`, and js/castsheet.js is a PLAIN OBJECT —
       *  {CELL, POSES, ROWS, POSE, src}. It decodes nothing. The decode is the
       *  `new Image()` at the top of this file, and until it completes
       *  castPose() returns -1, castBlit() returns false, and the renderer
       *  quietly falls back to the procedural polygon avatar. So the condition
       *  proved the MODULE had parsed and was read as proof the ATLAS was
       *  drawable — two different claims, and a page measured between them
       *  renders a different avatar. Measured cost: the frame changes 4/4,
       *  11,614 px.
       *
       *  READ LIVE, per call, for the same reason coinSheet() is: the browser's
       *  own `complete && naturalWidth` is the answer, and a cached flag beside
       *  the image is a second source of truth that can fall out of step with it.
       *
       *  TRUE IN BARE NODE, deliberately. `typeof Image === 'undefined'` leaves
       *  castImg null and the renderer paints the procedural cast BY DESIGN —
       *  that is the shipped headless path, not a pending decode. Reporting
       *  false there would hang every _qa probe that waits on this, which is the
       *  opposite of what it is for. */
      ready: function () {
        if (typeof Image === 'undefined') return true;
        return !!(castImg && castImg.complete && castImg.naturalWidth);
      },
      /** The logical draw height of one cast cell — 13. Exported so an
       *  instrument can compute where the 1x/2x/3x snap boundaries fall without
       *  hardcoding the literal it is trying to gate. */
      DRAW_H: 13,
    },
    /** THE DEATH TIMELINE, as data — one source of truth for the gate and for
     *  every `_qa-*` probe. Six scripts used to recompute the dying window as
     *  `PRE_DEATH_PAUSE + DEATH_ANIM_FRAMES`, which stopped being the length of
     *  the sequence the moment a beat was inserted into it; an instrument that
     *  is wrong while reporting a PASS is worse than no instrument. */
    DEATH: {
      TOTAL_F: DEATH_TOTAL_F, RUN_F: DEATH_RUN_F,
      REVEAL_AT: 0, LOCK_AT: DEATH_LOCK_AT, SEIZE_AT: DEATH_SEIZE_AT,
      WIND_AT: DEATH_WIND_AT, REST_AT: DEATH_REST_AT,
      PURSUER_PX_PER_F: PURSUER_PX_PER_F, PURSUER_REACH: PURSUER_REACH,
    },
    /** Beat 3, as pure functions, so the gate can prove the spawn point fits on
     *  the board from every open tile and that capture is arithmetic. */
    pursuerSpawn: pursuerSpawn, pursuerAt: pursuerAt,
    /** THE BOLT'S DRAWN ENTRY, and THE GATE BEACON — the two presentation
     *  answers to what the camera costs, exported for the same reason
     *  `pursuerSpawn` is: an instrument that re-derives them is measuring its own
     *  model. `boltDrawEntry(run)` takes a frozen `s.warden.run` and returns
     *  screen px; `gateBeacon(s)` returns null when the GATE is on screen.
     *
     *  NOTE WHAT IS NOT HERE: nothing that can write to the spawn. `boltEntry`
     *  reads two PROJECTED points and the canvas box, and hands back a point on
     *  the segment between them. There is no path from the camera to
     *  `pursuerSpawn`, and `_qa-followcam.mjs` re-runs the spawn over all 526
     *  open tiles at four zooms to prove the numbers do not move. */
    boltDrawEntry: boltDrawEntry, gateBeacon: gateBeacon, viewClip: viewClip,
    /** Test seam: lets the node gate drive the real render path against a
     *  stubbed 2D context, so a typo in a draw function fails the gate instead
     *  of silently freezing a browser canvas.
     *
     *  TWO arguments now, not three: there is no backbuffer and no blit, so
     *  there is no second context to hand over. The device scale is derived
     *  from the target canvas exactly as `resize()` derives it, which is what
     *  makes the gate's transform assertion mean something. */
    __setContextsForTest: function (targetCtx, canvasLike) {
      ctx = targetCtx;
      canvas = canvasLike;
      dscale = (canvasLike && canvasLike.width) ? canvasLike.width / VIEW_W : 2;
      cssScale = dscale;
      boardCache = null;
      texBake = null;
      plateBake = null;
    },
  };
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
  }
})(typeof window !== 'undefined' ? window : globalThis);
