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
  var pelletCache = {}, shadowCache = {};
  /* S32 perf: the levitation shadow, one canvas per (radius, lift) class instead of a save/alpha/ellipse/fill per pellet */
  function pelletShadowSprite(rad, k) {
    var kq = Math.round(k * 8) / 8, rq = Math.round(rad * 2) / 2, id = rq + ':' + kq, hit = shadowCache[id];
    if (hit) return hit;
    var rx = rq * (1.15 + 0.55 * kq), ry = rq * (0.42 + 0.18 * kq);
    var hw = Math.ceil(rx) + 1, hh = Math.ceil(ry) + 1, cv = document.createElement('canvas'); cv.width = 2 * hw; cv.height = 2 * hh;
    var g = cv.getContext('2d'); g.globalAlpha = R.contact_shadow_alpha * (1 - 0.42 * kq); g.fillStyle = '#000';
    g.beginPath(); g.ellipse(hw, hh, rx, ry, 0, 0, 6.2832); g.fill();
    hit = { c: cv, hw: hw, hh: hh }; shadowCache[id] = hit;
    return hit;
  }
  function pelletSprite(a, rad) {
    var q = Math.round(rad * 2) / 2;                      // half-pixel size classes: a handful across the perspective
    var id = (a === PELLET_ART.power ? 'p' : 'd') + q;
    var hit = pelletCache[id];
    if (hit) return hit;
    var k = q / a.ballR, w = Math.max(1, Math.ceil(a.img.naturalWidth * k)), h = Math.max(1, Math.ceil(a.img.naturalHeight * k));
    var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    var g = cv.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.drawImage(a.img, 0, 0, w, h);
    hit = { c: cv, w: w, h: h }; pelletCache[id] = hit;
    return hit;
  }
  function loadPellets() {
    if (typeof Image !== 'function') return;
    ['dot', 'power'].forEach(function (k) {
      var a = PELLET_ART[k]; a.img = new Image();
      a.img.onload = function () { a.ready = true; };
      a.img.onerror = function () { console.error('BoardXL: could not load ' + a.src + ' — pellets stay discs'); };
      a.img.src = a.src;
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
    plate.src = PLATE_SRC;
    loadPellets();
  }

  var BEZEL = '#0b0a0e';

  /* A small cool mark set into the stone on every square a player can stand on.
   * Cool on purpose: the danger on this board is orange, so safe must not be.
   * The lights are PERMANENT — they are what keeps a corridor readable after
   * its dots are gone. */
  /* S32 perf: 476 lights x a fresh radial gradient per frame was several ms; the light is drawn ONCE
   * per size class into a small canvas and blitted. Same pixels, one gradient. */
  var lightCache = {};
  function pathLightSprite(r) {
    var q = Math.round(r * 4) / 4, hit = lightCache[q];
    if (hit) return hit;
    var R = Math.ceil(r * 3.2) + 1, cv = document.createElement('canvas'); cv.width = cv.height = 2 * R;
    var g2 = cv.getContext('2d');
    var g = g2.createRadialGradient(R, R, 0, R, R, r * 3.2);
    g.addColorStop(0, 'rgba(190,245,255,.95)');
    g.addColorStop(0.35, 'rgba(120,215,255,.45)');
    g.addColorStop(1, 'rgba(90,190,255,0)');
    g2.fillStyle = g; g2.beginPath(); g2.arc(R, R, r * 3.2, 0, 6.2832); g2.fill();
    g2.fillStyle = 'rgba(226,250,255,.95)'; g2.beginPath(); g2.arc(R, R, r, 0, 6.2832); g2.fill();
    hit = { c: cv, R: R }; lightCache[q] = hit;
    return hit;
  }
  function pathLight(ctx, x, y, size) {
    var r = Math.max(1.2, size * 0.105);
    var s = pathLightSprite(r);
    ctx.drawImage(s.c, x - s.R, y - s.R);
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
      var sh = pelletShadowSprite(rad, k);
      ctx.drawImage(sh.c, x - sh.hw, y - sh.hh);
    }
    var cy = y - rise;
    var a = power ? PELLET_ART.power : PELLET_ART.dot;
    if (a.ready) {
      /* the sprite, scaled ONCE per drawn size into a small cache canvas (S32 perf: 470 pellets x a
       * high-quality downscale from the 55 px file + save/restore was ~10 ms a frame; a plain blit of
       * a pre-scaled canvas is ~1 ms), its ball centre on (x, cy) */
      var c = pelletSprite(a, rad);
      ctx.drawImage(c.c, x - a.cx * c.w, cy - a.cy * c.h);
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

  /** Lights first, then every pellet on top of them. */
  function drawBoardMarks(ctx, t, eaten) {
    var i, j, xy, s;
    for (j = 0; j < MOVE.rows; j++) for (i = 0; i < MOVE.cols; i++) {
      if (!laneAt(i, j)) continue;
      xy = cellToScreen(i, j);
      s = cellSize(i, j);
      pathLight(ctx, xy[0], xy[1], Math.min(s[0], s[1]));
    }
    for (j = 0; j < MOVE.rows; j++) for (i = 0; i < MOVE.cols; i++) {
      var d = pelletAt(i, j);
      if (d !== 'o' && d !== 'O') continue;
      if (eaten && eaten[j * MOVE.cols + i]) continue;
      xy = cellToScreen(i, j);
      s = cellSize(i, j);
      pellet(ctx, xy[0], xy[1], Math.min(s[0], s[1]), d === 'O', i, j, t);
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
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(plate, 0, 0, PLATE_W, PLATE_H, view.x, view.y, view.w, view.h);
      if (opts.breath !== false) drawLavaBreath(ctx, t);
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
    load: load, draw: draw, drawGrid: drawGrid, drawBoardMarks: drawBoardMarks,
    layout: layout, view: view,
    unitToCanvas: unitToCanvas, moveToCanvas: moveToCanvas,
    cellToScreen: cellToScreen, screenToCell: screenToCell, cellSize: cellSize,
    isWalkable: isWalkable, laneAt: laneAt, pelletAt: pelletAt,
    ready: function () { return plateReady; },
    pelletsReady: function () { return PELLET_ART.dot.ready && PELLET_ART.power.ready; },   // S32: the gate waits for the sprites, or a dot flips disc->sprite mid-count
  };
})(typeof window !== 'undefined' ? window : globalThis);
