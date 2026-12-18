// r4leakpage.js (load weight r4): window.LEAK.run(kind, n, tierState) -> n cycles of one kind on fresh elements, then
// blob URLs created vs revoked (window.__urls from v3srv.page.js, counted from the run's start), own onload / onerror /
// removeAttribute left on a settled element, elements still alive after GC (WeakRef only), handler calls.
(function () {
  var V = window.V3, A = V.A, B = V.B, ctl = V.ctl, IT = function () { return window.SwoobahImgTier; };
  var refs = [], left = 0, hadCalls = 0, unsettled = 0;
  var gc = async function () { for (var i = 0; i < 4; i++) { if (window.gc) window.gc(); await V.sleep(30); } };
  var held = async function () { return V.waitFor(async function () { return (await ctl('state')).held.length >= 1; }, 1500); };
  async function onceKind(kind) {
    var im = new Image(), fin = new Promise(function (r) { im.onload = function () { hadCalls++; r('load'); }; im.onerror = function () { hadCalls++; r('error'); }; });
    var wait = function () { return Promise.race([fin, V.sleep(1500)]); };
    if (kind === 'ok' || kind === 'fallback') { IT().setSrc(im, A); await wait(); }
    else if (kind === 'cancelFlight' || kind === 'cancelKeepFlight') {
      await ctl('cfg?hold=1'); IT().setSrc(im, A); await held();
      if (kind === 'cancelFlight') { im.onload = null; im.onerror = null; } im.src = '';
      await ctl('release'); await V.sleep(5);
    }
    else if (kind === 'retarget') { IT().setSrc(im, A); im.src = B; await wait(); }
    else if (kind === 'swap') { IT().setSrc(im, A); var p2 = new Promise(function (r) { im.onload = function () { r(1); }; im.onerror = function () { r(2); }; }); await Promise.race([p2, V.sleep(1500)]); }
    else if (kind === 'double') { IT().setSrc(im, A); IT().setSrc(im, B); await wait(); }
    else if (kind === 'doubleSame') { IT().setSrc(im, A); IT().setSrc(im, A); await wait(); }
    else if (kind === 'doubleFlight') { await ctl('cfg?hold=1'); IT().setSrc(im, A); await held(); IT().setSrc(im, B); await ctl('release'); await wait(); }
    else if (kind === 'doubleAfter') { IT().setSrc(im, A); await wait(); fin = new Promise(function (r) { im.onload = function () { hadCalls++; r(1); }; im.onerror = function () { hadCalls++; r(2); }; }); IT().setSrc(im, B); await wait(); }
    else if (kind === 'removeSync') { IT().setSrc(im, A); im.removeAttribute('src'); await V.sleep(5); }
    else if (kind === 'removeFlight') { await ctl('cfg?hold=1'); IT().setSrc(im, A); await held(); im.removeAttribute('src'); await ctl('release'); await V.sleep(5); }
    else if (kind === 'plainRemoveSync') { im.src = A; im.removeAttribute('src'); await V.sleep(5); }   /* control: a plain element, no wrapper */
    else if (kind === 'plainRemoveAfter') { im.src = A; await wait(); im.removeAttribute('src'); }
    else if (kind === 'removeAfter') { IT().setSrc(im, A); await wait(); im.removeAttribute('src'); }
    var d = Object.getOwnPropertyDescriptor;
    if (d(im, 'onload') || d(im, 'onerror') || d(im, 'removeAttribute')) left++;
    refs.push(new WeakRef(im));
  }
  window.LEAK = {
    run: async function (kind, n, tierState) {
      refs = []; left = 0; hadCalls = 0; await ctl('reset'); await ctl('cfg?hold=0&png=ok&tier=' + (tierState || 'ok'));
      await gc(); var c0 = window.__urls.create, r0 = window.__urls.revoke;
      for (var i = 0; i < n; i++) await onceKind(kind);
      await ctl('release'); await V.sleep(1600); await gc(); await gc();   /* every helper decode in flight has ended */
      var alive = refs.filter(function (r) { return r.deref() !== undefined; }).length;
      return { kind: kind, tier: IT().tier, state: tierState || 'ok', n: n, aliveAfterGc: alive, ownLeft: left, handlerCalls: hadCalls,
        blobCreated: window.__urls.create - c0, blobRevoked: window.__urls.revoke - r0, blobLive: Object.keys(window.__urls.live).length,
        mapped: IT().stats().mapped, fallbacks: IT().stats().fallback.length, warns: window.__warns };
    }
  };
})();
