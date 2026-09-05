"""S32 patch 4: THE MONSTERS ARE THE TIK (S26 §5b). A ghost dives from its patrol line onto the player when a
'tik' dot event fires, strikes, and returns. Presentation of an outcome the tape already decided; cannot be dodged."""
def rd(p): return open(p, 'rb').read().decode('utf-8')
def wr(p, s): open(p, 'wb').write(s.encode('utf-8'))
def rep(s, old, new):
    assert s.count(old) == 1, (old[:70], s.count(old)); return s.replace(old, new)

s = rd('js/xlplay.js')

# constants
s = rep(s, """  var GHOST_SPEED_CELLS_PER_S = 2.4;
  var GHOST_SHADOW_ALPHA = 0.22;""", """  var GHOST_SPEED_CELLS_PER_S = 2.4;
  var GHOST_SHADOW_ALPHA = 0.22;
  /* THE TIK (S26 §5b, Tim: "the monsters are the tik — a tax, never a death; they FLY"). On a 'tik' /
   * 'runup-tik' dot event the next ghost in turn leaves its patrol line, dives at the player, STRIKES
   * and flies back. The meter already moved on the event (11a: the HUD is the event's own number);
   * the dive is the picture of the blow the tape dealt. It tracks the player's CURRENT position while
   * it flies and lands at TIK_DIVE_MS whatever the player does — it can never look dodgeable. Pure
   * function of play.clockMs and the player's position; indexed by nothing that pays. */
  var TIK_DIVE_MS = 460;                // patrol line -> the player
  var TIK_STRIKE_MS = 140;              // the blow: the ghost squashes, a warm ring flashes on the player
  var TIK_RETURN_MS = 620;              // back to the patrol line
  var TIK_FLASH = 'rgba(255,120,60,0.55)';""")

# state
s = rep(s, """    hudHold: null,                      // the frozen readout while a Buster closes""",
           """    hudHold: null,                      // the frozen readout while a Buster closes
    tik: null,                          // the ghost strike in flight: { ghost, atMs, from:[x,y] screen }
    tikCount: 0,                        // which ghost's turn it is""")

# hook: the dot event's verb
s = rep(s, """        play.meterBps = evt.multiplierBps;
        break;
""", """        play.meterBps = evt.multiplierBps;
        if (evt.verb && evt.verb.indexOf('tik') >= 0) onTik();
        break;
""")

# reset
s = rep(s, """    play.hunterFacing = HUNTER_FACING_AT_SPAWN;""", """    play.hunterFacing = HUNTER_FACING_AT_SPAWN;
    play.tik = null; play.tikCount = 0;""")

# the strike itself + screen-space ghost poses
s = rep(s, """  function drawGhosts(ctx) {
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
      var sq = cellPx(Math.max(0, Math.min(56, Math.round(p.x))), Math.max(0, Math.min(28, Math.round(p.y))));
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
""", """  /** A tik was dealt: the next ghost leaves its line. */
  function onTik() {
    var i = play.tikCount % GHOST_COLOURS.length;
    play.tikCount += 1;
    var p = ghostPose(i);
    var xy = B.cellToScreen(p.x, p.y);
    play.tik = { ghost: i, atMs: play.clockMs, from: [xy[0], xy[1]] };
  }

  function easeInOut(t) { return t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t); }

  /** Ghost i on screen: patrol pose, or — while it is the one striking — the dive/strike/return
   *  over the player's current position. Returns {x, y, sq, dir, squash, strike, phase}. */
  function ghostScreen(i) {
    var p = ghostPose(i);
    var xy = B.cellToScreen(p.x, p.y);
    var sq = cellPx(Math.max(0, Math.min(56, Math.round(p.x))), Math.max(0, Math.min(28, Math.round(p.y))));
    var out = { x: xy[0], y: xy[1], sq: sq, dir: p.dir, squash: 0, strike: false, lift: GHOST_ART_LIFT_CELLS };
    var k = play.tik;
    if (!k || k.ghost !== i) return out;
    var t = play.clockMs - k.atMs;
    var total = TIK_DIVE_MS + TIK_STRIKE_MS + TIK_RETURN_MS;
    if (t >= total) { play.tik = null; return out; }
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
    return out;
  }

  /** layer 'idle' draws the ghosts on their lines (under the player); layer 'strike' draws the
   *  one that is diving (over the player). */
  function drawGhosts(ctx, layer) {
    if (!ghostsReady()) return;
    var frame = Math.floor(play.clockMs / 1000 * PLAYER_ART_FPS) % PLAYER_ART_FRAMES;
    var sx = (frame % PLAYER_ART_COLS) * GHOST_ART_BOX;
    var sy = Math.floor(frame / PLAYER_ART_COLS) * GHOST_ART_BOX;
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    for (var i = 0; i < GHOST_COLOURS.length; i++) {
      var striking = !!play.tik && play.tik.ghost === i;
      if ((layer === 'strike') !== striking) continue;
      var g = ghostScreen(i);
      var ra = GHOST_ART_RADIUS_CELLS * g.sq;
      var wsq = 1 + 0.18 * g.squash, hsq = 1 - 0.22 * g.squash;
      if (g.strike) {
        ctx.fillStyle = TIK_FLASH;
        ctx.beginPath(); ctx.arc(g.x, g.y, ra * (0.6 + 0.5 * g.squash), 0, TAU); ctx.fill();
      }
      ctx.fillStyle = 'rgba(0,0,0,' + GHOST_SHADOW_ALPHA + ')';
      ctx.beginPath();
      ctx.ellipse(g.x, g.y + 0.3 * g.sq, PLAYER_SHADOW_RX_CELLS * g.sq * 0.8, PLAYER_SHADOW_RY_CELLS * g.sq * 0.8, 0, 0, TAU);
      ctx.fill();
      ctx.drawImage(art.ghost[GHOST_COLOURS[i]][g.dir], sx, sy, GHOST_ART_BOX, GHOST_ART_BOX,
                    g.x - ra * wsq, g.y - g.lift * g.sq - ra * hsq, 2 * ra * wsq, 2 * ra * hsq);
    }
    ctx.restore();
  }
""")
# draw order
s = rep(s, """  function draw(ctx) {
    var view = hud();
    drawGhosts(ctx);
""", """  function draw(ctx) {
    var view = hud();
    drawGhosts(ctx, 'idle');
""")
s = rep(s, """    var pp = screenPos();
    var alpha = roundRunning() || play.hunter ? 1 : PLAYER_IDLE_ALPHA;
    drawPlayer(ctx, pp[0], pp[1], cellPx(play.col, play.row), alpha);
""", """    var pp = screenPos();
    var alpha = roundRunning() || play.hunter ? 1 : PLAYER_IDLE_ALPHA;
    drawPlayer(ctx, pp[0], pp[1], cellPx(play.col, play.row), alpha);
    drawGhosts(ctx, 'strike');
""")
wr('js/xlplay.js', s)
print('tik strike patched')
