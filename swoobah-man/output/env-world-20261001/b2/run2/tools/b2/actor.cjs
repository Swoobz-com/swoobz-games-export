/* B2: actor extent probe. Player placed on lane cells around P05 vs placed far away; the diff bbox (plate px) minus the cell quad bbox = how far an actor's pixels reach past its cell. Desktop, default URL. */
const L = require('../vt/mk/vlib.cjs'); const fs = require('fs');
(async () => {
  let browser; const out = { cells: [] };
  try {
    await L.startServer(); browser = await L.launch(); const C = await L.comparator(browser);
    const { page } = await L.open(browser, 'desktop', '', null); await L.settle(page, 'desktop');
    const shot = async (c, r) => { await page.evaluate((c, r) => { window.SwoobahXLPlay.__placeAt(c, r); window.pinDrift(1234); }, c, r); await L.sleep(250); return page.evaluate("document.getElementById('screen').toDataURL('image/png')"); };
    const far = await shot(55, 3);
    const view = await page.evaluate(() => { const v = window.SwoobahBoardXL.view; return { x: v.x, y: v.y, s: v.scale }; });
    for (const [c, r] of [[35, 5], [35, 4], [36, 1], [33, 1], [38, 6], [34, 6], [42, 2], [30, 3], [13, 1], [13, 2]]) {
      const a = await shot(c, r); const q0 = await page.evaluate((c, r) => { const B = window.SwoobahBoardXL; const k = B.moveToCanvas(c + 0.5, r + 0.5); return k; }, c, r); const R = Math.round(90 * view.s); const roi = { x: Math.max(0, Math.round(q0[0] - R)), y: Math.max(0, Math.round(q0[1] - 2 * R)), w: 2 * R, h: 3 * R }; const d = await C.cmp(a, far, roi);
      const q = await page.evaluate((c, r) => { const B = window.SwoobahBoardXL, v = B.view; const p = [[c, r], [c + 1, r], [c + 1, r + 1], [c, r + 1]].map(([i, j]) => { const k = B.moveToCanvas(i, j); return [(k[0] - v.x) / v.scale, (k[1] - v.y) / v.scale]; }); return [Math.min(...p.map(z => z[0])), Math.min(...p.map(z => z[1])), Math.max(...p.map(z => z[0])), Math.max(...p.map(z => z[1]))]; }, c, r);
      const bb = d.bbox ? d.bbox.map((n, i) => (i % 2 ? (n - view.y) : (n - view.x)) / view.s) : null;
      out.cells.push({ c, r, diffPx: d.diffPx, cellPlate: q.map(Math.round), diffPlate: bb && bb.map(Math.round), reach: bb && { left: Math.round(q[0] - bb[0]), up: Math.round(q[1] - bb[1]), right: Math.round(bb[2] - q[2]), down: Math.round(bb[3] - q[3]) } });
    }
    out.view = view;
  } finally { if (browser) await browser.close(); L.stopServer(); }
  fs.writeFileSync(__dirname + '/actor.json', JSON.stringify(out, null, 1));
  out.cells.forEach(c => console.log(c.c, c.r, c.diffPx, JSON.stringify(c.reach)));
})().catch(e => { console.error('FAIL', e); L.stopServer(); process.exit(1); });
