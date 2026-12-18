/* t16 verotty: what changes on the reduce toggle repaint? env path with oldAmbience on/off, and the old path. Also the state-identity check. */
const L = require('./vlib.cjs'); const path = require('path');
(async () => {
  const browser = await L.launch(); const out = {};
  try {
    for (const vp of ['desktop', 'phone']) {
      const o = await L.openPage(browser, vp, '?env=new'); const page = o.page; await L.install(page); await L.freezePlay(page, vp);
      const diffBox = () => page.evaluate(() => { const V = window.__vt, c = document.getElementById('screen'), W = c.width, v = window.SwoobahBoardXL.view; const a = V.lastFrame, b = V.snaps.F0; const pts = [];
        for (let i = 0; i < a.length; i += 4) { const d = Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])); if (d > 2) { const p = i / 4; pts.push([(p % W - v.x) / v.scale, (Math.floor(p / W) - v.y) / v.scale, d]); } }
        const cl = []; for (const p of pts) { let k = cl.find((q) => Math.abs(q.cx - p[0]) < 90 && Math.abs(q.cy - p[1]) < 90); if (!k) { k = { cx: p[0], cy: p[1], n: 0, max: 0, x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 }; cl.push(k); } k.n++; k.max = Math.max(k.max, p[2]); k.x0 = Math.min(k.x0, p[0]); k.x1 = Math.max(k.x1, p[0]); k.y0 = Math.min(k.y0, p[1]); k.y1 = Math.max(k.y1, p[1]); }
        return cl.map((k) => ({ n: k.n, max: k.max, plateBox: [k.x0, k.y0, k.x1, k.y1].map(Math.round) })); });
      const run = async (name, setup) => {
        await page.evaluate(() => window.SwoobahEnvWorld.restartMotion(19000, 19000, 3500)); await setup(); await L.step(page, 0); await L.step(page, 50);
        await L.measure(page, 'F0'); await page.evaluate(() => window.__vt.snap('F0'));
        const la0 = await page.evaluate(() => window.SwoobahBoardXL.lanternAlpha(window.SwoobahEnvWorld.now() % 2600, 0.854102));
        await L.setRM(page, true); const on = await L.measure(page, 'ON', ['F0']); const la1 = await page.evaluate(() => window.SwoobahBoardXL.lanternAlpha(window.SwoobahEnvWorld.now() % 2600, 0.854102));
        const boxes = await diffBox(); await L.setRM(page, false); const off = await L.measure(page, 'OFF', ['F0']);
        out[vp + ':' + name] = { onVsF0: on.vs_F0.all, onZone: on.vs_F0.zone, offVsF0: off.vs_F0.all, lanternAlphaBefore: la0, lanternAlphaAfterOn: la1, clusters: boxes };
        console.log(vp, name, JSON.stringify(on.vs_F0.all), JSON.stringify(off.vs_F0.all), la0, la1, JSON.stringify(boxes).slice(0, 400));
      };
      await run('envNew_ambienceOn', async () => { await page.evaluate(() => { window.SwoobahEnvWorld.setOpt('oldAmbience', true); window.__envSet('new'); }); });
      await run('envNew_ambienceOff', async () => { await page.evaluate(() => { window.SwoobahEnvWorld.setOpt('oldAmbience', false); }); });
      await run('oldPath', async () => { await page.evaluate(() => { window.SwoobahEnvWorld.setOpt('oldAmbience', true); window.__envSet('old'); }); });
      await page.evaluate(() => window.__envSet('new'));
      /* state identity: a stepped state vs the same (clock, mt, rampT) set directly */
      await page.evaluate(() => window.SwoobahEnvWorld.restartMotion(0, 0, 0)); await L.step(page, 0);
      for (let i = 0; i < 100; i++) await L.step(page, 50);
      await L.measure(page, 'S'); await page.evaluate(() => window.__vt.snap('F0')); const s = await page.evaluate(() => [window.SwoobahEnvWorld.now(), window.SwoobahEnvWorld.motionPhase()]);
      await page.evaluate((s) => window.SwoobahEnvWorld.restartMotion(s[0], s[1], 3500), s); await L.step(page, 0); const id = await L.measure(page, 'ID', ['F0']);
      out[vp + ':identity'] = { state: s, all: id.vs_F0.all, zone: id.vs_F0.zone, SN1: id.vs_F0.SN1, steam: id.vs_F0.steam };
      console.log(vp, 'identity', JSON.stringify(out[vp + ':identity']));
      out[vp + ':errs'] = o.errs; await page.close();
    }
  } finally { await browser.close(); }
  L.fs.writeFileSync(path.join(__dirname, '..', 'cap', 'toggle-localise.json'), JSON.stringify(out, null, 1));
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
