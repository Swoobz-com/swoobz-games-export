"""S32 wiring patch: warden sheets in drawHunter, rope drop/hang sheets in drawRope, pellet sprites in boardxl.
Byte-safe (LF preserved). Every anchor asserted once."""
import json

def rd(p): return open(p, 'rb').read().decode('utf-8')
def wr(p, s): open(p, 'wb').write(s.encode('utf-8'))
def rep(s, old, new):
    assert s.count(old) == 1, (old[:70], s.count(old)); return s.replace(old, new)

rm = json.load(open('assets/rope/manifest.json')); pm = json.load(open('assets/pellets/manifest.json')); hm = json.load(open('assets/hunter/manifest.json'))
s = rd('js/xlplay.js')

# P1 rope constants
s = rep(s, """  var ROPE_ART_SRC = 'output/rope-preview/rope-C2-hang-landed.png';
  var ROPE_ART_ANCHOR_X_FRAC = 0.4971;  // the coil's centre, as a fraction of the file
  var ROPE_ART_ANCHOR_Y_FRAC = 0.8651;
  var ROPE_ART_COIL_CELLS = 1.35;       // how wide the coil is drawn, in squares
""", """  /* S32 (2026-09-05): THE ROPE IS NOW TWO SHEETS from the Blender rig (tools/blender-props.py,
   * assets/rope/manifest.json): `drop.png` plays ONCE from the rope-drop event — the rope falls in
   * straight, hits the square at frame 10 and piles into its coil while the shaft keeps coming —
   * then `hang.png` loops (a sway, the magma seams pulse). Both share one bbox so the COIL CENTRE
   * sits at the same tile fraction in every frame; that fraction is the anchor below, measured by
   * build-props.py (the scene origin projected through the fixed camera), not guessed. The frame
   * index is a function of play.clockMs and play.ropeDropAtMs only (13k: same picture two runs). */
  var ROPE_ART_DROP_SRC = 'assets/rope/drop.png';
  var ROPE_ART_HANG_SRC = 'assets/rope/hang.png';
  var ROPE_ART_BOX = %d;                 // one frame's box in the sheet (manifest.box)
  var ROPE_ART_COLS = %d;
  var ROPE_ART_FRAMES = %d;
  var ROPE_ART_FPS = %d;
  var ROPE_ART_ANCHOR_X_FRAC = %.4f;    // the coil's centre, as a fraction of the TILE (manifest.anchor_tile_frac)
  var ROPE_ART_ANCHOR_Y_FRAC = %.4f;
  var ROPE_ART_COIL_TILE_FRAC = %.4f;   // how much of the tile's width the coil spans (manifest.coil_width_tile_frac)
  var ROPE_ART_COIL_CELLS = 1.35;       // how wide the coil is drawn, in squares (unchanged: the 0.778 pellet budget)
""" % (rm['box'], rm['cols'], rm['frames'], rm['fps'], rm['anchor_tile_frac'][0], rm['anchor_tile_frac'][1], rm['coil_width_tile_frac']))

# P2 hunter art constants
s = rep(s, """  var HUNTER_RADIUS_CELLS = 0.78;
  var HUNTER_RIM_CELLS = 0.09;
  var HUNTER_CORE_FRAC = 0.32;
""", """  var HUNTER_RADIUS_CELLS = 0.78;
  var HUNTER_RIM_CELLS = 0.09;
  var HUNTER_CORE_FRAC = 0.32;
  /* S32: THE OBSIDIAN WARDEN — the Buster's sheets (assets/hunter, Blender GLB cast, same 6x5/256/221
   * contract as the player). HUNTER_RADIUS_CELLS above stays the HIT radius; this is the DRAWN one,
   * bigger than the thief's 0.91 so he reads as THE danger. Frame and bob are functions of
   * play.clockMs only, facing of the walk segment only — the same numbers for a real and a fake
   * Buster, which is what 13k compares byte for byte. The light is the ball's moonlight screen at a
   * lower alpha: obsidian on dark stone is below the 2.0 floor without it (S32 §4b). */
  var HUNTER_ART_SRC = { U: 'assets/hunter/walk_U.png', D: 'assets/hunter/walk_D.png',
                         L: 'assets/hunter/walk_L.png', R: 'assets/hunter/walk_R.png' };
  var HUNTER_ART_RADIUS_CELLS = %.2f;   // manifest.art_radius_cells
  var HUNTER_ART_LIFT_CELLS = 0.34;
  var HUNTER_ART_BOB_FRAC = 0.06;
  var HUNTER_ART_LIGHT = '#8e9ab4';
  var HUNTER_ART_LIGHT_ALPHA = 0.30;
  var HUNTER_FACING_AT_SPAWN = 'D';
""" % hm['art_radius_cells'])

# P3 art object
s = rep(s, """    rope: null, ropeReady: false,
    sign: null, signReady: false,
    fontReady: false,
    deadSprite: null, liveSprite: null,
""", """    rope: null, ropeReady: false,          // legacy single-image slot (unused since S32; kept so old probes read null, not undefined)
    ropeDropRaw: null, ropeHangRaw: null,  // the two sheets as shipped
    ropeDrop: { dead: null, live: null },  // the same two, LIT — what is drawn
    ropeHang: { dead: null, live: null },
    sign: null, signReady: false,
    fontReady: false,
    deadSprite: null, liveSprite: null,
    hunterRaw: { U: null, D: null, L: null, R: null },
    hunter: { U: null, D: null, L: null, R: null },
    hunterLoaded: 0,
""")

# P4 loadArt
s = rep(s, """    art.rope = loadImage('rope', ROPE_ART_SRC, function () {
      art.ropeReady = true;
      art.deadSprite = null; art.liveSprite = null;
      buildLitSprites();
    });
""", """    art.ropeDropRaw = loadImage('rope drop', ROPE_ART_DROP_SRC, function () { buildLitSprites(); });
    art.ropeHangRaw = loadImage('rope hang', ROPE_ART_HANG_SRC, function () { buildLitSprites(); });
    PLAYER_ART_KEYS.forEach(function (k) {
      art.hunterRaw[k] = loadImage('hunter walk_' + k, HUNTER_ART_SRC[k], function () {
        buildHunterSprite(k);
      });
    });
""")

# P5 buildLitSprites
s = rep(s, """  function buildLitSprites() {
    if (!art.rope || !art.rope.naturalWidth) return;
    exportSprite(litCanvas(art.rope, ROPE_DEAD_LIGHT, ROPE_DEAD_LIGHT_ALPHA, 'screen'),
                 'dead rope', function (v) { art.deadSprite = v; });
    exportSprite(litCanvas(art.rope, ROPE_LIVE_FILL, ROPE_LIVE_IGNITE_ALPHA, 'source-atop'),
                 'live rope', function (v) { art.liveSprite = v; });
  }
""", """  function buildLitSprites() {
    /* each sheet, lit twice — the whole 6x5 sheet through the same two lights the
     * single rope image went through, so 7a/7b measure the same thing they did */
    [['ropeDropRaw', 'ropeDrop', 'drop'], ['ropeHangRaw', 'ropeHang', 'hang']].forEach(function (t) {
      var img = art[t[0]];
      if (!img || !img.naturalWidth || art[t[1]].dead || art[t[1]].live) return;
      exportSprite(litCanvas(img, ROPE_DEAD_LIGHT, ROPE_DEAD_LIGHT_ALPHA, 'screen'),
                   'dead rope ' + t[2], function (v) { art[t[1]].dead = v; });
      exportSprite(litCanvas(img, ROPE_LIVE_FILL, ROPE_LIVE_IGNITE_ALPHA, 'source-atop'),
                   'live rope ' + t[2], function (v) { art[t[1]].live = v; });
    });
  }

  function buildHunterSprite(k) {
    var img = art.hunterRaw[k];
    if (!img || !img.naturalWidth) return;
    exportSprite(litCanvas(img, HUNTER_ART_LIGHT, HUNTER_ART_LIGHT_ALPHA, 'screen'),
                 'hunter walk_' + k, function (v) {
                   if (!art.hunter[k]) art.hunterLoaded += 1;
                   art.hunter[k] = v;
                 });
  }
  function hunterArtReady() { return art.hunterLoaded >= PLAYER_ART_KEYS.length; }
""")

# P6 ropeSprite
s = rep(s, """  function ropeSprite(isLive) {
    return (isLive ? art.liveSprite : art.deadSprite) || null;
  }
""", """  /** The rope's sheet and frame for THIS instant: the drop clip once, from the
   *  rope-drop event, then the hang loop. Both from play.clockMs — never a wall
   *  clock (13k). Null until the lit sheet of the clip in use is in. */
  function ropeSprite(isLive) {
    var k = Math.floor(Math.max(0, play.clockMs - play.ropeDropAtMs) / 1000 * ROPE_ART_FPS);
    var clip = k < ROPE_ART_FRAMES ? art.ropeDrop : art.ropeHang;
    var frame = k < ROPE_ART_FRAMES ? k : (k - ROPE_ART_FRAMES) % ROPE_ART_FRAMES;
    var img = isLive ? clip.live : clip.dead;
    if (!img) return null;
    return { img: img, frame: frame };
  }
""")

# P7 rope-drop event
s = rep(s, """        play.ropeCell = [evt.cell[0], evt.cell[1]];
        play.ropeNeighbourCell = ropeNeighbourCellFor(play.ropeCell);
        break;
""", """        play.ropeCell = [evt.cell[0], evt.cell[1]];
        play.ropeNeighbourCell = ropeNeighbourCellFor(play.ropeCell);
        play.ropeDropAtMs = play.clockMs;   // the drop clip starts here (presentation clock, not wall time)
        break;
""")

# P8 reset
s = rep(s, """    play.hunter = null;
    play.ropeCell = null; play.ropeNeighbourCell = null;
    play.hudHold = null;
""", """    play.hunter = null;
    play.hunterFacing = HUNTER_FACING_AT_SPAWN;
    play.ropeCell = null; play.ropeNeighbourCell = null;
    play.ropeDropAtMs = 0;
    play.hudHold = null;
""")

# P9 drawRope: the sprite draw
s = rep(s, """    var w = ROPE_ART_COIL_CELLS * s;            // the coil spans the whole file
    var h = w * (sprite.height / sprite.width);
    ctx.save();
    ctx.translate(x, y);
""", """    var w = ROPE_ART_COIL_CELLS * s / ROPE_ART_COIL_TILE_FRAC;   // the coil spans COIL_TILE_FRAC of the tile
    var h = w;                                                     // square tiles
    var fx = (sprite.frame % ROPE_ART_COLS) * ROPE_ART_BOX;
    var fy = Math.floor(sprite.frame / ROPE_ART_COLS) * ROPE_ART_BOX;
    ctx.save();
    ctx.translate(x, y);
""")
s = rep(s, """    ctx.drawImage(sprite, -ROPE_ART_ANCHOR_X_FRAC * w, -ROPE_ART_ANCHOR_Y_FRAC * h, w, h);
    ctx.restore();
""", """    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(sprite.img, fx, fy, ROPE_ART_BOX, ROPE_ART_BOX,
                  -ROPE_ART_ANCHOR_X_FRAC * w, -ROPE_ART_ANCHOR_Y_FRAC * h, w, h);
    ctx.restore();
""")

# P10 drawHunter
s = rep(s, """  function drawHunter(ctx, x, y, s) {
    var r = HUNTER_RADIUS_CELLS * s;
    ctx.save();
    disc(ctx, x, y, r + HUNTER_RIM_CELLS * s, HUNTER_RIM);
    disc(ctx, x, y, r, HUNTER_FILL);
    disc(ctx, x, y, r * HUNTER_CORE_FRAC, HUNTER_CORE);
    ctx.restore();
  }
""", """  /** Which sheet the Buster shows: the direction of the segment it is on, memoised
   *  so a held hunter (search) keeps looking where it last walked. A pure function
   *  of the walk geometry — identical for a real and a fake Buster (13k). */
  function hunterFacing(h) {
    var g = hunterSegment(h);
    if (g.b && (g.d[0] || g.d[1])) play.hunterFacing = facingOf(g.d);
    return play.hunterFacing || HUNTER_FACING_AT_SPAWN;
  }

  function drawHunter(ctx, x, y, s) {
    var r = HUNTER_RADIUS_CELLS * s;
    ctx.save();
    if (!hunterArtReady()) {
      /* NO ART YET — the blood disc, unchanged. */
      disc(ctx, x, y, r + HUNTER_RIM_CELLS * s, HUNTER_RIM);
      disc(ctx, x, y, r, HUNTER_FILL);
      disc(ctx, x, y, r * HUNTER_CORE_FRAC, HUNTER_CORE);
      ctx.restore();
      return;
    }
    var ra = HUNTER_ART_RADIUS_CELLS * s;
    var frame = Math.floor(play.clockMs / 1000 * PLAYER_ART_FPS) % PLAYER_ART_FRAMES;
    var rise = 0.5 - 0.5 * Math.cos(play.clockMs / 1000 * PLAYER_WALK_HZ * TAU);
    var lift = HUNTER_ART_LIFT_CELLS * s + rise * HUNTER_ART_BOB_FRAC * ra;
    var shrink = 1 - PLAYER_SHADOW_RISE_SHRINK * rise;
    var sx = (frame % PLAYER_ART_COLS) * PLAYER_ART_BOX;
    var sy = Math.floor(frame / PLAYER_ART_COLS) * PLAYER_ART_BOX;
    ctx.fillStyle = PLAYER_SHADOW_FILL;
    ctx.beginPath();
    ctx.ellipse(x, y + PLAYER_SHADOW_DROP_CELLS * s,
                PLAYER_SHADOW_RX_CELLS * s * shrink * 1.1, PLAYER_SHADOW_RY_CELLS * s * shrink * 1.1, 0, 0, TAU);
    ctx.fill();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(art.hunter[hunterFacing(play.hunter)], sx, sy, PLAYER_ART_BOX, PLAYER_ART_BOX,
                  x - ra, y - lift - ra, 2 * ra, 2 * ra);
    ctx.restore();
  }
""")
wr('js/xlplay.js', s)

# gate: tintfake edit 3 -> the new head of drawHunter; the tint reaches BOTH branches through the context
g = rd('_qa-xl-play.mjs')
old_edit3 = ("      { from: '  function drawHunter(ctx, x, y, s) {\\n    var r = HUNTER_RADIUS_CELLS * s;\\n    ctx.save();\\n' +\n"
             "              '    disc(ctx, x, y, r + HUNTER_RIM_CELLS * s, HUNTER_RIM);\\n' +\n"
             "              '    disc(ctx, x, y, r, HUNTER_FILL);',\n"
             "        to: '  function drawHunter(ctx, x, y, s, tint) {\\n    var r = HUNTER_RADIUS_CELLS * s;\\n    ctx.save();\\n' +\n"
             "            '    disc(ctx, x, y, r + HUNTER_RIM_CELLS * s, HUNTER_RIM);\\n' +\n"
             "            '    var __f = HUNTER_FILL;\\n' +\n"
             "            '    if (tint) __f = \\'#\\' + HUNTER_FILL.slice(1, 3) +\\n' +\n"
             "            '      (parseInt(HUNTER_FILL.slice(3, 5), 16) + tint).toString(16) + HUNTER_FILL.slice(5, 7);\\n' +\n"
             "            '    disc(ctx, x, y, r, __f);' },")
assert g.count(old_edit3) == 1, 'edit3 anchor'
new_edit3 = ("      /* S32: the Buster is a SPRITE now (drawHunter draws a sheet frame once the\n"
             "       * art is in, the blood disc before). The tint has to reach whichever branch\n"
             "       * paints, so it lands on the context, one alpha unit under opaque: a\n"
             "       * 1%-dimmer warden on the same square, same speed, same HUD. */\n"
             "      { from: '  function drawHunter(ctx, x, y, s) {\\n    var r = HUNTER_RADIUS_CELLS * s;\\n    ctx.save();\\n',\n"
             "        to: '  function drawHunter(ctx, x, y, s, tint) {\\n    var r = HUNTER_RADIUS_CELLS * s;\\n    ctx.save();\\n' +\n"
             "            '    if (tint) ctx.globalAlpha = 0.99;\\n' },")
g = g.replace(old_edit3, new_edit3)
wr('_qa-xl-play.mjs', g)

# boardxl.js pellets
b = rd('js/boardxl.js')
b = rep(b, """  var plate = null, plateReady = false;
""", """  var plate = null, plateReady = false;
  /* S32: THE PELLETS ARE SPRITES (assets/pellets, Blender, tools/blender-props.py): a gold matte
   * sphere for a dot, the same with an emissive ring for a power pellet. The ball radius in the
   * file is known (manifest.ball_radius_px), so the sprite is scaled to exactly the radius the
   * disc had — 0.14 / 0.30 of a square — and drawn at the same levitated centre over the same
   * contact shadow. Discs until the files land. Every number is a constant carried in from the
   * manifest; nothing here varies with a bet, a balance or a session. */
  var PELLET_ART = {
    dot:   { src: 'assets/pellets/dot.png',   ballR: %d, cx: %.4f, cy: %.4f, img: null, ready: false },
    power: { src: 'assets/pellets/power.png', ballR: %d, cx: %.4f, cy: %.4f, img: null, ready: false }
  };
  function loadPellets() {
    if (typeof Image !== 'function') return;
    ['dot', 'power'].forEach(function (k) {
      var a = PELLET_ART[k]; a.img = new Image();
      a.img.onload = function () { a.ready = true; };
      a.img.onerror = function () { console.error('BoardXL: could not load ' + a.src + ' — pellets stay discs'); };
      a.img.src = a.src;
    });
  }
""" % (pm['dot']['ball_radius_px'], pm['dot']['centre_frac'][0], pm['dot']['centre_frac'][1],
       pm['power']['ball_radius_px'], pm['power']['centre_frac'][0], pm['power']['centre_frac'][1]))
b = rep(b, """    plate.onerror = function () { console.error('BoardXL: could not load ' + PLATE_SRC); };
    plate.src = PLATE_SRC;
  }
""", """    plate.onerror = function () { console.error('BoardXL: could not load ' + PLATE_SRC); };
    plate.src = PLATE_SRC;
    loadPellets();
  }
""")
b = rep(b, """    var cy = y - rise;
    ctx.beginPath(); ctx.arc(x, cy, rad, 0, 6.2832);
    ctx.fillStyle = '#ffd94a';
""", """    var cy = y - rise;
    var a = power ? PELLET_ART.power : PELLET_ART.dot;
    if (a.ready) {
      /* the sprite, scaled so its ball is exactly `rad`, its ball centre on (x, cy) */
      var k = rad / a.ballR;
      var w = a.img.naturalWidth * k, h = a.img.naturalHeight * k;
      ctx.save();
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(a.img, x - a.cx * w, cy - a.cy * h, w, h);
      ctx.restore();
      return;
    }
    ctx.beginPath(); ctx.arc(x, cy, rad, 0, 6.2832);
    ctx.fillStyle = '#ffd94a';
""")
wr('js/boardxl.js', b)
print('patched; CRLF counts:', [open(p, 'rb').read().count(b'\r\n') for p in ('js/xlplay.js', 'js/boardxl.js', '_qa-xl-play.mjs')])
