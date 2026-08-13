/* Swoobah Man — MAZE (original topology).
 *
 * IP NOTE (spec §2): the 28×31 Pac-Man layout is PROTECTED. This maze is an
 * original topology and deliberately differs on every structural axis the
 * Atari v. Philips court looked at. REWORDED, NOT RELAXED, when the board
 * changed from the 28×31 lattice to the generated 25×50 island field — three
 * of these bullets described the OLD board and had become false, and a stale
 * IP record is worse than none because it reads as a claim nobody checked:
 *   • NO ghost house — no room, no door, no shared exit. The five hunters hold
 *     five separate corridor tiles on five different rows, spread over 32 of
 *     the 48 playable rows, and release on staggered timers. (It previously
 *     said they ring a "solid central MONOLITH"; they no longer do, and the
 *     spread is further from the protected arrangement, not nearer.)
 *   • TWO wrap tunnels (rows 18 and 33), not one mid-row tunnel.
 *   • A band-packed field of 46 mirrored wall islands over 15 distinct sizes,
 *     not Pac-Man's organic block clusters + T-shaped side bays — and no longer
 *     the regular 8×8 avenue lattice this file used to describe either.
 *   • Board proportion 25×50 (1:2), not 28×31.
 *   • Different corridor count, different power-orb placement (the four inner-
 *     ring corners).
 *   • THE GATE — cash-out is a PLACE, 57 tiles from spawn. Nothing in the
 *     protected layout has an equivalent.
 *
 * Legend:  # wall   . orb   o power orb   space = corridor, no collectible
 *
 * Grid is 25 wide × 50 tall. Rows 0-49, cols 0-24.
 * Exposes window.SwoobahMaze (also assigns to globalThis for the node validator).
 */
(function (root) {
  'use strict';

  var W = 25, H = 50;

  /* GENERATED, NOT AUTHORED, AND THAT IS THE POINT — `output/ruin/gen-pac.mjs`,
   * `makePac(25, 50)` at the default seed. Do not hand-edit a glyph of it: the
   * generator is deterministic, the audit gate (`_qa-pacaudit.mjs 25 50`)
   * re-derives seven invariants from these strings alone, and a hand tweak is
   * how you get a board that passes every count and plays wrong.
   *
   * Composition: a band-packed field of VARIED wall islands — 46 of them over
   * 15 distinct areas, the commonest just 13% — with corridor all the way round
   * every one, plus the outer ring. That shape is the brief: Tim asked to "add
   * more walls in there like in pac man so you won't run into a dead wall",
   * which is a request about DEGREE, not about wall count. Every open tile has
   * at least two ways out, so you are never stopped, only turned.
   *
   * It replaces a regular 8x8 avenue lattice. The lattice's own generator
   * reported 0 dead ends, 238 junctions and connected — all true — while
   * producing a near-uniform field of horizontal bars, because under this
   * camera the ground squashes 0.50 and a 2x2 block DRAWS 2 wide by 1 tall.
   * Green numbers, wrong picture. Hence the island-size histogram and the court
   * count in the gate.
   *
   * 25 IS ODD ON PURPOSE. A mirrored EVEN width brings the centre corridor back
   * two tiles wide, which is where the old board's 85 blocks of open floor came
   * from; an odd width mirrors the centre column onto itself, so it can be a
   * proper 1-wide corridor and the board gets a vertical route straight down
   * the middle. */
  var LAYOUT = [
    '#########################', //  0
    '#........... ...........#', //  1
    '#o##.###.###.###.###.##o#', //  2
    '#.##.###.###.###.###.##.#', //  3
    '#.##.###.#.....#.###.##.#', //  4
    '#.##.###.#.#.#.#.###.##.#', //  5
    '#.##.###.#.#.#.#.###.##.#', //  6
    '#.##.###.#.#.#.#.###.##.#', //  7
    '#.......................#', //  8
    '#.##.#.#.#.###.#.#.#.##.#', //  9
    '#.##.#.#.#.###.#.#.#.##.#', // 10
    '#.##.#.#.#.###.#.#.#.##.#', // 11
    '#.##.#.#.#.###.#.#.#.##.#', // 12
    '#.#..#...#..#..#...#..#.#', // 13
    '#.#.####.##.#.##.####.#.#', // 14
    '#.#.####.##.#.##.####.#.#', // 15
    '#.#.####.##.#.##.####.#.#', // 16
    '#.#.####.##.#.##.####.#.#', // 17
    '    .................    ', // 18
    '#.##.###.#.###.#.###.##.#', // 19
    '#.##.###.#.###.#.###.##.#', // 20
    '#.#..#...#.....#...#..#.#', // 21
    '#.#.##.###.###.###.##.#.#', // 22
    '#.#.##.###.###.###.##.#.#', // 23
    '#.#.##.###.###.###.##.#.#', // 24
    '#.#.##.###.###.###.##.#.#', // 25
    '#..........###..........#', // 26
    '#.#.####.#.###.#.####.#.#', // 27
    '#.#.####.#.###.#.####.#.#', // 28
    '#.#.####.#.###.#.####.#.#', // 29
    '#.#..#...#.....#...#..#.#', // 30
    '#.##.#.###.#.#.###.#.##.#', // 31
    '#.##.#.###.#.#.###.#.##.#', // 32
    '    .................    ', // 33
    '#.##.###.###.###.###.##.#', // 34
    '#.##.###.###.###.###.##.#', // 35
    '#.##.###.###.###.###.##.#', // 36
    '#.##.###.###.###.###.##.#', // 37
    '#.##.###.###.###.###.##.#', // 38
    '#.##.###.###.###.###.##.#', // 39
    '#.......................#', // 40
    '#.#.###.####.####.###.#.#', // 41
    '#.#.###.####.####.###.#.#', // 42
    '#.#.###.####.####.###.#.#', // 43
    '#.#..##.##.....##.##..#.#', // 44
    '#.##.##.##.###.##.##.##.#', // 45
    '#.##.##.##.###.##.##.##.#', // 46
    '#o##.##.##.###.##.##.##o#', // 47
    '#.......................#', // 48
    '#########################', // 49
  ];

  // Rows that wrap horizontally. Walking off col 0 emerges at col 24.
  var TUNNEL_ROWS = [18, 33];

  /* THE TUNNEL MOUTH, and it is ONE constant living in TWO files.
   * `isTunnel()` below decides which tiles run at tunnel SPEED; `MOUTH` in
   * `output/ruin/gen-pac.mjs` decides which tiles carry no DOT. They must be
   * the same number. Both were a bare literal 5, written twice, agreeing by
   * luck: move one without the other and you get ground where a hunter is slow
   * but there is nothing to collect (4 such tiles at mouth 4, 8 at mouth 3), or
   * dots eaten at tunnel speed (4 of them at mouth 6).
   *
   * 4 rather than the inherited 5 because 5 is 10 of 25 columns — 40% of the
   * width of this narrower board against 35.7% on the 28-wide one it came from.
   * Stated honestly: the other available measure disagrees. As a share of
   * WALKABLE tiles the mouth was 6.10% of the old board and is only 3.80% of
   * this taller one at mouth 5, so by that reading the tunnel was already the
   * less generous here and 4 makes it 3.0%. The width fraction was chosen. */
  var MOUTH = 4;

  // Player spawn — lower-centre, facing LEFT (classic arcade read).
  var PLAYER_SPAWN = { col: 12, row: 48, dir: 'left' };

  /* THE GATE — the only place you can cash out. Deliberately at the far end of
   * the maze from spawn (47 rows away, and 57 tiles by the shortest legal
   * route — it was 32 on the old board), so banking a run is a JOURNEY, not a
   * button press. This is the structural anti-automation property: "instant
   * cash at 1.01x" cannot exist when cashing out is a destination. Optional
   * stopping still gives exactly 96% — constraining WHICH rungs you may stop at
   * does not change the value of stopping at any of them. */
  var GATE = { col: 12, row: 1 };

  /* Hunter den tiles. NO house, no door, no room: each hunter holds ONE tile of
   * open corridor and releases on a staggered timer (§7.1's dot-counter release
   * is deferred to the money build, where orbs are the rungs and the counter
   * has meaning). Patrol targets are deliberately OUTSIDE the maze — §7.1:
   * targets are NOT clamped, and that overflow is what produces the
   * characteristic looping behaviour.
   *
   * EVERY TILE BELOW IS PINNED TO `makePac(25, 50)` AT THE DEFAULT SEED. Change
   * the seed or either dimension and all eleven coordinates here are void — the
   * generator is deterministic, so this is a pin rather than a risk, but it is
   * the kind of coupling that has to be written down to survive.
   *
   * THE DENS ARE SPREAD DOWN THE LONG AXIS — rows 8/18/21/30/40, spanning 32 of
   * the 48 playable rows — and NOT clustered centrally the way the old board's
   * five were (span 8 of 29). THE REASON IS NOT OPENING PRESSURE, and that is
   * worth stating because it was the hypothesis and the measurement killed it:
   * the wave table opens with 424 frames (7.0 s) of PATROL, so every hunter
   * abandons its den for its scatter corner before its den matters. First
   * contact with a player sitting on spawn measures 5.7 s spread, 4.7 s all
   * central, 4.0 s on the shipped board — a 61%-taller board costs the opening
   * about one second and the den layout is within noise of itself. Do not
   * re-derive these tiles from a pressure argument.
   *
   * What the spread DOES buy is mechanical, and each item is in the code:
   *   • an eaten hunter's eyes fly to `h.den` and only re-enter play on arrival.
   *     Five dens on two adjacent rows means a power-orb chain re-seeds the
   *     ENTIRE cast into one 3-row band. Spread, each den is nearest a
   *     different power orb, so the cast comes back the way it went out.
   *   • the old central ring offers only degree-2 corridor cells on this board —
   *     an all-central roster would seat hunters on tiles with exactly one
   *     non-reverse exit. Every den below is a real junction (degree >= 3).
   *   • rows 1-17 hold the GATE and are a third of the board. A resident den
   *     there makes cash-out guarded structurally rather than incidentally.
   *
   * ROW ORDER IS THE JOURNEY: spawn is row 48, the GATE is row 1, and walking
   * north you meet them at 40, 30, 21, 18, 8 — a ladder, not a wall at the waist.
   *
   * PATROL CORNERS ARE DERIVED, NOT SHIFTED. The old board used the inner-ring
   * columns (1 and W-2) three rows BEYOND each end; W-2 is 23 here and (H-1)+3
   * is 52. The overflow of 3 is deliberately NOT scaled with the board — its
   * only job is to be unreachable, and 3 already is. */
  var HUNTERS = [
    // The south band's spine, 12 tiles above spawn, on the row-40 avenue: the
    // opening band has a resident so it is never a free harvest. Degree 4 — it
    // can commit to any of three directions on its first decision.
    { id: 'chaser',   den: { col: 12, row: 40 }, patrol: { col: 23, row: -3 }, releaseOrder: 0 },
    // The foot of the GATE's own column, 7 tiles below it, with a clean shaft
    // between. The ambusher targets 4 AHEAD, and "ahead of you" and "at the
    // gate" are the same tile when you are banking — so the destination is
    // owned by the one hunter whose rule is about where you are going.
    { id: 'ambusher', den: { col: 12, row:  8 }, patrol: { col:  1, row: -3 }, releaseOrder: 1 },
    // The waist, west side. The flanker's target is a reflection THROUGH the
    // player about the chaser, so it is only meaningful at range; the waist
    // keeps the reflection long while the chaser works the south.
    { id: 'flanker',  den: { col: 10, row: 21 }, patrol: { col: 23, row: 52 }, releaseOrder: 2 },
    // The waist, east side and 9 rows down — diagonally opposite the flanker,
    // NOT its mirror, so the two waist hunters do not move as a mirrored pair on
    // a left-right symmetric board. The erratic flips to its corner inside its
    // radius, so it must live where the player is forced to pass close.
    { id: 'erratic',  den: { col: 14, row: 30 }, patrol: { col:  1, row: 52 }, releaseOrder: 3 },
    // The UPPER wrap tunnel, as the old stalker was — the fast lane, where it
    // can come at you from either side. One column east of the gate column
    // because col 12 on this row is a degree-2 corridor cell. It must NOT sit on
    // the lower tunnel: BANNER_ROW is TUNNEL_ROWS[last] and the banners were
    // sited clear of the dens.
    { id: 'stalker',  den: { col: 13, row: 18 }, patrol: { col: 12, row: -3 }, releaseOrder: 4 },
  ];

  /* §7.1: "no-up" tiles — hunters may not choose UP from these while in Patrol
   * or Stalk (the restriction does NOT apply while Fragile). This is what makes
   * certain junctions one-way for pursuers and is a real part of the feel.
   *
   * THREE MIRRORED PAIRS, one on each avenue the northbound run to the GATE has
   * to cross: row 40 leaving the spawn band, row 26 at the waist, row 8 at the
   * foot of the gate approach. Each sits at the mouth of a clean vertical
   * shaft, so on every crossing there is a way up the player may take and a
   * pursuer may not. Two pairs on a 29-row playfield became three on a 48-row
   * one — the same density, not a new idea.
   *
   * THE COLUMNS ARE THE INNERMOST SHAFT OF EACH AVENUE, never the outer ones:
   * that biases the centre of the board, where the fight is, and leaves cols 1
   * and 23 — the outer ring, the escape lanes — completely untouched.
   *
   * NONE OF THEM CAN STRAND A HUNTER, which is the failure this list invites: a
   * hunter arriving from BELOW has UP removed by this rule and DOWN removed as
   * the reverse, so a tile whose only remaining neighbour is wall hands
   * `legalExits()` an empty array and the hunter bounces back down for ever.
   * Every tile here keeps a horizontal exit on that arrival. Swept over all 526
   * open tiles x 4 headings, the board has zero zero-exit states. */
  var NO_UP_TILES = [
    { col:  8, row:  8 }, { col: 16, row:  8 },   // gate approach — cols 8/16 run straight up
    { col: 10, row: 26 }, { col: 14, row: 26 },   // the waist's flank shafts, rows 26 -> 21
    { col:  8, row: 40 }, { col: 16, row: 40 },   // leaving the spawn band toward the row-33 tunnel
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
    return col <= MOUTH - 1 || col >= W - MOUTH;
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

    /* (b2) THE SAME CHECK, IN THE ONE FORM THAT SURVIVES WIDE CORRIDORS.
     *
     * Check (b) above walks outward from a tile of degree 1 — a corridor mouth
     * exactly one tile wide. That is the only kind of dead end a 1-wide lattice
     * can have, so on this board it is complete. It is also structurally BLIND
     * the moment a corridor is 2 or 3 tiles wide: a wide dead-end ROOM contains
     * no degree-1 tile anywhere in it, so (b) never inspects a single cell of
     * it and the maze reports PASS with a trap room in it. A player driven into
     * one by a hunter has no second exit, and nothing in the build would have
     * said so.
     *
     * The width-independent form is a REGION property rather than a walk: a
     * dead end is a piece of the board that hangs off ONE tile. So for every
     * open tile, flood the rest of the board without it and see what is left
     * stranded. Whatever gets cut off is reachable only through that single
     * choke point, at any width. The shipped 28x31 lattice scores 0 here — it
     * is fully 2-connected — so this costs it nothing and catches the class of
     * fault that arrives with the wider board.
     *
     * WHAT THIS DOES NOT CATCH, stated so the next reader does not trust it
     * further than it goes: it finds regions behind a ONE-tile choke. A wide
     * room whose mouth is TWO tiles wide is a 2-cut, and this will not see it —
     * proving that needs every adjacent PAIR of tiles removed, which is fine
     * offline but too slow to run at page load. That pair check belongs in the
     * authoring bench (_qa-layout.mjs), where a layout is designed once, not
     * here, where this runs on every load.
     *
     * Proven by mutation rather than assumed: sealing an avenue so the top of
     * the board hangs off one tile is caught here (268 tiles behind (1,1)) —
     * but ONLY after check (b) is disabled, because (b) fires first on the
     * 1-wide dead ends the same mutation creates. An untested check is
     * decoration; this one was isolated and watched to fail. */
    var openTiles = [];
    for (var or = 0; or < H; or++) for (var oc = 0; oc < W; oc++) {
      if (!isWall(grid, oc, or)) openTiles.push([oc, or]);
    }
    var anchor = [GATE.col, GATE.row];
    for (var t = 0; t < openTiles.length; t++) {
      var bc = openTiles[t][0], br = openTiles[t][1];
      if (bc === anchor[0] && br === anchor[1]) continue;
      var blocked = key(bc, br), vis = {}, st2 = [anchor], count = 1;
      vis[key(anchor[0], anchor[1])] = true;
      while (st2.length) {
        var cur2 = st2.pop();
        for (var d2 = 0; d2 < 4; d2++) {
          var n2c = wrapCol(cur2[0] + D[d2][0], cur2[1]), n2r = cur2[1] + D[d2][1];
          if (n2r < 0 || n2r >= H) continue;
          if (isWall(grid, n2c, n2r)) continue;
          var k2 = key(n2c, n2r);
          if (k2 === blocked || vis[k2]) continue;
          vis[k2] = true; count++; st2.push([n2c, n2r]);
        }
      }
      var stranded = openTiles.length - 1 - count;
      if (stranded > 4) {
        throw new Error('maze: ' + stranded + ' tiles are reachable only through the single tile (' +
          bc + ',' + br + ') — that is a dead end whatever its width');
      }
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
