/* Swoobah Man — ARCADE TABLES (spec §7).
 *
 * These are facts about a system: speeds, wave timings, targeting rules, frame
 * counts. Methods of operation, uncopyrightable under §102(b) — implemented
 * verbatim on purpose. Do NOT "improve" them; the imperfection is the feel.
 *
 * Exposes window.SwoobahTables.
 */
(function (root) {
  'use strict';

  // ── Clock ────────────────────────────────────────────────────────────────
  var FPS = 60.60606060;                 // the arcade logic rate
  var FRAME_MS = 1000 / FPS;             // 16.5 ms
  var TILE = 8;                          // px per tile
  var BASE_PX_PER_FRAME = 1.25;          // 100% speed = 1.25 px/frame = 75.7576 px/s

  /** seconds → whole frames (7s = 424f, 20s = 1212f, 5s = 303f). */
  function frames(s) { return Math.round(s * FPS); }

  // ── §7.2 speed table ─────────────────────────────────────────────────────
  // All values are PERCENT of BASE_PX_PER_FRAME. px/frame = pct * 1.25.
  /* elroy1At / elroy2At are ORB-REMAINING thresholds, not speeds — and they are
   * ABSOLUTE COUNTS, so they are the one column in this table that does not
   * survive a change of board size on its own.
   *
   * RESCALED x 1.6526 (509 collectibles on the 25x50 board over 308 on the old
   * 28x31 one) so each threshold fires at the same FRACTION of the run it
   * always did. NB the fraction is what is preserved, not the count: at layer 1
   * the chaser has always switched to permanent chase with 6.49% of the board
   * left, and it still does. Left unrescaled it would have fired at 3.96%,
   * sliding the whole elroy mechanic later into every run — and NOTHING in the
   * gate would have said so, which is why it is called out here.
   *
   * The old figures were 20/10 at layer 1 rising to 120/60 at layer 19+. None
   * of them ever exceeded the board's own orb count on either board, so plain
   * proportional rescaling is valid for every row — there is no threshold that
   * fires immediately or never and needs special handling.
   *
   * Only the CHASER reads these (game.js), and `entities.js` makes an elroy
   * chaser ignore Patrol entirely: this is a permanent-chase switch, not just a
   * speed bump, which is why its timing is worth this much comment. */
  var SPEED_ROWS = [
    { layer:  1, player: 80, eating: 71, hunter: 75, tunnel: 40, elroy1At:  33, elroy1:  80, elroy2At: 17, elroy2:  85, fPlayer: 90, fHunter: 50, fragileSec: 6, pulses: 5 },
    { layer:  2, player: 90, eating: 79, hunter: 85, tunnel: 45, elroy1At:  50, elroy1:  90, elroy2At: 25, elroy2:  95, fPlayer: 95, fHunter: 55, fragileSec: 5, pulses: 5 },
    { layer:  3, player: 90, eating: 79, hunter: 85, tunnel: 45, elroy1At:  66, elroy1:  90, elroy2At: 33, elroy2:  95, fPlayer: 95, fHunter: 55, fragileSec: 4, pulses: 5 },
    { layer:  4, player: 90, eating: 79, hunter: 85, tunnel: 45, elroy1At:  66, elroy1:  90, elroy2At: 33, elroy2:  95, fPlayer: 95, fHunter: 55, fragileSec: 3, pulses: 5 },
    { layer:  5, player:100, eating: 87, hunter: 95, tunnel: 50, elroy1At:  66, elroy1: 100, elroy2At: 33, elroy2: 105, fPlayer:100, fHunter: 60, fragileSec: 2, pulses: 5 },
    { layer:  6, player:100, eating: 87, hunter: 95, tunnel: 50, elroy1At:  83, elroy1: 100, elroy2At: 41, elroy2: 105, fPlayer:100, fHunter: 60, fragileSec: 5, pulses: 5 },
    { layer:  7, player:100, eating: 87, hunter: 95, tunnel: 50, elroy1At:  83, elroy1: 100, elroy2At: 41, elroy2: 105, fPlayer:100, fHunter: 60, fragileSec: 2, pulses: 5 },
    { layer:  8, player:100, eating: 87, hunter: 95, tunnel: 50, elroy1At:  83, elroy1: 100, elroy2At: 41, elroy2: 105, fPlayer:100, fHunter: 60, fragileSec: 2, pulses: 5 },
    { layer:  9, player:100, eating: 87, hunter: 95, tunnel: 50, elroy1At:  99, elroy1: 100, elroy2At: 50, elroy2: 105, fPlayer:100, fHunter: 60, fragileSec: 1, pulses: 3 },
    { layer: 10, player:100, eating: 87, hunter: 95, tunnel: 50, elroy1At:  99, elroy1: 100, elroy2At: 50, elroy2: 105, fPlayer:100, fHunter: 60, fragileSec: 5, pulses: 5 },
    { layer: 11, player:100, eating: 87, hunter: 95, tunnel: 50, elroy1At:  99, elroy1: 100, elroy2At: 50, elroy2: 105, fPlayer:100, fHunter: 60, fragileSec: 2, pulses: 5 },
    { layer: 12, player:100, eating: 87, hunter: 95, tunnel: 50, elroy1At: 132, elroy1: 100, elroy2At: 66, elroy2: 105, fPlayer:100, fHunter: 60, fragileSec: 1, pulses: 3 },
    { layer: 13, player:100, eating: 87, hunter: 95, tunnel: 50, elroy1At: 132, elroy1: 100, elroy2At: 66, elroy2: 105, fPlayer:100, fHunter: 60, fragileSec: 1, pulses: 3 },
    { layer: 14, player:100, eating: 87, hunter: 95, tunnel: 50, elroy1At: 132, elroy1: 100, elroy2At: 66, elroy2: 105, fPlayer:100, fHunter: 60, fragileSec: 3, pulses: 5 },
    { layer: 15, player:100, eating: 87, hunter: 95, tunnel: 50, elroy1At: 165, elroy1: 100, elroy2At: 83, elroy2: 105, fPlayer:100, fHunter: 60, fragileSec: 1, pulses: 3 },
    { layer: 16, player:100, eating: 87, hunter: 95, tunnel: 50, elroy1At: 165, elroy1: 100, elroy2At: 83, elroy2: 105, fPlayer:100, fHunter: 60, fragileSec: 1, pulses: 3 },
    { layer: 17, player:100, eating: 87, hunter: 95, tunnel: 50, elroy1At: 165, elroy1: 100, elroy2At: 83, elroy2: 105, fPlayer:  0, fHunter:  0, fragileSec: 0, pulses: 0 },
    { layer: 18, player:100, eating: 87, hunter: 95, tunnel: 50, elroy1At: 165, elroy1: 100, elroy2At: 83, elroy2: 105, fPlayer:100, fHunter: 60, fragileSec: 1, pulses: 3 },
    { layer: 19, player:100, eating: 87, hunter: 95, tunnel: 50, elroy1At: 198, elroy1: 100, elroy2At: 99, elroy2: 105, fPlayer:  0, fHunter:  0, fragileSec: 0, pulses: 0 },
    { layer: 20, player:100, eating: 87, hunter: 95, tunnel: 50, elroy1At: 198, elroy1: 100, elroy2At: 99, elroy2: 105, fPlayer:  0, fHunter:  0, fragileSec: 0, pulses: 0 },
    // 21+ — the player SLOWS to 90% and never speeds up again. From here the
    // hunters are permanently faster in a straight line and only cornering
    // keeps you alive. This is the whole late-game.
    { layer: 21, player: 90, eating: 79, hunter: 95, tunnel: 50, elroy1At: 198, elroy1: 100, elroy2At: 99, elroy2: 105, fPlayer:  0, fHunter:  0, fragileSec: 0, pulses: 0 },
  ];

  /** Speed row for a layer (clamped to the 21+ row). */
  function speedFor(layer) {
    var i = layer < 1 ? 0 : (layer > SPEED_ROWS.length ? SPEED_ROWS.length - 1 : layer - 1);
    return SPEED_ROWS[i];
  }

  /** px/frame from a §7.2 percentage. */
  function pxPerFrame(pct) { return (pct * BASE_PX_PER_FRAME) / 100; }

  // ── §7.1 wave table ──────────────────────────────────────────────────────
  // Alternating Patrol (scatter) / Stalk (chase). Pauses during Fragile,
  // resumes after. Resets on maze-layer change. Phase 8 is indefinite.
  var WAVES = {
    L1:   [frames(7), frames(20), frames(7), frames(20), frames(5), frames(20), frames(5), Infinity],
    L2_4: [frames(7), frames(20), frames(7), frames(20), frames(5), frames(1033), 1, Infinity],
    L5:   [frames(5), frames(20), frames(5), frames(20), frames(5), frames(1037), 1, Infinity],
  };
  function wavesFor(layer) {
    if (layer <= 1) return WAVES.L1;
    if (layer <= 4) return WAVES.L2_4;
    return WAVES.L5;
  }
  /** Phase index → mode. Even = Patrol, odd = Stalk. */
  function waveMode(phaseIdx) { return (phaseIdx % 2 === 0) ? 'patrol' : 'stalk'; }

  // ── §7.3 timings ─────────────────────────────────────────────────────────
  var TIMING = {
    FRAGILE_CONTACT_FREEZE: frames(1),   // ~60f — score sprite, everything halted
    PRE_DEATH_PAUSE:        frames(1),   // ~1 s beat before the death animation
    DEATH_ANIM_FRAMES:      88,          // 11 sprite frames × 8 game frames
    DEATH_SEQUENCE_TOTAL:   frames(4),
    LAYER_CLEAR_FLASHES:    5,
    LAYER_CLEAR_FLASH_F:    14,
    READY_DELAY:            frames(2),
    READY_DELAY_FIRST:      frames(4),
    WARN_PULSE_FRAMES:      14,          // per warning state
    RELEASE_STAGGER:        frames(1),   // basic build: staggered den release
    EAT_STALL_ORB:          1,           // frames frozen per orb
    EAT_STALL_POWER:        3,           // frames frozen per power orb
    STUN_FRAMES:            frames(0.7), // hunter contact costs TIME, not money
  };

  // ── §7.2 cornering ───────────────────────────────────────────────────────
  // The player may begin turning BEFORE the tile centre and finish AFTER it,
  // moving diagonally through the transition. Displacement is effectively
  // doubled during those pixels — roughly one tile gained per corner against a
  // pursuer. Hunters cannot corner (they turn only on tile centres, at 90°).
  // THIS MECHANIC IS ESSENTIAL. Without it late layers are unplayable.
  var CORNER_PRE_PX = 3;
  var CORNER_POST_PX = 4;

  // ── §7.4 cosmetic score (NOT money — labelled as such in the UI) ─────────
  var SCORE = {
    ORB: 10,
    POWER_ORB: 50,
    FRAGILE_CHAIN: [200, 400, 800, 1600],  // resets to 200 on each new Power Orb
  };

  root.SwoobahTables = {
    FPS: FPS, FRAME_MS: FRAME_MS, TILE: TILE, BASE_PX_PER_FRAME: BASE_PX_PER_FRAME,
    frames: frames, speedFor: speedFor, pxPerFrame: pxPerFrame,
    SPEED_ROWS: SPEED_ROWS, wavesFor: wavesFor, waveMode: waveMode,
    TIMING: TIMING, SCORE: SCORE,
    CORNER_PRE_PX: CORNER_PRE_PX, CORNER_POST_PX: CORNER_POST_PX,
  };
})(typeof window !== 'undefined' ? window : globalThis);
