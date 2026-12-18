// v3leakpage.js: window.LEAK.cycle(kind, n) -> runs n load/cancel cycles, returns stats. Keeps only WeakRefs.
(function () {
  var V = window.V3, A = V.A, B = V.B, ctl = V.ctl, IT = function () { return window.SwoobahImgTier; };
  var refs = [], accessorsLeft = 0, cyc = 0, hadCalls = 0;
  var gc = async function () { for (var i = 0; i < 4; i++) { if (window.gc) window.gc(); await V.sleep(30); } };
  async function onceKind(kind, tierState) {
    var im = new Image(), done = false, fin = new Promise(function (r) { im.onload = function () { hadCalls++; done = true; r('load'); }; im.onerror = function () { hadCalls++; done = true; r('error'); }; });
    if (kind === 'plain') { im.src = A; await Promise.race([fin, V.sleep(1500)]); }
    else if (kind === 'ok' || kind === 'fallback') { IT().setSrc(im, A); await Promise.race([fin, V.sleep(1500)]); }
    else if (kind === 'cancelFlight' || kind === 'cancelKeepFlight') {
      await ctl('cfg?hold=1'); IT().setSrc(im, A);
      await V.waitFor(async function () { return (await ctl('state')).held.length >= 1; }, 1500);
      if (kind === 'cancelFlight') { im.onload = null; im.onerror = null; } im.src = '';
      await ctl('release'); await V.sleep(5);
    }
    else if (kind === 'retarget') { IT().setSrc(im, A); im.src = B; await Promise.race([fin, V.sleep(1500)]); }
    else if (kind === 'swap') { IT().setSrc(im, A); var p2 = new Promise(function (r) { im.onload = function () { r(1); }; im.onerror = function () { r(2); }; }); await Promise.race([p2, V.sleep(1500)]); }
    else if (kind === 'double') { IT().setSrc(im, A); IT().setSrc(im, B); await Promise.race([fin, V.sleep(1500)]); }
    if (Object.getOwnPropertyDescriptor(im, 'onload') || Object.getOwnPropertyDescriptor(im, 'onerror')) accessorsLeft++;
    refs.push(new WeakRef(im)); cyc++;
  }
  window.LEAK = {
    run: async function (kind, n, tierState) {
      refs = []; accessorsLeft = 0; cyc = 0; hadCalls = 0; await ctl('reset'); await ctl('cfg?hold=0&png=ok&tier=' + (tierState || 'ok'));
      await gc(); var h0 = performance.memory.usedJSHeapSize, u0 = window.__urls.create;
      for (var i = 0; i < n; i++) await onceKind(kind, tierState);
      await ctl('release'); await V.sleep(300); await gc(); await gc();
      var alive = refs.filter(function (r) { return r.deref() !== undefined; }).length;
      return { kind: kind, tier: window.SwoobahImgTier.tier, state: tierState || 'ok', n: n, cycles: cyc, aliveAfterGc: alive, accessorsLeft: accessorsLeft, handlerCalls: hadCalls,
        heapDeltaKB: Math.round((performance.memory.usedJSHeapSize - h0) / 1024), blobCreated: window.__urls.create - u0, blobRevoked: window.__urls.revoke, blobLive: Object.keys(window.__urls.live).length, stats: IT().stats().mapped };
    }
  };
})();
