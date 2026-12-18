/* B2 smoke: ?env=new desktop, census per zone, errors, a crop of zone 2 (rest + mid-motion) and of ST1. Port 5485. */
const L = require('../vt/mk/vlib.cjs'); const fs = require('fs');
(async () => {
  let browser; const out = {};
  try {
    await L.startServer(); browser = await L.launch();
    const { page, errs } = await L.open(browser, 'desktop', '?env=new', null); await L.settle(page, 'desktop');
    out.census = await page.evaluate(() => { const c = window.SwoobahEnvWorld.census(); return { ready: c.ready, failed: c.failed, notes: c.notes, MiB: c.totalMiB, planner: c.planner, zones: c.zones.map(z => ({ id: z.id, ready: z.ready, failed: z.failed, box: z.box, reach: z.reachPx, bm: z.buildMarginPx, cache: z.cacheBuilt, pools: z.pools, vents: z.vents, laneAlpha: z.laneAlpha })) }; });
    const v = await page.evaluate(() => { const v = window.SwoobahBoardXL.view; return { x: v.x, y: v.y, s: v.scale }; });
    const crop = async (T, name) => { const u = await L.pinShot(page, T); L.save(u, __dirname + '/smoke-' + name + '.png'); };
    await crop(9000, 'T9000');
    out.errs = errs; out.view = v;
  } finally { if (browser) await browser.close(); L.stopServer(); }
  fs.writeFileSync(__dirname + '/smoke.json', JSON.stringify(out, null, 1));
  console.log(JSON.stringify(out).slice(0, 2500));
})().catch(e => { console.error('FAIL', e); L.stopServer(); process.exit(1); });
