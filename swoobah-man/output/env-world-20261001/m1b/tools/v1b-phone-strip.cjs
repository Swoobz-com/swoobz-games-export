/* Why does v7 differ from v6 by 12 px / 1 level at a fixed phone strip (canvas 688..733 x 502..506) on some pins?
 * Per paint: count drawImage sources by type and record the strip hash. Arms v6 and v7, pins repeated. */
const L = require('./vlib.cjs');
(async () => { let b; const out = {}; try { await L.startServer(); b = await L.launch();
  for (const arm of ['v6', 'v7']) {
    const { page } = await L.open(b, 'phone', '?env=new', arm, { onNewDoc: () => {
      const orig = CanvasRenderingContext2D.prototype.drawImage; window.__dc = null;
      CanvasRenderingContext2D.prototype.drawImage = function (src) { if (window.__dc && this.canvas && this.canvas.id === 'screen') { const k = src.constructor.name + (this.globalCompositeOperation === 'lighter' ? ':L' : ''); window.__dc[k] = (window.__dc[k] || 0) + 1; } return orig.apply(this, arguments); }; } });
    await L.settle(page, 'phone');
    await page.evaluate(() => { window.__camfix = () => window.SwoobahBoardXL.camera({ zoom: 4.166885497662992, fx: 2140.9202954040074, fy: 397.31898388886714 }); window.__camfix(); });
    const rows = [];
    for (let rep = 0; rep < 3; rep++) for (const T of [3022, 16000, 21982, 30000, 5555, 7000]) {
      await page.evaluate(() => window.__camfix()); await L.pinShot(page, T);
      const r = await page.evaluate(() => { window.__dc = {}; window.__envPin(window.SwoobahEnvWorld.now()); window.pinDrift(1234); const dc = window.__dc; window.__dc = null;
        const c = document.getElementById('screen'), g = c.getContext('2d'); let h = 0; try { const d = g.getImageData(680, 498, 60, 12).data; for (let i = 0; i < d.length; i++) h = (h * 31 + d[i]) >>> 0; } catch (e) { h = 'err ' + e.message; }
        return { dc, h, stale: window.SwoobahEnvWorld.staleFrame() }; });
      rows.push(Object.assign({ T, rep }, r));
    }
    out[arm] = rows; console.log(arm, rows.map(r => r.T + ':' + r.h + ':' + JSON.stringify(r.dc)).join('\n'));
    await page.close();
  }
  L.writeJson('v1b-phone-strip.json', out);
} finally { if (b) await b.close(); L.stopServer(); } })().catch(e => { console.error(e); process.exit(1); });
