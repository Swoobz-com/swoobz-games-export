/* verotty M1c (copy of M1b): F3 re-measure on the maker's own recorder, but WAIT until HEAD has painted its lanterns before row 1, and repeat T=1000 at the end. */
const L = require('./vlib.cjs'); const { REC, lanterns, match } = require('./v-lantern.cjs'); const fs = require('fs');
const CAM = () => { window.SwoobahBoardXL.camera({ zoom: 4.166885497662992, fx: 2140.9202954040074, fy: 397.31898388886714 }); };
(async () => { let b; const out = {}; try { await L.startServer(); b = await L.launch();
  for (const vp of ['desktop', 'phone']) for (const arm of ['v6', 'v7']) {
    const { page } = await L.open(b, vp, '?env=new', arm, { rm: true, onNewDoc: REC }); await L.settle(page, vp); if (vp === 'phone') await page.evaluate(CAM);
    const headN = async () => { await page.evaluate(() => { window.__envSet('old'); window.pinDrift(1234); }); await L.sleep(120); const h = await page.evaluate(() => window.__paints[window.__paints.length - 1]); return { h, n: lanterns(h).length }; };
    let tries = 0, first = await headN(); const firstN = first.n; while (first.n === 0 && tries++ < 60) { await L.sleep(300); first = await headN(); }
    const rows = [];
    for (const T of [1000, 5000, 9000, 14321, 1000]) {
      await page.evaluate((T) => { window.__envSet('new'); window.__envPin(T); window.pinDrift(1234); }, T); await L.quiet(page); await page.evaluate(() => window.pinDrift(1234)); await L.sleep(60);
      const e = await page.evaluate(() => window.__paints[window.__paints.length - 1]); const hh = await headN();
      rows.push({ T, envPaint: e.env, headPaint: !hh.h.env, headN: hh.n, envN: lanterns(e).length, step: match(lanterns(hh.h), lanterns(e)) });
    }
    out[vp + '_' + arm] = { firstHeadN: firstN, readyAfterTries: tries, rows }; console.log(vp, arm, 'firstHeadN', firstN, 'tries', tries, JSON.stringify(rows.map(r => r.T + ':' + r.headN + '/' + r.envN + '/' + r.step.matched + '/' + r.step.worstLevels)));
    await page.close();
  }
  fs.writeFileSync(__dirname + '/../../vv-f3rec.json', JSON.stringify(out, null, 1));
} finally { if (b) await b.close(); L.stopServer(); } })().catch(e => { console.error(e); process.exit(1); });
