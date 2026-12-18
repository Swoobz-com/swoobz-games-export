/* t16b verotty: ruling (b). Same viewport, same pins, three builds served by interception: v4 (9309b9df), v6 (9ddd9ab0, worktree file), v6 with AFFINE_EPS = 0 (derived copy).
 * node baffine.cjs <desktop|phone>.  Saves lossless 1x crops of FN1, FB, S15, P10, E1 at env pin 0 (rest) and 9000 (full amplitude) for every build. */
const B = require('./bextras.cjs'); const path = require('path'); const fs = require('fs');
const vp = process.argv[2] || 'desktop'; const OUT = path.join(__dirname, '..', 'cap', 'affine'); fs.mkdirSync(OUT, { recursive: true });
const W = 'C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man/js/envworld.js';
const builds = { v4: path.join(__dirname, '..', 'variants', 'envworld.v4-9309b9df.js'), v6: W, v6eps0: path.join(__dirname, '..', 'variants', 'envworld.v6-eps0.js') };
(async () => {
  const browser = await B.launch(); const res = {};
  try {
    for (const [name, file] of Object.entries(builds)) {
      const body = fs.readFileSync(file, 'utf8');
      const o = await B.openPage(browser, vp, '?env=new', { intercept: { 'js/envworld.js': body } }); const page = o.page;
      await B.install(page); await B.extras(page); await B.freezePlay(page, vp);
      const md = await page.evaluate(() => document.querySelector('script[src*="envworld"]') ? document.querySelector('script[src*="envworld"]').src : null);
      res[name] = { script: md, frames: {} };
      for (const t of [0, 9000]) {
        await page.evaluate((t) => window.__envPin(t), t);
        for (let k = 0; k < 4; k++) await B.settle(page);
        for (let k = 0; k < 20 && await page.evaluate(() => window.SwoobahEnvWorld.staleFrame()); k++) { await B.settle(page); await page.evaluate((t) => window.__envPin(t), t); }
        await page.evaluate(() => { const V = window.__vt; V.lastFrame = V.full(); V.snaps.cur = V.lastFrame; });
        const stale = await page.evaluate(() => window.SwoobahEnvWorld.staleFrame());
        for (const r of ['FN1', 'FB', 'S15', 'P10', 'E1', 'SN1', 'steam']) await B.saveCropSnap(page, path.join(OUT, vp + '-' + name + '-pin' + t + '-' + r + '.png'), 'cur', B.ROIS[r], 1);
        res[name].frames[t] = { stale, rect: await page.evaluate(() => ['FN1', 'FB', 'S15'].map((r) => window.__vt.rect(window.__vt.ROIS[r]))) };
      }
      res[name].errs = o.errs; await page.close();
    }
  } finally { await browser.close(); }
  fs.writeFileSync(path.join(__dirname, '..', 'cap', 'affine-' + vp + '.json'), JSON.stringify(res, null, 1));
  console.log('done', vp, JSON.stringify(Object.fromEntries(Object.entries(res).map(([k, v]) => [k, [v.script, v.frames[0].stale, v.frames[9000].stale, v.errs.length]]))));
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
