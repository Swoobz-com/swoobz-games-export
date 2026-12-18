// v3page2.js: actions + helpers for V3.run
(function () {
  var V = window.V3, A = V.A, B = V.B, C = V.C, ctl = V.ctl, sleep = V.sleep;
  V.ACT = {
    none: function () {},
    cancelNull: function (c) { c.im.onload = null; c.im.onerror = null; c.im.src = ''; },
    cancelKeep: function (c) { c.im.src = ''; },
    retargetB: function (c) { c.im.src = B; },
    retargetC: function (c) { c.im.src = C; },
    retargetA: function (c) { c.im.src = A; },
    swapBoth: function (c) { c.im.onload = c.f2; c.im.onerror = c.g2; },
    swapLoad: function (c) { c.im.onload = c.f2; },
    nullLoad: function (c) { c.im.onload = null; },
    nullErr: function (c) { c.im.onerror = null; },
    readback: function (c) { c.probes.push('rb:' + (c.im.onload === c.f1) + ',' + (c.im.onerror === c.g1)); },
    removeAttr: function (c) { c.im.removeAttribute('src'); },
    removeThenB: function (c) { c.im.removeAttribute('src'); c.im.src = B; },
    removeThenReuse: function (c) { c.im.removeAttribute('src'); c.im.onload = c.f2; c.im.onerror = c.g2; c.im.src = B; },
    doubleSameA: function (c) { c.start(A); },
    doubleB: function (c) { c.start(B); },
    cancelThenB: function (c) { var i = c.im; i.onload = null; i.onerror = null; i.src = ''; i.onload = c.f2; i.onerror = c.g2; i.src = B; },
    swapRetargetB: function (c) { c.im.onload = c.f2; c.im.onerror = c.g2; c.im.src = B; }
  };
  V.warm = async function (urls) {
    for (var i = 0; i < urls.length; i++) await new Promise(function (res) { var w = new Image(); w.onload = w.onerror = function () { res(); }; w.src = urls[i]; });
  };
  V.settle = async function (ev, ms) {
    var last = -1, quiet = 0, t = Date.now();
    while (Date.now() - t < (ms || 3000)) {
      var st = await ctl('state');
      var pend = st.held.length + st.log.filter(function (r) { return r.path.indexOf('/assets/pellets/') === 0 && r.status === 0 && r.closed === null; }).length;
      if (ev.length === last && pend === 0) quiet++; else quiet = 0;
      last = ev.length; if (quiet >= 6) return true; await sleep(50);
    }
    return false;
  };
})();
