"""S32 patch 8: the thief's extra CLIPS (R1 idle_break, R2 hit) wired. Sheets in assets/player-clips/<clip>/walk_<K>.png (same
6x5/256 contract, built by build-sheets from the Blender clip renders). Scheduling is a pure function of play.clockMs and the
walker's own state: the idle break plays once every IDLE_BREAK_EVERY_MS after IDLE_FIRST_MS of standing still; the hit clip
plays once from play.hitAtMs (the tik landing). Both are lit through the same pipe as the walk sheets."""
def rd(p): return open(p, 'rb').read().decode('utf-8')
def wr(p, s): open(p, 'wb').write(s.encode('utf-8'))
def rep(s, old, new):
    assert s.count(old) == 1, (old[:70], s.count(old)); return s.replace(old, new)

s = rd('js/xlplay.js')

s = rep(s, """  var SPOT_ALPHA_MIN = 0.10, SPOT_ALPHA_MAX = 0.26;""", """  var SPOT_ALPHA_MIN = 0.10, SPOT_ALPHA_MAX = 0.26;
  /* THE CLIPS (R1/R2, Blender: tools/blender-clips.py). Same sheet contract as the walk. */
  var PLAYER_CLIPS = ['idle_break', 'hit'];
  var PLAYER_CLIP_SRC = function (clip, k) { return 'assets/player-clips/' + clip + '/walk_' + k + '.png'; };
  var IDLE_FIRST_MS = 2600;             // standing still this long before the first look-around
  var IDLE_BREAK_EVERY_MS = 4800;       // and then one every this often
  var CLIP_MS = 1250;                   // 30 frames at 24 fps""")

s = rep(s, """    hunterRaw: { U: null, D: null, L: null, R: null },
    hunter: { U: null, D: null, L: null, R: null },
    hunterLoaded: 0,""", """    hunterRaw: { U: null, D: null, L: null, R: null },
    hunter: { U: null, D: null, L: null, R: null },
    hunterLoaded: 0,
    clipRaw: {}, clip: {}, clipLoaded: 0,                 // clip[name][facing] = lit sheet""")

s = rep(s, """    GHOST_COLOURS.forEach(function (c) {
      art.ghost[c] = { U: null, D: null, L: null, R: null };""", """    PLAYER_CLIPS.forEach(function (clip) {
      art.clipRaw[clip] = { U: null, D: null, L: null, R: null }; art.clip[clip] = { U: null, D: null, L: null, R: null };
      PLAYER_ART_KEYS.forEach(function (k) {
        art.clipRaw[clip][k] = loadImage('player ' + clip + ' ' + k, PLAYER_CLIP_SRC(clip, k), function () { buildClipSprite(clip, k); });
      });
    });
    GHOST_COLOURS.forEach(function (c) {
      art.ghost[c] = { U: null, D: null, L: null, R: null };""")

s = rep(s, """  function hunterArtReady() { return art.hunterLoaded >= PLAYER_ART_KEYS.length; }""", """  function hunterArtReady() { return art.hunterLoaded >= PLAYER_ART_KEYS.length; }

  function buildClipSprite(clip, k) {
    var img = art.clipRaw[clip][k];
    if (!img || !img.naturalWidth) return;
    exportSprite(litCanvas(img, PLAYER_ART_LIGHT, PLAYER_ART_LIGHT_ALPHA, 'screen'),
                 'player ' + clip + ' ' + k, function (v) {
                   if (!art.clip[clip][k]) art.clipLoaded += 1;
                   art.clip[clip][k] = v;
                 });
  }
  function clipsReady() { return art.clipLoaded >= PLAYER_CLIPS.length * PLAYER_ART_KEYS.length; }

  /** Which sheet and frame the thief shows now: the hit clip while a blow rings, the idle break on
   *  its schedule while parked, the walk sheet otherwise. Pure function of the clock + walker state. */
  function playerClip() {
    if (!clipsReady()) return null;
    var t = play.clockMs;
    var hit = t - play.hitAtMs;
    if (hit >= 0 && hit < CLIP_MS) return { clip: 'hit', frame: Math.min(PLAYER_ART_FRAMES - 1, Math.floor(hit / 1000 * PLAYER_ART_FPS)) };
    var moving = !!play.dir && roundRunning();
    if (!moving) {
      var parked = t - play.moveEdgeMs;
      if (parked > IDLE_FIRST_MS) {
        var cyc = (parked - IDLE_FIRST_MS) % IDLE_BREAK_EVERY_MS;
        if (cyc < CLIP_MS) return { clip: 'idle_break', frame: Math.min(PLAYER_ART_FRAMES - 1, Math.floor(cyc / 1000 * PLAYER_ART_FPS)) };
      }
    }
    return null;
  }""")

# drawPlayer: pick the sheet
s = rep(s, """    var al = playerAlive();
    var baseY = y - lift + r * (PLAYER_ART_FIT_FRAC);   // the sprite's base line (where the cloak meets the ground)
    ctx.translate(x, baseY); ctx.rotate(al.rot); ctx.scale(al.sx, al.sy); ctx.translate(-x, -baseY);
    ctx.drawImage(art.player[playerFacing()], sx, sy, PLAYER_ART_BOX, PLAYER_ART_BOX,
                  x - r, y - lift - r, 2 * r, 2 * r);""", """    var al = playerAlive();
    var baseY = y - lift + r * (PLAYER_ART_FIT_FRAC);   // the sprite's base line (where the cloak meets the ground)
    ctx.translate(x, baseY); ctx.rotate(al.rot); ctx.scale(al.sx, al.sy); ctx.translate(-x, -baseY);
    var sheet = art.player[playerFacing()], cl = playerClip();
    if (cl) { sheet = art.clip[cl.clip][playerFacing()]; sx = (cl.frame % PLAYER_ART_COLS) * PLAYER_ART_BOX; sy = Math.floor(cl.frame / PLAYER_ART_COLS) * PLAYER_ART_BOX; }
    ctx.drawImage(sheet, sx, sy, PLAYER_ART_BOX, PLAYER_ART_BOX,
                  x - r, y - lift - r, 2 * r, 2 * r);""")

# readiness
s = rep(s, "      var r = { player: playerArtReady(), hunter: hunterArtReady(), ghosts: ghostsReady(), rope: rope, pellets: pellets,",
           "      var r = { player: playerArtReady(), hunter: hunterArtReady(), ghosts: ghostsReady(), rope: rope, pellets: pellets, clips: clipsReady(),")
s = rep(s, "      r.all = r.player && r.hunter && r.ghosts && r.rope && r.pellets;", "      r.all = r.player && r.hunter && r.ghosts && r.rope && r.pellets && r.clips;")
# expose the clip choice for gates/previews
s = rep(s, "    __ropeSpriteReady: function (isLive) { return !!ropeSprite(!!isLive); },",
           "    __ropeSpriteReady: function (isLive) { return !!ropeSprite(!!isLive); },\n    __playerClip: function () { return playerClip(); },")
wr('js/xlplay.js', s)
print('clips wired')
