/* B2 run 3 (F1, acceptance 2): the slow phone of run 2 (phone viewport, CDP CPU 4x + Slow 4G: 562.5 ms, 180000 B/s down, 84375 B/s up), both zones healthy, the SHIPPED window (no patch).
 * Based on run2/tools/mk/g6-measure.cjs part "throttle". Waits until census().settled (or failed); records per zone ready / joinMs / failed / the watchdog's own longest gap between two progress
 * events of that zone (census wd.maxGapMs, real clock) and the env resource timings. usage: K=<loads> node r3-throttle.cjs -> ../r3-throttle.json */
const fs = require('fs'), path = require('path'); const L = require('./vlib.cjs');
(async () => {
  let b; const out = { cond: { cpu: 4, latencyMs: 562.5, down: 180000, up: 84375 }, loads: [] }; const K = +(process.env.K || 1);
  try {
    await L.startServer(); b = await L.launch();
    for (let k = 0; k < K; k++) {
      const pre = async (page) => { page.setDefaultNavigationTimeout(0); page.setDefaultTimeout(0); const c = await page.target().createCDPSession(); await c.send('Network.enable'); await c.send('Network.emulateNetworkConditions', { offline: false, latency: 562.5, downloadThroughput: 180000, uploadThroughput: 84375 }); await c.send('Emulation.setCPUThrottlingRate', { rate: 4 }); };
      const t0 = Date.now(); const { page, errs, reqs } = await L.open(b, 'phone', '?env=new', 'v7', { preGoto: pre, early: true });
      await page.waitForFunction('window.SwoobahEnvWorld && (function(){var c=window.SwoobahEnvWorld.census();return (c.ready && c.settled) || !!c.failed;})()', { timeout: 560000, polling: 2000 });
      const r = await page.evaluate(() => { const c = window.SwoobahEnvWorld.census();
        return { ready: c.ready, failed: c.failed, settled: c.settled, loadMs: c.loadMs, settleMs: c.settleMs, inflight: c.inflight, notes: c.notes.filter((n) => /dropped|not loaded|timed out/.test(n)),
          zones: c.zones.map((z) => ({ id: z.id, ready: z.ready, joinMs: z.joinMs, failed: z.failed, wd: z.wd })),
          res: performance.getEntriesByType('resource').filter((e) => /env-world|board-plate/.test(e.name)).map((e) => [e.name.replace(/^.*?(assets\/env-world\/|characterpacman\/)/, ''), +e.startTime.toFixed(0), +e.responseEnd.toFixed(0)]), nRes: performance.getEntriesByType('resource').length }; });
      const zoneRes = {}; r.res.forEach(([n, s, e]) => { const m = /^(zone\d)\//.exec(n); if (m) (zoneRes[m[1]] = zoneRes[m[1]] || []).push(e); });
      r.resGapByZone = Object.keys(zoneRes).reduce((o, z) => { const e = zoneRes[z].sort((a, b2) => a - b2); let g = 0; for (let i = 1; i < e.length; i++) g = Math.max(g, e[i] - e[i - 1]); o[z] = { n: e.length, maxGapBetweenResourceEndsMs: Math.round(g), lastEndMs: e[e.length - 1] }; return o; }, {});
      out.loads.push(Object.assign(r, { wallMs: Date.now() - t0, nReq: reqs.length, errs: errs.filter((e) => !/favicon|Failed to load resource/.test(e)) }));
      console.log('throttle', k, JSON.stringify(Object.assign({}, r, { res: r.res.length })).slice(0, 900)); await page.close();
    }
    fs.writeFileSync(path.join(L.VV, 'r3-throttle.json'), JSON.stringify(out, null, 1));
  } finally { if (b) await b.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
