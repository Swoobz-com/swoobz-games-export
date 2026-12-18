// v4leakB.js: leak kinds part 2 + runner. LEAK.run(kind, n, tierState, arm)
(function () {
  var V = window.V3, A = V.A, B = V.B, ctl = V.ctl, IT = function () { return window.SwoobahImgTier; }, refs, own, calls;
  var K = window.LK;
  K.removeSync = async function (x) { x.st(A); x.RM(); await V.sleep(5); };
  K.removeFlight = async function (x) { await ctl('cfg?hold=1'); x.st(A); await x.held(); x.RM(); await ctl('release'); await V.sleep(5); };
  K.removeAfter = async function (x) { x.st(A); await x.wait(); x.RM(); };
  K.removeThenB = async function (x) { x.st(A); x.RM(); x.st(B); await x.wait(); };
  K.bypassSync = async function (x) { x.st(A); x.BY(); await V.sleep(5); };
  K.bypassFlight = async function (x) { await ctl('cfg?hold=1'); x.st(A); await x.held(); x.BY(); await ctl('release'); await V.sleep(5); };
  K.setAttrFlight = async function (x) { await ctl('cfg?hold=1'); x.st(A); await x.held(); x.im.setAttribute('src', B); await ctl('release'); await x.wait(); };
  K.srcSameSync = async function (x) { x.st(A); x.im.src = A; await x.wait(); };
  K.otherAttr = async function (x) { x.st(A); x.im.setAttribute('alt', 'x'); x.im.removeAttribute('alt'); await x.wait(); };
  var gc = async function () { for (var i = 0; i < 4; i++) { if (window.gc) window.gc(); await V.sleep(30); } };
  async function cycle(kind, arm) {
    var im = new Image(), fin = null, x = { im: im };
    x.arm2 = function () { fin = new Promise(function (r) { im.onload = function () { calls++; r(1); }; im.onerror = function () { calls++; r(2); }; }); };
    x.wait = function () { return Promise.race([fin, V.sleep(1500)]); };
    x.st = function (u) { if (arm === 'plain') im.src = u; else IT().setSrc(im, u); };
    x.RM = function () { im.removeAttribute('src'); }; x.BY = function () { Element.prototype.removeAttribute.call(im, 'src'); };
    x.held = function () { return V.waitFor(async function () { return (await ctl('state')).held.length >= 1; }, 1500); };
    x.arm2(); await K[kind](x);
    var d = Object.getOwnPropertyDescriptor; if (d(im, 'onload') || d(im, 'onerror') || d(im, 'removeAttribute')) own++;
    refs.push(new WeakRef(im));
  }
  window.LEAK = { run: async function (kind, n, st, arm) {
    refs = []; own = 0; calls = 0; await ctl('reset'); await ctl('cfg?hold=0&png=ok&tier=' + (st || 'ok')); await gc();
    var c0 = window.__urls.create, r0 = window.__urls.revoke, m0 = window.__mo.created;
    for (var i = 0; i < n; i++) await cycle(kind, arm);
    await ctl('release'); await V.sleep(1600); await gc(); await gc();
    var alive = refs.filter(function (r) { return r.deref() !== undefined; }).length;
    return { kind: kind, arm: arm, tier: IT().tier, state: st || 'ok', n: n, alive: alive, ownLeft: own, calls: calls, blobCreated: window.__urls.create - c0, blobRevoked: window.__urls.revoke - r0,
      blobLive: Object.keys(window.__urls.live).length, moCreated: window.__mo.created - m0, moLive: window.__mo.live, moLate: window.__mo.late, fallbacks: IT().stats().fallback.length, warns: window.__warns };
  } };
})();
