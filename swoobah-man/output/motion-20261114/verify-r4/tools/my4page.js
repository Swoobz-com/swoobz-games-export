(function () {
  var M = window.__A4 = {}, lan = [], di = CanvasRenderingContext2D.prototype.drawImage;
  CanvasRenderingContext2D.prototype.drawImage = function () { if (arguments.length === 3 && this.globalCompositeOperation === "lighter") lan.push(Math.round(this.globalAlpha * 1e6) / 1e6); return di.apply(this, arguments); };
  function fnv(u) { var h = 2166136261 >>> 0; for (var i = 0; i < u.length; i++) { h ^= u[i]; h = Math.imul(h, 16777619) >>> 0; } return h; }
  M.px = function () { var c = document.getElementById("screen"), g = c.getContext("2d"), d = g.getImageData(0, 0, c.width, c.height); return fnv(new Uint32Array(d.data.buffer)); };
  M.run = function (fake, script, dot, cell, DT, nF) {
    var P = window.SwoobahXLPlay, S = window.SwoobahXLSfx, rows = [], i, h, c;
    if (S) { Object.keys(S).forEach(function (k) { if (/^play/.test(k) && !S[k].__w) { var o = S[k]; S[k] = function () { M.plays.push([M.frame, k]); return o.apply(this, arguments); }; S[k].__w = 1; } }); }
    M.plays = []; window.requestAnimationFrame = function () { return 0; }; M.vt = 5e6; performance.now = function () { return M.vt; }; P.__setManual(true); window.pinDrift(0);
    P.__resetWalker(); P.__placeAt(cell[0], cell[1]); P.update(DT); P.repaint(); if (S) S.poll(DT);
    var c0 = Object.assign({}, P.cues()); M.plays = []; P.__forceBuster(fake, dot, script);
    for (i = 0; i < nF; i++) {
      M.frame = i; M.vt += DT; lan.length = 0; P.update(DT); P.repaint(); if (S) S.poll(DT);
      h = P.__play().hunter; c = P.cues();
      rows.push({ st: h ? h.stage : "", t: h ? Math.round(h.t * 1000) / 1000 : -1, imp: P.__imp().join(","), cue: Object.keys(c).map(function (k) { return c[k] - c0[k]; }).join(","), lan: lan.join(","), px: M.px() });
    }
    return { rows: rows, plays: M.plays.slice() };
  };
})();
