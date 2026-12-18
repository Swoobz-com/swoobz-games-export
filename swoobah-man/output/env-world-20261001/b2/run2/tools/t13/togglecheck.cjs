/* t13r2 MAJOR 2 + un-reduce re-proof, on ?env=new with oldAmbience ON (the board lanterns drawn by envworld).
 * (a) the env lantern formula == B.lanternAlpha (not reduced) on 2600 x 21 samples;
 * (b) at 4 moments (during the LOAD ramp at 1.0 s, 4100 mid eruption, 10300 mid bubble, 19000 quiet): frame F0, reduce ON -> repaint vs F0
 *     over the FULL frame (must be max 0), 24 x 50 ms held (transients fade; after the fade every frame identical; lantern ROI 0 over the
 *     whole hold), reduce OFF -> repaint vs the last held frame (FULL frame, must be max 0), then 60 x 50 ms resume: per-frame change,
 *     load amplitude never decreasing, S15 dy / lantern phase continuous.
 * Usage: node togglecheck.cjs <out.json> */
const L = require('./vlib.cjs'); const path = require('path');
const outFile = process.argv[2] || path.join(__dirname, 'togglecheck.json');
(async () => {
  const browser = await L.launch(); const out = { viewports: {} };
  try {
    for (const vp of ['desktop', 'phone']) {
      const o = await L.openPage(browser, vp, '?env=new'); const page = o.page; await L.freezePlay(page, vp); await L.install(page);
      const R = { opts: await page.evaluate(() => { window.SwoobahEnvWorld.setOpt('oldAmbience', true); return window.SwoobahEnvWorld.getOpt(); }) };
      R.lanternFormula = await page.evaluate(() => { const E = window.SwoobahEnvWorld, B = window.SwoobahBoardXL; let mx = 0, n = 0;
        for (let t = 0; t < 2600; t++) for (const Lt of B.LANTERNS) { mx = Math.max(mx, Math.abs(E.lanternAlphaEnv(t, Lt.p) - B.lanternAlpha(t, Lt.p))); n++; }
        return { samples: n, maxAbsDiff: mx, mean0: E.lanternAlphaEnv(123, 0.5, 0) }; });
      const st = () => page.evaluate(() => { const E = window.SwoobahEnvWorld, c = E.census().clock, p = E.poses(); return { clock: c.now, mt: c.mt, tw: c.tw, amp: c.amp, lt: c.lt, lw: c.lw, blocks: c.blocks, reduced: c.reduced, S15dy: p.stones.S15.dy, S15rot: p.stones.S15.rotDeg }; });
      const mom = {
        loadRamp1000: async () => { await page.evaluate(() => window.SwoobahEnvWorld.restartMotion()); await L.step(page, 0); for (let i = 0; i < 20; i++) await L.step(page, 50); },
        loadRamp3500: async () => { await page.evaluate(() => window.SwoobahEnvWorld.restartMotion()); await L.step(page, 0); for (let i = 0; i < 70; i++) await L.step(page, 50); },      /* fresh page 3.5 s in: load amplitude about half way */
        erupt4100: async () => { await page.evaluate(() => window.SwoobahEnvWorld.restartMotion(4100, 4100, 3500)); await L.step(page, 0); },
        bubble10300: async () => { await page.evaluate(() => window.SwoobahEnvWorld.restartMotion(10300, 10300, 3500)); await L.step(page, 0); },
        quiet19000: async () => { await page.evaluate(() => window.SwoobahEnvWorld.restartMotion(19000, 19000, 3500)); await L.step(page, 0); },
      };
      R.moments = {};
      for (const name of Object.keys(mom)) {
        await mom[name](); await L.step(page, 50); await L.measure(page, 'F0'); await page.evaluate(() => window.__vt.snap('F0'));
        const r = { before: await st() };
        await L.setRM(page, true); const on = await L.measure(page, 'ON', ['F0']);
        r.toggleOn = { full: on.vs_F0.all, zone: on.vs_F0.zone, lant: on.vs_F0.lant }; r.atOn = await st();
        await page.evaluate(() => window.__vt.snap('H0'));
        const held = []; for (let i = 1; i <= 24; i++) { await L.step(page, 50); const m = await L.measure(page, 'H' + i, ['H0']); held.push({ i, all: m.dPrev.all, lantVsOn: m.vs_H0.lant, tw: (await st()).tw }); }
        r.held = { lastFrameWithChange: held.filter((h) => h.all.max > 0).map((h) => h.i * 50).pop() || 0, framesAfter450msChanged: held.filter((h) => h.i * 50 > 450 && h.all.max > 0).length,
          lanternRoiMaxVsToggleFrame: Math.max(...held.map((h) => h.lantVsOn.max)), perFrame: held.map((h) => [h.i * 50, h.all.n2, h.all.max, h.all.mean, +h.tw.toFixed(4)]) };
        r.atHeldEnd = await st();
        await L.setRM(page, false); const off = await L.measure(page, 'OFF');
        r.toggleOff = { full: off.dPrev.all, zone: off.dPrev.zone, lant: off.dPrev.lant }; r.atOff = await st();
        const res = []; let prev = r.atOff, ampDrop = 0, maxDy = 0, maxLtStep = 0;
        for (let i = 1; i <= 60; i++) { await L.step(page, 50); const m = await L.measure(page, 'U' + i); const s = await st();
          ampDrop = Math.max(ampDrop, prev.amp - s.amp); maxDy = Math.max(maxDy, Math.abs(s.S15dy - prev.S15dy)); let dl = Math.abs(s.lt - prev.lt); dl = Math.min(dl, 2600 - dl); maxLtStep = Math.max(maxLtStep, dl);
          res.push([i * 50, m.dPrev.zone.n2, m.dPrev.zone.max, m.dPrev.zone.mean, m.dPrev.lant.max, +s.amp.toFixed(4)]); prev = s; }
        r.resume = { ampMaxDrop: ampDrop, S15dyMaxStepPlatePx: maxDy, lanternPhaseMaxStepMs: maxLtStep, perFrame: res, zoneMeanAt: { 500: res[9][3], 1500: res[29][3], 3000: res[59][3] } };
        R.moments[name] = r;
        console.log(vp, name, 'ON', JSON.stringify(r.toggleOn.full), 'OFF', JSON.stringify(r.toggleOff.full), 'held last', r.held.lastFrameWithChange, 'lantHeld', r.held.lanternRoiMaxVsToggleFrame, 'ampDrop', ampDrop, 'dy', maxDy.toFixed(3), 'lt', maxLtStep.toFixed(1));
      }
      R.errs = o.errs; out.viewports[vp] = R; await page.close();
    }
  } finally { await browser.close(); }
  L.fs.writeFileSync(outFile, JSON.stringify(out, null, 1));
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
