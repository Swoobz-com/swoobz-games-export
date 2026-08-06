/* Swoobah Man — MAZE (original topology).
 *
 * IP NOTE (spec §2): the 28×31 Pac-Man layout is PROTECTED. This maze is an
 * original lattice topology and deliberately differs on every structural axis
 * the Atari v. Philips court looked at:
 *   • NO central ghost house with a top door — hunters hold 5 fixed den tiles
 *     around a solid central MONOLITH and release on staggered timers.
 *   • TWO wrap tunnels (rows 9 and 21), not one mid-row tunnel.
 *   • A regular 8×8 avenue lattice with merged blocks, not Pac-Man's organic
 *     block clusters + T-shaped side bays.
 *   • Different corridor count, different power-orb placement.
 *
 * Legend:  # wall   . orb   o power orb   space = corridor, no collectible
 *
 * Grid is 28 wide × 31 tall. Rows 0-30, cols 0-27.
 * Exposes window.SwoobahMaze (also assigns to globalThis for the node validator).
 */
(function (root) {
  'use strict';

  var W = 28, H = 31;

  /* Composition, outside-in: two wide SLABS top and bottom split by a narrow
   * central slot; a band of medium blocks; a dense small-block middle; and the
   * MONOLITH at the heart (rows 13-17 × cols 13-14, widened to cols 10-17 on
   * rows 14-16) which the five dens ring. Corridors are strictly 1 tile wide;
   * every segment runs between two avenues, so the maze has NO dead ends. */
  var LAYOUT = [
    '############################', //  0
    '#o........................o#', //  1  outer avenue
    '#.##########.##.##########.#', //  2  ┐
    '#.##########.##.##########.#', //  3  ├ SLAB — two 10-wide masses, centre slot
    '#.##########.##.##########.#', //  4  ┘
    '#..........................#', //  5
    '#.###.######.##.######.###.#', //  6  ┐
    '#.###.######.##.######.###.#', //  7  ├ medium band
    '#.###.######.##.######.###.#', //  8  ┘
    '     ..................     ', //  9  ← TUNNEL (wraps L↔R, no orbs in the mouths)
    '#.###.###.##.##.##.###.###.#', // 10  ┐
    '#.###.###.##.##.##.###.###.#', // 11  ├ dense middle — the knife-fight zone
    '#.###.###.##.##.##.###.###.#', // 12  ┘
    '#............##............#', // 13  den row (cols 12 / 15)
    '#.#######.########.#######.#', // 14  ┐
    '#.#######.########.#######.#', // 15  ├ the MONOLITH + wide flanks
    '#.#######.########.#######.#', // 16  ┘
    '#............##............#', // 17  den row (cols 12 / 15)
    '#.###.###.##.##.##.###.###.#', // 18
    '#.###.###.##.##.##.###.###.#', // 19
    '#.###.###.##.##.##.###.###.#', // 20
    '     ..................     ', // 21  ← TUNNEL (wraps L↔R, no orbs in the mouths)
    '#.###.######.##.######.###.#', // 22
    '#.###.######.##.######.###.#', // 23
    '#.###.######.##.######.###.#', // 24
    '#..........................#', // 25  player spawns on this avenue
    '#.##########.##.##########.#', // 26
    '#.##########.##.##########.#', // 27
    '#.##########.##.##########.#', // 28
    '#o........................o#', // 29
    '############################', // 30
  ];

  // Rows that wrap horizontally. Walking off col 0 emerges at col 27.
  var TUNNEL_ROWS = [9, 21];

  // Player spawn — lower-centre, facing LEFT (classic arcade read).
  var PLAYER_SPAWN = { col: 13, row: 25, dir: 'left' };

  /* THE GATE — the only place you can cash out. Deliberately at the far end of
   * the maze from spawn (24 rows away), so banking a run is a JOURNEY, not a
   * button press. This is the structural anti-automation property: "instant
   * cash at 1.01x" cannot exist when cashing out is a destination. Optional
   * stopping still gives exactly 96% — constraining WHICH rungs you may stop at
   * does not change the value of stopping at any of them. */
  var GATE = { col: 13, row: 1 };

  /* Hunter den tiles. NO house: each hunter holds its tile and releases on a
   * staggered timer (§7.1's dot-counter release is deferred to the money build,
   * where orbs are the rungs and the counter has meaning). Patrol targets are
   * deliberately OUTSIDE the maze — §7.1: targets are NOT clamped, and that
   * overflow is what produces the characteristic looping behaviour. */
  var HUNTERS = [
    // Dens ring the monolith on the two corridor rows that flank it (13 / 17),
    // plus one on the upper tunnel. Cols 13-14 are the monolith spine — walls.
    { id: 'chaser',   den: { col: 12, row: 13 }, patrol: { col: 26, row: -3 }, releaseOrder: 0 },
    { id: 'ambusher', den: { col: 15, row: 13 }, patrol: { col:  1, row: -3 }, releaseOrder: 1 },
    { id: 'flanker',  den: { col: 12, row: 17 }, patrol: { col: 26, row: 33 }, releaseOrder: 2 },
    { id: 'erratic',  den: { col: 15, row: 17 }, patrol: { col:  1, row: 33 }, releaseOrder: 3 },
    { id: 'stalker',  den: { col: 13, row:  9 }, patrol: { col: 13, row: -3 }, releaseOrder: 4 },
  ];

  /* §7.1: "no-up" tiles — hunters may not choose UP from these while in Patrol
   * or Stalk (the restriction does NOT apply while Fragile). This is what makes
   * certain junctions one-way for pursuers and is a real part of the feel.
   * Chosen here as the four tiles directly below the monolith's side gates. */
  var NO_UP_TILES = [
    { col: 9, row: 17 }, { col: 18, row: 17 },
    { col: 9, row: 21 }, { col: 18, row: 21 },
  ];

  function key(col, row) { return row * W + col; }

  /** Build a mutable grid: { walls, orbs, powerOrbs, orbCount }. */
  function build() {
    var walls = [], orbs = [], power = [], orbCount = 0;
    for (var r = 0; r < H; r++) {
      var line = LAYOUT[r];
      for (var c = 0; c < W; c++) {
        var ch = line.charAt(c);
        var i = key(c, r);
        walls[i] = (ch === '#');
        orbs[i] = (ch === '.');
        power[i] = (ch === 'o');
        if (ch === '.' || ch === 'o') orbCount++;
      }
    }
    return { walls: walls, orbs: orbs, power: power, orbCount: orbCount, remaining: orbCount };
  }

  function isWall(grid, col, row) {
    if (row < 0 || row >= H) return true;
    if (col < 0 || col >= W) return TUNNEL_ROWS.indexOf(row) === -1;
    return grid.walls[key(col, row)];
  }

  /** Wrap a column through the tunnels. */
  function wrapCol(col, row) {
    if (TUNNEL_ROWS.indexOf(row) === -1) return col;
    if (col < 0) return W - 1;
    if (col >= W) return 0;
    return col;
  }

  function isTunnel(col, row) {
    if (TUNNEL_ROWS.indexOf(row) === -1) return false;
    return col <= 4 || col >= W - 5;
  }

  function isNoUp(col, row) {
    for (var i = 0; i < NO_UP_TILES.length; i++) {
      if (NO_UP_TILES[i].col === col && NO_UP_TILES[i].row === row) return true;
    }
    return false;
  }

  // ── Validator (spec §5.6 + §10). Runs at load and throws. ────────────────
  // Requirements: every row 28 wide, 31 rows, ≥2 tunnels, every collectible
  // reachable from spawn, no dead end longer than 4 tiles.
  function validate() {
    if (LAYOUT.length !== H) throw new Error('maze: expected ' + H + ' rows, got ' + LAYOUT.length);
    for (var r = 0; r < H; r++) {
      if (LAYOUT[r].length !== W) {
        throw new Error('maze: row ' + r + ' is ' + LAYOUT[r].length + ' wide, expected ' + W);
      }
    }
    if (TUNNEL_ROWS.length < 2) throw new Error('maze: need at least 2 tunnels');

    var grid = build();

    // (a) flood-fill from spawn must reach every open tile.
    var seen = {}, stack = [[PLAYER_SPAWN.col, PLAYER_SPAWN.row]], reached = 0;
    seen[key(PLAYER_SPAWN.col, PLAYER_SPAWN.row)] = true;
    var D = [[0, -1], [-1, 0], [0, 1], [1, 0]];
    while (stack.length) {
      var cur = stack.pop(); reached++;
      for (var d = 0; d < 4; d++) {
        var nc = wrapCol(cur[0] + D[d][0], cur[1]), nr = cur[1] + D[d][1];
        if (nr < 0 || nr >= H) continue;
        if (isWall(grid, nc, nr)) continue;
        var k = key(nc, nr);
        if (seen[k]) continue;
        seen[k] = true; stack.push([nc, nr]);
      }
    }
    var open = 0;
    for (var rr = 0; rr < H; rr++) for (var cc = 0; cc < W; cc++) if (!grid.walls[key(cc, rr)]) open++;
    if (reached !== open) {
      throw new Error('maze: ' + (open - reached) + ' open tile(s) unreachable from spawn');
    }

    // (b) no dead end longer than 4 tiles. A dead end starts at a degree-1 tile;
    //     walk forward while degree stays 2 and count.
    function degree(c, r) {
      var n = 0;
      for (var i = 0; i < 4; i++) {
        var nc = wrapCol(c + D[i][0], r), nr = r + D[i][1];
        if (nr >= 0 && nr < H && !isWall(grid, nc, nr)) n++;
      }
      return n;
    }
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
      if (grid.walls[key(x, y)]) continue;
      if (degree(x, y) !== 1) continue;
      var len = 1, px = x, py = y, cx = x, cy = y;
      while (true) {
        var nextC = -1, nextR = -1;
        for (var j = 0; j < 4; j++) {
          var tc = wrapCol(cx + D[j][0], cy), tr = cy + D[j][1];
          if (tr < 0 || tr >= H || isWall(grid, tc, tr)) continue;
          if (tc === px && tr === py) continue;
          nextC = tc; nextR = tr; break;
        }
        if (nextC === -1) break;
        if (degree(nextC, nextR) > 2) break;
        len++; px = cx; py = cy; cx = nextC; cy = nextR;
        if (len > 8) break;
      }
      if (len > 4) throw new Error('maze: dead end of ' + len + ' tiles at (' + x + ',' + y + ')');
    }

    // (c) spawns must be on open tiles.
    if (isWall(grid, PLAYER_SPAWN.col, PLAYER_SPAWN.row)) throw new Error('maze: player spawn is a wall');
    for (var h = 0; h < HUNTERS.length; h++) {
      if (isWall(grid, HUNTERS[h].den.col, HUNTERS[h].den.row)) {
        throw new Error('maze: den for ' + HUNTERS[h].id + ' is a wall');
      }
    }
    return { open: open, orbs: grid.orbCount, tunnels: TUNNEL_ROWS.length };
  }

  var stats = validate();

  root.SwoobahMaze = {
    W: W, H: H, LAYOUT: LAYOUT, TUNNEL_ROWS: TUNNEL_ROWS,
    PLAYER_SPAWN: PLAYER_SPAWN, GATE: GATE, HUNTERS: HUNTERS, NO_UP_TILES: NO_UP_TILES,
    build: build, isWall: isWall, wrapCol: wrapCol, isTunnel: isTunnel,
    isNoUp: isNoUp, key: key, validate: validate, stats: stats,
  };
})(typeof window !== 'undefined' ? window : globalThis);
