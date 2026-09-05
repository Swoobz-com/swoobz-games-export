"""S32 patch 5: the ghosts WALK THE LANES like Pac-Man ghosts (Tim, overriding S26 'monsters fly' for the idle motion).
Deterministic lane walkers: spawn near the centre, at each square pick a walkable direction by a hash of (ghost, step),
never reverse unless dead-ended, no tunnel, no collision, no money. The tik still dives from the ghost's lane position."""
def rd(p): return open(p, 'rb').read().decode('utf-8')
def wr(p, s): open(p, 'wb').write(s.encode('utf-8'))
def rep(s, old, new):
    assert s.count(old) == 1, (old[:70], s.count(old)); return s.replace(old, new)

s = rd('js/xlplay.js')

s = rep(s, """  var GHOST_ART_LIFT_CELLS = 0.95;      // they FLY: higher than the walkers
  var GHOST_SPEED_CELLS_PER_S = 2.4;""", """  var GHOST_ART_LIFT_CELLS = 0.42;      // a hover over the lane (S32: Tim — 'ze moeten gewoon lopen zoals in Pac-Man'; the S26 'monsters fly' now only describes the tik dive)
  var GHOST_SPEED_CELLS_PER_S = 3.6;    // half the player's 7.2: a walker you can outpace
  var GHOST_SEED = 0x5aab;              // the lane walk is a hash of (this, ghost, step) — indexed by nothing that pays""")

# replace the rounds with lane walkers
s = rep(s, """  /* the rounds: [x0, y0, x1, y1] in MOVE cells (57x29 grid), one per colour, and a phase offset.
   * They patrol OUTSIDE the ring road, over the lava that surrounds the maze — a ghost over a lane
   * hides the dot under it, and the gate counts dots as ink (3a/5b/8a went red on 3 hidden dots).
   * A zero-height rect is a line: the ghost flies it back and forth. */
  var GHOST_ROUNDS = [
    { rect: [3, -2.6, 53, -2.6], phase: 0.00 },     // cyan — the top edge
    { rect: [59.2, 2, 59.2, 26], phase: 0.25 },     // violet — the right edge
    { rect: [3, 30.0, 53, 30.0], phase: 0.50 },     // pink — the bottom edge (30.6 was clipped by the canvas)
    { rect: [-3.2, 2, -3.2, 26], phase: 0.75 },     // white — the left edge
  ];""", """  /* THE LANE WALK. Each ghost is {col,row,dir,prog,step}; it walks the same walkability the player
   * has (B.isWalkable, no tunnel), at each square choosing among the open directions by a hash of
   * (GHOST_SEED, ghost, step) — never turning back unless the lane dead-ends. Pure function of the
   * walk so far and dt, so two runs of the same seed paint the same ghosts (13k). They spawn on the
   * first four lane squares found spiralling out from the board's centre. Over a lane a ghost hides
   * the dot under it — the gate's ink counts run with the layer hidden (__ghostsVisible). */
  var GHOST_DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];""")

# state
s = rep(s, """    ghostsHidden: false,                // dev hook: the gate's INK counts (dots, rope) must not see the ambient layer""",
           """    ghostsHidden: false,                // dev hook: the gate's INK counts (dots, rope) must not see the ambient layer
    ghosts: null,                       // the four lane walkers, built on first update""")

# replace ghostPose with the walker + update
s = rep(s, """  /** Where ghost i is at this instant: a point on its rectangle, in cell coordinates, plus the
   *  direction it is flying. Perimeter parametrised by distance so the speed is constant. */
  function ghostPose(i) {
    var g = GHOST_ROUNDS[i], r = g.rect;
    var w = r[2] - r[0], hgt = r[3] - r[1], per = 2 * (w + hgt);
    var d = ((play.clockMs / 1000 * GHOST_SPEED_CELLS_PER_S) + g.phase * per) % per;
    var x, y, dir;
    if (hgt === 0) {                    // a horizontal line, flown back and forth
      if (d < w) { x = r[0] + d; y = r[1]; dir = 'R'; } else { x = r[2] - (d - w); y = r[1]; dir = 'L'; }
    } else if (w === 0) {               // a vertical line
      if (d < hgt) { x = r[0]; y = r[1] + d; dir = 'D'; } else { x = r[0]; y = r[3] - (d - hgt); dir = 'U'; }
    } else if (d < w) { x = r[0] + d; y = r[1]; dir = 'R'; }
    else if (d < w + hgt) { x = r[2]; y = r[1] + (d - w); dir = 'D'; }
    else if (d < 2 * w + hgt) { x = r[2] - (d - w - hgt); y = r[3]; dir = 'L'; }
    else { x = r[0]; y = r[3] - (d - 2 * w - hgt); dir = 'U'; }
    return { x: x, y: y, dir: dir };
  }
""", """  function ghostHash(i, step) {
    var h = (GHOST_SEED ^ (i * 0x9e3779b1) ^ (step * 0x85ebca6b)) >>> 0;
    h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0; h = Math.imul(h ^ (h >>> 12), 0x297a2d39) >>> 0;
    return (h ^ (h >>> 15)) >>> 0;
  }
  function ghostOpen(col, row, d) {
    var c = col + d[0], r = row + d[1];
    if (c < 0 || c >= B.MOVE.cols) return false;         // no tunnel for the ghosts
    return B.isWalkable(c, r);
  }
  function ghostSpawnCells() {
    var cx = Math.floor(B.MOVE.cols / 2), cy = Math.floor(B.MOVE.rows / 2), out = [];
    for (var ring = 0; ring < 30 && out.length < GHOST_COLOURS.length; ring++) {
      for (var dx = -ring; dx <= ring && out.length < GHOST_COLOURS.length; dx++) {
        for (var dy = -ring; dy <= ring && out.length < GHOST_COLOURS.length; dy++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== ring) continue;
          var c = cx + dx, r = cy + dy;
          if (B.isWalkable(c, r) && !out.some(function (o) { return Math.abs(o[0] - c) + Math.abs(o[1] - r) < 4; })) out.push([c, r]);
        }
      }
    }
    return out;
  }
  function ghostsInit() {
    var cells = ghostSpawnCells();
    play.ghosts = GHOST_COLOURS.map(function (c, i) {
      var cell = cells[i] || cells[0] || [SPAWN[0], SPAWN[1]];
      return { col: cell[0], row: cell[1], dir: null, prog: 0, step: i * 7 };
    });
  }
  function ghostPick(g) {
    var open = [], back = g.dir ? [-g.dir[0], -g.dir[1]] : null;
    for (var k = 0; k < 4; k++) {
      var d = GHOST_DIRS[k];
      if (back && d[0] === back[0] && d[1] === back[1]) continue;
      if (ghostOpen(g.col, g.row, d)) open.push(d);
    }
    if (!open.length) return back && ghostOpen(g.col, g.row, back) ? back : null;
    return open[ghostHash(play.ghosts.indexOf(g), g.step) % open.length];
  }
  function updateGhosts(dtMs) {
    if (!play.ghosts) ghostsInit();
    var budget = GHOST_SPEED_CELLS_PER_S * (dtMs / 1000);
    for (var i = 0; i < play.ghosts.length; i++) {
      var g = play.ghosts[i];
      if (play.tik && play.tik.ghost === i) continue;   // the striking ghost stands where it left the lane
      var left = budget, guard = 0;
      while (left > 0 && guard++ < 64) {
        if (!g.dir) { g.dir = ghostPick(g); g.step += 1; if (!g.dir) break; }
        var need = 1 - g.prog;
        if (left < need) { g.prog += left; break; }
        left -= need;
        g.col += g.dir[0]; g.row += g.dir[1]; g.prog = 0;
        g.step += 1;
        var nd = ghostPick(g);
        g.dir = nd;
      }
    }
  }
  /** Where ghost i is at this instant, in cell coordinates (fractional along its segment) + facing. */
  function ghostPose(i) {
    if (!play.ghosts) ghostsInit();
    var g = play.ghosts[i];
    var x = g.col + (g.dir ? g.dir[0] * g.prog : 0), y = g.row + (g.dir ? g.dir[1] * g.prog : 0);
    var dir = g.dir ? facingOf(g.dir) : 'D';
    return { x: x, y: y, dir: dir };
  }
""")

# drive the walk from update()
s = rep(s, """    updateHunter(dtMs);
    stepMovement(dtMs);""", """    updateHunter(dtMs);
    stepMovement(dtMs);
    updateGhosts(dtMs);""")

# reset: fresh spawn each round
s = rep(s, "    play.tik = null; play.tikCount = 0;", "    play.tik = null; play.tikCount = 0; play.ghosts = null;")

# the tik: the NEAREST ghost strikes
s = rep(s, """  function onTik() {
    var i = play.tikCount % GHOST_COLOURS.length;
    play.tikCount += 1;""", """  function onTik() {
    if (!play.ghosts) ghostsInit();
    var pp = screenPos(), i = 0, best = Infinity;
    for (var k = 0; k < GHOST_COLOURS.length; k++) {
      var q = ghostPose(k), qxy = B.cellToScreen(q.x, q.y);
      var dd = (qxy[0] - pp[0]) * (qxy[0] - pp[0]) + (qxy[1] - pp[1]) * (qxy[1] - pp[1]);
      if (dd < best) { best = dd; i = k; }
    }
    play.tikCount += 1;""")

# the strike's screen size: it walks the same lanes, so no cell clamp needed but keep it safe
s = rep(s, "    var sq = cellPx(Math.max(0, Math.min(56, Math.round(p.x))), Math.max(0, Math.min(28, Math.round(p.y))));\n    var out = { x: xy[0], y: xy[1], sq: sq, dir: p.dir, squash: 0, strike: false, lift: GHOST_ART_LIFT_CELLS };",
           "    var sq = cellPx(Math.max(0, Math.min(B.MOVE.cols - 1, Math.round(p.x))), Math.max(0, Math.min(B.MOVE.rows - 1, Math.round(p.y))));\n    var out = { x: xy[0], y: xy[1], sq: sq, dir: p.dir, squash: 0, strike: false, lift: GHOST_ART_LIFT_CELLS };")
# the frame loop: walking ghosts are a moving picture while the round runs; parked ghosts hold when it does not
s = rep(s, "    if (play.tik) return true;          // a ghost is diving: the strike has to land and the ghost fly back (S32)",
           "    if (play.tik) return true;          // a ghost is diving: the strike has to land and the ghost fly back (S32)\n    if (play.ghosts && roundRunning()) return true;   // the ghosts walk while the round runs (S32)")
wr('js/xlplay.js', s)
print('lane walkers patched')
