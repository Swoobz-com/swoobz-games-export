"""S32 patch 6: the tik as a CHASE (Tim: 'hij loopt in de gang en rent met snellere speed op je af, pakt je multi af en loopt weer verder').
The nearest ghost (by lane distance) sprints along the lanes to the player's current square, strikes on contact, then walks on."""
def rd(p): return open(p, 'rb').read().decode('utf-8')
def wr(p, s): open(p, 'wb').write(s.encode('utf-8'))
def rep(s, old, new):
    assert s.count(old) == 1, (old[:70], s.count(old)); return s.replace(old, new)

s = rd('js/xlplay.js')

# constants: dive -> chase
s = rep(s, """  var TIK_DIVE_MS = 460;                // patrol line -> the player
  var TIK_STRIKE_MS = 140;              // the blow: the ghost squashes, a warm ring flashes on the player
  var TIK_RETURN_MS = 620;              // back to the patrol line
  var TIK_FLASH = 'rgba(255,120,60,0.55)';""", """  /* S32 (Tim, later): not a dive — a CHASE. The nearest ghost by LANE distance sprints along the
   * lanes at TIK_RUN_CELLS_PER_S toward the player's current square (a breadth-first path, replanned
   * every square), strikes on contact (TIK_STRIKE_MS: squash + a warm ring), then walks on at its
   * normal pace. The meter already moved on the event; this is the picture of the blow. The money
   * cannot be saved by running: the sprint is four times the player's speed. */
  var TIK_RUN_CELLS_PER_S = 28.0;
  var TIK_STRIKE_MS = 180;
  var TIK_FLASH = 'rgba(255,120,60,0.55)';""")

# onTik: nearest by lane distance, start the chase
s = rep(s, """  function onTik() {
    if (!play.ghosts) ghostsInit();
    var pp = screenPos(), i = 0, best = Infinity;
    for (var k = 0; k < GHOST_COLOURS.length; k++) {
      var q = ghostPose(k), qxy = B.cellToScreen(q.x, q.y);
      var dd = (qxy[0] - pp[0]) * (qxy[0] - pp[0]) + (qxy[1] - pp[1]) * (qxy[1] - pp[1]);
      if (dd < best) { best = dd; i = k; }
    }
    play.tikCount += 1;
    var p = ghostPose(i);
    var xy = B.cellToScreen(p.x, p.y);
    play.tik = { ghost: i, atMs: play.clockMs, from: [xy[0], xy[1]] };
  }
""", """  /** Breadth-first lane distances from a square (no tunnel), as a flat Int16Array over the MOVE grid. */
  function laneDistances(col, row) {
    var W = B.MOVE.cols, H = B.MOVE.rows, dist = new Int16Array(W * H); dist.fill(-1);
    var q = [[col, row]], head = 0; dist[row * W + col] = 0;
    while (head < q.length) {
      var c = q[head][0], r = q[head][1]; head++;
      var d0 = dist[r * W + c];
      for (var k = 0; k < 4; k++) {
        var nc = c + GHOST_DIRS[k][0], nr = r + GHOST_DIRS[k][1];
        if (nc < 0 || nc >= W || nr < 0 || nr >= H) continue;
        if (dist[nr * W + nc] >= 0 || !B.isWalkable(nc, nr)) continue;
        dist[nr * W + nc] = d0 + 1; q.push([nc, nr]);
      }
    }
    return dist;
  }

  function onTik() {
    if (!play.ghosts) ghostsInit();
    if (play.tik) return;                       // one chase at a time: the runner already out is the blow
    var dist = laneDistances(play.col, play.row), W = B.MOVE.cols;
    var i = 0, best = Infinity;
    for (var k = 0; k < play.ghosts.length; k++) {
      var g = play.ghosts[k], d = dist[g.row * W + g.col];
      if (d >= 0 && d < best) { best = d; i = k; }
    }
    play.tikCount += 1;
    play.tik = { ghost: i, atMs: play.clockMs, strikeAtMs: null };
  }
""")

# updateGhosts: the chasing ghost sprints along the BFS path; strike on contact; then resume
s = rep(s, """  function updateGhosts(dtMs) {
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
  }""", """  /** The chaser's next direction: the open neighbour with the smallest lane distance to the player. */
  function chasePick(g, dist) {
    var W = B.MOVE.cols, best = null, bd = Infinity;
    for (var k = 0; k < 4; k++) {
      var d = GHOST_DIRS[k], nc = g.col + d[0], nr = g.row + d[1];
      if (!ghostOpen(g.col, g.row, d)) continue;
      var dd = dist[nr * W + nc];
      if (dd >= 0 && dd < bd) { bd = dd; best = d; }
    }
    return best;
  }

  function updateGhosts(dtMs) {
    if (!play.ghosts) ghostsInit();
    var k = play.tik;
    if (k && k.strikeAtMs !== null && play.clockMs - k.strikeAtMs >= TIK_STRIKE_MS) play.tik = k = null;   // the blow is dealt; walk on
    var chaseDist = (k && k.strikeAtMs === null) ? laneDistances(play.col, play.row) : null;
    for (var i = 0; i < play.ghosts.length; i++) {
      var g = play.ghosts[i];
      var chasing = !!k && k.ghost === i;
      if (chasing && k.strikeAtMs !== null) continue;   // striking: it stands on the player for TIK_STRIKE_MS
      var left = (chasing ? TIK_RUN_CELLS_PER_S : GHOST_SPEED_CELLS_PER_S) * (dtMs / 1000), guard = 0;
      while (left > 0 && guard++ < 128) {
        if (chasing && g.col === play.col && g.row === play.row) { k.strikeAtMs = play.clockMs; g.prog = 0; g.dir = null; break; }
        if (!g.dir) { g.dir = chasing ? chasePick(g, chaseDist) : ghostPick(g); g.step += 1; if (!g.dir) break; }
        var need = 1 - g.prog;
        if (left < need) { g.prog += left; break; }
        left -= need;
        g.col += g.dir[0]; g.row += g.dir[1]; g.prog = 0;
        g.step += 1;
        if (chasing && g.col === play.col && g.row === play.row) { k.strikeAtMs = play.clockMs; g.dir = null; break; }
        g.dir = chasing ? chasePick(g, chaseDist) : ghostPick(g);
      }
    }
  }""")

# ghostScreen: lane position always; squash + strike flag during the blow
s = rep(s, """    var k = play.tik;
    if (!k || k.ghost !== i) return out;
    var t = play.clockMs - k.atMs;
    var total = TIK_DIVE_MS + TIK_STRIKE_MS + TIK_RETURN_MS;
    if (t >= total) return out;
    var pp = screenPos();
    var ps = cellPx(play.col, play.row);
    var target = [pp[0], pp[1] - PLAYER_ART_LIFT_CELLS * ps * 0.5];
    var here = [xy[0], xy[1]];
    var u, x, y;
    if (t < TIK_DIVE_MS) {
      u = easeInOut(t / TIK_DIVE_MS);
      x = k.from[0] + (target[0] - k.from[0]) * u; y = k.from[1] + (target[1] - k.from[1]) * u;
      out.lift = GHOST_ART_LIFT_CELLS * (1 - u) + 0.25 * u;
    } else if (t < TIK_DIVE_MS + TIK_STRIKE_MS) {
      u = (t - TIK_DIVE_MS) / TIK_STRIKE_MS;
      x = target[0]; y = target[1]; out.strike = true; out.squash = Math.sin(u * Math.PI); out.lift = 0.25;
    } else {
      u = easeInOut((t - TIK_DIVE_MS - TIK_STRIKE_MS) / TIK_RETURN_MS);
      x = target[0] + (here[0] - target[0]) * u; y = target[1] + (here[1] - target[1]) * u;
      out.lift = 0.25 * (1 - u) + GHOST_ART_LIFT_CELLS * u;
    }
    out.x = x; out.y = y; out.sq = ps > sq ? sq + (ps - sq) * (t < TIK_DIVE_MS ? u : 1) : sq;
    out.dir = (target[0] - k.from[0]) > 0 ? 'R' : 'L';
    if (t >= TIK_DIVE_MS + TIK_STRIKE_MS) out.dir = (here[0] - target[0]) > 0 ? 'R' : 'L';
    return out;""", """    var k = play.tik;
    if (!k || k.ghost !== i) return out;
    out.chasing = true;
    if (k.strikeAtMs !== null) {
      var u = Math.min(1, (play.clockMs - k.strikeAtMs) / TIK_STRIKE_MS);
      out.strike = true; out.squash = Math.sin(u * Math.PI); out.lift = 0.30;
      var pp = screenPos(); out.x = pp[0]; out.y = pp[1];   // on the player, where the blow lands
    } else {
      out.lift = GHOST_ART_LIFT_CELLS * 0.8;                 // running low
    }
    return out;""")

# the strike layer draws the chaser (over the player) the whole chase
s = rep(s, """      var striking = !!play.tik && play.tik.ghost === i;
      if ((layer === 'strike') !== striking) continue;""", """      var striking = !!play.tik && play.tik.ghost === i;   // the chaser is drawn over the player for the whole run
      if ((layer === 'strike') !== striking) continue;""")

# update(): the clock-ended tik line referred to the dive constants
s = rep(s, "    if (play.tik && play.clockMs - play.tik.atMs >= TIK_DIVE_MS + TIK_STRIKE_MS + TIK_RETURN_MS) play.tik = null;   // ends on the clock, not in the paint (9e: hidden ghosts must not keep the loop alive)\n",
           "")
s = rep(s, "    if (play.tik) return true;          // a ghost is diving: the strike has to land and the ghost fly back (S32)",
           "    if (play.tik) return true;          // a ghost is chasing: the blow has to land (S32)")
wr('js/xlplay.js', s)
print('chase patched')
