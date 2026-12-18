/* SWOOBAH MAN · THE PORTRAIT FRAME (S38)
 * ============================================================================
 *
 * The phone is the primary surface and until this file existed the game was
 * unplayable on it: a 1.79:1 board contain-fitted into a 0.45:1 screen is a
 * ~380x181 CSS-px band in a black field, the thief three or four pixels tall,
 * under seven wrapped lines of keyboard hints, with no touch control of any
 * kind. The design is docs/MOBILE-FRAME-S38.md; this is the whole of its logic.
 *
 * WHAT IT DOES, AND WHAT IT DELIBERATELY DOES NOT
 *
 *   It owns exactly three things: the layout predicate (body.is-portrait), the
 *   follow-camera's focus point, and the touch input. It owns NO money, no
 *   round, no timing that scales with anything the round pays, and it draws
 *   NOTHING on the canvas -- the HUD stays DOM on purpose, because every gate
 *   in this project counts ink on that canvas.
 *
 *   The camera is not a transform wrapped around the draw call. Every projected
 *   coordinate in the game comes out of ONE struct, SwoobahBoardXL's `view`, so
 *   the camera is a change to that struct (B.camera) and to nothing else: the
 *   plate, the pellets, the cast, the rope, the plaque and their contact shadows
 *   all follow for free and no draw function learns a camera exists.
 *
 *   On a desktop viewport every entry point below is a no-op and B.camera stays
 *   off, which is what keeps 1600x900 byte-identical.
 *
 * THE INPUT IS ONE DOOR. The pad and the swipe both call the `walk` callback
 * the page hands to init(), which is the same function the keyboard calls. A
 * touch device gets no second path into the engine.
 */
(function (root) {
  'use strict';

  var B = root.SwoobahBoardXL;
  var P = root.SwoobahXLPlay;

  /* ── THE CONSTANTS ────────────────────────────────────────────────────────
   * Module constants, all of them: nothing here is a function of the wager, the
   * meter, the streak or the session (RG-C5). */

  /* The layout predicate. A phone in portrait, and nothing else -- a 900-px-wide
   * landscape window is a desktop and keeps the desktop frame. */
  var PORTRAIT_MAX_W = 900;

  /* THE ZOOM IS DERIVED FROM THE DELIVERED THIEF, not chosen.
   * assets/player-clips/SHARED-BBOX.json records his solid body (alpha > 128) as
   * 38.53 screen px tall on a 19.185 px square -- body = 2.008 x the square. The
   * judge's floor is 40 CSS px, so the square has to land at >= 19.9; 20.5 buys
   * a little margin and delivers ~41 px. */
  var TARGET_CELL_CSS = 20.5;
  var THIEF_BODY_PER_CELL = 2.008;   /* documentation + the self-measure below */

  /* S47 (2026-11-14, owner: "make the running smoother"): THE CAMERA FOLLOWS, IT DOES NOT STOP AND
   * START. It used to sit still while the thief was inside a 22 % dead zone, then ease on wall-clock
   * time, then land on whole pixels: 21.5 % of walking frames moved the world 0 px and the rest
   * 1-4 px in an uneven rhythm (output/motion-20261114/diag). Now: no dead zone, a CRITICALLY DAMPED
   * follow of the thief (exact step for the frame's dt, so it is frame-rate independent), clocked on
   * the PLAY clock the thief himself walks on, aimed at a focus clamped to the range the view can
   * actually reach (so it eases into an edge instead of hitting the clamp), carried at sub-pixel
   * precision (boardxl.js no longer rounds the followed view). FOLLOW_OMEGA 7.0 rad/s: at his
   * 7.2 squares/s the world trails him by about 2 squares, and settles in about 0.6 s. */
  var FOLLOW_OMEGA = 7.0;
  /* Below this the camera is at rest and the frame loop may stop. */
  var SETTLE_PX = 0.5;
  /* A jump bigger than this (a respawn, a new board) is cut to, not slid to. */
  var SNAP_PX_FRAC = 0.55;
  /* A swipe has to travel this far, in CSS px, before it is an intent. */
  var SWIPE_MIN_PX = 24;

  /* ── STATE ───────────────────────────────────────────────────────────────── */
  var on = false;              /* is the portrait frame live */
  var api = null;              /* {canvas, walk, resize, sync} from the page */
  var zoom = 1;
  var camX = 0, camY = 0;      /* the camera's focus, in PLATE pixels */
  var wantX = 0, wantY = 0;    /* where it is heading */
  var last = null;             /* the play clock at the last camera step */
  var lastWall = null;         /* the wall clock, used only while the play clock stands still */
  var velX = 0, velY = 0;      /* the follow's velocity, plate px per second */
  var reduced = false;
  /* THE HARNESS PIN. A camera that follows the thief can only photograph what is
   * near the thief, and the cohesion camera has to photograph the rope, the warden
   * and each ghost wherever they stand. `__pinCamera(px, py)` parks the focus on a
   * plate-space point until it is cleared, exactly the way `window.pinDrift` parks
   * the board's drift so a screenshot is reproducible. It is a PRESENTATION seam:
   * it moves no actor, changes no state a player could see, and while it is set the
   * layer reports `animating() === false` so a harness repaint stays synchronous. */
  var pin = null;

  function reducedMotion() {
    return !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function isPortrait() {
    return root.innerWidth < PORTRAIT_MAX_W && root.innerHeight > root.innerWidth;
  }

  /* ── THE PREDICATE ────────────────────────────────────────────────────────
   * Called from the page's resize() BEFORE it measures the stage, so the class
   * and the box it measures are one decision, not two. */
  function frame() {
    var want = isPortrait();
    if (want === on) return on;
    on = want;
    document.body.classList.toggle('is-portrait', on);
    if (!on) B.camera({ on: false });
    return on;
  }

  /* ── THE ZOOM ─────────────────────────────────────────────────────────────
   * Recomputed whenever the canvas is resized. It is measured on the board's
   * CENTRE square with the camera off, so it is a pure function of the viewport
   * and never breathes as the thief walks up the perspective. */
  function afterResize(cw, ch, dpr) {
    if (!on) { B.camera({ on: false }); return; }
    B.camera({ on: false });
    B.layout(cw, ch);
    var mid = B.cellSize((B.MOVE.cols / 2) | 0, (B.MOVE.rows / 2) | 0);
    var baseCell = Math.min(mid[0], mid[1]);
    var z = baseCell > 0 ? (TARGET_CELL_CSS * dpr) / baseCell : 1;
    /* THE COVER FLOOR: the plate must fill the window on both axes at every
     * camera position, or the board window shows bezel -- and the skill's law is
     * that a letterbox is never black. Here there is none at all. */
    /* S38c item 5: measured on the DRIFT-FREE size. B.view.w/h now carry the camera's 0.5 %
     * idle breath, and a cover floor picked from a drifted measurement would be up to 0.5 % too
     * small -- which is exactly the sliver this floor exists to prevent. layout() clamps the
     * drifted scale to the cover scale as a second guard; this is the first. */
    z = Math.max(z, ch / B.view.baseH, cw / B.view.baseW, 1);
    zoom = z;
    reduced = reducedMotion();
    B.camera({ on: true, zoom: z, fx: camX, fy: camY });
    B.layout(cw, ch);
    snap();
  }

  /* ── THE FOCUS ────────────────────────────────────────────────────────────
   * The thief's position is read in PLATE space -- his canvas position with the
   * live view divided back out -- so it is camera-independent and the camera can
   * never feed back on itself. */
  function playerPlate() {
    var p = P.__pos();
    var v = B.view;
    if (!v.scale) return [camX, camY];
    return [(p[0] - v.x) / v.scale, (p[1] - v.y) / v.scale];
  }

  function computeWant(cw, ch) {
    var pp = playerPlate();
    var s = B.view.scale || 1;
    /* the focus range the view can reach before boardxl.js clamps it to the plate's edge */
    var hx = cw / 2 / s, hy = ch / 2 / s, pw = (B.view.w || 0) / s, ph = (B.view.h || 0) / s;
    wantX = pw > 2 * hx ? Math.min(pw - hx, Math.max(hx, pp[0])) : pp[0];
    wantY = ph > 2 * hy ? Math.min(ph - hy, Math.max(hy, pp[1])) : pp[1];
    wantClamped[0] = wantX !== pp[0]; wantClamped[1] = wantY !== pp[1];
  }
  var wantClamped = [false, false];          // QA read-out only: the focus is held at the plate's edge
  /** One exact critically damped step toward a target held for dt seconds. */
  function follow(x, v, target, dt) {
    var w = FOLLOW_OMEGA, e = x - target, ex = Math.exp(-w * dt), tmp = (v + w * e) * dt;
    return [target + (e + tmp) * ex, (v - w * tmp) * ex];
  }
  function wallClock() { return (root.performance && root.performance.now) ? root.performance.now() : Date.now(); }
  function playClock() {
    var pl = P && P.__play ? P.__play() : null;
    return (pl && typeof pl.clockMs === 'number') ? pl.clockMs : null;
  }
  /** The camera step's dt in seconds: the PLAY clock's own step (the clock the thief walks on), or,
   *  on a frame where the play clock stands still (a pause, a harness repaint), the wall clock's, so
   *  the camera can still come to rest. Clamped at 64 ms like the old wall-clock ease. */
  function stepDt() {
    var now = playClock(), wall = wallClock(), d = 0;
    if (now !== null && last !== null && now > last) d = now - last;
    else if (lastWall !== null && wall > lastWall) d = wall - lastWall;
    last = now; lastWall = wall;
    return Math.min(64, d) / 1000;
  }

  function snap() {
    if (!on) return;
    var pp = playerPlate();
    camX = wantX = pp[0];
    camY = wantY = pp[1];
    velX = velY = 0;
    B.camera({ fx: camX, fy: camY });
  }

  /* ── THE CAMERA STEP, once per painted frame ──────────────────────────────
   * prefers-reduced-motion is honoured HERE and it is the only place in this
   * build that honours it: the smoothing is switched off, so the world never
   * slides on its own -- it only ever moves as the direct result of a step the
   * player took. */
  function beforeDraw() {
    if (!on || !api) return;
    if (pin) { camX = wantX = pin[0]; camY = wantY = pin[1]; B.camera({ fx: camX, fy: camY }); return; }
    var cw = api.canvas.width, ch = api.canvas.height;
    computeWant(cw, ch);
    var dt = stepDt();
    var s = B.view.scale || 1;
    var dx = wantX - camX, dy = wantY - camY;
    if (Math.hypot(dx, dy) * s > SNAP_PX_FRAC * Math.max(cw, ch)) {
      camX = wantX; camY = wantY; velX = velY = 0;
    } else if (reduced) {
      camX = wantX; camY = wantY; velX = velY = 0;
    } else if (dt > 0) {
      var fx = follow(camX, velX, wantX, dt), fy = follow(camY, velY, wantY, dt);
      camX = fx[0]; velX = fx[1]; camY = fy[0]; velY = fy[1];
      /* at rest: within half a pixel AND slower than half a pixel per frame */
      if (Math.abs(wantX - camX) * s < SETTLE_PX && Math.abs(velX) * s / 60 < SETTLE_PX) { camX = wantX; velX = 0; }
      if (Math.abs(wantY - camY) * s < SETTLE_PX && Math.abs(velY) * s / 60 < SETTLE_PX) { camY = wantY; velY = 0; }
    }
    B.camera({ fx: camX, fy: camY });
  }

  /** One more reason for the frame loop to run, and it takes none away. */
  function animating() {
    if (!on || !api || pin) return false;
    var s = B.view.scale || 1;
    return Math.abs(wantX - camX) * s >= SETTLE_PX || Math.abs(wantY - camY) * s >= SETTLE_PX || velX !== 0 || velY !== 0;
  }

  /* ── THE TOUCH CONTROLS ───────────────────────────────────────────────────
   * Both shapes end at api.walk(dir): the pad because it is the affordance and
   * because setWant() takes a DISCRETE turn (the thief walks on by himself until
   * a wall, so there is nothing for a stick to hold), the swipe because it costs
   * one listener over a surface the thumb is already on. */
  function wireControls() {
    var pad = document.getElementById('pad');
    if (pad) {
      pad.addEventListener('pointerdown', function (e) {
        var d = e.target && e.target.getAttribute && e.target.getAttribute('data-dir');
        if (!d) return;
        e.preventDefault();
        api.walk(d);
      });
      /* a held button must not raise a context menu or a text selection */
      pad.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    }

    var cv = api.canvas, sx = 0, sy = 0, tracking = false;
    cv.style.touchAction = 'none';
    /* The swipe is gated on the POINTER being a finger, not on the portrait frame:
     * a phone turned sideways gets the desktop layout (no rotate gate, but also no
     * pad) and would otherwise have no control at all. A mouse never reaches this,
     * so the desktop keeps exactly the inputs it had. */
    cv.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'touch') return;
      tracking = true; sx = e.clientX; sy = e.clientY;
    });
    cv.addEventListener('pointerup', function (e) {
      if (!tracking) return;
      tracking = false;
      var dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_MIN_PX) return;
      api.walk(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
    });
    cv.addEventListener('pointercancel', function () { tracking = false; });

    var hb = document.getElementById('helpbtn'), hs = document.getElementById('helpsheet');
    var hc = document.getElementById('helpclose');
    if (hb && hs) hb.addEventListener('click', function () { hs.classList.toggle('open'); });
    if (hc && hs) hc.addEventListener('click', function () { hs.classList.remove('open'); });
  }

  function init(o) {
    api = o;
    wireControls();
    if (root.matchMedia) {
      var mq = root.matchMedia('(prefers-reduced-motion: reduce)');
      var onChange = function () { reduced = reducedMotion(); };
      if (mq.addEventListener) mq.addEventListener('change', onChange);
      else if (mq.addListener) mq.addListener(onChange);
    }
    /* orientation changes report the OLD box on the first tick in some browsers,
     * so the frame is re-decided on the next one as well */
    root.addEventListener('orientationchange', function () { setTimeout(api.resize, 60); });
  }

  root.SwoobahXLMobile = {
    init: init, frame: frame, afterResize: afterResize,
    beforeDraw: beforeDraw, animating: animating, snap: snap,
    /* harness seam, see `pin` above: (px,py) in PLATE pixels parks the camera there;
     * no arguments (or null) hands it back to the thief. */
    __pinCamera: function (px, py) {
      if (px === undefined || px === null) { pin = null; return null; }
      pin = [px, py];
      camX = wantX = px; camY = wantY = py; velX = velY = 0;
      B.camera({ fx: camX, fy: camY });
      return pin;
    },
    __pinned: function () { return pin ? [pin[0], pin[1]] : null; },
    isPortrait: isPortrait, active: function () { return on; },
    /* for a camera/QA harness: what the frame actually delivered */
    __state: function () {
      return {
        on: on, zoom: zoom, camPlate: [camX, camY], reduced: reduced, wantClamped: [wantClamped[0], wantClamped[1]],
        targetCellCss: TARGET_CELL_CSS, thiefBodyPerCell: THIEF_BODY_PER_CELL,
      };
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
