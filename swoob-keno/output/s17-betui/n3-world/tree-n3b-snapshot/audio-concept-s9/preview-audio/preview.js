/* SWOOB KENO S8 preview, round 6: board, pick / unpick / CLEAR / QUICK / new round, idle, tap + hover, numerals.
 * Spec: docs/HIT-RULES-D14.md § S8 rev 2 + rev 3 (S8.29-S8.37). Plain script (no modules, no fetch): file:// safe.
 * Motion = Web Animations, transform / opacity (hover: filter) only, started on ONE shared clock (document.timeline).
 * Idle loops run only on visible layers. Art is placed through ONE loader (art()) from the crop manifest
 * (crop-manifest.js, generated from art/s8/crop/manifest.json); ?full=1 loads the uncropped canvases for parity checks.
 * RG-C5: every beat reads only the const tables below; no input (pick count, order, round, outcome) changes a beat. */
(function () {
  'use strict';
  var Q = new URLSearchParams(location.search);

  // ---- ART ----
  var CROP = window.S8_CROP;
  var USE_CROP = Q.get('full') !== '1';                    // ?full=1 = uncropped 432 x 488 canvases (V57 parity check)
  var W_C = 432, H_C = 488;                                // the shared canvas; the tile frame sits at (40, 168)

  // ---- timing table (ms) + idle amplitudes. The same numbers for pick 1 and pick 10, manual or QUICK. ----
  var T = Object.freeze({
    // PICK (~340 ms): the raft breaks while the boat falls
    NUM_OUT: 60, BADGE_IN: 120, RAFT_BREAK: 240, RAFT_FOAM_OUT: 90, BOAT_FADE: 40,
    CONTACT: 140, DIP: 190, OVER: 250, REST: 300, SPLASH_AT: 140, SPLASH: 200, SHADOW_IN: 100, FOAM_IN: 50,
    RIG: [140, 190, 260, 330, 420],                        // mast follow-through keys; angles in RIG_DEG
    PICK_BEAT: 340, BOAT_RAMP: 400, STAGGER: 30,
    TAP_DIP_IN: 50,                                        // S8.30: raft wrapper dips 0 -> 50, held until the strip ends (240)
    TAP_RIPPLE: 240,                                       // tap ripple 0 -> 240, scale .90 -> 1.20, opacity .45 -> 0
    // UNPICK = 220 ms; CLEAR plays exactly this beat on every picked tile at one t0
    UNDER: 110, FOAM_OUT: 60, RAFT_RET_AT: 40, RAFT_RET: 180, BADGE_OUT_AT: 140, NUM_IN_AT: 148, RAFT_FOAM_IN_AT: 184,
    UNPICK_BEAT: 220, RAFT_RAMP: 700,
    RING_OUT: 120,                                         // new round: grey drawn ring .7 -> 0
    // idle
    BOAT_PERIOD: 3400, BOAT_PHASE: 370, RIG_LAG: 140,
    RAFT_PERIOD_MIN: 5000, RAFT_PERIOD_SPAN: 2000,
    RIPPLE_MIN: 2200, RIPPLE_SPAN: 800,                    // S8.33: per-tile ripple period 2.2-3.0 s from the index
    FLOW_PAUSE: 900,
    // amplitudes
    BOAT_BOB_S: 2.5, BOAT_ROLL_DEG: 1.4, RIG_SWAY_DEG: 0.8,
    RAFT_BOB_S: 1.5, RAFT_BOB_MIN_PX: 1, RAFT_BOB_MAX_PX: 1.5, RAFT_ROLL_DEG: 0.5,
    TAP_DIP_S: 1.5, TAP_DIP_MIN_PX: 2, TAP_DIP_MAX_PX: 3,  // --tap-dip: clamp(2px, 1.5 % S, 3px)
    RAFT_FOAM_MID: 0.575, RAFT_FOAM_SWING: 0.225,          // raft foam opacity 0.35 <-> 0.8 (brighter on the down-stroke)
    FOAM_BREATH: 0.08, SHADOW_BREATH: 0.08                 // boat foam / water shadow: <= +-10 % on the hull's bob
  });
  var RIG_DEG = [0, -4, 2, -0.8, 0];
  var GEO = Object.freeze({ DROP: -28, DIP: 6, OVER: -1.5, UNDER: 45, CANVAS_H: 152.5 }); // % of S
  var PIVOT = Object.freeze({ HULL: [51.6, 74.7], RIG: [225.1 / W_C * 100, 283.0 / H_C * 100] }); // % of the canvas (rig: mast cut, addendum r6)
  var RIG_D = 'translate(' + (PIVOT.RIG[0] - PIVOT.HULL[0]).toFixed(4) + '%, ' + (PIVOT.RIG[1] - PIVOT.HULL[1]).toFixed(4) + '%)';
  var RIG_B = 'translate(' + (PIVOT.HULL[0] - PIVOT.RIG[0]).toFixed(4) + '%, ' + (PIVOT.HULL[1] - PIVOT.RIG[1]).toFixed(4) + '%)';
  var BOAT_WL = [222.5, 364.0];                            // manifest: boat waterline centre (ripple ring centre)
  var RAFT_WL = [216, 446];                                // raft waterline centre (raft foam line); ripples + tap ripple centre here
  var RIPPLE_SHAPES = [[1, 1, 0], [1.08, 0.92, 3], [0.94, 1.06, -4]];   // 3 deterministic ripple shapes (sx, sy, deg)
  var HALO_CSS = { O: 3.4, B: 2.9, A: 0.6 };               // V45 halo ring: offset / blur in CSS px, alpha (r8: constant reach)
  var NUM = Object.freeze({ FS: 176, WIDEN: 1.12, ELEV_DEG: 40, K: 1 });  // font px on the 352 x 320 tile frame; S8_cam elevation
  var LAYOUT = Object.freeze({ PLAY_SCALE: 1.15, ROW_GAP_S: 0.48 });      // S8.31 A/B (toggle), row gap in S (labels never covered)
  var EASE = Object.freeze({ gravity: 'cubic-bezier(.55,0,1,.45)', dip: 'cubic-bezier(.2,.8,.4,1)', ease: 'cubic-bezier(0.16,1,0.3,1)', leave: 'ease-in' });
  var SAMPLES = 16, RAMP_SAMPLES = 8, loopCache = {};
  var OUTCOME = ['drawn', 'hit', 'miss', 'chest', 'spent', 'settled-win', 'settled-nowin'];
  var MAX_PICKS = 10, TILES = (!isPhone() && Q.get('board') === '24') ? 24 : 40;   /* phones: ALWAYS 40 (Tim 2026-09-24) */   // 40 = the real game's board (keno 40/10/10), default; 24 = motion-preview board (?board=24 or the BORD button)
  var FLOW_EXTRA = { 24: [2, 7, 22], 40: [27, 33, 38] };  // extra flow picks per board (the demo draws hit some of them)
  // backdrop per viewport: desktop = the game's `center / cover`; phones = zoomed so only the lagoon (backdrop y >= 560) shows,
  // so every tile object sits on water (measured against water_mask)
  var BACKDROP = Object.freeze({ W: 2752, H: 1536, WL_FALLBACK: 560 });
  // r8 layout: labels never covered is the rule (a lower rig may pass over the RAFT art above, never over its numeral or
  // badge): row gap 0.40 S (numeral ink bottom ~0.64 S + drop rig top 0.746 S - 1). The board is sized and placed so the
  // top row's rest-pose rigs sit on water below the painted shore (read from the water mask), above the bar.
  var FIT = Object.freeze({ GAP_S: 0.40, RIG_REST_S: 0.49, BAR_GAP: 8, MIN_TOUCH: 44, PHONE_MIN_BAND: 40 });
  var fitState = { s: null, ox: 0, oy: 0, phone: false };
  var STILL = Q.get('still') === '1';                     // probes: idle phases from the index only (deterministic frames)

  // r9 reduced motion (S8.42): the real media query OR the preview-only RUSTIG toggle (the artifact URL takes no query;
  // ?rm=1 is for probes). Read live through RM(), never cached, so the toggle switches every module at once.
  var mqRM = window.matchMedia('(prefers-reduced-motion: reduce)'), forceRM = Q.get('rm') === '1';
  function RM() { return forceRM || mqRM.matches; }
  var rate = 1, round = 1, flowing = false, cells = [], metrics = { S: 80, bobPx: 1.2, dipPx: 2 };
  var $ = function (id) { return document.getElementById(id); };

  // ---- the ONE art loader: place a layer's image exactly where the 432 x 488 canvas put it ----
  function variant(n) { var h = Math.imul(n, 2654435761) >>> 0; h = (h ^ (h >>> 15)) >>> 0; return 'abc'[h % 3]; }
  function art(name) {
    var f = CROP.files[name];
    if (!USE_CROP) return { url: '../' + f.src, box: [0, 0, W_C, H_C], frames: f.frames };
    return { url: '../art/s8/crop/' + name, box: f.box, frames: f.frames };
  }
  function place(el, name, bg) {
    var a = art(name), s = el.style;
    s.left = (a.box[0] / W_C * 100).toFixed(4) + '%'; s.top = (a.box[1] / H_C * 100).toFixed(4) + '%';
    s.width = (a.box[2] / W_C * 100).toFixed(4) + '%'; s.height = (a.box[3] / H_C * 100).toFixed(4) + '%';
    if (bg !== false) s.backgroundImage = 'url("' + a.url + '")';
    return a;
  }
  function placeStrip(boxEl, name) { var a = place(boxEl, name, false), st = boxEl.firstChild; st.style.width = a.frames * 100 + '%'; st.style.backgroundImage = 'url("' + a.url + '")'; }
  function originAt(el, name, pt) { var b = art(name).box; el.style.transformOrigin = ((pt[0] - b[0]) / b[2] * 100).toFixed(3) + '% ' + ((pt[1] - b[1]) / b[3] * 100).toFixed(3) + '%'; }
  function placeRipple(el, centre, k, shape) {                    // boat_ripple re-centred on a waterline, scaled k
    var b = art('boat_ripple.png').box, w = b[2] * k, h = b[3] * k, s = el.style;
    s.left = ((centre[0] - w / 2) / W_C * 100).toFixed(4) + '%'; s.top = ((centre[1] - h / 2) / H_C * 100).toFixed(4) + '%';
    s.width = (w / W_C * 100).toFixed(4) + '%'; s.height = (h / H_C * 100).toFixed(4) + '%';
    s.backgroundImage = 'url("' + art('boat_ripple.png').url + '")';
    el._shape = shape;
  }
  function preload() {
    var list = ['boat_water_shadow.png', 'boat_ripple.png', 'boat_hull.png', 'boat_foam.png', 'boat_rig.png', 'pick_splash_strip.png',
      'boat_wreck_strip.png', 'chest_lid_open_strip.png', 'chest_foam.png', 'chest_water_shadow.png', 'chest_surface_foam_strip.png'];
    ['a', 'b', 'c'].forEach(function (v) { list.push('raft_' + v + '_idle.png', 'raft_' + v + '_break_strip.png', 'raft_' + v + '_foam.png'); });
    list.forEach(function (n) { var i = new Image(); i.src = art(n).url; if (i.decode) i.decode().catch(function () {}); });
  }

  function ty(sPct) { return 'translateY(' + (sPct / GEO.CANVAS_H * 100).toFixed(4) + '%)'; }
  function wave(u) { return Math.sin(2 * Math.PI * u); }
  function frac(x) { return x - Math.floor(x); }
  function smooth(x) { return x * x * (3 - 2 * x); }
  function easeOut(x) { return 1 - (1 - x) * (1 - x); }
  function clock() { return STILL ? 0 : document.timeline.currentTime; }

  // ---- idle poses: u = phase in periods, A = amplitude 0..1 ----
  function raftPoseFor(px) { return function (u, A) { return { transform: 'translateY(' + (A * px * wave(u)).toFixed(4) + 'px) rotate(' + (A * T.RAFT_ROLL_DEG * wave(u - 0.25)).toFixed(4) + 'deg)' }; }; }
  function raftFoam(u, A) { var d = wave(u); return { opacity: +(T.RAFT_FOAM_MID + A * T.RAFT_FOAM_SWING * d).toFixed(4), transform: 'scaleX(' + (1 + A * 0.05 * d).toFixed(4) + ')' }; } // down-stroke = brighter + wider
  var BOAT_BOB = T.BOAT_BOB_S / GEO.CANVAS_H * 100;
  function hullPose(u, A) { return { transform: 'translateY(' + (A * BOAT_BOB * wave(u - 0.25)).toFixed(4) + '%) rotate(' + (A * T.BOAT_ROLL_DEG * wave(u)).toFixed(4) + 'deg)' }; }
  function rigPose(u, A) {
    var L = u - T.RIG_LAG / T.BOAT_PERIOD;
    return { transform: 'translateY(' + (A * BOAT_BOB * wave(L - 0.25)).toFixed(4) + '%) rotate(' + (A * T.BOAT_ROLL_DEG * wave(L)).toFixed(4) + 'deg) ' +
      RIG_D + ' rotate(' + (A * T.RIG_SWAY_DEG * wave(L)).toFixed(4) + 'deg) ' + RIG_B };
  }
  // S8.33: foam thickens and the shadow tightens + darkens when the HULL dips (its bob timeline, no rig lag), <= +-10 %
  function foamBreath(u, A) { var d = wave(u - 0.25); return { opacity: +(1 - T.FOAM_BREATH + A * T.FOAM_BREATH * d).toFixed(4), transform: 'scale(' + (1 + A * 0.05 * d).toFixed(4) + ')' }; }
  function shadowBreath(u, A) { var d = wave(u - 0.25); return { opacity: +(1 - T.SHADOW_BREATH + A * T.SHADOW_BREATH * d).toFixed(4), transform: 'scale(' + (1 - A * 0.04 * d).toFixed(4) + ')' }; }
  function ripplePose(shape) {
    return function (u) {
      var e = u < 0.5 ? u / 0.5 : 1;                        // expand over the first half, rest invisible
      var s = 0.85 + 0.45 * (1 - Math.pow(1 - e, 2));
      return { transform: 'rotate(' + shape[2] + 'deg) scale(' + (s * shape[0]).toFixed(4) + ', ' + (s * shape[1]).toFixed(4) + ')', opacity: +(u < 0.5 ? 0.5 * (1 - e) : 0).toFixed(4) };
    };
  }

  // An endless loop on the shared clock: optional amplitude-ramp intro, then the loop; ONE startTime for all targets.
  function startLoop(targets, P, u0, delay, ramp, env) {
    var out = [], now = document.timeline.currentTime;
    targets.forEach(function (t) {
      var list = [], pp = t.P || P, uu = t.u0 != null ? t.u0 : u0;
      if (ramp > 0 && !t.noRamp) {
        var kf = [];
        for (var i = 0; i <= RAMP_SAMPLES; i++) { var x = i / RAMP_SAMPLES, f = t.pose(uu + x * ramp / pp, env(x)); f.offset = x; kf.push(f); }
        list.push(t.el.animate(kf, { duration: ramp, delay: delay }));
      }
      var lk = loopCache[t.key];
      if (!lk) { lk = loopCache[t.key] = []; for (var j = 0; j <= SAMPLES; j++) { var g = t.pose(j / SAMPLES, 1); g.offset = j / SAMPLES; lk.push(g); } }
      var r = t.noRamp ? 0 : ramp;
      list.push(t.el.animate(lk, { duration: pp, delay: delay + r, iterations: Infinity, iterationStart: frac(uu + r / pp) }));
      list.forEach(function (a) { a.playbackRate = rate; a.startTime = now; out.push(a); });
    });
    return out;
  }

  // ---- board ----
  function cellHTML(n) {
    return '<div class="can rrips"><div class="fill rip"></div><div class="fill rip"></div></div>' +
      '<div class="can rtapc"><div class="fill rtap"></div></div>' +
      '<div class="can rafts"><div class="rfl"><div class="fill raft"></div>' +
        '<div class="strip-box brk"><div class="strip"></div></div><div class="strip-box ret"><div class="strip"></div></div></div></div>' +
      '<div class="can rfoamc"><div class="fill rfoam"></div></div>' +
      '<div class="can bA"><div class="bdrop"><div class="hf"><div class="wrap bshb"><div class="fill bshadow"></div></div>' +
        '<div class="fill rip"></div><div class="fill rip"></div></div></div></div>' +
      '<div class="can bB"><div class="bdrop"><div class="hf"><div class="fill hull"></div><div class="strip-box wreck"><div class="strip"></div></div></div>' +
        '<div class="rf"><div class="rigfx"><div class="fill rig"></div></div></div></div></div>' +
      '<div class="can bF"><div class="hf"><div class="wrap foamb"><div class="fill foam"></div></div></div></div>' +
      '<div class="can strip-box spl"><div class="strip"></div></div>' +
      '<div class="can nums"><div class="rfl"><div class="tf"><div class="tfu"><span class="num">' + n + '</span></div></div></div></div>' +
      '<div class="lbl"><span class="ring"></span><span class="badge">' + n + '</span></div>';
  }
  function build() {
    var board = $('board');
    for (var n = 1; n <= TILES; n++) {
      var c = document.createElement('button'), v = variant(n);
      c.type = 'button'; c.className = 'cell'; c.dataset.n = n; c.dataset.raft = v;
      c.setAttribute('aria-pressed', 'false'); c.setAttribute('aria-label', 'Nummer ' + n);
      c.innerHTML = cellHTML(n);
      c._q = function (s) { return this.querySelector(s); };
      var q = c._q.bind(c);
      place(q('.raft'), 'raft_' + v + '_idle.png');
      placeStrip(q('.brk'), 'raft_' + v + '_break_strip.png');
      placeStrip(q('.ret'), 'raft_' + v + '_break_strip.png');          // the return plays break frames [6,4,2,1,0]
      place(q('.rfoam'), 'raft_' + v + '_foam.png'); originAt(q('.rfoam'), 'raft_' + v + '_foam.png', RAFT_WL);
      place(q('.bshadow'), 'boat_water_shadow.png');
      place(q('.hull'), 'boat_hull.png'); place(q('.rig'), 'boat_rig.png');
      placeStrip(q('.wreck'), 'boat_wreck_strip.png');
      place(q('.foam'), 'boat_foam.png');
      placeStrip(q('.spl'), 'pick_splash_strip.png');
      var i = n - 1;
      c.querySelectorAll('.rrips .rip').forEach(function (r, k) { placeRipple(r, RAFT_WL, 1.25, RIPPLE_SHAPES[(i + k) % 3]); });
      c.querySelectorAll('.bA .rip').forEach(function (r, k) { placeRipple(r, BOAT_WL, 1, RIPPLE_SHAPES[(i + k + 1) % 3]); });
      placeRipple(q('.rtap'), RAFT_WL, 1.1, [1, 1, 0]);
      c._beat = []; c._raft = []; c._boat = []; c._kits = {}; c._sel = false; c._i = i;
      c._rp = T.RAFT_PERIOD_MIN + ((Math.imul(n, 7919) >>> 0) % (T.RAFT_PERIOD_SPAN + 1));
      c._rph = frac(n * 0.6180339887);
      c._ripP = T.RIPPLE_MIN + ((i * 113) % (T.RIPPLE_SPAN + 1));
      board.appendChild(c);
      cells[n] = c;
      wire(c);
    }
  }

  // raft idle: raft + its numeral (twin container, same keyframes + startTime) + foam breath + 2 ripples
  function startRaft(c, delay, ramp) {
    stopRaft(c);
    if (RM()) return;
    var P = c._rp, u0 = frac(c._rph + (clock() + delay) / P), pose = raftPoseFor(metrics.bobPx), key = 'raft' + metrics.bobPx.toFixed(3);
    var t = [{ el: c._q('.rafts .rfl'), pose: pose, key: key }, { el: c._q('.nums .rfl'), pose: pose, key: key }, { el: c._q('.rfoam'), pose: raftFoam, key: 'rfoam' }];
    c.querySelectorAll('.rrips .rip').forEach(function (r, k) {
      t.push({ el: r, pose: ripplePose(r._shape), key: 'rip' + RIPPLE_SHAPES.indexOf(r._shape), P: c._ripP, u0: frac(c._i * 0.137 + k * 0.5 + (clock() + delay) / c._ripP), noRamp: true });
    });
    c._raft = startLoop(t, P, u0, delay, ramp, smooth);
  }
  function freezeRaft(c) { c._raft.forEach(function (a) { a.pause(); }); }
  function stopRaft(c) { clearTimeout(c._raftTimer); c._raftTimer = 0; c._raft.forEach(function (a) { a.cancel(); }); c._raft = []; }

  // boat idle, CREATED at contact (a QUICK stagger spreads the work): hull x3 stacks, rig (lag + sway about the mast cut),
  // foam + water shadow breath on the hull's timeline, 2 ripples. Every loop ramps in from 0, so timer jitter never shows.
  function startBoat(c, delay) {
    stopBoat(c);
    if (RM()) return;
    var at = delay + T.CONTACT;
    var go = function () {
      c._boatTimer = 0;
      var late = Math.max(0, -at), P = T.BOAT_PERIOD, loopDelay = T.PICK_BEAT - T.CONTACT - late;
      var u0 = frac((c._i * T.BOAT_PHASE + clock() + loopDelay) / P), t = [];
      c.querySelectorAll('.hf').forEach(function (hf) { t.push({ el: hf, pose: hullPose, key: 'hull' }); });
      t.push({ el: c._q('.rf'), pose: rigPose, key: 'rig' });
      t.push({ el: c._q('.foamb'), pose: foamBreath, key: 'foamb' }, { el: c._q('.bshb'), pose: shadowBreath, key: 'bshb' });
      c._boat = startLoop(t, P, u0, loopDelay, T.BOAT_RAMP, easeOut);
      var rt = [];
      c.querySelectorAll('.bA .rip').forEach(function (r, k) {
        rt.push({ el: r, pose: ripplePose(r._shape), key: 'rip' + RIPPLE_SHAPES.indexOf(r._shape), P: c._ripP, u0: frac(c._i * 0.211 + k * 0.5 + clock() / c._ripP), noRamp: true });
      });
      c._boat = c._boat.concat(startLoop(rt, c._ripP, 0, -late, 0, smooth));
    };
    if (at <= 0) go(); else c._boatTimer = setTimeout(go, at / rate);
  }
  function stopBoat(c) { clearTimeout(c._boatTimer); c._boatTimer = 0; c._boat.forEach(function (a) { a.cancel(); }); c._boat = []; }

  function run(c, el, kf, opt) { if (!el) return null; var a = el.animate(kf, opt); a.playbackRate = rate; c._beat.push(a); return a; }   // r11: a missing layer is skipped, never a throw that leaves the board locked
  function cancelBeat(c) { c._beat.forEach(function (a) { a.cancel(); }); c._beat = []; }
  function isPicked(c) { return !!c._sel; }               // the SELECTION (intent); the .picked class is the visual state
  function pickedList() { var o = []; for (var n = 1; n <= TILES; n++) if (isPicked(cells[n])) o.push(n); return o; }
  function setPicked(c, on) { c._sel = on; c.classList.toggle('picked', on); c.setAttribute('aria-pressed', on ? 'true' : 'false'); }
  function stripKF() { return [{ transform: 'translateX(0)', opacity: 1 }, { transform: 'translateX(-100%)', opacity: 1 }]; }
  function returnKF() {                                     // raft_break frames [6,4,2,1,0], 36 ms each (S8.17)
    return [6, 4, 2, 1, 0].map(function (f, k) { return { transform: 'translateX(' + (-f / 8 * 100) + '%)', opacity: 1, offset: k / 5, easing: 'steps(1, end)' }; })
      .concat([{ transform: 'translateX(0%)', opacity: 1, offset: 1 }]);
  }

  // ---- beat KITS (perf, r7): every tile's PICK and UNPICK beats are prepared ONCE as idle Animation objects (built in
  // requestIdleCallback time, rebuilt only when the tile size changes) and only .play()ed when the beat starts. A QUICK
  // entering tile writes its class and plays at its scheduled rank x 30 ms (a rAF pump); any frame of lateness is absorbed
  // with currentTime, so every visible timing is exactly the S8.2 / S8.17 table. Keyframes/timings are the same as r6.
  var kitVersion = 0;
  function spec(el, kf, t, tag) { return { el: el, kf: kf, t: t, tag: tag }; }
  function pickSpecs(c) {
    var o = function (dur, extra) { var t = { duration: dur, fill: 'backwards' }; for (var k in extra) t[k] = extra[k]; return t; };
    var dip = [{ transform: 'translateY(0px)' }, { transform: 'translateY(' + metrics.dipPx + 'px)', offset: T.TAP_DIP_IN / T.RAFT_BREAK, easing: 'linear' }, { transform: 'translateY(' + metrics.dipPx + 'px)' }];
    var drop = [
      { transform: ty(GEO.DROP), offset: 0, easing: EASE.gravity }, { transform: ty(0), offset: T.CONTACT / T.REST, easing: EASE.dip },
      { transform: ty(GEO.DIP), offset: T.DIP / T.REST, easing: EASE.ease }, { transform: ty(GEO.OVER), offset: T.OVER / T.REST, easing: EASE.ease },
      { transform: ty(0), offset: 1 }];
    var end = T.RIG[T.RIG.length - 1], L = [
      spec(c._q('.rafts'), dip, o(T.RAFT_BREAK, { easing: 'linear' })),
      spec(c._q('.nums'), dip, o(T.RAFT_BREAK, { easing: 'linear' })),
      spec(c._q('.rtap'), [{ transform: 'scale(.9)', opacity: 0.45 }, { transform: 'scale(1.2)', opacity: 0 }], { duration: T.TAP_RIPPLE, easing: 'ease-out' }),
      spec(c._q('.num'), [{ opacity: 1 }, { opacity: 0 }], o(T.NUM_OUT, { easing: EASE.leave })),
      spec(c._q('.badge'), [{ opacity: 0, transform: 'scale(.6)' }, { opacity: 1, transform: 'scale(1)' }], o(T.BADGE_IN, { easing: EASE.ease })),
      spec(c._q('.rfoamc'), [{ opacity: 1 }, { opacity: 0 }], o(T.RAFT_FOAM_OUT, { easing: 'linear' })),
      spec(c._q('.rrips'), [{ opacity: 1 }, { opacity: 0 }], o(T.RAFT_FOAM_OUT, { easing: 'linear' })),
      spec(c._q('.brk .strip'), stripKF(), o(T.RAFT_BREAK, { easing: 'steps(8, end)' }), 'brk'),
      spec(c._q('.bB'), [{ opacity: 0 }, { opacity: 1 }], o(T.BOAT_FADE, { easing: 'linear' })),
      spec(c._q('.bA'), [{ opacity: 0 }, { opacity: 1 }], { duration: T.SHADOW_IN, delay: T.CONTACT, fill: 'backwards', easing: 'linear' }),
      spec(c._q('.bF'), [{ opacity: 0 }, { opacity: 1 }], { duration: T.FOAM_IN, delay: T.CONTACT, fill: 'backwards', easing: 'linear' }),
      spec(c._q('.foam'), [{ transform: 'scale(.92)' }, { transform: 'scale(1)' }], { duration: T.FOAM_IN, delay: T.CONTACT, fill: 'backwards', easing: EASE.ease }),
      spec(c._q('.spl .strip'), stripKF(), { duration: T.SPLASH, delay: T.SPLASH_AT, easing: 'steps(6, end)' }),
      spec(c._q('.rigfx'), [{ transform: 'rotate(0deg)', offset: 0 }].concat(T.RIG.map(function (t, k) { return { transform: 'rotate(' + RIG_DEG[k] + 'deg)', offset: t / end, easing: 'ease-in-out' }; })), o(end, {}))
    ];
    c.querySelectorAll('.bdrop').forEach(function (b) { L.push(spec(b, drop, o(T.REST, { easing: 'linear' }))); });
    return L;
  }
  function unpickSpecs(c) {
    var kb = T.BADGE_OUT_AT / T.UNPICK_BEAT, kn = T.NUM_IN_AT / T.UNPICK_BEAT, kf = T.RAFT_FOAM_IN_AT / T.UNPICK_BEAT;
    return [
      spec(c._q('.bB .bdrop'), [{ transform: ty(0) }, { transform: ty(GEO.UNDER) }], { duration: T.UNDER, easing: EASE.gravity }, 'sink'),
      spec(c._q('.bB'), [{ opacity: 1 }, { opacity: 1, offset: 0.55 }, { opacity: 0 }], { duration: T.UNDER, easing: 'linear' }),   // safety net: the rig is still above the WL at +45 % S
      spec(c._q('.bF'), [{ opacity: 1 }, { opacity: 0 }], { duration: T.FOAM_OUT, easing: 'linear' }),
      spec(c._q('.bA'), [{ opacity: 1 }, { opacity: 0 }], { duration: T.UNDER, easing: 'linear' }),
      spec(c._q('.raft'), [{ opacity: 0 }, { opacity: 0 }], { duration: T.UNPICK_BEAT }),
      spec(c._q('.rfoamc'), [{ opacity: 0 }, { opacity: 0, offset: kf }, { opacity: 1 }], { duration: T.UNPICK_BEAT, easing: 'linear' }),
      spec(c._q('.rrips'), [{ opacity: 0 }, { opacity: 0, offset: kf }, { opacity: 1 }], { duration: T.UNPICK_BEAT, easing: 'linear' }),
      spec(c._q('.ret .strip'), returnKF(), { duration: T.RAFT_RET, delay: T.RAFT_RET_AT }),
      spec(c._q('.badge'), [{ opacity: 1, transform: 'scale(1)' }, { opacity: 1, transform: 'scale(1)', offset: kb, easing: EASE.leave }, { opacity: 0, transform: 'scale(.6)' }], { duration: T.UNPICK_BEAT }),
      spec(c._q('.num'), [{ opacity: 0 }, { opacity: 0, offset: kn, easing: EASE.ease }, { opacity: 1 }], { duration: T.UNPICK_BEAT })
    ];
  }
  function kit(c, kind) {
    var k = c._kits[kind];
    if (k && k.v === kitVersion) return k;
    var list = (kind === 'pick' ? pickSpecs : unpickSpecs)(c);
    k = c._kits[kind] = { v: kitVersion, anims: list.map(function (s) { var a = new Animation(new KeyframeEffect(s.el, s.kf, s.t), document.timeline); a._tag = s.tag; return a; }) };
    return k;
  }
  function playKit(c, kind, late) {
    cancelBeat(c);
    var k = kit(c, kind);
    k.anims.forEach(function (a) { a.playbackRate = rate; a.currentTime = (late || 0) * rate; a.play(); });
    c._beat = k.anims.slice();
    return k;
  }
  function tagged(k, tag) { for (var i = 0; i < k.anims.length; i++) if (k.anims[i]._tag === tag) return k.anims[i]; return null; }
  var prepQ = [];
  function prepareKits() {                                  // idle-time preparation of the beat each tile will need next
    if (RM()) return;
    prepQ = cells.filter(Boolean);
    var idle = window.requestIdleCallback || function (f) { return setTimeout(function () { f({ timeRemaining: function () { return 8; } }); }, 50); };
    (function work(dl) {
      while (prepQ.length && dl.timeRemaining() > 3) { var c = prepQ.shift(); kit(c, isPicked(c) ? 'unpick' : 'pick'); kit(c, isPicked(c) ? 'pick' : 'unpick'); }
      if (prepQ.length) idle(work);
    })({ timeRemaining: function () { return 0; } });
  }

  // ---- PICK: ~340 ms + mast follow-through to 420; tap dip + ripple inside it (S8.30). delay = QUICK rank offset. ----
  var pend = [], pumpId = 0;
  function pick(c, delay) {
    if (RM()) { cancelBeat(c); setPicked(c, true); stopRaft(c); stopBoat(c); return; }
    if (delay > 0) {                                        // QUICK stagger: select now, start the beat at t0 + rank x 30
      c._sel = true; c._pendAt = performance.now() + delay / rate;
      pend.push(c); if (!pumpId) pumpId = requestAnimationFrame(pumpPicks);
      return;
    }
    startPick(c, 0);
  }
  function pumpPicks() {
    pumpId = 0;
    var now = performance.now();
    pend = pend.filter(function (c) {
      if (!c._sel || c._pendAt == null) return false;
      if (now < c._pendAt) return true;
      var late = now - c._pendAt; c._pendAt = null; startPick(c, late); return false;
    });
    if (pend.length) pumpId = requestAnimationFrame(pumpPicks);
  }
  function startPick(c, late) {
    c._pendAt = null;
    setPicked(c, true);
    freezeRaft(c);
    var k = playKit(c, 'pick', late), brk = tagged(k, 'brk');
    brk.finished.then(function () { if (isPicked(c)) stopRaft(c); }, function () {});
    startBoat(c, -late);
  }

  // ---- UNPICK: 220 ms. Hull + rig go under (clipped at the waterline), the raft comes back up. ----
  function unpick(c) {
    if (c._pendAt != null) { c._pendAt = null; c._sel = false; c.setAttribute('aria-pressed', 'false'); return; }   // not started yet: nothing on screen changed
    cancelBeat(c);
    setPicked(c, false);
    if (RM()) { stopBoat(c); stopRaft(c); return; }
    stopRaft(c);                                            // the raft float restarts from 0 at 220 (created then, not now)
    c._raftTimer = setTimeout(function () { c._raftTimer = 0; if (!isPicked(c)) startRaft(c, 0, T.RAFT_RAMP); }, T.UNPICK_BEAT / rate);
    var k = playKit(c, 'unpick', 0), sink = tagged(k, 'sink');
    sink.finished.then(function () { if (!isPicked(c)) stopBoat(c); }, function () {});
  }

  function placeBoat(c) { setPicked(c, true); stopRaft(c); if (!RM()) startBoat(c, -T.PICK_BEAT - T.BOAT_RAMP); }

  // ---- gestures (S8.4, S8.20); a tap on a held result first resets the round (I5) ----
  function held() { return window.S8draw && window.S8draw.held(); }
  function toggle(c) {
    if (held()) window.S8draw.reset();
    if (isPicked(c)) unpick(c);
    else if (pickedList().length >= MAX_PICKS) { status('Kaart vol: max 10 (I2, geen beat)'); return; }
    else pick(c, 0);
    status('');
  }
  function clearAll() { if (held()) window.S8draw.reset(); pickedList().forEach(function (n) { unpick(cells[n]); }); status(''); }
  function quick() {
    if (held()) window.S8draw.reset();
    var pool = []; for (var n = 1; n <= TILES; n++) pool.push(n);
    for (var i = pool.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = pool[i]; pool[i] = pool[j]; pool[j] = t; }
    var next = pool.slice(0, MAX_PICKS).sort(function (a, b) { return a - b; }), now = pickedList(), rank = 0;
    now.forEach(function (m) { if (next.indexOf(m) < 0) unpick(cells[m]); });
    next.forEach(function (m) { if (now.indexOf(m) < 0) pick(cells[m], rank++ * T.STAGGER); });
    status('');
    return { kept: now.filter(function (m) { return next.indexOf(m) >= 0; }) };
  }
  function nextRound() {
    // S8.19: picks and their boats persist; only draw outcomes reset (draw.js animates the chest -> boat RESET)
    if (window.S8draw) window.S8draw.reset();                 // chests -> boats, rings out (draw.js, S8.19)
    for (var n = 1; n <= TILES; n++) OUTCOME.forEach(function (k) { cells[n].classList.remove(k); });
    round++;
    $('round').textContent = 'RONDE ' + round;
    status('');
  }

  function status(msg) { $('count').textContent = pickedList().length + '/10 gekozen'; $('status').textContent = msg || ''; }
  function wire(c) {
    c.addEventListener('pointerdown', function (e) {
      if (flowing || e.button > 0 || window.S8.locked) return;
      c.classList.add('pressed');
      toggle(c);
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (ev) { c.addEventListener(ev, function () { c.classList.remove('pressed'); }); });
    c.addEventListener('click', function (e) { if (e.detail === 0 && !flowing && !window.S8.locked) toggle(c); });
  }

  // ---- metrics: one layout read per resize (never per tap): tile size, raft bob px, tap dip px, tile-frame scale ----
  function warm() {                                        // perf: keep the hit-only strips rasterised at tile scale (see .warm)
    var w = document.querySelector('.warm');
    if (!w) {
      w = document.createElement('div'); w.className = 'warm'; w.setAttribute('aria-hidden', 'true');
      w.innerHTML = '<div class="can"><div class="strip-box a"><div class="strip"></div></div><div class="strip-box b"><div class="strip"></div></div>' +
        '<div class="strip-box c"><div class="strip"></div></div><div class="fill d"></div><div class="fill e"></div></div>';
      document.body.appendChild(w);
      placeStrip(w.querySelector('.a'), 'chest_lid_open_strip.png'); placeStrip(w.querySelector('.b'), 'boat_wreck_strip.png');
      placeStrip(w.querySelector('.c'), 'chest_surface_foam_strip.png'); place(w.querySelector('.d'), 'chest_water_shadow.png'); place(w.querySelector('.e'), 'chest_foam.png');
      w.querySelectorAll('.strip').forEach(function (s) { s.style.opacity = 1; });
    }
    w.style.width = metrics.W + 'px'; w.style.height = metrics.S + 'px';
  }
  function measure() {
    layoutBoard();
    var r = cells[1].getBoundingClientRect();
    metrics.W = r.width;
    if (Math.abs(r.height - metrics.S) > 0.5) kitVersion++;
    metrics.S = r.height;
    metrics.bobPx = Math.min(T.RAFT_BOB_MAX_PX, Math.max(T.RAFT_BOB_MIN_PX, r.height * T.RAFT_BOB_S / 100));
    metrics.dipPx = Math.min(T.TAP_DIP_MAX_PX, Math.max(T.TAP_DIP_MIN_PX, r.height * T.TAP_DIP_S / 100));
    $('board').style.setProperty('--tfs', (r.width / 352).toFixed(5));
    var tfs = r.width / 352, H = HALO_CSS, ring = [];                // V45 halo: constant CSS-px reach at every tile size
    for (var i = 0; i < 12; i++) { var t = 2 * Math.PI * i / 12; ring.push((H.O * Math.cos(t) / tfs).toFixed(2) + 'px ' + (H.O * Math.sin(t) / tfs).toFixed(2) + 'px ' + (H.B / tfs).toFixed(2) + 'px rgba(46, 20, 8, ' + H.A + ')'); }
    $('board').style.setProperty('--halo', ring.join(', '));
    warm();
  }

  // ---- numerals: a matrix3d per tile maps the glyph onto its raft's 'inner' top-face quad (between the ropes) ----
  function solve(A, b) {                                   // Gauss-Jordan, 8x8
    var n = b.length, M = A.map(function (row, i) { return row.concat([b[i]]); });
    for (var c = 0; c < n; c++) {
      var p = c; for (var r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
      var t = M[c]; M[c] = M[p]; M[p] = t;
      for (var r2 = 0; r2 < n; r2++) if (r2 !== c) { var f = M[r2][c] / M[c][c]; for (var k = c; k <= n; k++) M[r2][k] -= f * M[c][k]; }
    }
    return M.map(function (row, i) { return row[n] / row[i]; });
  }
  function homography(src, dst) {                          // dst ~ H * src, H[2][2] = 1
    var A = [], b = [];
    for (var i = 0; i < 4; i++) {
      var x = src[i][0], y = src[i][1], u = dst[i][0], v = dst[i][1];
      A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u);
      A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v);
    }
    var h = solve(A, b);
    return [[h[0], h[1], h[2]], [h[3], h[4], h[5]], [h[6], h[7], 1]];
  }
  function mul(A, B) { var R = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; for (var i = 0; i < 3; i++) for (var j = 0; j < 3; j++) for (var k = 0; k < 3; k++) R[i][j] += A[i][k] * B[k][j]; return R; }
  function centreNumerals() {
    var cv = document.createElement('canvas').getContext('2d');
    cv.font = '100px "Lilita One"'; cv.textBaseline = 'alphabetic';
    var sk = NUM.FS / 100, faceCache = {};
    for (var n = 1; n <= TILES; n++) {
      var v = cells[n].dataset.raft, q = CROP.quadsInner[v];
      if (!faceCache[v]) {                                  // face plane: width = mean edge width, depth = projected height / sin(elev)
        var Wf = ((q[1][0] - q[0][0]) + (q[2][0] - q[3][0])) / 2, Hq = ((q[3][1] - q[0][1]) + (q[2][1] - q[1][1])) / 2, Df = Hq / Math.sin(NUM.ELEV_DEG * Math.PI / 180);
        faceCache[v] = { Wf: Wf, Df: Df, G: homography([[0, 0], [Wf, 0], [Wf, Df], [0, Df]], q) };
      }
      var F = faceCache[v], m = cv.measureText(String(n));
      var Af = m.fontBoundingBoxAscent / 100, Df2 = m.fontBoundingBoxDescent / 100;
      var base = ((1 - (Af + Df2)) / 2 + Af) * NUM.FS;                          // baseline, px from the box top (line-height 1)
      var inkCx = (m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2 * sk; // ink centre, px from the text start
      var inkCy = base - (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2 * sk;
      var w = NUM.WIDEN * NUM.K, k = NUM.K;
      var Aff = [[w, 0, F.Wf / 2 - w * inkCx], [0, k, F.Df / 2 - k * inkCy], [0, 0, 1]];
      var H = mul(F.G, Aff);
      cells[n]._q('.num').style.transform = 'matrix3d(' + [H[0][0], H[1][0], 0, H[2][0], H[0][1], H[1][1], 0, H[2][1], 0, 0, 1, 0, H[0][2], H[1][2], 0, H[2][2]].map(function (x) { return +x.toFixed(7); }).join(',') + ')';
      cells[n]._numH = H;                                   // r9: the lid gate projects the numeral's ink box through the same H
    }
    lidCache = {}; lidCacheN = 0;                           // r12: new numeral geometry -> no cached lid result survives it
    scheduleLid();                                          // r9 S8.41 L3: the lid cap is a layout-time value (r11: its own task, cached per layout)
  }

  // ---- r9 · LID CAP (HIT-RULES-D14 S8.41). A pure function of the layout (tile S, row gap, scale, board, HUD rect) and
  // the alpha >= 0.1 hulls of the cropped art (lid-geom.js). It poses the hulls analytically over one bob / float period
  // (LID.SAMPLES per period, amplitude 1) and never reads a live bob pose from the DOM. The ladder is nested, the chest is
  // never scaled or moved, the strip keeps its 6 slots and the ceremony keeps its 180 ms: only WHICH frame each slot shows.
  // The cap in force is frozen at commit (lidCommit, called by draw.js), so one cap serves every chest of the round, for
  // a 1.00x win and a 50x win alike (RG-C5). A resize mid-round takes effect at the next commit.
  var LID = Object.freeze({
    MIN_PX: 6, SAMPLES: 120,
    LADDER: Object.freeze([                                  // highest first; frames per slot (6 slots, steps of 30 / 20 ms)
      Object.freeze({ step: 'A', frames: Object.freeze([0, 1, 2, 3, 4, 5]), rest: 5 }),
      Object.freeze({ step: 'B', frames: Object.freeze([0, 1, 2, 3, 5, 5]), rest: 5 }),
      Object.freeze({ step: 'C', frames: Object.freeze([0, 1, 2, 3, 3, 3]), rest: 3 }),
      // r10 (orchestrator ruling 2026-09-24): D = 0 -> 20 -> 50 deg and hold, no overshoot; f2 already shows the gold
      Object.freeze({ step: 'D', frames: Object.freeze([0, 1, 2, 2, 2, 2]), rest: 2 })]),
    CHEST_O: [203, 392], HULL_O: [PIVOT.HULL[0] / 100 * W_C, PIVOT.HULL[1] / 100 * H_C], RAFT_O: [216, 0.736 * H_C],
    CLIP_Y: 0.9098 * H_C,                                    // .bB / .chB clip-path bottom (the waterline clip)
    RIG_D: [(PIVOT.RIG[0] - PIVOT.HULL[0]) / 100 * W_C, (PIVOT.RIG[1] - PIVOT.HULL[1]) / 100 * H_C]
  });
  var lidPending = null, lidFrozen = null, lidProbe = null;
  function rot(p, o, deg) { var a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), x = p[0] - o[0], y = p[1] - o[1]; return [o[0] + c * x - s * y, o[1] + s * x + c * y]; }
  function boxOf(pts, box) { box = box || [Infinity, Infinity, -Infinity, -Infinity]; pts.forEach(function (p) { box[0] = Math.min(box[0], p[0]); box[1] = Math.min(box[1], p[1]); box[2] = Math.max(box[2], p[0]); box[3] = Math.max(box[3], p[1]); }); return box; }
  // union bbox over one period of the idle pose (canvas px); pose(u) -> function(point) -> point
  function sweep(pts, pose) { var b = null; for (var i = 0; i < LID.SAMPLES; i++) { var f = pose(i / LID.SAMPLES); b = boxOf(pts.map(f), b); } return b; }
  // r11 perf: the same sweep with precomputed per-sample rotation + offset tables and no allocation per point (was 105-124 ms
  // per computeLid at 4x CPU, most of it in sweep() closures and arrays). poses = { c:[], s:[], ty:[] } over LID.SAMPLES.
  var poseTab = {};
  function tab(key, rDeg, tyFn) {
    if (poseTab[key]) return poseTab[key];
    var c = [], sn = [], ty = [];
    for (var i = 0; i < LID.SAMPLES; i++) { var u = i / LID.SAMPLES, a = rDeg(u) * Math.PI / 180; c.push(Math.cos(a)); sn.push(Math.sin(a)); ty.push(tyFn(u)); }
    return (poseTab[key] = { c: c, s: sn, ty: ty });
  }
  function sweepT(pts, o, P) {                               // bbox over all samples of: rotate about o, then translate y
    var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (var i = 0; i < P.c.length; i++) { var c = P.c[i], sn = P.s[i], ty = P.ty[i];
      for (var j = 0; j < pts.length; j++) { var dx = pts[j][0] - o[0], dy = pts[j][1] - o[1], X = o[0] + c * dx - sn * dy, Y = o[1] + sn * dx + c * dy + ty;
        if (X < x0) x0 = X; if (X > x1) x1 = X; if (Y < y0) y0 = Y; if (Y > y1) y1 = Y; } }
    return [x0, y0, x1, y1];
  }
  function chestTab() { return tab('chest', function (u) { return T.BOAT_ROLL_DEG * wave(u); }, function (u) { return BOB_C * wave(u - 0.25); }); }
  function raftTab(bobCanvas) { return tab('raft' + bobCanvas.toFixed(5), function (u) { return T.RAFT_ROLL_DEG * wave(u - 0.25); }, function (u) { return bobCanvas * wave(u); }); }
  var BOB_C = T.BOAT_BOB_S / GEO.CANVAS_H * H_C;           // 2.5 % S of bob, in canvas px (translateY % of the 488 px canvas)
  function chestPose(u) { var ty = BOB_C * wave(u - 0.25), r = T.BOAT_ROLL_DEG * wave(u); return function (p) { var q = rot(p, LID.CHEST_O, r); return [q[0], q[1] + ty]; }; }
  function hullPoseG(u) { var ty = BOB_C * wave(u - 0.25), r = T.BOAT_ROLL_DEG * wave(u); return function (p) { var q = rot(p, LID.HULL_O, r); return [q[0], q[1] + ty]; }; }
  function rigPoseG(u) {                                    // rigPose(): bob + roll about the hull pivot, sway about the mast cut, on the lagged clock
    var L = u - T.RIG_LAG / T.BOAT_PERIOD, ty = BOB_C * wave(L - 0.25), r = T.BOAT_ROLL_DEG * wave(L), sw = T.RIG_SWAY_DEG * wave(L), O = LID.HULL_O, D = LID.RIG_D;
    return function (p) { var q = rot(p, [O[0] + D[0], O[1] + D[1]], sw); q = rot(q, O, r); return [q[0], q[1] + ty]; };
  }
  function raftPoseG(bobCanvas) { return function (u) { var ty = bobCanvas * wave(u), r = T.RAFT_ROLL_DEG * wave(u - 0.25); return function (p) { var q = rot(p, LID.RAFT_O, r); return [q[0], q[1] + ty]; }; }; }
  function numInk(c, tfs, kx) {                                // the numeral's ink box (tile-frame px + (40,168) = canvas px), conservative
    var el = c._q('.num'), H = c._numH; if (!H) return null;
    var w = el.offsetWidth, h = el.offsetHeight, halo = (HALO_CSS.O + HALO_CSS.B) / tfs, e = 3 + 1.5 + halo, eb = Math.max(11.5 + 5, halo) + 1.5;
    return [[-e, -e], [w + e, -e], [w + e, h + eb], [-e, h + eb]].map(function (p) {
      var X = H[0][0] * p[0] + H[0][1] * p[1] + H[0][2], Y = H[1][0] * p[0] + H[1][1] * p[1] + H[1][2], Wp = H[2][0] * p[0] + H[2][1] * p[1] + H[2][2];
      return [40 + X / Wp * tfs / kx, 168 + Y / Wp * tfs / kx];   // tile px at the drawn --tfs, in canvas px of THIS layout
    });
  }
  function clearance(C, B) {                               // S8.41: C.top - B.bottom if they overlap in x, else the horizontal gap, else the corner distance
    var xo = C[0] < B[2] && B[0] < C[2], yo = C[1] < B[3] && B[1] < C[3];
    if (xo) return C[1] - B[3];
    var dx = Math.max(B[0] - C[2], C[0] - B[2]);
    if (yo) return dx;
    return Math.hypot(dx, Math.max(C[1] - B[3], B[1] - C[3]));
  }
  // r11: the result is cached per layout key (viewport, DPR, board, scale, tile rect, HUD rect, numeral scale, float px), and the
  // layout-time call runs in its own task after the layout (scheduleLid), so a resize never pays it inside the layout task.
  var lidCache = {}, lidCacheN = 0, lidTimer = 0;
  function lidKey() {                                        // r12 (fable MAJOR): + the numeral font state and ink size
    var r0 = cells[1].getBoundingClientRect(), h = document.querySelector('.top').getBoundingClientRect(), n = cells[TILES]._q('.num');
    var font = 'na';                                        // loaded Lilita face present? (fonts.check() is true for a family with no face at all)
    if (document.fonts && document.fonts.forEach) { font = false; document.fonts.forEach(function (f) { if (/Lilita One/.test(f.family) && f.status === 'loaded') font = true; }); }
    return [innerWidth, innerHeight, devicePixelRatio, TILES, document.documentElement.dataset.scale, r0.left, r0.top, r0.width, r0.height, h.bottom, h.left, h.right,
      $('board').style.getPropertyValue('--tfs'), metrics.bobPx, font, n.offsetWidth, n.offsetHeight].join('|');
  }
  function scheduleLid() { lidPending = null; clearTimeout(lidTimer); lidTimer = setTimeout(function () { lidTimer = 0; if (!lidPending) lidPending = computeLid(); }, 0); }
  function computeLid(opt) {
    var G = window.S8_LID_GEOM; if (!G || !cells[1]) return null;
    if (!opt) { var key = lidKey(); if (lidCache[key]) return lidCache[key]; var res = computeLidNow({}); if (lidCacheN++ > 16) { lidCache = {}; lidCacheN = 0; } lidCache[key] = res; return res; }
    return computeLidNow(opt);                               // probes ({force}, {raisePx}) always compute fresh
  }
  function computeLidNow(opt) {
    var G = window.S8_LID_GEOM;
    var cols = getComputedStyle($('board')).gridTemplateColumns.split(' ').length, r0 = cells[1].getBoundingClientRect();
    var kx = r0.width / 352, ky = r0.height / 320, raise = opt.raisePx || 0;
    var tfs = parseFloat($('board').style.getPropertyValue('--tfs')) || kx;   // the numeral's DRAWN scale (set by measure())
    var hud = document.querySelector('.top').getBoundingClientRect(), CT = chestTab(), RT = raftTab(metrics.bobPx / ky);
    // posed boxes (canvas px, then cell-local CSS px): the chest per frame at its HIGHEST bob (top), the neighbours at their LOWEST
    var toCss = function (b, dy) { return [(b[0] - 40) * kx, (b[1] - 168) * ky + (dy || 0), (b[2] - 40) * kx, (b[3] - 168) * ky + (dy || 0)]; };
    var chestC = G.chest.map(function (f) { return sweepT(f.hull, LID.CHEST_O, CT); });
    var chest = chestC.map(function (b) { return toCss(b, -raise); });
    var chestN = chestC.map(function (b) { b = b.slice(); b[3] = Math.min(b[3], LID.CLIP_Y); return toCss(b); });   // as a neighbour: clipped at the WL
    var hb = sweepT(G.hull.hull, LID.HULL_O, CT), rb = sweep(G.rig.hull, rigPoseG), boat = boxOf([[hb[0], hb[1]], [hb[2], Math.min(hb[3], LID.CLIP_Y)], [rb[0], rb[1]], [rb[2], Math.min(rb[3], LID.CLIP_Y)]]);
    var raft = {}; ['a', 'b', 'c'].forEach(function (v) { raft[v] = toCss(sweepT(G.raft[v].hull, LID.RAFT_O, RT)); });
    boat = toCss(boat);
    var rects = [], rows = Math.ceil(TILES / cols);
    for (var n = 1; n <= TILES; n++) { var r = cells[n].getBoundingClientRect(); rects[n] = { x: r.left, y: r.top, row: Math.floor((n - 1) / cols), col: (n - 1) % cols }; }
    var off = function (b, p) { return [b[0] + p.x, b[1] + p.y, b[2] + p.x, b[3] + p.y]; };
    var badgeBox = function (n) { var e = cells[n]._q('.badge'); return [e.offsetLeft, e.offsetTop, e.offsetLeft + e.offsetWidth, e.offsetTop + e.offsetHeight + 1]; };
    // every neighbour tile's state boxes, built ONCE per tile (r11: was rebuilt per frame x per tile below it)
    var nbOf = [];
    function neighbours(m) {
      if (nbOf[m]) return nbOf[m];
      var q = rects[m], ink = numInk(cells[m], tfs, kx), inkBox = ink ? toCss(sweepT(ink, LID.RAFT_O, RT)) : null, L = [];
      L.push({ what: 'raft#' + m, box: off(raft[cells[m].dataset.raft], q) });
      if (inkBox) L.push({ what: 'numeral#' + m, box: off(inkBox, q) });
      L.push({ what: 'boat#' + m, box: off(boat, q) });
      L.push({ what: 'badge#' + m, box: off(badgeBox(m), q) });
      chestN.forEach(function (b, g) { L.push({ what: 'chest#' + m + ' f' + g, box: off(b, q) }); });
      return (nbOf[m] = L);
    }
    var hudNb = [{ what: 'HUD', box: [hud.left, hud.top, hud.right, hud.bottom] }];
    // per frame f: the minimum over every tile, every neighbour tile (row above, columns c-1..c+1) and every neighbour state
    var perFrame = G.chest.map(function (_, f) {
      var min = Infinity, arg = null;
      for (var n = 1; n <= TILES; n++) {
        var p = rects[n], C = off(chest[f], p), nb = [];
        if (p.row === 0) nb = hudNb;
        else for (var dc = -1; dc <= 1; dc++) {
          var col = p.col + dc; if (col < 0 || col >= cols) continue;
          var m = (p.row - 1) * cols + col + 1; if (!rects[m]) continue;
          nb = nb.concat(neighbours(m));
        }
        nb.forEach(function (b) { var d = clearance(C, b.box); if (d < min) { min = d; arg = { tile: n, nb: b.what, C: C.map(function (x) { return +x.toFixed(2); }), B: b.box.map(function (x) { return +x.toFixed(2); }) }; } });
      }
      return { f: f, min: +min.toFixed(2), at: arg };
    });
    var steps = LID.LADDER.map(function (L) {
      var used = L.frames.filter(function (f, i, a) { return a.indexOf(f) === i; }), m = Math.min.apply(null, used.map(function (f) { return perFrame[f].min; }));
      var worst = used.reduce(function (a, f) { return perFrame[f].min < perFrame[a].min ? f : a; }, used[0]);
      return { step: L.step, frames: L.frames, rest: L.rest, min: +m.toFixed(2), worstFrame: worst, at: perFrame[worst].at, pass: m >= LID.MIN_PX };
    });
    var pick = opt.force ? steps.filter(function (s) { return s.step === opt.force; })[0] : (steps.filter(function (s) { return s.pass; })[0] || steps[steps.length - 1]);
    return Object.freeze({
      layout: innerWidth + 'x' + innerHeight + '@' + (+devicePixelRatio.toFixed(3)) + ' board ' + TILES + ' scale ' + (document.documentElement.dataset.scale === '115' ? '1.15' : '1.00') + (isPhone() ? ' phone' : ''),
      S: +r0.height.toFixed(2), rowGapS: FIT.GAP_S, step: pick.step, frames: pick.frames, rest: pick.rest, min: pick.min, pass: pick.pass,
      failBelowC: !steps[steps.length - 1].pass, steps: steps,   /* failBelowC (name kept for the probes) = even the floor step, now D, fails */ perFrame: perFrame, forced: opt.force || null, raisePx: raise
    });
  }
  function lidCommit() { if (!lidPending) lidPending = computeLid(); lidFrozen = lidProbe || lidPending; return lidFrozen; }
  // debug / gate hook: window.S8.lidReport() -> the table for THIS layout. {force:'A'} forces a step, {raisePx:n} raises the
  // lid layer by n px (V58 must-fail controls); {apply:true} makes the forced result the cap of the next commit (probe only).
  // PROBE-ONLY: strip before integration ({apply} / {clear} / {force} / {raisePx} exist for the V58 gate and its controls)
  function lidReport(opt) { var r = opt ? computeLid(opt) : (lidPending || computeLid()); if (opt && opt.apply) lidProbe = r; if (opt && opt.clear) lidProbe = null; return r; }

  // ---- PLAY FLOW ----
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms / rate); }); }
  function caption(t) { $('caption').textContent = t; }
  async function hook(kind, n) { if (window.__s8Hook) await window.__s8Hook(kind, n); }
  async function playFlow() {
    if (flowing) return;
    flowing = true; setButtons(true);
    try {
      if (pickedList().length && window.S8draw) {         // the player already picked: PLAY = draw now with THEIR boats, no demo script
        caption('Trekking met jouw ' + pickedList().length + ' boten: 10 nummers komen binnen, schoten om de 340 ms in volgorde. '
          + 'Preview-trekking (willekeurig), niet de echte spel-RNG. ' + TEMP_NOTE);
        await window.S8draw.run({ draw: previewDraw(TILES, 10) }); await hook('drawn', 0);
        caption('Trekking klaar. NIEUWE RONDE zet kisten terug naar boten, je keuzes blijven staan.');
        return;
      }
      if (!pickedList().length) { [3, 8, 17, 22].forEach(function (n) { placeBoat(cells[n]); }); status(''); caption('Startbord: 4 boten van een eerdere keuze (zonder animatie neergezet)'); await sleep(T.FLOW_PAUSE); }
      caption('Alles wissen: CLEAR, alle boten zakken tegelijk weg en de vlotten komen terug (220 ms)');
      clearAll(); await hook('clear', 0); await sleep(T.FLOW_PAUSE);
      caption('Tegel kiezen: 11, het vlot deukt in en breekt terwijl de boot erin valt (340 ms), de mast zwiept na');
      pick(cells[11], 0); status(''); await hook('pick', 11); await sleep(T.FLOW_PAUSE);
      caption('Nog een tegel: 14');
      pick(cells[14], 0); status(''); await hook('pick', 14); await sleep(T.FLOW_PAUSE);
      caption('Tegel weer uitzetten: 11, de boot zakt weg en het vlot komt terug omhoog (220 ms)');
      unpick(cells[11]); status(''); await hook('unpick', 11); await sleep(T.FLOW_PAUSE);
      caption('Nog een tegel: 20');
      pick(cells[20], 0); status(''); await hook('pick', 20); await sleep(T.FLOW_PAUSE);
      var ex = FLOW_EXTRA[TILES];
      caption('Nog drie tegels: ' + ex.join(', '));
      ex.forEach(function (n) { pick(cells[n], 0); }); status(''); await hook('pick3', 0); await sleep(T.FLOW_PAUSE);
      if (window.S8draw) {
        caption('Voorbeeldtrekking: 10 nummers (vaste demo-lijst) komen tegelijk binnen, schoten om de 340 ms in volgorde. ' + TEMP_NOTE);
        await window.S8draw.run(); await hook('drawn', 0); await sleep(T.FLOW_PAUSE * 1.5);
      }
      caption('Nieuwe ronde: kisten worden weer boten, grijze ringen gaan weg, je keuzes blijven');
      nextRound(); await hook('next', 0); await sleep(T.FLOW_PAUSE * 1.5);
      caption('Snelkeuze (QUICK): alleen tegels die veranderen bewegen, nieuwe boten vallen 30 ms na elkaar');
      var diff = quick(); await hook('quick', 0); await sleep(T.FLOW_PAUSE * 1.5);
      caption('Klaar (QUICK hield ' + (diff.kept.join(', ') || 'niets') + '). Klik zelf, of zet 0.25x slow-mo aan en speel opnieuw.');
    } finally { flowing = false; setButtons(false); await hook('done', 0); }
  }
  function previewDraw(pool, count) {                     // PREVIEW ONLY: 10 distinct numbers; the real game uses its own RNG + js/round.js
    var p = []; for (var i = 1; i <= pool; i++) p.push(i);
    var r = new Uint32Array(pool); crypto.getRandomValues(r);
    for (var k = pool - 1; k > 0; k--) { var j = r[k] % (k + 1), t = p[k]; p[k] = p[j]; p[j] = t; }
    return p.slice(0, count);
  }
  function setButtons(dis) { ['clear', 'quick', 'next', 'play', 'draw', 'rustig', 'boardsize', 'scale'].forEach(function (id) { if ($(id)) $(id).disabled = dis; }); }

  var TEMP_NOTE = 'TIJDELIJK: munten, goudhoop, tap-rimpel en de demo-winstregel; het echte spel gebruikt zijn bestaande uitbetalingslogica.';

  // ---- backdrop per viewport (desktop: cover like the game; phones: the lagoon only, so tiles sit on water) ----
  function backdrop() { return fitState.s ? fitState : coverXf(); }
  function coverXf() {
    var W = innerWidth, H = innerHeight, s = Math.max(W / BACKDROP.W, H / BACKDROP.H);
    return { s: s, ox: (W - BACKDROP.W * s) / 2, oy: (H - BACKDROP.H * s) / 2, phone: isPhone() };
  }
  function isPhone() { return matchMedia('(max-width: 700px) and (orientation: portrait)').matches; }
  function applyBackdrop() {
    var b = backdrop(), size = (BACKDROP.W * b.s).toFixed(1) + 'px ' + (BACKDROP.H * b.s).toFixed(1) + 'px', pos = b.ox.toFixed(1) + 'px ' + b.oy.toFixed(1) + 'px';
    var g = document.querySelector('.ground'); g.style.backgroundSize = size; g.style.backgroundPosition = pos;
    var wl = document.querySelector('.waterlight');
    if (wl) { wl.style.webkitMaskSize = wl.style.maskSize = size; wl.style.webkitMaskPosition = wl.style.maskPosition = pos; }
  }
  // the painted shoreline (backdrop px): the lowest non-water row above y 1000 over a backdrop x-range, from water_mask
  var maskData = null;
  (function loadMask() {
    if (!window.S8_WATER_MASK) return;
    var im = new Image(); im.onload = function () { var cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height; var x = cv.getContext('2d'); x.drawImage(im, 0, 0); maskData = { w: im.width, h: im.height, d: x.getImageData(0, 0, im.width, im.height).data }; afterMask(); };
    im.src = window.S8_WATER_MASK;
  })();
  // r10 bug fix: the mask arrives after boot and re-lays out the board, so every layout-time value must follow it (tile metrics,
  // --tfs numeral scale, halo, bob px, kits, the lid cap, rig + ambient rects). Before r10 only layoutBoard() ran here, so the
  // numerals kept the pre-mask scale (~5 % small) until the first resize.
  function afterMask() {
    if (!cells[1]) { layoutBoard(); return; }
    measure(); centreNumerals(); prepareKits();
    for (var n = 1; n <= TILES; n++) if (!isPicked(cells[n])) startRaft(cells[n], 0, 0);   // the float px follows the new tile size
    if (window.S8rig) window.S8rig.relayout();
    if (window.S8ambient) window.S8ambient.layout();
  }
  function shoreY(bx0, bx1) {
    if (!maskData) return BACKDROP.WL_FALLBACK;
    var k = maskData.w / BACKDROP.W, x0 = Math.max(0, Math.floor(bx0 * k)), x1 = Math.min(maskData.w - 1, Math.ceil(bx1 * k)), yMax = Math.floor(1000 * k), low = 0;
    for (var x = x0; x <= x1; x++) for (var y = yMax; y >= 0; y--) if (maskData.d[(y * maskData.w + x) * 4 + 3] < 128) { low = Math.max(low, y); break; }
    return (low + 1) / k + 6;                                // + a small margin below the shore
  }
  // ---- board layout (desktop + phones): tile S, board width, top; phones also choose the backdrop zoom ----
  function layoutBoard() {
    var phone = isPhone(), W = innerWidth, H = innerHeight, cols = phone ? 5 : 8, cg = phone ? 4 : 8, rows = Math.ceil(TILES / cols);
    var bar = document.querySelector('.bar').getBoundingClientRect(), hdr = document.querySelector('.top').getBoundingClientRect();
    var k = rows + (rows - 1) * FIT.GAP_S + FIT.RIG_REST_S;          // board height from the shore to the bottom row, in S
    var bw = function (S) { return cols * S * 1.1 + (cols - 1) * cg; };
    var pref = phone ? (0.9 * W - 16) / 5 / 1.1 : ((document.documentElement.dataset.scale === '115' ? Math.min(0.6357 * W, 897) : Math.min(0.5528 * W, 780)) - 7 * cg) / 8 / 1.1;
    var bottom = bar.top - FIT.BAR_GAP, xf = coverXf(), S = pref, note = '';
    for (var it = 0; it < 3; it++) {                                  // S depends on the shore under the board's x-range and vice versa
      var bx0 = ((W - bw(S)) / 2 - xf.ox) / xf.s, bx1 = ((W + bw(S)) / 2 - xf.ox) / xf.s, wl = shoreY(bx0, bx1);
      var shore = xf.oy + wl * xf.s, fitS = (bottom - Math.max(shore, hdr.bottom)) / k;
      if (phone && fitS < FIT.MIN_TOUCH / 1.1) {                      // phones: zoom in (bottom-anchored) until the 44 px tile fits
        S = Math.min(pref, FIT.MIN_TOUCH / 1.1);
        var need = bottom - k * S, s = (H - need) / (BACKDROP.H - wl);
        if (s > xf.s) xf = { s: s, ox: (W - BACKDROP.W * s) / 2, oy: H - BACKDROP.H * s, phone: true };
        note = 'zoomed';
      } else S = Math.min(pref, fitS);
    }
    fitState = xf; fitState.phone = phone;
    var shoreNow = xf.oy + shoreY(((W - bw(S)) / 2 - xf.ox) / xf.s, ((W + bw(S)) / 2 - xf.ox) / xf.s) * xf.s;
    var top = Math.max(shoreNow, hdr.bottom) + FIT.RIG_REST_S * S, room = bottom - top - (k - FIT.RIG_REST_S) * S;
    var wrap = document.querySelector('.boardwrap');
    wrap.style.width = bw(S).toFixed(2) + 'px';
    wrap.style.marginTop = (top + Math.max(0, room) / 2).toFixed(1) + 'px';
    document.querySelector('.board').style.setProperty('--row-gap-s', FIT.GAP_S);
    applyBackdrop();
    window.__s8fit = { S: S, tileW: S * 1.1, pref: pref, scale: S / pref, shore: shoreNow, band: shoreNow - hdr.bottom, zoom: xf.s, note: note };
  }

  // ---- board size: 40 (the real game's board, default) or 24 (motion preview) ----
  function setBoard(n) {
    if (window.S8draw && window.S8draw.held()) window.S8draw.reset();
    cells.forEach(function (c) { if (!c) return; cancelBeat(c); stopRaft(c); stopBoat(c); c._pendAt = null; });
    pend = []; $('board').innerHTML = ''; cells.length = 0;
    TILES = n; document.documentElement.dataset.board = n;
    $('boardsize').textContent = 'BORD ' + n;
    build(); measure(); for (var i = 1; i <= TILES; i++) startRaft(cells[i], 0, 0);
    centreNumerals(); prepareKits(); status('');
    if (window.S8rig) window.S8rig.relayout();
    if (window.S8ambient) window.S8ambient.layout();
  }

  // ---- A/B play scale (S8.31) ----
  function setScale(s) {
    document.documentElement.dataset.scale = s === 1 ? '100' : '115';
    $('scale').textContent = (innerWidth < 700 ? 'x' : 'SCHAAL ') + (s === 1 ? '1.00' : '1.15');
    measure(); centreNumerals(); prepareKits();
    for (var n = 1; n <= TILES; n++) if (!isPicked(cells[n])) startRaft(cells[n], 0, 0);   // new bob px clamp
    if (window.S8rig) window.S8rig.relayout();
  }

  // ---- boot ----
  preload();
  document.documentElement.dataset.board = TILES;
  build();
  var initScale = Q.get('scale') === '100' ? 1 : LAYOUT.PLAY_SCALE;
  document.documentElement.dataset.scale = initScale === 1 ? '100' : '115';
  measure();
  for (var n0 = 1; n0 <= TILES; n0++) startRaft(cells[n0], 0, 0);
  status('');
  var fontsOk = document.fonts && document.fonts.load ? document.fonts.load('100px "Lilita One"') : Promise.resolve();
  fontsOk.then(centreNumerals, centreNumerals);
  // r12: a font that arrives AFTER the boot promise (load order mask -> font) re-centres the numerals and re-runs the lid cap
  if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', function () { if (cells[1]) centreNumerals(); });
  setTimeout(prepareKits, 400);
  var rz = 0;
  addEventListener('resize', function () { cancelAnimationFrame(rz); rz = requestAnimationFrame(function () { measure(); centreNumerals(); prepareKits(); }); });
  $('clear').addEventListener('click', clearAll);
  $('quick').addEventListener('click', quick);
  $('next').addEventListener('click', function () { nextRound(); caption('Nieuwe ronde: keuzes en boten blijven staan, alleen trekking-uitkomsten worden gewist'); });
  $('play').addEventListener('click', playFlow);
  $('boardsize').textContent = 'BORD ' + TILES;
  function phoneBoardRule() {                          // phones always show the real 40-tile board; no 24 toggle
    var ph = isPhone(); $('boardsize').hidden = ph;
    if (ph && TILES !== 40) setBoard(40);
  }
  phoneBoardRule(); addEventListener('resize', phoneBoardRule);
  $('boardsize').addEventListener('click', function () { if (isPhone()) return; setBoard(TILES === 24 ? 40 : 24); });   // r9: the button was hidden only in the DOM (.btn display:grid beat [hidden]); phones never switch

  // ---- r9 · RUSTIG: preview-only toggle that forces the reduced-motion path (S8.42), besides the real media query ----
  function applyRM() {
    var rm = RM();
    document.documentElement.dataset.rm = rm ? '1' : '0';
    $('rustig').setAttribute('aria-pressed', forceRM ? 'true' : 'false'); $('rustig').classList.toggle('on', forceRM);
    pend = [];
    cells.forEach(function (c) {
      if (!c) return;
      if (c._pendAt != null) { c._pendAt = null; setPicked(c, true); }
      cancelBeat(c); stopRaft(c); stopBoat(c);
      if (!rm) { if (isPicked(c)) startBoat(c, -T.PICK_BEAT - T.BOAT_RAMP); else startRaft(c, 0, T.RAFT_RAMP); }
    });
    if (!rm) prepareKits();
    if (window.S8ambient && window.S8ambient.setRM) window.S8ambient.setRM();
  }
  function setRM(on) {
    if (flowing || window.S8.locked) return;
    if (window.S8draw && window.S8draw.held()) window.S8draw.reset();   // clear the held result under the mode it was drawn in
    forceRM = on; applyRM();
    caption(on ? 'RUSTIG aan: geen granaten, splinters, muntregen, schudden of zinken; per landing een rustige lichte vlek en een korte overgang naar de uitslag.' : 'RUSTIG uit: gewone beweging.');
  }
  $('rustig').addEventListener('click', function () { setRM(!forceRM); });
  // r12: an OS flip of prefers-reduced-motion (idle, mid-round or with a held result) switches ONLY the idle layers, at once:
  // into RM every bob / float / chest loop stops (S8.42 removes bob); back to normal the idle loops restart. Beats in flight and
  // a held result are kept either way (one behaviour, no deferred poll). The RUSTIG button (setRM) still clears the result first.
  function applyIdleRM() {
    var rm = RM();
    document.documentElement.dataset.rm = rm ? '1' : '0';
    cells.forEach(function (c) {
      if (!c) return;
      if (rm) { stopRaft(c); stopBoat(c); (c._chest || []).forEach(function (a) { a.cancel(); }); c._chest = []; return; }
      if (c.classList.contains('hit')) return;                  // a chest keeps its static pose until the reset
      if (isPicked(c)) { if (!c._boat.length) startBoat(c, -T.PICK_BEAT - T.BOAT_RAMP); }
      else if (!c._raft.length) startRaft(c, 0, T.RAFT_RAMP);
    });
    if (!rm) prepareKits();
    if (window.S8ambient && window.S8ambient.setRM) window.S8ambient.setRM();
  }
  (mqRM.addEventListener ? mqRM.addEventListener.bind(mqRM, 'change') : mqRM.addListener.bind(mqRM))(applyIdleRM);
  document.documentElement.dataset.rm = RM() ? '1' : '0'; $('rustig').setAttribute('aria-pressed', forceRM ? 'true' : 'false'); $('rustig').classList.toggle('on', forceRM);
  $('scale').addEventListener('click', function () { setScale(document.documentElement.dataset.scale === '115' ? 1 : LAYOUT.PLAY_SCALE); });
  $('scale').textContent = (innerWidth < 700 ? 'x' : 'SCHAAL ') + (initScale === 1 ? '1.00' : '1.15');
  $('slow').addEventListener('change', function (e) {
    rate = e.target.checked ? 0.25 : 1;
    document.getAnimations().forEach(function (a) { a.updatePlaybackRate(rate); });
  });

  // shared API for draw.js / ambient.js, and read-only probe helpers
  window.S8 = {
    T: T, GEO: GEO, EASE: EASE, cells: cells, tiles: function () { return TILES; }, rate: function () { return rate; }, backdrop: backdrop, TEMP_NOTE: TEMP_NOTE,
    isRM: RM, lidCommit: lidCommit, lidCap: function () { return lidFrozen || lidPending; }, lidReport: lidReport, flowing: function () { return flowing; },
    art: art, place: place, placeStrip: placeStrip, ty: ty, run: run, cancelBeat: cancelBeat, startBoat: startBoat, stopBoat: stopBoat,
    startLoop: startLoop, hullPose: hullPose, isPicked: isPicked, caption: caption, status: status, hook: hook, sleep: sleep,
    setButtons: setButtons, metrics: metrics
  };
  Object.defineProperty(window.S8, 'reduced', { get: RM, enumerable: true });   // live: media query OR the RUSTIG toggle
  window.__s8 = { T: T, beat: function (n) { return cells[n]._beat.slice(); }, picked: pickedList, quick: quick, variant: variant,
    idle: function (n) { return cells[n]._raft.concat(cells[n]._boat); }, pick: function (n, d) { pick(cells[n], d || 0); }, unpick: function (n) { unpick(cells[n]); },
    placeBoat: function (n) { placeBoat(cells[n]); }, measure: measure, fit: function () { return window.__s8fit; }, setScale: setScale, setBoard: setBoard, kits: function (n) { return cells[n]._kits; } };
})();
