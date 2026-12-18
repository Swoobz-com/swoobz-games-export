/* F2 (reduce flipped before env-ready, both directions) and F3 (reduced since load: env lantern alpha vs HEAD's), from recorded lantern-sprite alphas. Arms v6 / v7. */
const L = require('./vlib.cjs'); const { REC, lanterns, match } = require('./v-lantern.cjs');
const CAM = () => { window.SwoobahBoardXL.camera({ zoom: 4.166885497662992, fx: 2140.9202954040074, fy: 397.31898388886714 }); };
(async () => { let b; const vps = process.argv.slice(2).length ? process.argv.slice(2) : ['desktop', 'phone']; const out = {}; try { await L.startServer(); b = await L.launch();
  for (const vp of vps) for (const arm of ['v6', 'v7']) { const R = out[vp + '_' + arm] = {};
    for (const dir of ['F2a_normalToReduce', 'F2b_reduceToNormal']) {
      let rel; const gate = new Promise(r => rel = r);
      const { page } = await L.open(b, vp, '?env=new', arm, { rm: dir === 'F2b_reduceToNormal', onNewDoc: REC, noEnvWait: true, router: async (u) => { if (u === 'assets/env-world/zone1/manifest.json') await gate; return null; } });
      await L.settle(page, vp); if (vp === 'phone') await page.evaluate(CAM);
      await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: dir === 'F2a_normalToReduce' ? 'reduce' : 'no-preference' }]);
      await L.sleep(500); await page.evaluate(() => window.pinDrift(1234)); await L.sleep(150);
      const head = await page.evaluate(() => { const p = window.__paints.filter(q => !q.env).pop(); return p ? { d: p.d } : null; });
      const envBefore = await page.evaluate(() => window.__envReady());
      rel();
      await page.waitForFunction('window.__firstEnv', { timeout: 120000 });
      const env = await page.evaluate(() => ({ d: window.__firstEnv.paint.d }));
      await L.sleep(700); await page.evaluate(() => window.pinDrift(1234)); await L.sleep(100); const env2 = await page.evaluate(() => ({ d: window.__paints.filter(q => q.env).pop().d })); const H = lanterns(head), En = lanterns(env), En2 = lanterns(env2);
      R[dir] = { envReadyBeforeRelease: envBefore, headSprites: H.length, envSprites: En.length, headAlphas: [...new Set(H.map(q => q.al))].slice(0, 6), step: match(H, En), stepSecondEnvPaint: match(H, En2), env2Sprites: En2.length };
      await page.close();
    }
    { const { page } = await L.open(b, vp, '?env=new', arm, { rm: true, onNewDoc: REC }); await L.settle(page, vp); if (vp === 'phone') await page.evaluate(CAM);
      const rows = [];
      for (const T of [1000, 5000, 9000, 14321]) {
        await page.evaluate((T) => { window.__envSet('new'); window.__envPin(T); window.pinDrift(1234); }, T); await L.quiet(page); await page.evaluate(() => window.pinDrift(1234)); await L.sleep(60);
        const e = await page.evaluate(() => window.__paints[window.__paints.length - 1]);
        await page.evaluate(() => { window.__envSet('old'); window.pinDrift(1234); }); await L.sleep(100);
        const h = await page.evaluate(() => window.__paints[window.__paints.length - 1]);
        rows.push({ T, envPaint: e.env, headPaint: !h.env, headN: lanterns(h).length, step: match(lanterns(h), lanterns(e)), headAlphas: [...new Set(lanterns(h).map(q => q.al))] });
      }
      await page.evaluate(() => window.__envSet('new'));
      R.F3 = { rows, lanternCensus: await page.evaluate(() => (window.SwoobahEnvWorld.census().lantern || null)) };
      await page.close(); }
    console.log(vp, arm, JSON.stringify({ F2a: R.F2a_normalToReduce, F2a2: R.F2a_normalToReduce.stepSecondEnvPaint, F2b: R.F2b_reduceToNormal.step, F2b2: R.F2b_reduceToNormal.stepSecondEnvPaint, F3: R.F3.rows.map(r => r.step.worstLevels + '/' + r.step.matched + '/' + r.headN), guard: R.F3.lanternCensus }));
  }
  L.writeJson('v-f23-' + vps.join('-') + '.json', out);
} finally { if (b) await b.close(); L.stopServer(); } })().catch(e => { console.error(e); process.exit(1); });
