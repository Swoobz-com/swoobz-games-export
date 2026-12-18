/* t16b verotty: steam plume at several motion phases, measured as the pixels the steam adds (steam on vs steam off, same pinned phase). node bsteam.cjs desktop|phone */
const B = require('./bextras.cjs'); const path = require('path'); const vp = process.argv[2] || 'desktop';
const LOOK = path.join(__dirname, '..', 'look'), CAP = path.join(__dirname, '..', 'cap');
(async () => {
  const browser = await B.launch(); const out = { vp, rows: [] };
  try {
    const o = await B.openPage(browser, vp, '?env=new'); const page = o.page; await B.install(page); await B.extras(page); await B.freezePlay(page, vp);
    for (const t of [0, 400, 900, 1500, 2200, 3000, 4300, 5200, 6500, 8000, 9500, 12000]) {
      await page.evaluate((t) => { window.SwoobahEnvWorld.setOpt('steam', true); window.__envPin(t); }, t); await B.settle(page);
      await B.measure(page, 'on'); await page.evaluate(() => window.__vt.snap('on'));
      await page.evaluate(() => { window.SwoobahEnvWorld.setOpt('steam', false); window.__envPin(window.SwoobahEnvWorld.now()); }); await B.settle(page);
      const off = await B.measure(page, 'off', ['on']);
      const r = off.vs_on.steam; const ink = await page.evaluate(() => { const V = window.__vt, c = document.getElementById('screen'), W = c.width, R = V.rect(V.ROIS.steam), a = V.snaps.on, b = V.lastFrame; let s = 0, n = 0, mx = 0; for (let y = R.y; y < R.y + R.h; y++) for (let x = R.x; x < R.x + R.w; x++) { const i = (y * W + x) * 4; const d = Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]); s += d; if (d > 6) n++; if (d > mx) mx = d; } return { sum: s, n6: n, max: mx, px: R.w * R.h }; });
      out.rows.push({ t, mtAfter: off.mt, ...ink, n2: r.n2 }); console.log(vp, 't', t, JSON.stringify(ink));
      await page.evaluate(() => window.SwoobahEnvWorld.setOpt('steam', true)); await B.settle(page); await B.measure(page, 'on2'); await page.evaluate(() => window.__vt.snap('on2'));
      if ([0, 1500, 4300, 9500].includes(t)) await B.saveCropSnap(page, path.join(LOOK, 'steam-' + vp + '-pin' + t + '.png'), 'on2', B.ROIS.steam, vp === 'phone' ? 2 : 3);
    }
    out.errs = o.errs; await page.close();
  } finally { await browser.close(); }
  B.fs.writeFileSync(path.join(CAP, 'steam-' + vp + '.json'), JSON.stringify(out));
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
