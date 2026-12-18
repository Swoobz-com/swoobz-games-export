/* B2 run 3 (F4 + smoke): memory census before (pre-fix engine 911f7ebe, served by interception) and after (worktree engine), desktop + phone, both zones live.
 * After settle: 4 s live, a pinned sweep over 0..12 s (so every steam group rasters at least once and builds its lane cut), phone also at camera (24,2) (zone 2) and back.
 * Records census totalMiB / byKind / the steam-cut surfaces / zones (ready, joinMs, finished, inflight) / settled / page errors. usage: node r3-census.cjs -> ../r3-census.json */
const fs = require('fs'), path = require('path'); const L = require('./vlib.cjs');
const OLD = fs.readFileSync(path.join(L.VV, 'source-snapshot', 'envworld.911f7ebe.js'), 'utf8');
(async () => {
  let browser; const out = { rows: [] };
  try {
    await L.startServer(); browser = await L.launch();
    for (const vp of ['desktop', 'phone']) for (const arm of ['before-911f7ebe', 'after-worktree']) {
      const { page, errs } = await L.open(browser, vp, '?env=new', arm === 'after-worktree' ? 'v7' : { engine: OLD }, {});
      await L.settle(page, vp); await page.evaluate(() => window.__envPin(null)); await L.sleep(4000);
      const cams = vp === 'phone' ? [[24, 2], [13, 2], [55, 3]] : [null];
      for (const cam of cams) {
        if (cam) { await page.evaluate((c) => { window.SwoobahXLPlay.__placeAt(c[0], c[1]); window.pinDrift(1234); }, cam); await L.sleep(1500); }
        for (let t = 0; t <= 12000; t += 400) { await page.evaluate((t) => { window.__envPin(t); window.pinDrift(1234); }, t); await L.sleep(40); }
      }
      const c = await page.evaluate(() => { const c = window.SwoobahEnvWorld.census(); return { ready: c.ready, settled: c.settled, settleMs: c.settleMs, loadMs: c.loadMs, inflight: c.inflight, totalMiB: c.totalMiB, byKindMiB: c.byKindMiB,
        cut: c.surfaces.filter((s) => /steam-cut/.test(s.id)).map((s) => s.id + ' ' + s.w + 'x' + s.h + ' ' + s.bytes),
        zones: c.zones.map((z) => ({ id: z.id, ready: z.ready, joinMs: z.joinMs, finished: z.finished, inflight: z.inflight, cacheBuilt: z.cacheBuilt, wd: z.wd })), notes: c.notes }; });
      const row = Object.assign({ vp, arm, pageErrors: errs.filter((e) => !/Failed to load resource/.test(e)) }, c); out.rows.push(row);
      console.log(vp, arm, JSON.stringify(row).slice(0, 700)); await page.close();
    }
    fs.writeFileSync(path.join(L.VV, 'r3-census.json'), JSON.stringify(out, null, 1));
  } finally { if (browser) await browser.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
