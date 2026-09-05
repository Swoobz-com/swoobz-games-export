"""S32 patch 7: ALIVENESS E1-E4/E6 (docs/ALIVENESS-MARIO-PARTY.md). Draw-time only: squash/stretch on start/stop, lean into
movement, idle breath, hit recoil on a tik, eased. Nothing here touches timing, position or money; the walker's cell-to-cell
motion is untouched. All from play.clockMs, the walker's own speed state and the hunter's own clock (13k)."""
def rd(p): return open(p, 'rb').read().decode('utf-8')
def wr(p, s): open(p, 'wb').write(s.encode('utf-8'))
def rep(s, old, new):
    assert s.count(old) == 1, (old[:70], s.count(old)); return s.replace(old, new)

s = rd('js/xlplay.js')

# constants
s = rep(s, """  var PLAYER_SHADOW_DROP_CELLS = 0.82;""", """  var PLAYER_SHADOW_DROP_CELLS = 0.82;
  /* ALIVENESS (S32, docs/ALIVENESS-MARIO-PARTY.md). Draw-time deformations of the sprite, never of the
   * walker: anticipation squash when a walk starts, an overshoot that settles when it stops, a lean into
   * the direction of travel, a slow breath when parked, a recoil when a tik lands. Every value is a
   * module constant and every phase is a function of play.clockMs or the walker's own state. */
  var ALIVE_START_MS = 140;             // anticipation: squash then stretch as the walk begins
  var ALIVE_STOP_MS = 240;              // settle: an overshoot that eases out when the walk ends
  var ALIVE_SQUASH = 0.12;              // scale amplitude of the start/stop beats
  var ALIVE_LEAN_DEG = 5;               // lean into the direction of travel while walking
  var ALIVE_BREATH_HZ = 0.9;            // idle breath
  var ALIVE_BREATH = 0.03;              // its amplitude
  var ALIVE_HIT_MS = 420;               // the recoil after a tik lands on the player
  var ALIVE_HIT_SQUASH = 0.20;
  var ALIVE_HIT_FLASH = 'rgba(255,240,220,0.55)';""")

# state
s = rep(s, """    tik: null,                          // the ghost strike in flight: { ghost, atMs, from:[x,y] screen }""",
           """    tik: null,                          // the ghost chase: { ghost, atMs, strikeAtMs }
    wasMoving: false, moveEdgeMs: -1e9, // when the walker last started or stopped (draw-time beats)
    hitAtMs: -1e9,                      // when a tik last landed on the player""")

# reset
s = rep(s, "    play.tik = null; play.tikCount = 0; play.ghosts = null;",
           "    play.tik = null; play.tikCount = 0; play.ghosts = null;\n    play.wasMoving = false; play.moveEdgeMs = -1e9; play.hitAtMs = -1e9;")

# the strike lands on the player: mark it
s = rep(s, "        if (chasing && g.col === play.col && g.row === play.row) { k.strikeAtMs = play.clockMs; g.prog = 0; g.dir = null; break; }",
           "        if (chasing && g.col === play.col && g.row === play.row) { k.strikeAtMs = play.clockMs; play.hitAtMs = play.clockMs; g.prog = 0; g.dir = null; break; }")
s = rep(s, "        if (chasing && g.col === play.col && g.row === play.row) { k.strikeAtMs = play.clockMs; g.dir = null; break; }",
           "        if (chasing && g.col === play.col && g.row === play.row) { k.strikeAtMs = play.clockMs; play.hitAtMs = play.clockMs; g.dir = null; break; }")

# movement edges: recorded in update() from the walker's own state
s = rep(s, """    updateHunter(dtMs);
    stepMovement(dtMs);
    updateGhosts(dtMs);""", """    updateHunter(dtMs);
    stepMovement(dtMs);
    updateGhosts(dtMs);
    var movingNow = !!play.dir && roundRunning();
    if (movingNow !== play.wasMoving) { play.wasMoving = movingNow; play.moveEdgeMs = play.clockMs; }""")

# the deformation, computed once per draw
s = rep(s, """  function drawPlayer(ctx, x, y, s, alpha) {
    if (!playerArtReady()) {""", """  function easeOutBack(t) { var c = 1.70158; t = t - 1; return t * t * ((c + 1) * t + c) + 1; }

  /** The thief's draw-time deformation: {sx, sy, rot} — scale about the base and a lean, from the
   *  walker's own state and the clock. */
  function playerAlive() {
    var t = play.clockMs, moving = !!play.dir && roundRunning();
    var sx = 1, sy = 1, rot = 0;
    var since = t - play.moveEdgeMs;
    if (moving) {
      if (since < ALIVE_START_MS) {           // anticipation: squash first, then a stretch into the run
        var u = since / ALIVE_START_MS, k = Math.sin(u * Math.PI);
        sy *= 1 - ALIVE_SQUASH * k * (u < 0.5 ? 1 : -0.6); sx *= 1 + ALIVE_SQUASH * 0.6 * k * (u < 0.5 ? 1 : -0.6);
      }
      rot = (play.dir[0] || 0) * ALIVE_LEAN_DEG * Math.PI / 180 * Math.min(1, since / ALIVE_START_MS);
    } else {
      if (since < ALIVE_STOP_MS) {            // settle: an overshoot that eases back
        var v = since / ALIVE_STOP_MS, o = (easeOutBack(v) - 1);
        sy *= 1 - ALIVE_SQUASH * 0.8 * o * 3; sx *= 1 + ALIVE_SQUASH * 0.5 * o * 3;
      } else {                                // breath
        var b = Math.sin(t / 1000 * ALIVE_BREATH_HZ * TAU);
        sy *= 1 + ALIVE_BREATH * b; sx *= 1 - ALIVE_BREATH * 0.6 * b;
      }
    }
    var hit = t - play.hitAtMs;
    if (hit >= 0 && hit < ALIVE_HIT_MS) {     // the recoil: squash hard, then wobble out
      var w = hit / ALIVE_HIT_MS, dec = Math.exp(-4 * w);
      sy *= 1 - ALIVE_HIT_SQUASH * dec * Math.cos(w * Math.PI * 3); sx *= 1 + ALIVE_HIT_SQUASH * 0.7 * dec * Math.cos(w * Math.PI * 3);
      rot += 0.10 * dec * Math.sin(w * Math.PI * 4);
    }
    return { sx: sx, sy: sy, rot: rot, hitFlash: (hit >= 0 && hit < 120) ? 1 - hit / 120 : 0 };
  }

  function drawPlayer(ctx, x, y, s, alpha) {
    if (!playerArtReady()) {""")

# apply it in drawPlayer's sprite draw: scale about the sprite's base, lean about the base
s = rep(s, """    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(art.player[playerFacing()], sx, sy, PLAYER_ART_BOX, PLAYER_ART_BOX,
                  x - r, y - lift - r, 2 * r, 2 * r);
    ctx.restore();
  }""", """    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    var al = playerAlive();
    var baseY = y - lift + r * (PLAYER_ART_FIT_FRAC);   // the sprite's base line (where the cloak meets the ground)
    ctx.translate(x, baseY); ctx.rotate(al.rot); ctx.scale(al.sx, al.sy); ctx.translate(-x, -baseY);
    ctx.drawImage(art.player[playerFacing()], sx, sy, PLAYER_ART_BOX, PLAYER_ART_BOX,
                  x - r, y - lift - r, 2 * r, 2 * r);
    if (al.hitFlash > 0) {                    // lit, not tinted: a hot white wash on the character's own shape
      ctx.globalCompositeOperation = 'source-atop';
      ctx.globalAlpha = alpha * al.hitFlash;
      ctx.fillStyle = ALIVE_HIT_FLASH;
      ctx.fillRect(x - r, y - lift - r, 2 * r, 2 * r);
    }
    ctx.restore();
  }""")
s = rep(s, "  var PLAYER_ART_FPS = 24;              // sheet playback rate, frames/s (manifest.fps)",
           "  var PLAYER_ART_FPS = 24;              // sheet playback rate, frames/s (manifest.fps)\n  var PLAYER_ART_FIT_FRAC = 221 / 256;  // the sprite fills this much of its box (manifest.fit / box): its base sits at +FIT/2 of the box below the centre")

# ghosts: a lean + stretch while chasing, breath on four phases while walking; hunter: breath on h.t
s = rep(s, """      var g = ghostScreen(i);
      var ra = GHOST_ART_RADIUS_CELLS * g.sq;
      var wsq = 1 + 0.18 * g.squash, hsq = 1 - 0.22 * g.squash;""", """      var g = ghostScreen(i);
      var ra = GHOST_ART_RADIUS_CELLS * g.sq;
      var br = Math.sin(play.clockMs / 1000 * ALIVE_BREATH_HZ * TAU + i * 1.7);   // four phases: no two breathe together
      var wsq = (1 + 0.18 * g.squash) * (1 - ALIVE_BREATH * 0.6 * br), hsq = (1 - 0.22 * g.squash) * (1 + ALIVE_BREATH * br);
      if (g.chasing && !g.strike) { wsq *= 0.88; hsq *= 1.15; }           // the sprint: tall and narrow""")
wr('js/xlplay.js', s)
print('aliveness patched')
