/* Swoobah Man — GAME LOOP + RENDERER (spec §6.3, §7).
 *
 * PLAIN ARCADE BUILD. No money, no ladder, no cash-out, no server. This is the
 * §11 step-4 deliverable: "playable with a debug HUD, no money."
 *
 * Logic runs on a FIXED TIMESTEP at 60.60606 Hz (the arcade rate) via an
 * accumulator; rendering is decoupled and runs on rAF. Logical resolution is
 * 224×288, integer-scaled to the viewport. Collision is TILE-BASED — same tile
 * = contact, no pixel hitboxes.
 */
(function (root) {
  'use strict';

  var M = root.SwoobahMaze, T = root.SwoobahTables, E = root.SwoobahEntities;
  var SM = root.SwoobahMath, Round = root.SwoobahRound;
  /* Headless fallback: the node gate loads the engine with no DOM, so the
   * chassis is absent. The engine must never depend on it existing. */
  var NOOP = function () {};
  var UI = root.SwoobahUI || {
    init: NOOP, render: NOOP, flyMote: NOOP, cancelMotes: NOOP, onCta: NOOP,
  };
  var TILE = 8, COLS = M.W, ROWS = M.H;
  var HUD_TOP_ROWS = 3;                       // rows 0-1 HUD, row 2 blank
  var VIEW_W = COLS * TILE;                   // 224
  var VIEW_H = (ROWS + HUD_TOP_ROWS + 2) * TILE; // 288
  var MAZE_Y = HUD_TOP_ROWS * TILE;           // 24

  /* PLACEHOLDER PALETTE — see docs/02-palette.md (pending the swoobz.com brand
   * answer). Constraints held from §6.2: pure #000 void, one saturated hue for
   * the maze, quantised ramps, NEVER pure #FFFFFF for text. Hues deliberately
   * occupy different roles than the arcade original. */
  var PAL = {
    bg: '#000000',
    /* THE MAZE IS STRUCTURE, NOT AN ACCENT. It was violet, which measured
     * 2.79:1 against the void — under the 3:1 UI floor — and violet-on-black
     * beside a cyan halo is the banned pair. No shipped Original spends an
     * accent on structure; Pulse/Assay/Vending all keep chrome neutral.
     * This is Pulse's hologram ink flattened onto black
     * (`PulseSceneBackdrop.tsx:94`, rgba(41,230,255,0.45) -> #126873): the
     * world's grid is dim holo ink, at 3.25:1, and it stops competing with the
     * money and the player. Three quantised steps — mass, line, lit core —
     * because one mid-value stroke is a LINE, and core-over-dim-over-mass is a
     * tube. The lit step stays well short of volt so the maze never reads as
     * the player. */
    wallMass: '#071F23', wall: '#126873', wallLit: '#1A96A6',
    orb: '#f0b542', power: '#f5d98a',          // gold = money (shared registry)
    gateIdle: '#3a2b10',                       // cold filament, deliberately sub-3:1
    player: '#00F0FF', playerDim: '#00848C',   // registry volt = player
    text: '#E8ECF1', textDim: '#9AA3B2',       // never pure white
    /* BLOOD IS THE WARDEN'S AND NOTHING ELSE'S. It used to be the chaser's
     * colour too, so the first death read as "the red hunter got me" — which
     * destroys the "hunters cost time, never money" promise exactly when it
     * matters. No hunter wears blood, gold (money) or volt (you). Orange is
     * gone too: at 8px beside gold dots it read as money. */
    danger: '#FF5D5D',
    hunters: {
      chaser: '#FF2E7E', ambusher: '#3DDC97', flanker: '#9FB6E8',
      erratic: '#F2F3EF', stalker: '#98A1B3',
    },
  };

  /* Hunter contact behaviour. Now that the ladder is live this is 'stun' —
   * hunter contact costs ~0.7 s and a knockback, NEVER money. Only the Warden
   * ends a run, and the Warden is the reveal of a sealed outcome. */
  var CONTACT_MODE = 'stun';

  // ── deterministic cosmetic PRNG (fragile wander only — never an outcome) ──
  function mulberry32(seed) {
    var s = seed >>> 0;
    return function () {
      s = (s + 0x6d2b79f5) >>> 0;
      var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  var S = null;   // the whole game state

  function newGame() {
    return {
      grid: M.build(),
      player: E.makePlayer(),
      hunters: E.makeHunters(),
      rand: mulberry32(0x53574f42),                // "SWOB" — cosmetic wander only
      round: Round.makeState(),
      warden: null, settleFrames: 0, idleFrames: 0,
      layer: 1, score: 0, high: loadHigh(), lives: 3,
      phase: 'idle', phaseFrames: T.TIMING.READY_DELAY_FIRST,
      waveIdx: 0, waveFrames: 0,
      fragileFrames: 0, fragileChain: 0, freezeFrames: 0,
      stunFrames: 0, deathFrames: 0, flashFrames: 0, justAte: 0,
      trail: [], frame: 0, cornerGain: 0, paused: false,
    };
  }

  function loadHigh() {
    try { return parseInt(localStorage.getItem('swoobah-high') || '0', 10) || 0; } catch (e) { return 0; }
  }
  function saveHigh(v) {
    try { localStorage.setItem('swoobah-high', String(v)); } catch (e) { /* private mode */ }
  }

  function resetPositions(s) {
    s.player = E.makePlayer();
    s.hunters = E.makeHunters();
    s.waveIdx = 0; s.waveFrames = 0;
    s.fragileFrames = 0; s.fragileChain = 0;
    s.trail = [];
  }

  // ── §7.1 wave scheduler ──────────────────────────────────────────────────
  function advanceWaves(s) {
    if (s.fragileFrames > 0) return;                 // waves PAUSE during Fragile
    var waves = T.wavesFor(s.layer);
    var len = waves[s.waveIdx];
    if (len === Infinity) return;                    // phase 8 runs forever
    s.waveFrames++;
    if (s.waveFrames >= len) {
      s.waveFrames = 0;
      s.waveIdx = Math.min(s.waveIdx + 1, waves.length - 1);
      // Forced reversal for every hunter outside the den on EVERY patrol↔stalk
      // transition — overrides the never-reverse rule (§7.1).
      for (var i = 0; i < s.hunters.length; i++) {
        var h = s.hunters[i];
        if (h.mode !== 'den' && !h.eaten) h.pendingReverse = true;
      }
    }
  }
  function currentMode(s) { return T.waveMode(s.waveIdx); }

  // ── one logic tick ───────────────────────────────────────────────────────
  function tick(s) {
    s.frame++;

    if (s.freezeFrames > 0) { s.freezeFrames--; return; }   // fragile-hunter eat freeze

    if (s.phase === 'idle') return;                // waiting on a bet — nothing moves
    if (s.phase === 'ready') {
      if (--s.phaseFrames <= 0) { s.phase = 'play'; }
      return;
    }
    if (s.phase === 'dying') {                     // the Warden's beat, then the receipt
      if (--s.deathFrames <= 0) { s.phase = 'settled'; s.settleFrames = T.frames(2); UI.render(); }
      return;
    }
    if (s.phase === 'settled') {
      if (s.settleFrames > 0) s.settleFrames--;
      return;
    }
    if (s.phase === 'clear') {
      if (--s.flashFrames <= 0) {
        s.layer++;
        s.grid = M.build();
        resetPositions(s);
        s.phase = 'ready'; s.phaseFrames = T.TIMING.READY_DELAY;
      }
      return;
    }
    if (s.phase !== 'play') return;

    var spd = T.speedFor(s.layer);
    var p = s.player;

    // ── player ──
    if (s.stunFrames > 0) {
      s.stunFrames--;
    } else {
      var eating = s.justAte > 0;
      var pPct = s.fragileFrames > 0 ? (spd.fPlayer || spd.player) : (eating ? spd.eating : spd.player);
      p.acc += T.pxPerFrame(pPct);
      var px = 0; while (p.acc >= 1) { px++; p.acc -= 1; }
      E.updatePlayer(p, s.grid, px);
      if (s.justAte > 0) s.justAte--;
    }

    // trail buffer — the STALKER targets where you WERE, so it cuts the corner
    // you just turned instead of following you round it.
    s.trail.push({ col: p.col, row: p.row });
    if (s.trail.length > 24) s.trail.shift();
    var trailTile = s.trail.length >= 20 ? s.trail[s.trail.length - 20] : null;

    collect(s);
    if (s.phase !== 'play') return;

    /* THE GATE — walking onto it banks the run. Cash-out is a destination, not
     * a button, so it can never be instant. */
    if (p.col === M.GATE.col && p.row === M.GATE.row && s.round.phase.kind === 'active') {
      Round.cashOut(s.round, false);
      s.phase = 'settled'; s.settleFrames = T.frames(2);
      UI.cancelMotes(); UI.render();
      return;
    }

    /* ANTI-STALL. Standing still must never walk you UP the ladder (that would
     * be the laziest possible bot). Idling forces a CASH-OUT at the current
     * multiplier instead — it resolves the round, and it is player-favourable. */
    s.idleFrames = (s.justAte > 0) ? 0 : s.idleFrames + 1;
    if (s.idleFrames > T.frames(30) && s.round.phase.kind === 'active') {
      Round.cashOut(s.round, true);
      s.phase = 'settled'; s.settleFrames = T.frames(2);
      UI.cancelMotes(); UI.render();
      return;
    }

    // ── fragile window ──
    if (s.fragileFrames > 0) {
      s.fragileFrames--;
      if (s.fragileFrames === 0) {
        for (var i = 0; i < s.hunters.length; i++) {
          if (s.hunters[i].mode === 'fragile') s.hunters[i].mode = currentMode(s);
        }
        // NOTE: no forced reversal when Fragile ENDS (§7.1). Deliberate.
      }
    } else {
      advanceWaves(s);
    }

    // ── hunters ──
    var chaser = s.hunters[0];
    var elroy1 = s.grid.remaining <= spd.elroy1At;
    var elroy2 = s.grid.remaining <= spd.elroy2At;
    for (var j = 0; j < s.hunters.length; j++) {
      var h = s.hunters[j];
      h.trail = trailTile;

      if (h.mode === 'den') {                                  // staggered release
        if (s.frame > h.releaseOrder * T.TIMING.RELEASE_STAGGER + T.frames(0.5)) {
          h.mode = currentMode(s);
        }
        continue;
      }
      if (h.mode !== 'fragile' && !h.eaten) h.mode = currentMode(s);

      // ELROY — the CHASER speeds up and IGNORES patrol entirely once the board
      // thins out. This is what makes the endgame of every maze feel like a hunt.
      h.elroy = false;
      var pct;
      if (h.eaten) {
        pct = 130;                                             // eyes hurry home, never slowed
      } else if (h.mode === 'fragile') {
        pct = spd.fHunter || 50;
      } else if (h.id === 'chaser' && elroy2) {
        pct = spd.elroy2; h.elroy = true;
      } else if (h.id === 'chaser' && elroy1) {
        pct = spd.elroy1; h.elroy = true;
      } else {
        pct = spd.hunter;
      }
      // §7.2 tunnel: hunters drop to 40-50%. The player is NOT slowed, and
      // returning eyes are not slowed. Biggest player advantage in the game.
      if (!h.eaten && M.isTunnel(h.col, h.row)) pct = Math.min(pct, spd.tunnel);

      h.acc += T.pxPerFrame(pct);
      var hpx = 0; while (h.acc >= 1) { hpx++; h.acc -= 1; }

      var prevCol = h.col, prevRow = h.row;
      E.updateHunter(h, s.grid, hpx, p, { col: chaser.col, row: chaser.row }, s.rand);

      if (h.eaten && h.col === h.den.col && h.row === h.den.row) {
        h.eaten = false; h.mode = currentMode(s);
      }
      checkContact(s, h, prevCol, prevRow);
      if (s.phase !== 'play') return;
    }
  }

  /** Screen position of a maze tile, for launching a mote into the gauge.
   *  Null when there is no canvas (headless gate). */
  function tileScreen(col, row) {
    if (!canvas || !canvas.getBoundingClientRect) return null;
    var r = canvas.getBoundingClientRect();
    return {
      x: r.left + (col * TILE + TILE / 2) * scale,
      y: r.top + (row * TILE + TILE / 2 + MAZE_Y) * scale,
    };
  }

  /** THE WARDEN — a sixth entity that exists only to end a run. Never patrols,
   *  never bluffs, appears exactly once, adjacent, instant. It is the REVEAL of
   *  an outcome sealed at bet acceptance, not a roll of its own. */
  function summonWarden(s) {
    s.warden = { col: s.player.col, row: s.player.row, start: s.frame };
    UI.cancelMotes();                       // nothing lands in the gauge after you die
    s.phase = 'dying';
    s.deathFrames = T.TIMING.PRE_DEATH_PAUSE + T.TIMING.DEATH_ANIM_FRAMES;
    UI.render();
  }

  function collect(s) {
    var p = s.player, i = M.key(p.col, p.row);
    if (s.grid.orbs[i]) {
      s.grid.orbs[i] = false; s.grid.remaining--;
      s.score += T.SCORE.ORB;
      s.player.stall = T.TIMING.EAT_STALL_ORB;                 // 1-frame movement stall
      s.justAte = 8;
      // ── the rung ──
      var res = Round.eatDot(s.round);
      if (res === 'bust') { summonWarden(s); return; }
      if (res === 'climb' || res === 'cap') {
        var pt = tileScreen(p.col, p.row);
        if (pt) UI.flyMote(pt.x, pt.y);
        UI.render();
        if (res === 'cap') { s.phase = 'settled'; s.settleFrames = T.frames(2); }
      }
      onCollect(s);
    } else if (s.grid.power[i]) {
      s.grid.power[i] = false; s.grid.remaining--;
      s.score += T.SCORE.POWER_ORB;
      s.player.stall = T.TIMING.EAT_STALL_POWER;               // 3-frame stall
      s.justAte = 8;
      var spd = T.speedFor(s.layer);
      if (spd.fragileSec > 0) {
        s.fragileFrames = T.frames(spd.fragileSec);
        s.fragileChain = 0;                                    // chain resets on each Power Orb
        for (var j = 0; j < s.hunters.length; j++) {
          var h = s.hunters[j];
          if (h.mode !== 'den' && !h.eaten) { h.mode = 'fragile'; h.pendingReverse = true; }
        }
      } else {
        // Layer 17+ / 19+: the Power Orb still REVERSES hunters but no longer
        // makes them Fragile (§7.2). The scariest moment in the game.
        for (var k = 0; k < s.hunters.length; k++) {
          if (s.hunters[k].mode !== 'den' && !s.hunters[k].eaten) s.hunters[k].pendingReverse = true;
        }
      }
      onCollect(s);
    }
  }

  function onCollect(s) {
    if (s.score > s.high) { s.high = s.score; saveHigh(s.high); }
    if (s.grid.remaining <= 0) {
      s.phase = 'clear';
      s.flashFrames = T.TIMING.LAYER_CLEAR_FLASHES * T.TIMING.LAYER_CLEAR_FLASH_F * 2;
    }
  }

  /* Tile-based collision. §7.2 PASS-THROUGH QUIRK: if the player and a hunter
   * swap tiles in the same frame, no contact registers. Deterministic, and part
   * of the feel — keep it. */
  function checkContact(s, h, prevCol, prevRow) {
    var p = s.player;
    var same = (h.col === p.col && h.row === p.row);
    var swapped = (prevCol === p.col && prevRow === p.row && h.col !== p.col);
    if (!same || swapped) return;
    if (h.eaten) return;

    if (h.mode === 'fragile') {
      var idx = Math.min(s.fragileChain, T.SCORE.FRAGILE_CHAIN.length - 1);
      s.score += T.SCORE.FRAGILE_CHAIN[idx];
      s.fragileChain++;
      h.eaten = true; h.mode = currentMode(s);
      s.freezeFrames = T.TIMING.FRAGILE_CONTACT_FREEZE;        // ~1 s, everything halted
      if (s.score > s.high) { s.high = s.score; saveHigh(s.high); }
      return;
    }

    if (CONTACT_MODE === 'stun') {
      // MONEY DESIGN (§5.3): costs time and position, never money.
      if (s.stunFrames <= 0) s.stunFrames = T.TIMING.STUN_FRAMES;
      return;
    }
    s.phase = 'dying';
    s.deathFrames = T.TIMING.PRE_DEATH_PAUSE + T.TIMING.DEATH_ANIM_FRAMES;
  }

  // ── rendering ────────────────────────────────────────────────────────────
  /* TRUE PIXEL PIPELINE. Everything is drawn into a 224x288 BACKBUFFER at 1x,
   * then blitted to the visible canvas at an integer scale with smoothing off.
   *
   * This matters more than it looks. Drawing paths into a ctx.scale()'d context
   * anti-aliases every curve and diagonal at device resolution — so the
   * "1980 hardware" was a claim, not a fact: grey fringes on every hunter,
   * sub-pixel rotation on the Warden, smooth vector type inside the "CRT".
   * Through a 1x backbuffer every curve becomes stepped and every fractional
   * coordinate is quantised for real. It is also legally load-bearing: the
   * defence is "we reproduce the hardware LIMITS", so reproduce them. */
  /** MUST track `#stage { padding }` in styles.css — a mismatch silently
   *  overflows the canvas out of its own card. */
  var STAGE_PAD = 16;
  var canvas, sctx, back, ctx, scale = 2, cssScale = 2, showDebug = false;

  function setupCanvas() {
    canvas = document.getElementById('screen');
    sctx = canvas.getContext('2d', { alpha: false });
    back = document.createElement('canvas');
    back.width = VIEW_W; back.height = VIEW_H;
    ctx = back.getContext('2d', { alpha: false });
    resize();
    window.addEventListener('resize', resize);
  }

  function resize() {
    var wrap = document.getElementById('stage');
    /* Height must come from the VIEWPORT, not from #stage — the stage sizes
     * itself to the canvas, so reading its height to size the canvas is a
     * chicken-and-egg that pins the scale at 1x.
     * The integer scale is computed in DEVICE pixels: on a phone at DPR 2-3
     * that buys a 2-3x sharper, larger canvas while every pixel stays exactly
     * square. CSS size is then the fractional consequence, which is fine. */
    var dpr = window.devicePixelRatio || 1;
    var maxW = (wrap.clientWidth - STAGE_PAD * 2) * dpr;
    var maxH = Math.min(window.innerHeight * 0.76, 820) * dpr;
    scale = Math.max(1, Math.floor(Math.min(maxW / VIEW_W, maxH / VIEW_H)));
    cssScale = scale / dpr;
    canvas.width = VIEW_W * scale;
    canvas.height = VIEW_H * scale;
    canvas.style.width = (VIEW_W * cssScale) + 'px';
    canvas.style.height = (VIEW_H * cssScale) + 'px';
    sctx.imageSmoothingEnabled = false;
  }

  function render(s) {
    ctx.fillStyle = PAL.bg;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    drawMaze(s);
    drawWatermark(s);
    drawCollectibles(s);
    drawHunters(s);
    drawPlayer(s);
    drawWarden(s);
    drawHud(s);
    drawOverlays(s);

    sctx.imageSmoothingEnabled = false;
    sctx.drawImage(back, 0, 0, canvas.width, canvas.height);
    drawScanlines();
  }

  /* Neon wireframe walls: a 1px bright edge drawn only where a wall tile faces
   * a corridor. Reads as a single-hue neon maze on black (§6.2) and is
   * structurally distinct from the original's double-line wall glyphs. */
  /* Walls in THREE quantised violet steps — mass, companion line, bright core.
   *
   * The previous version stroked a 1px mid-violet edge and left the wall
   * interior pure black, so a 10x3 slab rendered as a hollow outlined
   * rectangle: that is a debug view of the collision grid, and it read as graph
   * paper. Filling the mass is what makes it a maze; the bright core over a
   * dim companion is what makes the edge read as a tube rather than a line.
   * Deliberately NOT a double-line outline — that is the protected original's
   * wall grammar and our distinctness partly rests on not having it. */
  function drawMaze(s) {
    var flash = (s.phase === 'clear') && (Math.floor(s.flashFrames / T.TIMING.LAYER_CLEAR_FLASH_F) % 2 === 0);
    var core = flash ? PAL.text : PAL.wallLit;
    var mass = flash ? PAL.wall : PAL.wallMass;
    var i, r, c, x, y;

    // 1. mass
    ctx.fillStyle = mass;
    for (r = 0; r < ROWS; r++) for (c = 0; c < COLS; c++) {
      if (!M.isWall(s.grid, c, r)) continue;
      ctx.fillRect(c * TILE, r * TILE + MAZE_Y, TILE, TILE);
    }

    // 2. edges: dim companion inset by 1px, bright core on the corridor face.
    //    Runs are chamfered by one pixel at convex corners — the pixel-grammar
    //    equivalent of a bent tube, and the cheapest "a human drew this" signal.
    var faces = [
      [0, -1, 'h', 0], [0, 1, 'h', TILE - 1], [-1, 0, 'v', 0], [1, 0, 'v', TILE - 1],
    ];
    for (var pass = 0; pass < 2; pass++) {
      ctx.fillStyle = pass === 0 ? (flash ? PAL.text : PAL.wall) : core;
      var inset = pass === 0 ? 1 : 0;
      for (r = 0; r < ROWS; r++) for (c = 0; c < COLS; c++) {
        if (!M.isWall(s.grid, c, r)) continue;
        x = c * TILE; y = r * TILE + MAZE_Y;
        for (i = 0; i < 4; i++) {
          var f = faces[i];
          if (M.isWall(s.grid, M.wrapCol(c + f[0], r), r + f[1])) continue;
          // chamfer: shorten the run where the perpendicular neighbour is open
          var a = 0, b = TILE;
          if (f[2] === 'h') {
            if (!M.isWall(s.grid, M.wrapCol(c - 1, r), r)) a = 1;
            if (!M.isWall(s.grid, M.wrapCol(c + 1, r), r)) b = TILE - 1;
            ctx.fillRect(x + a, y + f[3] + (f[1] < 0 ? inset : -inset), b - a, 1);
          } else {
            if (!M.isWall(s.grid, c, r - 1)) a = 1;
            if (!M.isWall(s.grid, c, r + 1)) b = TILE - 1;
            ctx.fillRect(x + f[3] + (f[0] < 0 ? inset : -inset), y + a, 1, b - a);
          }
        }
      }
    }
  }

  function drawCollectibles(s) {
    ctx.fillStyle = PAL.orb;
    for (var r = 0; r < ROWS; r++) {
      for (var c = 0; c < COLS; c++) {
        if (!s.grid.orbs[M.key(c, r)]) continue;
        ctx.fillRect(c * TILE + 3, r * TILE + MAZE_Y + 3, 2, 2);
      }
    }
    var pulse = 2.5 + Math.sin(s.frame / 6) * 1.1;
    ctx.fillStyle = PAL.power;
    for (var r2 = 0; r2 < ROWS; r2++) {
      for (var c2 = 0; c2 < COLS; c2++) {
        if (!s.grid.power[M.key(c2, r2)]) continue;
        ctx.beginPath();
        ctx.arc(c2 * TILE + 4, r2 * TILE + MAZE_Y + 4, pulse, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    drawGate(s);
  }

  /* The maker's mark, struck into the monolith at the heart of the maze — the
   * one large solid face the board has. Every shipped Original carries one
   * (AUTOMAT's canvas marquee, Pulse's maker's mark); this build had none.
   * Deliberately quiet: it is a mark on the cabinet, not a message to read. */
  function drawWatermark(s) {
    var cx = 14 * TILE, cy = 15 * TILE + MAZE_Y + 4;
    ctx.save();
    ctx.font = '6px "Geist Mono", ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = PAL.text;
    ctx.fillText('SWOOBZ', cx, cy);
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = PAL.player;                 // the OO chain, volt, per house
    ctx.fillRect(cx - 5, cy + 4, 10, 1);
    ctx.restore();
    ctx.textAlign = 'left';
  }

  /* The GATE, in-canvas: the pixel echo of the DOM gauge. It charges with the
   * SAME meterFrac() the gauge needle uses — one projection, everything reads
   * off it. Dark and inert until a run is live. */
  /* THE GATE. It used to be an unlabelled 8px square drawn in the power-orb
   * colour with the power-orb pulse — the one exit from the loop, painted like
   * the wallpaper. It is now unmistakable and mimics nothing:
   *   - a CYAN goalpost (cyan = you / your action). No collectible is cyan.
   *   - a GOLD charge climbing inside it (gold = your money accumulating).
   *   - a literal "GATE" plate above it, so it never has to be guessed.
   * Visible when idle too, so you can plan the route before you commit. */
  function drawGate(s) {
    var gx = M.GATE.col * TILE, gy = M.GATE.row * TILE + MAZE_Y;
    var live = s.round.phase.kind === 'active';
    var frac = live ? SM.meterFrac(Round.liveMultiplierBps(s.round)) : 0;

    // goalpost: two uprights + a lintel, open at the bottom (you walk IN)
    ctx.fillStyle = live ? PAL.player : PAL.gateIdle;
    ctx.fillRect(gx, gy, 1, TILE);
    ctx.fillRect(gx + TILE - 1, gy, 1, TILE);
    ctx.fillRect(gx, gy, TILE, 1);

    if (live) {
      var h = Math.max(1, Math.round((TILE - 2) * frac));
      ctx.fillStyle = PAL.orb;                       // gold: the money inside
      ctx.fillRect(gx + 2, gy + TILE - h, TILE - 4, h);
      // low-frequency hum, not a flicker (2-state, arcade grammar)
      if (Math.floor(s.frame / 26) % 2 === 0) {
        ctx.fillStyle = PAL.power;
        ctx.fillRect(gx + 2, gy + TILE - h, TILE - 4, 1);
      }
    }

    // the plate — always readable, never guessed
    ctx.font = '6px "Geist Mono", ui-monospace, monospace';
    ctx.textAlign = 'center';
    var lx = gx + TILE / 2, ly = gy + TILE + 1;
    ctx.fillStyle = PAL.bg;
    ctx.fillRect(lx - 12, ly, 24, 8);
    ctx.fillStyle = live ? PAL.player : PAL.textDim;
    ctx.textBaseline = 'top';
    ctx.fillText('GATE', lx, ly + 1);
    ctx.textAlign = 'left';
  }

  /* The Warden. Not a hunter — an eruption. Angular, rose, and it arrives with
   * the round already decided. */
  function drawWarden(s) {
    if (!s.warden) return;
    var t = Math.min(1, (s.frame - s.warden.start) / 26);
    var x = s.warden.col * TILE + 4, y = s.warden.row * TILE + MAZE_Y + 4;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(t * 0.9);
    ctx.globalAlpha = 1 - t * 0.25;
    ctx.fillStyle = PAL.danger;
    var spikes = 8, rOut = 4 + t * 13, rIn = rOut * 0.42;
    ctx.beginPath();
    for (var i = 0; i < spikes * 2; i++) {
      var a = (i / (spikes * 2)) * Math.PI * 2;
      var rr = i % 2 === 0 ? rOut : rIn;
      if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  /* §2 — the protagonist must NOT be a circle with a V-wedge mouth, and must
   * not gobble open/closed about its centre. Swoobah Man is a rounded CORE with
   * a leading INTAKE SLOT, and his eating gesture is a squash-swallow along the
   * axis of travel. Different silhouette, different gesture. */
  function drawPlayer(s) {
    var p = s.player;
    if (s.phase === 'dying') return drawDeath(s);
    var x = p.x, y = p.y + MAZE_Y;
    var horiz = (p.dir === 'left' || p.dir === 'right');
    var sq = s.player.stall > 0 ? 0.78 : 1;                    // squash-swallow
    var w = 12 * (horiz ? sq : 1 / sq) / 2;
    var h = 12 * (horiz ? 1 / sq : sq) / 2;

    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = s.stunFrames > 0 && (s.frame >> 2) % 2 ? PAL.playerDim : PAL.player;
    ctx.beginPath();
    roundRect(ctx, -w, -h, w * 2, h * 2, 4);
    ctx.fill();
    // the intake slot on the leading edge
    ctx.fillStyle = PAL.bg;
    var d = E.DIRS[p.dir];
    var open = 1.6 + Math.abs(Math.sin(s.frame / 5)) * 2.4;
    ctx.fillRect(d.dx * (w - 2) - (d.dx ? 1.5 : open), d.dy * (h - 2) - (d.dy ? 1.5 : open),
                 d.dx ? 3 : open * 2, d.dy ? 3 : open * 2);
    ctx.restore();
  }

  function drawDeath(s) {
    var p = s.player, x = p.x, y = p.y + MAZE_Y;
    var t = 1 - (s.deathFrames / (T.TIMING.PRE_DEATH_PAUSE + T.TIMING.DEATH_ANIM_FRAMES));
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = Math.max(0, 1 - t);
    ctx.strokeStyle = PAL.player;
    ctx.lineWidth = 1;
    for (var i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(0, 0, 2 + t * (10 + i * 6), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  /* §2 — hunters must NOT have a domed top + scalloped skirt, and must NOT have
   * two white ovals with direction-tracking pupils. These are ANGULAR shapes
   * with a single horizontal VISOR SLIT. Five distinct silhouettes so they stay
   * tellable apart without colour (§9 colour-blind rule).
   * Fragile presentation is translucency + shrink + a tightening warning ring —
   * NOT a blue body, NOT a white flash. */
  var SHAPES = {
    chaser:   [[0, -7], [7, 0], [0, 7], [-7, 0]],                          // diamond
    ambusher: [[0, -7], [7, 6], [-7, 6]],                                  // triangle
    flanker:  [[0, -7], [7, -2], [4, 7], [-4, 7], [-7, -2]],               // pentagon
    erratic:  [[0, -7], [7, 2], [0, 7], [-7, 2], [0, 0]],                  // chevron
    stalker:  [[-4, -7], [4, -7], [7, 0], [4, 7], [-4, 7], [-7, 0]],       // hexagon
  };

  function drawHunters(s) {
    for (var i = 0; i < s.hunters.length; i++) {
      var h = s.hunters[i];
      var x = h.x, y = h.y + MAZE_Y;
      ctx.save();
      ctx.translate(x, y);

      if (h.eaten) {                                            // eyes only, heading home
        ctx.fillStyle = PAL.textDim;
        ctx.fillRect(-5, -2, 10, 3);
        ctx.restore();
        continue;
      }

      var fragile = (h.mode === 'fragile');
      if (fragile) {
        var pulses = T.speedFor(s.layer).pulses || 5;
        var warn = s.fragileFrames < pulses * T.TIMING.WARN_PULSE_FRAMES;
        var tighten = warn ? (s.fragileFrames % T.TIMING.WARN_PULSE_FRAMES) / T.TIMING.WARN_PULSE_FRAMES : 1;
        ctx.globalAlpha = 0.45;
        ctx.scale(0.72, 0.72);
        // the tightening warning ring replaces the protected blue→white flash
        ctx.strokeStyle = PAL.text;
        ctx.globalAlpha = warn ? 0.35 + 0.5 * (1 - tighten) : 0.25;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(0, 0, 8 + (warn ? tighten * 4 : 3), 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 0.5;
      }

      var pts = SHAPES[h.id];
      ctx.fillStyle = PAL.hunters[h.id];
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (var k = 1; k < pts.length; k++) ctx.lineTo(pts[k][0], pts[k][1]);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = PAL.bg;                                   // the visor slit
      ctx.fillRect(-4, -1.5, 8, 2.5);
      ctx.restore();
    }
  }

  /* No lives row. There is no lives mechanic in the money game — hunter contact
   * is a stun and the Warden is instant and singular — so three chips promising
   * three deaths was a false affordance on a real-money surface.
   * The "no cash value" disclaimer sits directly UNDER the score it disclaims,
   * not 250px away at the other end of the bar. */
  function drawHud(s) {
    ctx.font = '7px "Geist Mono", ui-monospace, monospace';
    ctx.textBaseline = 'top';
    ctx.fillStyle = PAL.textDim;
    ctx.fillText('SCORE', 4, 2);
    ctx.fillStyle = PAL.text;
    ctx.fillText(String(s.score).padStart(6, '0'), 4, 10);
    ctx.fillStyle = PAL.textDim;
    ctx.font = '6px "Geist Mono", ui-monospace, monospace';
    ctx.fillText('NO CASH VALUE', 4, 18);

    ctx.font = '7px "Geist Mono", ui-monospace, monospace';
    ctx.fillStyle = PAL.textDim;
    ctx.fillText('LAYER', 190, 2);
    ctx.fillStyle = PAL.text;
    ctx.fillText(String(s.layer).padStart(2, '0'), 190, 10);
  }

  /* Banners sit on the row-21 tunnel, clear of the den cluster, and carry their
   * own black backing plate so they stay legible over orbs and hunters. */
  function banner(lines, colour) {
    var y = MAZE_Y + 21 * TILE + 4;
    ctx.textAlign = 'center';
    ctx.fillStyle = PAL.bg;
    ctx.fillRect(VIEW_W / 2 - 44, y - 8, 88, lines.length * 10 + 4);
    ctx.font = '8px "Geist Mono", ui-monospace, monospace';
    for (var i = 0; i < lines.length; i++) {
      ctx.fillStyle = i === 0 ? colour : PAL.textDim;
      if (i > 0) ctx.font = '7px "Geist Mono", ui-monospace, monospace';
      ctx.fillText(lines[i], VIEW_W / 2, y + i * 10);
    }
    ctx.textAlign = 'left';   // reset — the HUD draws left-aligned next frame
  }

  /* Guard: if a render ever throws, the rAF chain would die silently and the
   * game would freeze mid-frame with no console trace. Log once and keep the
   * loop alive instead. */
  function safeRender(s) {
    try { render(s); }
    catch (err) {
      if (!safeRender.warned) { safeRender.warned = true; console.error('[swoobah] render failed:', err); }
    }
  }

  function drawOverlays(s) {
    var o = s.round.outcome;
    if (s.phase === 'idle') banner(['PLACE A BET', 'START RUN →'], PAL.text);
    else if (s.phase === 'ready') banner(['READY'], PAL.power);
    else if (s.phase === 'dying') banner(['THE WARDEN'], PAL.danger);
    else if (s.phase === 'settled' && o) {
      banner(o.won
        ? [SM.formatMultiplier(o.multiplierBps), 'BANKED ' + SM.formatUsd(o.payoutLamports)]
        : ['BUST', 'DOT ' + (s.round.survived + 1)], o.won ? PAL.power : PAL.danger);
    }
    else if (s.paused) banner(['PAUSED'], PAL.text);

    if (showDebug) {
      var spd = T.speedFor(s.layer);
      var lines = [
        'mode ' + currentMode(s) + ' w' + s.waveIdx + ' ' + s.waveFrames + 'f',
        'orbs ' + s.grid.remaining + '/' + s.grid.orbCount,
        'spd p' + spd.player + ' h' + spd.hunter + ' t' + spd.tunnel,
        'elroy ' + (s.grid.remaining <= spd.elroy2At ? '2' : s.grid.remaining <= spd.elroy1At ? '1' : '-'),
        'fragile ' + s.fragileFrames + 'f  chain ' + s.fragileChain,
        'corner px ' + s.player.cornerPx,
        'tile ' + s.player.col + ',' + s.player.row + ' dir ' + s.player.dir,
        'contact ' + CONTACT_MODE,
      ];
      ctx.fillStyle = 'rgba(0,0,0,0.72)';
      ctx.fillRect(2, MAZE_Y + 2, 104, lines.length * 8 + 4);
      ctx.fillStyle = PAL.player;
      ctx.font = '6px "Geist Mono", ui-monospace, monospace';
      for (var i = 0; i < lines.length; i++) ctx.fillText(lines[i], 5, MAZE_Y + 5 + i * 8);
    }
  }

  /* CRT scanline + phosphor bloom (§6.2). Reduced-motion dampens it (§9). */
  /* Scanlines land on the SCREEN, after the blit — one line per rendered pixel
   * row, so they scale with the cabinet rather than eating the backbuffer. */
  function drawScanlines() {
    if (scale < 2) return;
    if (typeof window === 'undefined' || !window.matchMedia) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    sctx.save();
    sctx.globalAlpha = 0.16;
    sctx.fillStyle = '#000';
    var step = Math.max(2, scale);
    for (var y = 0; y < canvas.height; y += step * 2) sctx.fillRect(0, y, canvas.width, step);
    sctx.restore();
  }

  function roundRect(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  // ── input ────────────────────────────────────────────────────────────────
  var KEYS = {
    ArrowUp: 'up', ArrowLeft: 'left', ArrowDown: 'down', ArrowRight: 'right',
    w: 'up', a: 'left', s: 'down', d: 'right',
    W: 'up', A: 'left', S: 'down', D: 'right',
  };

  function bindInput() {
    window.addEventListener('keydown', function (ev) {
      var dir = KEYS[ev.key];
      if (dir) { S.player.wantDir = dir; ev.preventDefault(); return; }
      if (ev.key === 'Enter' && S.phase === 'over') { S = newGame(); return; }
      if (ev.key === 'p' || ev.key === 'P') S.paused = !S.paused;
      if (ev.key === 'F1' || ev.key === '`') { showDebug = !showDebug; ev.preventDefault(); }
    });

    var t0 = null;
    var stage = document.getElementById('stage');
    stage.addEventListener('touchstart', function (ev) {
      t0 = { x: ev.touches[0].clientX, y: ev.touches[0].clientY };
    }, { passive: true });
    stage.addEventListener('touchend', function (ev) {
      if (!t0) return;
      var t = ev.changedTouches[0];
      var dx = t.clientX - t0.x, dy = t.clientY - t0.y;
      if (Math.abs(dx) < 16 && Math.abs(dy) < 16) return;
      S.player.wantDir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
      t0 = null;
    }, { passive: true });

    document.querySelectorAll('[data-dir]').forEach(function (b) {
      var fire = function (ev) { ev.preventDefault(); S.player.wantDir = b.getAttribute('data-dir'); };
      b.addEventListener('touchstart', fire, { passive: false });
      b.addEventListener('mousedown', fire);
    });
    var dbg = document.getElementById('btn-debug');
    if (dbg) dbg.addEventListener('click', function () { showDebug = !showDebug; });
    var rst = document.getElementById('btn-reset');
    if (rst) rst.addEventListener('click', function () { S = newGame(); });
  }

  // ── the fixed-timestep loop ──────────────────────────────────────────────
  var acc = 0, last = 0, fps = 0, fpsAcc = 0, fpsN = 0;

  function frame(now) {
    if (!last) last = now;
    var dt = Math.min(now - last, 250);       // clamp after a tab-switch
    last = now;
    acc += dt;
    var guard = 0;
    while (acc >= T.FRAME_MS && guard < 8) {
      if (!S.paused) tick(S);
      acc -= T.FRAME_MS; guard++;
    }
    safeRender(S);
    fpsAcc += dt; fpsN++;
    if (fpsAcc >= 500) { fps = Math.round(1000 / (fpsAcc / fpsN)); fpsAcc = 0; fpsN = 0; }
    var el = document.getElementById('fps');
    if (el) el.textContent = fps + ' fps';
    requestAnimationFrame(frame);
  }

  function boot() {
    setupCanvas();
    S = newGame();
    bindInput();
    UI.init(S.round);

    /* The one CTA. In bet-entry it commits (which RESOLVES the whole round
     * server-side before a pixel moves); once settled it arms the next run.
     * While a run is live the CTA is disabled — you cash out at the GATE. */
    UI.onCta(function () {
      if (S.round.phase.kind === 'bet-entry') {
        Round.commit(S.round).then(function (ok) {
          if (!ok) return;
          S.grid = M.build();
          resetPositions(S);
          S.warden = null; S.idleFrames = 0; S.score = 0;
          S.phase = 'ready'; S.phaseFrames = T.TIMING.READY_DELAY;
          UI.render();
        });
      } else if (S.round.phase.kind === 'settled') {
        Round.newRound(S.round);
        S.warden = null; S.phase = 'idle';
        resetPositions(S);
        UI.render();
      }
    });

    requestAnimationFrame(frame);
  }

  /* `newGame` + `tick` are exported so the node gate can run the real engine
   * headlessly (no canvas, no DOM) — see validate.mjs. */
  root.SwoobahGame = {
    boot: boot, state: function () { return S; }, PAL: PAL,
    newGame: newGame, tick: tick, currentMode: currentMode, CONTACT_MODE: CONTACT_MODE,
    render: render,
    /** Test seam: lets the node gate drive the real render path against a
     *  stubbed 2D context, so a typo in a draw function fails the gate instead
     *  of silently freezing a browser canvas. */
    __setContextsForTest: function (backCtx, screenCtx, canvasLike) {
      ctx = backCtx; sctx = screenCtx; canvas = canvasLike; scale = 2; cssScale = 2;
    },
  };
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
  }
})(typeof window !== 'undefined' ? window : globalThis);
