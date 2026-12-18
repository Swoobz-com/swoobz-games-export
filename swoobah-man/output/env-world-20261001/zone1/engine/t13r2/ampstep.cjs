/* t13r2 probe: the raster step of the plant groups / S15 between load amplitude 0, 1/64 and 2/64 at the same motion phase (is the first step a raster-path switch?) */
const L = require('./vlib.cjs');
(async () => {
  const browser = await L.launch(); const out = {};
  try {
    const o = await L.openPage(browser, 'desktop', '?env=new'); const page = o.page; await L.freezePlay(page, 'desktop'); await L.install(page);
    await page.evaluate(() => { window.SwoobahEnvWorld.setOpt('events', false); window.SwoobahEnvWorld.setOpt('bubbles', false); });
    const at = async (amp) => { await page.evaluate((a) => window.SwoobahEnvWorld.restartMotion(0, 200, 0, a), amp); await L.step(page, 0); return L.measure(page, 'a' + amp); };
    for (const a of [0, 259, 0, 370, 259, 3500]) { const m = await at(a); out['ampT' + a + '_' + Object.keys(out).length] = { amp: (await page.evaluate(() => window.SwoobahEnvWorld.census().clock.amp)), FN1: m.dPrev && m.dPrev.FN1, FB: m.dPrev && m.dPrev.FB, S15: m.dPrev && m.dPrev.S15 }; }
    out.errs = o.errs;
  } finally { await browser.close(); }
  console.log(JSON.stringify(out));
  L.fs.writeFileSync(__dirname + '/ampstep.json', JSON.stringify(out, null, 1));
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
