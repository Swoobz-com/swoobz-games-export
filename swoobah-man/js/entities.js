/* Swoobah Man — PLAYER + HUNTERS (spec §7.1, §7.2).
 *
 * All five hunters run IDENTICAL code. The only difference between them is the
 * TARGET TILE. There is no pathfinding — no BFS, no A*. The greedy rule below
 * IS the whole AI, and its imperfection is the charm. Targets are deliberately
 * not clamped to the maze; they routinely land in walls or off-screen, and that
 * overflow is what produces the characteristic looping behaviour.
 *
 * Exposes window.SwoobahEntities.
 */
(function (root) {
  'use strict';

  var M = root.SwoobahMaze;
  var T = root.SwoobahTables;
  var TILE = 8;
  var PIX_W = M.W * TILE;   // 224

  // ── Directions. THE ORDER IS THE TIE-BREAK ORDER (§7.1 rule 5). ──────────
  var DIRS = {
    up:    { name: 'up',    dx:  0, dy: -1 },
    left:  { name: 'left',  dx: -1, dy:  0 },
    down:  { name: 'down',  dx:  0, dy:  1 },
    right: { name: 'right', dx:  1, dy:  0 },
  };
  var DIR_ORDER = [DIRS.up, DIRS.left, DIRS.down, DIRS.right];
  var OPPOSITE = { up: 'down', down: 'up', left: 'right', right: 'left' };

  function tileOf(px) { return Math.floor(px / TILE); }
  function centreOf(t) { return t * TILE + TILE / 2; }
  function offCentre(px) { return (px % TILE) - TILE / 2; }

  // ── §7.1 targeting ───────────────────────────────────────────────────────

  /** offsetAhead(n) — KEEPS the up+left overflow quirk. Do not "fix" it. */
  function offsetAhead(player, n) {
    switch (player.dir) {
      case 'up':    return { col: player.col - n, row: player.row - n };
      case 'down':  return { col: player.col,     row: player.row + n };
      case 'left':  return { col: player.col - n, row: player.row };
      default:      return { col: player.col + n, row: player.row };
    }
  }

  function dist2(a, b) {
    var dc = a.col - b.col, dr = a.row - b.row;
    return dc * dc + dr * dr;
  }

  /**
   * The target tile for a hunter. `player` is {col,row,dir}; `chaser` is the
   * CHASER's tile (only the FLANKER reads it).
   */
  function targetFor(hunter, player, chaser) {
    switch (hunter.id) {
      case 'chaser':
        return { col: player.col, row: player.row };
      case 'ambusher':
        return offsetAhead(player, 4);
      case 'flanker': {
        var pivot = offsetAhead(player, 2);
        return { col: 2 * pivot.col - chaser.col, row: 2 * pivot.row - chaser.row };
      }
      case 'erratic': {
        /* 81 = 9 tiles, re-tuned for the 25x50 board. It was 64 (8 tiles), an
         * ABSOLUTE distance fitted to a 28x31 board whose diagonal is 41.77
         * tiles; this board's is 55.90. Three answers were measured and they
         * disagree, so the one chosen is named rather than implied:
         *   • keep 8 tiles          — scatter frequency falls 17.31% -> 12.81%
         *     of all (hunter, player) open-tile pairs. The erratic gets
         *     meaningfully more aggressive purely because the board grew.
         *   • 11 tiles (dist2 121)  — preserves the fraction of the DIAGONAL,
         *     and overshoots the behaviour: 22.69%, 5.4 points too scattery.
         *   • 9 tiles (dist2 81)    — 16.14%, the closest match to what the
         *     erratic actually DID on the shipped board. Chosen.
         * The behaviour is the thing being preserved, not the geometry. */
        var far = dist2({ col: hunter.col, row: hunter.row }, player) >= 81; // >= 9 tiles
        return far ? { col: player.col, row: player.row } : hunter.patrol;
      }
      case 'stalker':
        // Trails the player's own path a few tiles back — cuts the corner you
        // just turned instead of following you round it.
        return hunter.trail || { col: player.col, row: player.row };
      default:
        return { col: player.col, row: player.row };
    }
  }

  // ── §7.1 movement rules ──────────────────────────────────────────────────

  /**
   * Legal exits from a tile: all open neighbours except the one leading back,
   * minus any UP exit on a no-up tile (Patrol/Stalk only — the restriction does
   * NOT apply while Fragile).
   */
  function legalExits(grid, col, row, dir, mode) {
    var out = [];
    for (var i = 0; i < DIR_ORDER.length; i++) {
      var d = DIR_ORDER[i];
      if (dir && d.name === OPPOSITE[dir]) continue;               // never reverse voluntarily
      if (d.name === 'up' && mode !== 'fragile' && M.isNoUp(col, row)) continue;
      var nc = M.wrapCol(col + d.dx, row), nr = row + d.dy;
      if (M.isWall(grid, nc, nr)) continue;
      out.push(d.name);
    }
    return out;
  }

  /**
   * Pick the exit that minimises straight-line Euclidean distance from the
   * resulting tile to the target (compare squared distances). Ties resolve in
   * DIR_ORDER: UP > LEFT > DOWN > RIGHT.
   */
  function chooseExit(grid, hunter, target) {
    var opts = legalExits(grid, hunter.col, hunter.row, hunter.dir, hunter.mode);
    if (opts.length === 0) return hunter.dir ? OPPOSITE[hunter.dir] : 'up';  // walled in: forced reverse
    var best = null, bestD = Infinity;
    for (var i = 0; i < DIR_ORDER.length; i++) {                    // iterate in tie-break order
      var name = DIR_ORDER[i].name;
      if (opts.indexOf(name) === -1) continue;
      var d = DIRS[name];
      var nc = M.wrapCol(hunter.col + d.dx, hunter.row), nr = hunter.row + d.dy;
      var dd = dist2({ col: nc, row: nr }, target);
      if (dd < bestD) { bestD = dd; best = name; }                  // strict < keeps the first (higher-priority) direction
    }
    return best;
  }

  /** Fragile movement is PSEUDO-RANDOM per tile, not distance-based (§7.1). */
  function chooseExitFragile(grid, hunter, rand) {
    var opts = legalExits(grid, hunter.col, hunter.row, hunter.dir, 'fragile');
    if (opts.length === 0) return hunter.dir ? OPPOSITE[hunter.dir] : 'up';
    var preferred = DIR_ORDER[Math.floor(rand() * 4) % 4].name;
    if (opts.indexOf(preferred) !== -1) return preferred;
    for (var i = 0; i < DIR_ORDER.length; i++) {                    // fall back through UP → LEFT → DOWN → RIGHT
      if (opts.indexOf(DIR_ORDER[i].name) !== -1) return DIR_ORDER[i].name;
    }
    return opts[0];
  }

  // ── Pixel movement ───────────────────────────────────────────────────────

  /** Move one pixel in `dir` if the tile boundary ahead is open. */
  function moveOnePx(e, dir, grid) {
    var d = DIRS[dir];
    if (!d) return false;
    var nx = e.x + d.dx, ny = e.y + d.dy;
    var tc = tileOf(e.x), tr = tileOf(e.y);
    var ntc = tileOf(nx), ntr = tileOf(ny);
    if (ntc !== tc || ntr !== tr) {
      var wc = M.wrapCol(ntc, tr), wr = ntr;
      if (M.isWall(grid, wc, wr)) return false;                     // blocked at the boundary
    }
    e.x = nx; e.y = ny;
    if (M.TUNNEL_ROWS.indexOf(tileOf(e.y)) !== -1) {                // tunnel wrap
      if (e.x < 0) e.x += PIX_W;
      else if (e.x >= PIX_W) e.x -= PIX_W;
    }
    return true;
  }

  function syncTile(e) { e.col = tileOf(e.x); e.row = tileOf(e.y); }

  // ── Player ───────────────────────────────────────────────────────────────

  function makePlayer() {
    var s = M.PLAYER_SPAWN;
    return {
      x: centreOf(s.col), y: centreOf(s.row), col: s.col, row: s.row,
      dir: s.dir, wantDir: null, acc: 0, cornerPx: 0, stall: 0,
    };
  }

  /**
   * §7.2 CORNERING — the player may begin turning BEFORE the tile centre and
   * finish AFTER it, moving diagonally through the transition. Displacement is
   * effectively doubled during those pixels, which is worth roughly one tile
   * per corner against a pursuer. Hunters cannot do this; they turn only on
   * tile centres, at 90°. THIS IS ESSENTIAL — without it late layers are
   * unplayable and the game feels wrong.
   */
  function updatePlayer(p, grid, pxThisFrame) {
    if (p.stall > 0) { p.stall--; return; }                          // eat stall: 1f per orb, 3f per power orb
    for (var i = 0; i < pxThisFrame; i++) {
      var moved = false;
      if (p.wantDir && p.wantDir !== p.dir) {
        if (p.wantDir === OPPOSITE[p.dir]) {
          p.dir = p.wantDir; p.wantDir = null;                       // reversal is always legal, any time
        } else {
          var wd = DIRS[p.wantDir];
          var tc = tileOf(p.x), tr = tileOf(p.y);
          var nc = M.wrapCol(tc + wd.dx, tr), nr = tr + wd.dy;
          if (!M.isWall(grid, nc, nr)) {
            var horizontal = (p.dir === 'left' || p.dir === 'right');
            var along = horizontal ? offCentre(p.x) : offCentre(p.y);
            /* WHICH HALF OF THE WINDOW HE IS IN IS RELATIVE TO HIS DIRECTION OF
             * TRAVEL, NOT TO THE SIGN OF `along`. Do not "simplify" this back to
             * `along < 0` — that is the bug it replaces, and it reads as correct.
             * offCentre() returns -4..+3, so a negative offset means "before the
             * tile centre" ONLY for a mover heading +x/+y. For a LEFT or UP mover
             * the two halves are swapped, which swaps PRE and POST — and the one
             * offset a 3px PRE window cannot reach, -4, is exactly where a
             * left/up mover comes to rest when a wall stops it (x%8===0). Every
             * turn out of a left/up wall stop was therefore refused, for ever,
             * while right/down stopped on +3 and POST=4 covered it. That
             * asymmetry is why the defect read as intermittent.
             * PRE/POST themselves are verbatim arcade spec and are CORRECT. */
            var forward = horizontal ? DIRS[p.dir].dx : DIRS[p.dir].dy;   // -1 or +1
            var past = along * forward;         // <0 short of the centre, >0 beyond it
            var window = past < 0 ? T.CORNER_PRE_PX : T.CORNER_POST_PX;
            if (Math.abs(along) <= window) {
              if (past === 0) {
                p.dir = p.wantDir; p.wantDir = null;                  // dead on the centre — just turn
              } else {
                /* THE OLD AXIS ALWAYS STEPS *TOWARDS* THE CENTRE: forwards while
                 * he is still short of it — that is the corner CUT and the
                 * doubled displacement this whole mechanic exists for — and
                 * backwards while he is already past it, which is the corner
                 * being FINISHED rather than begun. Stepping towards the centre
                 * can never be blocked, because it never leaves the tile, so the
                 * centre is always reached and the turn ALWAYS commits.
                 * The old code stepped forwards in both halves: past the centre
                 * it walked AWAY from 0, the offset ran 3 -> -4 over the tile
                 * boundary without ever being 0, and `after === 0` never fired.
                 * The turn was silently dropped and he carried on 3-4px off the
                 * corridor centreline with a stale p.dir. Against a wall the
                 * forward step is blocked outright, so `along` never moved at
                 * all and the turn could not commit even in principle. */
                moveOnePx(p, past < 0 ? p.dir : OPPOSITE[p.dir], grid);
                moveOnePx(p, p.wantDir, grid);                        // ── the doubled step ──
                p.cornerPx++;
                var after = horizontal ? offCentre(p.x) : offCentre(p.y);
                if (after === 0) { p.dir = p.wantDir; p.wantDir = null; }
                moved = true;
              }
            }
          }
        }
      }
      if (!moved) moveOnePx(p, p.dir, grid);
    }
    syncTile(p);
  }

  // ── Hunters ──────────────────────────────────────────────────────────────

  function makeHunters() {
    return M.HUNTERS.map(function (def) {
      return {
        id: def.id, patrol: def.patrol, releaseOrder: def.releaseOrder,
        x: centreOf(def.den.col), y: centreOf(def.den.row),
        col: def.den.col, row: def.den.row,
        den: def.den, dir: 'up', mode: 'den', acc: 0,
        fragile: false, eaten: false, trail: null, pendingReverse: false,
      };
    });
  }

  /**
   * Hunters decide ONLY at tile centres, and only about the tile they are
   * entering — never mid-tile, never diagonally.
   */
  function updateHunter(h, grid, pxThisFrame, player, chaserTile, rand) {
    for (var i = 0; i < pxThisFrame; i++) {
      var atCentre = (offCentre(h.x) === 0 && offCentre(h.y) === 0);
      if (atCentre) {
        syncTile(h);
        if (h.pendingReverse) {                                      // forced reversal (wave flip / power orb)
          h.dir = OPPOSITE[h.dir];
          h.pendingReverse = false;
        }
        var target;
        if (h.mode === 'fragile') {
          h.dir = chooseExitFragile(grid, h, rand);
        } else {
          if (h.eaten) target = h.den;                               // returning eyes head home
          else if (h.mode === 'patrol' && !h.elroy) target = h.patrol;
          else target = targetFor(h, player, chaserTile);
          h.dir = chooseExit(grid, h, target);
        }
      }
      moveOnePx(h, h.dir, grid);
    }
    syncTile(h);
  }

  root.SwoobahEntities = {
    DIRS: DIRS, DIR_ORDER: DIR_ORDER, OPPOSITE: OPPOSITE, TILE: TILE, PIX_W: PIX_W,
    tileOf: tileOf, centreOf: centreOf, offCentre: offCentre,
    offsetAhead: offsetAhead, targetFor: targetFor, dist2: dist2,
    legalExits: legalExits, chooseExit: chooseExit, chooseExitFragile: chooseExitFragile,
    moveOnePx: moveOnePx, syncTile: syncTile,
    makePlayer: makePlayer, updatePlayer: updatePlayer,
    makeHunters: makeHunters, updateHunter: updateHunter,
  };
})(typeof window !== 'undefined' ? window : globalThis);
