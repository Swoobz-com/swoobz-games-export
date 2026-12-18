const B = require('./bextras.cjs'); const path = require('path');
(async () => {
  const browser = await B.launch(); const out = {};
  try {
    const o = await B.openPage(browser, 'desktop', '?env=new'); const page = o.page; await B.install(page); await B.extras(page); await B.freezePlay(page, 'desktop');
    await page.evaluate(() => window.SwoobahEnvWorld.restartMotion(19000, 19000, 3500, 3500));
    const pz = (t, c) => page.evaluate((t, c) => { const e = window.SwoobahEnvWorld, p = e.poses(t, c); return { S15dy: +p.stones.S15.dy.toFixed(4), rot: +p.stones.S15.rotDeg.toFixed(4), ev: e.eventInfo(c) }; }, t, c);
    for (const c of [3922, 4000, 4150, 4300, 4600, 19000]) out['mt5000_clock' + c] = await pz(5000, c);
    /* under reduce, after the fade: the nudge must be weight 0 */
    await B.setRM(page, true); for (let i = 0; i < 12; i++) await B.step(page, 50);
    for (const c of [4150, 19000]) out['reducedAfterFade_mt5000_clock' + c] = await pz(5000, c);
    out.errs = o.errs; await page.close();
  } finally { await browser.close(); }
  for (const k of Object.keys(out)) console.log(k, JSON.stringify(out[k]));
  B.fs.writeFileSync(path.join(__dirname, '..', 'cap', 'minor6.json'), JSON.stringify(out, null, 1));
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
