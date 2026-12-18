/* diag/page-lib.js -- READ-ONLY instrumentation injected into the page BEFORE the game scripts run.
 * It changes no game file and no game state: it wraps CanvasRenderingContext2D.drawImage (to read the
 * rect + ink centroid each sprite is actually PAINTED at, attributed by the calling function name taken
 * off the JS stack), wraps requestAnimationFrame (to sample after each real paint) and, after load,
 * wraps SwoobahXLPlay.draw (to bracket one paint). Round driving (walker AI, seeded commit) is lifted
 * from _qa-xl-play.mjs QA_SETUP. */
(function () {
  'use strict';
  var D = window.__D = {
    frames: [], n: 0, rec: false, draws: [], inHook: false, live: false, sampleOn: false,
    virt: false, rid: 0, prev: {}, ids: new WeakMap(), nid: 0, cache: {}, errs: [], paintMs: 0,
    lastSampleReal: 0, lastTs: -1, roundFrames: 0, settledFrame: null
  };
  var realNow = performance.now.bind(performance);
  D.realNow = realNow;
  var vNow = 0;
  performance.now = function () { return D.virt ? vNow : realNow(); };
  D.setVirtual = function (on) { if (on) { vNow = realNow(); D.virt = true; } else D.virt = false; };
  D.advance = function (ms) { vNow += ms; };

  /* rAF wrapper. Headless Chrome delivers rAF unthrottled (~220 Hz, no vsync), which is NOT what a player sees.
   * D.vsync=true therefore emulates a 60 Hz display: one heartbeat on the raw rAF, callbacks are fired only
   * on the 1000/60 ms grid (spin-waited to the grid time), they receive the GRID time as their timestamp
   * (exactly like a vsync'd rAF), and a callback that overruns its slot makes the next grid slot(s) be
   * skipped = a real dropped frame (counted in D.vstat). One sample per delivered frame, after the batch. */
  var rawRAF = window.requestAnimationFrame.bind(window);
  var STEP = 1000 / 60, queue = [], qid = 0, G0 = null, gk = 1, hbOn = false;
  D.vsync = false; D.vstat = { frames: 0, dropped: 0, lateMax: 0 }; D.vinfo = { late: 0, skip: 0 };
  window.requestAnimationFrame = function (cb) {
    var id = ++qid; queue.push({ id: id, cb: cb, dead: false });
    if (!hbOn) { hbOn = true; rawRAF(heartbeat); }
    return id;
  };
  window.cancelAnimationFrame = function (id) { for (var i = 0; i < queue.length; i++) if (queue[i].id === id) queue[i].dead = true; };
  function fireBatch(ts) {
    var batch = queue; queue = [];
    var t0 = realNow();
    for (var i = 0; i < batch.length; i++) {
      if (batch[i].dead) continue;
      try { batch[i].cb(ts); } catch (e) { (function (e) { setTimeout(function () { throw e; }, 0); })(e); }
    }
    var t1 = realNow();
    if (D.sampleOn && ts !== D.lastTs) { D.lastTs = ts; try { D.sample(ts, t1 - t0); } catch (e) { D.errs.push('sample: ' + e); } }
    return t1;
  }
  function heartbeat(rawTs) {
    rawRAF(heartbeat);
    if (!D.vsync) { G0 = null; fireBatch(rawTs); return; }
    var now = realNow();
    if (G0 === null) { G0 = now; gk = 1; }
    var target = G0 + gk * STEP;
    if (now < target - 5.5) return;
    while (realNow() < target) { /* spin to the grid time */ }
    var late = realNow() - target;
    D.vinfo = { late: late, skip: 0 };
    var end = fireBatch(target);
    D.vstat.frames++; if (late > D.vstat.lateMax) D.vstat.lateMax = late;
    var next = gk + 1;
    if (end > G0 + next * STEP) { var k2 = Math.ceil((end - G0) / STEP); D.vstat.dropped += k2 - next; next = k2; }
    gk = next;
  }

  /* drawImage hook */
  var proto = CanvasRenderingContext2D.prototype, origDraw = proto.drawImage;
  var cc = document.createElement('canvas'), cctx = cc.getContext('2d', { willReadFrequently: true });
  function imgName(img) {
    if (img && typeof img.src === 'string' && img.src.indexOf('data:') !== 0) { var m = /assets\/(.*)$/.exec(img.src); return m ? m[1] : 'img'; }
    if (img && typeof img.src === 'string') return 'data';
    return 'canvas';
  }
  function centroidOf(img, sx, sy, sw, sh) {
    var id = D.ids.get(img);
    if (!id) { id = ++D.nid; D.ids.set(img, id); }
    var key = id + ':' + sx + ':' + sy + ':' + sw + ':' + sh;
    var c = D.cache[key];
    if (c) return c;
    D.inHook = true;
    try {
      cc.width = sw; cc.height = sh;
      origDraw.call(cctx, img, sx, sy, sw, sh, 0, 0, sw, sh);
      var d = cctx.getImageData(0, 0, sw, sh).data, sa = 0, sxw = 0, syw = 0, minx = 1e9, maxx = -1, miny = 1e9, maxy = -1;
      for (var y = 0; y < sh; y++) for (var x = 0; x < sw; x++) {
        var a = d[(y * sw + x) * 4 + 3];
        if (a) { sa += a; sxw += a * (x + 0.5); syw += a * (y + 0.5); }
        if (a > 40) { if (x < minx) minx = x; if (x > maxx) maxx = x; if (y < miny) miny = y; if (y > maxy) maxy = y; }
      }
      c = sa > 0 ? { cx: sxw / sa, cy: syw / sa, minx: minx, maxx: maxx + 1, miny: miny, maxy: maxy + 1, cov: sa / 255 / (sw * sh) }
                 : { cx: sw / 2, cy: sh / 2, minx: 0, maxx: sw, miny: 0, maxy: sh, cov: 0 };
    } finally { D.inHook = false; }
    D.cache[key] = c;
    return c;
  }
  var KEEP = { drawPlayer: 1, drawHunter: 1, drawGhosts: 1, drawGhostS41: 1 };
  proto.drawImage = function (img, sx, sy, sw, sh, dx, dy, dw, dh) {
    if (D.rec && !D.inHook && arguments.length === 9) {
      try {
        var st = new Error().stack.split('\n'), fn = null, line = 0;
        for (var i = 1; i < st.length; i++) {
          var m = /at (?:new )?(\S+) \([^)]*xlplay\.js:(\d+):\d+\)/.exec(st[i]);
          if (m) { fn = m[1]; line = +m[2]; break; }
        }
        if (fn && KEEP[fn]) {
          var c = centroidOf(img, sx, sy, sw, sh), M = this.getTransform();
          var T = function (x, y) { return [M.a * x + M.c * y + M.e, M.b * x + M.d * y + M.f]; };
          var cen = T(dx + c.cx / sw * dw, dy + c.cy / sh * dh);
          var box = T(dx + dw / 2, dy + dh / 2);
          var feet = T(dx + (c.minx + c.maxx) / 2 / sw * dw, dy + c.maxy / sh * dh);
          var top = T(dx + (c.minx + c.maxx) / 2 / sw * dw, dy + c.miny / sh * dh);
          D.draws.push({ fn: fn, line: line, nm: imgName(img), sx: sx, sy: sy, sw: sw, sh: sh,
                         d: [dx, dy, dw, dh], cen: cen, box: box, feet: feet, top: top,
                         M: [M.a, M.b, M.c, M.d], ga: this.globalAlpha });
        }
      } catch (e) { D.errs.push('hook: ' + e); }
    }
    return origDraw.apply(this, arguments);
  };

  /* geometry helpers */
  function inv(B, x, y, gx, gy) {
    for (var it = 0; it < 8; it++) {
      var f = B.moveToCanvas(gx, gy), ex = f[0] - x, ey = f[1] - y;
      if (Math.abs(ex) + Math.abs(ey) < 0.01) break;
      var h = 0.02, fx = B.moveToCanvas(gx + h, gy), fy = B.moveToCanvas(gx, gy + h);
      var a = (fx[0] - f[0]) / h, c = (fy[0] - f[0]) / h, b = (fx[1] - f[1]) / h, d = (fy[1] - f[1]) / h;
      var det = a * d - b * c; if (!det) break;
      gx -= (d * ex - c * ey) / det; gy -= (-b * ex + a * ey) / det;
    }
    return [gx - 0.5, gy - 0.5];
  }
  function r2(v) { return Math.round(v * 100) / 100; }
  function r3(v) { return Math.round(v * 1000) / 1000; }
  function rr(a) { return a ? a.map(r2) : null; }

  /* install (after load): draw wrapper, seeded RNG door, walker AI */
  D.install = function () {
    var B = window.SwoobahBoardXL, P = window.SwoobahXLPlay, R = window.SwoobahXLRound;
    D.B = B; D.P = P; D.R = R;
    var odraw = P.draw;
    P.draw = function (ctx) {
      D.draws.length = 0; D.rec = true; var t0 = realNow();
      try { return odraw.call(P, ctx); } finally { D.rec = false; D.paintMs = realNow() - t0; }
    };
    var COLS = B.MOVE.cols, ROWS = B.MOVE.rows;
    D.COLS = COLS; D.ROWS = ROWS;
    function seedBytes(n) { var s = new Uint8Array(32); s[31] = n & 255; s[30] = (n >> 8) & 255; return s; }
    var origGRV = crypto.getRandomValues.bind(crypto), nextSeed = null;
    crypto.getRandomValues = function (arr) {
      if (nextSeed !== null && arr.length === 32) { arr.set(seedBytes(nextSeed)); nextSeed = null; return arr; }
      if (arr.length === 8) { arr.fill(0); return arr; }
      return origGRV(arr);
    };
    var DIRS = [['left', -1, 0], ['right', 1, 0], ['up', 0, -1], ['down', 0, 1]];
    function legal(c, r, d) {
      var nc = c + d[1], nr = r + d[2];
      if (nr < 0 || nr >= ROWS) return null;
      if (nc < 0 || nc >= COLS) { if (!P.TUNNEL_ROWS[nr]) return null; nc = nc < 0 ? COLS - 1 : 0; }
      return B.isWalkable(nc, nr) ? [nc, nr] : null;
    }
    function hasPellet(i, j) { var d = B.pelletAt(i, j); return (d === 'o' || d === 'O') && !P.eatenMask()[j * COLS + i]; }
    function chooseDir(c, r, cur) {
      var opts = [], i, n;
      for (i = 0; i < DIRS.length; i++) if (legal(c, r, DIRS[i])) opts.push(DIRS[i]);
      if (!opts.length) return null;
      var fwd = [];
      for (i = 0; i < opts.length; i++) { if (cur && opts[i][1] === -cur[1] && opts[i][2] === -cur[2]) continue; fwd.push(opts[i]); }
      var pool = fwd.length ? fwd : opts, hungry = [];
      for (i = 0; i < pool.length; i++) { n = legal(c, r, pool[i]); if (n && hasPellet(n[0], n[1])) hungry.push(pool[i]); }
      var pick = hungry.length ? hungry : pool, h = ((c * 73856093) ^ (r * 19349663)) >>> 0;
      return pick[h % pick.length];
    }
    var walkCur = null, walkCell = null;
    D.walkReset = function () { walkCur = null; walkCell = null; };
    D.walkTick = function () {
      var pl = P.__play(), pc = P.playerCell(), target = pc, cur = null;
      if (pl.dir) { cur = ['x', pl.dir[0], pl.dir[1]]; var n = legal(pc[0], pc[1], cur); if (n) target = n; }
      if (!walkCell || target[0] !== walkCell[0] || target[1] !== walkCell[1] || !pl.dir) {
        walkCell = target;
        var d = chooseDir(target[0], target[1], cur || walkCur);
        if (d && !(cur && d[1] === -cur[1] && d[2] === -cur[2])) { walkCur = d; P.setWant(d[0]); }
      }
    };
    D.fresh = async function (n, fakes) {
      var st = P.roundState();
      if (st.phase.kind === 'runup' || st.phase.kind === 'game') R.forfeitRound(st);
      if (st.phase.kind !== 'bet-entry') R.newRound(st);
      st.balanceLamports = R.INITIAL_BALANCE;
      R.setFakeBusts(st, !!fakes);
      D.walkReset();
      nextSeed = n;
      var ok = await R.commit(st);
      if (ok !== true) throw new Error('commit refused on seed ' + n);
      return ok;
    };
    D.phase = function () { return P.roundState().phase.kind; };
    D.inv = function (x, y, gx, gy) { return inv(B, x, y, gx, gy); };
    return true;
  };

  /* the per-frame sample */
  var COLN = ['cyan', 'violet', 'pink', 'white'];
  D.sample = function (ts, cbMs) {
    var B = D.B, P = D.P, pl = P.__play(), COLS_ = D.COLS;
    D.lastSampleReal = realNow();
    var T = null, H = null, G = [null, null, null, null], i;
    for (i = 0; i < D.draws.length; i++) {
      var e = D.draws[i];
      if (e.fn === 'drawPlayer') { if (!T) T = e; }
      else if (e.fn === 'drawHunter') { if (!H) H = e; }
      else if (e.fn === 'drawGhosts') {
        for (var c = 0; c < 4; c++) if (e.nm.indexOf(COLN[c]) >= 0 && !G[c]) G[c] = e;
      }
    }
    function dr(e) {
      return e ? { ln: e.line, nm: e.nm.replace(/^ghosts-small\//,'gs/').replace(/^ghost-clips\//,'gc/'), s: [e.sx, e.sy, e.sw, e.sh], cen: rr(e.cen), box: rr(e.box), feet: rr(e.feet), ga: r3(e.ga) } : null;
    }
    function track(name, A, guess) {
      var W = D.inv(A[0], A[1], guess[0] + 0.5, guess[1] + 0.5), pv = D.prev[name], o = { A: rr(A), W: [r3(W[0]), r3(W[1])] };
      if (pv) {
        var s = B.moveToCanvas(pv.W[0] + 0.5, pv.W[1] + 0.5);
        o.cam = [r2(s[0] - pv.A[0]), r2(s[1] - pv.A[1])];   /* how far the CAMERA moved last frame's ground point */
      }
      D.prev[name] = { A: A.slice(), W: W };
      return o;
    }
    var f = { i: D.n++, ts: r3(ts), late: r2(D.vinfo.late), clk: r3(pl.clockMs), cb: r2(cbMs || 0), pm: r2(D.paintMs), rid: D.rid, ph: P.roundState().phase.kind, rf: D.roundFrames };
    var pos = P.__pos(), pose = P.__playerPose();
    var tg = [pl.col + (pl.dir ? pl.dir[0] * pl.prog : 0), pl.row + (pl.dir ? pl.dir[1] * pl.prog : 0)];
    f.T = track('T', pos, tg);
    f.T.col = pl.col; f.T.row = pl.row; f.T.pg = r3(pl.prog); f.T.dir = pl.dir ? pl.dir[0] + ',' + pl.dir[1] : '';
    f.T.wc = r3(pl.walkCells); f.T.fr = pose.frame; f.T.mv = pose.moving ? 1 : 0; f.T.held = pl.hunter ? 1 : 0; f.T.st = pl.stalled ? 1 : 0;
    f.T.sq = r2(P.__cellPx(pl.col, pl.row));
    f.T.dw = dr(T);
    f.tik = pl.tik ? { g: pl.tik.ghost, at: r2(pl.tik.atMs), sk: pl.tik.strikeAtMs === null ? null : r2(pl.tik.strikeAtMs) } : null;
    f.G = [];
    var gs = pl.ghosts || [];
    for (i = 0; i < gs.length; i++) {
      var g = gs[i], sc = P.__ghostScreen(i), cl = P.__ghostClip(i);
      var logical = [g.col + (g.dir ? g.dir[0] * g.prog : 0), g.row + (g.dir ? g.dir[1] * g.prog : 0)];
      var o = track('G' + i, [sc.x, sc.y], sc.strike ? tg : logical);
      o.col = g.col; o.row = g.row; o.pg = r3(g.prog); o.dir = g.dir ? g.dir[0] + ',' + g.dir[1] : ''; o.step = g.step;
      o.face = sc.dir; o.ch = sc.chasing ? 1 : 0; o.stk = sc.strike ? 1 : 0; o.lift = r3(sc.lift); o.gr = r3(sc.ground); o.sq = r2(sc.sq);
      o.lean = r3(sc.lean || 0); o.sxs = r3(sc.stretchX || 1); o.sys = r3(sc.stretchY || 1); o.sqz = r3(sc.squash || 0);
      o.clip = cl ? cl.clip + '#' + cl.frame : '';
      o.dw = dr(G[i]);
      f.G.push(o);
    }
    try { var MS = window.SwoobahXLMobile && window.SwoobahXLMobile.__state(); if (MS && MS.on) f.wc = MS.wantClamped ? [MS.wantClamped[0] ? 1 : 0, MS.wantClamped[1] ? 1 : 0] : null; } catch (e) {}
    var hh = pl.hunter ? P.__hunter() : null;
    if (hh) {
      var hg = hh.wrapped ? [hh.col, hh.row] : [hh.col + (hh.next ? (hh.next[0] - hh.col) * hh.prog : 0), hh.row + (hh.next ? (hh.next[1] - hh.row) * hh.prog : 0)];
      var ho = track('H', [hh.x, hh.y], hg);
      ho.stage = hh.stage; ho.t = r2(hh.t); ho.col = hh.col; ho.row = hh.row; ho.next = hh.next ? hh.next[0] + ',' + hh.next[1] : '';
      ho.pg = r3(hh.prog); ho.wr = hh.wrapped ? 1 : 0; ho.sc = hh.script; ho.as = hh.approachSteps; ho.as2 = hh.approachSteps2; ho.ws = hh.withdrawSteps;
      ho.dot = hh.dot; ho.face = P.__hunterFacing(); var hc = P.__hunterClip(); ho.clip = hc ? hc.clip + '#' + hc.frame : '';
      ho.loom = r3(P.__hunterLoom()); ho.tgt = hh.target; ho.spawn = hh.spawn;
      ho.sq = r2(P.__cellPx(hh.col, hh.row));
      ho.dw = dr(H);
      if (hh.wrapped) {   /* r1: every warden copy drawn this frame + both mouth squares (tunnel check) */
        ho.hb = []; for (var q = 0; q < D.draws.length; q++) if (D.draws[q].fn === 'drawHunter') ho.hb.push(rr(D.draws[q].box));
        ho.mo = [rr(B.cellToScreen(0, hh.row)), rr(B.cellToScreen(COLS_ - 1, hh.row))];
      }
      f.H = ho;
    } else { delete D.prev.H; f.H = null; }
    D.frames.push(f);
    D.roundFrames++;
    if (f.ph === 'settled' && D.settledFrame === null) D.settledFrame = D.roundFrames;
    if (D.stripCb) D.stripCb(f);
    if (D.live && D.phase() !== 'settled') D.walkTick();
  };

  /* synthetic driver: fixed dt, virtual clock, one synchronous paint per step */
  D.runSynthetic = async function (seed, dt, capFrames, tail, stopAt) {
    var P = D.P;
    D.rid++; D.prev = {}; D.roundFrames = 0; D.settledFrame = null;
    P.__setManual(true); window.pinDrift(0); D.setVirtual(true);
    D.live = false; D.sampleOn = false;
    await D.fresh(seed, true);
    var k, sinceYield = 0;
    for (k = 0; k < capFrames; k++) {
      if (D.phase() !== 'settled') D.walkTick();
      D.advance(dt);
      P.update(dt);
      P.repaint();
      D.sample(D.realNow(), 0);
      if (stopAt !== undefined && stopAt !== null && D.roundFrames >= stopAt) break;
      if (D.settledFrame !== null && D.roundFrames - D.settledFrame >= tail) break;
      if (P.__play().stalled || ((++sinceYield) & 63) === 0) await new Promise(function (r) { setTimeout(r, 0); });
    }
    return { rid: D.rid, seed: seed, dt: dt, frames: D.roundFrames, settledAt: D.settledFrame, capped: D.settledFrame === null, phase: D.phase() };
  };

  /* fast logic-only run (no paint, no sample) for seed exploration */
  D.runLogic = async function (seed, dt, capFrames) {
    var P = D.P;
    D.rid++; D.prev = {};
    P.__setManual(true); window.pinDrift(0);
    await D.fresh(seed, true);
    var ev = { seed: seed, busters: 0, scriptB: 0, tiks: 0, frames: 0, endKind: 'cap' }, lastTik = 0, hSeen = null, k;
    for (k = 0; k < capFrames; k++) {
      if (D.phase() !== 'settled') D.walkTick();
      P.update(dt);
      var pl = P.__play();
      if (pl.tikCount !== lastTik) { ev.tiks++; lastTik = pl.tikCount; }
      if (pl.hunter && hSeen !== pl.hunter) { hSeen = pl.hunter; ev.busters++; if (pl.hunter.script === 'B') ev.scriptB++; ev.lastStage = ''; }
      ev.frames = k + 1;
      if (D.phase() === 'settled') { ev.endKind = pl.hunter ? 'bust-' + pl.hunter.stage : 'settled-nohunter'; if (!pl.hunter || pl.hunter.stage === 'caught') break; }
      if (pl.stalled || (k & 63) === 0) await new Promise(function (r) { setTimeout(r, 0); });
    }
    ev.phase = D.phase();
    return ev;
  };
})();
