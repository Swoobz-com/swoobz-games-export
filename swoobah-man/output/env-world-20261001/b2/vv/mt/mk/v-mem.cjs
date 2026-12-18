/* 7b: phone memory. env census MiB for v6 zone1, v7 zone1, v7 zone1+ztest; lazy caches: camera at zone 1, then at ztest, then back. */
const L = require('./vlib.cjs'); const Z = require('./v-mz-lib.cjs');
const held = async (b, arm, v) => { let rel; const g = new Promise(r => rel = r); const base = Z.router(v); const o = await L.open(b, 'phone', '?env=new', arm, { router: async (u, r) => { if (u === 'assets/env-world/zones.json') await g; return base(u, r); }, noEnvWait: true }); await L.settle(o.page, 'phone'); rel(); await L.sleep(6000); await o.page.evaluate(() => window.pinDrift(1234)); await L.sleep(500); return o; };
(async () => { let b; const out = {}; try { await L.startServer(); b = await L.launch();
  const cen = (page) => page.evaluate(() => { const E = window.SwoobahEnvWorld, c = E.census(), v = window.SwoobahBoardXL.view; return { MiB: c.totalMiB, surfaces: c.surfaces, evictions: c.evictions, cacheBuilds: c.cacheBuilds, view: [v.x, v.y, +v.scale.toFixed(4)], zones: (c.zones || []).map(z => z.id + ':' + (z.cacheBuilt ? 'cache' : 'nocache')) }; });
  for (const [n, arm, v] of [['v6_zone1', 'v6', {}], ['v7_zone1', 'v7', {}], ['v7_zone1_ztest', 'v7', { index: Z.INDEX2, man: Z.shifted() }]]) {
    const { page } = await held(b, arm, v); const R = out[n] = { atZone1: await cen(page) };
    if (n === 'v7_zone1_ztest') {
      const cols = await page.evaluate(() => [window.SwoobahBoardXL.MOVE.cols, window.SwoobahBoardXL.MOVE.rows]);
      R.move = cols; R.path = [];
      for (const [px, py] of [[700, 900], [500, 1100], [2100, 400]]) {
        const c = Math.floor(px / 2752 * cols[0]), r = Math.floor(py / 1536 * cols[1]);
        await page.evaluate((c, r) => { window.SwoobahXLPlay.__placeAt(c, r); window.pinDrift(1234); }, c, r); await L.sleep(800); await page.evaluate(() => window.pinDrift(1234)); await L.sleep(800);
        R.path.push(Object.assign({ to: [px, py, c, r] }, await cen(page)));
      }
    }
    console.log(n, JSON.stringify(R)); await page.close();
  }
  L.writeJson('v-mem-phone.json', out);
} finally { if (b) await b.close(); L.stopServer(); } })().catch(e => { console.error(e); process.exit(1); });
