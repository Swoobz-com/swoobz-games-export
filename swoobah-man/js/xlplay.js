/* SWOOBAH MAN XL — THE PLAY LAYER. window.SwoobahXLPlay
 *
 * The first thing that MOVES on Tim's board. js/boardxl.js draws the plate, the
 * path lights and the dots; js/xlround.js owns the money and every decision in
 * a round; this file is the third piece — it walks a player around the lanes,
 * hands the round "a dot was eaten", and draws the three things that are on the
 * board but are not the board.
 *
 * ── PLACEHOLDER ART. THREE COLOURED CIRCLES, ON PURPOSE ────────────────────
 *
 * Tim: "kan je 1 speler neerzetten als rondje gekleurd en touw ook en hunter
 * ook maak het voor nu gewoon rondjes en daarna bouw alle engine dingen in".
 * The engine comes first and the assets come after, so the player, the rope and
 * the hunter are circles. They are NOT a sketch of the final art and no part of
 * the engine below depends on their shape.
 *
 * WHEN THE REAL ASSETS ARRIVE, THIS IS THE WHOLE LIST OF THINGS TO CHANGE:
 *
 *   1  the ART CONSTANTS block below — every colour, radius and alpha of the
 *      three circles is in it and nowhere else;
 *   2  drawPlayer(), drawRope() and drawHunter() — three self-contained
 *      functions, each handed a canvas point and a size in pixels. Swap the
 *      body of each for a sprite blit and nothing else in this file moves;
 *   3  nothing else. The movement, the eating, the stall handling, the rope
 *      grab, the relight and the Buster beat are all independent of what is
 *      drawn, and the gate _qa-xl-play.mjs measures them through the numbers,
 *      not through the pixels.
 *
 * The MOTION constants (speed, the Buster's approach length) are in the same
 * block because they are presentation too, but they are listed separately: a
 * sprite swap must not change them, and RG-C5 requires them to be constants.
 *
 * ── ⚠ THE HUNTER RULE — the load-bearing requirement of this file ──────────
 *
 * SPEC-XL-ROUND section 5 and HANDOFF section 7b: the round module emits a real
 * Buster and a fake one as the SAME event, one boolean apart
 * ({type:'buster', fake, dot}). The boolean is in the payload, so THIS layer
 * knows from frame one — and the moment a player can read the difference, the
 * real Buster stops being frightening. Indistinguishability can only be built
 * and gated where the pixels are, and that is here.
 *
 * So this file is written so that the two cannot diverge by accident:
 *
 *   • The hunter's spawn point, angle, speed, colour, size and path are derived
 *     from the event's `dot` and the player's SQUARE. Not from `fake`.
 *   • `fake` is written once, into a field named __sealedFake, and read in
 *     exactly ONE place — resolveHunter(), which cannot run before the approach
 *     has finished. The gate greps this file and fails if the identifier
 *     appears anywhere else.
 *   • THE WORLD HOLDS WHILE A BUSTER CLOSES. The player stops, the dots stop
 *     being eaten and the meter stops moving, for a real one and a fake one
 *     alike. That is not decoration: a real Buster settles the round the
 *     instant it is emitted, so a player who kept walking would see the dots
 *     stop vanishing and the meter drop to 0.00x while the "fake" was still
 *     approaching. Holding the world is what removes that tell, and it makes a
 *     fake scare cost something — it stops you dead — which is the point.
 *   • Nothing in the approach reads round.phase. The HUD renders from a
 *     snapshot taken when the Buster spawned, so a settled round cannot leak
 *     through the meter or through the rope's colour.
 *
 * The only permitted difference is the ending: a real one reaches you and the
 * round is over; a fake one gives up and withdraws. _qa-xl-play.mjs section 6
 * proves it the only way it can be proved: the same seed, played twice, with
 * the hunter's per-frame positions compared byte for byte.
 *
 * ── ONE RESIDUAL TELL, STATED HONESTLY ────────────────────────────────────
 * A run-up death on dot 10 EXACTLY is the one case this layer cannot make
 * identical. The round emits the Buster before that dot's rope-drop check, so
 * on that one dot the rope never falls, while a fake on dot 10 leaves it
 * falling. It is not exploitable — the world is held, so there is nothing to
 * do with the knowledge — and it is rare: the death dot is drawn with weight
 * w(k)=k over 1..40, so dot 10 carries 10/820 of the 4% of rounds that die in
 * the run-up, about 5 rounds in ten thousand. Closing it would mean drawing a
 * rope this layer was never told about, which is worse: a picture that is not
 * the round. It is written down instead.
 *
 * ── RG-C5 ─────────────────────────────────────────────────────────────────
 * Every timing, rate, colour, radius and threshold below is a module constant.
 * Nothing drawn or timed here varies with the balance, the stake, the streak,
 * the session length or the clock. In particular THE HUNTER'S SPEED AND PATH DO
 * NOT VARY WITH THE WIN SIZE — which is the RG-C5 line and the hunter rule at
 * the same time.
 *
 * ── What this file does NOT do ────────────────────────────────────────────
 * It computes no money. Every payout, every rung and every outcome comes from
 * js/xlround.js, which is the authority; this layer is a renderer for decisions
 * that have already been made. It never writes a field of the round state — the
 * only exception is the harness seam at the bottom, which exists for the gate
 * and refuses to do anything a caller could not do by playing.
 */
(function (root) {
  'use strict';

  var B = root.SwoobahBoardXL;
  if (!B) throw new Error('swoobah-xlplay: js/boardxl.js must load first');
  var RD = root.SwoobahXLRound;
  if (!RD) throw new Error('swoobah-xlplay: js/xlround.js must load first');
  var XL = root.SwoobahXL;
  if (!XL) throw new Error('swoobah-xlplay: js/xlmath.js must load first');

  var COLS = B.MOVE.cols, ROWS = B.MOVE.rows;
  var TAU = 6.283185307179586;

  /* ═════════════════════════════════════════════════════════════════════════
   * ART CONSTANTS — the placeholder circles. THIS BLOCK IS THE ASSET SWAP.
   *
   * The three hues are the shipped Swoobz triad (docs/PALETTE.md section 2):
   * volt = the player, blood = danger, gold = value. They were chosen against
   * what is already on this board — pale cyan path lights, gold dots, orange
   * lava — so each circle carries a dark rim and a bright core and none of them
   * can dissolve into the stone. _qa-xl-play.mjs measures every one of these as
   * ink on the canvas, not as a constant that was used.
   * ═════════════════════════════════════════════════════════════════════════ */

  /* THE PLAYER — volt.
   *
   * ── HOW BIG, AND WHY THAT NUMBER ──────────────────────────────────────
   * The movement grid is 57 squares across a board whose PAINTED corridors are
   * about three squares wide, so "one cell" is not "one corridor" here and a
   * radius chosen against the cell reads as a speck against the picture. At
   * 0.70 the disc is 1.4 squares across — five times the radius of a dot, about
   * half the painted corridor, and unmistakable at the size the board is
   * actually looked at.
   *
   * The ceiling is set by the DOT ON THE NEXT SQUARE. A pellet is drawn
   * levitating 0.235 squares above its own centre, which puts the nearest
   * neighbouring pellet 1.027 squares away; a player whose rim reaches past
   * about 0.91 squares starts covering it, and then a dot that is still on the
   * board cannot be seen to be there. 0.70 + 0.08 of rim leaves 1.9px of
   * daylight at a 1600px viewport, which _qa-xl-play.mjs measures every run by
   * counting all 470 pellets with the player parked beside one. */
  var PLAYER_FILL = '#00f0ff';
  var PLAYER_CORE = '#eafeff';
  var PLAYER_RIM = 'rgba(4,10,16,0.88)';
  var PLAYER_RADIUS_CELLS = 0.70;
  var PLAYER_RIM_CELLS = 0.08;
  var PLAYER_CORE_FRAC = 0.34;
  var PLAYER_IDLE_ALPHA = 0.55;         // bet-entry: present, but plainly not playing

  /* THE ROPE — gold when it can take you, dead steel when it cannot.
   * The two states are drawn with DIFFERENT INK AT THE SAME PIXELS: the annulus
   * at ROPE_RING_FRAC of the radius carries the steel stroke when dead and the
   * gold body when live, so the gate can measure one ring in both states and
   * compare like with like. Tim's whole ruling is that you see it early and can
   * position yourself, so "dead" has to be legible as an object AND obviously
   * inert. */
  /* 0.55, and the ceiling here is tighter than the player's: the rope hangs on
   * the ring and its GRAB SQUARE is one step away, with that square's pellet
   * levitating TOWARDS the rope — 0.765 squares, not 1.027. The solid body stays
   * inside that; only the translucent halo reaches over it, and gold over gold
   * still reads as a dot. */
  var ROPE_RADIUS_CELLS = 0.55;
  var ROPE_RING_FRAC = 0.72;
  var ROPE_DEAD_STROKE = '#767f92';     // structural steel — deliberately not an accent
  var ROPE_DEAD_FILL = 'rgba(9,11,16,0.72)';
  var ROPE_DEAD_WIDTH_FRAC = 0.34;
  var ROPE_LIVE_FILL = '#ffd166';
  var ROPE_LIVE_CORE = '#fffbe8';
  var ROPE_LIVE_HALO = 'rgba(255,209,102,0.42)';
  var ROPE_LIVE_HALO_FRAC = 1.40;
  var ROPE_LIVE_CORE_FRAC = 0.34;
  var ROPE_REFUSE_STROKE = '#ff5d5d';
  var ROPE_REFUSE_MS = 620;             // how long a refused grab shows itself

  /* THE HUNTER — blood. Same rim treatment as the player so it reads over the
   * orange lava as well as over the stone. */
  var HUNTER_FILL = '#ff5d5d';
  var HUNTER_CORE = '#ffe3e3';
  var HUNTER_RIM = 'rgba(16,2,4,0.88)';
  /* A shade bigger than the player, always — it is a constant, not a function
   * of the outcome, the rung or the win size, so it cannot become a tell. */
  var HUNTER_RADIUS_CELLS = 0.78;
  var HUNTER_RIM_CELLS = 0.09;
  var HUNTER_CORE_FRAC = 0.32;

  /* ═════════════════════════════════════════════════════════════════════════
   * MOTION CONSTANTS — presentation, but not art. A sprite swap must not
   * change one of these.
   * ═════════════════════════════════════════════════════════════════════════ */

  var PLAYER_SPEED_CELLS_PER_S = 7.2;   // the movement grid is fine, so this is
                                        // about 3.4 painted corridors a second
  var MAX_FRAME_MS = 50;                // a tab that was hidden must not teleport

  /* THE BUSTER BEAT. Identical for a real one and a fake one — the constants
   * are not indexed by anything, which is the simplest possible proof that the
   * speed cannot vary with the outcome or with the win size. */
  /* HOW LONG THE WORLD HOLDS. The round fires a fake on 2% of dots, so a
   * 450-dot round is held about nine times for 620ms, plus 460ms of withdrawal
   * — roughly ten seconds of a ninety-second round. That is the price of the
   * scare being real, and it is the number to move if Tim wants the game to
   * breathe faster: shortening BOTH of these shortens every Buster, real and
   * fake, which is the only way it may ever be changed. */
  var HUNTER_APPROACH_MS = 620;         // ring -> the player's square
  var HUNTER_WITHDRAW_MS = 460;         // and back out again, if it was a fake
  var HUNTER_RING_CELLS = 7.0;          // how far out it appears
  var HUNTER_ANGLE_STEP_RAD = 2.399963229728653;   // the golden angle: successive
                                        // dots come from clearly different sides
                                        // instead of marching round the clock

  /* ═════════════════════════════════════════════════════════════════════════
   * THE SPAWN
   *
   * characterpacman/route-xl-tim-57x29.json carries `spawn: {x:28,y:23}` with
   * Tim's note (2026-08-25): the centre column on the long horizontal corridor
   * below the solid middle block, a degree-2 straight corridor cell, and it
   * carries a dot.
   *
   * ⚠ js/boardxl-map.js was baked BEFORE that decision and still says
   * `spawn: null`. That file is byte-frozen for this piece of work, so the
   * coordinates are a module constant here and the baked value is preferred the
   * day it catches up. _qa-xl-play.mjs reads the route JSON itself and fails if
   * this constant and Tim's map ever disagree — so this cannot rot silently.
   * ═════════════════════════════════════════════════════════════════════════ */
  var SPAWN_COL = 28, SPAWN_ROW = 23;
  var SPAWN = (B.MAP.spawn && Number.isInteger(B.MAP.spawn.x))
    ? [B.MAP.spawn.x, B.MAP.spawn.y] : [SPAWN_COL, SPAWN_ROW];

  /* THE TUNNEL. Derived, never read from the map file: `tunnel_cells` in the
   * route JSON is in the 40x22 STONE space and anyone who reads that key gets
   * the wrong tunnel (SPEC-XL-ROUND section 0b). A tunnel row is a row whose
   * BOTH border cells are lanes, on the 57x29 movement grid — which is the
   * definition, and it lands on rows 13, 14 and 15. */
  var TUNNEL_ROWS = (function () {
    var out = Object.create(null);
    for (var j = 0; j < ROWS; j++) {
      if (B.laneAt(0, j) && B.laneAt(COLS - 1, j)) out[j] = true;
    }
    return out;
  })();

  var DIRS = {
    left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1],
  };

  /* ═════════════════════════════════════════════════════════════════════════
   * STATE
   * ═════════════════════════════════════════════════════════════════════════ */

  var round = RD.makeState();

  var play = {
    col: SPAWN[0], row: SPAWN[1],
    dir: null,                          // the direction being walked, or null
    want: null,                         // the queued turn, taken at the next cell
    prog: 0,                            // 0..1 from (col,row) towards the next cell

    eaten: new Uint8Array(COLS * ROWS), // 1 = this square's pellet is gone
    stalled: false,                     // the tape was late; hold at this square

    hunter: null,
    ropeCell: null, grabCell: null,
    refuseUntilMs: 0,

    meterBps: 0n,                       // the meter, off the round's 'dot' event
    hudHold: null,                      // the frozen readout while a Buster closes
    preDotHud: null,                    // the readout as it was BEFORE this dot
    boardGen: 0,                        // bumped whenever the eaten mask is replaced
    banner: '',
    clockMs: 0,
    manual: false,                      // the harness owns the clock (gate only)
    tunnelWraps: 0,
    eatCalls: 0,                        // how many times eatDot was ASKED
  };

  var needsPaint = null;                // the page hands us its painter at init

  /* ═════════════════════════════════════════════════════════════════════════
   * GEOMETRY
   * ═════════════════════════════════════════════════════════════════════════ */

  function cellPx(col, row) {
    var s = B.cellSize(col, row);
    return Math.min(s[0], s[1]);
  }

  /** The cell the player would step into, or null if there is a wall there.
   *  The tunnel wraps: on a tunnel row, stepping off one side arrives at the
   *  other. Everywhere else the board edge is a wall. */
  function nextCell(col, row, d) {
    var nc = col + d[0], nr = row + d[1];
    if (nr < 0 || nr >= ROWS) return null;
    var wrapped = false;
    if (nc < 0 || nc >= COLS) {
      if (!TUNNEL_ROWS[nr]) return null;
      nc = nc < 0 ? COLS - 1 : 0;
      wrapped = true;
    }
    if (!B.isWalkable(nc, nr)) return null;
    return [nc, nr, wrapped];
  }

  function canGo(d) { return d ? nextCell(play.col, play.row, d) !== null : false; }

  /** Where the circle actually is, in canvas pixels.
   *
   *  Between two ordinary squares this is a straight interpolation. Across the
   *  TUNNEL it is not: the two mouths are on opposite sides of the board, and
   *  interpolating between them would sweep the player across the whole plate.
   *  A wrap step is therefore drawn as walking OFF the edge, and the arrival at
   *  the far mouth is instantaneous — which is exactly what the tunnel does in
   *  every game that has one. */
  function screenPos() {
    var here = B.cellToScreen(play.col, play.row);
    if (!play.dir || play.prog <= 0) return here;
    var n = nextCell(play.col, play.row, play.dir);
    if (!n) return here;
    if (n[2]) {
      var s = cellPx(play.col, play.row);
      return [here[0] + play.dir[0] * s * play.prog, here[1] + play.dir[1] * s * play.prog];
    }
    var there = B.cellToScreen(n[0], n[1]);
    return [here[0] + (there[0] - here[0]) * play.prog, here[1] + (there[1] - here[1]) * play.prog];
  }

  /* ═════════════════════════════════════════════════════════════════════════
   * THE ROUND'S EVENTS
   *
   * The play layer subscribes ONCE and reacts. It never polls for a decision it
   * could have been told about, and it never makes one.
   * ═════════════════════════════════════════════════════════════════════════ */

  /* Which events change the PICTURE. A 'dot' does not — the frame loop is
   * already running and will draw it — but a commit, a rope, a relight or a
   * settle can arrive when nothing is animating, and the page has to be told
   * or the screen keeps the old frame. Listing them rather than repainting on
   * everything keeps a 466-dot repaint off the hot path. */
  var REPAINT_ON = {
    commit: 1, 'rope-drop': 1, 'rope-not-live': 1, whole: 1,
    relight: 1, buster: 1, cashout: 1, bust: 1, reset: 1,
  };

  /* SCOPED TO OUR STATE, AND DISPOSABLE.
   *
   * The round module's listener list is module-level, so before it took a state
   * argument this callback was handed every event of every state that existed
   * and filtered by hand. The hand filter is still here — it costs nothing and
   * it is the thing that would catch a scoping bug — but the subscription now
   * says which round it is about, and it hands back a disposer this layer can
   * call if it is ever torn down. A listener with no way off the list is a leak
   * that only shows up in the second thing you build. */
  var unsubscribeRound = RD.subscribe(function (s, evt) {
    if (s !== round) return;            // another state object; not ours
    switch (evt.type) {
      case 'commit':
        resetWalker();
        play.eaten = new Uint8Array(COLS * ROWS);
        play.boardGen += 1;
        play.banner = '';
        play.meterBps = 0n;             // the meter starts on nothing
        break;

      case 'dot':
        /* THE METER, FROM THE EVENT THAT MOVED IT.
         *
         * `evt.rung` is not one scale: it is runupRung (0..40, where 40 IS
         * 1.00x) in the run-up and the ladder rung (0..2438, where 0 IS 1.00x)
         * in the game. A HUD bound to it reads 40 and then reads 1 on the dot
         * that makes the player whole — the meter appears to collapse at the
         * exact moment they stop being able to lose their stake.
         *
         * `evt.multiplierBps` is the same number in both phases, so this layer
         * takes that and nothing else. It is cross-checked against the round's
         * own readout every frame by _qa-xl-play.mjs, which is what stops the
         * two drifting apart silently. */
        play.meterBps = evt.multiplierBps;
        break;

      case 'rope-drop':
        play.ropeCell = [evt.cell[0], evt.cell[1]];
        play.grabCell = grabCellFor(play.ropeCell);
        break;

      case 'whole':
        /* The rope goes live on this dot. A player who is standing on the grab
         * square right now asked for it already and was refused, so ask again
         * on their behalf — otherwise the one square where the answer just
         * changed is the one square that never gets re-asked. */
        if (play.grabCell && play.col === play.grabCell[0] && play.row === play.grabCell[1]) {
          RD.grabRope(round);
        }
        break;

      case 'rope-not-live':
        play.refuseUntilMs = play.clockMs + ROPE_REFUSE_MS;
        break;

      case 'relight':
        /* Tim's ruling: the board lights up again and you KEEP your multiplier.
         * The rung belongs to the round and is not touched here — all this layer
         * owes the ruling is a board that visibly refills. */
        play.eaten = new Uint8Array(COLS * ROWS);
        play.boardGen += 1;
        break;

      case 'buster':
        onBuster(evt);
        break;

      case 'cashout':
        /* A rope cash-out or the cap. There is no Buster in either, so the
         * result can be shown immediately. */
        if (!play.hunter) play.banner = round.outcome.cappedOut ? 'CAP · 5000.000x' : 'CASHED OUT';
        break;

      case 'bust':
        /* Deliberately silent. A bust always arrives WITH a Buster, and the
         * banner is the reveal — printing it here would put the answer on the
         * screen the instant the approach began, which is the exact tell this
         * file exists to close. resolveHunter() prints it. */
        break;

      default: break;
    }
    if (REPAINT_ON[evt.type] && needsPaint) needsPaint();
  }, round);

  /* ═════════════════════════════════════════════════════════════════════════
   * ⚠ THE HUNTER
   * ═════════════════════════════════════════════════════════════════════════ */

  /**
   * A Buster was emitted. Real or fake, this function does the same thing —
   * and it can, because everything it needs is in the parts of the event that
   * are the same for both: the dot number, and where the player is standing.
   *
   * The approach is aimed at the SQUARE, not at the pixel. That is what makes
   * two runs off the same seed produce byte-identical hunter paths: the square
   * is a decision the round already made (this is the dot it fired on), while
   * the sub-pixel position depends on how the frames happened to land.
   */
  function onBuster(evt) {
    /* The world stops here. Snapping the player to the centre of the square is
     * part of it: the Buster catches you ON a square, and it also makes the
     * approach's target and the player's drawn position the same point. */
    play.prog = 0;
    play.stalled = false;
    play.hudHold = play.preDotHud || readout();   // the meter freezes — see above

    play.hunter = {
      dot: evt.dot,
      col: play.col, row: play.row,
      angle: (evt.dot * HUNTER_ANGLE_STEP_RAD) % TAU,
      stage: 'approach',
      t: 0,

      /* ⚠ THE SEALED BOOLEAN. Written here, read in resolveHunter() and
       * NOWHERE ELSE IN THIS FILE. The gate greps for the identifier and fails
       * if it appears in a third place. */
      __sealedFake: !!evt.fake,
      __revealReads: 0,
      __revealedAtMs: -1,
    };
  }

  /** The approach ran to the end. THIS IS THE ONLY PLACE THE BOOLEAN IS READ,
   *  and it cannot be called before the last frame of the approach. */
  function resolveHunter(h) {
    h.__revealReads += 1;
    h.__revealedAtMs = h.t;
    var wasFake = h.__sealedFake === true;
    h.__sealedFake = 'read';
    if (wasFake) {
      h.stage = 'withdraw';
      h.t = 0;
      play.hudHold = null;              // the world starts again
    } else {
      h.stage = 'caught';
      h.t = 0;
      play.hudHold = null;
      play.banner = 'THE BUSTER GOT YOU';
    }
  }

  /** Where the hunter is, in canvas pixels. A pure function of its square, its
   *  angle and its progress — recomputed from the grid every frame so a resize
   *  cannot strand it in stale pixels. */
  function hunterPos(h) {
    var anchor = B.cellToScreen(h.col, h.row);
    var s = cellPx(h.col, h.row);
    var ring = [anchor[0] + Math.cos(h.angle) * s * HUNTER_RING_CELLS,
                anchor[1] + Math.sin(h.angle) * s * HUNTER_RING_CELLS];
    var p, k;
    if (h.stage === 'approach') {
      p = Math.min(1, h.t / HUNTER_APPROACH_MS);
      k = p * p;                        // it accelerates as it closes
      return [ring[0] + (anchor[0] - ring[0]) * k, ring[1] + (anchor[1] - ring[1]) * k];
    }
    if (h.stage === 'withdraw') {
      p = Math.min(1, h.t / HUNTER_WITHDRAW_MS);
      k = 1 - (1 - p) * (1 - p);        // and it gives up slowing down
      return [anchor[0] + (ring[0] - anchor[0]) * k, anchor[1] + (ring[1] - anchor[1]) * k];
    }
    return anchor;                      // caught: it is on you
  }

  function updateHunter(dtMs) {
    var h = play.hunter;
    if (!h) return;
    h.t += dtMs;
    if (h.stage === 'approach') {
      if (h.t >= HUNTER_APPROACH_MS) { h.t = HUNTER_APPROACH_MS; resolveHunter(h); }
    } else if (h.stage === 'withdraw') {
      if (h.t >= HUNTER_WITHDRAW_MS) play.hunter = null;
    }
    /* 'caught' has no end: the round is over and it stays on you until the next
     * bet clears it. */
  }

  /* ═════════════════════════════════════════════════════════════════════════
   * EATING
   * ═════════════════════════════════════════════════════════════════════════ */

  /**
   * Consume whatever is on the square the player is standing on.
   *
   * Returns false only for a STALL — the tape has not caught up, nothing was
   * consumed and no counter moved. The caller must then hold the player exactly
   * where it is and try again next frame: a dot half-eaten because a digest was
   * late would be a dot the player paid for and did not get, and a dot marked
   * eaten here that the round refused would be a dot that vanished for free.
   * The square is therefore marked ONLY AFTER the round has accepted it.
   */
  function consumeHere() {
    var idx = play.row * COLS + play.col;
    var g = B.pelletAt(play.col, play.row);

    if (play.eaten[idx] || (g !== 'o' && g !== 'O')) { play.stalled = false; return true; }

    if (g === 'O') {
      /* A power pellet is NOT a rung: it does not move the ladder and it does
       * not consume a dot (SPEC-XL-ROUND section 0c). It cannot stall, because
       * it draws nothing from the tape. */
      RD.eatPowerPellet(round);
      play.eaten[idx] = 1;
      play.stalled = false;
      return true;
    }

    play.eatCalls += 1;
    /* THE READOUT AS IT WAS BEFORE THIS DOT, and why it is taken here.
     *
     * A real Buster is emitted from inside eatDot BEFORE that dot climbs (it
     * never climbs — you are dead), while a fake one is emitted AFTER. Freezing
     * the meter at "now" would therefore show a fake's climb and not a real
     * one's, and "the meter did not tick" would become the tell. Both are
     * frozen at the value the meter had before the dot instead, so the two are
     * the same picture. */
    play.preDotHud = readout();
    /* WHICH BOARD THIS DOT BELONGS TO.
     *
     * The dot that empties the board is also the dot that RELIGHTS it, and the
     * relight arrives as an event from inside this very call. Marking the square
     * eaten afterwards would mark it on the NEW board — and every relit board
     * would open one square short, permanently, with no way to eat that dot
     * again. (Measured: 469 of 470 lit after the first relight, at [31,22].)
     * So the mark is only laid down if the board it was aimed at is still the
     * board in front of us. */
    var gen = play.boardGen;
    var verb = RD.eatDot(round);
    play.preDotHud = null;
    if (verb === 'stall') {
      play.stalled = true;
      RD.pumpTapes(round);              // ask the tape to catch up; retry next frame
      return false;
    }
    play.stalled = false;
    if (verb === 'ignored') return true; // the round is not running; nothing to eat
    if (play.boardGen === gen) play.eaten[idx] = 1;
    return true;
  }

  /** Everything that happens because the player ARRIVED on a square. */
  function onArrive() {
    if (play.grabCell && play.col === play.grabCell[0] && play.row === play.grabCell[1]) {
      /* Refused grabs are free and take nothing: grabRope() returns false and
       * emits 'rope-not-live', which is where the feedback is set. */
      RD.grabRope(round);
    }
  }

  /* ═════════════════════════════════════════════════════════════════════════
   * THE STEP
   * ═════════════════════════════════════════════════════════════════════════ */

  function roundRunning() {
    return round.phase.kind === 'runup' || round.phase.kind === 'game';
  }

  function stepMovement(dtMs) {
    if (play.hunter) return;            // the world holds while a Buster closes
    if (!roundRunning()) return;

    /* A stall is retried before anything moves. */
    if (play.stalled) {
      if (!consumeHere()) return;
      onArrive();
      if (play.hunter) return;
    }

    var budget = PLAYER_SPEED_CELLS_PER_S * (dtMs / 1000);
    var guard = 0;
    while (budget > 0 && guard++ < 4096) {
      if (!play.dir) {
        if (canGo(play.want)) { play.dir = play.want; play.prog = 0; }
        else return;                    // standing still against a wall
      }
      var need = 1 - play.prog;
      if (budget < need) { play.prog += budget; return; }
      budget -= need;

      var n = nextCell(play.col, play.row, play.dir);
      if (!n) { play.dir = null; play.prog = 0; return; }
      play.col = n[0]; play.row = n[1]; play.prog = 0;
      if (n[2]) play.tunnelWraps += 1;

      if (!consumeHere()) return;       // stalled: hold on this square
      onArrive();
      if (play.hunter) return;          // a Buster fired on that dot
      if (!roundRunning()) { play.dir = null; return; }

      if (play.want && play.want !== play.dir && canGo(play.want)) play.dir = play.want;
      if (!canGo(play.dir)) { play.dir = null; play.prog = 0; return; }
    }
  }

  /** One tick of the whole play layer. The rAF loop calls this; so does the
   *  gate, with a fixed dt, which is what makes a frame-by-frame comparison of
   *  two runs meaningful. */
  function update(dtMs) {
    if (!(dtMs > 0)) return;
    if (dtMs > MAX_FRAME_MS) dtMs = MAX_FRAME_MS;
    play.clockMs += dtMs;
    updateHunter(dtMs);
    stepMovement(dtMs);
  }

  /** True while something on this layer is moving. The page's frame loop asks
   *  this and STOPS when the answer is no — a board that repaints forever for
   *  nothing is a board that eats a laptop. */
  function animating() {
    if (play.manual) return false;      // the harness owns the clock and the paint
    /* A CAUGHT hunter is STATIC — it sits on the player until the next bet — so
     * it must not keep the frame loop alive. Only an approach and a withdrawal
     * are moving pictures. */
    if (play.hunter && play.hunter.stage !== 'caught') return true;
    if (play.refuseUntilMs > play.clockMs) return true;
    return roundRunning();
  }

  /* ═════════════════════════════════════════════════════════════════════════
   * THE ROPE
   * ═════════════════════════════════════════════════════════════════════════ */

  /** The one lane square that touches this ring cell — the place you stand to
   *  grab it. The ring is defined as "a border cell that is not a lane and
   *  touches EXACTLY ONE lane" (SPEC-XL-ROUND section 0b), so this search can
   *  only ever find one, and it is re-derived from the board rather than stored
   *  so a map edit cannot leave it pointing at a wall. */
  function grabCellFor(cell) {
    var d = [[-1, 0], [1, 0], [0, -1], [0, 1]], found = null;
    for (var i = 0; i < d.length; i++) {
      var x = cell[0] + d[i][0], y = cell[1] + d[i][1];
      if (x < 0 || y < 0 || x >= COLS || y >= ROWS) continue;
      if (!B.laneAt(x, y)) continue;
      if (found) return found;          // should be impossible; prefer the first
      found = [x, y];
    }
    return found;
  }

  /* ═════════════════════════════════════════════════════════════════════════
   * THE READOUT
   *
   * Money is BigInt from the round to the string. Nothing here converts a
   * lamport to a float — formatUnits divides and takes a remainder, both in
   * BigInt, and formatMultiplier is js/xlmath.js's own.
   * ═════════════════════════════════════════════════════════════════════════ */

  function formatUnits(v) {
    var neg = v < 0n;
    if (neg) v = -v;
    var D = XL.LAMPORTS_PER_UNIT;
    var whole = v / D;
    var cents = (v % D) * 100n / D;
    return (neg ? '-' : '') + whole.toString() + '.' + cents.toString().padStart(2, '0');
  }

  /** Everything the HUD shows, taken in one consistent snapshot.
   *
   *  `multiplierBps` IS THE METER AND IT IS ON ONE SCALE for the whole round —
   *  0.000x at the first dot, 1.000x the moment the player is whole, and up the
   *  ladder from there. It is read off the round's own `meterBps`, which is the
   *  same number the 'dot' event carries; `play.meterBps` is that event's value
   *  and the two are asserted equal every frame by the gate. There is
   *  deliberately NO `rung` in this object: the round has two rung scales and a
   *  HUD that shows one of them without its phase is showing a number that
   *  means different things at different times.
   *
   *  The pellet pair is the PER-BOARD one. `round.pelletsEaten` is the round's
   *  lifetime count and does not reset on a relight, so a "n of 4" built from
   *  it prints 5 of 4 on the second board. */
  function readout() {
    return {
      phase: round.phase.kind,
      multiplierBps: RD.meterBps(round),
      meterBps: play.meterBps,
      valueLamports: RD.liveValueLamports(round),
      balanceLamports: round.balanceLamports,
      wagerLamports: round.wagerLamports,
      dotsLeft: round.dotsLeftOnBoard,
      dotsEaten: round.dotsEaten,
      boardsCleared: round.boardsCleared,
      pelletsThisBoard: round.pelletsEatenThisBoard,
      pelletsLeftOnBoard: round.pelletsLeftOnBoard,
      pelletsEatenThisRound: round.pelletsEaten,
      ropeLive: RD.ropeIsLive(round),
      whole: RD.isWhole(round),
    };
  }

  /** What to SHOW. While a Buster is closing this is the frozen snapshot, for a
   *  real one and a fake one alike — see the header. */
  function hud() { return play.hudHold || readout(); }

  /* ═════════════════════════════════════════════════════════════════════════
   * DRAW — three circles. Swap these three function bodies for sprites.
   * ═════════════════════════════════════════════════════════════════════════ */

  function disc(ctx, x, y, r, fill) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = fill; ctx.fill();
  }
  function ring(ctx, x, y, r, w, stroke) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
    ctx.lineWidth = w; ctx.strokeStyle = stroke; ctx.stroke();
  }

  function drawPlayer(ctx, x, y, s, alpha) {
    var r = PLAYER_RADIUS_CELLS * s;
    ctx.save();
    ctx.globalAlpha = alpha;
    disc(ctx, x, y, r + PLAYER_RIM_CELLS * s, PLAYER_RIM);
    disc(ctx, x, y, r, PLAYER_FILL);
    disc(ctx, x, y, r * PLAYER_CORE_FRAC, PLAYER_CORE);
    ctx.restore();
  }

  function drawRope(ctx, x, y, s, isLive, refusing) {
    var r = ROPE_RADIUS_CELLS * s;
    ctx.save();
    if (isLive) {
      disc(ctx, x, y, r * ROPE_LIVE_HALO_FRAC, ROPE_LIVE_HALO);
      disc(ctx, x, y, r, ROPE_LIVE_FILL);
      disc(ctx, x, y, r * ROPE_LIVE_CORE_FRAC, ROPE_LIVE_CORE);
    } else {
      disc(ctx, x, y, r, ROPE_DEAD_FILL);
      ring(ctx, x, y, r * ROPE_RING_FRAC, r * ROPE_DEAD_WIDTH_FRAC, ROPE_DEAD_STROKE);
    }
    if (refusing) ring(ctx, x, y, r * 1.32, Math.max(2, r * 0.16), ROPE_REFUSE_STROKE);
    ctx.restore();
  }

  function drawHunter(ctx, x, y, s) {
    var r = HUNTER_RADIUS_CELLS * s;
    ctx.save();
    disc(ctx, x, y, r + HUNTER_RIM_CELLS * s, HUNTER_RIM);
    disc(ctx, x, y, r, HUNTER_FILL);
    disc(ctx, x, y, r * HUNTER_CORE_FRAC, HUNTER_CORE);
    ctx.restore();
  }

  /** Everything this layer puts on the board, in one call, over the board. */
  function draw(ctx) {
    var view = hud();

    if (play.ropeCell) {
      var rp = B.cellToScreen(play.ropeCell[0], play.ropeCell[1]);
      drawRope(ctx, rp[0], rp[1], cellPx(play.ropeCell[0], play.ropeCell[1]),
               view.ropeLive, play.refuseUntilMs > play.clockMs);
    }

    var pp = screenPos();
    var alpha = roundRunning() || play.hunter ? 1 : PLAYER_IDLE_ALPHA;
    drawPlayer(ctx, pp[0], pp[1], cellPx(play.col, play.row), alpha);

    if (play.hunter) {
      var hp = hunterPos(play.hunter);
      drawHunter(ctx, hp[0], hp[1], cellPx(play.hunter.col, play.hunter.row));
    }
  }

  /* ═════════════════════════════════════════════════════════════════════════
   * THE CONTROLS
   * ═════════════════════════════════════════════════════════════════════════ */

  function resetWalker() {
    play.col = SPAWN[0]; play.row = SPAWN[1];
    play.dir = null; play.want = null; play.prog = 0;
    play.stalled = false;
    play.hunter = null;
    play.ropeCell = null; play.grabCell = null;
    play.refuseUntilMs = 0;
    play.hudHold = null;
    play.tunnelWraps = 0;
  }

  /** Queue a turn. Pac-Man rules: it is taken at the next square where it is
   *  legal, and it is taken IMMEDIATELY if the player is standing still or is
   *  simply reversing along the lane it is already on. */
  function setWant(name) {
    var d = DIRS[name];
    if (!d) return false;
    play.want = d;
    if (!play.dir) { if (canGo(d)) { play.dir = d; play.prog = 0; } return true; }
    if (play.dir[0] === -d[0] && play.dir[1] === -d[1]) {
      /* A reversal mid-square: turn on the spot and keep the progress, which is
       * the same square measured from the other end. Standing exactly ON a
       * square there is nothing to re-measure, so just face the other way. */
      if (play.prog === 0) { if (canGo(d)) play.dir = d; return true; }
      var n = nextCell(play.col, play.row, play.dir);
      if (n && !n[2]) {
        play.col = n[0]; play.row = n[1];
        play.prog = 1 - play.prog;
        play.dir = d;
      }
      return true;
    }
    return true;
  }

  /** Open a new bet.
   *
   *  A LIVE ROUND IS NOT RESET FROM HERE. `RD.newRound` refuses one, and this
   *  layer does not reach for `RD.forfeitRound` on the player's behalf: the
   *  forfeit throws a stake away and that has to be somebody's deliberate
   *  choice, not the side effect of pressing the button that usually means
   *  "again". A live round is finished by the rope or by the Buster. */
  function startRound() {
    if (round.phase.kind === 'settled') RD.newRound(round);
    if (round.phase.kind !== 'bet-entry') return Promise.resolve(false);
    play.banner = '';
    return RD.commit(round);
  }

  function setWager(v) {
    if (round.phase.kind !== 'bet-entry') return false;
    if (typeof v !== 'bigint' || v < RD.MIN_WAGER || v > round.balanceLamports) return false;
    round.wagerLamports = v;
    return true;
  }

  function init(opts) {
    opts = opts || {};
    needsPaint = typeof opts.paint === 'function' ? opts.paint : null;
    resetWalker();
    return true;
  }

  /* ═════════════════════════════════════════════════════════════════════════
   * HARNESS SEAM — for _qa-xl-play.mjs, and for nothing else.
   *
   * Every entry point below either drives the same functions a player drives,
   * or hands back state to be measured. None of them can make the round pay
   * differently: the money lives in js/xlround.js and this file never writes a
   * field of it. `manual` exists so the gate can own the clock — a frame-by-
   * frame comparison of two runs is only meaningful at a fixed dt.
   * ═════════════════════════════════════════════════════════════════════════ */

  function __hunterProbe() {
    var h = play.hunter;
    if (!h) return null;
    var p = hunterPos(h);
    return {
      x: p[0], y: p[1], stage: h.stage, t: h.t, dot: h.dot,
      col: h.col, row: h.row, angle: h.angle,
      revealReads: h.__revealReads, revealedAtMs: h.__revealedAtMs,
    };
  }

  root.SwoobahXLPlay = {
    /* the wiring */
    init: init, update: update, draw: draw, animating: animating,
    eatenMask: function () { return play.eaten; },
    hud: hud, banner: function () { return play.banner; },
    formatUnits: formatUnits,
    setWant: setWant, startRound: startRound, setWager: setWager,
    roundState: function () { return round; },
    roundRunning: roundRunning,
    ropeDropped: function () { return play.ropeCell !== null; },
    ropeCell: function () { return play.ropeCell ? [play.ropeCell[0], play.ropeCell[1]] : null; },
    grabCell: function () { return play.grabCell ? [play.grabCell[0], play.grabCell[1]] : null; },
    playerCell: function () { return [play.col, play.row]; },
    repaint: function () { if (needsPaint) needsPaint(); },

    /* the constants a caller may legitimately need */
    SPAWN: SPAWN, TUNNEL_ROWS: TUNNEL_ROWS,
    PLAYER_SPEED_CELLS_PER_S: PLAYER_SPEED_CELLS_PER_S,
    HUNTER_APPROACH_MS: HUNTER_APPROACH_MS, HUNTER_WITHDRAW_MS: HUNTER_WITHDRAW_MS,
    HUNTER_RING_CELLS: HUNTER_RING_CELLS, HUNTER_ANGLE_STEP_RAD: HUNTER_ANGLE_STEP_RAD,
    PLAYER_RADIUS_CELLS: PLAYER_RADIUS_CELLS, ROPE_RADIUS_CELLS: ROPE_RADIUS_CELLS,
    HUNTER_RADIUS_CELLS: HUNTER_RADIUS_CELLS, ROPE_RING_FRAC: ROPE_RING_FRAC,
    PLAYER_FILL: PLAYER_FILL, ROPE_DEAD_STROKE: ROPE_DEAD_STROKE,
    ROPE_LIVE_FILL: ROPE_LIVE_FILL, HUNTER_FILL: HUNTER_FILL,
    ROPE_REFUSE_MS: ROPE_REFUSE_MS, MAX_FRAME_MS: MAX_FRAME_MS,

    /* the seam */
    __setManual: function (on) { play.manual = !!on; },
    __play: function () { return play; },
    __pos: screenPos,
    __cellPx: cellPx,
    __hunter: __hunterProbe,
    __forceBuster: function (fake, dot) { onBuster({ type: 'buster', fake: !!fake, dot: dot }); },
    __readout: readout,
    __resetWalker: resetWalker,
    __unsubscribeRound: function () { return unsubscribeRound(); },
    __placeAt: function (col, row) {
      /* Put the walker on a named square. It changes nothing a player could not
       * have reached by walking; it only saves the gate the walk. */
      play.col = col; play.row = row; play.prog = 0; play.dir = null; play.want = null;
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
