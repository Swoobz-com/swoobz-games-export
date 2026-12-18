/* t16b verotty: E0 of three builds on the real held-load path, same viewport, same frozen drift: v4 (9309b9df), v5 (3365a1d7, the popped-pose build = POSITIVE CONTROL), v6 (worktree 9ddd9ab0).
 * Saves lossless 1x ROI crops of the settled first env frame (all async bitmaps landed). node be0cmp.cjs desktop */
const B = require('./bextras.cjs'); const path = require('path'); const fs = require('fs'); const vp = process.argv[2] || 'desktop';
const Z = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/env-world-20261001/zone1/engine/source-snapshot/';
const builds = { v4: Z + 'envworld.js', v5: Z + 'envworld.v5-3365a1d7.js', v6: 'C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man/js/envworld.js' };
const OUT = path.join(__dirname, '..', 'cap', 'e0cmp'); fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const browser = await B.launch(); const res = {};
  try {
    for (const [name, file] of Object.entries(builds)) {
      const o = await B.openHeld(browser, vp, '?env=new', { intercept: { 'js/envworld.js': fs.readFileSync(file, 'utf8') } }); const page = o.page;
      await B.install(page); await B.extras(page); await B.freezePlay(page, vp);
      await page.evaluate(() => { window.__hold = false; window.__heldCb(); });
      for (let k = 0; k < 6; k++) await B.settle(page);
      for (let k = 0; k < 20 && await page.evaluate(() => window.SwoobahEnvWorld.staleFrame()); k++) await B.settle(page);
      await page.evaluate(() => { const V = window.__vt; V.lastFrame = V.full(); V.snaps.E0 = V.lastFrame; });
      for (const r of ['S15', 'FN1', 'FB', 'P10', 'E1', 'P03', 'SN1', 'bank', 'steam']) await B.saveCropSnap(page, path.join(OUT, vp + '-' + name + '-' + r + '.png'), 'E0', B.ROIS[r], 1);
      res[name] = { clock: await page.evaluate(() => window.SwoobahEnvWorld.now()), mt: await page.evaluate(() => window.SwoobahEnvWorld.motionPhase ? window.SwoobahEnvWorld.motionPhase() : null), errs: o.errs.length }; await page.close();
    }
  } finally { await browser.close(); }
  fs.writeFileSync(path.join(__dirname, '..', 'cap', 'e0cmp-' + vp + '.json'), JSON.stringify(res)); console.log(JSON.stringify(res));
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
