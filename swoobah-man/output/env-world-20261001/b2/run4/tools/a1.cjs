/* verify-r1 A1: the DEFAULT url (no ?env=new): env requests, and canvas pixels vs (a) the same page twice, (b) ?env=new with the env script aborted (fail-closed), (c) default with every env path blocked.
 * must-fail control: ?env=new with the real env (zone 1 + 2) must DIFFER from the default. usage: node a1.cjs. Output ../a1.json */
const L = require('./vlib.cjs'), { cmpPage } = require('./cmplib.cjs');
const blockEnv = async (u, r) => (/js\/envworld\.js|assets\/env-world\//.test(u) ? 'abort' : null);
(async () => {
  let browser; const out = { vps: {} };
  try {
    await L.startServer(); browser = await L.launch(); const cmp = await cmpPage(browser);
    for (const vp of ['desktop', 'phone']) {
      const pins = [0, 4200, 7000, 24382], arms = { D1: ['', {}], D2: ['', {}], DB: ['', { router: blockEnv }], EA: ['?env=new', { router: blockEnv }], EN: ['?env=new', {}] }, F = {}, o = { arms: {} };
      for (const [name, [q, extra]] of Object.entries(arms)) {
        const { page, errs, reqs } = await L.open(browser, vp, q, 'v7', Object.assign({ noEnvWait: name === 'EA' }, extra));
        if (name === 'EA') await L.sleep(1500);
        await L.settle(page, vp);
        const mode = await page.evaluate(() => window.__envMode()); const hasE = await page.evaluate(() => typeof window.SwoobahEnvWorld);
        if (vp === 'phone') await page.evaluate(() => { window.SwoobahBoardXL.camera({ zoom: 4.166885497662992, fx: 2140.9202954040074, fy: 397.31898388886714 }); window.pinDrift(1234); });
        await L.sleep(300); F[name] = [];
        for (const T of pins) { if (vp === 'phone') await page.evaluate(() => window.SwoobahBoardXL.camera({ zoom: 4.166885497662992, fx: 2140.9202954040074, fy: 397.31898388886714 })); await page.evaluate((T) => { window.pinDrift(1234); }, T); await L.sleep(150); await L.quiet(page); F[name].push(await page.evaluate("document.getElementById('screen').toDataURL('image/png')")); }
        o.arms[name] = { mode, envModuleType: hasE, envRequests: reqs.filter(r => /env-world|envworld/.test(r)), errs: errs.slice(0, 4), nReq: reqs.length };
        await page.close(); console.log(vp, name, mode, hasE, 'envReq', o.arms[name].envRequests.length, 'errs', errs.length);
      }
      o.cmp = {};
      for (const k of ['D2', 'DB', 'EA', 'EN']) { o.cmp[k + '_vs_D1'] = []; for (let i = 0; i < pins.length; i++) { const r = await cmp(F.D1[i], F[k][i]); o.cmp[k + '_vs_D1'].push({ pin: pins[i], diffPx: r.total, max: Math.max(r.box.max, r.reachRing.max, r.outside.max) }); } }
      out.vps[vp] = o;
    }
    L.writeJson('a1.json', out);
    for (const vp of Object.keys(out.vps)) for (const k of Object.keys(out.vps[vp].cmp)) console.log(vp, k, JSON.stringify(out.vps[vp].cmp[k].map(r => r.diffPx)));
  } finally { if (browser) await browser.close(); L.stopServer(); }
})().catch((e) => { console.error(e); process.exit(1); });
