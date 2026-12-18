/* in-page: replay a seed on the virtual clock, capture crops at chosen frame indices (same stepping as V.runSynthetic) */
window.__V.runStrip = async function (seed, dt, specs) {
  var V = window.__V, P = V.P, B = V.B;
  V.rid++; V.rf = 0; V.settled = null; V.hashes = [];
  P.__setManual(true); window.pinDrift(0); V.setVirtual(true); V.live = false; V.sampleOn = false;
  await V.fresh(seed, true);
  var cv = document.getElementById('screen'), c2 = document.createElement('canvas'), x2 = c2.getContext('2d');
  var out = specs.map(function () { return []; }), cen = specs.map(function () { return null; });
  var maxk = Math.max.apply(null, specs.map(function (s) { return s.k1; })), since = 0, k;
  function logicG(i) { var g = P.__play().ghosts[i]; var q = B.cellToScreen(g.col + (g.dir ? g.dir[0] * g.prog : 0), g.row + (g.dir ? g.dir[1] * g.prog : 0)); return [q[0], q[1]]; }
  function target(f) {
    if (f === 'T') return P.__pos();
    if (f === 'H') { var hp = P.__hunter(); return hp ? [hp.x, hp.y] : P.__pos(); }
    if (f.charAt(0) === 'G') return logicG(+f.charAt(1));
    if (f.charAt(0) === 'M') { var a = logicG(+f.charAt(1)), b = P.__pos(); return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; }
    return P.__pos();
  }
  for (k = 0; k <= maxk; k++) {
    if (V.phase() !== 'settled') V.walkTick();
    V.advance(dt); P.update(dt); P.repaint(); V.sample(0);
    specs.forEach(function (s, j) {
      if (k < s.k0 || k > s.k1) return;
      if (!cen[j] || s.track) { var t = target(s.follow || 'T'); cen[j] = [Math.round(t[0] + (s.dx || 0)), Math.round(t[1] + (s.dy || 0))]; }
      var w = s.w, h = s.h, sc = s.sc || 1, x = Math.max(0, Math.min(cv.width - w, cen[j][0] - w / 2)), y = Math.max(0, Math.min(cv.height - h, cen[j][1] - h / 2));
      c2.width = Math.round(w * sc); c2.height = Math.round(h * sc);
      x2.imageSmoothingEnabled = false; x2.drawImage(cv, x, y, w, h, 0, 0, c2.width, c2.height);
      var f = V.frames[V.frames.length - 1];
      out[j].push({ k: k, clk: f.clk, ph: f.ph, url: c2.toDataURL('image/png'), tik: f.tik, H: f.H ? { stage: f.H.stage, t: f.H.t } : null });
    });
    if (P.__play().stalled || ((++since) & 63) === 0) await new Promise(function (r) { setTimeout(r, 0); });
    if (V.frames.length > 5000) V.frames.length = 0;
  }
  return out;
};
