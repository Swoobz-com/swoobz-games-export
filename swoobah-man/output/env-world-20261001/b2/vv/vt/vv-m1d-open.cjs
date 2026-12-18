/* verotty M1d line 7: the maker's three open items, measured. (1) census after abort; (2) loadJSON double callback; (3) zones.json uncapped. (+ host callback throws) */
const { makeEnv, MAN1 } = require('./vv-m1d-env.cjs'); const { zonesN, ALLHOOKS } = require('./vv-m1d-zones.cjs'); const out = {};
let unh = []; process.on('unhandledRejection', (e) => unh.push(String(e && e.message || e).slice(0, 80)));
(async () => {
  /* (1) census after an abort: sprites fail -> abort; zones keep ready=true */
  { const e = makeEnv({ zones: zonesN(2), fault: { cib: (n, s) => (!s._src && e.root.__where === 'buildSprites') ? 'reject' : 'ok' }, patch: ALLHOOKS }); e.root.__where = ''; const r = await e.run(); const c = e.E.census();
    out.censusAfterAbort = { topReady: c.ready, failed: String(c.failed).slice(0, 60), zonesReady: c.zones.map((z) => z.id + ':' + z.ready), layersListed: c.layers.length, surfaces: c.surfaces.length, cbs: r.cbs };
    // does anything draw after the abort? draw with a recording ctx
    let draws = 0; const NOOP = () => { draws++; }; const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : NOOP), set: (t, k, v) => { t[k] = v; return true; } });
    e.E.drawBack(ctx, 1600, 900, 0); e.E.drawMid(ctx); e.E.drawFront(ctx); out.censusAfterAbort.drawCallsAfterAbort = draws; console.log('(1)', JSON.stringify(out.censusAfterAbort)); }
  /* (2) loadJSON double callback: the zones.json callback throws after zones started; count callbacks of load() and what the zones do */
  { const e = makeEnv({ zones: zonesN(3), patch: ALLHOOKS, fault: { xhrOpenThrow: (u) => u.indexOf('/ztest3/manifest.json') >= 0 } }); e.root.__where = ''; const r = await e.run();
    out.doubleCallback = { cbs: r.cbs, ready: r.ready, failed: String(r.failed).slice(0, 90), zones: r.zones, errs: r.errs.map((x) => x.slice(0, 90)), unh: unh.slice() }; console.log('(2)', JSON.stringify(out.doubleCallback)); }
  /* (3) zones.json uncapped: N entries, all 404 */
  for (const N of [100, 1000, 5000, 20000]) { const idx = JSON.stringify({ zones: Array.from({ length: N }, (_, i) => ({ id: 'z' + i, manifest: 'z' + i + '/manifest.json' })) });
    const e = makeEnv({ zones: [], indexText: idx }); const t0 = Date.now(), m0 = process.memoryUsage().heapUsed; const r = await e.run(80); const dt = Date.now() - t0;
    out['zonesJson' + N] = { cbs: r.cbs, ready: r.ready, failed: String(r.failed).slice(0, 50), ms: dt, heapMB: Math.round((process.memoryUsage().heapUsed - m0) / 1048576), consoleErrors: r.errs.length, xhrs: N + 1 }; console.log('(3) N=' + N, JSON.stringify(out['zonesJson' + N])); }
  require('fs').writeFileSync(__dirname + '/../vv-open.json', JSON.stringify(out, null, 1));
})();
