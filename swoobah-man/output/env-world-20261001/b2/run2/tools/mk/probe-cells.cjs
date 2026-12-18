/* lane cells of the move grid with their plate-px centres (desktop view), to pick a zone-2 player cell and the ST1 lane cells */
const L = require('./vlib.cjs');
(async () => { let b; try { await L.startServer(); b = await L.launch(); const { page } = await L.open(b, 'desktop', '?env=new', 'v7'); await L.settle(page, 'desktop');
  const r = await page.evaluate(() => { const B = window.SwoobahBoardXL, v = B.view, out = []; for (let rr = 0; rr < 40; rr++) for (let c = 0; c < 80; c++) { let ok = false; try { ok = B.laneAt(c, rr); } catch (e) {} if (!ok) continue;
    const p = B.moveToCanvas(c + 0.5, rr + 0.5); out.push([c, rr, Math.round((p[0] - v.x) / v.scale), Math.round((p[1] - v.y) / v.scale)]); } return out; });
  require('fs').writeFileSync(L.VV + '/lane-cells.json', JSON.stringify(r)); const z2 = r.filter(q => q[2] >= 860 && q[2] <= 1790 && q[3] <= 420);
  console.log('lane cells', r.length, 'in zone2 box', z2.length, 'cols', Math.min(...z2.map(q => q[0])), Math.max(...z2.map(q => q[0])), 'rows', Math.min(...z2.map(q => q[1])), Math.max(...z2.map(q => q[1])));
  console.log('near ST1 (x 880-1040, y<=300):', JSON.stringify(r.filter(q => q[2] >= 880 && q[2] <= 1040 && q[3] <= 300)));
  console.log('near 1325,250:', JSON.stringify(r.filter(q => Math.abs(q[2] - 1325) < 60 && Math.abs(q[3] - 250) < 80)));
  } finally { if (b) await b.close(); L.stopServer(); } })().catch(e => { console.error(e); process.exit(1); });
