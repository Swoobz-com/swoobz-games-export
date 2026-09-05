"""S32 patch 3: walk during a Buster (money frozen), lunge at the player's current square, the ghost layer, single hover."""
def rd(p): return open(p, 'rb').read().decode('utf-8')
def wr(p, s): open(p, 'wb').write(s.encode('utf-8'))
def rep(s, old, new):
    assert s.count(old) == 1, (old[:70], s.count(old)); return s.replace(old, new)

s = rd('js/xlplay.js')

# 1. movement during a Buster: the walker moves, the ROUND holds (no eat, no grab)
s = rep(s, """  function stepMovement(dtMs) {
    if (play.hunter) return;            // the world holds while a Buster closes
    if (!roundRunning()) return;

    /* A stall is retried before anything moves. */
    if (play.stalled) {
      if (!consumeHere()) return;
      onArrive();
      if (play.hunter) return;
    }
""", """  function stepMovement(dtMs) {
    /* S32 (Tim: "als de warden komt kan ik niet lopen, fix dat"): the WALKER moves while a Buster
     * closes, the ROUND does not. No dot is eaten and no rope is asked for until the Buster has
     * resolved — so nothing that pays can be reached by running during the pause (the S28 hazard:
     * moving during the hunter pause towards the appendix would make the outcome skill-based). The
     * Buster lunges at the square the player is on when it strikes (updateHunter). */
    var held = !!play.hunter;
    if (!roundRunning()) return;

    /* A stall is retried before anything moves. */
    if (play.stalled && !held) {
      if (!consumeHere()) return;
      onArrive();
      if (play.hunter) return;
    }
""")
s = rep(s, """      play.col = n[0]; play.row = n[1]; play.prog = 0;
      if (n[2]) play.tunnelWraps += 1;

      if (!consumeHere()) return;       // stalled: hold on this square
      onArrive();
      if (play.hunter) return;          // a Buster fired on that dot
      if (!roundRunning()) { play.dir = null; return; }
""", """      play.col = n[0]; play.row = n[1]; play.prog = 0;
      if (n[2]) play.tunnelWraps += 1;

      if (!held) {
        if (!consumeHere()) return;     // stalled: hold on this square
        onArrive();
        if (play.hunter) return;        // a Buster fired on that dot
        if (!roundRunning()) { play.dir = null; return; }
      }
""")
# the round's world-hold: when the Buster resolves and the player stands on an uneaten square, the next
# consume happens on the next arrival (stepMovement only consumes on arrival) — but a player parked mid-pause
# on a dot must not silently keep it: retry as a stall when the hold lifts.
s = rep(s, """    play.hudHold = null;                // the world starts again, for both
    h.t = 0;
    if (h.script === 'B') {
      h.stage = wasFake ? 'withdraw' : 'approach2';
    } else {
      h.stage = wasFake ? 'withdraw' : 'lunge';
    }
  }
""", """    play.hudHold = null;                // the world starts again, for both
    h.t = 0;
    if (h.script === 'B') {
      h.stage = wasFake ? 'withdraw' : 'approach2';
    } else {
      h.stage = wasFake ? 'withdraw' : 'lunge';
    }
    if (h.stage === 'lunge') aimLunge(h);
  }

  /** S32: the lunge lands on the square the PLAYER IS ON when it starts, not on the square it
   *  stood on when the Buster fired — the walker may have moved during the pause. The last cell
   *  of the leg being lunged is rewritten; 'caught' reads the same cell. A parked player (every
   *  gate) leaves it unchanged, so a fake and a real stay byte-identical (13k). */
  function aimLunge(h) {
    var onLeg2 = h.script === 'B';
    var path = onLeg2 ? h.path2 : h.path;
    var n = onLeg2 ? h.approachSteps2 : h.approachSteps;
    if (path && path.length > n + 1) path[n + 1] = [play.col, play.row];
  }
""")
s = rep(s, "      if (h.t >= h.approachMs2) { h.t = h.approachMs2; h.stage = 'lunge'; h.t = 0; }",
           "      if (h.t >= h.approachMs2) { h.t = h.approachMs2; h.stage = 'lunge'; h.t = 0; aimLunge(h); }")

# 2. single hover: the sheets carry the hover; the engine bob is off
s = rep(s, "  var PLAYER_BOB_FRAC = 0.09;           // bob amplitude as a fraction of the drawn radius",
           "  var PLAYER_BOB_FRAC = 0.0;            // bob amplitude as a fraction of the drawn radius (0.09 -> 0 S32: the Blender sheets carry the hover; two stacked oscillations read as jitter)")
s = rep(s, "  var HUNTER_ART_BOB_FRAC = 0.06;", "  var HUNTER_ART_BOB_FRAC = 0.0;        // the sheet hovers; see PLAYER_BOB_FRAC")

# 3. the ghost layer: four flying ghosts on fixed rounds, a pure function of play.clockMs, no money, no collision
s = rep(s, """  var HUNTER_FACING_AT_SPAWN = 'D';
""", """  var HUNTER_FACING_AT_SPAWN = 'D';

  /* THE GHOSTS (S32, Tim: "voeg ook alle andere monsters toe"). Four flying ghosts from the
   * Blender cast (assets/ghosts-small, 128-box copies of assets/ghost-<colour> so the plate is not
   * pushed out of texture memory — S28's 13k lesson). They have NO entity in the round: the tik is a
   * money event in js/xlround.js, and Tim has not ruled how monsters take part. Until he does they
   * are AMBIENT — each flies a fixed rectangular round over the board, ignoring walls, its position a
   * pure function of play.clockMs (same in any two runs, indexed by nothing that pays). They are
   * drawn under the player and the hunter. To make them mean something, give them an entity; do not
   * hang money on this layer. */
  var GHOST_COLOURS = ['cyan', 'violet', 'pink', 'white'];
  var GHOST_ART_SRC = function (c, k) { return 'assets/ghosts-small/' + c + '_' + k + '.png'; };
  var GHOST_ART_BOX = 128;
  var GHOST_ART_RADIUS_CELLS = 1.25;    // manifest.art_radius_cells
  var GHOST_ART_LIFT_CELLS = 0.95;      // they FLY: higher than the walkers
  var GHOST_SPEED_CELLS_PER_S = 2.4;
  var GHOST_SHADOW_ALPHA = 0.22;
  /* the rounds: [x0, y0, x1, y1] in MOVE cells (57x29 grid), one per colour, and a phase offset */
  var GHOST_ROUNDS = [
    { rect: [4, 3, 24, 12], phase: 0.00 },
    { rect: [32, 3, 52, 12], phase: 0.25 },
    { rect: [4, 16, 24, 25], phase: 0.50 },
    { rect: [32, 16, 52, 25], phase: 0.75 },
  ];
""")
s = rep(s, """    hunterRaw: { U: null, D: null, L: null, R: null },
    hunter: { U: null, D: null, L: null, R: null },
    hunterLoaded: 0,
""", """    hunterRaw: { U: null, D: null, L: null, R: null },
    hunter: { U: null, D: null, L: null, R: null },
    hunterLoaded: 0,
    ghost: {},                                            // ghost[colour][facing] = Image, raw (they are bright; no light)
    ghostLoaded: 0,
""")
s = rep(s, """    PLAYER_ART_KEYS.forEach(function (k) {
      art.hunterRaw[k] = loadImage('hunter walk_' + k, HUNTER_ART_SRC[k], function () {
        buildHunterSprite(k);
      });
    });
""", """    PLAYER_ART_KEYS.forEach(function (k) {
      art.hunterRaw[k] = loadImage('hunter walk_' + k, HUNTER_ART_SRC[k], function () {
        buildHunterSprite(k);
      });
    });
    GHOST_COLOURS.forEach(function (c) {
      art.ghost[c] = { U: null, D: null, L: null, R: null };
      PLAYER_ART_KEYS.forEach(function (k) {
        var im = loadImage('ghost ' + c + ' ' + k, GHOST_ART_SRC(c, k), function () { art.ghost[c][k] = im; art.ghostLoaded += 1; });
      });
    });
""")
s = rep(s, """  /** Everything this layer puts on the board, in one call, over the board. */
  function draw(ctx) {
    var view = hud();
""", """  function ghostsReady() { return art.ghostLoaded >= GHOST_COLOURS.length * PLAYER_ART_KEYS.length; }

  /** Where ghost i is at this instant: a point on its rectangle, in cell coordinates, plus the
   *  direction it is flying. Perimeter parametrised by distance so the speed is constant. */
  function ghostPose(i) {
    var g = GHOST_ROUNDS[i], r = g.rect;
    var w = r[2] - r[0], hgt = r[3] - r[1], per = 2 * (w + hgt);
    var d = ((play.clockMs / 1000 * GHOST_SPEED_CELLS_PER_S) + g.phase * per) % per;
    var x, y, dir;
    if (d < w) { x = r[0] + d; y = r[1]; dir = 'R'; }
    else if (d < w + hgt) { x = r[2]; y = r[1] + (d - w); dir = 'D'; }
    else if (d < 2 * w + hgt) { x = r[2] - (d - w - hgt); y = r[3]; dir = 'L'; }
    else { x = r[0]; y = r[3] - (d - 2 * w - hgt); dir = 'U'; }
    return { x: x, y: y, dir: dir };
  }

  function drawGhosts(ctx) {
    if (!ghostsReady()) return;
    var frame = Math.floor(play.clockMs / 1000 * PLAYER_ART_FPS) % PLAYER_ART_FRAMES;
    var sx = (frame % PLAYER_ART_COLS) * GHOST_ART_BOX;
    var sy = Math.floor(frame / PLAYER_ART_COLS) * GHOST_ART_BOX;
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    for (var i = 0; i < GHOST_COLOURS.length; i++) {
      var p = ghostPose(i);
      var xy = B.cellToScreen(p.x, p.y);
      var sq = cellPx(Math.round(p.x), Math.round(p.y));
      var ra = GHOST_ART_RADIUS_CELLS * sq;
      ctx.fillStyle = 'rgba(0,0,0,' + GHOST_SHADOW_ALPHA + ')';
      ctx.beginPath();
      ctx.ellipse(xy[0], xy[1] + 0.3 * sq, PLAYER_SHADOW_RX_CELLS * sq * 0.8, PLAYER_SHADOW_RY_CELLS * sq * 0.8, 0, 0, TAU);
      ctx.fill();
      ctx.drawImage(art.ghost[GHOST_COLOURS[i]][p.dir], sx, sy, GHOST_ART_BOX, GHOST_ART_BOX,
                    xy[0] - ra, xy[1] - GHOST_ART_LIFT_CELLS * sq - ra, 2 * ra, 2 * ra);
    }
    ctx.restore();
  }

  /** Everything this layer puts on the board, in one call, over the board. */
  function draw(ctx) {
    var view = hud();
    drawGhosts(ctx);
""")
# the frame loop must keep running while ghosts fly: live() asks this layer whether anything moves
wr('js/xlplay.js', s)
print('patched xlplay.js')
