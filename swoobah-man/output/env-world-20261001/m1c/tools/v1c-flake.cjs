/* the phone strip flake: pin 16000 / 3022 alternated with 7000, 20 reps per arm; record strip hash + env clock census; save both strip states */
const L = require('./vlib.cjs');
(async () => { let b; const out = {}; try { await L.startServer(); b = await L.launch();
  for (const arm of ['v6', 'v7']) {
    const { page } = await L.open(b, 'phone', '?env=new', arm); await L.settle(page, 'phone');
    await page.evaluate(() => { window.__camfix = () => window.SwoobahBoardXL.camera({ zoom: 4.166885497662992, fx: 2140.9202954040074, fy: 397.31898388886714 }); window.__camfix(); });
    const rows = [];
    for (let rep = 0; rep < 20; rep++) for (const T of [7000, 16000, 7000, 3022]) {
      await page.evaluate(() => window.__camfix()); await L.pinShot(page, T);
      rows.push(Object.assign({ T }, await page.evaluate(() => { const c = document.getElementById('screen'), g = c.getContext('2d'); const d = g.getImageData(680, 498, 60, 12).data; let h = 0; for (let i = 0; i < d.length; i++) h = (h * 31 + d[i]) >>> 0;
        const k = window.SwoobahEnvWorld.census().clock; return { h, clk: [k.now, k.mt, k.tw, k.amp, k.lt, k.lw].map(v => typeof v === 'number' ? +v.toFixed(6) : v).join(','), stale: window.SwoobahEnvWorld.staleFrame() }; })));
    }
    const by = {}; rows.forEach(r => { const k = r.T + ' ' + r.h; by[k] = (by[k] || 0) + 1; });
    const clk = {}; rows.forEach(r => { const k = r.T + ' ' + r.h + ' ' + r.clk; clk[k] = (clk[k] || 0) + 1; });
    out[arm] = { hashCounts: by, clockStates: clk };
    console.log(arm, JSON.stringify(by)); console.log(JSON.stringify(clk));
    await page.close();
  }
  L.writeJson('v1c-flake.json', out);
} finally { if (b) await b.close(); L.stopServer(); } })().catch(e => { console.error(e); process.exit(1); });
