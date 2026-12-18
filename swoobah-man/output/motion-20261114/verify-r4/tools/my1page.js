/* verify-r4 page-side logic harness (mine). window.__M.run(seed, dt, o). Read-only on the game except P.update/setWant and the optional mutation control. */
(function () {
  var oGRV = crypto.getRandomValues.bind(crypto), nextSeed = null;
  function sb(n) { var s = new Uint8Array(32); s[31] = n & 255; s[30] = (n >> 8) & 255; return s; }
  crypto.getRandomValues = function (a) { if (nextSeed !== null && a.length === 32) { a.set(sb(nextSeed)); nextSeed = null; return a; } if (a.length === 8) { a.fill(0); return a; } return oGRV(a); };
  var M = window.__M = {};
  function h32(s, k) { var h = k >>> 0; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; }
  var SKIP = { artFrame: 1, artRise: 1, facing: 1 };
  function ser(v) { return JSON.stringify(v, function (k, x) { return typeof x === "bigint" ? "b" + x : (typeof x === "number" ? Math.round(x * 1e9) / 1e9 : x); }); }
  M.state = function () {
    var P = window.SwoobahXLPlay, pl = P.__play(), o = {}, ks = Object.keys(pl).sort(), i;
    for (i = 0; i < ks.length; i++) if (!SKIP[ks[i]]) { var x = pl[ks[i]]; if (typeof x !== "function" && !(x && x.byteLength)) o[ks[i]] = x; }
    var rs = P.roundState(), r = {}; Object.keys(rs).sort().forEach(function (q) { var y = rs[q]; if (typeof y !== "function" && !(y && y.byteLength)) r[q] = y; });
    var em = P.eatenMask(), ec = 0, eh = 0; for (i = 0; i < em.length; i++) if (em[i]) { ec++; eh = (eh * 31 + i) >>> 0; }
    return ser(o) + "|" + ser(r) + "|" + ec + ":" + eh;
  };
  var DIRS = [["left", -1, 0], ["right", 1, 0], ["up", 0, -1], ["down", 0, 1]];
  function legal(B, c, r, d) { var nc = c + d[1], nr = r + d[2]; if (nr < 0 || nr >= B.MOVE.rows || nc < 0 || nc >= B.MOVE.cols) return null; return B.isWalkable(nc, nr) ? [nc, nr] : null; }
  function bfs(B, c, r, rc) {
    var prev = {}, q = [[c, r, null]], i, k0 = c * 100 + r; prev[k0] = 1;
    while (q.length) {
      var cur = q.shift(); if (cur[0] === rc[0] && cur[1] === rc[1]) return cur[2];
      for (i = 0; i < 4; i++) { var n = legal(B, cur[0], cur[1], DIRS[i]); if (!n || prev[n[0] * 100 + n[1]]) continue; prev[n[0] * 100 + n[1]] = 1; q.push([n[0], n[1], cur[2] || DIRS[i][0]]); }
    }
    return null;
  }
  function bot(P, B, o, n) {
    var pl = P.__play(), rc = P.ropeCell && P.ropeCell(), pc, d;
    if (o.cash && !pl.hunter && rc && (P.hud() || {}).ropeLive) { pc = P.playerCell(); d = bfs(B, pc[0], pc[1], rc); if (d) { P.setWant(d); return; } }
    o.rng = (Math.imul(o.rng, 1664525) + 1013904223) >>> 0;
    if ((n & 7) === 0) P.setWant(DIRS[o.rng >>> 30][0]);
  }
  M.run = async function (seed, dt, o) {
    var P = window.SwoobahXLPlay, R = window.SwoobahXLRound, B = window.SwoobahBoardXL, st = P.roundState();
    if (o && o.hold) window.requestAnimationFrame = function () { return 0; }; P.__setManual(true); window.pinDrift(0); o = Object.assign({ cap: 12000, tail: 120, fake: true }, o); o.rng = (seed * 2654435761) >>> 0;
    if (st.phase.kind === "runup" || st.phase.kind === "game") R.forfeitRound(st);
    if (st.phase.kind !== "bet-entry") R.newRound(st);
    st.balanceLamports = R.INITIAL_BALANCE; R.setFakeBusts(st, !!o.fake); nextSeed = seed;
    await R.commit(st); if (P.__pinClock) P.__pinClock(3000);
    var hs = [], hs2 = [], n, settledAt = -1, s, h;
    for (n = 0; n < o.cap; n++) {
      bot(P, B, o, n); P.update(dt); P.repaint();
      if (o.mut && n === o.mut) P.__play().prog += 1e-6;
      s = M.state(); hs.push(h32(s, 2166136261)); hs2.push(h32(s, 2463534242));
      if (P.roundState().phase.kind === "settled") { if (settledAt < 0) settledAt = n; if (n - settledAt >= o.tail) break; }
      if ((n & 63) === 63) await new Promise(function (r) { setTimeout(r, 0); });
    }
    h = P.__play().hunter;
    return { hs: hs, hs2: hs2, n: n, settledAt: settledAt, caught: !!(h && h.stage === "caught"), cash: P.__play().celebrateAtMs > -1e8, hstage: h ? h.stage : "" };
  };
})();
