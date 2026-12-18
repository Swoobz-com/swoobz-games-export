/* t16b verotty: does a pin at the same motion phase reproduce a state reached by stepping + a reduce/resume cycle?  (explains vmotion R1 'pinnedAtSameMtAfterResume' growing from v5 to v6)
 * S1 = vmotion R1 exactly: restartMotion(0,5000,3500)  (load amplitude 0 although mt = 5000: not a state a real page can be in)
 * S2 = restartMotion(0,5000,3500,3500): the same with the amplitude a page at mt 5000 has
 * S3 = natural: restartMotion(0,0,0) = a fresh page */
const B = require('./bextras.cjs'); const path = require('path'); const vp = process.argv[2] || 'desktop';
(async () => {
  const browser = await B.launch(); const out = { vp, s: {} };
  try {
    const o = await B.openPage(browser, vp, '?env=new'); const page = o.page; await B.install(page); await B.extras(page); await B.freezePlay(page, vp);
    await page.evaluate(() => window.SwoobahEnvWorld.setOpt('events', false));
    const sc = async (name, args) => {
      await page.evaluate((a) => window.SwoobahEnvWorld.restartMotion(...a), args); await B.step(page, 0);
      for (let i = 0; i < 20; i++) await B.step(page, 50); await B.setRM(page, true); for (let i = 0; i < 10; i++) await B.step(page, 50); await B.setRM(page, false); for (let i = 0; i < 30; i++) await B.step(page, 50);
      await B.measure(page, 'B'); await page.evaluate(() => window.__vt.snap('B')); const st = await B.pose(page);
      await page.evaluate(() => window.__envPin(window.SwoobahEnvWorld.motionPhase())); await B.settle(page); const p = await B.measure(page, 'PIN', ['B']); const st2 = await B.pose(page);
      await page.evaluate(() => window.__envPin(null)); await B.settle(page);
      const g = (k) => p.vs_B[k].n2 + '/' + p.vs_B[k].max;
      out.s[name] = { stepped: { amp: st.amp, mt: st.mt, clock: st.clock }, pinned: { amp: st2.amp, mt: st2.mt, clock: st2.clock }, vs: { all: g('all'), zone: g('zone'), SN1: g('SN1'), S15: g('S15'), FN1: g('FN1'), P03: g('P03'), P10: g('P10'), steam: g('steam') } };
      console.log(vp, name, JSON.stringify(out.s[name]));
    };
    await sc('S1_vmotionR1_amp0', [0, 5000, 3500]); await sc('S2_explicitAmp', [0, 5000, 3500, 3500]); await sc('S3_natural', [0, 0, 0]);
    out.errs = o.errs; await page.close();
  } finally { await browser.close(); }
  B.fs.writeFileSync(path.join(__dirname, '..', 'cap', 'ident-' + vp + '.json'), JSON.stringify(out, null, 1));
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
