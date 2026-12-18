/* SWOOBAH MAN — THE XL BOARD. Clean slate, 2026-08-22. Tim's map wired in 2026-08-23.
 *
 * ── WHAT THIS IS NOT ───────────────────────────────────────────────────────
 * Nothing in js/game.js's board pipeline applies here and none of it may leak
 * in: the procedural stone renderer, the recessed-lava shader, the POV camera
 * solve (POV_KX / POV_KY / CAM_Z), the face material, RECESS_*, FACE_*, COB_*.
 * Those solve a 25x50 board that this file does not draw. They are not deleted
 * — game.js is byte-identical and index.html still runs it — they simply are
 * not on this path.
 *
 * THE SWITCH IS THE ENTRY POINT. `index.html` loads game.js and gets the old
 * board; `boardxl.html` loads this and gets the new one. That is a harder
 * switch than a flag inside one file, because there is no line of code where
 * the two can meet and no constant they share. When the XL board is signed
 * off, index.html changes one script tag; until then the old build is exactly
 * as it was.
 *
 * ── WHAT THIS IS ───────────────────────────────────────────────────────────
 * The board is a PAINTED PLATE, not geometry. This module does four things:
 *   1  fits the plate into whatever canvas it is given (contain + letterbox),
 *   2  holds the plate->grid mapping as a homography over the board's four
 *      corners, expressed as FRACTIONS of the plate so it survives any scale,
 *   3  draws Tim's walking route as path lights and his pellets on top of them,
 *   4  answers cellToScreen / screenToCell / isWalkable on the MOVEMENT grid.
 *
 * There is no character, no chaser and no money on this path. Dots are drawn;
 * nothing eats them yet.
 */
(function (root) {
  'use strict';

  /* ── THE PLATE ──────────────────────────────────────────────────────────── */
  var PLATE_SRC = 'characterpacman/board-plate-XL.png';
  var PLATE_W = 2752, PLATE_H = 1536;

  /* ── THE BOARD'S FOUR CORNERS ────────────────────────────────────────────
   * As fractions of the plate, so they are independent of how the plate is
   * scaled into the canvas. Measured from `board-plate-XL-traced.png` — Tim's
   * own hand-drawn board edge — by `_qa-xl-trace.mjs`, which registers the
   * traced copy onto the plate (residual 1.42 gray levels of 255) and takes
   * the four diagonal extremes of the boundary stroke.
   *
   * These are the human-verified outer edge of the walkable floor, and they
   * are the SAME four numbers the board editor projects through — so a dot
   * placed in the editor lands on the same stone here. */
  var CORNERS = {
    tl: [577 / PLATE_W, 164 / PLATE_H],
    tr: [2225 / PLATE_W, 192 / PLATE_H],
    br: [2612 / PLATE_W, 1431 / PLATE_H],
    bl: [149 / PLATE_W, 1419 / PLATE_H],
  };

  /* ── THE MAP ─────────────────────────────────────────────────────────────
   * Tim's authored board, baked by `node tools/build-boardmap.mjs` from
   * `characterpacman/route-xl-tim-57x29.json`. Two grids:
   *
   *   LAVA      40 x 22   what a cell IS (freehand paint needs the fine grid)
   *   MOVEMENT  57 x 29   the walking route AND the dots
   *
   * The movement grid is what walks. It is finer than one-square-per-corridor
   * (the painted corridor measures 96 px, which is 18x12 over the rectified
   * board) because Tim drew the route by hand and wanted the precision. That
   * is why auto-trace does not apply to this board and his hand-drawn route is
   * the one that ships.
   *
   * ── THE 29x19 GRID IS GONE, AND STAYS GONE ──────────────────────────────
   * `characterpacman/mapspec-xl.json` was a clean 29x19 maze that this plate
   * does not paint: 73.0% agreement against a pre-registered 95% bar, where
   * the same grid shifted one cell right scores 72.3% and flipped upside down
   * 70.6%. ~70% is what you score by calling every cell walkable on a board
   * that is 71% walkway. The ruler was not at fault — the identical pipeline
   * scores the blueprint mapspec was drawn from at 100.00%, 545 of 545, first
   * guess, no fitting. The plate's pools are L-shapes and mapspec's are
   * rectangles, and perspective maps convex to convex, so no camera solve will
   * ever reconcile them. Do not reopen it; see output/boardxl/PREREG.md. */
  var MAP = root.SWOOBAH_MAP_XL;
  if (!MAP) throw new Error('SwoobahBoardXL: js/boardxl-map.js must load before js/boardxl.js');

  var MOVE = MAP.move;                 /* {cols:57, rows:29} */
  var LAVA = MAP.lava;                 /* {cols:40, rows:22} */
  var ROUTE = MAP.route_rows;
  var DOTS = MAP.dot_rows;
  var R = MAP.pellet_render;

  /* Tunnel rows are stated on the LAVA grid; walking happens on the movement
   * grid, so they are converted once here rather than at every wrap. */
  var TUNNEL_MOVE_ROWS = (function () {
    var out = {};
    (MAP.tunnel_rows || []).forEach(function (lr) {
      var j0 = Math.floor(lr / LAVA.rows * MOVE.rows);
      var j1 = Math.ceil((lr + 1) / LAVA.rows * MOVE.rows);
      for (var j = j0; j < j1; j++) if (laneAt(0, j) || laneAt(MOVE.cols - 1, j)) out[j] = true;
    });
    return out;
  })();

  function laneAt(i, j) {
    if (j < 0 || j >= MOVE.rows || i < 0 || i >= MOVE.cols) return false;
    return ROUTE[j].charAt(i) === '1';
  }
  function pelletAt(i, j) {
    if (j < 0 || j >= MOVE.rows || i < 0 || i >= MOVE.cols) return ' ';
    return DOTS[j].charAt(i);
  }

  /* BOOT CHECK. The counts in the map file are re-derived from its own rows
   * here, synchronously, before anything draws. It is cheap and it catches the
   * one failure that would otherwise be silent: a hand-edit to either the rows
   * or the counts. (The row HASHES are checked against the source JSON by
   * `_qa-xl-boardgame.mjs`, which can afford to be slow.) */
  (function () {
    var lanes = 0, dots = 0, power = 0, off = 0;
    for (var j = 0; j < MOVE.rows; j++) for (var i = 0; i < MOVE.cols; i++) {
      var lane = laneAt(i, j), d = pelletAt(i, j);
      if (lane) lanes++;
      if (d === 'o') dots++; else if (d === 'O') power++;
      if (d !== ' ' && !lane) off++;
    }
    var c = MAP.counts;
    if (lanes !== c.lanes || dots !== c.dots || power !== c.power || off !== 0) {
      throw new Error('SwoobahBoardXL: js/boardxl-map.js does not agree with itself -- rows say ' +
        lanes + ' lanes / ' + dots + '+' + power + ' pellets / ' + off + ' off-route, counts say ' +
        c.lanes + ' / ' + c.dots + '+' + c.power + ' / 0. Re-run node tools/build-boardmap.mjs');
    }
  })();

  /* ── HOMOGRAPHY ─────────────────────────────────────────────────────────── */
  function solveH(dst) {
    /* Unit square (0,0)-(1,1) -> the four destination corners, the standard
     * closed form. Cheaper and steadier than a general least-squares solve,
     * and four corners is exactly what we have. */
    var x0 = dst[0][0], y0 = dst[0][1], x1 = dst[1][0], y1 = dst[1][1];
    var x2 = dst[2][0], y2 = dst[2][1], x3 = dst[3][0], y3 = dst[3][1];
    var dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3;
    var dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
    var den = dx1 * dy2 - dx2 * dy1;
    var g = (dx3 * dy2 - dx2 * dy3) / den;
    var h = (dx1 * dy3 - dx3 * dy1) / den;
    return [
      [x1 - x0 + g * x1, x3 - x0 + h * x3, x0],
      [y1 - y0 + g * y1, y3 - y0 + h * y3, y0],
      [g, h, 1],
    ];
  }

  function applyH(H, u, v) {
    var w = H[2][0] * u + H[2][1] * v + 1;
    return [(H[0][0] * u + H[0][1] * v + H[0][2]) / w, (H[1][0] * u + H[1][1] * v + H[1][2]) / w];
  }

  function invertH(H) {
    var a = H[0][0], b = H[0][1], c = H[0][2], d = H[1][0], e = H[1][1], f = H[1][2], g = H[2][0], h = H[2][1];
    var A = e - f * h, B = c * h - b, C = b * f - c * e;
    var D = f * g - d, E = a - c * g, F = c * d - a * f;
    var G = d * h - e * g, Hh = b * g - a * h, I = a * e - b * d;
    var det = a * A + b * D + c * G;
    return [[A / det, B / det, C / det], [D / det, E / det, F / det], [G / det, Hh / det, I / det]];
  }

  /* The corners never move, so the homography is solved ONCE. Rebuilding it
   * per call cost ~950 solves a frame with the dots drawn. */
  var H_FWD = solveH([
    [CORNERS.tl[0] * PLATE_W, CORNERS.tl[1] * PLATE_H],
    [CORNERS.tr[0] * PLATE_W, CORNERS.tr[1] * PLATE_H],
    [CORNERS.br[0] * PLATE_W, CORNERS.br[1] * PLATE_H],
    [CORNERS.bl[0] * PLATE_W, CORNERS.bl[1] * PLATE_H],
  ]);
  var H_INV = invertH(H_FWD);
  /* CONSTRAINT: applyH() hardcodes its denominator as H[2][0]*u+H[2][1]*v+1,
   * i.e. it assumes H[2][2]===1. solveH() always returns that (see its [2][2]
   * literal above); invertH() does not -- its [2][2] is a general projective
   * entry (I/det), not 1. A homography scaled by a nonzero constant maps
   * identically, so dividing every entry by H_INV[2][2] restores applyH's
   * assumption without changing what H_INV maps. Without this, screenToCell
   * came back scaled by that same constant (~0.964 for this plate) and
   * landed 1-2 movement cells off. */
  (function () {
    var k = H_INV[2][2];
    /* FAIL CLOSED: a zero or non-finite k means the four corners are
     * degenerate (collinear, duplicated, or the determinant blew up) -- a
     * future re-measure of CORNERS could produce that by mistake. Dividing
     * by it silently would hand every caller Infinity/NaN pixel positions
     * instead of a loud failure at load time, so this throws instead. */
    if (!isFinite(k) || !k) {
      throw new Error('SwoobahBoardXL: H_INV[2][2] is ' + k + ' -- the board corners are degenerate, cannot normalise the inverse homography');
    }
    for (var r = 0; r < 3; r++) for (var c = 0; c < 3; c++) H_INV[r][c] /= k;
  })();

  /* ── THE VIEW: contain-fit the plate into the canvas, centred ───────────── */
  var view = { x: 0, y: 0, w: 0, h: 0, scale: 1, baseW: 0, baseH: 0 };
  /* baseW/baseH are w/h BEFORE the S38c camera idle drift. Everything that must not move
   * with a 0.5 % breath -- the sprite-cache keys here, the portrait cover floor in
   * js/xlmobile.js -- reads those two and not w/h. */

  /* S38 THE PORTRAIT FOLLOW-CAMERA lives HERE and nowhere else.
   *
   * Every projected coordinate in the whole game -- the plate blit, the pellets, the cast, the
   * rope, the plaque, the contact shadows -- is derived from `view`. So a camera is a change to
   * `view` and to nothing else: multiply the contain-fit scale by a zoom, and place the plate so
   * that one plate-space point (CAM.fx, CAM.fy, in PLATE pixels) sits at the middle of the canvas.
   * No draw function learns that a camera exists.
   *
   * CAM.on is false everywhere except a portrait phone, and when it is false the three original
   * lines run untouched -- that is what keeps the desktop board byte-identical. */
  var CAM = { on: false, zoom: 1, fx: PLATE_W / 2, fy: PLATE_H / 2 };

  /* -- S38c item 5 . THE CAMERA IDLE DRIFT --------------------------------------------------
   * Tim, 2026-09-08: "Camera idle-drift 0,5 % over 15 s, onder prefers-reduced-motion. Geen
   * hand-shake."
   *
   * WHAT IT IS. One multiplier on the view scale. No translation, no shake, no rotation: the
   * plate breathes 0.5 % about the middle of the window and nothing else changes. On the desktop
   * the centring arithmetic below already keeps the plate centred at any scale, so a scale change
   * IS a zoom about the window centre; in portrait the focus point is held at the window centre
   * by the same lines, so it is a zoom about the follow-cam focus. Both surfaces, as asked --
   * the plate is never frozen on either.
   *
   * THE CLOCK IS NOT THE BOARD'S DRIFT CLOCK. `t` in draw() wraps at
   * MAP.pellet_render.drift_period_ms = 2600 ms; a 15 s period on a 2600 ms wrap is a sawtooth,
   * not a breath. So the camera has its own UNWRAPPED clock, camDriftMs, fed by the page
   * (boardxl.html's tick, `B.camClock(ts - t0)`) through the same seam window.pinDrift already
   * owns -- pinDrift(ms) sets it to 0, so EVERY gate that pins the drift gets sin(0) = 0 and a
   * multiplier of exactly 1.
   *
   * IT DEFAULTS TO PINNED. camDriftMs starts at 0, so a page or a harness that never feeds the
   * clock draws precisely the pre-S38c picture. And when the multiplier is 1 the two original
   * lines in layout() run untouched -- the `if (m !== 1)` guard is there so the pinned path is
   * not merely numerically equal to HEAD's, it is literally the same code.
   *
   * THE SPRITE CACHES DO NOT SEE IT, and this is the one real hazard in the whole item. The
   * pellet / path-light / levitation-shadow caches and the lantern cache are keyed on the view's
   * SIZE, and every one of them is blitted at its natural pixel size. A view size that changed
   * every frame would rebuild ~1400 sprites per frame -- the exact collapse the S32 perf note
   * above describes. So layout() also writes view.baseW / view.baseH, the size BEFORE the drift,
   * and both warm functions key on that. The consequence, stated plainly: a pellet's POSITION
   * drifts with the board, its own diameter does not. 0.5 % of a 3.0 px dot is 0.015 px, which
   * nobody can see; the rebuild, everybody would.
   *
   * prefers-reduced-motion: multiplier 1, the mean, which is the static board. */
  var CAM_DRIFT_DEPTH = 0.005;          // Tim: 0,5 %
  var CAM_DRIFT_PERIOD_MS = 15000;      // Tim: over 15 s
  var camDriftMs = 0;                   // the camera's own UNWRAPPED clock; the page feeds it

  /** The page's seam. `B.camClock(ms)` sets it, `B.camClock()` reads it. pinDrift(0) -> 0. */
  function camClock(ms) {
    if (ms !== undefined) camDriftMs = (+ms || 0);
    return camDriftMs;
  }

  /** The zoom multiplier at the current camera clock. Exactly 1 at clock 0 and under
   *  prefers-reduced-motion: sin(0) is 0, and 1 + depth * 0 is 1 with no rounding at all. */
  function camDriftZoom() {
    if (prefersReducedMotion()) return 1;
    return 1 + CAM_DRIFT_DEPTH * Math.sin(camDriftMs / CAM_DRIFT_PERIOD_MS * 6.2832);
  }

  /* r4a PUNCH: xlplay's zoom m >= 1 about a plate-px pivot, over the drift; base size untouched.
   * Live camera only (like the drift), never reduced motion. */
  var punchM = 1, punchX = 0, punchY = 0, punchAlways = false;
  function camPunch(m, px, py) { punchM = m > 1 ? m : 1; punchX = px; punchY = py; }
  function punchLive() { return punchM !== 1 && (driftIsLive || punchAlways) && !prefersReducedMotion(); }
  function punch(cw, ch) {
    var v = view, s = v.scale, k = punchM;
    if (!punchLive()) return v;
    v.scale = s * k; v.w *= k; v.h *= k;
    v.x -= punchX * s * (k - 1); v.y -= punchY * s * (k - 1);
    if (CAM.on) { if (v.w > cw) v.x = Math.min(0, Math.max(cw - v.w, v.x)); if (v.h > ch) v.y = Math.min(0, Math.max(ch - v.h, v.y)); }
    return v;
  }

  function layout(cw, ch) {
    var s = Math.min(cw / PLATE_W, ch / PLATE_H);
    if (CAM.on) s *= CAM.zoom;
    /* the DRIFT-FREE size, which is what the sprite caches key on -- see the CAM_DRIFT note */
    view.baseW = PLATE_W * s;
    view.baseH = PLATE_H * s;
    var m = camDriftZoom();
    if (m !== 1) {
      s *= m;
      /* THE COVER FLOOR SURVIVES THE DRIFT. js/xlmobile.js afterResize() picks the portrait zoom
       * with `z = max(z, ch/view.h, cw/view.w, 1)` precisely so the plate fills the window at
       * every camera position -- the skill's law that a letterbox is never black. A multiplier
       * below 1 could open a sliver at that floor, so the drifted scale is clamped to the cover
       * scale here. When the follow-cam zoom sits above the floor (the usual case: TARGET_CELL_CSS
       * drives it higher) the clamp never binds and the drift is whole; when it sits exactly ON
       * the floor the down-swing is clipped and the board breathes upward only. Never a sliver. */
      if (CAM.on) s = Math.max(s, cw / PLATE_W, ch / PLATE_H);
    }
    view.scale = s;
    view.w = PLATE_W * s;
    view.h = PLATE_H * s;
    if (!CAM.on) {
      view.x = Math.round((cw - view.w) / 2);
      view.y = Math.round((ch - view.h) / 2);
      return punch(cw, ch);
    }
    /* the focus point at the middle of the window, then clamped so the plate can never leave a
     * gap: an edge of the world is a hard stop, not a black band. An axis the plate is smaller
     * than falls back to the centred contain-fit for that axis. */
    /* S47: the FOLLOWED axis is carried at sub-pixel precision. Rounded, a camera that moves 0.4-1.6 px
     * a frame steps 0,1,2,1,0 px and the world stutters under a smoothly walking thief (xlmobile.js). */
    view.x = view.w <= cw ? Math.round((cw - view.w) / 2)
      : Math.min(0, Math.max(cw - view.w, cw / 2 - CAM.fx * s));
    view.y = view.h <= ch ? Math.round((ch - view.h) / 2)
      : Math.min(0, Math.max(ch - view.h, ch / 2 - CAM.fy * s));
    return punch(cw, ch);
  }

  /** S38: the ONLY camera API. `{on, zoom, fx, fy}` in PLATE pixels; omitted keys keep their
   *  value. Returns the live struct so a caller can read back what it set. */
  function camera(opts) {
    if (opts) {
      if (opts.on !== undefined) CAM.on = !!opts.on;
      if (opts.zoom !== undefined) CAM.zoom = opts.zoom;
      if (opts.fx !== undefined) CAM.fx = opts.fx;
      if (opts.fy !== undefined) CAM.fy = opts.fy;
    }
    return CAM;
  }

  /** Board-space in UNIT coordinates (0..1 across the painted floor) -> canvas px. */
  function unitToCanvas(u, v) {
    var p = applyH(H_FWD, u, v);
    return [view.x + p[0] * view.scale, view.y + p[1] * view.scale];
  }

  /** Movement-grid corner (i,j) -> canvas px. */
  function moveToCanvas(i, j) { return unitToCanvas(i / MOVE.cols, j / MOVE.rows); }

  /** The centre of movement cell (i,j) -> canvas px. This is what walks. */
  function cellToScreen(col, row) { return moveToCanvas(col + 0.5, row + 0.5); }

  function screenToCell(x, y) {
    var p = applyH(H_INV, (x - view.x) / view.scale, (y - view.y) / view.scale);
    return [Math.floor(p[0] * MOVE.cols), Math.floor(p[1] * MOVE.rows)];
  }

  /** Projected size of a movement cell at (col,row), for sizing what stands on it. */
  function cellSize(col, row) {
    var a = moveToCanvas(col, row + 0.5), b = moveToCanvas(col + 1, row + 0.5);
    var c = moveToCanvas(col + 0.5, row), d = moveToCanvas(col + 0.5, row + 1);
    return [Math.hypot(b[0] - a[0], b[1] - a[1]), Math.hypot(d[0] - c[0], d[1] - c[1])];
  }

  /* Answers from Tim's route. Off the sides, only a tunnel row wraps. */
  function isWalkable(col, row) {
    if (row < 0 || row >= MOVE.rows) return false;
    if (col < 0 || col >= MOVE.cols) return !!TUNNEL_MOVE_ROWS[row];
    return laneAt(col, row);
  }

  /* ── DRAW ───────────────────────────────────────────────────────────────── */
  var plate = null, plateReady = false;
  /* S32: THE PELLETS ARE SPRITES (assets/pellets, Blender, tools/blender-props.py): a gold matte
   * sphere for a dot, the same with an emissive ring for a power pellet. The ball radius in the
   * file is known (manifest.ball_radius_px), so the sprite is scaled to exactly the radius the
   * disc had — 0.14 / 0.30 of a square — and drawn at the same levitated centre over the same
   * contact shadow. Discs until the files land. Every number is a constant carried in from the
   * manifest; nothing here varies with a bet, a balance or a session. */
  var PELLET_ART = {
    dot:   { src: 'assets/pellets/dot.png',   ballR: 24, cx: 0.5273, cy: 0.4655, img: null, ready: false },
    power: { src: 'assets/pellets/power.png', ballR: 57, cx: 0.5000, cy: 0.5005, img: null, ready: false }
  };

  /* -- THE MARKS LAYER IS BLITTED, NOT REBUILT (S32 perf, 2026-09-05) ------
   * 470 pellets, 476 path lights and 470 levitation shadows were each BUILT
   * from scratch every frame: a high-quality downscale of the 55 px pellet
   * file, a fresh radial gradient, a save/alpha/ellipse/fill. Measured headed
   * at 1600x900, walking: avg 14.6 ms / p95 29 ms a frame, 54 of 202 frames
   * over 20 ms -- visible jank -- against 4.3 ms flat with the whole marks
   * layer switched off. Each of the three is now drawn ONCE per size class
   * into a small offscreen canvas and blitted.
   *
   * AND EVERY ONE OF THEM IS HANDED TO THE BOARD AS AN IMAGE, NEVER AS THE
   * CANVAS IT WAS PAINTED ON -- the same law as js/xlplay.js's exportSprite,
   * for the same reason, bisected the same way against _qa-xl-play.mjs
   * (2026-09-05, output/_bisect-P-pelletcache.txt). Blitting a CANVAS source
   * onto the board's own context does two measured things:
   *   . it shifts that context's rasterisation, board-wide and for good. 13k
   *     -- the hunter's footprint byte-for-byte, fake vs real -- went red with
   *     nothing in but the pellet cache. Exactly what xlplay.js:1894 already
   *     records for the lit rope.
   *   . and it collapses the frame loop on the gate's page: 9b/9c/9e count
   *     requestAnimationFrame calls a second and read 6-7 against a floor of
   *     30, because ~1400 canvas-to-canvas blits a frame land on a context
   *     the harness opened willReadFrequently and reads back with getImageData
   *     hundreds of times a census, and every blit pays for that.
   * A PNG data URL round trip into an Image costs nothing at run time and both
   * symptoms go. So: build the canvas, export it, blit the Image; until the
   * Image is in, draw the old way -- which is also the no-document and the
   * file:// path, where a tainted canvas cannot be exported at all.
   *
   * NOTHING HERE IS A CLOCK. A sprite is a pure function of its size class,
   * warmSprites() enumerates every class the board can ask for from the
   * board's own geometry before anything is drawn, and pelletsReady() -- which
   * the gate waits on -- stays false until all of them are back in. So no
   * frame catches the layer half-swapped and two runs of one seed draw one
   * picture. */
  var lightCache = {}, pelletCache = {}, shadowCache = {};
  var spritePending = 0, warmedFor = null;
  var SHADOW_K_STEPS = 8;             /* the lift k, quantised: 9 shadow classes per pellet size */

  function exportSprite(cv, entry) {
    var url;
    try { url = cv.toDataURL('image/png'); }
    catch (e) { spritePending -= 1; return; }   /* tainted (file://) -- entry keeps img:null, the direct path draws */
    var im = new Image();
    im.onload = function () { entry.img = im; spritePending -= 1; };
    im.onerror = function () { console.error('BoardXL: could not re-import a marks sprite'); spritePending -= 1; };
    im.src = url;
  }

  function spritesPossible() { return typeof document !== 'undefined' && typeof Image === 'function'; }

  /** One path light, per quarter-pixel radius class. */
  function pathLightSprite(r) {
    var q = Math.round(r * 4) / 4, hit = lightCache[q];
    if (hit) return hit;
    if (!spritesPossible()) return null;
    var rr = Math.ceil(q * 3.2) + 1;
    var cv = document.createElement('canvas'); cv.width = cv.height = 2 * rr;
    var g2 = cv.getContext('2d');
    var g = g2.createRadialGradient(rr, rr, 0, rr, rr, q * 3.2);
    g.addColorStop(0, 'rgba(190,245,255,.95)');
    g.addColorStop(0.35, 'rgba(120,215,255,.45)');
    g.addColorStop(1, 'rgba(90,190,255,0)');
    g2.fillStyle = g;
    g2.beginPath(); g2.arc(rr, rr, q * 3.2, 0, 6.2832); g2.fill();
    g2.fillStyle = 'rgba(226,250,255,.95)';
    g2.beginPath(); g2.arc(rr, rr, q, 0, 6.2832); g2.fill();
    hit = { img: null, R: rr }; lightCache[q] = hit;
    spritePending += 1; exportSprite(cv, hit);
    return hit;
  }

  /** One levitation shadow, per (half-pixel radius, eighth-of-a-lift) class. */
  function pelletShadowSprite(rad, k) {
    var ri = Math.round(rad * 2), ki = Math.round(k * SHADOW_K_STEPS);
    var row = shadowCache[ri] || (shadowCache[ri] = []), hit = row[ki];
    if (hit) return hit;
    if (!spritesPossible()) return null;
    var rq = ri / 2, kq = ki / SHADOW_K_STEPS;
    var rx = rq * (1.15 + 0.55 * kq), ry = rq * (0.42 + 0.18 * kq);
    var hw = Math.ceil(rx) + 1, hh = Math.ceil(ry) + 1;
    var cv = document.createElement('canvas'); cv.width = 2 * hw; cv.height = 2 * hh;
    var g = cv.getContext('2d');
    g.globalAlpha = R.contact_shadow_alpha * (1 - 0.42 * kq);
    g.fillStyle = '#000';
    g.beginPath(); g.ellipse(hw, hh, rx, ry, 0, 0, 6.2832); g.fill();
    hit = { img: null, hw: hw, hh: hh }; row[ki] = hit;
    spritePending += 1; exportSprite(cv, hit);
    return hit;
  }

  /** One pellet, downscaled from the file ONCE per half-pixel ball-radius class. */
  function pelletSprite(a, rad) {
    var kind = a === PELLET_ART.power ? 1 : 0, ri = Math.round(rad * 2);
    var row = pelletCache[kind] || (pelletCache[kind] = []), hit = row[ri];
    if (hit) return hit;
    if (!spritesPossible() || !a.ready) return null;
    var q = ri / 2;
    var k = q / a.ballR;
    var w = Math.max(1, Math.ceil(a.img.naturalWidth * k)), h = Math.max(1, Math.ceil(a.img.naturalHeight * k));
    var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    var g = cv.getContext('2d');
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.drawImage(a.img, 0, 0, w, h);
    hit = { img: null, w: w, h: h }; row[ri] = hit;
    spritePending += 1; exportSprite(cv, hit);
    return hit;
  }

  /* EVERY CLASS UP FRONT. The board's geometry says exactly which size classes
   * exist, so all of them are built the moment the layout is known: nothing is
   * ever asked for mid-frame, and there is no frame on which one pellet is a
   * sprite and its neighbour is not. Re-runs only when the layout changes. */
  function warmSprites() {
    if (!spritesPossible() || !PELLET_ART.dot.ready || !PELLET_ART.power.ready) return;
    var sig = view.baseW + 'x' + view.baseH;   /* S38c: the DRIFT-FREE size (see CAM_DRIFT) */
    if (!view.w || warmedFor === sig) return;
    warmedFor = sig;
    for (var j = 0; j < MOVE.rows; j++) for (var i = 0; i < MOVE.cols; i++) {
      if (!laneAt(i, j)) continue;
      var wh = cellSize(i, j), s = Math.min(wh[0], wh[1]);
      pathLightSprite(Math.max(1.2, s * 0.105));
      var d = pelletAt(i, j);
      if (d !== 'o' && d !== 'O') continue;
      var power = d === 'O', rad = (power ? 0.30 : 0.14) * s;
      pelletSprite(power ? PELLET_ART.power : PELLET_ART.dot, rad);
      for (var n = 0; n <= SHADOW_K_STEPS; n++) pelletShadowSprite(rad, n / SHADOW_K_STEPS);
    }
  }
  function loadPellets() {
    if (typeof Image !== 'function') return;
    ['dot', 'power'].forEach(function (k) {
      var a = PELLET_ART[k]; a.img = new Image();
      a.img.onload = function () { a.ready = true; warmedFor = null; warmSprites(); };
      a.img.onerror = function () { console.error('BoardXL: could not load ' + a.src + ' — pellets stay discs'); };
      var IT = typeof window !== 'undefined' ? window.SwoobahImgTier : null;   /* load weight r1/r2: ?img= tier (default ship), PNG with ?img=png */
      if (IT && IT.active) IT.setSrc(a.img, a.src); else a.img.src = a.src;
    });
  }

  function load(cb) {
    plate = new Image();
    plate.onload = function () {
      plateReady = true;
      if (plate.naturalWidth !== PLATE_W || plate.naturalHeight !== PLATE_H) {
        /* The corner fractions were measured on a 2752x1536 plate. If the file
         * is swapped for a different size they still hold — they are
         * fractions — but say so, because a re-export at a different aspect
         * would move them and nothing else would notice. */
        console.warn('BoardXL: plate is ' + plate.naturalWidth + 'x' + plate.naturalHeight +
          ', corners were measured on ' + PLATE_W + 'x' + PLATE_H);
      }
      if (cb) cb();
    };
    plate.onerror = function () { console.error('BoardXL: could not load ' + PLATE_SRC); };
    var IT = typeof window !== 'undefined' ? window.SwoobahImgTier : null;     /* load weight r1/r2: ?img= tier (default ship), PNG with ?img=png */
    if (IT && IT.active) IT.setSrc(plate, PLATE_SRC); else plate.src = PLATE_SRC;
    loadPellets();
  }

  var BEZEL = '#0b0a0e';

  /* A small cool mark set into the stone on every square a player can stand on.
   * Cool on purpose: the danger on this board is orange, so safe must not be.
   * The lights are PERMANENT — they are what keeps a corridor readable after
   * its dots are gone. */
  function pathLight(ctx, x, y, size) {
    var r = Math.max(1.2, size * 0.105);
    var sp = pathLightSprite(r);
    if (sp && sp.img) { ctx.drawImage(sp.img, x - sp.R, y - sp.R); return; }
    var g = ctx.createRadialGradient(x, y, 0, x, y, r * 3.2);
    g.addColorStop(0, 'rgba(190,245,255,.95)');
    g.addColorStop(0.35, 'rgba(120,215,255,.45)');
    g.addColorStop(1, 'rgba(90,190,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r * 3.2, 0, 6.2832); ctx.fill();
    ctx.fillStyle = 'rgba(226,250,255,.95)';
    ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill();
  }

  /* LEVITATION. The pellet is drawn above the square it belongs to and drifts
   * on a slow sine; the SQUARE never moves, so whatever eats it later eats it
   * at (i,j). The contact shadow is not decoration — a dot lifted with nothing
   * under it reads as a dot in the wrong square, not a hovering one.
   *
   * Every value is a constant carried in from the board file. The only thing
   * that varies per pellet is its PHASE, a pure function of (i+j), so the board
   * ripples instead of pulsing as one slab and the same square always drifts
   * the same way. Nothing here varies with a bet, a balance or a session. */
  function pelletRise(i, j, size, t) {
    var h = R.lift_cells;
    if (h <= 0) return 0;
    var bob = R.drift
      ? R.drift_amplitude_cells * Math.sin(t / R.drift_period_ms * 6.2832 + (i + j) * R.drift_phase_per_square_rad)
      : 0;
    return Math.max(0, h + bob) * size;
  }

  function pellet(ctx, x, y, size, power, i, j, t) {
    var rad = (power ? 0.30 : 0.14) * size;
    var rise = pelletRise(i, j, size, t);
    if (rise > 0) {
      var k = Math.min(1, rise / (0.5 * size));
      /* S45: numeric hot-cache lookup. The old path rebuilt `radius + ':' + lift` strings for
       * every pellet every frame; warmSprites has already populated these exact quantised slots. */
      var ri = Math.round(rad * 2), ki = Math.round(k * SHADOW_K_STEPS), sr = shadowCache[ri];
      var sh = sr && sr[ki] ? sr[ki] : pelletShadowSprite(rad, k);
      if (sh && sh.img) { ctx.drawImage(sh.img, x - sh.hw, y - sh.hh); }
      else {                              /* no sprite yet (or no document at all) -- the original path */
        ctx.save();
        ctx.globalAlpha = R.contact_shadow_alpha * (1 - 0.42 * k);
        ctx.fillStyle = '#000';
        ctx.beginPath();
        ctx.ellipse(x, y, rad * (1.15 + 0.55 * k), rad * (0.42 + 0.18 * k), 0, 0, 6.2832);
        ctx.fill();
        ctx.restore();
      }
    }
    var cy = y - rise;
    var a = power ? PELLET_ART.power : PELLET_ART.dot;
    if (a.ready) {
      /* the sprite, scaled so its ball is exactly `rad`, its ball centre on (x, cy) */
      var pri = Math.round(rad * 2), pk = a === PELLET_ART.power ? 1 : 0, pr = pelletCache[pk];
      var sp2 = pr && pr[pri] ? pr[pri] : pelletSprite(a, rad);
      if (sp2 && sp2.img) { ctx.drawImage(sp2.img, x - a.cx * sp2.w, cy - a.cy * sp2.h); return; }
      var k = rad / a.ballR;
      var w = a.img.naturalWidth * k, h = a.img.naturalHeight * k;
      ctx.save();
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(a.img, x - a.cx * w, cy - a.cy * h, w, h);
      ctx.restore();
      return;
    }
    ctx.beginPath(); ctx.arc(x, cy, rad, 0, 6.2832);
    ctx.fillStyle = '#ffd94a';
    ctx.shadowColor = 'rgba(0,0,0,.8)'; ctx.shadowBlur = 5;
    ctx.fill(); ctx.shadowBlur = 0;
    if (power) {
      ctx.beginPath(); ctx.arc(x, cy, rad + 3, 0, 6.2832);
      ctx.strokeStyle = 'rgba(255,217,74,.55)'; ctx.lineWidth = 1.6; ctx.stroke();
    }
  }

  /* ── THE PATH-LIGHT LAYER (S45 round 3, Tim's "third way", 2026-09-10) ─────────────────
   * The 476 lane lights are PERMANENT and static per layout: the only thing that moves them
   * is the camera (the S38c drift rescales `view` every frame, the portrait follow-cam
   * translates it). S45 measured them at 476 of the board's 1388 drawImage calls per frame,
   * and at 4x desktop CPU the board could not hold one vsync with them drawn one by one
   * (ROUND2.md D1: board 6.06 -> 4.82 ms, FRAME P95 33.3 -> 17.1 once they were one blit).
   *
   * WHAT IT IS. One transparent offscreen canvas THE SIZE OF THE SCREEN CANVAS, holding every
   * light at the very canvas coordinates pathLight() draws it at, blitted at (0,0) as ONE
   * drawImage per frame. Tim's ruling: the camera keeps breathing (CAM_DRIFT untouched) and the
   * layer is REBUILT ONLY when the drift has moved the layout by >= LIGHTS_LAG_PX (0.5 px); in
   * between, the lights lag the plate by less than that.
   *
   * WHY SCREEN-ALIGNED AND NOT A BOARD-SPACE LAYER TRANSLATED PER FRAME. A light's screen
   * position is  x = view.x + p * view.scale  (unitToCanvas; p = the homography-projected plate
   * coordinate, plate px). A first version kept the layer in board space and blitted it at the
   * integer (view.x + ox, view.y + oy) -- exact in the maths, but NOT byte-identical in Chrome:
   * the sprite's destination coordinate reaches the rasteriser as a float32, and the same
   * sub-pixel phase at a different magnitude rounds differently (measured 79-93 px at 1 LSB on
   * the pinned dump; tools/s45/_visual-diff.mjs). Round 2's D1 -- the layer at the canvas's own
   * origin, lights at their absolute coordinates, blit at (0,0) -- measured 0 differing pixels,
   * so that is the geometry kept here. The price: a TRANSLATION of the view (the drift's
   * re-centring, view.x = round((cw - w) / 2), a few times per 15 s cycle) rebuilds the layer
   * too, and the portrait follow-cam, which translates every frame, gets no layer at all
   * (CAM.on -> direct path; the phone passed the 4x gate without one, S45 step 1).
   *
   * THE RULE. Only a SCALE change can put a light off its true position, by
   *   e_k = p_k * (view.scale - scaleB)   (px, for light k; scaleB = the scale it was built at)
   * so the largest error on the board is  maxErr = Pmax * |view.scale - scaleB|  with
   * Pmax = max_k |p_k| (the lane centre farthest from the plate's top-left, ~2,85e3 plate px,
   * measured at build). Rebuild when maxErr >= LIGHTS_LAG_PX, or when view.x/view.y or the
   * canvas size changed (the absolute coordinates moved); otherwise blit. At a pinned drift
   * (pinDrift(0), every gate) nothing changes: one build, then blits, and the picture is the
   * direct path's picture. A light's RADIUS CLASS (quarter-px, pathLightSprite) is likewise the
   * one at build time; the direct path re-quantises it every frame, so a lane whose radius sits
   * within the drift's 0,5 % of a quarter-px boundary may show a one-class (0,25 px) staler
   * light until the next rebuild. Stated, accepted.
   *
   * SAMPLING. The layer context carries the SAME smoothing settings draw() puts on the screen
   * context (enabled, 'high'): Chrome's 'high' is a different resampler from the default, and
   * the software raster Chrome falls back to after repeated getImageData reads (the gates'
   * dumps) showed the two apart by up to 18/255 on every light. Same settings, same pixels.
   *
   * THE BLIT SOURCE IS AN ImageBitmap, NOT THE CANVAS (round 3, fix 1). The first blit of a
   * freshly redrawn canvas is a texture upload of the whole canvas into the GPU canvas, and at
   * 4x CPU that landed as +5..+20 ms of board draw in the rebuild frame (ROUND3.md 3b) on top
   * of the ~2 ms build. So a rebuild draws into the offscreen canvas, hands it to
   * createImageBitmap() (the upload happens off the frame) and the rebuild frame itself draws
   * the DIRECT path -- HEAD's own lights, HEAD's own cost. The bitmap is blitted from the frame
   * it arrives in, while it still holds (lag rule + absolute-coordinate rule). Nothing is ever
   * uploaded inside a frame: `uploadInFrame` counts the frames that blitted a bitmap younger
   * than that frame and must read 0.
   *
   * ONE STEP AHEAD OF THE DRIFT. A rebuild is built at the scale the drift is heading TO,
   *   scaleB = view.scale + sign(dScale/dt) * LIGHTS_LAG_PX / Pmax
   * so the position error e = Pmax * (view.scale - scaleB) starts at -0,5 px, passes 0 and
   * reaches +0,5 px before the next rebuild: |e| <= 0,5 px at every frame (the rule is
   * >= 0,5 => rebuild, so the bound is exactly LIGHTS_LAG_PX, not 2x) and the rate halves.
   * The direction is the sign of the scale's change since the previous layout; when it is
   * 0 (pinned drift, every gate, the drift's turning points) the build is at the current
   * scale: the pinned dumps are unchanged. The layout for the ahead-scale is computed with
   * the drift-free formula view.x + p * scaleB (the lights' own positions at that scale), so
   * the layer is exactly what the direct path will draw when the drift arrives there.
   * Translation (view.x/y) still rebuilds: absolute coordinates are what keep the raster
   * identical.
   *
   * WHAT IT COSTS. A rebuild = clear + the same 476 sprite blits the direct path did every
   * frame, into the offscreen canvas (~2 ms at 4x), plus the direct path on that frame
   * (~1,3 ms at 4x, HEAD's own). Over one 15 s drift cycle the scale travels
   * 4 * 0,005 * scale (~0,0097 at the desktop's 0,49) => Pmax * that ~ 28 px of light travel
   * => ~28 rebuilds per cycle at 1,0 px steps (-0,5..+0,5), plus the re-centring ones. The
   * counters below are what tools/s45/histogram.mjs reports as the rebuild column.
   *
   * WHEN IT STEPS ASIDE. A light sprite still importing (exportSprite is async) makes the
   * build abort for this frame and the direct path draws, exactly as before -- the layer is
   * all-in or all-out, the S32 law for every marks sprite. `?lights=direct` (or
   * __lightsMode('direct')) turns the layer off for the A/B instrument. */
  var LIGHTS_LAG_PX = 0.5;
  var LIGHTS_SLICE_MS = 2.0;                /* CPU budget of one build slice inside a paint */
  var LIGHTS_LAYER_MAX_PX = 16000000;       /* Safari's canvas ceiling; above it the direct path draws */
  var lightsMode = 'layer';                 /* 'layer' | 'direct' */
  (function () {
    try {
      var q = root.location && root.location.search;
      if (q && /[?&]lights=direct\b/.test(q)) lightsMode = 'direct';
    } catch (e) { /* no location (tests) */ }
  })();
  var HAS_BITMAP = typeof createImageBitmap === 'function';
  var HAS_OFFSCREEN = typeof OffscreenCanvas === 'function';
  /* THE BLIT SOURCE KIND (round 3, upload hunt). A detached HTMLCanvasElement is SOFTWARE-backed in
   * Chrome: every rebuild is a CPU raster and its first use as a drawImage source is a CPU->GPU upload
   * of the whole 1568x746x4 = 4,7 MB. `?lightsrc=<kind>` picks one for the instrument:
   *   bitmap     HTMLCanvas -> createImageBitmap() (round-3 fix 1)          (DEFAULT)
   *   offbitmap  OffscreenCanvas -> transferToImageBitmap() (GPU shared image, zero copy) --
   *              cleanest per-blit micro-cost (0,2 ms) yet the WORST frame time in the cell:
   *              desktop-4x-s41 board draw 7,1 ms/frame vs 4,4 on `bitmap`, FRAME P95 33,6 / 49,7
   *              (reps 8, 9) vs 17,1 -- a cross-context shared image costs a sync in every
   *              frame's flush, which no drawImage timer sees. Kept selectable, not default.
   *   offscreen  OffscreenCanvas blitted as the canvas itself -- the snapshot of a just-redrawn
   *              OffscreenCanvas lands in the first blit (4,2 median / 25,6 max ms at 4x)
   *   canvas     HTMLCanvas blitted as itself       (round-3 v3)
   * MEASURED (tools/s45/_probe-upload.mjs, CDP trace + a drawImage hook, 4x, ~20 s of play each):
   * GrGpu::writePixels (the CPU->GPU pixel upload) direct 9,9/s baseline; bitmap +1,9/s; canvas
   * +1,0/s; offscreen +0,6/s; offbitmap +0,7/s against 2,4-2,7 rebuilds/s -- no kind re-uploads per
   * frame, every kind uploads at most about once per rebuild. The histogram cell, not the
   * micro-timer, picks the default: `bitmap`. */
  var lightsSrc = HAS_BITMAP ? 'bitmap' : 'canvas';
  (function () {
    try {
      var q = root.location && root.location.search, m = q && /[?&]lightsrc=(offscreen|offbitmap|bitmap|canvas)\b/.exec(q);
      if (m) lightsSrc = m[1];
      if ((lightsSrc === 'offscreen' || lightsSrc === 'offbitmap') && !HAS_OFFSCREEN) lightsSrc = HAS_BITMAP ? 'bitmap' : 'canvas';
      if (lightsSrc === 'bitmap' && !HAS_BITMAP) lightsSrc = 'canvas';
    } catch (e) { /* no location (tests) */ }
  })();

  /* ── ROUND 4 (verifier FAIL A + D): THE LAYER IS A DRIFT OPTIMISATION, BUILT IN SLICES ──────────
   *
   * D · THE DRIFT-LIVE GATE. The layer exists to spare the 476 blits while the camera breathes.
   * When the drift is NOT live -- pinDrift() (every gate, every dump), the D key freeze, the tab
   * hidden, a still sync() paint -- the DIRECT path draws: HEAD's lights, HEAD's exact pixels, by
   * construction. So no pinned gate can ever see a layer pixel (the _qa-blink K5 red was a layer
   * blit vs a direct frame under the gate's readback-demoted software raster). The page tells this
   * module through `B.driftLive(bool)` (boardxl.html tick()/sync(): `driftLive()` = drift on, not
   * frozen, not pinned). It DEFAULTS TO FALSE: a harness that never says so gets the direct path.
   * Production has the drift always live (Tim), so production gets the layer. The portrait
   * follow-cam (CAM.on) keeps the direct path as before.
   *
   * A · THE INCREMENTAL, PREDICTED REBUILD. A whole rebuild in one paint cost +7..+11 ms of board
   * draw in ~4,7 % of frames at 4x = exactly the P95 tail (VERDICT-S45 A). Now a rebuild is drawn
   * into the NEXT slot with a LIGHTS_SLICE_MS CPU budget per paint while the CURRENT slot keeps
   * being blitted. All source kinds adopt at the next paint's top, before the blit; a bitmap
   * promise stages its result there too, never against the previous paint's layout. The build
   * is STARTED EARLY, at the predicted adoption layout:
   *   ds      = the scale's change per paint (unknown on the first live paint after a reset)
   *   F       = paintsLast[src] = frame at adopt - frame at start (initial guess 2 per kind)
   *   sC      = view.scale + ds * F                        (predicted scale at adoption)
   *   scaleB  = sC + sign(ds) * 0,5 * LIGHTS_LAG_PX / Pmax  (centre the forward hold window)
   *   vx, vy  = layout(sC)                                  (the predicted integer origin; same
   *                                                         rounding as layout(), desktop branch)
   * and the build starts when the CURRENT slot's predicted error at adoption,
   * Pmax * |sC - cur.scaleB|, reaches 0,98 * LIGHTS_LAG_PX, or when the predicted origin differs.
   * There is no extra hand-off margin: the first slice runs in the start paint. A varying slice
   * count or async delay can still miss this prediction; only slotHolds decides what is safe.
   * Bitmap kinds retain the old slot until the new one holds once (or the next adopt); new is
   * tried first, old second. Canvas kinds keep immediate replacement: with only two surfaces a
   * fallback would be overwritten by the next build. They need a third surface to retain one.
   *
   * THE BOUND IS ENFORCED, NOT PREDICTED: every blit frame checks  Pmax * |view.scale - cur.scaleB|
   * < LIGHTS_LAG_PX  and  vx/vy match; a frame where no slot holds draws the direct path (HEAD's
   * lights, +1..2 ms) and is counted (`directWhileDrift`). So |e| <= 0,5 px on every blit frame,
   * exactly as before, and the price of a late prediction is a direct frame, never a wrong pixel.
   *
   * WHAT A SLICE COSTS. One light = one drawImage into the build canvas at the predicted layout,
   * x = vx + p_x * scaleB (p = the homography-projected lane centre in plate px, computed once
   * per lane, scale-free). Check the budget every FOUR lights; that many draws can overrun it.
   * Surface creation/resize/clear is indivisible: surfaceMs records that cost, and the first
   * slice includes it (drawing no lights if it already spent the budget). sliceMs / sliceAt /
   * slicesPerBuild measure slices; paintsLast measures adoption latency, not slice count.
   * errAtSwap is the signed error at each new slot's FIRST BLIT, not at async arrival. */
  var driftIsLive = false;
  function driftLive(v) {
    if (v !== undefined) {
      driftIsLive = !!v;
      /* S45 r2 item 5: a pinned/hidden interval has no per-paint slope to carry across unpin. */
      if (!driftIsLive) { lightLayer.lastScale = 0; lightLayer.ds = 0; }
    }
    return driftIsLive;
  }

  var lanes = null, laneP = null, lanePmax = 0;   /* lane cells, their plate-px centres, the far corner */
  function laneTable() {
    if (lanes) return;
    lanes = [];
    for (var j = 0; j < MOVE.rows; j++) for (var i = 0; i < MOVE.cols; i++) if (laneAt(i, j)) lanes.push(i, j);
    laneP = new Float64Array(lanes.length);
    for (var k = 0; k < lanes.length; k += 2) {
      var p = applyH(H_FWD, (lanes[k] + 0.5) / MOVE.cols, (lanes[k + 1] + 0.5) / MOVE.rows);
      laneP[k] = p[0]; laneP[k + 1] = p[1];
      var d = Math.hypot(p[0], p[1]); if (d > lanePmax) lanePmax = d;
    }
  }
  /** the desktop layout()'s origin for a scale (the branch the layer runs under: CAM off) */
  function originFor(s, cw, ch) { return [Math.round((cw - PLATE_W * s) / 2), Math.round((ch - PLATE_H * s) / 2)]; }

  var lightLayer = {
    cur: null, old: null, blitted: null,                     /* candidate, bitmap-only fallback, actual last blit */
    build: null,                                            /* {cv, g, rec, k, slices, cpuMs, startAt, startFrame, pending, source, adoptAtFrame} */
    canvases: [],                                           /* build surfaces (two for the canvas kinds, one otherwise) */
    lastScale: 0, ds: 0, slicesLast: 2, frame: 0, bmpFrame: -1,
    paintsLast: { bitmap: 2, offbitmap: 2, canvas: 2, offscreen: 2 },
    builds: 0, completes: 0, adopted: 0, blits: 0, direct: 0, directWhileDrift: 0, refused: 0, slices: 0,
    startedByScale: 0, startedByMove: 0, startedFirst: 0, uploadInFrame: 0, fallbackBlits: 0,
    buildMs: [], buildAt: [], surfaceMs: [], sliceMs: [], sliceAt: [], bmpAt: [], directAt: [], slicesPerBuild: [], errAtSwap: [],
  };

  /** The lag of the current slot's lights behind the drifted layout, px (Infinity = none). */
  function lightsLagPx() {
    var c = lightLayer.blitted || lightLayer.cur;
    return c ? lanePmax * Math.abs(view.scale - c.scaleB) : Infinity;
  }
  /** Signed far-corner error of the current slot, px (+ = the layer is behind the drift). */
  function lightsErrPx() {
    var c = lightLayer.blitted || lightLayer.cur;
    return c ? lanePmax * (view.scale - c.scaleB) : NaN;
  }
  /** Does the current slot describe THIS frame's layout? (the enforced bound) */
  function slotHolds(cur, cw, ch) {
    if (!cur) return false;
    if (cur.cw !== cw || cur.ch !== ch) return false;
    if (cur.vx !== view.x || cur.vy !== view.y) return false;
    return lanePmax * Math.abs(view.scale - cur.scaleB) < LIGHTS_LAG_PX;
  }

  function buildSurface(cw, ch) {
    var off = lightsSrc === 'offscreen' || lightsSrc === 'offbitmap';
    var want = (lightsSrc === 'canvas' || lightsSrc === 'offscreen') ? 2 : 1;   /* the canvas kinds blit the surface itself */
    var pool = lightLayer.canvases;
    while (pool.length < want) {
      var cv = off ? new OffscreenCanvas(cw, ch) : document.createElement('canvas');
      if (!off) { cv.width = cw; cv.height = ch; }
      pool.push({ cv: cv, g: cv.getContext('2d') });
    }
    /* the surface not currently blitted */
    var pick = pool[0];
    if (lightLayer.cur && pool.length > 1 && pool[0].cv === lightLayer.cur.src) pick = pool[1];
    if (pick.cv.width !== cw || pick.cv.height !== ch) { pick.cv.width = cw; pick.cv.height = ch; }
    else pick.g.clearRect(0, 0, cw, ch);
    pick.g.imageSmoothingEnabled = true; pick.g.imageSmoothingQuality = 'high';   /* as draw() sets the screen ctx */
    return pick;
  }

  /** Start a build for the predicted completion layout. */
  function startBuild(cw, ch, why) {
    if (cw * ch > LIGHTS_LAYER_MAX_PX) { lightLayer.refused++; return; }
    var F = lightLayer.paintsLast[lightsSrc];
    var sC = view.scale + lightLayer.ds * F;
    var dir = lightLayer.ds > 0 ? 1 : lightLayer.ds < 0 ? -1 : 0;
    var scaleB = sC + dir * 0.5 * LIGHTS_LAG_PX / lanePmax;
    var o = originFor(sC, cw, ch);
    var t0 = typeof performance !== 'undefined' ? performance.now() : 0;
    var surf = buildSurface(cw, ch);
    var surfaceMs = (typeof performance !== 'undefined' ? performance.now() : 0) - t0;
    if (lightLayer.surfaceMs.length < 4096) lightLayer.surfaceMs.push(surfaceMs);
    lightLayer.build = { cv: surf.cv, g: surf.g, k: 0, slices: 0, cpuMs: 0,
      startAt: t0, startFrame: lightLayer.frame,
      rec: { scaleB: scaleB, vx: o[0], vy: o[1], cw: cw, ch: ch, n: 0 }, pending: false };
    lightLayer.builds++;
    if (why === 'scale') lightLayer.startedByScale++; else if (why === 'move') lightLayer.startedByMove++; else lightLayer.startedFirst++;
    if (lightLayer.buildAt.length < 4096) lightLayer.buildAt.push(lightLayer.build.startAt);
  }

  /** One slice: draw lights until the CPU budget is spent or the layer is complete. Returns true when complete. */
  function buildSlice() {
    var b = lightLayer.build, g = b.g, rec = b.rec;
    var now = typeof performance !== 'undefined' ? performance.now() : 0;
    var t0 = b.slices ? now : b.startAt;   /* first slice pays for surface allocation/clear too */
    var k = b.k, n = lanes.length;
    while (k < n && now - t0 < LIGHTS_SLICE_MS) {
      var i = lanes[k], j = lanes[k + 1];
      var s = cellSize(i, j);
      var sp = pathLightSprite(Math.max(1.2, Math.min(s[0], s[1]) * 0.105));
      if (!sp || !sp.img) { lightLayer.build = null; return false; }   /* a sprite still importing: abort (S32 all-in-or-all-out) */
      g.drawImage(sp.img, rec.vx + laneP[k] * rec.scaleB - sp.R, rec.vy + laneP[k + 1] * rec.scaleB - sp.R);
      k += 2;
      if ((k & 7) === 0) { now = typeof performance !== 'undefined' ? performance.now() : 0; if (now - t0 >= LIGHTS_SLICE_MS) break; }
    }
    now = typeof performance !== 'undefined' ? performance.now() : 0;
    b.k = k; b.slices++; b.cpuMs += now - t0; lightLayer.slices++;
    if (lightLayer.sliceMs.length < 8192) { lightLayer.sliceMs.push(now - t0); lightLayer.sliceAt.push(t0); }
    if (k < n) return false;
    /* complete: hand off */
    rec.n = n >> 1;
    lightLayer.completes++; lightLayer.slicesLast = b.slices;
    if (lightLayer.buildMs.length < 4096) lightLayer.buildMs.push(b.cpuMs);
    if (lightLayer.slicesPerBuild.length < 4096) lightLayer.slicesPerBuild.push(b.slices);
    b.pending = true;
    if (lightsSrc === 'bitmap') {
      createImageBitmap(b.cv).then(function (bm) {
        if (lightLayer.build !== b) { bm.close(); return; }
        /* Adopt against the next paint's layout; frame-startFrame then measures first-blit latency. */
        b.source = bm; b.adoptAtFrame = lightLayer.frame + 1;
      }, function () { if (lightLayer.build === b) lightLayer.build = null; });
    } else if (lightsSrc === 'offbitmap') {
      b.source = b.cv.transferToImageBitmap(); b.adoptAtFrame = lightLayer.frame + 1;
    } else {
      b.source = b.cv; b.adoptAtFrame = lightLayer.frame + 1;
    }
    return true;
  }

  function adopt(b, source) {
    if (lightLayer.build !== b) { if (source && source.close && source !== b.cv) source.close(); return; }
    /* Only ImageBitmaps are independent of the build pool. A canvas fallback needs THREE surfaces. */
    if (lightLayer.old) lightLayer.old.src.close();
    lightLayer.old = (lightsSrc === 'bitmap' || lightsSrc === 'offbitmap') ? lightLayer.cur : null;
    lightLayer.cur = { src: source, scaleB: b.rec.scaleB, vx: b.rec.vx, vy: b.rec.vy, cw: b.rec.cw, ch: b.rec.ch, n: b.rec.n, held: false };
    lightLayer.paintsLast[lightsSrc] = lightLayer.frame - b.startFrame;
    lightLayer.adopted++;
    lightLayer.bmpFrame = b.adoptAtFrame !== undefined ? lightLayer.frame - 1 : lightLayer.frame;
    if (lightLayer.bmpAt.length < 4096) lightLayer.bmpAt.push(typeof performance !== 'undefined' ? performance.now() : 0);
    lightLayer.build = null;
  }

  /** The lights: one blit of the current slot while it holds (drift live only); a build slice on the side;
   *  the direct path -- HEAD's lights -- whenever the drift is not live or no slot holds. */
  function drawPathLights(ctx) {
    var i, j, xy, s;
    // r4a: a punch frame is off the drift curve: direct path
    if (punchLive()) { lightLayer.lastScale = 0; lightLayer.ds = 0; }
    else if (lightsMode === 'layer' && driftIsLive && !CAM.on && spritesPossible() && ctx.canvas && (HAS_BITMAP || lightsSrc === 'canvas' || HAS_OFFSCREEN)) {
      laneTable();
      var cw = ctx.canvas.width, ch = ctx.canvas.height;
      var slopeKnown = lightLayer.lastScale !== 0;
      lightLayer.ds = slopeKnown ? view.scale - lightLayer.lastScale : 0;
      lightLayer.lastScale = view.scale;
      lightLayer.blitted = null;
      lightLayer.frame++;
      var b = lightLayer.build;
      /* all completed sources adopt at the next paint's top, before either slot is tested */
      if (b && b.pending && b.adoptAtFrame !== undefined && lightLayer.frame >= b.adoptAtFrame) { adopt(b, b.source); b = null; }
      /* A reset's first live frame establishes scale only; its ds is unknown, not a drift jump. */
      if (slopeKnown && !lightLayer.build) {
        var F = lightLayer.paintsLast[lightsSrc], sC = view.scale + lightLayer.ds * F, o = originFor(sC, cw, ch), cur = lightLayer.cur;
        if (!cur) startBuild(cw, ch, 'first');
        else if (cur.cw !== cw || cur.ch !== ch || o[0] !== cur.vx || o[1] !== cur.vy) startBuild(cw, ch, 'move');
        else if (lanePmax * Math.abs(sC - cur.scaleB) >= 0.98 * LIGHTS_LAG_PX) startBuild(cw, ch, 'scale');
      }
      /* One slice per paint, INCLUDING the start paint; adoption latency is measured separately. */
      if (lightLayer.build && !lightLayer.build.pending) buildSlice();
      var slot = slotHolds(lightLayer.cur, cw, ch) ? lightLayer.cur : slotHolds(lightLayer.old, cw, ch) ? lightLayer.old : null;
      if (slot) {
        if (slot === lightLayer.cur) {
          if (lightLayer.bmpFrame === lightLayer.frame) lightLayer.uploadInFrame++;
          if (!slot.held) {
            slot.held = true;
            if (lightLayer.errAtSwap.length < 4096) lightLayer.errAtSwap.push(lanePmax * (view.scale - slot.scaleB));
          }
          if (lightLayer.old) { lightLayer.old.src.close(); lightLayer.old = null; }
        } else lightLayer.fallbackBlits++;
        ctx.drawImage(slot.src, 0, 0);
        lightLayer.blitted = slot;
        lightLayer.blits++;
        return;
      }
      lightLayer.directWhileDrift++;
      if (lightLayer.directAt.length < 4096) lightLayer.directAt.push(typeof performance !== 'undefined' ? performance.now() : 0);
    }
    lightLayer.direct++;
    for (j = 0; j < MOVE.rows; j++) for (i = 0; i < MOVE.cols; i++) {
      if (!laneAt(i, j)) continue;
      xy = cellToScreen(i, j);
      s = cellSize(i, j);
      pathLight(ctx, xy[0], xy[1], Math.min(s[0], s[1]));
    }
  }

  /* r3a · PICKUP / RE-LIGHT / FLARE. `marksFx` is the play layer's paint-only stamp set (xlplay `fx`):
   * pick[idx] eaten-at, lightAt board-refilled-at, flare [col,row,at] power pellet; all on its clock.
   * An eaten pellet swells 1 -> FX_PICK_GROW and fades over FX_PICK_MS; a refilled board lights its
   * pellets in cell order (row-major, no randomness); a power pellet sends one ring of light through the
   * path lights around it. Reduced motion: plain fades, no swell, no ring. Value-blind (RG-C5). */
  var marksFx = null;
  var FX_PICK_MS = 110, FX_PICK_GROW = 0.4, FX_LIGHT_MS = 220, FX_LIGHT_FADE = 50, FX_LIGHT_START = 70;
  var FX_FLARE_MS = 360, FX_FLARE_R = 6, FX_FLARE_W = 1.2;
  function setMarksFx(o) { marksFx = o; }
  function easeOut(u) { return 1 - (1 - u) * (1 - u) * (1 - u); }
  function pelletFx(ctx, x, y, size, power, i, j, t, k, a, hole) {
    if (a <= 0.004) return;
    var cy = y - pelletRise(i, j, size, t);
    ctx.save();
    ctx.globalAlpha *= a;
    // hole > 0: the eaten dot leaves as a RING; its centre is board from the eat on (the dot is gone)
    if (hole > 0) { ctx.beginPath(); ctx.rect(x - size, cy - size, 2 * size, 2 * size); ctx.arc(x, cy, hole, 0, 6.2832, true); ctx.clip('evenodd'); }
    if (k !== 1) { ctx.translate(x, cy); ctx.scale(k, k); ctx.translate(-x, -cy); }
    pellet(ctx, x, y, size, power, i, j, t);
    ctx.restore();
  }
  function drawFlare(ctx, now, rm) {
    var f = marksFx && marksFx.flare, age = f ? now - f[2] : -1;
    if (!(age >= 0 && age < FX_FLARE_MS)) return;
    var u = age / FX_FLARE_MS, front = FX_FLARE_R * easeOut(Math.min(1, age / (FX_FLARE_MS * 0.8)));
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (var j = Math.max(0, f[1] - FX_FLARE_R); j <= Math.min(MOVE.rows - 1, f[1] + FX_FLARE_R); j++) {
      for (var i = Math.max(0, f[0] - FX_FLARE_R); i <= Math.min(MOVE.cols - 1, f[0] + FX_FLARE_R); i++) {
        if (!laneAt(i, j)) continue;
        var d = Math.sqrt((i - f[0]) * (i - f[0]) + (j - f[1]) * (j - f[1]));
        if (d > FX_FLARE_R) continue;
        var e = rm ? (d <= 3 ? 1 : 0) : Math.exp(-(d - front) * (d - front) / FX_FLARE_W);
        var a = 0.9 * (1 - u) * (1 - u) * e;
        if (a < 0.02) continue;
        var xy = cellToScreen(i, j), s = cellSize(i, j);
        ctx.globalAlpha = a;
        pathLight(ctx, xy[0], xy[1], Math.min(s[0], s[1]));
      }
    }
    ctx.restore();
  }

  /** Lights first, then every pellet on top of them. */
  function drawBoardMarks(ctx, t, eaten) {
    var i, j, xy, s;
    warmSprites();
    var F = marksFx;
    ctx.save(); ctx.globalAlpha *= 1 - (F && F.dimPath || 0); drawPathLights(ctx); ctx.restore();   // r4a dim
    var now = F ? F.clock() : 0, rm = F ? !!F.rm : false;
    var lt = F ? now - F.lightAt : -1, lighting = lt >= 0 && lt < FX_LIGHT_MS, N = MOVE.cols * MOVE.rows;
    if (F) drawFlare(ctx, now, rm);
    for (j = 0; j < MOVE.rows; j++) for (i = 0; i < MOVE.cols; i++) {
      var d = pelletAt(i, j);
      if (d !== 'o' && d !== 'O') continue;
      var idx = j * MOVE.cols + i;
      if (eaten && eaten[idx]) {
        var pa = F ? now - F.pick[idx] : -1;
        if (!(pa >= 0 && pa < FX_PICK_MS)) continue;
        var pu = pa / FX_PICK_MS;
        xy = cellToScreen(i, j); s = cellSize(i, j);
        var pk = rm ? 1 : 1 + FX_PICK_GROW * easeOut(pu), ps = Math.min(s[0], s[1]);
        pelletFx(ctx, xy[0], xy[1], ps, d === 'O', i, j, t, pk, 1 - pu * pu * (3 - 2 * pu), Math.max(2.6, (d === 'O' ? 0.30 : 0.14) * ps * pk * (0.55 + 0.35 * pu)));
        continue;
      }
      xy = cellToScreen(i, j);
      s = cellSize(i, j);
      pellet(ctx, xy[0], xy[1], Math.min(s[0], s[1]), d === 'O', i, j, t);
      // re-light = an additive glint sweeping in cell order ON TOP of the full pellet: never hides one
      if (lighting && !rm) {
        var w = (lt - FX_LIGHT_START - (FX_LIGHT_MS - FX_LIGHT_START - FX_LIGHT_FADE) * idx / N) / FX_LIGHT_FADE;
        if (w > 0 && w < 1) {
          var bw = Math.sin(Math.PI * w);
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          pelletFx(ctx, xy[0], xy[1], Math.min(s[0], s[1]), d === 'O', i, j, t, 1 + 0.25 * bw, 0.55 * bw, 0);
          ctx.restore();
        }
      }
    }
  }

  function draw(ctx, cw, ch, opts) {
    opts = opts || {};
    var t = opts.t || 0;
    layout(cw, ch);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = BEZEL;
    ctx.fillRect(0, 0, cw, ch);
    if (plateReady) {
      if (marksFx && marksFx.warm) marksFx.warm(ctx);   // r3a: under the opaque plate (xlplay WARM)
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(plate, 0, 0, PLATE_W, PLATE_H, view.x, view.y, view.w, view.h);
      if (opts.breath !== false) drawLavaBreath(ctx, t);
      if (opts.lanterns !== false) drawLanternBreath(ctx, t);
    }
    if (opts.marks !== false) drawBoardMarks(ctx, t, opts.eaten);
    if (opts.grid) drawGrid(ctx, opts.gridLava !== false);
    ctx.restore();
  }

  /* THE LAVA BREATHES (S32 E5, docs/ALIVENESS-MARIO-PARTY.md #7: the world answers). ONE warm light on the
   * lava cells of Tim's LAVA grid, a slow sine on the board's drift clock — the Swoobz motion philosophy's
   * allowed ambient: one named light breathing, no particles. Constants only; the phase is the same for
   * every cell so the pools breathe as one body, and it is indexed by nothing that pays. Drawn once per
   * frame as additive quads over the plate; on the gate's pinned clock the alpha is a constant, so the
   * board's ink counts see the same picture every frame. */
  var LAVA_BREATH_PERIOD_MS = 4200;
  var LAVA_BREATH_MIN = 0.03, LAVA_BREATH_MAX = 0.11;
  var LAVA_BREATH_RGB = '255,110,40';
  var lavaQuads = null;
  function lavaBreathAlpha(t) {
    var k = 0.5 - 0.5 * Math.cos((t % LAVA_BREATH_PERIOD_MS) / LAVA_BREATH_PERIOD_MS * 6.2832);
    return LAVA_BREATH_MIN + (LAVA_BREATH_MAX - LAVA_BREATH_MIN) * k;
  }
  function drawLavaBreath(ctx, t) {
    if (!lavaQuads) {
      lavaQuads = [];
      for (var r = 0; r < LAVA.rows; r++) for (var c = 0; c < LAVA.cols; c++) {
        if (MAP.grid_rows[r].charAt(c) !== '0') continue;
        lavaQuads.push([c, r]);
      }
    }
    var lu = function (cc, rr) { return unitToCanvas(cc / LAVA.cols, rr / LAVA.rows); };
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = 'rgba(' + LAVA_BREATH_RGB + ',' + lavaBreathAlpha(t).toFixed(3) + ')';
    ctx.beginPath();
    for (var i = 0; i < lavaQuads.length; i++) {
      var q = lavaQuads[i], p0 = lu(q[0], q[1]), p1 = lu(q[0] + 1, q[1]), p2 = lu(q[0] + 1, q[1] + 1), p3 = lu(q[0], q[1] + 1);
      ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.lineTo(p2[0], p2[1]); ctx.lineTo(p3[0], p3[1]); ctx.closePath();
    }
    ctx.fill();
    ctx.restore();
  }

  /* ── THE LANTERNS BREATHE ────────────────────────────────────────────────
   * S38c item 1. Tim, 2026-09-08, verbatim: "1 lantern flicker as one named layer, fixed
   * phase per lantern, stencil positions from the plate first" (HANDOFF SESSION 38b), off
   * the brief's §4 row "lantern flicker +-10 % own seed".
   *
   * WHAT A LANTERN IS HERE. The board is a PAINTING. There is no lantern object in the
   * engine and there never will be — the light on the cavern rim is the emissive mushroom
   * caps the artist painted into characterpacman/board-plate-XL.png. So their positions are
   * STENCILLED OUT OF THE PLATE ONCE, by tools/stencil-lanterns.py, and frozen: the table
   * below is that tool's output, characterpacman/lanterns-xl.json, transcribed. Re-run the
   * tool if the plate changes and re-paste; the JSON carries the plate's sha1
   * (58b28d7a...) so a mismatch is checkable, and the tool prints the block.
   *
   * WHY IT IS FROZEN AND NOT DETECTED. The play gate's 13k assertion compares the drawn
   * PIXELS of a fake Buster and a real one and demands they are byte-identical. Anything
   * this layer drew that depended on a decode, a load order, a seed, a wager, an outcome or
   * where the player is standing would put a difference into those bytes. So: nothing here
   * reads state. The alpha of lantern i is a pure function of the board's own drift clock
   * `t` and of two constants (its frozen phase, and the period pair). On the gate's pinned
   * clock — window.pinDrift(0) — every alpha is a constant, so two runs draw one picture.
   *
   * AND WHY THE GATES CANNOT SEE IT AT ALL. The stencil's rule 2 keeps a lantern OUTSIDE
   * the traced floor quad (CORNERS, dilated 24 px). The thief (1a), the warden (1c), the
   * rope (1b/7a-7c), the pellets (3b/4a) and the appendix square all stand INSIDE it. The
   * nearest lantern's glow, at spread 1.9, stops well short of the quad edge, so no ink the
   * play gate counts moves by one unit. That is a property of the DATA, not of a promise:
   * re-running the stencil can only ever produce points outside the quad.
   *
   * THE PERIODS ARE THE BOARD'S OWN. `t` handed to draw() is the page's drift clock, and
   * that clock WRAPS at MAP.pellet_render.drift_period_ms = 2600 (boardxl.html:277). A
   * period that does not divide 2600 gets a jump at the wrap — the lava breath's 4200 ms has
   * one and always has. The lanterns do not: the fundamental IS 2600 and the second voice is
   * its 1300 ms overtone, so the pair is seamless across the wrap. Two voices at different
   * per-lantern phases is what keeps a lantern from reading as a metronome.
   *
   * ONE PRE-BAKED SPRITE PER RADIUS CLASS, blitted — never a gradient built per frame, and
   * never a CANVAS blitted onto the board's context (that shifts the whole context's
   * rasterisation and turns 13k red; see the marks-layer note above, and xlplay.js:1894).
   * The canvas is exported to a PNG and the IMAGE is what lands on the board. The layer
   * draws nothing until every class is back, so no frame catches it half-in.
   *
   * prefers-reduced-motion draws the MEAN, not nothing: the world keeps its light, it just
   * stops moving. (Mirrors js/xlmobile.js:81.) */
  var LANTERN_BREATH_PERIOD_MS = 2600;      /* == the board's drift period: seamless at the wrap */
  var LANTERN_BREATH_OVERTONE_MS = 1300;    /* its second harmonic — the voice that breaks the metronome */
  var LANTERN_BREATH_MIX = 0.62;            /* share of the swing the fundamental owns */
  var LANTERN_BREATH_MIN = 0.05, LANTERN_BREATH_MAX = 0.15;   /* additive alpha; mean 0.10 */
  var LANTERN_OVERTONE_PHASE_MUL = 1.618034;  /* the overtone's phase is the fundamental's turned by
                                                 phi, so the two voices never line up across the set */
  var LANTERN_GLOW_SPREAD = 1.9;            /* sprite radius / cap radius -- BAKED INTO L.g by
                                               tools/stencil-lanterns.py, kept here as the record
                                               of what that tool used */
  var LANTERN_BREATH_RGB = '255,110,40';    /* the lava family — the same warm as LAVA_BREATH_RGB */

  /* tools/stencil-lanterns.py -> characterpacman/lanterns-xl.json, count 21,
   * plate sha1 58b28d7ac875f258762266427a230b24d419e50a. x,y,r in PLATE pixels;
   * p = frac(index * phi), the fixed phase, so no two neighbours flicker together. r is the
   * painted cap; g is the DRAWN GLOW RADIUS, r * LANTERN_GLOW_SPREAD already CLAMPED by the tool
   * so the disc stops 6 px short of the floor quad (2 of 21 are clamped -- the top-left cluster
   * grows right above the board's edge). That clamp is why _qa-lanterns.mjs L3 can assert the
   * play gate cannot see this layer as a fact about the data rather than a hope. */
  var LANTERNS = [
    {x: 752,y: 108,r:15,g:28,p:0.000000}, {x: 722,y: 124,r:25,g:36,p:0.618034}, {x: 758,y: 130,r:19,g:31,p:0.236068},
    {x:2376,y: 158,r:13,g:25,p:0.854102}, {x:2313,y: 222,r:11,g:21,p:0.472136}, {x:2372,y: 229,r:41,g:78,p:0.090170},
    {x: 365,y: 411,r:21,g:40,p:0.708204}, {x: 335,y: 422,r:31,g:59,p:0.326238}, {x:2574,y: 684,r:23,g:44,p:0.944272},
    {x:2563,y: 724,r:23,g:44,p:0.562306}, {x:2578,y: 796,r:13,g:25,p:0.180340}, {x:2604,y: 835,r:41,g:78,p:0.798374},
    {x:2641,y: 857,r:41,g:78,p:0.416408}, {x:2670,y: 858,r:13,g:25,p:0.034442}, {x:2652,y: 888,r:27,g:51,p:0.652476},
    {x:  84,y:1010,r:11,g:21,p:0.270510}, {x:  60,y:1038,r:27,g:51,p:0.888544}, {x:  58,y:1079,r:27,g:51,p:0.506578},
    {x:  28,y:1123,r:13,g:25,p:0.124612}, {x:  62,y:1129,r:41,g:78,p:0.742646}, {x:  31,y:1158,r:15,g:28,p:0.360680}
  ];

  var lanternCache = {}, lanternClasses = null, lanternWarmedFor = null;

  /* CACHED, and that is not a micro-optimisation. This predicate is asked once per LANTERN per
   * frame (21x) and once per layout() (S38c item 5), and window.matchMedia() allocates a fresh
   * MediaQueryList on every call. The answer changes only when the OS setting changes, so it is
   * read once and kept current by the query's own change event; a browser too old for either
   * listener form simply keeps the boot-time answer. */
  var reducedMotionCache = null;
  function prefersReducedMotion() {
    if (reducedMotionCache === null) {
      var w = typeof window !== 'undefined' ? window : null;
      var mq = (w && w.matchMedia) ? w.matchMedia('(prefers-reduced-motion: reduce)') : null;
      reducedMotionCache = !!(mq && mq.matches);
      if (mq && mq.addEventListener) mq.addEventListener('change', function (e) { reducedMotionCache = !!e.matches; });
      else if (mq && mq.addListener) mq.addListener(function (e) { reducedMotionCache = !!e.matches; });
    }
    return reducedMotionCache;
  }

  /** The alpha of ONE lantern: two cosines of the board clock and its frozen phase. Nothing else. */
  function lanternAlpha(t, phase) {
    if (prefersReducedMotion()) return (LANTERN_BREATH_MIN + LANTERN_BREATH_MAX) / 2;
    var a = 0.5 - 0.5 * Math.cos((t / LANTERN_BREATH_PERIOD_MS + phase) * 6.2832);
    var b = 0.5 - 0.5 * Math.cos((t / LANTERN_BREATH_OVERTONE_MS + phase * LANTERN_OVERTONE_PHASE_MUL) * 6.2832);
    var k = LANTERN_BREATH_MIX * a + (1 - LANTERN_BREATH_MIX) * b;
    return LANTERN_BREATH_MIN + (LANTERN_BREATH_MAX - LANTERN_BREATH_MIN) * k;
  }

  /** One warm glow, per half-pixel radius class, exported and re-imported as an Image. */
  function lanternSprite(R) {
    var q = Math.round(R * 2) / 2, hit = lanternCache[q];
    if (hit) return hit;
    if (!spritesPossible()) return null;
    var rr = Math.ceil(q) + 1;
    var cv = document.createElement('canvas'); cv.width = cv.height = 2 * rr;
    var g2 = cv.getContext('2d');
    var g = g2.createRadialGradient(rr, rr, 0, rr, rr, q);
    /* The stops are weighted toward the CAP, not spread over the whole disc: the light has to
     * land on the lantern the player is looking at, and the outer half is only the falloff that
     * keeps it from reading as a hard circle. A flat gradient spent most of the alpha on stone. */
    g.addColorStop(0.00, 'rgba(' + LANTERN_BREATH_RGB + ',1)');
    g.addColorStop(0.22, 'rgba(' + LANTERN_BREATH_RGB + ',0.58)');
    g.addColorStop(0.55, 'rgba(' + LANTERN_BREATH_RGB + ',0.14)');
    g.addColorStop(1.00, 'rgba(' + LANTERN_BREATH_RGB + ',0)');
    g2.fillStyle = g;
    g2.beginPath(); g2.arc(rr, rr, q, 0, 6.2832); g2.fill();
    hit = { img: null, R: rr }; lanternCache[q] = hit;
    spritePending += 1; exportSprite(cv, hit);
    return hit;
  }

  /* Every class the board can ask for, the moment the layout is known — the same law as
   * warmSprites(): nothing is built mid-frame, and the layer is all-in or all-out. */
  function warmLanterns() {
    var sig = view.baseW + 'x' + view.baseH;   /* S38c: the DRIFT-FREE size (see CAM_DRIFT) */
    if (!view.w || lanternWarmedFor === sig) return;
    lanternWarmedFor = sig;
    lanternClasses = [];
    var scale = view.baseW / PLATE_W;       /* same drift-free geometry that owns `sig` above */
    for (var i = 0; i < LANTERNS.length; i++) {
      var R = LANTERNS[i].g * scale;
      lanternClasses.push(R < 1 ? null : lanternSprite(R));
    }
  }

  function lanternsReady() {
    if (!lanternClasses) return false;
    for (var i = 0; i < lanternClasses.length; i++) {
      var c = lanternClasses[i];
      if (c && !c.img) return false;
    }
    return true;
  }

  function drawLanternBreath(ctx, t) {
    warmLanterns();
    if (!lanternsReady()) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    var lk = 1 - (marksFx && marksFx.dimLantern || 0);   // r4a
    for (var i = 0; i < LANTERNS.length; i++) {
      var c = lanternClasses[i];
      if (!c) continue;
      var L = LANTERNS[i];
      ctx.globalAlpha = lanternAlpha(t, L.p) * lk;
      ctx.drawImage(c.img, view.x + L.x * view.scale - c.R, view.y + L.y * view.scale - c.R);
    }
    ctx.restore();
  }

  /** Diagnostic: Tim's LAVA grid projected onto the picture. */
  function drawGrid(ctx, showLava) {
    var c, r, a, b;
    var lu = function (cc, rr) { return unitToCanvas(cc / LAVA.cols, rr / LAVA.rows); };
    if (showLava) {
      ctx.fillStyle = 'rgba(255,40,200,0.34)';
      for (r = 0; r < LAVA.rows; r++) for (c = 0; c < LAVA.cols; c++) {
        if (MAP.grid_rows[r].charAt(c) !== '0') continue;
        ctx.beginPath();
        var q = [lu(c, r), lu(c + 1, r), lu(c + 1, r + 1), lu(c, r + 1)];
        ctx.moveTo(q[0][0], q[0][1]);
        for (var i = 1; i < 4; i++) ctx.lineTo(q[i][0], q[i][1]);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(60,255,255,0.62)';
    ctx.beginPath();
    for (r = 0; r <= LAVA.rows; r++) {
      a = lu(0, r); ctx.moveTo(a[0], a[1]);
      for (c = 1; c <= LAVA.cols; c++) { b = lu(c, r); ctx.lineTo(b[0], b[1]); }
    }
    for (c = 0; c <= LAVA.cols; c++) {
      a = lu(c, 0); ctx.moveTo(a[0], a[1]);
      for (r = 1; r <= LAVA.rows; r++) { b = lu(c, r); ctx.lineTo(b[0], b[1]); }
    }
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(60,255,255,1)';
    ctx.beginPath();
    var e = [lu(0, 0), lu(LAVA.cols, 0), lu(LAVA.cols, LAVA.rows), lu(0, LAVA.rows)];
    ctx.moveTo(e[0][0], e[0][1]);
    for (var j = 1; j < 4; j++) ctx.lineTo(e[j][0], e[j][1]);
    ctx.closePath();
    ctx.stroke();
  }

  root.SwoobahBoardXL = {
    PLATE_SRC: PLATE_SRC, PLATE_W: PLATE_W, PLATE_H: PLATE_H,
    CORNERS: CORNERS, MAP: MAP, MOVE: MOVE, LAVA: LAVA,
    counts: MAP.counts, hash: MAP.hash,
    load: load, draw: draw, drawGrid: drawGrid, drawBoardMarks: drawBoardMarks, setMarksFx: setMarksFx,
    layout: layout, view: view, camera: camera,
    /* S38c item 5 . the camera's own unwrapped clock and its schedule. camClock(0) is what
     * window.pinDrift(0) calls, and it is what makes every gate see the un-drifted board. */
    camClock: camClock,
    camDriftZoom: camDriftZoom,
    camPunch: camPunch, __punchAlways: function (v) { punchAlways = !!v; },   /* __punchAlways: test seam for the QA harnesses (vrun 'punch', integrity probe); the game never calls it */
    CAM_DRIFT_DEPTH: CAM_DRIFT_DEPTH, CAM_DRIFT_PERIOD_MS: CAM_DRIFT_PERIOD_MS,
    /* S45 round 3 — the path-light layer's instrument seam (read-only counters + the A/B switch).
     * __lightsLayer() = {mode, builds, blits, direct, refused, scaleB, pmax, w, h, n, lagPx,
     * buildMs[], buildAt[]}; __lightsMode('layer'|'direct') switches the path at runtime for
     * the drift instrument (tools/s45/_visual-diff.mjs); `?lights=direct` sets it at load. */
    LIGHTS_LAG_PX: LIGHTS_LAG_PX,
    __lightsLayer: function () {
      var L = lightLayer, c = L.blitted || L.cur;
      return { mode: lightsMode, src: lightsSrc, driftLive: driftIsLive, camOn: CAM.on, valid: !!c, building: !!L.build, pending: !!(L.build && L.build.pending),
        builds: L.builds, completes: L.completes, bitmaps: L.adopted, blits: L.blits, direct: L.direct, directWhileDrift: L.directWhileDrift,
        uploadInFrame: L.uploadInFrame, refused: L.refused, slicesTotal: L.slices, slicesLast: L.slicesLast,
        paintsLast: { bitmap: L.paintsLast.bitmap, offbitmap: L.paintsLast.offbitmap, canvas: L.paintsLast.canvas, offscreen: L.paintsLast.offscreen },
        surfaceMs: L.surfaceMs.slice(), fallbackBlits: L.fallbackBlits,
        startedByScale: L.startedByScale, startedByMove: L.startedByMove, startedFirst: L.startedFirst,
        rebuiltByScale: L.startedByScale, rebuiltByMove: L.startedByMove, dir: L.ds > 0 ? 1 : L.ds < 0 ? -1 : 0, dsPerFrame: L.ds,
        scaleB: c ? c.scaleB : 0, scale: view.scale, pmax: lanePmax, w: c ? c.cw : 0, h: c ? c.ch : 0, n: c ? c.n : 0,
        lagPx: lightsLagPx(), errPx: lightsErrPx(),
        buildMs: L.buildMs.slice(), buildAt: L.buildAt.slice(), sliceMs: L.sliceMs.slice(), sliceAt: L.sliceAt.slice(),
        slicesPerBuild: L.slicesPerBuild.slice(), bmpAt: L.bmpAt.slice(), directAt: L.directAt.slice(), errAtSwap: L.errAtSwap.slice() };
    },
    /* S45 round 4: the page's seam -- boardxl.html tick()/sync() say whether the drift is live; default false
     * = direct path (HEAD's lights) for every harness that never says so. */
    driftLive: driftLive,
    __lightsMode: function (m) { if (m === 'layer' || m === 'direct') lightsMode = m; return lightsMode; },
    unitToCanvas: unitToCanvas, moveToCanvas: moveToCanvas,
    cellToScreen: cellToScreen, screenToCell: screenToCell, cellSize: cellSize,
    isWalkable: isWalkable, laneAt: laneAt, pelletAt: pelletAt,
    ready: function () { return plateReady; },
    /* S38c item 1 — the lantern layer, for the QC harness. `LANTERNS` is data (the frozen
     * stencil) and `lanternAlpha` is the pure clock function; neither can be handed state. */
    LANTERNS: LANTERNS, lanternAlpha: lanternAlpha, lanternsReady: lanternsReady,
    LANTERN_BREATH_PERIOD_MS: LANTERN_BREATH_PERIOD_MS,
    LANTERN_BREATH_MIN: LANTERN_BREATH_MIN, LANTERN_BREATH_MAX: LANTERN_BREATH_MAX,
    /* S32: the gate waits for the sprites, or a dot flips disc->sprite mid-count -- and since the
     * S32 perf pass that also means every cached marks sprite is built AND back in as an Image. */
    pelletsReady: function () {
      return PELLET_ART.dot.ready && PELLET_ART.power.ready &&
        (!spritesPossible() || (warmedFor !== null && spritePending === 0));
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
/* LOAD WEIGHT r1 (2026-11-13) . THE IMAGE TIER SWITCH.  r2 (2026-11-14, owner ruling "10 MB"): `ship` IS THE DEFAULT.
 * `ship` is one full-resolution tier with its quality allocated per asset (output/loadweight-20261113/r2/ship-alloc.tsv,
 * encoder r2/tools/lw2encode.py): the page downloads <= 10 MiB on boardxl.html and on boardxl.html?env=new.
 *   no `img` parameter, or a value that is not a key of TIERS  -> DEFAULT_TIER (ship). This is the intended rule: an
 *        unknown, misspelt or hostile value never turns the tier off and never reaches a path; it gets the default
 *   `?img=png` (r3: any case, URL-decoded, trimmed: PNG, png%20, +png+)  -> `active` is false and every loader keeps
 *        its own `img.src = <png>` line: the same requests and the same pixels as before r1 (the original PNGs)
 *   `?img=webp90|webp80|webp70|sd90|sd80` (exact, as before)  -> the r1 tiers, unchanged
 * With a tier on, a loader hands its PNG path to setSrc(): the request goes to `<dir>/_img/<tier>/<name>.webp`, in the
 * PNG's OWN folder (so the env loader's assets/env-world/ rule still holds), and a WebP that is missing or does not
 * decode falls back to that file's PNG, never to a blank. Nothing from the URL reaches a path: the parameter is only
 * looked up in TIERS, the folder name is TIERS' own constant, and only plain relative paths ending in .png are mapped.
 * sd tiers are half resolution. The half-size image is redrawn at the PNG's own size (assets/_img/sd-dims.json,
 * written by the encoder) and handed back in the SAME Image element, so naturalWidth/Height and every source rect
 * the game uses stay as they were: layout untouched, and decoded memory equal to the PNG's. */
(function (root) {
  'use strict';
  var TIERS = {
    ship: { dir: 'ship', sd: false },
    webp90: { dir: 'webp90', sd: false }, webp80: { dir: 'webp80', sd: false }, webp70: { dir: 'webp70', sd: false },
    sd90: { dir: 'sd90', sd: true }, sd80: { dir: 'sd80', sd: true }
  };
  var DEFAULT_TIER = 'ship';
  var PNG_VALUE = 'png';                                /* the one value that turns the switch off */
  var DIMS_URL = 'assets/_img/sd-dims.json';
  var SEG = /^[A-Za-z0-9_\-][A-Za-z0-9_.\-]*$/;
  var search = (root.location && typeof root.location.search === 'string') ? root.location.search : '';
  var m = /[?&]img=([^&#]*)/.exec(search);
  var asked = m ? m[1] : null;
  var askedPng = false;                                 /* r3: `png` in any case, URL-decoded and trimmed; a value that does not decode is not png */
  if (asked !== null) { try { askedPng = decodeURIComponent(asked.replace(/\+/g, ' ')).trim().toLowerCase() === PNG_VALUE; } catch (e) { askedPng = false; } }
  var name = askedPng ? null
    : (asked !== null && Object.prototype.hasOwnProperty.call(TIERS, asked) ? asked : DEFAULT_TIER);
  var tier = name ? TIERS[name] : null;
  var stats = { tier: name, mapped: 0, webp: 0, sdScaled: 0, fallback: [] };

  /* the tier copy of one PNG path, or null (tier off, or not a plain relative .png path: then the PNG is loaded) */
  function tierUrl(src) {
    if (!tier || typeof src !== 'string' || !/\.png$/.test(src)) return null;
    var seg = src.split('/');
    for (var i = 0; i < seg.length; i++) if (!SEG.test(seg[i])) return null;
    var file = seg.pop();
    return seg.concat('_img', tier.dir, file.slice(0, -4) + '.webp').join('/');
  }

  var dims = null, dimsState = 0, dimsWait = [];      /* 0 not asked, 1 in flight, 2 in, 3 failed */
  function withDims(cb) {
    if (dimsState >= 2) { cb(dims); return; }
    dimsWait.push(cb);
    if (dimsState === 1) return;
    dimsState = 1;
    var done = function (d) {
      dims = d; dimsState = d ? 2 : 3;
      var w = dimsWait; dimsWait = [];
      for (var i = 0; i < w.length; i++) w[i](dims);
    };
    try {
      var x = new XMLHttpRequest();
      x.open('GET', DIMS_URL, true);
      x.onload = function () {
        var d = null;
        if (x.status >= 200 && x.status < 300) { try { d = JSON.parse(x.responseText); } catch (e) { d = null; } }
        done(d && typeof d === 'object' ? d : null);
      };
      x.onerror = function () { done(null); };
      x.send();
    } catch (e) { done(null); }
  }

  /* RGBA ImageData -> 32-bit BMP (BITMAPV4HEADER, BI_BITFIELDS with an alpha mask, top-down rows, pixels at byte 124) */
  function toBmp(id) {
    var W = id.width, H = id.height, n = W * H * 4, buf = new ArrayBuffer(124 + n), dv = new DataView(buf);
    dv.setUint16(0, 0x4d42, true); dv.setUint32(2, buf.byteLength, true); dv.setUint32(10, 124, true);
    dv.setUint32(14, 108, true); dv.setInt32(18, W, true); dv.setInt32(22, -H, true);
    dv.setUint16(26, 1, true); dv.setUint16(28, 32, true); dv.setUint32(30, 3, true); dv.setUint32(34, n, true);
    dv.setUint32(54, 0x00ff0000, true); dv.setUint32(58, 0x0000ff00, true); dv.setUint32(62, 0x000000ff, true); dv.setUint32(66, 0xff000000, true);
    dv.setUint32(70, 0x73524742, true);
    var s = new Uint32Array(id.data.buffer, id.data.byteOffset, W * H), d = new Uint32Array(buf, 124, W * H);
    for (var i = 0; i < s.length; i++) { var v = s[i]; d[i] = (v & 0xff00ff00) | ((v & 0xff) << 16) | ((v >>> 16) & 0xff); }
    return new root.Blob([buf], { type: 'image/bmp' });
  }

  /* the browser's own onload / onerror accessors (GlobalEventHandlers on HTMLElement.prototype); without them no tier */
  var NATIVE = (function () {
    var P = root.HTMLElement && root.HTMLElement.prototype;
    var l = P && Object.getOwnPropertyDescriptor(P, 'onload'), e = P && Object.getOwnPropertyDescriptor(P, 'onerror');
    return l && e && l.get && l.set && e.get && e.set ? { load: l, error: e } : null;
  })();

  /* in place of `im.src = src`: the loader's own onload/onerror are set first and fire exactly as for the PNG.
   * r3 (second opinion on r2): while the wrapper HOLDS the element, the element's real handlers are the wrapper's and
   * `im.onload` / `im.onerror` are an own get/set pair on `im` that reads and writes the loader's handlers, so a loader
   * that replaces a handler mid-flight is followed (its latest handler fires once, as on the PNG path) and is never
   * overwritten. The wrapper lets go of the element (release) on its own result, or the moment it sees that the
   * loader put its OWN src on the element (`src = ''` to cancel, or another file): from then on it does nothing -
   * no PNG, no counting, no call of its own; the event of the loader's own request goes to the loader's current
   * handler, exactly as on a plain element, and an sd decode still in flight is aborted. Every handler gets its Event.
   * r4: a second setSrc on the same element first tears down the wrapper still busy on it (helper aborted, blob URL
   * revoked, the loader's handlers back on the element), as a new src aborts a plain element's request; a torn-down
   * wrapper never writes src or calls a handler again. `removeAttribute('src')` is the loader's cancel on every path
   * (seen through an own `removeAttribute` while held: removing an absent src makes no event and no mutation). In the
   * sd wait before the wrapper's own src, a change of `src` (a MutationObserver, and the value at setSrc) is the
   * loader's own src; an event then without one is a request from before this setSrc: dropped, as a plain element
   * aborts it - unless setSrc was called inside that very event's dispatch, whose handler still runs on a plain one. */
  var OWNER = typeof root.WeakMap === 'function' ? new root.WeakMap() : null;   /* element -> release() of its live wrapper */
  function setSrc(im, src) {
    var prev = OWNER && OWNER.get(im);
    if (prev) prev();                                   /* r4: the earlier wrapper on this element lets go first */
    var t = tierUrl(src);
    if (!t || !NATIVE || !OWNER) { im.src = src; return; }
    stats.mapped += 1;
    var user = { load: im.onload, error: im.onerror };   /* the loader's handlers, kept current while the wrapper holds */
    var held = true, expect = null, half = null, blob = null, mo = null;  /* expect: the src the wrapper itself put on `im` (none yet: null) */
    var pre = im.getAttribute('src'), evAtStart = root.event;   /* r4: the element's src, and the event in dispatch, at setSrc */
    var mine = { load: function (ev) { onEvent('load', ev); }, error: function (ev) { onEvent('error', ev); } };
    var hand = function (k) {
      return { configurable: true, enumerable: true, get: function () { return user[k]; },
        set: function (v) { user[k] = typeof v === 'function' ? v : null; } };
    };
    function release() {                                /* the element is the loader's again; true if it was ours to hand back */
      if (!held) return false;
      held = false;
      if (OWNER.get(im) === release) OWNER.delete(im);
      if (mo) { mo.disconnect(); mo = null; }
      if (blob) { root.URL.revokeObjectURL(blob); blob = null; }
      if (half) { var h = half; half = null; h.onload = null; h.onerror = null; h.src = ''; }   /* an sd decode in flight: cancelled */
      delete im.removeAttribute;
      if (NATIVE.load.get.call(im) !== mine.load || NATIVE.error.get.call(im) !== mine.error) return false;   /* not ours any more */
      delete im.onload; delete im.onerror;
      NATIVE.load.set.call(im, user.load); NATIVE.error.set.call(im, user.error);
      return true;
    }
    function lost() { return im.getAttribute('src') !== pre || !!(mo && mo.takeRecords().length); }   /* sd wait: loader set a src */
    function fallback(why) {
      if (!release()) return;                           /* r4: logged only when it happens */
      stats.fallback.push(src + ' (' + why + ')');
      console.warn('SwoobahImgTier: ' + t + ' ' + why + '; loading ' + src);
      im.src = src;
    }
    function onEvent(k, ev) {
      if (!held) return;
      if (expect === null && !lost()) {                 /* sd wait, no src of the loader's: a request from before this setSrc */
        if (ev === evAtStart && user[k]) user[k].call(im, ev);
        return;
      }
      if (expect === null || im.getAttribute('src') !== expect) {
        if (release() && user[k]) user[k].call(im, ev);   /* the loader's own request (it cancelled or re-pointed): a plain element */
        return;
      }
      if (k === 'load') { stats.webp += 1; if (tier.sd) stats.sdScaled += 1; release(); if (user.load) user.load.call(im, ev); return; }
      fallback(tier.sd ? 'scaled copy did not decode' : 'did not load');
    }
    NATIVE.load.set.call(im, mine.load); NATIVE.error.set.call(im, mine.error);
    Object.defineProperty(im, 'onload', hand('load')); Object.defineProperty(im, 'onerror', hand('error'));
    Object.defineProperty(im, 'removeAttribute', { configurable: true, writable: true, value: function (n) {
      if (String(n).toLowerCase() === 'src') release();  /* r4: the loader's cancel; the element's own removal follows */
      return root.Element.prototype.removeAttribute.apply(this, arguments);
    } });
    OWNER.set(im, release);
    if (!tier.sd) { expect = t; im.src = t; return; }
    /* sd: the half-size file is decoded in a SEPARATE Image and the game's own element gets exactly one src, the
     * full-size copy. The game never sees a half-size or half-loaded state in its element (r1 4g run: buildLitSprites
     * reads a sibling sheet's naturalWidth outside that sheet's onload, and caught one mid-swap). */
    var hf = new root.Image();
    half = hf;
    if (root.MutationObserver) {
      mo = new root.MutationObserver(function () { if (held && expect === null) release(); });
      mo.observe(im, { attributes: true, attributeFilter: ['src'] });
    }
    hf.onload = function () {
      half = null;
      withDims(function (d) {
        if (!held || OWNER.get(im) !== release) return;  /* r4: only the wrapper that still owns the element writes */
        if (lost()) { release(); return; }              /* the loader set its own src meanwhile */
        var wh = d && Object.prototype.hasOwnProperty.call(d, src) ? d[src] : null;
        if (!wh || !(wh[0] > 0) || !(wh[1] > 0)) { fallback('has no size in ' + DIMS_URL); return; }
        var u;
        try {
          var c = root.document.createElement('canvas');
          c.width = wh[0]; c.height = wh[1];
          var g = c.getContext('2d', { willReadFrequently: true });
          g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
          g.drawImage(hf, 0, 0, wh[0], wh[1]);
          /* handed back as an uncompressed 32-bit BMP: same pixels as a canvas.toBlob PNG (measured 0 of 16.9 M
           * bytes apart on the plate) for a third of the cost, and synchronous, so it never waits for an idle slot */
          u = root.URL.createObjectURL(toBmp(g.getImageData(0, 0, wh[0], wh[1])));
        } catch (e) { fallback('could not be scaled up (' + (e && e.message) + ')'); return; }
        if (mo) { mo.disconnect(); mo = null; }         /* from here the wrapper's own src is `expect` */
        blob = u; expect = u; im.src = u;
      });
    };
    hf.onerror = function () {
      half = null;
      if (!held) return;
      if (lost()) { release(); return; }
      fallback('did not load');
    };
    hf.src = t;
  }

  if (tier && tier.sd) withDims(function () {});        /* ask for the size table at once, beside the first images */
  root.SwoobahImgTier = {
    active: !!tier, tier: name, tierUrl: tierUrl, setSrc: setSrc,
    stats: function () { return { tier: stats.tier, mapped: stats.mapped, webp: stats.webp, sdScaled: stats.sdScaled, fallback: stats.fallback.slice() }; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
