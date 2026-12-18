/* B2 geometry probe: lane cells (plate px quads) in the zone-2 envelope, view scales desktop/phone. Port 5485 (own server child). */
const L = require('../vt/mk/vlib.cjs'); const fs = require('fs');
(async () => {
  let browser; const out = {};
  try {
    await L.startServer(); browser = await L.launch();
    for (const vp of ['desktop', 'phone']) {
      const { page, errs } = await L.open(browser, vp, '?env=new', null);
      await L.settle(page, vp);
      out[vp] = await page.evaluate(() => {
        const B = window.SwoobahBoardXL, v = B.view, c = document.getElementById('screen');
        const toP = (i, j) => { const p = B.moveToCanvas(i, j); return [(p[0] - v.x) / v.scale, (p[1] - v.y) / v.scale]; };
        const cells = [];
        for (let r = 0; r < B.MOVE.rows; r++) for (let cc = 0; cc < B.MOVE.cols; cc++) {
          const q = [toP(cc, r), toP(cc + 1, r), toP(cc + 1, r + 1), toP(cc, r + 1)];
          const xs = q.map(p => p[0]), ys = q.map(p => p[1]);
          const bb = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)].map(n => Math.round(n * 10) / 10);
          if (bb[2] < 840 || bb[0] > 1810 || bb[3] < 20 || bb[1] > 420) continue;
          cells.push({ c: cc, r, lane: B.laneAt(cc, r), bb });
        }
        return { view: { x: v.x, y: v.y, s: v.scale, baseW: v.baseW }, canvas: [c.width, c.height], move: [B.MOVE.cols, B.MOVE.rows], cells,
          zones: window.SwoobahEnvWorld.census().zones.map(z => ({ id: z.id, ready: z.ready, reach: z.reachPx })) };
      });
      out[vp].errs = errs; await page.close();
    }
  } finally { if (browser) await browser.close(); L.stopServer(); }
  fs.writeFileSync(__dirname + '/geo.json', JSON.stringify(out, null, 0));
  for (const vp of ['desktop', 'phone']) { const o = out[vp]; console.log(vp, JSON.stringify(o.view), o.canvas, o.move, 'errs', o.errs.length); }
  const lanes = out.desktop.cells.filter(c => c.lane);
  const byRow = {}; lanes.forEach(c => (byRow[c.r] = byRow[c.r] || []).push(c));
  Object.keys(byRow).forEach(r => console.log('row', r, byRow[r].map(c => c.c + ':' + c.bb.map(Math.round).join(',')).join(' | ')));
})().catch(e => { console.error('FAIL', e); L.stopServer(); process.exit(1); });
