/* SWOOB KENO S8 preview: water light (S8.33) + at most two ambient accents outside the board (S8.32).
 * - Water light: ONE layer, ONE animation, water pixels only (mask = water-mask.js), below every tile layer, drift >= 12 s,
 *   peak opacity <= 0.12, own const clock; never reacts to a hit, a win or turbo. Reduced motion: a static frame.
 * - Accents: a waving flag (upper-left tower deck) and a crab that now and then walks the beach: the v4 strips
 *   art/s8/v4/out/ambient_{flag,crab}_strip.png (meta in ambient.json, inlined in crop-manifest.js). Schedules come from a seeded bed PRNG,
 *   never from outcomes. Every frame stays outside the board, controls and gun rects (else the accent is not shown).
 *   Reduced motion: flag static, crab absent. Tab hidden: both pause. */
(function () {
  'use strict';
  var META = (window.S8_CROP && window.S8_CROP.ambient) || {};
  var AMB = Object.freeze({
    BACKDROP: [2752, 1536],
    WATER: { TILE: 128, SITES: 9, SHOW_PX: 420, DRIFT_MS: 40000, OPACITY: 0.55, WARP: 7, BLUR: 2.2, EDGE: 9 },   // r7: softer, larger, warped + blurred, soft-light
    FLAG: { SRC: '../art/s8/v4/out/ambient_flag_strip.png', FOOTS: [[372, 240], [1545, 325]], H: 120, POLE_X: 3 },   // tower deck (desktop), else the island next to the campfire (phones)    // pole foot on the tower deck (backdrop px); height in backdrop px
    CRAB: { SRC: '../art/s8/v4/out/ambient_crab_strip.png', PATHS: [[[205, 505], [420, 505]], [[1160, 352], [1560, 352]]],   // left beach below the upper-left tower (the 8x5 board covers the island beach's headroom)
            H: 27, SPEED_CSS: 40, GAP_MIN: 6000, GAP_SPAN: 8000, SEED: 0x5eed1 }
  });
  var mqRM = matchMedia('(prefers-reduced-motion: reduce)');
  function reduced() { return window.S8 ? !!window.S8.reduced : mqRM.matches; }   // r9: live (media query OR the RUSTIG toggle)
  // r9 S8.43 P4: flag and crab are hidden below 480 CSS px width (every phone in portrait), and at any width when no anchor
  // clears the board, HUD, bar and gun rects by >= 6 px. Readability > room for 40 tiles > scenery.
  var P4 = Object.freeze({ MIN_W: 480, MARGIN: 6 });
  var anims = [], crabTimer = 0, rnd = mulberry(AMB.CRAB.SEED), drift = null, texReady = false;

  function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function cover() {                                         // the backdrop transform of THIS viewport (preview.js backdrop())
    var b = window.S8 && window.S8.backdrop ? window.S8.backdrop() : null;
    if (!b) { var W = innerWidth, H = innerHeight, s0 = Math.max(W / AMB.BACKDROP[0], H / AMB.BACKDROP[1]); b = { s: s0, ox: (W - AMB.BACKDROP[0] * s0) / 2, oy: (H - AMB.BACKDROP[1] * s0) / 2 }; }
    return { s: b.s, map: function (p) { return { x: b.ox + p[0] * b.s, y: b.oy + p[1] * b.s }; } };
  }
  function blocked() {                                       // board (incl. the sails' headroom), HUD, controls, gun canvas
    var out = [];
    ['.top', '.bar', '.rig-gun'].forEach(function (s) { var e = document.querySelector(s); if (e && !e.hidden) out.push(e.getBoundingClientRect()); });
    var b = document.querySelector('.board');
    if (b) { var r = b.getBoundingClientRect(), S = window.S8 ? window.S8.metrics.S : 80; out.push({ left: r.left, right: r.right, top: r.top - 0.8 * S, bottom: r.bottom }); }
    return out;
  }
  function clear(rect) {
    if (rect.left < 0 || rect.top < 0 || rect.right > innerWidth || rect.bottom > innerHeight) return false;
    var m = P4.MARGIN;
    return blocked().every(function (o) { return rect.right + m <= o.left || rect.left >= o.right + m || rect.bottom + m <= o.top || rect.top >= o.bottom + m; });
  }

  // ---- water light: a tileable Voronoi-edge caustic, built once in small chunks (no long task), drifted by transform ----
  function buildCaustic(done) {
    var N = AMB.WATER.TILE, cv = document.createElement('canvas'); cv.width = cv.height = N;
    var ctx = cv.getContext('2d'), img = ctx.createImageData(N, N), r = mulberry(0xc0ffee), pts = [];
    for (var i = 0; i < AMB.WATER.SITES; i++) pts.push([r() * N, r() * N]);
    var y = 0;
    (function chunk() {
      var yEnd = Math.min(N, y + 4);                          // 4 rows per task: ~22 ms at 4x CPU (16 rows with the warp cost 86 ms)
      for (; y < yEnd; y++) for (var x = 0; x < N; x++) {
        var d1 = 1e9, d2 = 1e9, A = AMB.WATER.WARP;
        var wx = x + A * Math.sin(2 * Math.PI * 2 * y / N), wy = y + A * Math.sin(2 * Math.PI * 3 * x / N);   // tileable domain warp: less geometric
        for (var k = 0; k < pts.length; k++) for (var ox = -1; ox <= 1; ox++) for (var oy = -1; oy <= 1; oy++) {
          var dx = wx - pts[k][0] - ox * N, dy = wy - pts[k][1] - oy * N, d = dx * dx + dy * dy;
          if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
        }
        var e = Math.sqrt(d2) - Math.sqrt(d1), v = Math.max(0, 1 - e / AMB.WATER.EDGE), a = Math.round(200 * v * v * v);   // wider, lower-contrast lines
        var o = (y * N + x) * 4; img.data[o] = img.data[o + 1] = img.data[o + 2] = 255; img.data[o + 3] = a;
      }
      if (y < N) setTimeout(chunk, 0);
      else {                                                   // blur with wrap-around (3 x 3 tiles, keep the centre) so it stays seamless
        ctx.putImageData(img, 0, 0);
        var big = document.createElement('canvas'); big.width = big.height = 3 * N;
        var g = big.getContext('2d'); g.filter = 'blur(' + AMB.WATER.BLUR + 'px)';
        for (var i = 0; i < 3; i++) for (var j = 0; j < 3; j++) g.drawImage(cv, i * N, j * N);
        var out = document.createElement('canvas'); out.width = out.height = N;
        out.getContext('2d').drawImage(big, N, N, N, N, 0, 0, N, N);
        done(out.toDataURL());
      }
    })();
  }
  function water() {
    var layer = document.createElement('div'), tex = document.createElement('div');
    layer.className = 'waterlight'; tex.className = 'wl-tex';
    layer.appendChild(tex);
    if (window.S8_WATER_MASK) { layer.style.webkitMaskImage = layer.style.maskImage = 'url("' + window.S8_WATER_MASK + '")'; }
    document.body.insertBefore(layer, document.querySelector('.ambient'));
    buildCaustic(function (url) {
      tex.style.backgroundImage = 'url("' + url + '")';
      tex.style.backgroundSize = AMB.WATER.SHOW_PX + 'px ' + AMB.WATER.SHOW_PX + 'px';
      layer.style.opacity = AMB.WATER.OPACITY;
      texReady = true; waterMotion();
    });
  }
  function waterMotion() {                                  // reduced motion: a static frame; else one endless drift
    var tex = document.querySelector('.wl-tex'); if (!tex || !texReady) return;
    if (reduced()) { if (drift) { drift.cancel(); anims = anims.filter(function (x) { return x !== drift; }); drift = null; } return; }
    if (drift) return;
    var p = AMB.WATER.SHOW_PX;
    drift = tex.animate([{ transform: 'translate(0px, 0px)' }, { transform: 'translate(' + -p + 'px, ' + -p + 'px)' }], { duration: AMB.WATER.DRIFT_MS, iterations: Infinity, easing: 'linear' });
    anims.push(drift);
  }

  // ---- accents: strips stepped by transform inside a clip box (compositor), sized to the backdrop's cover scale ----
  var flag, crab;
  function strip(meta, src) {
    var box = document.createElement('div'), st = document.createElement('div');
    box.className = 'amb-box'; st.className = 'amb-strip';
    st.style.width = meta.frames * 100 + '%'; st.style.backgroundImage = 'url("' + src + '")';
    box.appendChild(st);
    return box;
  }
  function cycle(el, meta) { return el.firstChild.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-100%)' }], { duration: meta.frames / meta.fps * 1000, iterations: Infinity, easing: 'steps(' + meta.frames + ', end)' }); }
  function accents() {
    var layer = document.querySelector('.ambient');
    flag = strip(META.flag, AMB.FLAG.SRC); flag.classList.add('amb-flag');
    crab = strip(META.crab, AMB.CRAB.SRC); crab.classList.add('amb-crab');
    layer.appendChild(flag); layer.appendChild(crab);
    layoutAccents();
    accentMotion();
  }
  var flagCycle = null;
  function accentMotion() {                                 // reduced motion: the flag holds frame 0, no crab
    if (!flag) return;
    if (reduced()) {
      if (flagCycle) { flagCycle.cancel(); anims = anims.filter(function (x) { return x !== flagCycle; }); flagCycle = null; }
      clearTimeout(crabTimer); crabTimer = 0; crab.getAnimations().concat(crab.firstChild.getAnimations()).forEach(function (a) { a.cancel(); }); crab.hidden = true;
      anims = anims.filter(function (x) { return x.playState !== 'idle'; });   // cancelled ones must not restart on visibilitychange
      return;
    }
    if (!flagCycle) { flagCycle = cycle(flag, META.flag); anims.push(flagCycle); }
    if (!crabTimer) scheduleCrab();
  }
  function layoutAccents() {                                // first anchor / path that is on screen and clear of board, HUD, bar, gun
    var c = cover(), fh = AMB.FLAG.H * c.s, fw = fh * META.flag.frameW / META.flag.frameH, px = AMB.FLAG.POLE_X * fh / META.flag.frameH;
    flag.hidden = true;
    var narrow = innerWidth < P4.MIN_W;
    for (var i = 0; i < AMB.FLAG.FOOTS.length && !narrow; i++) {
      var f = c.map(AMB.FLAG.FOOTS[i]);
      if (!clear({ left: f.x - px, top: f.y - fh, right: f.x - px + fw, bottom: f.y })) continue;
      flag.style.left = f.x - px + 'px'; flag.style.top = f.y - fh + 'px'; flag.style.width = fw + 'px'; flag.style.height = fh + 'px';
      flag.hidden = false; break;
    }
    var ch = AMB.CRAB.H * c.s, cw = ch * META.crab.frameW / META.crab.frameH;
    crab.style.width = cw + 'px'; crab.style.height = ch + 'px'; crab._ok = false; crab.hidden = true;
    for (var j = 0; j < AMB.CRAB.PATHS.length && !reduced() && !narrow; j++) {
      var a = c.map(AMB.CRAB.PATHS[j][0]), b = c.map(AMB.CRAB.PATHS[j][1]);
      if (!clear({ left: Math.min(a.x, b.x) - cw / 2, top: a.y - ch / 2, right: Math.max(a.x, b.x) + cw / 2, bottom: a.y + ch / 2 })) continue;
      crab._path = { a: a, b: b, w: cw, h: ch, ms: Math.abs(b.x - a.x) / (AMB.CRAB.SPEED_CSS * c.s / 0.5858) * 1000 };
      crab._ok = true; break;
    }
  }
  function scheduleCrab() { clearTimeout(crabTimer); crabTimer = setTimeout(walk, AMB.CRAB.GAP_MIN + rnd() * AMB.CRAB.GAP_SPAN); }
  function walk() {
    crabTimer = 0;
    if (reduced()) return;
    if (!crab._ok || document.hidden) { scheduleCrab(); return; }
    var p = crab._path, dir = rnd() < 0.5 ? 1 : -1, from = dir > 0 ? p.a : p.b, to = dir > 0 ? p.b : p.a;
    crab.hidden = false; crab.style.left = '0px'; crab.style.top = '0px';
    var a = crab.animate([{ transform: 'translate(' + (from.x - p.w / 2) + 'px,' + (from.y - p.h / 2) + 'px)' }, { transform: 'translate(' + (to.x - p.w / 2) + 'px,' + (to.y - p.h / 2) + 'px)' }], { duration: p.ms, easing: 'linear' });
    var legs = cycle(crab, META.crab);
    anims.push(a, legs);
    a.finished.then(function () { crab.hidden = true; legs.cancel(); anims = anims.filter(function (x) { return x !== a && x !== legs; }); scheduleCrab(); }, function () {});
  }
  document.addEventListener('visibilitychange', function () {
    anims.forEach(function (a) { if (document.hidden) a.pause(); else a.play(); });
  });
  var rz = 0;
  addEventListener('resize', function () { cancelAnimationFrame(rz); rz = requestAnimationFrame(function () { if (flag) layoutAccents(); }); });

  function boot() { water(); setTimeout(function () { accents(); }, 300); }   // after the rig canvas and board have laid out
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  window.S8ambient = { AMB: AMB, P4: P4, walk: walk, layout: function () { layoutAccents(); },
    setRM: function () { if (flag) layoutAccents(); waterMotion(); accentMotion(); },
    state: function () { return { flag: !!flag && !flag.hidden, crabOk: !!crab && !!crab._ok, crabShown: !!crab && !crab.hidden, water: !!drift, width: innerWidth }; } };
})();
