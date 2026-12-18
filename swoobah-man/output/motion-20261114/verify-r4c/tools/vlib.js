/* verify-r1 / vlib.js : my own instrumentation, injected before the game scripts. READ-ONLY on the game.
 * Records per frame the PAINTED sprite boxes and shadow ellipses of thief / ghosts / warden (transform applied),
 * the logical state, a logic hash, the camera. */
(function () {
  'use strict';
  var V = window.__V = { frames: [], rec: false, ev: [], virt: false, errs: [], rid: 0, rf: 0, settled: null,
                         vsync: false, vstat: { frames: 0, dropped: 0 }, sampleOn: false, lastTs: -1, live: false, hashes: [], perf: false, cbs: [] };
  var realNow = performance.now.bind(performance), vNow = 0;
  performance.now = function () { return V.virt ? vNow : realNow(); };
  V.realNow = realNow;
  V.setVirtual = function (on) { if (on) { vNow = 10000000; V.virt = true; } else V.virt = false; };
  V.advance = function (ms) { vNow += ms; };
  var rawRAF = window.requestAnimationFrame.bind(window), STEP = 1000 / 60, queue = [], qid = 0, G0 = null, gk = 1, hb = false;
  window.requestAnimationFrame = function (cb) { var id = ++qid; queue.push({ id: id, cb: cb, dead: false }); if (!hb) { hb = true; rawRAF(beat); } return id; };
  window.cancelAnimationFrame = function (id) { for (var i = 0; i < queue.length; i++) if (queue[i].id === id) queue[i].dead = true; };
  function fire(ts) {
    var b = queue; queue = [];
    var t0 = realNow();
    for (var i = 0; i < b.length; i++) { if (b[i].dead) continue; try { b[i].cb(ts); } catch (e) { setTimeout(function () { throw e; }, 0); } }
    var t1 = realNow();
    if (V.perf) V.cbs.push([ts, t1 - t0]);
    if (V.sampleOn && ts !== V.lastTs) { V.lastTs = ts; try { if (V.live && V.phase() !== 'settled') V.walkTick(); V.sample(t1 - t0); } catch (e) { V.errs.push('sample ' + e); } }
    return t1;
  }
  V.fire = function (ts) { return fire(ts); };
  function beat(raw) {
    rawRAF(beat);
    if (V.hold) return;   /* synthetic mode: the phone page keeps its own rAF loop alive (M.animating) and that loop calls P.update with REAL dt; hold it so only my fixed-dt loop advances the logic */
    if (!V.vsync) { G0 = null; fire(raw); return; }
    var now = realNow(); if (G0 === null) { G0 = now; gk = 1; }
    var target = G0 + gk * STEP; if (now < target - 5.5) return;
    while (realNow() < target) { }
    var end = fire(target); V.vstat.frames++;
    var next = gk + 1; if (end > G0 + next * STEP) { var k2 = Math.ceil((end - G0) / STEP); V.vstat.dropped += k2 - next; next = k2; }
    gk = next;
  }
  var proto = CanvasRenderingContext2D.prototype, oDraw = proto.drawImage, oEll = proto.ellipse;
  var KEEP = { drawPlayer: 1, drawHunter: 1, drawGhosts: 1, drawGhostS41: 1, drawHunterTunnel: 1 };
  function who() {
    var st = new Error().stack.split('\n'), fn = null, ln = 0;
    for (var i = 1; i < st.length; i++) { var m = /at (?:new )?(\S+) \([^)]*xlplay\.js:(\d+):\d+\)/.exec(st[i]); if (m) { fn = m[1]; ln = +m[2]; break; } }
    return fn && KEEP[fn] ? [fn, ln] : null;
  }
  function nm(img) { if (img && typeof img.src === 'string') { var m = /assets\/(.*)$/.exec(img.src); return m ? m[1] : 'data'; } return 'canvas'; }
  function r2(v) { return Math.round(v * 100) / 100; }
  proto.drawImage = function (img, sx, sy, sw, sh, dx, dy, dw, dh) {
    if (V.rec && arguments.length === 9) {
      try { var w = who(); if (w) { var M = this.getTransform(); var cx = dx + dw / 2, cy = dy + dh / 2;
        V.ev.push({ k: 'img', fn: w[0], ln: w[1], nm: nm(img), sx: sx, sy: sy, rb: [r2(cx), r2(cy)], tf: [r2(M.a), r2(M.d), r2(M.e), r2(M.f)], b: [r2(M.a * cx + M.c * cy + M.e), r2(M.b * cx + M.d * cy + M.f)],
          wh: [r2(dw * Math.hypot(M.a, M.b)), r2(dh * Math.hypot(M.c, M.d))], rot: Math.round(Math.atan2(M.b, M.a) * 1e4) / 1e4, ga: Math.round(this.globalAlpha * 1000) / 1000 }); } } catch (e) { V.errs.push('hook ' + e); }
    }
    return oDraw.apply(this, arguments);
  };
  proto.ellipse = function (x, y, rx, ry) {
    if (V.rec) {
      try { var w = who(); if (w) { var M = this.getTransform();
        V.ev.push({ k: 'ell', fn: w[0], ln: w[1], fs: String(this.fillStyle).slice(0, 24), rb: [r2(x), r2(y)], tf: [r2(M.a), r2(M.d), r2(M.e), r2(M.f)], b: [r2(M.a * x + M.c * y + M.e), r2(M.b * x + M.d * y + M.f)],
          r: [r2(rx * Math.hypot(M.a, M.b)), r2(ry * Math.hypot(M.c, M.d))], ga: Math.round(this.globalAlpha * 1000) / 1000 }); } } catch (e) { V.errs.push('hook ' + e); }
    }
    return oEll.apply(this, arguments);
  };
  function fnv(s) { var h = 0x811c9dc5; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; }
  function f6(v) { return typeof v === 'number' ? v.toFixed(6) : String(v); }
  function obj(x, k) { if (x && typeof x === 'object') return JSON.stringify(x); if (typeof x === 'number' && /Ms$/.test(k || '') && x > -1e8 && V.base !== undefined) { var rb = x - V.base; return rb < -500 ? 'old' : rb.toFixed(3); } return f6(x); }
  /* fields of `play` that the PAINT code writes (sprite facing + walk-art frame/rise memos: xlplay.js playerFacing ~5912, playerPose ~5938); no logic path reads them */
  V.PAINTKEYS = { artFrame: 1, artRise: 1, facing: 1 };
  V.logicStr = function () {
    var P = V.P, pl = P.__play(), s = [], k, i;
    var keys = Object.keys(pl).sort();
    for (i = 0; i < keys.length; i++) {
      k = keys[i]; if (V.PAINTKEYS[k]) continue; var v = pl[k];
      if (v === null || typeof v === 'number' || typeof v === 'boolean' || typeof v === 'string') s.push(k + '=' + obj(v, k));
      else if (Array.isArray(v) && v.length <= 4096 && v.every(function (x) { return typeof x === 'number' || typeof x === 'boolean' || typeof x === 'string' || x === null; })) s.push(k + '=[' + v.map(f6).join(',') + ']');
    }
    try {
      var em = P.eatenMask(), ec = 0, eh = 0x811c9dc5; for (i = 0; i < em.length; i++) { if (em[i]) { ec++; eh = Math.imul(eh ^ i, 16777619) >>> 0; } }
      s.push('eatenMask=' + ec + ':' + eh); s.push('meterBps=' + String(pl.meterBps));
      var rs = P.roundState(); Object.keys(rs).sort().forEach(function (q) { var x = rs[q]; if (typeof x === 'bigint' || typeof x === 'number' || typeof x === 'boolean' || typeof x === 'string') s.push('RS.' + q + '=' + String(x)); });
      s.push('RS.phase=' + rs.phase.kind);
    } catch (e) { s.push('rs-err'); }
    var gs = pl.ghosts || [];
    for (i = 0; i < gs.length; i++) { var g = gs[i]; s.push('G' + i + ':' + Object.keys(g).sort().map(function (q) { return q + '=' + obj(g[q], q); }).join(';')); }
    if (pl.tik) s.push('tik:' + Object.keys(pl.tik).sort().map(function (q) { return q + '=' + obj(pl.tik[q], q); }).join(';'));
    var h = pl.hunter;
    if (h) s.push('H:' + Object.keys(h).sort().filter(function (q) { return q !== '__sealedFake'; }).map(function (q) { return q + '=' + obj(h[q], q); }).join(';'));
    return s.join('|');
  };
  V.install = function () {
    var B = window.SwoobahBoardXL, P = window.SwoobahXLPlay, R = window.SwoobahXLRound;
    V.B = B; V.P = P; V.R = R;
    var odraw = P.draw;
    if (window.__VPERF) { V.pms = []; P.draw = function (ctx) { var t0 = realNow(); try { return odraw.call(P, ctx); } finally { V.pms.push(realNow() - t0); } }; }
    else P.draw = function (ctx) { V.ev.length = 0; V.rec = true; var t0 = realNow(); try { return odraw.call(P, ctx); } finally { V.rec = false; V.paintMs = realNow() - t0; } };
    var COLS = B.MOVE.cols, ROWS = B.MOVE.rows; V.COLS = COLS; V.ROWS = ROWS;
    function sb(n) { var s = new Uint8Array(32); s[31] = n & 255; s[30] = (n >> 8) & 255; return s; }
    var oGRV = crypto.getRandomValues.bind(crypto), nextSeed = null;
    crypto.getRandomValues = function (arr) {
      if (nextSeed !== null && arr.length === 32) { arr.set(sb(nextSeed)); nextSeed = null; return arr; }
      if (arr.length === 8) { arr.fill(0); return arr; }
      return oGRV(arr);
    };
    var DIRS = [['left', -1, 0], ['right', 1, 0], ['up', 0, -1], ['down', 0, 1]];
    function legal(c, r, d) { var nc = c + d[1], nr = r + d[2]; if (nr < 0 || nr >= ROWS) return null; if (nc < 0 || nc >= COLS) { if (!P.TUNNEL_ROWS[nr]) return null; nc = nc < 0 ? COLS - 1 : 0; } return B.isWalkable(nc, nr) ? [nc, nr] : null; }
    function hasP(i, j) { var d = B.pelletAt(i, j); return (d === 'o' || d === 'O') && !P.eatenMask()[j * COLS + i]; }
    function choose(c, r, cur) {
      var opts = [], i, n; for (i = 0; i < DIRS.length; i++) if (legal(c, r, DIRS[i])) opts.push(DIRS[i]); if (!opts.length) return null;
      var fwd = []; for (i = 0; i < opts.length; i++) { if (cur && opts[i][1] === -cur[1] && opts[i][2] === -cur[2]) continue; fwd.push(opts[i]); }
      var pool = fwd.length ? fwd : opts, hungry = []; for (i = 0; i < pool.length; i++) { n = legal(c, r, pool[i]); if (n && hasP(n[0], n[1])) hungry.push(pool[i]); }
      var pick = hungry.length ? hungry : pool, h = ((c * 73856093) ^ (r * 19349663)) >>> 0; return pick[h % pick.length];
    }
    var wc = null, wcell = null;
    /* r4a: window.__VCASH = true -> once the rope is live, BFS to the rope cell and cash out (celebrate coverage) */
    function ropeDir(c, r) {
      var rc = P.ropeCell(); if (!rc || !(P.hud() || {}).ropeLive) return null;
      var key = function (a, b) { return a + ',' + b; }, prev = {}, q = [[c, r]], i, d, n; prev[key(c, r)] = null;
      while (q.length) { var cur = q.shift(); if (cur[0] === rc[0] && cur[1] === rc[1]) { var s = cur, f = null; while (prev[key(s[0], s[1])]) { f = prev[key(s[0], s[1])]; if (f.from[0] === c && f.from[1] === r) return f.d; s = f.from; } return null; }
        for (i = 0; i < DIRS.length; i++) { d = DIRS[i]; n = legal(cur[0], cur[1], d); if (!n) { var nc = cur[0] + d[1], nr = cur[1] + d[2]; if (nc === rc[0] && nr === rc[1]) n = [nc, nr]; } if (!n || prev[key(n[0], n[1])] !== undefined) continue; prev[key(n[0], n[1])] = { from: cur, d: d }; q.push(n); } }
      return null;
    }
    V.walkTick = function () {
      var pl = P.__play(), pc = P.playerCell(), target = pc, cur = null;
      if (window.__VCASH && !pl.hunter) {   // plan from the square he is heading into (as the alive bot does)
        var fr = pl.dir && pl.prog > 0 ? [(pl.col + pl.dir[0] + COLS) % COLS, pl.row + pl.dir[1]] : [pl.col, pl.row], rd = ropeDir(fr[0], fr[1]);
        if (rd) { P.setWant(rd[0]); return; }
      }
      if (pl.dir) { cur = ['x', pl.dir[0], pl.dir[1]]; var n = legal(pc[0], pc[1], cur); if (n) target = n; }
      if (!wcell || target[0] !== wcell[0] || target[1] !== wcell[1] || !pl.dir) {
        wcell = target; var d = choose(target[0], target[1], cur || wc);
        if (d && !(cur && d[1] === -cur[1] && d[2] === -cur[2])) { wc = d; P.setWant(d[0]); }
      }
    };
    V.fresh = async function (n, fakes) {
      var st = P.roundState();
      if (st.phase.kind === 'runup' || st.phase.kind === 'game') R.forfeitRound(st);
      if (st.phase.kind !== 'bet-entry') R.newRound(st);
      st.balanceLamports = R.INITIAL_BALANCE; R.setFakeBusts(st, !!fakes); wc = null; wcell = null; nextSeed = n;
      var ok = await R.commit(st); if (ok !== true) throw new Error('commit refused ' + n); return ok;
    };
    V.phase = function () { return P.roundState().phase.kind; };
    return true;
  };
  V.sample = function (cbMs) {
    var B = V.B, P = V.P, pl = P.__play();
    if (V.rf === 0) V.base = pl.clockMs;
    var hh = fnv(V.logicStr());
    var f = { i: V.rf, clk: Math.round(pl.clockMs * 1000) / 1000, ph: V.phase(), cb: r2(cbMs || 0), pm: r2(V.paintMs || 0), lh: hh, ev: V.ev.slice() };
    f.T = { col: pl.col, row: pl.row, pg: Math.round(pl.prog * 10000) / 10000, dir: pl.dir ? pl.dir[0] + ',' + pl.dir[1] : '', held: pl.hunter ? 1 : 0 };
    f.tik = pl.tik ? { g: pl.tik.ghost, at: Math.round(pl.tik.atMs * 100) / 100, sk: pl.tik.strikeAtMs === null ? null : Math.round(pl.tik.strikeAtMs * 100) / 100 } : null;
    f.hit = pl.hitAtMs; f.cel = pl.celebrateAtMs;   /* r4a */
    f.G = (pl.ghosts || []).map(function (g) { return { col: g.col, row: g.row, pg: Math.round(g.prog * 10000) / 10000, dir: g.dir ? g.dir[0] + ',' + g.dir[1] : '', pd: g.pdir ? 1 : 0, sk: g.strikeAtMs === undefined ? null : g.strikeAtMs }; });
    var h = pl.hunter;
    f.H = h ? { stage: h.stage, t: Math.round(h.t * 100) / 100, col: h.col, row: h.row, wr: h.wrapped ? 1 : 0, scr: h.script, as: h.approachSteps, ams: h.approachMs, ws: h.withdrawSteps } : null;
    var vw = B.view; f.view = [Math.round(vw.x * 1000) / 1000, Math.round(vw.y * 1000) / 1000, Math.round(vw.scale * 10000) / 10000];
    /* r4e: the drawn view at full precision, and the punch this paint used (1 on a build without one) */
    f.vx = [vw.x, vw.y, vw.scale, vw.w, vw.h]; f.im = P.__imp ? P.__imp() : null; f.pu = f.im ? f.im[0] : 1;
    try { f.cu = P.cues ? Object.keys(P.cues()).map(function (k) { return P.cues()[k]; }).join(',') : ''; f.ld = P.lanternDim ? P.lanternDim() : -1; } catch (e) { }
    try { var MS = window.SwoobahXLMobile && window.SwoobahXLMobile.__state(); if (MS && MS.on) { f.cam = [Math.round(MS.camPlate[0] * 100) / 100, Math.round(MS.camPlate[1] * 100) / 100]; f.wc = MS.wantClamped ? [MS.wantClamped[0] ? 1 : 0, MS.wantClamped[1] ? 1 : 0] : null; } } catch (e) { }
    f.sq = P.__cellPx(pl.col, pl.row);
    try {
      f.lpT = P.__pos().map(r2);
      f.lpG = (pl.ghosts || []).map(function (g) { var q = B.cellToScreen(g.col + (g.dir ? g.dir[0] * g.prog : 0), g.row + (g.dir ? g.dir[1] * g.prog : 0)); return [r2(q[0]), r2(q[1])]; });
      if (h) { var hp = P.__hunter(); f.lpH = [r2(hp.x), r2(hp.y)];
        if (hp.wrapped) { f.mo = [B.cellToScreen(0, hp.row), B.cellToScreen(V.COLS - 1, hp.row)].map(function (q) { return [r2(q[0]), r2(q[1])]; }); f.hseg = [hp.col, hp.row, hp.prog]; } }
    } catch (e) { V.errs.push('lp ' + e); }
    try { f.gsq = (pl.ghosts || []).map(function (g) { return P.__cellPx(g.col, g.row); }); if (h) f.hsq = P.__cellPx(h.col, h.row); } catch (e) { }
    V.frames.push(f); V.rf++; V.hashes.push(hh);
    if (f.ph === 'settled' && V.settled === null) V.settled = V.rf;
  };
  V.runSynthetic = async function (seed, dt, cap, tail) {
    var P = V.P; V.rid++; V.rf = 0; V.settled = null; V.hashes = [];
    P.__setManual(!V.loopMode); window.pinDrift(0); V.setVirtual(true); V.live = false; V.sampleOn = false;
    await V.fresh(seed, true);
    V.hold = true;
    if (typeof P.__pinClock === 'function' && window.__VPIN !== false) P.__pinClock(3000);   /* phone page: the play clock offset at round start is wall-time dependent; pin it so two runs share one clock */
    var k, since = 0;
    for (k = 0; k < cap; k++) {
      if (V.phase() !== 'settled') V.walkTick();
      if (window.__VMUT !== undefined && V.rf === window.__VMUT) P.__play().prog += 1e-6;   /* verify-r4c must-fail control */
      if (V.loopMode) { V.advance(dt); V.fire(performance.now()); V.sample(0); }   /* the page's OWN tick, on the virtual 60 Hz clock: update + camera + paint exactly as on a device */
      else { V.advance(dt); P.update(dt); P.repaint(); V.sample(0); }
      if (V.settled !== null && V.rf - V.settled >= tail) break;
      if (P.__play().stalled || ((++since) & 63) === 0) await new Promise(function (r) { setTimeout(r, 0); });
    }
    V.hold = false;
    var oc = null; try { var ph = P.roundState().phase; oc = JSON.stringify(ph.outcome === undefined ? null : ph.outcome, function (k, v) { return typeof v === 'bigint' ? String(v) : v; }); } catch (e) { oc = 'err'; }
    return { rid: V.rid, seed: seed, dt: dt, frames: V.rf, settledAt: V.settled, capped: V.settled === null, phase: V.phase(), oc: oc, banner: P.banner() || '' };
  };
})();
