// v3page3.js: V3.run(spec). spec = {arm:'plain'|'wrap', trigger, action, tierState, handlers:'before'|'after'|'afterMicro'}
(function () {
  var V = window.V3, A = V.A, kind = V.kind, ctl = V.ctl, waitFor = V.waitFor;
  var heldN = async function () { return (await ctl('state')).held.length; };
  V.run = async function (spec) {
    var ev = [], probes = [], IT = window.SwoobahImgTier, im = new Image();
    var rec = function (n) { return function (e) { ev.push(n + ':' + (e && e.type) + '@' + kind(im.getAttribute('src')) + (this === im ? '' : '!this') + (e && e.target === im ? '' : '!tgt')); }; };
    var c = { im: im, f1: rec('L1'), g1: rec('E1'), f2: rec('L2'), g2: rec('E2'), probes: probes };
    c.start = function (src) { if (spec.arm === 'plain') im.src = src; else IT.setSrc(im, src); };
    var act = V.ACT[spec.action], trig = spec.trigger, isWarm = trig.indexOf('warm') === 0;
    if (isWarm) trig = trig.slice(4).toLowerCase();
    await ctl('reset'); await ctl('cfg?tier=' + spec.tierState + '&png=ok&hold=0&cc=' + (spec.cc ? 1 : 0));
    var info = {};
    if (isWarm) { var tu = IT.tierUrl(A); await V.warm([A, V.B, V.C].concat(tu ? [tu] : [])); await ctl('reset'); }
    await ctl('cfg?hold=' + ((trig === 'flight' || trig === 'flight2' || trig === 'poll') ? 1 : 0));
    var hs = spec.handlers || 'before';
    if (hs === 'before') { im.onload = c.f1; im.onerror = c.g1; }
    var setH = function () { im.onload = c.f1; im.onerror = c.g1; };
    var fired = false, once = function () { if (fired) return; fired = true; act(c); };
    if (trig === 'dispatch') { im.addEventListener('load', once, true); im.addEventListener('error', once, true); }
    c.start(A);
    info.completeAfterStart = im.complete;
    if (trig === 'dispatchb') { im.addEventListener('load', once, false); im.addEventListener('error', once, false); }
    if (hs === 'after') setH();
    if (hs === 'afterMicro') await Promise.resolve().then(setH);
    if (trig === 'sync') once();
    else if (trig === 'micro') { await Promise.resolve(); once(); }
    else if (trig === 'flight') { await waitFor(async function () { return (await heldN()) >= 1; }, 2000); once(); await ctl('release'); }
    else if (trig === 'flight2') {
      await waitFor(async function () { return (await heldN()) >= 1; }, 2000);
      if (spec.arm === 'wrap') { await ctl('release?only=tier'); await waitFor(async function () { return (await ctl('state')).held.some(function (p) { return p.indexOf('.png') > 0; }); }, 800); }
      once(); await ctl('release');
    }
    else if (trig === 'poll') {
      await waitFor(async function () { return (await heldN()) >= 1; }, 2000);
      ctl(spec.arm === 'wrap' && spec.tierState !== 'ok' ? 'release?only=tier' : 'release');
      var ch = new MessageChannel(), t0 = Date.now(); info.polled = false;
      await new Promise(function (res) {
        ch.port1.onmessage = function () {
          if (im.getAttribute('src') !== null && im.complete && ev.length === 0) { info.polled = true; info.evAtAct = ev.length; once(); res(); return; }
          if (Date.now() - t0 > 1500 || ev.length > 0) { info.polled = false; info.evAtAct = ev.length; once(); res(); return; }
          ch.port2.postMessage(0);
        };
        ch.port2.postMessage(0);
      });
      await ctl('release');
    }
    else if (trig === 'after') { await waitFor(function () { return ev.length > 0; }, 1500); await V.settle(ev, 1500); once(); }
    await V.settle(ev, 3500); await ctl('release'); await V.settle(ev, 2500);
    return V.finish(spec, c, ev, info);
  };
})();
