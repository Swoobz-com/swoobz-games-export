/* SWOOBAH MAN — THE XL BOARD. Clean slate, 2026-08-22.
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
 * The board is a PAINTED PLATE, not geometry. This module does three things:
 *   1  fits the plate into whatever canvas it is given (contain + letterbox),
 *   2  holds the plate->grid mapping as a homography over the board's four
 *      corners, expressed as FRACTIONS of the plate so it survives any scale,
 *   3  answers cellToScreen / screenToCell / isWalkable for whatever walks on
 *      it.
 *
 * ⚠ THE GRID IS PARKED AND OFF BY DEFAULT. See MAPPING below.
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
   * These are the human-verified outer edge of the walkable floor. They are
   * NOT in dispute; what IS in dispute is what lies inside them. */
  var CORNERS = {
    tl: [577 / PLATE_W, 164 / PLATE_H],
    tr: [2225 / PLATE_W, 192 / PLATE_H],
    br: [2612 / PLATE_W, 1431 / PLATE_H],
    bl: [149 / PLATE_W, 1419 / PLATE_H],
  };

  /* ── MAPPING: PARKED, AND HERE IS WHY ────────────────────────────────────
   * `characterpacman/mapspec-xl.json` is a clean 29x19 maze — 389 walkable
   * cells, 0 dead ends, fully connected, mirror symmetric, all four claims
   * re-derived and confirmed. It is also NOT THE MAZE THIS PLATE PAINTS.
   *
   * Measured by `_qa-xl-fit.mjs` against the bar pre-registered in
   * `output/boardxl/PREREG.md`, with the board's four corners free to move to
   * give the grid its best possible fit:
   *
   *     grid vs the plate's own colour   73.0%   (bar: 95%)
   *     grid vs Tim's traced pools       73.9%   (bar: 95%)
   *     lava recall                      25-40%  (bar: 90%)
   *     pools Tim outlined / in mapspec  21 / 32
   *
   * and the same measurement on a grid SHIFTED ONE CELL RIGHT scores 72.3%,
   * on a grid FLIPPED UPSIDE DOWN 70.6%. A map that beats being upside down by
   * two points is not a map of this picture.
   *
   * The ruler is not the problem: the identical pipeline scores the blueprint
   * mapspec was drawn from at 100.00%, 545 of 545, on its first guess and with
   * no fitting at all (`_qa-xl-poscontrol.mjs`).
   *
   * So GRID_READY stays false, `isWalkable` refuses to answer, and nothing
   * walks on this board until Tim decides which of the two is wrong. Turning
   * it on would give us a character that strolls over painted lava in four
   * places out of ten, and the movement code would not be at fault. */
  var GRID_READY = false;

  var SPEC = {
    cols: 29, rows: 19,
    tunnels: [{ row: 9, side: 'left' }, { row: 9, side: 'right' }],
    ghostHouse: { x: 13, y: 8, w: 3, h: 2 },
    rows_: [
      '11111111111111111111111111111',
      '11001000000000100000000010011',
      '10111111111111111111111111101',
      '10111111111111111111111111101',
      '10110001100011011000110001101',
      '11110001100011011000110001111',
      '10111111111111111111111111101',
      '10111111111111111111111111101',
      '10110001100010001000110001101',
      '11110001111110001111110001111',
      '10110001111111111111110001101',
      '10111111100011111000111111101',
      '10111111100010001000111111101',
      '11110001111110001111110001111',
      '10110001000011111000010001101',
      '10111111111111111111111111101',
      '10111111111111111111111111101',
      '11001000000000100000000010011',
      '11111111111111111111111111111',
    ],
  };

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

  /* ── THE VIEW: contain-fit the plate into the canvas, centred ───────────── */
  var view = { x: 0, y: 0, w: 0, h: 0, scale: 1 };

  function layout(cw, ch) {
    var s = Math.min(cw / PLATE_W, ch / PLATE_H);
    view.scale = s;
    view.w = PLATE_W * s;
    view.h = PLATE_H * s;
    view.x = Math.round((cw - view.w) / 2);
    view.y = Math.round((ch - view.h) / 2);
    return view;
  }

  /** Board-space (u,v) in [0,cols] x [0,rows] -> canvas px. */
  function gridToCanvas(u, v) {
    var H = solveH([
      [CORNERS.tl[0] * PLATE_W, CORNERS.tl[1] * PLATE_H],
      [CORNERS.tr[0] * PLATE_W, CORNERS.tr[1] * PLATE_H],
      [CORNERS.br[0] * PLATE_W, CORNERS.br[1] * PLATE_H],
      [CORNERS.bl[0] * PLATE_W, CORNERS.bl[1] * PLATE_H],
    ]);
    var p = applyH(H, u / SPEC.cols, v / SPEC.rows);
    return [view.x + p[0] * view.scale, view.y + p[1] * view.scale];
  }

  function cellToScreen(col, row) { return gridToCanvas(col + 0.5, row + 0.5); }

  function screenToCell(x, y) {
    var H = solveH([
      [CORNERS.tl[0] * PLATE_W, CORNERS.tl[1] * PLATE_H],
      [CORNERS.tr[0] * PLATE_W, CORNERS.tr[1] * PLATE_H],
      [CORNERS.br[0] * PLATE_W, CORNERS.br[1] * PLATE_H],
      [CORNERS.bl[0] * PLATE_W, CORNERS.bl[1] * PLATE_H],
    ]);
    var p = applyH(invertH(H), (x - view.x) / view.scale, (y - view.y) / view.scale);
    return [Math.floor(p[0] * SPEC.cols), Math.floor(p[1] * SPEC.rows)];
  }

  /** Projected width of a cell at (col,row), for sizing whatever stands on it. */
  function cellSize(col, row) {
    var a = gridToCanvas(col, row + 0.5), b = gridToCanvas(col + 1, row + 0.5);
    var c = gridToCanvas(col + 0.5, row), d = gridToCanvas(col + 0.5, row + 1);
    return [Math.hypot(b[0] - a[0], b[1] - a[1]), Math.hypot(d[0] - c[0], d[1] - c[1])];
  }

  /* ⚠ REFUSES TO ANSWER while GRID_READY is false. A silent `return true` here
   * is how the character ends up walking on lava with every test green. */
  function isWalkable(col, row) {
    if (!GRID_READY) {
      throw new Error('SwoobahBoardXL: the 29x19 grid does not match this plate ' +
        '(73% agreement against a 95% bar; see output/boardxl/PREREG.md). ' +
        'Nothing may walk on this board until that is resolved.');
    }
    if (row < 0 || row >= SPEC.rows) return false;
    if (col < 0 || col >= SPEC.cols) return SPEC.tunnels.some(function (t) { return t.row === row; });
    return SPEC.rows_[row].charAt(col) === '1';
  }

  /* ── DRAW ───────────────────────────────────────────────────────────────── */
  var plate = null, plateReady = false;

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
    plate.src = PLATE_SRC;
  }

  var BEZEL = '#0b0a0e';

  function draw(ctx, cw, ch, opts) {
    opts = opts || {};
    layout(cw, ch);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = BEZEL;
    ctx.fillRect(0, 0, cw, ch);
    if (plateReady) {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(plate, 0, 0, PLATE_W, PLATE_H, view.x, view.y, view.w, view.h);
    }
    if (opts.grid) drawGrid(ctx, opts.gridLava !== false);
    ctx.restore();
  }

  /** The Stage-1 diagnostic: the 29x19 lattice projected onto the picture. */
  function drawGrid(ctx, showLava) {
    var c, r, a, b;
    if (showLava) {
      ctx.fillStyle = 'rgba(255,40,200,0.34)';
      for (r = 0; r < SPEC.rows; r++) for (c = 0; c < SPEC.cols; c++) {
        if (SPEC.rows_[r].charAt(c) !== '0') continue;
        ctx.beginPath();
        var q = [gridToCanvas(c, r), gridToCanvas(c + 1, r), gridToCanvas(c + 1, r + 1), gridToCanvas(c, r + 1)];
        ctx.moveTo(q[0][0], q[0][1]);
        for (var i = 1; i < 4; i++) ctx.lineTo(q[i][0], q[i][1]);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(60,255,255,0.62)';
    ctx.beginPath();
    for (r = 0; r <= SPEC.rows; r++) {
      a = gridToCanvas(0, r); ctx.moveTo(a[0], a[1]);
      for (c = 1; c <= SPEC.cols; c++) { b = gridToCanvas(c, r); ctx.lineTo(b[0], b[1]); }
    }
    for (c = 0; c <= SPEC.cols; c++) {
      a = gridToCanvas(c, 0); ctx.moveTo(a[0], a[1]);
      for (r = 1; r <= SPEC.rows; r++) { b = gridToCanvas(c, r); ctx.lineTo(b[0], b[1]); }
    }
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(60,255,255,1)';
    ctx.beginPath();
    var e = [gridToCanvas(0, 0), gridToCanvas(SPEC.cols, 0), gridToCanvas(SPEC.cols, SPEC.rows), gridToCanvas(0, SPEC.rows)];
    ctx.moveTo(e[0][0], e[0][1]);
    for (var j = 1; j < 4; j++) ctx.lineTo(e[j][0], e[j][1]);
    ctx.closePath();
    ctx.stroke();
  }

  root.SwoobahBoardXL = {
    PLATE_SRC: PLATE_SRC, PLATE_W: PLATE_W, PLATE_H: PLATE_H,
    CORNERS: CORNERS, SPEC: SPEC, GRID_READY: GRID_READY,
    load: load, draw: draw, drawGrid: drawGrid, layout: layout, view: view,
    gridToCanvas: gridToCanvas, cellToScreen: cellToScreen, screenToCell: screenToCell,
    cellSize: cellSize, isWalkable: isWalkable,
    ready: function () { return plateReady; },
  };
})(typeof window !== 'undefined' ? window : globalThis);
